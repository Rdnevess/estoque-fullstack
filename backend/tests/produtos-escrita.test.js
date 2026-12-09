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

const novo = {
  sku: 'tst-100', nome: 'Grampeador', marca: 'Maped', categoria_id: 4, unidade: 'un',
  quantidade: 5, quantidade_minima: 2, preco: 22.5, fornecedor: 'Papelaria Central',
};

test('POST sem token devolve 401', async () => {
  const r = await api.post('/produtos').send(novo);
  assert.equal(r.status, 401);
});

test('POST inválido devolve 400 com detalhes', async () => {
  const r = await api.post('/produtos').set('Authorization', `Bearer ${tokenAna}`).send({ nome: '' });
  assert.equal(r.status, 400);
  assert.ok(r.body.detalhes.some((d) => d.campo === 'sku'));
});

test('POST com categoria inexistente devolve 400 no campo categoria_id', async () => {
  const r = await api.post('/produtos').set('Authorization', `Bearer ${tokenAna}`)
    .send({ ...novo, sku: 'TST-999', categoria_id: 999 });
  assert.equal(r.status, 400);
  assert.equal(r.body.detalhes[0].campo, 'categoria_id');
});

test('POST cria com dono do token e entrada inicial (ignora usuario_id do body)', async () => {
  const r = await api.post('/produtos').set('Authorization', `Bearer ${tokenAna}`)
    .send({ ...novo, usuario_id: 2 });
  assert.equal(r.status, 201);
  assert.equal(r.body.sku, 'TST-100');
  assert.equal(r.body.marca, 'Maped');
  assert.equal(r.body.usuario_id, 1);
  assert.equal(r.body.dono_nome, 'Ana Souza');
  const historico = await api.get(`/produtos/${r.body.id}/movimentacoes`);
  assert.equal(historico.status, 200);
  assert.equal(historico.body.length, 1);
  assert.equal(historico.body[0].tipo, 'entrada');
  assert.equal(historico.body[0].quantidade, 5);
  assert.equal(historico.body[0].observacao, 'Estoque inicial');
});

test('POST com SKU repetido devolve 409', async () => {
  const r = await api.post('/produtos').set('Authorization', `Bearer ${tokenAna}`)
    .send({ ...novo, sku: 'ALI-001' });
  assert.equal(r.status, 409);
});

test('PUT por quem não é dono devolve 403; inexistente 404', async () => {
  const r = await api.put('/produtos/1').set('Authorization', `Bearer ${tokenBruno}`)
    .send({ ...novo, sku: 'ALI-001' });
  assert.equal(r.status, 403);
  const r404 = await api.put('/produtos/9999').set('Authorization', `Bearer ${tokenAna}`).send(novo);
  assert.equal(r404.status, 404);
});

test('PUT pelo dono atualiza e não altera a quantidade', async () => {
  const r = await api.put('/produtos/1').set('Authorization', `Bearer ${tokenAna}`)
    .send({ sku: 'ALI-001', nome: 'Arroz agulhinha 5kg', marca: 'Camil', categoria_id: 1, unidade: 'pct',
      quantidade: 9999, quantidade_minima: 12, preco: 29.9 });
  assert.equal(r.status, 200);
  assert.equal(r.body.nome, 'Arroz agulhinha 5kg');
  assert.equal(r.body.quantidade, 40);
  assert.equal(r.body.quantidade_minima, 12);
});

test('PUT inválido devolve 400 e SKU de outro produto devolve 409', async () => {
  const invalido = await api.put('/produtos/1').set('Authorization', `Bearer ${tokenAna}`).send({ sku: '' });
  assert.equal(invalido.status, 400);
  const duplicado = await api.put('/produtos/1').set('Authorization', `Bearer ${tokenAna}`)
    .send({ sku: 'ALI-002', nome: 'X produto', marca: 'Camil', categoria_id: 1, unidade: 'pct', quantidade_minima: 0, preco: 1 });
  assert.equal(duplicado.status, 409);
});

test('DELETE: 401 sem token, 403 não dono, 204 dono, depois 404', async () => {
  assert.equal((await api.delete('/produtos/6')).status, 401);
  assert.equal((await api.delete('/produtos/6').set('Authorization', `Bearer ${tokenBruno}`)).status, 403);
  assert.equal((await api.delete('/produtos/6').set('Authorization', `Bearer ${tokenAna}`)).status, 204);
  assert.equal((await api.get('/produtos/6')).status, 404);
  assert.equal((await api.delete('/produtos/6').set('Authorization', `Bearer ${tokenAna}`)).status, 404);
});

test('PUT com unidade incompatível com o saldo devolve 400 no campo unidade', async () => {
  const r = await api.put('/produtos/12').set('Authorization', `Bearer ${tokenBruno}`)
    .send({ sku: 'FER-001', nome: 'Parafuso 6mm', marca: 'Ciser', categoria_id: 6, unidade: 'un', quantidade_minima: 1, preco: 32 });
  assert.equal(r.status, 400);
  assert.equal(r.body.detalhes[0].campo, 'unidade');
});

test('POST sem marca devolve 400 no campo marca', async () => {
  const semMarca = { ...novo };
  delete semMarca.marca;
  const r = await api.post('/produtos').set('Authorization', `Bearer ${tokenAna}`)
    .send({ ...semMarca, sku: 'TST-200' });
  assert.equal(r.status, 400);
  assert.deepEqual(r.body.detalhes.map((d) => d.campo), ['marca']);
});

test('PUT altera a marca', async () => {
  const r = await api.put('/produtos/5').set('Authorization', `Bearer ${tokenAna}`)
    .send({ sku: 'BEB-002', nome: 'Café torrado 500g', marca: 'Melitta', categoria_id: 2, unidade: 'pct',
      quantidade_minima: 8, preco: 21.9 });
  assert.equal(r.status, 200);
  assert.equal(r.body.marca, 'Melitta');
});
