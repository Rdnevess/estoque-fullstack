import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, prepararBanco, fecharBanco } from './helpers.js';

before(prepararBanco);
after(fecharBanco);

test('lista todos os produtos com campos calculados', async () => {
  const r = await api.get('/produtos');
  assert.equal(r.status, 200);
  assert.equal(r.body.itens.length, 12);
  const feijao = r.body.itens.find((p) => p.sku === 'ALI-002');
  assert.equal(feijao.categoria_nome, 'Alimentos');
  assert.equal(feijao.dono_nome, 'Ana Souza');
  assert.equal(feijao.estoque_baixo, 1);
  assert.equal(feijao.vencimento, 'vencendo');
  assert.equal(feijao.valor_total, 50.94);
  assert.equal(typeof feijao.quantidade, 'number');
});

test('busca em nome, sku e fornecedor (sem acento/caixa)', async () => {
  const porNome = await api.get('/produtos').query({ busca: 'cafe' });
  assert.deepEqual(porNome.body.itens.map((p) => p.sku), ['BEB-002']);
  const porFornecedor = await api.get('/produtos').query({ busca: 'limpa bem' });
  assert.equal(porFornecedor.body.itens.length, 2);
  const porSku = await api.get('/produtos').query({ busca: 'ele-' });
  assert.equal(porSku.body.itens.length, 2);
});

test('filtra por categoria e por status', async () => {
  const eletronicos = await api.get('/produtos').query({ categoria: 5 });
  assert.equal(eletronicos.body.itens.length, 2);
  const baixo = await api.get('/produtos').query({ status: 'baixo' });
  assert.deepEqual(baixo.body.itens.map((p) => p.sku).sort(), ['ALI-002', 'ALI-003', 'ELE-002', 'LIM-002']);
  const vencendo = await api.get('/produtos').query({ status: 'vencendo' });
  assert.deepEqual(vencendo.body.itens.map((p) => p.sku).sort(), ['ALI-002', 'BEB-002']);
  const vencido = await api.get('/produtos').query({ status: 'vencido' });
  assert.deepEqual(vencido.body.itens.map((p) => p.sku), ['ALI-003']);
  const validade = await api.get('/produtos').query({ status: 'validade' });
  assert.deepEqual(validade.body.itens.map((p) => p.sku).sort(), ['ALI-002', 'ALI-003', 'BEB-002']);
});

test('ordena por preço asc e desc', async () => {
  const desc = await api.get('/produtos').query({ ordenar: 'preco', ordem: 'desc' });
  assert.equal(desc.body.itens[0].sku, 'ESC-001');
  const asc = await api.get('/produtos').query({ ordenar: 'preco', ordem: 'asc' });
  assert.equal(asc.body.itens[0].sku, 'ESC-002');
});

test('ordenação ou status inválidos caem no padrão (nome asc, sem filtro)', async () => {
  const padrao = await api.get('/produtos').query({ ordenar: 'nome' });
  const invalido = await api.get('/produtos').query({ ordenar: 'senha_hash; DROP', ordem: 'x', status: 'zzz' });
  assert.equal(invalido.status, 200);
  assert.deepEqual(invalido.body.itens.map((p) => p.id), padrao.body.itens.map((p) => p.id));
});

test('tentativa de SQL injection na busca devolve lista vazia', async () => {
  const r = await api.get('/produtos').query({ busca: "' OR 1=1 -- " });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.itens, []);
});

test('resumo calcula totais e alertas', async () => {
  const r = await api.get('/produtos/resumo');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, {
    total_produtos: 12, valor_total: 5700.11, estoque_baixo: 4, vencendo: 2, vencidos: 1,
  });
});

test('GET /produtos/:id devolve 200 ou 404', async () => {
  const ok = await api.get('/produtos/8');
  assert.equal(ok.status, 200);
  assert.equal(ok.body.sku, 'ESC-001');
  assert.equal((await api.get('/produtos/9999')).status, 404);
  assert.equal((await api.get('/produtos/abc')).status, 404);
});

test('chaves herdadas do protótipo em status/ordenar são ignoradas', async () => {
  const r = await api.get('/produtos').query({ status: 'constructor', ordenar: 'toString' });
  assert.equal(r.status, 200);
  assert.equal(r.body.itens.length, 12);
});

test('busca encontra pela marca e ordena por marca', async () => {
  const porMarca = await api.get('/produtos').query({ busca: 'logitech' });
  assert.deepEqual(porMarca.body.itens.map((p) => p.sku), ['ELE-001']);
  assert.equal(porMarca.body.itens[0].marca, 'Logitech');
  const asc = await api.get('/produtos').query({ ordenar: 'marca', ordem: 'asc' });
  assert.equal(asc.body.itens[0].marca, 'BIC');
  const desc = await api.get('/produtos').query({ ordenar: 'marca', ordem: 'desc' });
  assert.equal(desc.body.itens[0].marca, 'Ypê');
});
