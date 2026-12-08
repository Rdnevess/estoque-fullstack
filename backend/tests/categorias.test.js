import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, prepararBanco, fecharBanco } from './helpers.js';

before(prepararBanco);
after(fecharBanco);

test('GET /categorias lista em ordem alfabética', async () => {
  const r = await api.get('/categorias');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.map((c) => c.nome),
    ['Alimentos', 'Bebidas', 'Eletrônicos', 'Escritório', 'Ferramentas', 'Limpeza']);
});

test('rota inexistente devolve 404 em JSON', async () => {
  const r = await api.get('/nao-existe');
  assert.equal(r.status, 404);
  assert.equal(r.body.erro, 'Rota não encontrada');
});

test('JSON malformado devolve 400', async () => {
  const r = await api.post('/auth/login').set('Content-Type', 'application/json').send('{"email":');
  assert.equal(r.status, 400);
  assert.equal(r.body.erro, 'JSON inválido no corpo da requisição');
});
