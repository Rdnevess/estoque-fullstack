# Dados de exemplo ampliados, marcas e paginação — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ampliar os dados de exemplo para 108 itens × 3–4 marcas (~367 produtos) com imagem SVG de referência por item, adicionar o campo `marca` e paginar a listagem.

**Architecture:** Um catálogo de dados (`backend/ferramentas/catalogo.mjs`) alimenta um gerador determinístico (`gerar-dados-exemplo.mjs`) que reescreve apenas o bloco de dados do `banco.sql` e grava as SVGs em `backend/uploads/exemplos/` (versionadas, servidas por `/uploads`). Os testes da API passam a usar um conjunto pequeno e fixo (`tests/dados-teste.sql`) carregado depois do `banco.sql`. A API ganha `marca` (validação, busca, ordenação) e paginação (`{ itens, total, pagina, limite, paginas }`); o frontend ganha o campo/coluna marca e controles de página.

**Tech Stack:** Node.js 24 (ES modules), Express 5, mysql2, MySQL 8.4, `node:test` + supertest, Bootstrap 5.3.3 + JS puro.

**Spec:** `docs/superpowers/specs/2026-12-08-dados-exemplo-marcas-design.md`

## Global Constraints

- Raiz: `C:\Users\PC\Desktop\Aula Web Unemat\estoque-fullstack`; branch `feat/dados-exemplo` (já criado). Nunca `git push` nem merge.
- Commits em português no formato `tipo(escopo): descrição`; rodar `git status --short` antes de cada commit; nunca versionar `.env`, `.env.test`, `node_modules/` nem uploads de usuários (só `backend/uploads/.gitkeep` e `backend/uploads/exemplos/`).
- Nunca imprimir o conteúdo de `backend/.env` ou `backend/.env.test`.
- SQL sempre parametrizado com `?`; ordenação só por mapa fechado com `Object.hasOwn`.
- Mensagens e textos em português do Brasil; estilo existente (arrow functions, sem handlers inline).
- Os arquivos do working tree usam CRLF (autocrlf); ao editar com scripts, aceite `\r?\n`.
- Testes backend: `npm test` em `backend/` (usa `.env.test`, banco `estoque_test`). Frontend: `node --test frontend/tests/` na raiz.
- Usuários de exemplo: Ana (1), Bruno (2), Carla (3), Diego (4), senha `senha123`, hash `$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG`.
- Marca: obrigatória, 1–60 caracteres; mensagem `Informe a marca (até 60 caracteres)`.
- Paginação: `limite` padrão 24, máximo 100; `pagina` padrão 1.

## File Structure

```
backend/
  banco.sql                          T1 (coluna marca, marcadores) · T4 (bloco gerado)
  package.json                       T3 (script gerar-dados)
  ferramentas/catalogo.mjs           T3 — dados: categorias, 108 itens, marcas
  ferramentas/gerar-dados-exemplo.mjs T3 — gerarDados / validarDados / gerarSqlDados / main
  ferramentas/svg-item.mjs           T4 — svgItem(item, categoria)
  uploads/exemplos/*.svg             T4 — geradas (108 arquivos)
  validacao/produto.js               T1 (marca)
  controllers/produtos.js            T1 (marca) · T2 (paginação) · T4 (não apagar exemplos)
  tests/dados-teste.sql              T1 (novo) · T4 (imagem de exemplo no produto 9)
  tests/helpers.js                   T1 (carrega dados-teste.sql)
  tests/validacao.test.js            T1
  tests/produtos-escrita.test.js     T1
  tests/produtos-leitura.test.js     T1 (marca) · T2 (body.itens)
  tests/produtos-paginacao.test.js   T2 (novo)
  tests/dados-exemplo.test.js        T3 (novo) · T4 (imagens existem / banco.sql atualizado)
  tests/imagem.test.js               T4
.gitignore                           T4
frontend/
  index.html                         T5 (campo marca, opção ordenar, placeholder) · T6 (nav paginação)
  js/api.js                          T5 (urlImagem por segmento)
  js/validacao.js                    T5 (marca)
  js/formulario.js                   T5 (campo marca)
  js/ui.js                           T5 (marca no card) · T6 (contagem, renderPaginacao)
  js/main.js                         T5 (títulos com marca) · T6 (estado de página)
  js/paginacao.js                    T6 (novo — paginasVisiveis, pura)
  tests/validacao.test.js            T5
  tests/paginacao.test.js            T6 (novo)
README.md                            T7
```

---

### Task 1: Campo `marca` na API + conjunto fixo de dados de teste

**Files:**
- Modify: `backend/banco.sql`, `backend/validacao/produto.js`, `backend/controllers/produtos.js`, `backend/tests/helpers.js`, `backend/tests/validacao.test.js`, `backend/tests/produtos-escrita.test.js`, `backend/tests/produtos-leitura.test.js`
- Create: `backend/tests/dados-teste.sql`

**Interfaces:**
- Produces: coluna `produtos.marca VARCHAR(60) NOT NULL`; `validarProduto` devolve `dados.marca` (string aparada); busca em `nome|sku|fornecedor|marca`; `COLUNAS_ORDENACAO.marca = 'p.marca'`; `banco.sql` contém as linhas exatas `-- INÍCIO DADOS GERADOS` e `-- FIM DADOS GERADOS` delimitando todo o seed (Task 4 substitui o miolo); `prepararBanco()` roda `banco.sql` e depois `tests/dados-teste.sql`.

- [ ] **Step 1: Criar `backend/tests/dados-teste.sql`**

```sql
-- Conjunto pequeno e FIXO usado pelos testes automatizados.
-- Não é o seed de demonstração (esse fica no banco.sql). Os testes contam com estes valores exatos.
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE movimentacoes;
TRUNCATE TABLE produtos;
TRUNCATE TABLE categorias;
TRUNCATE TABLE usuarios;
SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO usuarios (nome, email, senha_hash) VALUES
('Ana Souza',   'ana@estoque.com',   '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG'),
('Bruno Lima',  'bruno@estoque.com', '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG');

INSERT INTO categorias (nome) VALUES
('Alimentos'), ('Bebidas'), ('Limpeza'), ('Escritório'), ('Eletrônicos'), ('Ferramentas');

INSERT INTO produtos (sku, nome, marca, descricao, categoria_id, unidade, quantidade, quantidade_minima, preco, fornecedor, localizacao, validade, usuario_id) VALUES
('ALI-001', 'Arroz branco 5kg', 'Camil', 'Arroz tipo 1, pacote de 5 kg.', 1, 'pct', 40, 10, 27.90, 'Distribuidora Sinop', 'Corredor A / Prat. 1', CURDATE() + INTERVAL 180 DAY, 1),
('ALI-002', 'Feijão carioca 1kg', 'Kicaldo', 'Feijão carioca tipo 1.', 1, 'pct', 6, 15, 8.49, 'Distribuidora Sinop', 'Corredor A / Prat. 2', CURDATE() + INTERVAL 20 DAY, 1),
('ALI-003', 'Leite UHT integral (caixa 12 un)', 'Italac', 'Caixa com 12 litros.', 1, 'cx', 3, 5, 54.90, 'Laticínios Teles Pires', 'Câmara fria', CURDATE() - INTERVAL 5 DAY, 2),
('BEB-001', 'Água mineral 500ml (caixa 12 un)', 'Crystal', NULL, 2, 'cx', 25, 10, 18.00, 'Águas do Norte', 'Corredor B / Prat. 1', CURDATE() + INTERVAL 300 DAY, 2),
('BEB-002', 'Café torrado 500g', 'Pilão', 'Café torrado e moído.', 2, 'pct', 12, 8, 19.90, 'Café Cerrado', 'Corredor B / Prat. 2', CURDATE() + INTERVAL 12 DAY, 1),
('LIM-001', 'Detergente neutro 500ml', 'Ypê', NULL, 3, 'un', 48, 24, 2.79, 'Limpa Bem', 'Corredor C / Prat. 1', NULL, 1),
('LIM-002', 'Álcool 70%', 'Tupi', 'Vendido a granel, por litro.', 3, 'L', 8.5, 10, 9.90, 'Limpa Bem', 'Corredor C / Prat. 2', CURDATE() + INTERVAL 400 DAY, 2),
('ESC-001', 'Papel A4 (caixa 10 resmas)', 'Chamex', 'Resmas de 500 folhas, 75 g/m².', 4, 'cx', 15, 5, 189.90, 'Papelaria Central', 'Sala 2', NULL, 2),
('ESC-002', 'Caneta esferográfica azul', 'BIC', NULL, 4, 'un', 120, 50, 1.50, 'Papelaria Central', 'Sala 2 / Gaveta 1', NULL, 1),
('ELE-001', 'Mouse USB', 'Logitech', 'Mouse óptico com fio.', 5, 'un', 7, 5, 39.90, 'TecInfo', 'Almoxarifado TI', NULL, 2),
('ELE-002', 'Cabo HDMI 2m', 'Multilaser', NULL, 5, 'un', 2, 4, 24.90, 'TecInfo', 'Almoxarifado TI', NULL, 1),
('FER-001', 'Parafuso 6mm', 'Ciser', 'Vendido por quilo.', 6, 'kg', 3.25, 1, 32.00, 'Ferragens Mato Grosso', 'Galpão / Caixa 7', NULL, 2);

INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, observacao) VALUES
(1, 1, 'entrada', 50, 'Estoque inicial'),
(1, 2, 'saida', 10, 'Requisição da cozinha'),
(2, 1, 'entrada', 20, 'Estoque inicial'),
(2, 2, 'saida', 14, 'Requisição da cozinha'),
(3, 2, 'entrada', 3, 'Estoque inicial'),
(4, 2, 'entrada', 25, 'Estoque inicial'),
(5, 1, 'entrada', 12, 'Estoque inicial'),
(6, 1, 'entrada', 48, 'Estoque inicial'),
(7, 2, 'entrada', 8.5, 'Estoque inicial'),
(8, 2, 'entrada', 15, 'Estoque inicial'),
(9, 1, 'entrada', 150, 'Estoque inicial'),
(9, 2, 'saida', 30, 'Distribuição para as salas'),
(10, 2, 'entrada', 7, 'Estoque inicial'),
(11, 1, 'entrada', 2, 'Estoque inicial'),
(12, 2, 'entrada', 5, 'Estoque inicial'),
(12, 1, 'saida', 1.75, 'Manutenção do galpão');
```

- [ ] **Step 2: Alterar `backend/tests/helpers.js` para carregar o conjunto fixo**

Em `prepararBanco`, substituir
```js
  await conexao.query(ajustado);
  await conexao.end();
```
por
```js
  await conexao.query(ajustado); // prova que o banco.sql completo roda
  // Troca o seed de demonstração pelo conjunto pequeno e fixo que os testes esperam
  const dadosTeste = await readFile(new URL('./dados-teste.sql', import.meta.url), 'utf8');
  await conexao.query(dadosTeste);
  await conexao.end();
```

- [ ] **Step 3: Escrever os testes que falham**

Em `backend/tests/validacao.test.js`:
- no objeto `valido`, acrescentar `marca: 'Marca Teste',` logo após `nome: 'Produto teste',`;
- no teste `'campos obrigatórios ausentes geram erros por campo'`, a lista esperada passa a ser `['categoria_id', 'marca', 'nome', 'preco', 'quantidade', 'sku']`;
- acrescentar ao final:
```js
test('marca é obrigatória, aparada e com no máximo 60 caracteres', () => {
  assert.equal(validarProduto({ ...valido, marca: '   ' }).erros[0].campo, 'marca');
  assert.equal(validarProduto({ ...valido, marca: 'x'.repeat(61) }).erros[0].campo, 'marca');
  assert.equal(validarProduto({ ...valido, marca: '  Camil  ' }).dados.marca, 'Camil');
});
```

Em `backend/tests/produtos-escrita.test.js`:
- no objeto `novo`, acrescentar `marca: 'Maped',` após `nome: 'Grampeador',`;
- nos dois corpos literais de PUT que não usam `novo` (testes `'PUT pelo dono atualiza…'`, `'PUT inválido… 409'` — só o segundo objeto, o do `duplicado` — e `'PUT com unidade incompatível…'`), acrescentar `marca: 'Camil'` (arroz/feijão) e `marca: 'Ciser'` (parafuso);
- no teste `'POST cria com dono do token…'`, acrescentar `assert.equal(r.body.marca, 'Maped');` após `assert.equal(r.body.sku, 'TST-100');`;
- acrescentar ao final:
```js
test('POST sem marca devolve 400 no campo marca', async () => {
  const { marca, ...semMarca } = novo;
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
```

Em `backend/tests/produtos-leitura.test.js`, acrescentar ao final:
```js
test('busca encontra pela marca e ordena por marca', async () => {
  const porMarca = await api.get('/produtos').query({ busca: 'logitech' });
  assert.deepEqual(porMarca.body.map((p) => p.sku), ['ELE-001']);
  assert.equal(porMarca.body[0].marca, 'Logitech');
  const asc = await api.get('/produtos').query({ ordenar: 'marca', ordem: 'asc' });
  assert.equal(asc.body[0].marca, 'BIC');
  const desc = await api.get('/produtos').query({ ordenar: 'marca', ordem: 'desc' });
  assert.equal(desc.body[0].marca, 'Ypê');
});
```

- [ ] **Step 4: Rodar e ver falhar**

Run (em `backend/`): `npm test`
Expected: FAIL — o `dados-teste.sql` usa a coluna `marca`, que ainda não existe (`ER_BAD_FIELD_ERROR` em `prepararBanco`), e os testes de validação de marca falham.

- [ ] **Step 5: Alterar o schema em `backend/banco.sql`**

Na tabela `produtos`, após a linha `  nome VARCHAR(120) NOT NULL,` inserir `  marca VARCHAR(60) NOT NULL,`; e imediatamente antes da linha `  CONSTRAINT chk_produtos_quantidade CHECK (quantidade >= 0),` inserir `  INDEX idx_produtos_marca (marca),`.

Substituir **todo o seed** — da linha `-- Usuários (senha: senha123, hash bcrypt custo 10)` até o fim do arquivo — por este bloco (provisório; a Task 4 o regenera):
```sql
-- INÍCIO DADOS GERADOS
-- Bloco provisório; será substituído por: npm run gerar-dados
INSERT INTO usuarios (nome, email, senha_hash) VALUES
('Ana Souza',   'ana@estoque.com',   '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG'),
('Bruno Lima',  'bruno@estoque.com', '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG');

INSERT INTO categorias (nome) VALUES
('Alimentos'), ('Bebidas'), ('Limpeza'), ('Escritório'), ('Eletrônicos'), ('Ferramentas');

INSERT INTO produtos (sku, nome, marca, descricao, categoria_id, unidade, quantidade, quantidade_minima, preco, fornecedor, localizacao, validade, usuario_id) VALUES
('ALI-001', 'Arroz branco 5kg', 'Camil', 'Arroz tipo 1, pacote de 5 kg.', 1, 'pct', 40, 10, 27.90, 'Distribuidora Sinop', 'Corredor A / Prat. 1', CURDATE() + INTERVAL 180 DAY, 1);

INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, observacao) VALUES
(1, 1, 'entrada', 40, 'Estoque inicial');
-- FIM DADOS GERADOS
```

- [ ] **Step 6: Validação da marca em `backend/validacao/produto.js`**

No objeto `dados`, após `nome: texto(corpo.nome),` inserir `marca: texto(corpo.marca),`. Após o bloco que valida `nome` (o `if (dados.nome.length < 2 …)`), inserir:
```js
  if (!dados.marca || dados.marca.length > 60) {
    erros.push({ campo: 'marca', mensagem: 'Informe a marca (até 60 caracteres)' });
  }
```

- [ ] **Step 7: Marca no controller `backend/controllers/produtos.js`**

1. Em `COLUNAS_ORDENACAO`, após `nome: 'p.nome',` inserir `marca: 'p.marca',`.
2. Em `listarProdutos`, trocar
```js
    const condicoes = ['(p.nome LIKE ? OR p.sku LIKE ? OR p.fornecedor LIKE ?)'];
    const valores = [termo, termo, termo];
```
por
```js
    const condicoes = ['(p.nome LIKE ? OR p.sku LIKE ? OR p.fornecedor LIKE ? OR p.marca LIKE ?)'];
    const valores = [termo, termo, termo, termo];
```
3. Em `criarProduto`, trocar a lista de colunas e valores do INSERT para incluir `marca` logo após `nome`:
```js
      `INSERT INTO produtos (sku, nome, marca, descricao, categoria_id, unidade, quantidade, quantidade_minima,
                             preco, fornecedor, localizacao, validade, usuario_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [dados.sku, dados.nome, dados.marca, dados.descricao, dados.categoria_id, dados.unidade, dados.quantidade,
        dados.quantidade_minima, dados.preco, dados.fornecedor, dados.localizacao, dados.validade,
        req.usuario.id], // dono vem do TOKEN
```
4. Em `atualizarProduto`, trocar o UPDATE por:
```js
      `UPDATE produtos
          SET sku = ?, nome = ?, marca = ?, descricao = ?, categoria_id = ?, unidade = ?, quantidade_minima = ?,
              preco = ?, fornecedor = ?, localizacao = ?, validade = ?
        WHERE id = ?`,
      [dados.sku, dados.nome, dados.marca, dados.descricao, dados.categoria_id, dados.unidade, dados.quantidade_minima,
        dados.preco, dados.fornecedor, dados.localizacao, dados.validade, produto.id],
```

- [ ] **Step 8: Rodar os testes**

Run (em `backend/`): `npm test`
Expected: PASS — todos (54 anteriores + 4 novos = 58).

- [ ] **Step 9: Commit**

```bash
git status --short
git add backend/banco.sql backend/validacao/produto.js backend/controllers/produtos.js backend/tests/helpers.js backend/tests/dados-teste.sql backend/tests/validacao.test.js backend/tests/produtos-escrita.test.js backend/tests/produtos-leitura.test.js
git commit -m "feat(api): campo marca e conjunto fixo de dados para os testes"
```

---

### Task 2: Paginação de `GET /produtos`

**Files:**
- Modify: `backend/controllers/produtos.js`, `backend/tests/produtos-leitura.test.js`
- Create: `backend/tests/produtos-paginacao.test.js`

**Interfaces:**
- Consumes: `listarProdutos` da Task 1.
- Produces: `GET /produtos` responde **sempre** `{ itens: Produto[], total: number, pagina: number, limite: number, paginas: number }` (`paginas = max(1, ceil(total/limite))`); `pagina` inteiro 1..1_000_000 (padrão 1), `limite` inteiro 1..100 (padrão 24); inválido → padrão.

- [ ] **Step 1: Escrever o teste que falha — `backend/tests/produtos-paginacao.test.js`**

```js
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL — `r.body.itens` é `undefined` (a API ainda devolve um array).

- [ ] **Step 3: Implementar em `backend/controllers/produtos.js`**

Antes de `export const buscarProdutoPorId`, inserir:
```js
const LIMITE_PADRAO = 24;
const LIMITE_MAXIMO = 100;
const PAGINA_MAXIMA = 1_000_000;

const inteiroNaFaixa = (valor, minimo, maximo, padrao) => {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= minimo && numero <= maximo ? numero : padrao;
};
```

Em `listarProdutos`, substituir o trecho desde `const [linhas] = await pool.query(` até `return res.status(200).json(linhas);` por:
```js
    const limite = inteiroNaFaixa(req.query.limite, 1, LIMITE_MAXIMO, LIMITE_PADRAO);
    const pagina = inteiroNaFaixa(req.query.pagina, 1, PAGINA_MAXIMA, 1);
    const where = condicoes.join(' AND ');

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM produtos p WHERE ${where}`, valores);
    const [itens] = await pool.query(
      `${SELECT_PRODUTO} WHERE ${where} ORDER BY ${coluna} ${direcao}, p.id ASC LIMIT ? OFFSET ?`,
      [...valores, limite, (pagina - 1) * limite],
    );
    return res.status(200).json({
      itens, total, pagina, limite, paginas: Math.max(1, Math.ceil(total / limite)),
    });
```

- [ ] **Step 4: Ajustar `backend/tests/produtos-leitura.test.js` ao novo formato**

Em todo o arquivo, nas respostas de `api.get('/produtos')` (não em `/produtos/resumo` nem `/produtos/:id`), trocar `.body.` por `.body.itens.` e `r.body.length`/`r.body.find` por `r.body.itens.length`/`r.body.itens.find`. Concretamente:
- `r.body.length` → `r.body.itens.length` (testes 1 e "chaves herdadas");
- `r.body.find(` → `r.body.itens.find(`;
- `porNome.body.map` → `porNome.body.itens.map`; `porFornecedor.body.length` → `porFornecedor.body.itens.length`; `porSku.body.length` → `porSku.body.itens.length`;
- `eletronicos.body.length`, `baixo.body.map`, `vencendo.body.map`, `vencido.body.map`, `validade.body.map` → `….body.itens.…`;
- `desc.body[0]`, `asc.body[0]` → `….body.itens[0]` (nos dois testes de ordenação, inclusive o de marca);
- `invalido.body.map`, `padrao.body.map` → `….body.itens.map`;
- teste de SQL injection: `assert.deepEqual(r.body, []);` → `assert.deepEqual(r.body.itens, []);`;
- teste de marca: `porMarca.body.map` / `porMarca.body[0]` → `porMarca.body.itens.map` / `porMarca.body.itens[0]`.

- [ ] **Step 5: Rodar os testes**

Run: `npm test`
Expected: PASS — 58 + 5 = 63.

- [ ] **Step 6: Commit**

```bash
git add backend/controllers/produtos.js backend/tests/produtos-leitura.test.js backend/tests/produtos-paginacao.test.js
git commit -m "feat(api): paginação da listagem de produtos"
```

---

### Task 3: Catálogo e gerador de dados (funções puras)

**Files:**
- Create: `backend/ferramentas/catalogo.mjs`, `backend/ferramentas/gerar-dados-exemplo.mjs`, `backend/tests/dados-exemplo.test.js`
- Modify: `backend/package.json`

**Interfaces:**
- Produces (`gerar-dados-exemplo.mjs`):
  - `gerarDados() → { usuarios, categorias, produtos, movimentacoes }` (puro, determinístico). `produtos[i]`: `{ id, sku, nome, marca, descricao, categoria_id, unidade, quantidadeMilli, minimaMilli, preco, fornecedor, localizacao, validadeDias (number|null), imagem: 'exemplos/<slug>.svg', slug, usuario_id, minutos }`. `movimentacoes[i]`: `{ produto_id, usuario_id, tipo, quantidadeMilli, observacao, minutos }` (minutos atrás de agora).
  - `validarDados(dados) → string[]` (lista de problemas; vazia = ok).
  - `gerarSqlDados(dados) → string` (bloco SQL com LF, começa em `-- INÍCIO DADOS GERADOS` e termina em `-- FIM DADOS GERADOS\n`).
  - `extrairBloco(textoSql) → string` (bloco entre os marcadores, inclusive, com EOL normalizado para LF).
  - `MARCADOR_INICIO`, `MARCADOR_FIM`.
- `catalogo.mjs` exporta `EMBALAGENS`, `CATEGORIAS` (com `prefixo`, `cor`, `fundo`, `prateleira`, `fornecedores`, `locais`) e `ITENS` (108).

- [ ] **Step 1: Criar `backend/ferramentas/catalogo.mjs`**

```js
// Catálogo dos dados de exemplo (só dados). Gerado em banco.sql por: npm run gerar-dados
// Marca: sufixo "+" = linha premium, "-" = popular, sem sufixo = padrão.
// visual: um emoji OU o nome de uma embalagem desenhada (lista EMBALAGENS).

export const EMBALAGENS = ['frasco', 'caixa', 'pacote', 'rolo', 'lata', 'garrafa', 'saco', 'pote'];

export const CATEGORIAS = [
  { nome: 'Alimentos', prefixo: 'ALI', cor: '#c8962c', fundo: '#fdf3df', prateleira: '#e4cfa4',
    fornecedores: ['Distribuidora Sinop', 'Atacadão Norte', 'Comercial Teles Pires'],
    locais: ['Corredor A / Prat. 1', 'Corredor A / Prat. 2', 'Corredor A / Prat. 3'] },
  { nome: 'Bebidas', prefixo: 'BEB', cor: '#2f80c9', fundo: '#e6f1fb', prateleira: '#bcd6ef',
    fornecedores: ['Águas do Norte', 'Bebidas Mato Grosso', 'Distribuidora Sinop'],
    locais: ['Corredor B / Prat. 1', 'Corredor B / Prat. 2', 'Câmara de bebidas'] },
  { nome: 'Laticínios e Frios', prefixo: 'LAT', cor: '#3d8fa6', fundo: '#e8f5f8', prateleira: '#bfe0e8',
    fornecedores: ['Laticínios Teles Pires', 'Frigorífico Sinop', 'Atacadão Norte'],
    locais: ['Câmara fria 1', 'Câmara fria 2', 'Balcão refrigerado'] },
  { nome: 'Hortifrúti', prefixo: 'HOR', cor: '#4c9a2a', fundo: '#ecf7e6', prateleira: '#c6e3b6',
    fornecedores: ['Ceasa MT', 'Cooperativa Agrícola Sinop', 'Hortifruti Sinop'],
    locais: ['Setor hortifrúti / Banca 1', 'Setor hortifrúti / Banca 2', 'Câmara de frutas'] },
  { nome: 'Higiene Pessoal', prefixo: 'HIG', cor: '#b05fa8', fundo: '#f7ecf6', prateleira: '#e3c6e0',
    fornecedores: ['Distribuidora Bem Estar', 'Atacadão Norte', 'Comercial Teles Pires'],
    locais: ['Corredor D / Prat. 1', 'Corredor D / Prat. 2', 'Corredor D / Prat. 3'] },
  { nome: 'Limpeza', prefixo: 'LIM', cor: '#1f9c7c', fundo: '#e5f5f0', prateleira: '#b6e0d3',
    fornecedores: ['Limpa Bem', 'Química Sinop', 'Atacadão Norte'],
    locais: ['Corredor C / Prat. 1', 'Corredor C / Prat. 2', 'Depósito de químicos'] },
  { nome: 'Escritório', prefixo: 'ESC', cor: '#d0663a', fundo: '#fbede6', prateleira: '#efc9b8',
    fornecedores: ['Papelaria Central', 'Office Mato Grosso', 'Kalunga Atacado'],
    locais: ['Sala 2 / Armário 1', 'Sala 2 / Armário 2', 'Sala 2 / Gaveteiro'] },
  { nome: 'Eletrônicos', prefixo: 'ELE', cor: '#4b5bbf', fundo: '#ecedfa', prateleira: '#c7cbee',
    fornecedores: ['TecInfo', 'Eletro Norte Distribuidora', 'InfoShop Sinop'],
    locais: ['Almoxarifado TI / Prat. 1', 'Almoxarifado TI / Prat. 2', 'Almoxarifado TI / Cofre'] },
  { nome: 'Ferramentas', prefixo: 'FER', cor: '#56606b', fundo: '#eef1f5', prateleira: '#cfd6df',
    fornecedores: ['Ferragens Mato Grosso', 'Casa do Construtor Sinop', 'Ferramentas Teles Pires'],
    locais: ['Galpão / Bancada', 'Galpão / Caixa 7', 'Galpão / Painel de ferramentas'] },
  { nome: 'Descartáveis', prefixo: 'DES', cor: '#8a7a5c', fundo: '#f4f1ea', prateleira: '#ddd4c2',
    fornecedores: ['Embalagens Sinop', 'Atacadão Norte', 'Descartáveis MT'],
    locais: ['Corredor E / Prat. 1', 'Corredor E / Prat. 2', 'Corredor E / Prat. 3'] },
];

const item = (categoria, slug, nome, unidade, preco, validadeDias, visual, marcas) =>
  ({ categoria, slug, nome, unidade, preco, validadeDias, visual, marcas });

export const ITENS = [
  // Alimentos
  item('ALI', 'arroz-branco-5kg', 'Arroz branco 5kg', 'pct', 27.9, 365, '🍚', ['Camil', 'Tio João+', 'Prato Fino+', 'Namorado-']),
  item('ALI', 'feijao-carioca-1kg', 'Feijão carioca 1kg', 'pct', 8.49, 300, 'saco', ['Camil', 'Kicaldo', 'Broto Legal-', 'Tio João+']),
  item('ALI', 'acucar-refinado-1kg', 'Açúcar refinado 1kg', 'pct', 4.99, 540, 'saco', ['União+', 'Da Barra', 'Caravelas-']),
  item('ALI', 'cafe-torrado-500g', 'Café torrado e moído 500g', 'pct', 19.9, 240, '☕', ['Pilão', 'Melitta+', '3 Corações', 'Café do Ponto+']),
  item('ALI', 'macarrao-espaguete-500g', 'Macarrão espaguete 500g', 'pct', 4.29, 540, '🍝', ['Barilla+', 'Renata', 'Adria', 'Dona Benta-']),
  item('ALI', 'oleo-soja-900ml', 'Óleo de soja 900ml', 'un', 7.49, 365, 'garrafa', ['Soya', 'Liza', 'Concórdia-']),
  item('ALI', 'farinha-trigo-1kg', 'Farinha de trigo 1kg', 'pct', 5.29, 240, 'saco', ['Dona Benta', 'Renata', 'Anaconda-']),
  item('ALI', 'sal-refinado-1kg', 'Sal refinado 1kg', 'pct', 2.19, 720, 'saco', ['Cisne+', 'Lebre', 'Norsal-']),
  item('ALI', 'biscoito-cream-cracker', 'Biscoito cream cracker 400g', 'pct', 5.49, 240, '🍪', ['Vitarella', 'Piraquê+', 'Marilan', 'Mabel-']),
  item('ALI', 'molho-tomate-340g', 'Molho de tomate 340g', 'un', 2.99, 540, '🥫', ['Pomarola', 'Quero-', 'Heinz+', 'Fugini-']),
  item('ALI', 'atum-lata-170g', 'Atum em lata 170g', 'un', 9.9, 900, '🐟', ['Gomes da Costa', 'Coqueiro+', '88-']),
  // Bebidas
  item('BEB', 'agua-mineral-fardo', 'Água mineral 500ml (fardo 12)', 'cx', 18, 365, '💧', ['Crystal', 'Bonafont', 'Minalba+', 'Indaiá-']),
  item('BEB', 'refrigerante-cola-2l', 'Refrigerante cola 2L', 'un', 9.49, 180, '🥤', ['Coca-Cola+', 'Pepsi', 'Dolly-']),
  item('BEB', 'refrigerante-guarana-2l', 'Refrigerante guaraná 2L', 'un', 7.99, 180, '🥤', ['Guaraná Antarctica+', 'Kuat', 'Dolly-']),
  item('BEB', 'suco-laranja-1l', 'Suco de laranja 1L', 'un', 8.99, 180, '🧃', ['Del Valle', 'Natural One+', 'Maguary-']),
  item('BEB', 'cha-mate-25-saches', 'Chá mate 25 sachês', 'cx', 6.49, 540, '🍵', ['Leão+', 'Real', 'Mate Laranjeiras-']),
  item('BEB', 'achocolatado-400g', 'Achocolatado em pó 400g', 'un', 8.99, 365, '🍫', ['Nescau+', 'Toddy', 'Italac-']),
  item('BEB', 'cerveja-lata-fardo', 'Cerveja lata 350ml (fardo 12)', 'cx', 39.9, 180, '🍺', ['Heineken+', 'Brahma', 'Skol-', 'Itaipava-']),
  item('BEB', 'energetico-250ml', 'Energético 250ml', 'un', 8.49, 365, '⚡', ['Red Bull+', 'Monster', 'TNT-']),
  item('BEB', 'agua-coco-1l', 'Água de coco 1L', 'un', 9.99, 180, '🥥', ['Kero Coco', 'Obrigado+', 'Sococo-']),
  item('BEB', 'isotonico-500ml', 'Isotônico 500ml', 'un', 5.99, 270, 'garrafa', ['Gatorade+', 'Powerade', 'i9-']),
  // Laticínios e Frios
  item('LAT', 'leite-uht-caixa', 'Leite UHT integral (caixa 12 un)', 'cx', 54.9, 120, '🥛', ['Italac-', 'Piracanjuba', 'Parmalat+', 'Ninho+']),
  item('LAT', 'queijo-mussarela-kg', 'Queijo mussarela (kg)', 'kg', 42.9, 45, '🧀', ['Tirolez+', 'Polenghi', 'Président+', 'Quatá-']),
  item('LAT', 'presunto-cozido-kg', 'Presunto cozido (kg)', 'kg', 29.9, 30, '🍖', ['Sadia+', 'Perdigão', 'Seara', 'Aurora-']),
  item('LAT', 'manteiga-200g', 'Manteiga com sal 200g', 'un', 12.9, 90, '🧈', ['Aviação+', 'Président+', 'Itambé', 'Tirolez']),
  item('LAT', 'iogurte-natural-170g', 'Iogurte natural 170g', 'un', 3.49, 30, 'pote', ['Nestlé', 'Danone+', 'Batavo', 'Itambé-']),
  item('LAT', 'requeijao-200g', 'Requeijão cremoso 200g', 'un', 8.99, 60, 'pote', ['Catupiry+', 'Vigor', 'Poços de Caldas', 'Itambé-']),
  item('LAT', 'creme-leite-200g', 'Creme de leite 200g', 'un', 3.99, 300, 'caixa', ['Nestlé+', 'Itambé', 'Piracanjuba-']),
  item('LAT', 'leite-condensado-395g', 'Leite condensado 395g', 'un', 6.49, 360, 'lata', ['Moça+', 'Piracanjuba', 'Italac-']),
  item('LAT', 'mortadela-kg', 'Mortadela (kg)', 'kg', 18.9, 30, '🥓', ['Ceratti+', 'Sadia', 'Perdigão-']),
  item('LAT', 'queijo-prato-kg', 'Queijo prato (kg)', 'kg', 44.9, 45, '🧀', ['Tirolez+', 'Quatá', 'Polenghi-']),
  item('LAT', 'salsicha-kg', 'Salsicha (kg)', 'kg', 15.9, 45, '🌭', ['Sadia', 'Perdigão', 'Seara-', 'Aurora']),
  // Hortifrúti
  item('HOR', 'banana-prata-kg', 'Banana prata (kg)', 'kg', 6.99, 7, '🍌', ['Ceasa MT-', 'Hortifruti Sinop', 'Fazenda Boa Vista+']),
  item('HOR', 'maca-gala-kg', 'Maçã gala (kg)', 'kg', 9.99, 21, '🍎', ['Fischer+', 'Ceasa MT-', 'Hortifruti Sinop']),
  item('HOR', 'tomate-kg', 'Tomate (kg)', 'kg', 7.49, 10, '🍅', ['Ceasa MT-', 'Sítio Verde', 'Hortifruti Sinop', 'Fazenda Boa Vista+']),
  item('HOR', 'batata-kg', 'Batata inglesa (kg)', 'kg', 5.99, 30, '🥔', ['Ceasa MT-', 'Sítio Verde', 'Fazenda Boa Vista+']),
  item('HOR', 'cebola-kg', 'Cebola (kg)', 'kg', 4.99, 30, '🧅', ['Ceasa MT-', 'Hortifruti Sinop', 'Sítio Verde']),
  item('HOR', 'alface-crespa', 'Alface crespa', 'un', 3.49, 5, '🥬', ['Sítio Verde', 'Hortifruti Sinop', 'Fazenda Boa Vista+']),
  item('HOR', 'cenoura-kg', 'Cenoura (kg)', 'kg', 5.49, 21, '🥕', ['Ceasa MT-', 'Sítio Verde', 'Hortifruti Sinop']),
  item('HOR', 'laranja-pera-kg', 'Laranja pera (kg)', 'kg', 4.49, 21, '🍊', ['Ceasa MT-', 'Fazenda Boa Vista+', 'Hortifruti Sinop', 'Sítio Verde']),
  item('HOR', 'alho-kg', 'Alho (kg)', 'kg', 29.9, 90, '🧄', ['Ceasa MT-', 'Hortifruti Sinop', 'Fazenda Boa Vista+']),
  item('HOR', 'limao-tahiti-kg', 'Limão tahiti (kg)', 'kg', 5.99, 21, '🍋', ['Ceasa MT-', 'Sítio Verde', 'Hortifruti Sinop']),
  // Higiene Pessoal
  item('HIG', 'sabonete-90g', 'Sabonete 90g', 'un', 2.49, null, '🧼', ['Dove+', 'Lux', 'Protex', 'Palmolive']),
  item('HIG', 'creme-dental-90g', 'Creme dental 90g', 'un', 4.99, null, 'caixa', ['Colgate', 'Sorriso-', 'Oral-B+', 'Close Up']),
  item('HIG', 'shampoo-350ml', 'Shampoo 350ml', 'un', 14.9, null, '🧴', ['Pantene+', 'Elseve', 'Seda-', 'Head & Shoulders+']),
  item('HIG', 'condicionador-350ml', 'Condicionador 350ml', 'un', 15.9, null, 'frasco', ['Pantene+', 'Elseve', 'Seda-']),
  item('HIG', 'desodorante-aerosol', 'Desodorante aerosol 150ml', 'un', 13.9, null, 'lata', ['Rexona', 'Dove+', 'Nivea', 'Axe']),
  item('HIG', 'papel-higienico-12', 'Papel higiênico (12 rolos)', 'pct', 19.9, null, '🧻', ['Neve+', 'Mili', 'Sublime', 'Personal-']),
  item('HIG', 'escova-dental', 'Escova dental', 'un', 6.99, null, 'caixa', ['Colgate', 'Oral-B+', 'Condor-']),
  item('HIG', 'fio-dental-50m', 'Fio dental 50m', 'un', 8.49, null, 'caixa', ['Oral-B+', 'Colgate', "Johnson's"]),
  item('HIG', 'absorvente-8', 'Absorvente (8 unidades)', 'pct', 5.99, null, 'pacote', ['Always+', 'Intimus', 'Sempre Livre']),
  item('HIG', 'lenco-umedecido', 'Lenço umedecido (50 un)', 'pct', 9.9, null, 'pacote', ['Huggies+', 'Pampers+', "Johnson's", 'Personal-']),
  item('HIG', 'algodao-50g', 'Algodão 50g', 'pct', 4.49, null, 'pacote', ['Apolo', 'Cremer+', 'Topz-']),
  // Limpeza
  item('LIM', 'detergente-500ml', 'Detergente neutro 500ml', 'un', 2.79, null, 'frasco', ['Ypê', 'Limpol', 'Minuano-']),
  item('LIM', 'agua-sanitaria-2l', 'Água sanitária 2L', 'un', 7.49, null, 'garrafa', ['Qboa+', 'Ypê', 'Candura-']),
  item('LIM', 'desinfetante-2l', 'Desinfetante 2L', 'un', 9.9, null, 'garrafa', ['Pinho Sol+', 'Veja', 'Ypê', 'Kalipto-']),
  item('LIM', 'sabao-po-1kg', 'Sabão em pó 1kg', 'cx', 14.9, null, 'caixa', ['Omo+', 'Ariel+', 'Brilhante', 'Tixan Ypê-']),
  item('LIM', 'amaciante-2l', 'Amaciante 2L', 'un', 13.9, null, 'garrafa', ['Comfort+', 'Downy+', 'Mon Bijou', 'Ypê-']),
  item('LIM', 'esponja-multiuso', 'Esponja multiuso (pct 4)', 'pct', 5.49, null, '🧽', ['Scotch-Brite+', 'Assolan', 'Bettanin-']),
  item('LIM', 'alcool-70', 'Álcool 70%', 'L', 9.9, null, 'frasco', ['Tupi', 'Itajá', 'Coperalcool-']),
  item('LIM', 'saco-lixo-100l', 'Saco de lixo 100L (rolo 10)', 'pct', 12.9, null, 'rolo', ['Dover Roll+', 'Embalixo', 'Plastilix-']),
  item('LIM', 'limpa-vidros-500ml', 'Limpa-vidros 500ml', 'un', 11.9, null, 'frasco', ['Veja+', 'Mr Músculo', 'Uau-']),
  item('LIM', 'vassoura-nylon', 'Vassoura de nylon', 'un', 18.9, null, '🧹', ['Bettanin+', 'Noviça', 'Condor', 'Sanremo-']),
  item('LIM', 'pano-chao', 'Pano de chão', 'un', 4.99, null, 'pacote', ['Bettanin', 'Alklin+', 'Esfrebom-']),
  // Escritório
  item('ESC', 'papel-a4-caixa', 'Papel A4 (caixa 10 resmas)', 'cx', 189.9, null, 'caixa', ['Chamex+', 'Report', 'Double A+', 'Copimax-']),
  item('ESC', 'caneta-azul', 'Caneta esferográfica azul', 'un', 1.5, null, '🖊️', ['BIC', 'Faber-Castell+', 'Pilot+', 'Compactor-']),
  item('ESC', 'lapis-preto', 'Lápis preto nº 2', 'un', 1.2, null, '✏️', ['Faber-Castell+', 'Staedtler+', 'BIC', 'Tris-']),
  item('ESC', 'grampeador', 'Grampeador 26/6', 'un', 24.9, null, 'caixa', ['Maped+', 'Jocar Office', 'Cis-']),
  item('ESC', 'clipes-caixa', 'Clipes nº 2/0 (caixa 100)', 'cx', 3.49, null, '📎', ['ACC', 'Jocar Office', 'Maped+']),
  item('ESC', 'bloco-adesivo', 'Bloco adesivo 76x76mm', 'un', 8.9, null, '🗒️', ['Post-it+', 'Jocar Office', 'Maxprint-']),
  item('ESC', 'caderno-espiral', 'Caderno espiral 96 folhas', 'un', 12.9, null, '📓', ['Tilibra', 'Foroni', 'Credeal+', 'Jandaia-']),
  item('ESC', 'marca-texto', 'Marca-texto amarelo', 'un', 3.99, null, '🖍️', ['Stabilo+', 'Faber-Castell', 'Pilot', 'Cis-']),
  item('ESC', 'tesoura-escolar', 'Tesoura escolar', 'un', 6.9, null, '✂️', ['Tramontina+', 'Maped', 'Tilibra-']),
  item('ESC', 'pasta-suspensa', 'Pasta suspensa (caixa 10)', 'cx', 32.9, null, '📁', ['Dello', 'Chies+', 'Polibras-']),
  item('ESC', 'envelope-pardo', 'Envelope pardo A4 (pct 50)', 'pct', 29.9, null, '✉️', ['Foroni', 'Tilibra', 'Scrity-']),
  // Eletrônicos
  item('ELE', 'mouse-usb', 'Mouse USB', 'un', 39.9, null, '🖱️', ['Logitech+', 'Dell+', 'Multilaser-', 'C3Tech-']),
  item('ELE', 'teclado-usb', 'Teclado USB ABNT2', 'un', 69.9, null, '⌨️', ['Logitech+', 'Dell+', 'Multilaser-', 'C3Tech-']),
  item('ELE', 'cabo-hdmi-2m', 'Cabo HDMI 2m', 'un', 24.9, null, 'caixa', ['Multilaser-', 'Vinik', 'Elg+']),
  item('ELE', 'pendrive-32gb', 'Pen drive 32GB', 'un', 34.9, null, '💾', ['SanDisk+', 'Kingston+', 'Multilaser-']),
  item('ELE', 'pilha-aa-4', 'Pilha AA (cartela 4)', 'pct', 14.9, null, '🔋', ['Duracell+', 'Energizer+', 'Panasonic', 'Elgin-']),
  item('ELE', 'lampada-led-9w', 'Lâmpada LED 9W', 'un', 9.9, null, '💡', ['Philips+', 'Osram+', 'Elgin', 'Avant-']),
  item('ELE', 'fone-ouvido', 'Fone de ouvido com fio', 'un', 49.9, null, '🎧', ['JBL+', 'Sony+', 'Philips', 'Multilaser-']),
  item('ELE', 'carregador-usb-c', 'Carregador USB-C 20W', 'un', 79.9, null, '🔌', ['Samsung+', 'Motorola', 'Geonav', 'i2GO-']),
  item('ELE', 'extensao-3-tomadas', 'Extensão 3 tomadas 3m', 'un', 32.9, null, 'caixa', ['Pial Legrand+', 'Clamper', 'Force Line-']),
  item('ELE', 'webcam-full-hd', 'Webcam Full HD', 'un', 189.9, null, '📷', ['Logitech+', 'Intelbras', 'Multilaser-']),
  item('ELE', 'hd-externo-1tb', 'HD externo 1TB', 'un', 349.9, null, '💽', ['Seagate+', 'Western Digital+', 'Toshiba']),
  // Ferramentas
  item('FER', 'martelo-27mm', 'Martelo 27mm', 'un', 39.9, null, '🔨', ['Tramontina+', 'Stanley+', 'Vonder', 'Brasfort-']),
  item('FER', 'chave-fenda', 'Chave de fenda 1/4"', 'un', 12.9, null, 'caixa', ['Tramontina+', 'Gedore+', 'Vonder', 'Brasfort-']),
  item('FER', 'alicate-universal', 'Alicate universal 8"', 'un', 39.9, null, 'caixa', ['Tramontina+', 'Gedore+', 'Vonder']),
  item('FER', 'trena-5m', 'Trena 5m', 'un', 24.9, null, '📏', ['Stanley+', 'Starrett+', 'Vonder', 'Brasfort-']),
  item('FER', 'parafuso-6mm-kg', 'Parafuso 6mm (kg)', 'kg', 32, null, '🔩', ['Ciser+', 'Belenus', 'Vonder-']),
  item('FER', 'furadeira-impacto', 'Furadeira de impacto 650W', 'un', 299.9, null, 'caixa', ['Bosch+', 'Makita+', 'Black+Decker', 'Vonder-']),
  item('FER', 'fita-isolante', 'Fita isolante 20m', 'un', 6.9, null, 'rolo', ['3M+', 'Tigre', 'Vonder-']),
  item('FER', 'serrote-20', 'Serrote 20"', 'un', 45.9, null, 'caixa', ['Tramontina+', 'Stanley+', 'Vonder']),
  item('FER', 'chave-inglesa', 'Chave inglesa 10"', 'un', 49.9, null, '🔧', ['Tramontina+', 'Gedore+', 'Vonder']),
  item('FER', 'luva-protecao', 'Luva de proteção (par)', 'un', 9.9, null, '🧤', ['Volk+', 'Danny', 'Kalipso-']),
  item('FER', 'prego-kg', 'Prego 17x27 (kg)', 'kg', 18.9, null, 'saco', ['Gerdau+', 'Belgo', 'Vonder-']),
  // Descartáveis
  item('DES', 'copo-200ml', 'Copo descartável 200ml (pct 100)', 'pct', 6.99, null, '🥤', ['Copobras', 'Copaza', 'Totalplast-']),
  item('DES', 'prato-21cm', 'Prato descartável 21cm (pct 10)', 'pct', 4.49, null, '🍽️', ['Copobras', 'Prafesta', 'Totalplast-']),
  item('DES', 'guardanapo-50', 'Guardanapo (pct 50)', 'pct', 3.49, null, 'pacote', ['Snob+', 'Kitchen', 'Mili-']),
  item('DES', 'papel-toalha', 'Papel toalha (2 rolos)', 'pct', 6.99, null, '🧻', ['Snob+', 'Scott+', 'Kitchen', 'Mili-']),
  item('DES', 'garfo-descartavel', 'Garfo descartável (pct 50)', 'pct', 5.49, null, '🍴', ['Prafesta', 'Copobras', 'Ecofesta-']),
  item('DES', 'filme-pvc', 'Filme PVC 28cm x 30m', 'un', 9.9, null, 'rolo', ['Wyda', 'Dover Roll+', 'Vulcan-']),
  item('DES', 'papel-aluminio', 'Papel alumínio 30cm x 7,5m', 'un', 8.49, null, 'rolo', ['Wyda', 'Thermoprat+', 'Dover Roll']),
  item('DES', 'luva-latex', 'Luva de látex (caixa 100)', 'cx', 39.9, null, '🧤', ['Descarpack+', 'Supermax', 'Volk']),
  item('DES', 'marmitex-8', 'Marmitex alumínio nº 8 (pct 100)', 'pct', 54.9, null, 'caixa', ['Wyda', 'Thermoprat+', 'Prafesta-']),
  item('DES', 'canudo-papel', 'Canudo de papel (pct 100)', 'pct', 12.9, null, 'pacote', ['Strawplast', 'Prafesta', 'Ecofesta-']),
  item('DES', 'saco-zip', 'Saco zip 17x20cm (pct 50)', 'pct', 11.9, null, 'pacote', ['Dover Roll+', 'Wyda', 'Embalixo-']),
];
```

- [ ] **Step 2: Escrever o teste que falha — `backend/tests/dados-exemplo.test.js`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITENS } from '../ferramentas/catalogo.mjs';
import { gerarDados, validarDados, gerarSqlDados } from '../ferramentas/gerar-dados-exemplo.mjs';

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
```

- [ ] **Step 3: Rodar e ver falhar**

Run (em `backend/`): `node --test tests/dados-exemplo.test.js`
Expected: FAIL — `Cannot find module '../ferramentas/gerar-dados-exemplo.mjs'`.

- [ ] **Step 4: Implementar `backend/ferramentas/gerar-dados-exemplo.mjs`** (parte pura; o `main` que grava arquivos vem na Task 4)

```js
// Gera os dados de exemplo do banco.sql a partir do catálogo (determinístico: mesma semente = mesmo resultado).
import { CATEGORIAS, ITENS, EMBALAGENS } from './catalogo.mjs';

export const MARCADOR_INICIO = '-- INÍCIO DADOS GERADOS';
export const MARCADOR_FIM = '-- FIM DADOS GERADOS';
const SEMENTE = 20261214;
const HASH_SENHA = '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG'; // senha123

export const USUARIOS = [
  { nome: 'Ana Souza', email: 'ana@estoque.com' },
  { nome: 'Bruno Lima', email: 'bruno@estoque.com' },
  { nome: 'Carla Mendes', email: 'carla@estoque.com' },
  { nome: 'Diego Rocha', email: 'diego@estoque.com' },
];

const FATOR_NIVEL = { premium: 1.15, padrao: 1, popular: 0.9 };
const UNIDADES_INTEIRAS = ['un', 'cx', 'pct'];
const OBS_ENTRADA = ['Compra NF #', 'Reposição do fornecedor', 'Transferência do depósito central'];
const OBS_SAIDA = ['Requisição interna', 'Distribuição para os setores', 'Venda balcão', 'Perda por avaria', 'Uso na manutenção'];

// PRNG mulberry32
const criarSorteio = (semente) => {
  let estado = semente >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const lerMarca = (texto) => ({
  nome: texto.replace(/[+-]$/, ''),
  nivel: texto.endsWith('+') ? 'premium' : texto.endsWith('-') ? 'popular' : 'padrao',
});

const semAcento = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const codigoMarca = (nome, usados) => {
  const base = semAcento(nome).toUpperCase().replace(/[^A-Z0-9]/g, '');
  let codigo = base.slice(0, 3);
  for (let n = 2; usados.has(codigo); n += 1) codigo = `${base.slice(0, 2)}${n}`;
  usados.add(codigo);
  return codigo;
};

// Quantidades trabalhadas em milésimos (inteiros) para não ter erro de ponto flutuante
const passoMilli = (unidade) => (UNIDADES_INTEIRAS.includes(unidade) ? 1000 : 100); // inteiro ou 0,1
const sortearMilli = (sorteio, minimo, maximo, unidade) => {
  const passo = passoMilli(unidade);
  const menor = Math.ceil((minimo * 1000) / passo);
  const maior = Math.floor((maximo * 1000) / passo);
  return (menor + Math.floor(sorteio() * (maior - menor + 1))) * passo;
};
const inteiroEntre = (sorteio, minimo, maximo) => minimo + Math.floor(sorteio() * (maximo - minimo + 1));
const escolher = (sorteio, lista) => lista[Math.floor(sorteio() * lista.length)];

const sortearValidade = (sorteio, validadeDias) => {
  if (!validadeDias) return null;
  const r = sorteio();
  if (r < 0.04) return -inteiroEntre(sorteio, 1, 15); // vencido
  if (r < 0.12 || validadeDias <= 30) return inteiroEntre(sorteio, 1, Math.min(30, validadeDias)); // vencendo
  return inteiroEntre(sorteio, 31, validadeDias);
};

const gerarHistorico = (sorteio, produto) => {
  const { quantidadeMilli: final, minimaMilli, unidade } = produto;
  const passo = passoMilli(unidade);
  const tipos = Array.from({ length: inteiroEntre(sorteio, 0, 3) }, () => (sorteio() < 0.6 ? 'saida' : 'entrada'));
  if (final === 0 && !tipos.includes('saida')) tipos.push('saida'); // garante entrada inicial > 0

  const extras = [];
  for (const tipo of tipos) {
    if (tipo === 'entrada') {
      const maximo = Math.floor((final * 0.2) / passo) * passo; // cada entrada extra ≤ 20% do saldo final
      if (maximo < passo) continue;
      extras.push({ tipo, quantidadeMilli: passo * inteiroEntre(sorteio, 1, maximo / passo) });
    } else {
      const referencia = Math.max(minimaMilli, final, passo);
      const valor = Math.round((referencia * (0.2 + sorteio() * 0.6)) / passo) * passo;
      extras.push({ tipo, quantidadeMilli: Math.max(passo, valor) });
    }
  }
  const soma = (tipo) => extras.filter((m) => m.tipo === tipo).reduce((s, m) => s + m.quantidadeMilli, 0);
  const inicial = final + soma('saida') - soma('entrada'); // ≥ 40% do final + saídas > 0

  let minutos = inteiroEntre(sorteio, 60, 90) * 1440; // entre 60 e 90 dias atrás
  const historico = [{ tipo: 'entrada', quantidadeMilli: inicial, observacao: 'Estoque inicial', usuario_id: produto.usuario_id, minutos }];
  for (const extra of extras) {
    minutos -= inteiroEntre(sorteio, 1, 15 * 1440);
    const observacao = extra.tipo === 'entrada'
      ? escolher(sorteio, OBS_ENTRADA).replace('#', String(inteiroEntre(sorteio, 1000, 9999)))
      : escolher(sorteio, OBS_SAIDA);
    historico.push({ ...extra, observacao, usuario_id: inteiroEntre(sorteio, 1, USUARIOS.length), minutos });
  }
  return historico;
};

export const gerarDados = () => {
  const sorteio = criarSorteio(SEMENTE);
  const categorias = CATEGORIAS.map((c, i) => ({ id: i + 1, nome: c.nome }));
  const idCategoria = new Map(CATEGORIAS.map((c, i) => [c.prefixo, i + 1]));
  const contadorItem = new Map();
  const produtos = [];
  const movimentacoes = [];

  for (const item of ITENS) {
    const categoria = CATEGORIAS.find((c) => c.prefixo === item.categoria);
    const numero = (contadorItem.get(item.categoria) ?? 0) + 1;
    contadorItem.set(item.categoria, numero);
    const codigosUsados = new Set();

    for (const textoMarca of item.marcas) {
      const marca = lerMarca(textoMarca);
      const inteira = UNIDADES_INTEIRAS.includes(item.unidade);
      const minimaMilli = inteira ? sortearMilli(sorteio, 5, 20, item.unidade) : sortearMilli(sorteio, 2, 10, item.unidade);
      const minima = minimaMilli / 1000;
      const quantidadeMilli = sorteio() < 0.1
        ? sortearMilli(sorteio, 0, minima, item.unidade)
        : sortearMilli(sorteio, minima * 1.5, minima * 6, item.unidade);
      const produto = {
        id: produtos.length + 1,
        sku: `${item.categoria}-${String(numero).padStart(3, '0')}-${codigoMarca(marca.nome, codigosUsados)}`,
        nome: item.nome,
        marca: marca.nome,
        descricao: `${item.nome} da marca ${marca.nome}.`,
        categoria_id: idCategoria.get(item.categoria),
        unidade: item.unidade,
        quantidadeMilli,
        minimaMilli,
        preco: Math.round(item.preco * FATOR_NIVEL[marca.nivel] * (0.95 + sorteio() * 0.1) * 100) / 100,
        fornecedor: escolher(sorteio, categoria.fornecedores),
        localizacao: escolher(sorteio, categoria.locais),
        validadeDias: sortearValidade(sorteio, item.validadeDias),
        imagem: `exemplos/${item.slug}.svg`,
        slug: item.slug,
        usuario_id: inteiroEntre(sorteio, 1, USUARIOS.length),
      };
      const historico = gerarHistorico(sorteio, produto);
      produto.minutos = historico[0].minutos;
      produtos.push(produto);
      historico.forEach((m) => movimentacoes.push({ produto_id: produto.id, ...m }));
    }
  }
  return { usuarios: USUARIOS.map((u, i) => ({ id: i + 1, ...u })), categorias, produtos, movimentacoes };
};

export const validarDados = (dados) => {
  const problemas = [];
  if (ITENS.length < 100) problemas.push(`catálogo com ${ITENS.length} itens (mínimo 100)`);
  ITENS.forEach((i) => {
    if (i.marcas.length < 3 || i.marcas.length > 4) problemas.push(`${i.slug}: ${i.marcas.length} marcas`);
    if (!i.visual || (/^[a-z]+$/.test(i.visual) && !EMBALAGENS.includes(i.visual))) problemas.push(`${i.slug}: visual inválido`);
  });
  const skus = new Set();
  for (const p of dados.produtos) {
    if (skus.has(p.sku)) problemas.push(`SKU repetido: ${p.sku}`);
    skus.add(p.sku);
    if (p.sku.length > 30 || /\s/.test(p.sku)) problemas.push(`SKU inválido: ${p.sku}`);
    if (!(p.preco > 0)) problemas.push(`${p.sku}: preço inválido`);
    const inteira = UNIDADES_INTEIRAS.includes(p.unidade);
    const historico = dados.movimentacoes.filter((m) => m.produto_id === p.id);
    const valores = [p.quantidadeMilli, p.minimaMilli, ...historico.map((m) => m.quantidadeMilli)];
    if (inteira && valores.some((v) => v % 1000 !== 0)) problemas.push(`${p.sku}: fração em unidade inteira`);
    if (historico.some((m) => !(m.quantidadeMilli > 0))) problemas.push(`${p.sku}: movimentação sem quantidade`);
    let saldo = 0;
    for (const m of historico) {
      saldo += m.tipo === 'entrada' ? m.quantidadeMilli : -m.quantidadeMilli;
      if (saldo < 0) problemas.push(`${p.sku}: saldo negativo no histórico`);
    }
    if (saldo !== p.quantidadeMilli) problemas.push(`${p.sku}: saldo ${saldo} ≠ quantidade ${p.quantidadeMilli}`);
  }
  return problemas;
};

const sqlTexto = (valor) => (valor === null || valor === undefined
  ? 'NULL'
  : `'${String(valor).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`);
const sqlQuantidade = (milli) => {
  const texto = (milli / 1000).toFixed(3);
  return texto.replace(/0+$/, '').replace(/\.$/, '');
};
const sqlData = (dias) => {
  if (dias === null) return 'NULL';
  return dias < 0 ? `CURDATE() - INTERVAL ${-dias} DAY` : `CURDATE() + INTERVAL ${dias} DAY`;
};
const sqlMomento = (minutos) => `NOW() - INTERVAL ${minutos} MINUTE`;

const insertEmLotes = (cabecalho, linhas, tamanho = 100) => {
  const blocos = [];
  for (let i = 0; i < linhas.length; i += tamanho) {
    blocos.push(`${cabecalho} VALUES\n${linhas.slice(i, i + tamanho).join(',\n')};`);
  }
  return blocos.join('\n\n');
};

export const gerarSqlDados = (dados) => {
  const usuarios = dados.usuarios.map((u) => `(${sqlTexto(u.nome)}, ${sqlTexto(u.email)}, ${sqlTexto(HASH_SENHA)})`);
  const categorias = dados.categorias.map((c) => `(${sqlTexto(c.nome)})`);
  const produtos = dados.produtos.map((p) => `(${[
    sqlTexto(p.sku), sqlTexto(p.nome), sqlTexto(p.marca), sqlTexto(p.descricao), p.categoria_id, sqlTexto(p.unidade),
    sqlQuantidade(p.quantidadeMilli), sqlQuantidade(p.minimaMilli), p.preco.toFixed(2), sqlTexto(p.fornecedor),
    sqlTexto(p.localizacao), sqlData(p.validadeDias), sqlTexto(p.imagem), p.usuario_id, sqlMomento(p.minutos),
  ].join(', ')})`);
  const movimentacoes = dados.movimentacoes.map((m) => `(${[
    m.produto_id, m.usuario_id, sqlTexto(m.tipo), sqlQuantidade(m.quantidadeMilli), sqlTexto(m.observacao),
    sqlMomento(m.minutos),
  ].join(', ')})`);

  return [
    MARCADOR_INICIO,
    '-- Gerado por backend/ferramentas/gerar-dados-exemplo.mjs (npm run gerar-dados). Não edite à mão.',
    `-- ${dados.produtos.length} produtos (${ITENS.length} itens × 3–4 marcas). Senha de todos os usuários: senha123`,
    insertEmLotes('INSERT INTO usuarios (nome, email, senha_hash)', usuarios),
    '',
    insertEmLotes('INSERT INTO categorias (nome)', categorias),
    '',
    '-- Datas relativas a CURDATE()/NOW() para os alertas funcionarem em qualquer dia',
    insertEmLotes('INSERT INTO produtos (sku, nome, marca, descricao, categoria_id, unidade, quantidade, quantidade_minima, preco, fornecedor, localizacao, validade, imagem, usuario_id, criado_em)', produtos),
    '',
    insertEmLotes('INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, observacao, criado_em)', movimentacoes),
    MARCADOR_FIM,
    '',
  ].join('\n');
};

export const extrairBloco = (textoSql) => {
  const texto = textoSql.replace(/\r\n/g, '\n');
  const inicio = texto.indexOf(MARCADOR_INICIO);
  const fim = texto.indexOf(MARCADOR_FIM);
  if (inicio < 0 || fim < inicio) throw new Error('Marcadores de dados gerados não encontrados no banco.sql');
  return `${texto.slice(inicio, fim + MARCADOR_FIM.length)}\n`;
};
```

- [ ] **Step 5: Rodar o teste**

Run: `node --test tests/dados-exemplo.test.js`
Expected: PASS — 6 testes. Se "há produtos com estoque baixo, vencendo e vencidos" falhar por contagem zero, não mude a semente; reporte (a distribuição foi calculada para ~367 produtos).

- [ ] **Step 6: Adicionar o script npm em `backend/package.json`**

Em `"scripts"`, após `"start": "node server.js",` inserir `"gerar-dados": "node ferramentas/gerar-dados-exemplo.mjs",`.

- [ ] **Step 7: Rodar a suíte e commitar**

Run: `npm test` → PASS (63 + 6 = 69).
```bash
git add backend/ferramentas/catalogo.mjs backend/ferramentas/gerar-dados-exemplo.mjs backend/tests/dados-exemplo.test.js backend/package.json
git commit -m "feat(dados): catálogo de 108 itens e gerador determinístico dos dados de exemplo"
```

---

### Task 4: Imagens SVG, geração dos arquivos e proteção das imagens de exemplo

**Files:**
- Create: `backend/ferramentas/svg-item.mjs`, `backend/uploads/exemplos/*.svg` (geradas)
- Modify: `backend/ferramentas/gerar-dados-exemplo.mjs` (main), `backend/banco.sql` (bloco gerado), `backend/controllers/produtos.js`, `backend/tests/dados-exemplo.test.js`, `backend/tests/dados-teste.sql`, `backend/tests/imagem.test.js`, `.gitignore`

**Interfaces:**
- Consumes: `gerarDados`, `validarDados`, `gerarSqlDados`, `extrairBloco`, `MARCADOR_INICIO`, `MARCADOR_FIM` (Task 3); `CATEGORIAS`, `ITENS`, `EMBALAGENS`.
- Produces: `svgItem(item, categoria) → string` (SVG 400×260); arquivos `backend/uploads/exemplos/<slug>.svg` (108); `banco.sql` com o bloco gerado; `removerArquivoImagem` ignora nomes que começam com `exemplos/`.

- [ ] **Step 1: Escrever os testes que falham**

Em `backend/tests/dados-exemplo.test.js`, acrescentar os imports e testes:
```js
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { extrairBloco } from '../ferramentas/gerar-dados-exemplo.mjs';
import { UPLOADS_DIR } from '../middlewares/upload.js';

test('toda imagem referenciada existe em uploads/exemplos', async () => {
  for (const imagem of new Set(dados.produtos.map((p) => p.imagem))) {
    await access(path.join(UPLOADS_DIR, imagem)); // lança se não existir
  }
});

test('banco.sql versionado está igual ao que o gerador produz (rode npm run gerar-dados)', async () => {
  const banco = await readFile(new URL('../banco.sql', import.meta.url), 'utf8');
  assert.equal(extrairBloco(banco), gerarSqlDados(dados));
});

test('SVG de exemplo tem o nome do item e é um SVG válido', async () => {
  const svg = await readFile(path.join(UPLOADS_DIR, 'exemplos', 'arroz-branco-5kg.svg'), 'utf8');
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(svg, /<title id="t">Arroz branco 5kg<\/title>/);
  assert.match(svg, /🍚/);
  const embalagem = await readFile(path.join(UPLOADS_DIR, 'exemplos', 'detergente-500ml.svg'), 'utf8');
  assert.doesNotMatch(embalagem, /font-size="112"/); // sem emoji: usa desenho de embalagem
});
```
(Una os imports com os existentes no topo do arquivo — `extrairBloco` entra no import de `gerar-dados-exemplo.mjs`.)

Em `backend/tests/dados-teste.sql`, no INSERT de produtos, a linha do produto 9 (`ESC-002`) não muda de colunas; **depois** do INSERT de movimentações, acrescentar:
```sql
UPDATE produtos SET imagem = 'exemplos/caneta-azul.svg' WHERE sku = 'ESC-002';
```

Em `backend/tests/imagem.test.js`, acrescentar ao final:
```js
test('imagens de exemplo são servidas como SVG', async () => {
  const r = await api.get('/uploads/exemplos/caneta-azul.svg');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /image\/svg\+xml/);
});

test('trocar a foto ou excluir produto com imagem de exemplo não apaga a SVG compartilhada', async () => {
  const arquivo = path.join(UPLOADS_DIR, 'exemplos', 'caneta-azul.svg');
  const troca = await api.post('/produtos/9/imagem').set('Authorization', `Bearer ${tokenAna}`)
    .attach('imagem', PNG, { filename: 'caneta.png', contentType: 'image/png' });
  assert.equal(troca.status, 200);
  await access(arquivo);
  const exclusao = await api.delete('/produtos/9').set('Authorization', `Bearer ${tokenAna}`);
  assert.equal(exclusao.status, 204);
  await access(arquivo); // ainda existe
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL — arquivos em `uploads/exemplos/` não existem; bloco do `banco.sql` diferente do gerado.

- [ ] **Step 3: Criar `backend/ferramentas/svg-item.mjs`**

```js
// Imagem de referência 400×260: emoji grande sobre uma "prateleira" + etiqueta com o nome do item.
// Itens sem emoji usam um desenho simples de embalagem.
import { EMBALAGENS } from './catalogo.mjs';

const escaparXml = (texto) => String(texto)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const escurecer = (hex, fator = 0.7) => {
  const n = parseInt(hex.slice(1), 16);
  const canal = (deslocamento) => Math.round(((n >> deslocamento) & 255) * fator);
  return `#${[16, 8, 0].map((d) => canal(d).toString(16).padStart(2, '0')).join('')}`;
};

// Todos os desenhos apoiam a base em y = 166 (topo da prateleira)
const DESENHOS = {
  frasco: (cor, escuro) => `<rect x="188" y="52" width="24" height="18" rx="4" fill="${escuro}"/>
  <path d="M172 76 q28 -11 56 0 l6 17 v64 a9 9 0 0 1 -9 9 h-50 a9 9 0 0 1 -9 -9 v-64z" fill="${cor}"/>
  <rect x="176" y="104" width="48" height="36" rx="5" fill="#fff" opacity=".9"/>`,
  garrafa: (cor, escuro) => `<rect x="190" y="40" width="20" height="12" rx="3" fill="${escuro}"/>
  <path d="M192 52 h16 v18 q22 10 22 34 v53 a9 9 0 0 1 -9 9 h-42 a9 9 0 0 1 -9 -9 v-53 q0 -24 22 -34z" fill="${cor}"/>
  <rect x="174" y="110" width="52" height="30" rx="4" fill="#fff" opacity=".9"/>`,
  caixa: (cor, escuro) => `<rect x="140" y="70" width="120" height="96" rx="6" fill="${cor}"/>
  <rect x="140" y="70" width="120" height="18" rx="6" fill="${escuro}"/>
  <rect x="160" y="104" width="80" height="40" rx="5" fill="#fff" opacity=".9"/>`,
  pacote: (cor, escuro) => `<path d="M150 66 h100 l8 14 v77 a9 9 0 0 1 -9 9 h-98 a9 9 0 0 1 -9 -9 v-77z" fill="${cor}"/>
  <path d="M150 66 h100 l-6 -10 h-88z" fill="${escuro}"/>
  <rect x="158" y="98" width="84" height="44" rx="6" fill="#fff" opacity=".9"/>`,
  rolo: (cor, escuro) => `<ellipse cx="200" cy="150" rx="60" ry="16" fill="${escuro}"/>
  <rect x="140" y="86" width="120" height="64" fill="${cor}"/>
  <ellipse cx="200" cy="86" rx="60" ry="16" fill="${cor}"/>
  <ellipse cx="200" cy="86" rx="60" ry="16" fill="#fff" opacity=".45"/>
  <ellipse cx="200" cy="86" rx="16" ry="5" fill="${escuro}"/>`,
  lata: (cor, escuro) => `<rect x="160" y="80" width="80" height="80" fill="${cor}"/>
  <ellipse cx="200" cy="160" rx="40" ry="6" fill="${escuro}"/>
  <ellipse cx="200" cy="80" rx="40" ry="6" fill="#d9dde2"/>
  <rect x="160" y="100" width="80" height="34" fill="#fff" opacity=".9"/>`,
  saco: (cor, escuro) => `<path d="M160 74 q40 -12 80 0 q18 40 12 83 a9 9 0 0 1 -9 9 h-86 a9 9 0 0 1 -9 -9 q-6 -43 12 -83z" fill="${cor}"/>
  <rect x="186" y="60" width="28" height="14" rx="4" fill="${escuro}"/>
  <rect x="168" y="104" width="64" height="38" rx="6" fill="#fff" opacity=".9"/>`,
  pote: (cor, escuro) => `<path d="M150 92 h100 l-10 66 a9 9 0 0 1 -9 8 h-62 a9 9 0 0 1 -9 -8z" fill="${cor}"/>
  <rect x="144" y="80" width="112" height="14" rx="5" fill="${escuro}"/>
  <rect x="168" y="108" width="64" height="30" rx="5" fill="#fff" opacity=".9"/>`,
};

const tamanhoFonte = (nome) => {
  if (nome.length > 30) return 13;
  if (nome.length > 24) return 16;
  return 20;
};

export const svgItem = (item, categoria) => {
  const desenho = EMBALAGENS.includes(item.visual)
    ? DESENHOS[item.visual](categoria.cor, escurecer(categoria.cor))
    : `<text x="200" y="150" font-size="112" text-anchor="middle" font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">${item.visual}</text>`;
  const nome = escaparXml(item.nome);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" width="400" height="260" role="img" aria-labelledby="t">
  <title id="t">${nome}</title>
  <rect width="400" height="260" fill="${categoria.fundo}"/>
  <rect y="168" width="400" height="14" fill="${categoria.prateleira}"/>
  <ellipse cx="200" cy="166" rx="66" ry="8" fill="#000" opacity=".12"/>
  ${desenho}
  <rect x="70" y="196" width="260" height="44" rx="10" fill="#fff" stroke="${categoria.cor}" stroke-width="3"/>
  <text x="200" y="225" font-family="'Segoe UI',Arial,sans-serif" font-size="${tamanhoFonte(item.nome)}" font-weight="700" fill="#2b2b2b" text-anchor="middle">${nome}</text>
</svg>
`;
};
```

- [ ] **Step 4: Acrescentar o `main` (gravação de arquivos) ao final de `backend/ferramentas/gerar-dados-exemplo.mjs`**

No topo, acrescentar aos imports:
```js
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { svgItem } from './svg-item.mjs';
```
No final do arquivo:
```js
const BANCO_SQL = fileURLToPath(new URL('../banco.sql', import.meta.url));
const PASTA_EXEMPLOS = fileURLToPath(new URL('../uploads/exemplos', import.meta.url));

const gravarArquivos = async () => {
  const dados = gerarDados();
  const problemas = validarDados(dados);
  if (problemas.length) {
    throw new Error(`Dados de exemplo inválidos — nada foi gravado:\n- ${problemas.join('\n- ')}`);
  }

  const banco = await readFile(BANCO_SQL, 'utf8');
  const eol = banco.includes('\r\n') ? '\r\n' : '\n'; // preserva o fim de linha do arquivo
  const normalizado = banco.replace(/\r\n/g, '\n');
  const blocoAtual = extrairBloco(banco); // lança se os marcadores não existirem
  if (!normalizado.includes(blocoAtual)) throw new Error('Não foi possível localizar o bloco de dados no banco.sql');
  // função substituta: o SQL tem "$" (hash bcrypt), que o replace com texto interpretaria
  const novoBanco = normalizado.replace(blocoAtual, () => gerarSqlDados(dados)).replace(/\n/g, eol);
  await writeFile(BANCO_SQL, novoBanco);

  await mkdir(PASTA_EXEMPLOS, { recursive: true });
  const esperados = new Set();
  for (const item of ITENS) {
    const categoria = CATEGORIAS.find((c) => c.prefixo === item.categoria);
    const arquivo = `${item.slug}.svg`;
    esperados.add(arquivo);
    await writeFile(path.join(PASTA_EXEMPLOS, arquivo), svgItem(item, categoria));
  }
  for (const arquivo of await readdir(PASTA_EXEMPLOS)) {
    if (arquivo.endsWith('.svg') && !esperados.has(arquivo)) await unlink(path.join(PASTA_EXEMPLOS, arquivo));
  }
  console.log(`banco.sql atualizado: ${dados.produtos.length} produtos, ${dados.movimentacoes.length} movimentações.`);
  console.log(`${esperados.size} imagens em uploads/exemplos/.`);
};

const executadoDireto = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (executadoDireto) {
  gravarArquivos().catch((erro) => {
    console.error(erro.message);
    process.exit(1);
  });
}
```

- [ ] **Step 5: Versionar a pasta de exemplos — `.gitignore`**

Após a linha `!backend/uploads/.gitkeep` inserir:
```
!backend/uploads/exemplos/
```
Conferir: `git check-ignore -v backend/uploads/exemplos/x.svg` → sem saída (não ignorado) e `git check-ignore -v backend/uploads/abc.png` → mostra a regra `backend/uploads/*`.

- [ ] **Step 6: Não apagar imagens de exemplo — `backend/controllers/produtos.js`**

Em `removerArquivoImagem`, trocar `if (!nome) return;` por:
```js
  if (!nome || nome.startsWith('exemplos/')) return; // imagens de exemplo são compartilhadas entre marcas
```

- [ ] **Step 7: Gerar os arquivos**

Run (em `backend/`): `npm run gerar-dados`
Expected: `banco.sql atualizado: 367 produtos, … movimentações.` e `108 imagens em uploads/exemplos/.` (o número de produtos deve ser 367 = soma das marcas do catálogo). Conferir `git diff --stat backend/banco.sql` (só o bloco entre os marcadores mudou) e abrir 2–3 SVGs no navegador para olhar (ex.: `arroz-branco-5kg.svg`, `detergente-500ml.svg`, `papel-a4-caixa.svg`).

- [ ] **Step 8: Rodar os testes**

Run: `npm test` (backend) → PASS (69 + 5 = 74). Rodar de novo `npm run gerar-dados` e conferir `git status --short` — nada muda (determinismo).

- [ ] **Step 9: Commit**

```bash
git status --short   # só arquivos esperados; uploads/exemplos/*.svg aparecem; nenhum outro upload
git add .gitignore backend/ferramentas/svg-item.mjs backend/ferramentas/gerar-dados-exemplo.mjs backend/banco.sql backend/uploads/exemplos backend/controllers/produtos.js backend/tests/dados-exemplo.test.js backend/tests/dados-teste.sql backend/tests/imagem.test.js
git commit -m "feat(dados): 367 produtos de exemplo e imagens SVG de referência"
```

---

### Task 5: Frontend — campo marca e URLs de imagem com subpasta

**Files:**
- Modify: `frontend/index.html`, `frontend/js/api.js`, `frontend/js/validacao.js`, `frontend/js/formulario.js`, `frontend/js/ui.js`, `frontend/js/main.js`, `frontend/tests/validacao.test.js`

**Interfaces:**
- Consumes: API com `marca` (Task 1) e imagens `exemplos/...` (Task 4).
- Produces: `validarProdutoForm` valida `marca`; `lerFormularioProduto` inclui `marca`; card mostra marca; `nomeCompleto(produto)` (em `ui.js`, exportada) → `"Nome — Marca"`; `urlImagem('exemplos/x.svg')` → `${API_URL}/uploads/exemplos/x.svg`.

- [ ] **Step 1: Teste que falha — `frontend/tests/validacao.test.js`**

No objeto `base`, acrescentar `marca: 'Marca X',` após `nome: 'Teste',`. No teste `'campos obrigatórios vazios'`, passar também `marca: ''` no objeto e esperar `['categoria_id', 'marca', 'nome', 'preco', 'sku']`. Acrescentar:
```js
test('marca obrigatória com até 60 caracteres', () => {
  assert.equal(validarProdutoForm({ ...base, marca: '  ' })[0].campo, 'marca');
  assert.equal(validarProdutoForm({ ...base, marca: 'x'.repeat(61) })[0].campo, 'marca');
  assert.deepEqual(validarProdutoForm({ ...base, marca: 'Camil' }), []);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run (raiz): `node --test frontend/tests/`
Expected: FAIL nos testes de marca.

- [ ] **Step 3: `frontend/js/validacao.js`**

Em `validarProdutoForm`, após `const nome = String(dados.nome ?? '').trim();` inserir `const marca = String(dados.marca ?? '').trim();` e, no array `erros`, após a linha do `nome`, inserir:
```js
    (!marca || marca.length > 60) && { campo: 'marca', mensagem: 'Informe a marca (até 60 caracteres)' },
```

- [ ] **Step 4: `frontend/js/formulario.js`**

Em `CAMPOS`, trocar `'sku', 'nome', 'descricao',` por `'sku', 'nome', 'marca', 'descricao',`.

- [ ] **Step 5: `frontend/index.html`**

1. Placeholder da busca: `placeholder="Nome, SKU ou fornecedor"` → `placeholder="Nome, marca, SKU ou fornecedor"`.
2. Em `#filtro-ordenar`, após `<option value="nome">Nome</option>` inserir `<option value="marca">Marca</option>`.
3. No formulário de produto, trocar o bloco do SKU e do Nome por SKU, Nome e Marca:
```html
            <div class="col-md-3 mb-3">
              <label for="produto-sku" class="form-label">Código (SKU) *</label>
              <input id="produto-sku" name="sku" class="form-control text-uppercase" maxlength="30" required>
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-5 mb-3">
              <label for="produto-nome" class="form-label">Nome *</label>
              <input id="produto-nome" name="nome" class="form-control" maxlength="120" required>
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-4 mb-3">
              <label for="produto-marca" class="form-label">Marca *</label>
              <input id="produto-marca" name="marca" class="form-control" maxlength="60" required>
              <div class="invalid-feedback"></div>
            </div>
```

- [ ] **Step 6: `frontend/js/api.js` — URL por segmento**

Trocar a linha de `urlImagem` por:
```js
// Codifica cada parte do caminho (ex.: "exemplos/arroz.svg") sem transformar a "/" em %2F
export const urlImagem = (nome) => (nome
  ? `${API_URL}/uploads/${nome.split('/').map(encodeURIComponent).join('/')}`
  : 'img/sem-imagem.svg');
```

- [ ] **Step 7: `frontend/js/ui.js` — marca no card**

1. Antes de `const botaoAcao`, inserir:
```js
export const nomeCompleto = (produto) => `${produto.nome} — ${produto.marca}`;
```
2. Em `botoesAcao`, trocar `const nome = escapar(p.nome);` por `const nome = escapar(nomeCompleto(p));`.
3. Em `cardProduto`, trocar
```js
        <h3 class="h6 mb-0">${escapar(p.nome)}</h3>
```
por
```js
        <h3 class="h6 mb-0">${escapar(p.nome)}</h3>
        <p class="mb-0 small text-body-secondary">${escapar(p.marca)}</p>
```
e trocar o `alt` da imagem `alt="${p.imagem ? `Foto de ${escapar(p.nome)}` : ''}"` por `alt="${p.imagem ? `Imagem de ${escapar(nomeCompleto(p))}` : ''}"`.

- [ ] **Step 8: `frontend/js/main.js` — títulos com marca**

1. Acrescentar `nomeCompleto` ao import de `./ui.js`.
2. `abrirFormularioProduto`: `` `Editar ${produto.nome}` `` → `` `Editar ${nomeCompleto(produto)}` ``.
3. `confirmarExclusao`: `document.getElementById('excluir-nome').textContent = produto.nome;` → `= nomeCompleto(produto);`.
4. `abrirHistorico`: `` `Histórico — ${produto.nome}` `` → `` `Histórico: ${nomeCompleto(produto)}` ``.
5. `abrirMovimentacao`: `` `Movimentar — ${produto.nome}` `` → `` `Movimentar: ${nomeCompleto(produto)}` ``.

- [ ] **Step 9: Rodar testes**

Run (raiz): `node --test frontend/tests/` → PASS (7). Backend: `npm test` em `backend/` → PASS.

- [ ] **Step 10: Commit**

```bash
git add frontend/index.html frontend/js/api.js frontend/js/validacao.js frontend/js/formulario.js frontend/js/ui.js frontend/js/main.js frontend/tests/validacao.test.js
git commit -m "feat(front): campo marca no formulário, no card e na ordenação"
```

(A verificação no navegador da marca acontece junto com a da paginação, na Task 6, porque a lista só volta a carregar com o novo formato `{ itens }` depois da Task 6.)

---

### Task 6: Frontend — paginação

**Files:**
- Create: `frontend/js/paginacao.js`, `frontend/tests/paginacao.test.js`
- Modify: `frontend/index.html`, `frontend/js/ui.js`, `frontend/js/main.js`

**Interfaces:**
- Consumes: resposta `{ itens, total, pagina, limite, paginas }` (Task 2).
- Produces: `paginasVisiveis(atual, total) → Array<number|'…'>`; `ui.renderPaginacao(paginacao | null)`; `ui.renderLista(produtos, usuario, paginacao = null)` (contagem "Mostrando A–B de N produtos" quando `paginacao` vier).

- [ ] **Step 1: Teste que falha — `frontend/tests/paginacao.test.js`**

```js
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run (raiz): `node --test frontend/tests/paginacao.test.js` → FAIL (módulo não encontrado).

- [ ] **Step 3: Criar `frontend/js/paginacao.js`**

```js
// Páginas a mostrar: primeira, última e até 2 vizinhas da atual; "…" marca os saltos
export const paginasVisiveis = (atual, total) => {
  const paginas = new Set([1, total]);
  for (let p = atual - 2; p <= atual + 2; p += 1) {
    if (p >= 1 && p <= total) paginas.add(p);
  }
  const ordenadas = [...paginas].sort((a, b) => a - b);
  return ordenadas.flatMap((p, i) => (i > 0 && p - ordenadas[i - 1] > 1 ? ['…', p] : [p]));
};
```

- [ ] **Step 4: Rodar o teste** → PASS (3).

- [ ] **Step 5: `frontend/index.html` — área da paginação**

Logo após `<div id="lista" class="row g-3" aria-busy="false"></div>` inserir:
```html
      <nav id="paginacao" class="mt-4 d-none" aria-label="Paginação"></nav>
```

- [ ] **Step 6: `frontend/js/ui.js` — contagem e controles**

1. No topo: `import { paginasVisiveis } from './paginacao.js';`
2. No objeto `el`, acrescentar `paginacao: $('paginacao'),`.
3. Em `renderCarregando` e `renderErroLista`, acrescentar no início do corpo `renderPaginacao(null);` (a função é declarada com `const` mais abaixo, mas só é chamada em tempo de execução, depois do módulo carregado).
4. Trocar a assinatura e a contagem de `renderLista`:
```js
export const renderLista = (produtos, usuario, paginacao = null) => {
```
e a linha
```js
  el.contagem.textContent = `${produtos.length} produto${produtos.length === 1 ? '' : 's'}`;
```
por
```js
  el.contagem.textContent = paginacao
    ? `Mostrando ${(paginacao.pagina - 1) * paginacao.limite + 1}–${(paginacao.pagina - 1) * paginacao.limite + produtos.length} de ${paginacao.total} produtos`
    : `${produtos.length} produto${produtos.length === 1 ? '' : 's'}`;
```
5. Acrescentar após `renderErroLista`:
```js
const itemPagina = ({ rotulo, pagina, ativo = false, desabilitado = false, legenda }) => {
  if (desabilitado) {
    return `<li class="page-item disabled"><span class="page-link" ${legenda ? `aria-label="${legenda}"` : ''}>${rotulo}</span></li>`;
  }
  return `<li class="page-item${ativo ? ' active' : ''}">
      <button type="button" class="page-link" data-pagina="${pagina}" ${ativo ? 'aria-current="page"' : ''}
              ${legenda ? `aria-label="${legenda}"` : ''}>${rotulo}</button>
    </li>`;
};

export const renderPaginacao = (paginacao) => {
  if (!paginacao || paginacao.paginas <= 1) {
    el.paginacao.classList.add('d-none');
    el.paginacao.innerHTML = '';
    return;
  }
  const { pagina, paginas } = paginacao;
  const numeros = paginasVisiveis(pagina, paginas).map((p) => (p === '…'
    ? itemPagina({ rotulo: '…', desabilitado: true })
    : itemPagina({ rotulo: p, pagina: p, ativo: p === pagina, legenda: `Página ${p}` })));
  el.paginacao.innerHTML = `<ul class="pagination justify-content-center flex-wrap mb-0">
    ${itemPagina({ rotulo: '&laquo;', pagina: pagina - 1, desabilitado: pagina === 1, legenda: 'Página anterior' })}
    ${numeros.join('')}
    ${itemPagina({ rotulo: '&raquo;', pagina: pagina + 1, desabilitado: pagina === paginas, legenda: 'Próxima página' })}
  </ul>`;
  el.paginacao.classList.remove('d-none');
};
```

- [ ] **Step 7: `frontend/js/main.js` — estado de página**

1. Acrescentar `renderPaginacao` ao import de `./ui.js`.
2. Logo após `const FILTROS_PADRAO = …`, inserir `const LIMITE_POR_PAGINA = 24;`
3. No objeto `estado`, acrescentar `pagina: 1,` e `paginacao: null,`.
4. Trocar `montarQuery` por:
```js
const montarQuery = () => {
  const parametros = new URLSearchParams(
    Object.entries(estado.filtros).filter(([, valor]) => valor !== ''),
  );
  parametros.set('pagina', estado.pagina);
  parametros.set('limite', LIMITE_POR_PAGINA);
  return `?${parametros}`;
};
```
5. Trocar `carregarLista` por:
```js
const carregarLista = async () => {
  const numero = ++ultimaRequisicaoLista;
  renderCarregando();
  try {
    const resposta = await requisicao(`/produtos${montarQuery()}`);
    if (numero !== ultimaRequisicaoLista) return; // resposta antiga: já existe uma busca mais nova
    if (!resposta.itens.length && estado.pagina > 1 && resposta.total > 0) {
      estado.pagina = resposta.paginas; // a página ficou vazia (ex.: excluiu o último item dela)
      await carregarLista();
      return;
    }
    estado.produtos = resposta.itens;
    estado.paginacao = resposta;
    renderLista(estado.produtos, usuarioAtual(), estado.paginacao);
    renderPaginacao(estado.paginacao);
  } catch (erro) {
    if (numero !== ultimaRequisicaoLista) return;
    estado.produtos = [];
    estado.paginacao = null;
    renderErroLista();
    tratarErro(erro);
  }
};
```
6. Todas as outras chamadas `renderLista(estado.produtos, X)` (em `tratarErro`, `iniciarSessao`, `sair`) passam a ser `renderLista(estado.produtos, X, estado.paginacao)`.
7. Voltar à página 1 quando filtros mudam:
   - em `atualizarFiltro`, antes de `carregarLista();` inserir `estado.pagina = 1;`;
   - em `limparFiltros`, após `estado.filtros = { ...FILTROS_PADRAO };` inserir `estado.pagina = 1;`;
   - no click de `el.btnOrdem`, antes de `carregarLista();` inserir `estado.pagina = 1;`;
   - no click dos `.card-alerta`, antes de `carregarLista();` inserir `estado.pagina = 1;`.
8. Em `ligarFiltros`, acrescentar ao final:
```js
  el.paginacao.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-pagina]');
    if (!botao) return;
    estado.pagina = Number(botao.dataset.pagina);
    carregarLista();
    el.contagem.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
```

- [ ] **Step 8: Rodar testes**

Run (raiz): `node --test frontend/tests/` → PASS (10). Backend `npm test` → PASS.

- [ ] **Step 9: Verificação no navegador**

1. Recarregar o banco de **teste manual** é desnecessário: use o banco real `estoque` **recriado** a partir do novo `banco.sql` (é o passo previsto na spec — substitui os dados atuais). Em `backend/`: `node --env-file=.env -e "import('mysql2/promise').then(async ({default:m})=>{const fs=await import('node:fs');const c=await m.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,multipleStatements:true,allowPublicKeyRetrieval:true});await c.query(fs.readFileSync('banco.sql','utf8'));const [[r]]=await c.query('SELECT COUNT(*) n FROM estoque.produtos');console.log('produtos',r.n);await c.end()})"` → `produtos 367`. Se esse comando for bloqueado por permissão, **pare e reporte** (o controlador pede ao usuário).
2. Subir `npm run dev` (backend) e `npx --yes serve@14 frontend -l 5500` (raiz) em segundo plano.
3. Com Playwright (ToolSearch → navigate, snapshot, click, type, evaluate, take_screenshot, console_messages, close):
   - página carrega sem erros no console; resumo mostra 367 produtos;
   - contagem "Mostrando 1–24 de 367 produtos"; 24 cards com imagem SVG visível (emoji/embalagem + etiqueta) e a marca sob o nome;
   - paginação aparece; clicar "2" → "Mostrando 25–48…", página 2 ativa com `aria-current="page"`; "»" e "«" funcionam; ir à última página;
   - buscar "camil" → só produtos Camil, paginação volta à página 1; ordenar por Marca funciona;
   - login `ana@estoque.com`/`senha123` → editar um produto da Ana: campo Marca preenchido; salvar com Marca vazia → erro no campo; trocar a marca → card atualizado na mesma página;
   - celular 390px: paginação quebra linha sem rolagem horizontal.
4. Parar servidores (portas 3000/5500 livres) e fechar o navegador. Se algum produto foi alterado na verificação, recriar o banco de novo com o comando do item 1.

- [ ] **Step 10: Commit**

```bash
git add frontend/index.html frontend/js/paginacao.js frontend/js/ui.js frontend/js/main.js frontend/tests/paginacao.test.js
git commit -m "feat(front): paginação da lista de produtos"
```

---

### Task 7: README

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Atualizar o README** (ler o arquivo atual antes; manter o resto intacto)

1. **Tema e descrição** — acrescentar ao final da seção:
```markdown
- Os dados de exemplo trazem **108 itens** de 10 categorias, cada um em **3 ou 4 marcas** (367 produtos), com imagem de referência, alertas de estoque baixo/validade e histórico de movimentações.
```
2. **Usuários de teste** — a tabela passa a ter 4 linhas (Ana Souza `ana@estoque.com`, Bruno Lima `bruno@estoque.com`, Carla Mendes `carla@estoque.com`, Diego Rocha `diego@estoque.com`, todos `senha123`).
3. **Endpoints** — na linha do `GET /produtos`, trocar a rota por `/produtos?busca=&categoria=&status=&ordenar=&ordem=&pagina=&limite=` e a descrição para mencionar: busca em nome, **marca**, SKU e fornecedor; `ordenar` aceita também `marca`; paginação `pagina` (padrão 1) e `limite` (padrão 24, máx. 100); resposta `{ itens, total, pagina, limite, paginas }`. Nas linhas de `POST /produtos` e `PUT /produtos/:id`, deixar claro que `marca` é obrigatória.
4. **Nova seção** antes de "Testes automatizados":
```markdown
## Dados de exemplo

O bloco de dados do `backend/banco.sql` e as imagens em `backend/uploads/exemplos/` são **gerados** a partir de `backend/ferramentas/catalogo.mjs`:

```bash
cd backend
npm run gerar-dados
```

O gerador é determinístico (sempre produz o mesmo resultado) e se recusa a gravar se encontrar dados inconsistentes (SKU repetido, saldo que não bate com o histórico etc.). Os testes automatizados usam um conjunto pequeno e fixo (`backend/tests/dados-teste.sql`), carregado depois do `banco.sql`.
```
5. **Estrutura** — na linha do backend, acrescentar `ferramentas/` e `uploads/exemplos/`; na do frontend, `paginacao`.
6. **Testes** — frontend: `node --test frontend/tests/` (validação e paginação).

- [ ] **Step 2: Conferir os fatos**: rotas citadas existem em `backend/routes/`; `npm run gerar-dados` existe no `package.json`; números (108 itens, 367 produtos, 10 categorias) batem com a saída do gerador.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: README com marcas, paginação e dados de exemplo"
```
