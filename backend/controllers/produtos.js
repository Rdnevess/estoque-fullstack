import pool from '../db/mysql.js';
import { lerId, erroInterno } from '../util/http.js';

export const SELECT_PRODUTO = `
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
  quantidade: 'p.quantidade',
  preco: 'p.preco',
  validade: 'p.validade',
  criado_em: 'p.criado_em',
};

const FILTROS_STATUS = {
  baixo: 'p.quantidade <= p.quantidade_minima',
  vencendo: 'p.validade BETWEEN CURDATE() AND CURDATE() + INTERVAL 30 DAY',
  vencido: 'p.validade < CURDATE()',
};

export const buscarProdutoPorId = async (id, executor = pool) => {
  const [linhas] = await executor.query(`${SELECT_PRODUTO} WHERE p.id = ?`, [id]);
  return linhas[0] ?? null;
};

export const listarProdutos = async (req, res) => {
  try {
    const termo = `%${String(req.query.busca ?? '').trim()}%`;
    const condicoes = ['(p.nome LIKE ? OR p.sku LIKE ? OR p.fornecedor LIKE ?)'];
    const valores = [termo, termo, termo];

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

    const [linhas] = await pool.query(
      `${SELECT_PRODUTO} WHERE ${condicoes.join(' AND ')} ORDER BY ${coluna} ${direcao}, p.id ASC`,
      valores,
    );
    return res.status(200).json(linhas);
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
