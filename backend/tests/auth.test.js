import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { api, prepararBanco, fecharBanco, entrar } from './helpers.js';

before(prepararBanco);
after(fecharBanco);

test('registrar cria usuário e devolve token (201)', async () => {
  const r = await api.post('/auth/registrar')
    .send({ nome: 'Carla Dias', email: 'CARLA@Estoque.com', senha: 'segredo1' });
  assert.equal(r.status, 201);
  assert.ok(r.body.token);
  assert.equal(r.body.usuario.email, 'carla@estoque.com');
  assert.equal(r.body.usuario.senha_hash, undefined);
});

test('registrar com dados inválidos devolve 400 com detalhes', async () => {
  const r = await api.post('/auth/registrar').send({ nome: 'A', email: 'invalido', senha: '123' });
  assert.equal(r.status, 400);
  const campos = r.body.detalhes.map((d) => d.campo).sort();
  assert.deepEqual(campos, ['email', 'nome', 'senha']);
});

test('registrar e-mail repetido devolve 409', async () => {
  const r = await api.post('/auth/registrar')
    .send({ nome: 'Outra Ana', email: 'ana@estoque.com', senha: 'segredo1' });
  assert.equal(r.status, 409);
});

test('login correto devolve 200 e token com id', async () => {
  const r = await api.post('/auth/login').send({ email: 'ana@estoque.com', senha: 'senha123' });
  assert.equal(r.status, 200);
  const dados = jwt.verify(r.body.token, process.env.JWT_SECRET);
  assert.equal(dados.id, 1);
  assert.ok(dados.exp > dados.iat);
});

test('login sem campos devolve 400', async () => {
  const r = await api.post('/auth/login').send({ email: 'ana@estoque.com' });
  assert.equal(r.status, 400);
});

test('login com senha errada devolve 401 genérico', async () => {
  const r = await api.post('/auth/login').send({ email: 'ana@estoque.com', senha: 'errada' });
  assert.equal(r.status, 401);
  assert.equal(r.body.erro, 'E-mail ou senha inválidos');
});

test('/auth/eu com token devolve o usuário', async () => {
  const token = await entrar();
  const r = await api.get('/auth/eu').set('Authorization', `Bearer ${token}`);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { id: 1, nome: 'Ana Souza', email: 'ana@estoque.com' });
});

test('/auth/eu sem token, token inválido ou expirado devolve 401', async () => {
  const semToken = await api.get('/auth/eu');
  assert.equal(semToken.status, 401);
  assert.equal(semToken.body.erro, 'Token não informado');

  const invalido = await api.get('/auth/eu').set('Authorization', 'Bearer abc.def.ghi');
  assert.equal(invalido.status, 401);
  assert.equal(invalido.body.erro, 'Token inválido ou expirado');

  const expirado = jwt.sign(
    { id: 1, nome: 'Ana Souza', email: 'ana@estoque.com', exp: Math.floor(Date.now() / 1000) - 60 },
    process.env.JWT_SECRET,
  );
  const r = await api.get('/auth/eu').set('Authorization', `Bearer ${expirado}`);
  assert.equal(r.status, 401);
});
