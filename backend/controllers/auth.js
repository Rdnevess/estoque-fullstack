import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db/mysql.js';
import { erroInterno } from '../util/http.js';

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const gerarToken = ({ id, nome, email }) =>
  jwt.sign({ id, nome, email }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
  });

const validarCadastro = ({ nome, email, senha }) => {
  const detalhes = [];
  if (nome.length < 2 || nome.length > 100) {
    detalhes.push({ campo: 'nome', mensagem: 'Informe um nome entre 2 e 100 caracteres' });
  }
  if (!EMAIL_VALIDO.test(email) || email.length > 150) {
    detalhes.push({ campo: 'email', mensagem: 'Informe um e-mail válido' });
  }
  if (senha.length < 6 || senha.length > 72) {
    detalhes.push({ campo: 'senha', mensagem: 'A senha deve ter entre 6 e 72 caracteres' });
  }
  return detalhes;
};

export const registrar = async (req, res) => {
  const nome = String(req.body?.nome ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const senha = String(req.body?.senha ?? '');

  const detalhes = validarCadastro({ nome, email, senha });
  if (detalhes.length) {
    return res.status(400).json({ erro: 'Dados de cadastro inválidos', detalhes });
  }

  try {
    const senhaHash = await bcrypt.hash(senha, 10);
    const [resultado] = await pool.query(
      'INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)',
      [nome, email, senhaHash],
    );
    const usuario = { id: resultado.insertId, nome, email };
    return res.status(201).json({ token: gerarToken(usuario), usuario });
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ erro: 'Este e-mail já está cadastrado' });
    }
    return erroInterno(res, erro);
  }
};

export const login = async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const senha = String(req.body?.senha ?? '');
  if (!email || !senha) {
    return res.status(400).json({ erro: 'Informe e-mail e senha' });
  }

  try {
    const [linhas] = await pool.query(
      'SELECT id, nome, email, senha_hash FROM usuarios WHERE email = ?',
      [email],
    );
    const encontrado = linhas[0];
    const senhaConfere = encontrado && (await bcrypt.compare(senha, encontrado.senha_hash));
    if (!senhaConfere) {
      return res.status(401).json({ erro: 'E-mail ou senha inválidos' });
    }
    const usuario = { id: encontrado.id, nome: encontrado.nome, email: encontrado.email };
    return res.status(200).json({ token: gerarToken(usuario), usuario });
  } catch (erro) {
    return erroInterno(res, erro);
  }
};

export const eu = async (req, res) => {
  try {
    const [linhas] = await pool.query('SELECT id, nome, email FROM usuarios WHERE id = ?', [req.usuario.id]);
    if (!linhas.length) {
      return res.status(401).json({ erro: 'Usuário do token não existe mais' });
    }
    return res.status(200).json(linhas[0]);
  } catch (erro) {
    return erroInterno(res, erro);
  }
};
