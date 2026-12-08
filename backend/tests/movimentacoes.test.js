import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, prepararBanco, fecharBanco, entrar } from './helpers.js';

let tokenAna;
let tokenBruno;

before(async () => {
  await prepararBanco();
  tokenAna = await entrar('ana@estoque.com');
  tokenBruno = await entrar('bruno@estoque.com');
});
after(fecharBanco);

const movimentar = (id, corpo, token = tokenAna) =>
  api.post(`/produtos/${id}/movimentacoes`).set('Authorization', `Bearer ${token}`).send(corpo);

test('histórico lista com nome do usuário, mais recente primeiro', async () => {
  const r = await api.get('/produtos/1/movimentacoes');
  assert.equal(r.status, 200);
  assert.equal(r.body.length, 2);
  assert.equal(r.body[0].tipo, 'saida');
  assert.equal(r.body[0].usuario_nome, 'Bruno Lima');
  assert.equal((await api.get('/produtos/9999/movimentacoes')).status, 404);
});

test('sem token devolve 401', async () => {
  const r = await api.post('/produtos/1/movimentacoes').send({ tipo: 'entrada', quantidade: 1 });
  assert.equal(r.status, 401);
});

test('entrada soma ao saldo', async () => {
  const r = await movimentar(1, { tipo: 'entrada', quantidade: 10, observacao: 'Compra' });
  assert.equal(r.status, 201);
  assert.equal(r.body.quantidade, 50);
});

test('saída por outro usuário logado subtrai (201)', async () => {
  const r = await movimentar(1, { tipo: 'saida', quantidade: 5 }, tokenBruno);
  assert.equal(r.status, 201);
  assert.equal(r.body.quantidade, 45);
});

test('saída maior que o saldo devolve 409 e não altera nada', async () => {
  const antes = await api.get('/produtos/1/movimentacoes');
  const r = await movimentar(1, { tipo: 'saida', quantidade: 1000 });
  assert.equal(r.status, 409);
  assert.match(r.body.erro, /Saldo insuficiente \(disponível: 45\)/);
  assert.equal((await api.get('/produtos/1')).body.quantidade, 45);
  const depois = await api.get('/produtos/1/movimentacoes');
  assert.equal(depois.body.length, antes.body.length);
});

test('dados inválidos devolvem 400', async () => {
  assert.equal((await movimentar(1, { tipo: 'ajuste', quantidade: 1 })).status, 400);
  assert.equal((await movimentar(1, { tipo: 'entrada', quantidade: 0 })).status, 400);
  assert.equal((await movimentar(1, { tipo: 'entrada', quantidade: -3 })).status, 400);
  assert.equal((await movimentar(1, { tipo: 'entrada', quantidade: 1.5 })).status, 400); // pct é inteiro
  assert.equal((await movimentar(12, { tipo: 'saida', quantidade: 0.25 })).status, 201); // kg aceita fração
});

test('produto inexistente devolve 404', async () => {
  assert.equal((await movimentar(9999, { tipo: 'entrada', quantidade: 1 })).status, 404);
});

test('entrada acima do limite de estoque devolve 409 e não altera o saldo', async () => {
  const antes = (await api.get('/produtos/1')).body.quantidade;
  const r = await movimentar(1, { tipo: 'entrada', quantidade: 9999999 });
  assert.equal(r.status, 409);
  assert.equal((await api.get('/produtos/1')).body.quantidade, antes);
  const grande = await movimentar(1, { tipo: 'entrada', quantidade: 1e8 });
  assert.equal(grande.status, 400);
  assert.equal(grande.body.detalhes[0].campo, 'quantidade');
});
