import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, prepararBanco, fecharBanco } from './helpers.js';

before(prepararBanco);
after(fecharBanco);

test('padrão: página 1 com limite 24 e metadados', async () => {
  const r = await api.get('/produtos');
  assert.equal(r.status, 200);
  assert.equal(r.body.itens.length, 12);
  assert.equal(r.body.total, 12);
  assert.equal(r.body.pagina, 1);
  assert.equal(r.body.limite, 24);
  assert.equal(r.body.paginas, 1);
});

test('limite e página dividem a lista sem repetir itens', async () => {
  const todos = (await api.get('/produtos')).body.itens.map((p) => p.id);
  const paginas = [];
  for (const pagina of [1, 2, 3]) {
    const r = await api.get('/produtos').query({ limite: 5, pagina });
    assert.equal(r.body.paginas, 3);
    assert.equal(r.body.total, 12);
    paginas.push(...r.body.itens.map((p) => p.id));
  }
  assert.deepEqual(paginas, todos);
  const ultima = await api.get('/produtos').query({ limite: 5, pagina: 3 });
  assert.equal(ultima.body.itens.length, 2);
});

test('página além da última devolve lista vazia com 200', async () => {
  const r = await api.get('/produtos').query({ pagina: 99 });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.itens, []);
  assert.equal(r.body.total, 12);
  assert.equal(r.body.pagina, 99);
});

test('valores inválidos voltam ao padrão', async () => {
  for (const query of [{ limite: 0 }, { limite: 1000 }, { limite: 'abc' }, { pagina: -1 }, { pagina: '2.5' }]) {
    const r = await api.get('/produtos').query(query);
    assert.equal(r.status, 200);
    assert.equal(r.body.limite, 24);
    assert.equal(r.body.pagina, 1);
  }
});

test('paginação combinada com filtro', async () => {
  const r = await api.get('/produtos').query({ status: 'baixo', limite: 3, pagina: 2 });
  assert.equal(r.body.total, 4);
  assert.equal(r.body.paginas, 2);
  assert.equal(r.body.itens.length, 1);
});
