import { unlink } from 'node:fs/promises';
import path from 'node:path';
import pool from '../db/mysql.js';
import { lerId, erroInterno } from '../util/http.js';
import { validarProduto, quantidadeCompativel } from '../validacao/produto.js';
import { UPLOADS_DIR } from '../middlewares/upload.js';

const SELECT_PRODUTO = `
  SELECT p.*,
         c.nome AS categoria_nome,
         u.nome AS dono_nome,
         (p.quantidade <= p.quantidade_minima) AS estoque_baixo,
         CASE
           WHEN p.validade IS NULL THEN 'ok'
           WHEN p.validade < CURDATE() THEN 'vencido'
           WHEN p.validade <= CURDATE() + INTERVAL 30 DAY THEN 'vencendo'
           ELSE 'ok'
         END AS vencimento,
         ROUND(p.quantidade * p.preco, 2) AS valor_total
    FROM produtos p
    JOIN categorias c ON c.id = p.categoria_id
    JOIN usuarios u ON u.id = p.usuario_id`;

// Lista fechada: o texto do usuário nunca entra no SQL
const COLUNAS_ORDENACAO = {
  nome: 'p.nome',
  marca: 'p.marca',
  quantidade: 'p.quantidade',
  preco: 'p.preco',
  validade: 'p.validade',
  criado_em: 'p.criado_em',
};

const FILTROS_STATUS = {
  baixo: 'p.quantidade <= p.quantidade_minima',
  vencendo: 'p.validade BETWEEN CURDATE() AND CURDATE() + INTERVAL 30 DAY',
  vencido: 'p.validade < CURDATE()',
  validade: 'p.validade IS NOT NULL AND p.validade <= CURDATE() + INTERVAL 30 DAY',
};

const LIMITE_PADRAO = 24;
const LIMITE_MAXIMO = 100;
const PAGINA_MAXIMA = 1_000_000;

const inteiroNaFaixa = (valor, minimo, maximo, padrao) => {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= minimo && numero <= maximo ? numero : padrao;
};

export const buscarProdutoPorId = async (id, executor = pool) => {
  const [linhas] = await executor.query(`${SELECT_PRODUTO} WHERE p.id = ?`, [id]);
  return linhas[0] ?? null;
};

export const listarProdutos = async (req, res) => {
  try {
    const termo = `%${String(req.query.busca ?? '').trim()}%`;
    const condicoes = ['(p.nome LIKE ? OR p.sku LIKE ? OR p.fornecedor LIKE ? OR p.marca LIKE ?)'];
    const valores = [termo, termo, termo, termo];

    const categoria = lerId(req.query.categoria);
    if (categoria) {
      condicoes.push('p.categoria_id = ?');
      valores.push(categoria);
    }
    const chaveStatus = String(req.query.status ?? '');
    if (Object.hasOwn(FILTROS_STATUS, chaveStatus)) condicoes.push(FILTROS_STATUS[chaveStatus]);

    const chaveOrdenar = String(req.query.ordenar ?? '');
    const coluna = Object.hasOwn(COLUNAS_ORDENACAO, chaveOrdenar) ? COLUNAS_ORDENACAO[chaveOrdenar] : COLUNAS_ORDENACAO.nome;
    const direcao = req.query.ordem === 'desc' ? 'DESC' : 'ASC';

    const limite = inteiroNaFaixa(req.query.limite, 1, LIMITE_MAXIMO, LIMITE_PADRAO);
    const pagina = inteiroNaFaixa(req.query.pagina, 1, PAGINA_MAXIMA, 1);
    const where = condicoes.join(' AND ');

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM produtos p WHERE ${where}`, valores);
    const [itens] = await pool.query(
      `${SELECT_PRODUTO} WHERE ${where} ORDER BY ${coluna} ${direcao}, p.id ASC LIMIT ? OFFSET ?`,
      [...valores, limite, (pagina - 1) * limite],
    );
    return res.status(200).json({
      itens, total, pagina, limite, paginas: Math.max(1, Math.ceil(total / limite)),
    });
  } catch (erro) {
    return erroInterno(res, erro);
  }
};

export const resumoProdutos = async (req, res) => {
  try {
    const [[resumo]] = await pool.query(`
      SELECT COUNT(*) AS total_produtos,
             COALESCE(ROUND(SUM(quantidade * preco), 2), 0) AS valor_total,
             COALESCE(SUM(quantidade <= quantidade_minima), 0) AS estoque_baixo,
             COALESCE(SUM(validade BETWEEN CURDATE() AND CURDATE() + INTERVAL 30 DAY), 0) AS vencendo,
             COALESCE(SUM(validade < CURDATE()), 0) AS vencidos
        FROM produtos`);
    return res.status(200).json(resumo);
  } catch (erro) {
    return erroInterno(res, erro);
  }
};

export const obterProduto = async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(404).json({ erro: 'Produto não encontrado' });
  try {
    const produto = await buscarProdutoPorId(id);
    if (!produto) return res.status(404).json({ erro: 'Produto não encontrado' });
    return res.status(200).json(produto);
  } catch (erro) {
    return erroInterno(res, erro);
  }
};

const removerArquivoImagem = async (nome) => {
  if (!nome || nome.startsWith('exemplos/')) return; // imagens de exemplo são geradas (npm run gerar-dados) e versionadas: nunca apagar
  try {
    await unlink(path.join(UPLOADS_DIR, path.basename(nome)));
  } catch (erro) {
    if (erro.code !== 'ENOENT') console.error('Não foi possível remover a imagem:', erro.message);
  }
};

const categoriaExiste = async (id) => {
  const [linhas] = await pool.query('SELECT id FROM categorias WHERE id = ?', [id]);
  return linhas.length > 0;
};

const respostaValidacao = (res, erros) =>
  res.status(400).json({ erro: 'Verifique os campos destacados', detalhes: erros });

const respostaSkuDuplicado = (res) =>
  res.status(409).json({ erro: 'Já existe um produto com este código (SKU)' });

const carregarProdutoDoDono = async (req, res) => {
  const id = lerId(req.params.id);
  const produto = id ? await buscarProdutoPorId(id) : null;
  if (!produto) {
    res.status(404).json({ erro: 'Produto não encontrado' });
    return null;
  }
  if (produto.usuario_id !== req.usuario.id) {
    res.status(403).json({ erro: 'Apenas quem cadastrou pode alterar este produto' });
    return null;
  }
  return produto;
};

export const criarProduto = async (req, res) => {
  const { dados, erros } = validarProduto(req.body);
  if (erros.length) return respostaValidacao(res, erros);

  let conexao;
  try {
    if (!(await categoriaExiste(dados.categoria_id))) {
      return respostaValidacao(res, [{ campo: 'categoria_id', mensagem: 'Categoria não encontrada' }]);
    }
    conexao = await pool.getConnection();
    await conexao.beginTransaction();
    const [resultado] = await conexao.query(
      `INSERT INTO produtos (sku, nome, marca, descricao, categoria_id, unidade, quantidade, quantidade_minima,
                             preco, fornecedor, localizacao, validade, usuario_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [dados.sku, dados.nome, dados.marca, dados.descricao, dados.categoria_id, dados.unidade, dados.quantidade,
        dados.quantidade_minima, dados.preco, dados.fornecedor, dados.localizacao, dados.validade,
        req.usuario.id], // dono vem do TOKEN
    );
    if (dados.quantidade > 0) {
      await conexao.query(
        `INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, observacao)
         VALUES (?, ?, 'entrada', ?, 'Estoque inicial')`,
        [resultado.insertId, req.usuario.id, dados.quantidade],
      );
    }
    await conexao.commit();
    const produto = await buscarProdutoPorId(resultado.insertId);
    return res.status(201).json(produto);
  } catch (erro) {
    if (conexao) await conexao.rollback().catch(() => {});
    if (erro.code === 'ER_DUP_ENTRY') return respostaSkuDuplicado(res);
    return erroInterno(res, erro);
  } finally {
    conexao?.release();
  }
};

export const atualizarProduto = async (req, res) => {
  try {
    const produto = await carregarProdutoDoDono(req, res);
    if (!produto) return undefined;

    const { dados, erros } = validarProduto(req.body, { edicao: true });
    if (erros.length) return respostaValidacao(res, erros);
    if (!(await categoriaExiste(dados.categoria_id))) {
      return respostaValidacao(res, [{ campo: 'categoria_id', mensagem: 'Categoria não encontrada' }]);
    }

    if (!quantidadeCompativel(produto.quantidade, dados.unidade)) {
      return respostaValidacao(res, [{
        campo: 'unidade',
        mensagem: `O saldo atual (${produto.quantidade}) não é compatível com a unidade "${dados.unidade}"`,
      }]);
    }

    await pool.query(
      `UPDATE produtos
          SET sku = ?, nome = ?, marca = ?, descricao = ?, categoria_id = ?, unidade = ?, quantidade_minima = ?,
              preco = ?, fornecedor = ?, localizacao = ?, validade = ?
        WHERE id = ?`,
      [dados.sku, dados.nome, dados.marca, dados.descricao, dados.categoria_id, dados.unidade, dados.quantidade_minima,
        dados.preco, dados.fornecedor, dados.localizacao, dados.validade, produto.id],
    );
    return res.status(200).json(await buscarProdutoPorId(produto.id));
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') return respostaSkuDuplicado(res);
    return erroInterno(res, erro);
  }
};

export const excluirProduto = async (req, res) => {
  try {
    const produto = await carregarProdutoDoDono(req, res);
    if (!produto) return undefined;
    await pool.query('DELETE FROM produtos WHERE id = ?', [produto.id]);
    await removerArquivoImagem(produto.imagem);
    return res.status(204).end();
  } catch (erro) {
    return erroInterno(res, erro);
  }
};

export const enviarImagem = async (req, res) => {
  try {
    const produto = await carregarProdutoDoDono(req, res);
    if (!produto) {
      await removerArquivoImagem(req.file?.filename); // descarta upload de quem não pode
      return undefined;
    }
    if (!req.file) {
      return res.status(400).json({ erro: 'Selecione uma imagem para enviar' });
    }
    await pool.query('UPDATE produtos SET imagem = ? WHERE id = ?', [req.file.filename, produto.id]);
    await removerArquivoImagem(produto.imagem);
    return res.status(200).json(await buscarProdutoPorId(produto.id));
  } catch (erro) {
    await removerArquivoImagem(req.file?.filename);
    return erroInterno(res, erro);
  }
};
