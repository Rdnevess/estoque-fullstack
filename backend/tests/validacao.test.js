import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarProduto, quantidadeCompativel } from '../validacao/produto.js';

const valido = {
  sku: 'TST-001', nome: 'Produto teste', marca: 'Marca Teste', descricao: '', categoria_id: 1, unidade: 'un',
  quantidade: 10, quantidade_minima: 2, preco: 5.5, fornecedor: ' ', localizacao: '', validade: '',
};

test('produto válido devolve dados normalizados', () => {
  const { dados, erros } = validarProduto(valido);
  assert.deepEqual(erros, []);
  assert.equal(dados.descricao, null);
  assert.equal(dados.fornecedor, null);
  assert.equal(dados.validade, null);
  assert.equal(dados.quantidade, 10);
});

test('aceita números enviados como string', () => {
  const { dados, erros } = validarProduto({ ...valido, preco: '7.25', categoria_id: '3' });
  assert.deepEqual(erros, []);
  assert.equal(dados.preco, 7.25);
  assert.equal(dados.categoria_id, 3);
});

test('campos obrigatórios ausentes geram erros por campo', () => {
  const { erros } = validarProduto({});
  const campos = erros.map((e) => e.campo).sort();
  assert.deepEqual(campos, ['categoria_id', 'marca', 'nome', 'preco', 'quantidade', 'sku']);
});

test('sku com espaço, unidade inválida e preço negativo', () => {
  const { erros } = validarProduto({ ...valido, sku: 'TS 1', unidade: 'm', preco: -1 });
  assert.deepEqual(erros.map((e) => e.campo).sort(), ['preco', 'sku', 'unidade']);
});

test('quantidade fracionada só para kg e L', () => {
  assert.equal(validarProduto({ ...valido, quantidade: 1.5 }).erros[0].campo, 'quantidade');
  assert.deepEqual(validarProduto({ ...valido, unidade: 'kg', quantidade: 1.5 }).erros, []);
  assert.equal(validarProduto({ ...valido, unidade: 'L', quantidade: 1.0005 }).erros[0].campo, 'quantidade');
});

test('validade precisa ser uma data real AAAA-MM-DD', () => {
  assert.equal(validarProduto({ ...valido, validade: '2026-02-30' }).erros[0].campo, 'validade');
  assert.equal(validarProduto({ ...valido, validade: '30/12/2026' }).erros[0].campo, 'validade');
  assert.equal(validarProduto({ ...valido, validade: '2026-12-30' }).dados.validade, '2026-12-30');
});

test('na edição a quantidade é ignorada', () => {
  const { dados, erros } = validarProduto({ ...valido, quantidade: 'abc' }, { edicao: true });
  assert.deepEqual(erros, []);
  assert.equal('quantidade' in dados, false);
});

test('quantidadeCompativel', () => {
  assert.equal(quantidadeCompativel(3, 'cx'), true);
  assert.equal(quantidadeCompativel(3.2, 'pct'), false);
  assert.equal(quantidadeCompativel(1.001, 'kg'), true);
  assert.equal(quantidadeCompativel(1.0001, 'kg'), false);
});

test('rejeita preço e quantidades acima do limite das colunas', () => {
  assert.equal(validarProduto({ ...valido, preco: 1e9 }).erros[0].campo, 'preco');
  assert.equal(validarProduto({ ...valido, quantidade: 1e8 }).erros[0].campo, 'quantidade');
  assert.equal(validarProduto({ ...valido, quantidade_minima: 1e8 }).erros[0].campo, 'quantidade_minima');
});

test('marca é obrigatória, aparada e com no máximo 60 caracteres', () => {
  assert.equal(validarProduto({ ...valido, marca: '   ' }).erros[0].campo, 'marca');
  assert.equal(validarProduto({ ...valido, marca: 'x'.repeat(61) }).erros[0].campo, 'marca');
  assert.equal(validarProduto({ ...valido, marca: '  Camil  ' }).dados.marca, 'Camil');
});
