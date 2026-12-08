import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import request from 'supertest';
import app from '../app.js';
import pool from '../db/mysql.js';

export const api = request(app);

// Recria o banco de teste a partir do banco.sql (prova que o script funciona)
export const prepararBanco = async () => {
  const nome = process.env.DB_NAME;
  if (!nome || nome === 'estoque') {
    throw new Error('Defina DB_NAME=estoque_test no backend/.env.test (nunca rode testes no banco real).');
  }
  const sql = await readFile(new URL('../banco.sql', import.meta.url), 'utf8');
  const ajustado = sql.replace(/(DROP DATABASE IF EXISTS|CREATE DATABASE|USE) estoque\b/g, `$1 ${nome}`);
  const conexao = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
    allowPublicKeyRetrieval: true, // MySQL 8+ (caching_sha2_password) sem SSL
  });
  await conexao.query(ajustado); // prova que o banco.sql completo roda
  // Troca o seed de demonstração pelo conjunto pequeno e fixo que os testes esperam
  const dadosTeste = await readFile(new URL('./dados-teste.sql', import.meta.url), 'utf8');
  await conexao.query(dadosTeste);
  await conexao.end();
};

export const entrar = async (email = 'ana@estoque.com', senha = 'senha123') => {
  const resposta = await api.post('/auth/login').send({ email, senha });
  return resposta.body.token;
};

export const fecharBanco = () => pool.end();
