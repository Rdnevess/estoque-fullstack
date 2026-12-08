import pool from '../db/mysql.js';
import { lerId, erroInterno } from '../util/http.js';
import { buscarProdutoPorId } from './produtos.js';
import { quantidadeCompativel, QUANTIDADE_MAXIMA } from '../validacao/produto.js';

const TIPOS = ['entrada', 'saida'];

export const listarMovimentacoes = async (req, res) => {
  const id = lerId(req.params.id);
  try {
    if (!id || !(await buscarProdutoPorId(id))) {
      return res.status(404).json({ erro: 'Produto não encontrado' });
    }
    const [linhas] = await pool.query(
      `SELECT m.*, u.nome AS usuario_nome
         FROM movimentacoes m
         JOIN usuarios u ON u.id = m.usuario_id
        WHERE m.produto_id = ?
        ORDER BY m.criado_em DESC, m.id DESC`,
      [id],
    );
    return res.status(200).json(linhas);
  } catch (erro) {
    return erroInterno(res, erro);
  }
};

const validarMovimentacao = ({ tipo, quantidade, observacao }) => {
  const detalhes = [];
  if (!TIPOS.includes(tipo)) {
    detalhes.push({ campo: 'tipo', mensagem: 'Tipo deve ser "entrada" ou "saida"' });
  }
  if (!Number.isFinite(quantidade) || quantidade <= 0) {
    detalhes.push({ campo: 'quantidade', mensagem: 'Quantidade deve ser maior que zero' });
  }
  if (quantidade > QUANTIDADE_MAXIMA) {
    detalhes.push({ campo: 'quantidade', mensagem: 'Quantidade deve ser no máximo 9.999.999,999' });
  }
  if (observacao && observacao.length > 200) {
    detalhes.push({ campo: 'observacao', mensagem: 'Observação deve ter no máximo 200 caracteres' });
  }
  return detalhes;
};

export const criarMovimentacao = async (req, res) => {
  const id = lerId(req.params.id);
  const tipo = String(req.body?.tipo ?? '');
  const quantidade = Number(req.body?.quantidade);
  const observacao = String(req.body?.observacao ?? '').trim() || null;

  const detalhes = validarMovimentacao({ tipo, quantidade, observacao });
  if (detalhes.length) {
    return res.status(400).json({ erro: 'Verifique os campos destacados', detalhes });
  }
  if (!id) return res.status(404).json({ erro: 'Produto não encontrado' });

  let conexao;
  try {
    conexao = await pool.getConnection();
    await conexao.beginTransaction();

    // FOR UPDATE trava a linha até o commit: duas saídas simultâneas não deixam o saldo negativo
    const [[produto]] = await conexao.query(
      'SELECT quantidade, unidade FROM produtos WHERE id = ? FOR UPDATE',
      [id],
    );
    if (!produto) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Produto não encontrado' });
    }
    if (!quantidadeCompativel(quantidade, produto.unidade)) {
      await conexao.rollback();
      return res.status(400).json({
        erro: 'Verifique os campos destacados',
        detalhes: [{ campo: 'quantidade', mensagem: `Quantidade inválida para a unidade "${produto.unidade}"` }],
      });
    }
    if (tipo === 'saida' && quantidade > produto.quantidade) {
      await conexao.rollback();
      return res.status(409).json({ erro: `Saldo insuficiente (disponível: ${produto.quantidade})` });
    }

    if (tipo === 'entrada' && produto.quantidade + quantidade > QUANTIDADE_MAXIMA) {
      await conexao.rollback();
      return res.status(409).json({ erro: 'A entrada ultrapassa o limite de estoque do produto' });
    }

    const delta = tipo === 'entrada' ? quantidade : -quantidade;
    await conexao.query(
      'INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, observacao) VALUES (?, ?, ?, ?, ?)',
      [id, req.usuario.id, tipo, quantidade, observacao],
    );
    await conexao.query('UPDATE produtos SET quantidade = quantidade + ? WHERE id = ?', [delta, id]);
    await conexao.commit();

    return res.status(201).json(await buscarProdutoPorId(id));
  } catch (erro) {
    if (conexao) await conexao.rollback().catch(() => {});
    return erroInterno(res, erro);
  } finally {
    conexao?.release();
  }
};
