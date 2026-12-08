import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasVisiveis } from '../js/paginacao.js';

test('uma página só', () => {
  assert.deepEqual(paginasVisiveis(1, 1), [1]);
});

test('início, meio e fim com reticências', () => {
  assert.deepEqual(paginasVisiveis(1, 10), [1, 2, 3, '…', 10]);
  assert.deepEqual(paginasVisiveis(5, 10), [1, '…', 3, 4, 5, 6, 7, '…', 10]);
  assert.deepEqual(paginasVisiveis(4, 10), [1, 2, 3, 4, 5, 6, '…', 10]);
  assert.deepEqual(paginasVisiveis(10, 10), [1, '…', 8, 9, 10]);
});

test('poucas páginas não têm reticências', () => {
  assert.deepEqual(paginasVisiveis(2, 4), [1, 2, 3, 4]);
});
