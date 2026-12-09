import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { access, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { api, prepararBanco, fecharBanco, entrar } from './helpers.js';
import { UPLOADS_DIR } from '../middlewares/upload.js';

// PNG 1x1 transparente
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

let tokenAna;
let tokenBruno;

before(async () => {
  await prepararBanco();
  tokenAna = await entrar('ana@estoque.com');
  tokenBruno = await entrar('bruno@estoque.com');
});
after(fecharBanco);

const existe = (arquivo) => access(path.join(UPLOADS_DIR, arquivo)).then(() => true, () => false);

test('sem token devolve 401', async () => {
  const r = await api.post('/produtos/1/imagem').attach('imagem', PNG, { filename: 'a.png', contentType: 'image/png' });
  assert.equal(r.status, 401);
});

test('dono envia PNG: 200, arquivo salvo e servido em /uploads', async () => {
  const r = await api.post('/produtos/1/imagem').set('Authorization', `Bearer ${tokenAna}`)
    .attach('imagem', PNG, { filename: 'arroz.png', contentType: 'image/png' });
  assert.equal(r.status, 200);
  assert.match(r.body.imagem, /^[0-9a-f-]{36}\.png$/);
  assert.equal(await existe(r.body.imagem), true);
  const publico = await api.get(`/uploads/${r.body.imagem}`);
  assert.equal(publico.status, 200);
});

test('trocar a imagem remove o arquivo antigo', async () => {
  const primeira = (await api.get('/produtos/1')).body.imagem;
  const r = await api.post('/produtos/1/imagem').set('Authorization', `Bearer ${tokenAna}`)
    .attach('imagem', PNG, { filename: 'novo.png', contentType: 'image/png' });
  assert.equal(r.status, 200);
  assert.notEqual(r.body.imagem, primeira);
  assert.equal(await existe(primeira), false);
});

test('arquivo que não é imagem devolve 400', async () => {
  const r = await api.post('/produtos/1/imagem').set('Authorization', `Bearer ${tokenAna}`)
    .attach('imagem', Buffer.from('olá'), { filename: 'nota.txt', contentType: 'text/plain' });
  assert.equal(r.status, 400);
  assert.equal(r.body.erro, 'Formato inválido. Envie JPG, PNG ou WEBP.');
});

test('sem arquivo devolve 400', async () => {
  const r = await api.post('/produtos/1/imagem').set('Authorization', `Bearer ${tokenAna}`);
  assert.equal(r.status, 400);
});

test('não dono devolve 403 e o arquivo enviado é descartado; inexistente 404', async () => {
  const r = await api.post('/produtos/1/imagem').set('Authorization', `Bearer ${tokenBruno}`)
    .attach('imagem', PNG, { filename: 'x.png', contentType: 'image/png' });
  assert.equal(r.status, 403);
  const r404 = await api.post('/produtos/9999/imagem').set('Authorization', `Bearer ${tokenAna}`)
    .attach('imagem', PNG, { filename: 'x.png', contentType: 'image/png' });
  assert.equal(r404.status, 404);
});

test('excluir produto apaga a imagem', async () => {
  const imagem = (await api.get('/produtos/1')).body.imagem;
  const r = await api.delete('/produtos/1').set('Authorization', `Bearer ${tokenAna}`);
  assert.equal(r.status, 204);
  assert.equal(await existe(imagem), false);
});

test('imagens de exemplo são servidas como SVG', async () => {
  const r = await api.get('/uploads/exemplos/caneta-azul-bic.svg');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /image\/svg\+xml/);
});

test('trocar a foto ou excluir produto com imagem de exemplo não apaga a SVG de exemplo', async () => {
  const arquivo = path.join(UPLOADS_DIR, 'exemplos', 'caneta-azul-bic.svg');
  // isca: se o guarda de exemplos/ falhasse, o basename apontaria para este arquivo
  const isca = path.join(UPLOADS_DIR, 'caneta-azul-bic.svg');
  await writeFile(isca, '<svg xmlns="http://www.w3.org/2000/svg"/>');
  try {
    const troca = await api.post('/produtos/9/imagem').set('Authorization', `Bearer ${tokenAna}`)
      .attach('imagem', PNG, { filename: 'caneta.png', contentType: 'image/png' });
    assert.equal(troca.status, 200);
    await access(arquivo);
    const exclusao = await api.delete('/produtos/9').set('Authorization', `Bearer ${tokenAna}`);
    assert.equal(exclusao.status, 204);
    await access(arquivo); // ainda existe
    await access(isca); // a isca também: o guarda de exemplos/ protegeu, não o ENOENT
  } finally {
    await unlink(isca).catch(() => {});
  }
});
