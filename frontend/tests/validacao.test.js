import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarProdutoForm } from '../js/validacao.js';

const base = {
  sku: 'TST-1', nome: 'Teste', marca: 'Marca X', categoria_id: '1', unidade: 'un',
  quantidade: '3', quantidade_minima: '1', preco: '2.50', validade: '',
};

test('formulário válido não tem erros', () => {
  assert.deepEqual(validarProdutoForm(base), []);
});

test('campos obrigatórios vazios', () => {
  const erros = validarProdutoForm({ ...base, sku: '', nome: '', marca: '', categoria_id: '', preco: '' });
  assert.deepEqual(erros.map((e) => e.campo).sort(), ['categoria_id', 'marca', 'nome', 'preco', 'sku']);
});

test('marca obrigatória com até 60 caracteres', () => {
  assert.equal(validarProdutoForm({ ...base, marca: '  ' })[0].campo, 'marca');
  assert.equal(validarProdutoForm({ ...base, marca: 'x'.repeat(61) })[0].campo, 'marca');
  assert.deepEqual(validarProdutoForm({ ...base, marca: 'Camil' }), []);
});

test('quantidade inteira para un e fracionada para kg', () => {
  assert.equal(validarProdutoForm({ ...base, quantidade: '1.5' })[0].campo, 'quantidade');
  assert.deepEqual(validarProdutoForm({ ...base, unidade: 'kg', quantidade: '1.5' }), []);
});

test('na edição a quantidade não é validada', () => {
  assert.deepEqual(validarProdutoForm({ ...base, quantidade: '' }, { edicao: true }), []);
});

test('sku com espaço e preço negativo', () => {
  const erros = validarProdutoForm({ ...base, sku: 'A B', preco: '-1' });
  assert.deepEqual(erros.map((e) => e.campo).sort(), ['preco', 'sku']);
});

test('preço e quantidades acima do limite do banco', () => {
  assert.equal(validarProdutoForm({ ...base, preco: '1000000000' })[0].campo, 'preco');
  assert.equal(validarProdutoForm({ ...base, unidade: 'kg', quantidade: '100000000' })[0].campo, 'quantidade');
});
