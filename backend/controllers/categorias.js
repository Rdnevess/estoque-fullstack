import pool from '../db/mysql.js';
import { erroInterno } from '../util/http.js';

export const listarCategorias = async (req, res) => {
  try {
    const [linhas] = await pool.query('SELECT id, nome FROM categorias ORDER BY nome ASC');
    return res.status(200).json(linhas);
  } catch (erro) {
    return erroInterno(res, erro);
  }
};
