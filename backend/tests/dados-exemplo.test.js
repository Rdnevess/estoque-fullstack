import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access, readdir } from 'node:fs/promises';
import path from 'node:path';
import { ITENS } from '../ferramentas/catalogo.mjs';
import { gerarDados, validarDados, gerarSqlDados, extrairBloco } from '../ferramentas/gerar-dados-exemplo.mjs';
import { estiloMarca } from '../ferramentas/svg-item.mjs';
import { UPLOADS_DIR } from '../middlewares/upload.js';

const dados = gerarDados();

test('catálogo tem pelo menos 100 itens, cada um com 3 ou 4 marcas', () => {
  assert.ok(ITENS.length >= 100, `só ${ITENS.length} itens`);
  for (const item of ITENS) {
    assert.ok(item.marcas.length >= 3 && item.marcas.length <= 4, `${item.slug}: ${item.marcas.length} marcas`);
  }
  assert.equal(new Set(ITENS.map((i) => i.slug)).size, ITENS.length, 'slugs repetidos');
});

test('dados gerados passam em todas as verificações', () => {
  assert.deepEqual(validarDados(dados), []);
  assert.equal(dados.produtos.length, ITENS.reduce((soma, i) => soma + i.marcas.length, 0));
  assert.equal(dados.usuarios.length, 4);
  assert.equal(dados.categorias.length, 10);
});

test('saldo de cada produto é igual à soma do histórico', () => {
  for (const p of dados.produtos) {
    const saldo = dados.movimentacoes
      .filter((m) => m.produto_id === p.id)
      .reduce((s, m) => s + (m.tipo === 'entrada' ? m.quantidadeMilli : -m.quantidadeMilli), 0);
    assert.equal(saldo, p.quantidadeMilli, p.sku);
  }
});

test('há produtos com estoque baixo, vencendo e vencidos', () => {
  const baixo = dados.produtos.filter((p) => p.quantidadeMilli <= p.minimaMilli).length;
  const vencendo = dados.produtos.filter((p) => p.validadeDias !== null && p.validadeDias >= 0 && p.validadeDias <= 30).length;
  const vencidos = dados.produtos.filter((p) => p.validadeDias !== null && p.validadeDias < 0).length;
  assert.ok(baixo > 0 && vencendo > 0 && vencidos > 0, JSON.stringify({ baixo, vencendo, vencidos }));
});

test('gerador é determinístico', () => {
  assert.deepEqual(gerarDados(), dados);
  assert.equal(gerarSqlDados(gerarDados()), gerarSqlDados(dados));
});

test('bloco SQL tem marcadores, 4 usuários e todos os produtos', () => {
  const sql = gerarSqlDados(dados);
  assert.ok(sql.startsWith('-- INÍCIO DADOS GERADOS\n'));
  assert.ok(sql.endsWith('-- FIM DADOS GERADOS\n'));
  assert.match(sql, /'diego@estoque\.com'/);
  assert.equal((sql.match(/^\('[A-Z]{3}-\d{3}-[A-Z0-9]{2,3}',/gm) ?? []).length, dados.produtos.length);
});

test('validarDados detecta cada classe de problema em dados corrompidos', () => {
  const copia = () => structuredClone(dados);

  const dup = copia();
  dup.produtos[1].sku = dup.produtos[0].sku;
  assert.ok(validarDados(dup).some((p) => p.includes('SKU repetido')));

  const imagem = copia();
  imagem.produtos[1].imagem = imagem.produtos[0].imagem;
  assert.ok(validarDados(imagem).some((p) => p.includes('imagem repetida')));

  const saldo = copia();
  saldo.produtos[0].quantidadeMilli += 1000;
  assert.ok(validarDados(saldo).some((p) => p.includes('saldo')));

  const fracao = copia();
  const inteiro = fracao.produtos.find((p) => p.unidade === 'un');
  inteiro.minimaMilli = 1500;
  assert.ok(validarDados(fracao).some((p) => p.includes('fração em unidade inteira')));

  const negativo = copia();
  const saida = negativo.movimentacoes.find((m) => m.tipo === 'saida');
  saida.quantidadeMilli = 1e9;
  assert.ok(validarDados(negativo).some((p) => p.includes('saldo negativo')));
});

test('toda imagem referenciada existe em uploads/exemplos', async () => {
  for (const imagem of new Set(dados.produtos.map((p) => p.imagem))) {
    await access(path.join(UPLOADS_DIR, imagem)); // lança se não existir
  }
});

test('banco.sql versionado está igual ao que o gerador produz (rode npm run gerar-dados)', async () => {
  const banco = await readFile(new URL('../banco.sql', import.meta.url), 'utf8');
  assert.equal(extrairBloco(banco), gerarSqlDados(dados));
});

test('cada produto tem uma imagem própria, nomeada pelo item e pela marca', () => {
  const imagens = dados.produtos.map((p) => p.imagem);
  assert.equal(new Set(imagens).size, dados.produtos.length, 'imagens repetidas entre produtos');
  const arroz = dados.produtos.find((p) => p.slug === 'arroz-branco-5kg' && p.marca === 'Tio João');
  assert.equal(arroz.imagem, 'exemplos/arroz-branco-5kg-tio-joao.svg');
});

test('a pasta exemplos só tem as imagens referenciadas pelos produtos', async () => {
  const esperadas = new Set(dados.produtos.map((p) => p.imagem.replace('exemplos/', '')));
  const arquivos = (await readdir(path.join(UPLOADS_DIR, 'exemplos'))).filter((a) => a.endsWith('.svg'));
  assert.deepEqual(arquivos.sort(), [...esperadas].sort());
});

test('marcas do mesmo item têm cor e padrão diferentes', () => {
  ITENS.forEach((item, indiceItem) => {
    const estilos = item.marcas.map((_, indiceMarca) => estiloMarca(indiceItem, indiceMarca));
    assert.equal(new Set(estilos.map((e) => e.cor)).size, item.marcas.length, `${item.slug}: cores repetidas`);
    assert.equal(new Set(estilos.map((e) => e.padrao)).size, item.marcas.length, `${item.slug}: padrões repetidos`);
  });
});

test('SVG de exemplo traz a marca e o item na etiqueta e usa a cor da marca', async () => {
  const lerSvg = (nome) => readFile(path.join(UPLOADS_DIR, 'exemplos', nome), 'utf8');
  const camil = await lerSvg('arroz-branco-5kg-camil.svg');
  assert.match(camil, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(camil, /<title id="t">Arroz branco 5kg — Camil<\/title>/);
  assert.match(camil, />Camil<\/text>/);
  assert.match(camil, />Arroz branco 5kg<\/text>/);
  assert.match(camil, /🍚/);
  const indiceArroz = ITENS.findIndex((i) => i.slug === 'arroz-branco-5kg');
  assert.ok(camil.includes(estiloMarca(indiceArroz, 0).cor), 'cor da marca ausente');
  const tioJoao = await lerSvg('arroz-branco-5kg-tio-joao.svg');
  assert.notEqual(tioJoao, camil);
  assert.match(tioJoao, />Tio João<\/text>/);
  const embalagem = await lerSvg('detergente-500ml-ype.svg');
  assert.doesNotMatch(embalagem, /font-size="112"/); // sem emoji: usa desenho de embalagem
});
