# Controle de Estoque Full-Stack — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplicação de controle de estoque compartilhado: frontend estático (HTML + Bootstrap + JS puro) consumindo uma API Express + MySQL com login JWT, CRUD de produtos, movimentações com transação e upload de imagem.

**Architecture:** Dois diretórios independentes no mesmo repositório. `backend/` é uma API REST Express 5 (ES Modules) em camadas `routes/ → controllers/ → db/` com middlewares de auth, upload e erros; `app.js` monta o app e `server.js` só chama `listen` (permite testar com supertest). `frontend/` é uma página única servida em `http://localhost:5500` que conversa com a API em `http://localhost:3000` via `fetch` com CORS.

**Tech Stack:** Node.js 24, Express 5.3, mysql2 3 (promise + pool), MySQL 8.4, jsonwebtoken 9, bcryptjs 3, multer 2, cors, dotenv 16, nodemon; testes com `node:test` + supertest 7; Bootstrap 5.3.3 + Bootstrap Icons 1.11.3 via CDN.

**Spec:** `docs/superpowers/specs/2026-12-08-controle-estoque-design.md`

## Global Constraints

- Raiz do repositório: `C:\Users\PC\Desktop\Aula Web Unemat\estoque-fullstack` (todos os caminhos abaixo são relativos a ela).
- Autor dos commits: identidade git já configurada (Rodrigo Neves Rombaldi). Um commit por task, mensagens em português no formato `tipo(escopo): descrição`. Nunca fazer `git push` sem pedido do usuário.
- **Nunca** versionar `.env`, `.env.test`, `node_modules/`, arquivos em `backend/uploads/` (exceto `.gitkeep`), `.playwright-mcp/`. Rodar `git status --short` antes de cada commit e conferir.
- `backend/package.json` com `"type": "module"`; script `dev` com nodemon.
- SQL sempre parametrizado com `?`. Ordenação só por mapa fechado. Nenhuma interpolação de `req.query`/`req.body` em SQL.
- Formato de erro da API: `{ "erro": "mensagem" }` e, em 400 de validação, `{ "erro": "...", "detalhes": [{ "campo": "...", "mensagem": "..." }] }`.
- JWT com expiração (`JWT_EXPIRES_IN`, padrão `2h`); senha com hash bcrypt custo 10. Usamos o pacote **`bcryptjs`** (mesma API e mesmo formato de hash do `bcrypt`, mas JS puro — não precisa compilar no Windows do professor).
- Unidades: `un`, `kg`, `L`, `cx`, `pct`. Quantidades inteiras para `un`, `cx`, `pct`; até 3 casas para `kg`, `L`.
- Quantidade do produto só muda por movimentação (POST cria entrada inicial; PUT ignora `quantidade`).
- Usuários de exemplo: `ana@estoque.com` (id 1) e `bruno@estoque.com` (id 2), senha `senha123`.
- Textos da interface e mensagens da API em português do Brasil.
- **Pré-requisito de ambiente (antes da Task 1):** o serviço Windows `MySQL84` está parado. Iniciar com `Start-Service MySQL84` (PowerShell como administrador) ou pelo app Serviços. A senha do `root` do MySQL é do usuário: **perguntar ao usuário** e colocá-la apenas em `backend/.env` e `backend/.env.test` (nunca em arquivos versionados).

## File Structure

```
estoque-fullstack/
├── .gitignore                       (já existe)
├── README.md                        Task 1 (base) / Task 14 (completo)
├── backend/
│   ├── package.json                 Task 1
│   ├── .env.example                 Task 1
│   ├── .env.test.example            Task 1
│   ├── banco.sql                    Task 1  — schema + dados de exemplo
│   ├── server.js                    Task 2  — dotenv, checa JWT_SECRET, listen
│   ├── app.js                       Task 2  — monta o app (cors, json, estático, rotas, erros)
│   ├── db/mysql.js                  Task 2  — pool
│   ├── middlewares/erros.js         Task 2  — 404 de rota + tratador final
│   ├── middlewares/auth.js          Task 3  — exigirLogin
│   ├── middlewares/upload.js        Task 8  — multer + UPLOADS_DIR
│   ├── util/http.js                 Task 2  — lerId, erroInterno
│   ├── validacao/produto.js         Task 4  — validarProduto (pura)
│   ├── routes/categorias.js         Task 2
│   ├── routes/auth.js               Task 3
│   ├── routes/produtos.js           Task 5 (leitura) / 6 (escrita) / 7 (movimentações) / 8 (imagem)
│   ├── controllers/categorias.js    Task 2
│   ├── controllers/auth.js          Task 3
│   ├── controllers/produtos.js      Task 5 / 6 / 8
│   ├── controllers/movimentacoes.js Task 7
│   ├── uploads/.gitkeep             Task 8
│   └── tests/
│       ├── helpers.js               Task 2  — prepararBanco, entrar, fecharBanco
│       ├── categorias.test.js       Task 2
│       ├── auth.test.js             Task 3
│       ├── validacao.test.js        Task 4
│       ├── produtos-leitura.test.js Task 5
│       ├── produtos-escrita.test.js Task 6
│       ├── movimentacoes.test.js    Task 7
│       └── imagem.test.js           Task 8
└── frontend/
    ├── index.html                   Task 9  (+ modais nas Tasks 10–12)
    ├── css/style.css                Task 9
    ├── img/sem-imagem.svg           Task 9
    ├── img/logo.svg                 Task 9
    ├── js/config.js                 Task 9  — API_URL
    ├── js/sessao.js                 Task 9  — token/usuário no localStorage
    ├── js/api.js                    Task 9  — requisicao + ErroApi
    ├── js/ui.js                     Task 9  (+ 10, 12) — render e toasts
    ├── js/validacao.js              Task 11 — validarProdutoForm (pura)
    ├── js/formulario.js             Task 11 — ler/preencher/marcar erros
    ├── js/main.js                   Task 9  (+ 10, 11, 12) — estado + eventos
    └── tests/validacao.test.js      Task 11
```

Nota de design: `sessao.js` guarda apenas o armazenamento da sessão; as chamadas de login/cadastro ficam em `main.js` usando `requisicao` (evita import circular `api.js ↔ sessao.js`). O tratamento central de erros (`tratarErro`) fica em `main.js` porque precisa abrir o modal de login e limpar a sessão.

---

### Task 1: Estrutura do backend, banco.sql e README base

**Files:**
- Create: `backend/package.json`, `backend/.env.example`, `backend/.env.test.example`, `backend/banco.sql`, `README.md`

**Interfaces:**
- Produces: banco `estoque` com tabelas `usuarios`, `categorias`, `produtos`, `movimentacoes` e dados de exemplo (ids: usuários 1=Ana, 2=Bruno; categorias 1..6 na ordem Alimentos, Bebidas, Limpeza, Escritório, Eletrônicos, Ferramentas; produtos 1..12 na ordem abaixo). As três linhas `DROP DATABASE IF EXISTS estoque;`, `CREATE DATABASE estoque ...;` e `USE estoque;` devem existir exatamente com esse texto (o helper de testes troca o nome do banco por regex).

- [ ] **Step 1: Criar `backend/package.json`**

```json
{
  "name": "estoque-backend",
  "version": "1.0.0",
  "description": "API REST do Controle de Estoque (Express + MySQL + JWT)",
  "type": "module",
  "main": "server.js",
  "scripts": {
    "dev": "nodemon server.js",
    "start": "node server.js",
    "test": "node --env-file=.env.test --test --test-concurrency=1 \"tests/**/*.test.js\""
  },
  "license": "MIT"
}
```

- [ ] **Step 2: Instalar dependências**

Run (em `backend/`):
```bash
npm install express@5.3.0 mysql2@3 jsonwebtoken@9 bcryptjs@3 multer@2 cors@2 dotenv@16
npm install -D nodemon@3 supertest@7
```
Expected: `package.json` ganha `dependencies` e `devDependencies`; `node_modules/` criado (ignorado pelo git).

- [ ] **Step 3: Criar `backend/.env.example`**

```
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=estoque
JWT_SECRET=troque-por-um-segredo-longo
JWT_EXPIRES_IN=2h
CORS_ORIGIN=http://127.0.0.1:5500,http://localhost:5500
```

- [ ] **Step 4: Criar `backend/.env.test.example`**

```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=estoque_test
JWT_SECRET=segredo-apenas-para-testes
JWT_EXPIRES_IN=2h
CORS_ORIGIN=http://localhost:5500
```

- [ ] **Step 5: Criar `backend/banco.sql`**

```sql
-- Controle de Estoque — script do banco (MySQL 8+)
-- Uso: mysql -u root -p < backend/banco.sql
-- Senha de todos os usuários de exemplo: senha123

DROP DATABASE IF EXISTS estoque;
CREATE DATABASE estoque CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE estoque;

CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  senha_hash CHAR(60) NOT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE categorias (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE produtos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sku VARCHAR(30) NOT NULL UNIQUE,
  nome VARCHAR(120) NOT NULL,
  descricao TEXT NULL,
  categoria_id INT NOT NULL,
  unidade ENUM('un','kg','L','cx','pct') NOT NULL DEFAULT 'un',
  quantidade DECIMAL(10,3) NOT NULL DEFAULT 0,
  quantidade_minima DECIMAL(10,3) NOT NULL DEFAULT 0,
  preco DECIMAL(10,2) NOT NULL,
  fornecedor VARCHAR(120) NULL,
  localizacao VARCHAR(60) NULL,
  validade DATE NULL,
  imagem VARCHAR(255) NULL,
  usuario_id INT NOT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_produtos_quantidade CHECK (quantidade >= 0),
  CONSTRAINT chk_produtos_minima CHECK (quantidade_minima >= 0),
  CONSTRAINT chk_produtos_preco CHECK (preco >= 0),
  CONSTRAINT fk_produtos_categoria FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE RESTRICT,
  CONSTRAINT fk_produtos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE movimentacoes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  produto_id INT NOT NULL,
  usuario_id INT NOT NULL,
  tipo ENUM('entrada','saida') NOT NULL,
  quantidade DECIMAL(10,3) NOT NULL,
  observacao VARCHAR(200) NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_mov_quantidade CHECK (quantidade > 0),
  CONSTRAINT fk_mov_produto FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE,
  CONSTRAINT fk_mov_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
) ENGINE=InnoDB;

-- Usuários (senha: senha123, hash bcrypt custo 10)
INSERT INTO usuarios (nome, email, senha_hash) VALUES
('Ana Souza',   'ana@estoque.com',   '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG'),
('Bruno Lima',  'bruno@estoque.com', '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG');

INSERT INTO categorias (nome) VALUES
('Alimentos'), ('Bebidas'), ('Limpeza'), ('Escritório'), ('Eletrônicos'), ('Ferramentas');

-- Datas relativas a CURDATE() para os alertas funcionarem em qualquer dia
INSERT INTO produtos (sku, nome, descricao, categoria_id, unidade, quantidade, quantidade_minima, preco, fornecedor, localizacao, validade, usuario_id) VALUES
('ALI-001', 'Arroz branco 5kg', 'Arroz tipo 1, pacote de 5 kg.', 1, 'pct', 40, 10, 27.90, 'Distribuidora Sinop', 'Corredor A / Prat. 1', CURDATE() + INTERVAL 180 DAY, 1),
('ALI-002', 'Feijão carioca 1kg', 'Feijão carioca tipo 1.', 1, 'pct', 6, 15, 8.49, 'Distribuidora Sinop', 'Corredor A / Prat. 2', CURDATE() + INTERVAL 20 DAY, 1),
('ALI-003', 'Leite UHT integral (caixa 12 un)', 'Caixa com 12 litros.', 1, 'cx', 3, 5, 54.90, 'Laticínios Teles Pires', 'Câmara fria', CURDATE() - INTERVAL 5 DAY, 2),
('BEB-001', 'Água mineral 500ml (caixa 12 un)', NULL, 2, 'cx', 25, 10, 18.00, 'Águas do Norte', 'Corredor B / Prat. 1', CURDATE() + INTERVAL 300 DAY, 2),
('BEB-002', 'Café torrado 500g', 'Café torrado e moído.', 2, 'pct', 12, 8, 19.90, 'Café Cerrado', 'Corredor B / Prat. 2', CURDATE() + INTERVAL 12 DAY, 1),
('LIM-001', 'Detergente neutro 500ml', NULL, 3, 'un', 48, 24, 2.79, 'Limpa Bem', 'Corredor C / Prat. 1', NULL, 1),
('LIM-002', 'Álcool 70%', 'Vendido a granel, por litro.', 3, 'L', 8.5, 10, 9.90, 'Limpa Bem', 'Corredor C / Prat. 2', CURDATE() + INTERVAL 400 DAY, 2),
('ESC-001', 'Papel A4 (caixa 10 resmas)', 'Resmas de 500 folhas, 75 g/m².', 4, 'cx', 15, 5, 189.90, 'Papelaria Central', 'Sala 2', NULL, 2),
('ESC-002', 'Caneta esferográfica azul', NULL, 4, 'un', 120, 50, 1.50, 'Papelaria Central', 'Sala 2 / Gaveta 1', NULL, 1),
('ELE-001', 'Mouse USB', 'Mouse óptico com fio.', 5, 'un', 7, 5, 39.90, 'TecInfo', 'Almoxarifado TI', NULL, 2),
('ELE-002', 'Cabo HDMI 2m', NULL, 5, 'un', 2, 4, 24.90, 'TecInfo', 'Almoxarifado TI', NULL, 1),
('FER-001', 'Parafuso 6mm', 'Vendido por quilo.', 6, 'kg', 3.25, 1, 32.00, 'Ferragens Mato Grosso', 'Galpão / Caixa 7', NULL, 2);

-- Histórico coerente com os saldos acima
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

- [ ] **Step 6: Criar o banco e conferir**

Run (Git Bash, na raiz; senha do root fornecida pelo usuário):
```bash
"/c/Program Files/MySQL/MySQL Server 8.4/bin/mysql.exe" -u root -p < backend/banco.sql
"/c/Program Files/MySQL/MySQL Server 8.4/bin/mysql.exe" -u root -p -e "SELECT COUNT(*) FROM estoque.produtos; SELECT SUM(quantidade*preco) FROM estoque.produtos;"
```
Expected: `12` e `5700.11000`.

- [ ] **Step 7: Criar `README.md` base (versão completa vem na Task 14)**

```markdown
# Controle de Estoque — Full-Stack

Avaliação Final de Desenvolvimento Web (FACET-SNP-307 — UNEMAT Sinop, 2026/2).

**Integrante:** Rodrigo Neves Rombaldi

> Em desenvolvimento. Instruções completas de execução serão adicionadas ao final.
```

- [ ] **Step 8: Commit**

```bash
git status --short   # conferir: sem .env, sem node_modules
git add README.md backend/package.json backend/package-lock.json backend/.env.example backend/.env.test.example backend/banco.sql
git commit -m "feat(db): estrutura do backend e banco.sql com dados de exemplo"
```

---

### Task 2: Servidor Express, pool MySQL, erros, categorias e infraestrutura de testes

**Files:**
- Create: `backend/db/mysql.js`, `backend/util/http.js`, `backend/middlewares/erros.js`, `backend/controllers/categorias.js`, `backend/routes/categorias.js`, `backend/app.js`, `backend/server.js`, `backend/tests/helpers.js`, `backend/tests/categorias.test.js`
- Create (local, NÃO versionar): `backend/.env`, `backend/.env.test`

**Interfaces:**
- Produces:
  - `db/mysql.js` → `export default pool` (mysql2/promise Pool com `decimalNumbers: true`, `dateStrings: true`).
  - `util/http.js` → `lerId(valor: string): number | null` (inteiro positivo ou null); `erroInterno(res, erro): Response` (loga e responde 500 `{ erro: 'Erro interno do servidor' }`).
  - `app.js` → `export default app` (Express app, sem listen).
  - `middlewares/erros.js` → `rotaNaoEncontrada(req, res)`, `tratarErros(err, req, res, next)`.
  - `tests/helpers.js` → `prepararBanco(): Promise<void>`, `entrar(email?, senha?): Promise<string>` (token), `fecharBanco(): Promise<void>`, `api` (= `request(app)`).

- [ ] **Step 1: Criar `.env` e `.env.test` locais**

Copiar `backend/.env.example` → `backend/.env` e `backend/.env.test.example` → `backend/.env.test`, preenchendo `DB_PASSWORD` com a senha do root informada pelo usuário e, no `.env`, um `JWT_SECRET` longo aleatório:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Conferir `git status --short` — nenhum dos dois pode aparecer.

- [ ] **Step 2: Escrever o teste que falha — `backend/tests/helpers.js`**

```js
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import request from 'supertest';
import app from '../app.js';
import pool from '../db/mysql.js';

export const api = request(app);

// Recria o banco de teste a partir do banco.sql (prova que o script funciona)
export const prepararBanco = async () => {
  const nome = process.env.DB_NAME;
  if (!nome || nome === 'estoque') {
    throw new Error('Defina DB_NAME=estoque_test no backend/.env.test (nunca rode testes no banco real).');
  }
  const sql = await readFile(new URL('../banco.sql', import.meta.url), 'utf8');
  const ajustado = sql.replace(/(DROP DATABASE IF EXISTS|CREATE DATABASE|USE) estoque\b/g, `$1 ${nome}`);
  const conexao = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });
  await conexao.query(ajustado);
  await conexao.end();
};

export const entrar = async (email = 'ana@estoque.com', senha = 'senha123') => {
  const resposta = await api.post('/auth/login').send({ email, senha });
  return resposta.body.token;
};

export const fecharBanco = () => pool.end();
```

- [ ] **Step 3: Escrever o teste que falha — `backend/tests/categorias.test.js`**

```js
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, prepararBanco, fecharBanco } from './helpers.js';

before(prepararBanco);
after(fecharBanco);

test('GET /categorias lista em ordem alfabética', async () => {
  const r = await api.get('/categorias');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.map((c) => c.nome),
    ['Alimentos', 'Bebidas', 'Eletrônicos', 'Escritório', 'Ferramentas', 'Limpeza']);
});

test('rota inexistente devolve 404 em JSON', async () => {
  const r = await api.get('/nao-existe');
  assert.equal(r.status, 404);
  assert.equal(r.body.erro, 'Rota não encontrada');
});

test('JSON malformado devolve 400', async () => {
  const r = await api.post('/auth/login').set('Content-Type', 'application/json').send('{"email":');
  assert.equal(r.status, 400);
  assert.equal(r.body.erro, 'JSON inválido no corpo da requisição');
});
```

- [ ] **Step 4: Rodar e ver falhar**

Run (em `backend/`): `npm test`
Expected: FAIL — `Cannot find module '../app.js'`.

- [ ] **Step 5: Implementar `backend/db/mysql.js`**

```js
import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true, // DECIMAL chega como número, não string
  dateStrings: true,    // DATE chega como 'AAAA-MM-DD', sem fuso
});

export default pool;
```

- [ ] **Step 6: Implementar `backend/util/http.js`**

```js
export const lerId = (valor) => {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
};

export const erroInterno = (res, erro) => {
  console.error(erro);
  return res.status(500).json({ erro: 'Erro interno do servidor' });
};
```

- [ ] **Step 7: Implementar `backend/middlewares/erros.js`**

```js
export const rotaNaoEncontrada = (req, res) =>
  res.status(404).json({ erro: 'Rota não encontrada' });

// Express reconhece o tratador de erros pelos 4 parâmetros
// eslint-disable-next-line no-unused-vars
export const tratarErros = (err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(400).json({ erro: 'Corpo da requisição muito grande' });
  }
  if (err.name === 'MulterError') {
    const mensagem = err.code === 'LIMIT_FILE_SIZE' ? 'A imagem deve ter no máximo 2 MB' : 'Upload inválido';
    return res.status(400).json({ erro: mensagem });
  }
  if (err.status && err.status < 500) {
    return res.status(err.status).json({ erro: err.message });
  }
  console.error(err);
  return res.status(500).json({ erro: 'Erro interno do servidor' });
};
```

- [ ] **Step 8: Implementar `backend/controllers/categorias.js` e `backend/routes/categorias.js`**

```js
// controllers/categorias.js
import pool from '../db/mysql.js';
import { erroInterno } from '../util/http.js';

export const listarCategorias = async (req, res) => {
  try {
    const [linhas] = await pool.query('SELECT id, nome FROM categorias ORDER BY nome ASC');
    return res.status(200).json(linhas);
  } catch (erro) {
    return erroInterno(res, erro);
  }
};
```

```js
// routes/categorias.js
import { Router } from 'express';
import { listarCategorias } from '../controllers/categorias.js';

const router = Router();
router.get('/', listarCategorias);

export default router;
```

- [ ] **Step 9: Implementar `backend/app.js` e `backend/server.js`**

```js
// app.js
import express from 'express';
import cors from 'cors';
import rotasCategorias from './routes/categorias.js';
import { rotaNaoEncontrada, tratarErros } from './middlewares/erros.js';

const origens = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const app = express();

app.use(cors({ origin: origens }));
app.use(express.json({ limit: '100kb' }));

app.use('/categorias', rotasCategorias);

app.use(rotaNaoEncontrada);
app.use(tratarErros);

export default app;
```

```js
// server.js
import 'dotenv/config';

if (!process.env.JWT_SECRET) {
  console.error('ERRO: defina JWT_SECRET no arquivo backend/.env (copie de .env.example).');
  process.exit(1);
}

const { default: app } = await import('./app.js');
const porta = Number(process.env.PORT ?? 3000);

app.listen(porta, () => {
  console.log(`API do Controle de Estoque em http://localhost:${porta}`);
});
```

(O `import()` dinâmico garante que o `.env` já foi carregado antes de `db/mysql.js` ler `process.env`.)

- [ ] **Step 10: Rodar os testes**

Run (em `backend/`): `npm test`
Expected: PASS — 3 testes.

- [ ] **Step 11: Conferir o servidor de verdade**

Run: `npm run dev` (em segundo plano) e depois `curl -s http://localhost:3000/categorias`
Expected: JSON com 6 categorias. Parar o servidor.
Também: renomear temporariamente o `.env` não é necessário — basta conferir que `server.js` contém a checagem de `JWT_SECRET`.

- [ ] **Step 12: Commit**

```bash
git status --short   # sem .env / .env.test
git add backend/app.js backend/server.js backend/db backend/util backend/middlewares/erros.js backend/controllers/categorias.js backend/routes/categorias.js backend/tests
git commit -m "feat(api): servidor Express, pool MySQL, tratamento de erros e categorias"
```

---

### Task 3: Autenticação JWT (registrar, login, eu)

**Files:**
- Create: `backend/middlewares/auth.js`, `backend/controllers/auth.js`, `backend/routes/auth.js`, `backend/tests/auth.test.js`
- Modify: `backend/app.js` (montar `/auth`)

**Interfaces:**
- Consumes: `pool`, `erroInterno`, helpers de teste.
- Produces:
  - `middlewares/auth.js` → `exigirLogin(req, res, next)`; em sucesso define `req.usuario = { id: number, nome: string, email: string }`.
  - Respostas de `/auth/registrar` e `/auth/login`: `{ token: string, usuario: { id, nome, email } }`.

- [ ] **Step 1: Escrever o teste que falha — `backend/tests/auth.test.js`**

```js
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { api, prepararBanco, fecharBanco, entrar } from './helpers.js';

before(prepararBanco);
after(fecharBanco);

test('registrar cria usuário e devolve token (201)', async () => {
  const r = await api.post('/auth/registrar')
    .send({ nome: 'Carla Dias', email: 'CARLA@Estoque.com', senha: 'segredo1' });
  assert.equal(r.status, 201);
  assert.ok(r.body.token);
  assert.equal(r.body.usuario.email, 'carla@estoque.com');
  assert.equal(r.body.usuario.senha_hash, undefined);
});

test('registrar com dados inválidos devolve 400 com detalhes', async () => {
  const r = await api.post('/auth/registrar').send({ nome: 'A', email: 'invalido', senha: '123' });
  assert.equal(r.status, 400);
  const campos = r.body.detalhes.map((d) => d.campo).sort();
  assert.deepEqual(campos, ['email', 'nome', 'senha']);
});

test('registrar e-mail repetido devolve 409', async () => {
  const r = await api.post('/auth/registrar')
    .send({ nome: 'Outra Ana', email: 'ana@estoque.com', senha: 'segredo1' });
  assert.equal(r.status, 409);
});

test('login correto devolve 200 e token com id', async () => {
  const r = await api.post('/auth/login').send({ email: 'ana@estoque.com', senha: 'senha123' });
  assert.equal(r.status, 200);
  const dados = jwt.verify(r.body.token, process.env.JWT_SECRET);
  assert.equal(dados.id, 1);
  assert.ok(dados.exp > dados.iat);
});

test('login sem campos devolve 400', async () => {
  const r = await api.post('/auth/login').send({ email: 'ana@estoque.com' });
  assert.equal(r.status, 400);
});

test('login com senha errada devolve 401 genérico', async () => {
  const r = await api.post('/auth/login').send({ email: 'ana@estoque.com', senha: 'errada' });
  assert.equal(r.status, 401);
  assert.equal(r.body.erro, 'E-mail ou senha inválidos');
});

test('/auth/eu com token devolve o usuário', async () => {
  const token = await entrar();
  const r = await api.get('/auth/eu').set('Authorization', `Bearer ${token}`);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { id: 1, nome: 'Ana Souza', email: 'ana@estoque.com' });
});

test('/auth/eu sem token, token inválido ou expirado devolve 401', async () => {
  const semToken = await api.get('/auth/eu');
  assert.equal(semToken.status, 401);
  assert.equal(semToken.body.erro, 'Token não informado');

  const invalido = await api.get('/auth/eu').set('Authorization', 'Bearer abc.def.ghi');
  assert.equal(invalido.status, 401);
  assert.equal(invalido.body.erro, 'Token inválido ou expirado');

  const expirado = jwt.sign(
    { id: 1, nome: 'Ana Souza', email: 'ana@estoque.com', exp: Math.floor(Date.now() / 1000) - 60 },
    process.env.JWT_SECRET,
  );
  const r = await api.get('/auth/eu').set('Authorization', `Bearer ${expirado}`);
  assert.equal(r.status, 401);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL nos testes de auth (404 "Rota não encontrada").

- [ ] **Step 3: Implementar `backend/middlewares/auth.js`**

```js
import jwt from 'jsonwebtoken';

export const exigirLogin = (req, res, next) => {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ erro: 'Token não informado' });
  }
  try {
    const { id, nome, email } = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = { id, nome, email };
    return next();
  } catch {
    return res.status(401).json({ erro: 'Token inválido ou expirado' });
  }
};
```

- [ ] **Step 4: Implementar `backend/controllers/auth.js`**

```js
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db/mysql.js';
import { erroInterno } from '../util/http.js';

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const gerarToken = ({ id, nome, email }) =>
  jwt.sign({ id, nome, email }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
  });

const validarCadastro = ({ nome, email, senha }) => {
  const detalhes = [];
  if (nome.length < 2 || nome.length > 100) {
    detalhes.push({ campo: 'nome', mensagem: 'Informe um nome entre 2 e 100 caracteres' });
  }
  if (!EMAIL_VALIDO.test(email) || email.length > 150) {
    detalhes.push({ campo: 'email', mensagem: 'Informe um e-mail válido' });
  }
  if (senha.length < 6 || senha.length > 72) {
    detalhes.push({ campo: 'senha', mensagem: 'A senha deve ter entre 6 e 72 caracteres' });
  }
  return detalhes;
};

export const registrar = async (req, res) => {
  const nome = String(req.body?.nome ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const senha = String(req.body?.senha ?? '');

  const detalhes = validarCadastro({ nome, email, senha });
  if (detalhes.length) {
    return res.status(400).json({ erro: 'Dados de cadastro inválidos', detalhes });
  }

  try {
    const senhaHash = await bcrypt.hash(senha, 10);
    const [resultado] = await pool.query(
      'INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)',
      [nome, email, senhaHash],
    );
    const usuario = { id: resultado.insertId, nome, email };
    return res.status(201).json({ token: gerarToken(usuario), usuario });
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ erro: 'Este e-mail já está cadastrado' });
    }
    return erroInterno(res, erro);
  }
};

export const login = async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const senha = String(req.body?.senha ?? '');
  if (!email || !senha) {
    return res.status(400).json({ erro: 'Informe e-mail e senha' });
  }

  try {
    const [linhas] = await pool.query(
      'SELECT id, nome, email, senha_hash FROM usuarios WHERE email = ?',
      [email],
    );
    const encontrado = linhas[0];
    const senhaConfere = encontrado && (await bcrypt.compare(senha, encontrado.senha_hash));
    if (!senhaConfere) {
      return res.status(401).json({ erro: 'E-mail ou senha inválidos' });
    }
    const usuario = { id: encontrado.id, nome: encontrado.nome, email: encontrado.email };
    return res.status(200).json({ token: gerarToken(usuario), usuario });
  } catch (erro) {
    return erroInterno(res, erro);
  }
};

export const eu = async (req, res) => {
  try {
    const [linhas] = await pool.query('SELECT id, nome, email FROM usuarios WHERE id = ?', [req.usuario.id]);
    if (!linhas.length) {
      return res.status(401).json({ erro: 'Usuário do token não existe mais' });
    }
    return res.status(200).json(linhas[0]);
  } catch (erro) {
    return erroInterno(res, erro);
  }
};
```

- [ ] **Step 5: Implementar `backend/routes/auth.js` e montar em `app.js`**

```js
// routes/auth.js
import { Router } from 'express';
import { registrar, login, eu } from '../controllers/auth.js';
import { exigirLogin } from '../middlewares/auth.js';

const router = Router();
router.post('/registrar', registrar);
router.post('/login', login);
router.get('/eu', exigirLogin, eu);

export default router;
```

Em `backend/app.js`, adicionar o import e a montagem antes de `/categorias`:
```js
import rotasAuth from './routes/auth.js';
// ...
app.use('/auth', rotasAuth);
app.use('/categorias', rotasCategorias);
```

- [ ] **Step 6: Rodar os testes**

Run: `npm test`
Expected: PASS — todos (categorias + 8 de auth).

- [ ] **Step 7: Commit**

```bash
git status --short
git add backend/middlewares/auth.js backend/controllers/auth.js backend/routes/auth.js backend/app.js backend/tests/auth.test.js
git commit -m "feat(api): autenticação JWT com cadastro, login e /auth/eu"
```

---

### Task 4: Validação de produto (módulo puro)

**Files:**
- Create: `backend/validacao/produto.js`, `backend/tests/validacao.test.js`

**Interfaces:**
- Produces: `validarProduto(corpo: object, { edicao = false } = {}) → { dados, erros }`
  - `erros`: `Array<{ campo, mensagem }>` (vazio se válido).
  - `dados` (normalizado, só quando válido): `{ sku, nome, descricao, categoria_id, unidade, quantidade_minima, preco, fornecedor, localizacao, validade }` + `quantidade` **somente** quando `edicao === false`. Strings opcionais vazias viram `null`. Números são `number`.
  - `export const UNIDADES = ['un', 'kg', 'L', 'cx', 'pct']`
  - `export const quantidadeCompativel(valor: number, unidade: string): boolean` (inteiro para un/cx/pct; ≤ 3 casas para kg/L) — reutilizada nas movimentações (Task 7).

- [ ] **Step 1: Escrever o teste que falha — `backend/tests/validacao.test.js`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarProduto, quantidadeCompativel } from '../validacao/produto.js';

const valido = {
  sku: 'TST-001', nome: 'Produto teste', descricao: '', categoria_id: 1, unidade: 'un',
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
  assert.deepEqual(campos, ['categoria_id', 'nome', 'preco', 'quantidade', 'sku']);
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL — `Cannot find module '../validacao/produto.js'`.

- [ ] **Step 3: Implementar `backend/validacao/produto.js`**

```js
export const UNIDADES = ['un', 'kg', 'L', 'cx', 'pct'];
const UNIDADES_INTEIRAS = ['un', 'cx', 'pct'];

const texto = (valor) => String(valor ?? '').trim();
const textoOpcional = (valor) => texto(valor) || null;

const numero = (valor) => {
  if (valor === null || valor === undefined || texto(valor) === '') return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : NaN;
};

const dataValida = (valor) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor;
};

export const quantidadeCompativel = (valor, unidade) => {
  if (UNIDADES_INTEIRAS.includes(unidade)) return Number.isInteger(valor);
  return Math.abs(Math.round(valor * 1000) - valor * 1000) < 1e-6;
};

const validarQuantidade = (valor, unidade, campo, rotulo, erros) => {
  if (valor === null || Number.isNaN(valor) || valor < 0) {
    erros.push({ campo, mensagem: `${rotulo} deve ser um número maior ou igual a zero` });
  } else if (UNIDADES.includes(unidade) && !quantidadeCompativel(valor, unidade)) {
    const mensagem = UNIDADES_INTEIRAS.includes(unidade)
      ? `${rotulo} deve ser um número inteiro para a unidade "${unidade}"`
      : `${rotulo} aceita no máximo 3 casas decimais`;
    erros.push({ campo, mensagem });
  }
};

export const validarProduto = (corpo = {}, { edicao = false } = {}) => {
  const erros = [];
  const unidade = texto(corpo.unidade) || 'un';

  const dados = {
    sku: texto(corpo.sku).toUpperCase(),
    nome: texto(corpo.nome),
    descricao: textoOpcional(corpo.descricao),
    categoria_id: numero(corpo.categoria_id),
    unidade,
    quantidade_minima: numero(corpo.quantidade_minima) ?? 0,
    preco: numero(corpo.preco),
    fornecedor: textoOpcional(corpo.fornecedor),
    localizacao: textoOpcional(corpo.localizacao),
    validade: textoOpcional(corpo.validade),
  };

  if (!dados.sku || dados.sku.length > 30 || /\s/.test(dados.sku)) {
    erros.push({ campo: 'sku', mensagem: 'Informe um código (SKU) de até 30 caracteres, sem espaços' });
  }
  if (dados.nome.length < 2 || dados.nome.length > 120) {
    erros.push({ campo: 'nome', mensagem: 'Informe um nome entre 2 e 120 caracteres' });
  }
  if (dados.descricao && dados.descricao.length > 2000) {
    erros.push({ campo: 'descricao', mensagem: 'A descrição deve ter no máximo 2000 caracteres' });
  }
  if (!Number.isInteger(dados.categoria_id) || dados.categoria_id <= 0) {
    erros.push({ campo: 'categoria_id', mensagem: 'Selecione uma categoria' });
  }
  if (!UNIDADES.includes(unidade)) {
    erros.push({ campo: 'unidade', mensagem: `Unidade deve ser uma de: ${UNIDADES.join(', ')}` });
  }
  if (!edicao) {
    dados.quantidade = numero(corpo.quantidade);
    validarQuantidade(dados.quantidade, unidade, 'quantidade', 'Quantidade', erros);
  }
  validarQuantidade(dados.quantidade_minima, unidade, 'quantidade_minima', 'Estoque mínimo', erros);
  if (dados.preco === null || Number.isNaN(dados.preco) || dados.preco < 0) {
    erros.push({ campo: 'preco', mensagem: 'Preço deve ser um número maior ou igual a zero' });
  }
  if (dados.fornecedor && dados.fornecedor.length > 120) {
    erros.push({ campo: 'fornecedor', mensagem: 'Fornecedor deve ter no máximo 120 caracteres' });
  }
  if (dados.localizacao && dados.localizacao.length > 60) {
    erros.push({ campo: 'localizacao', mensagem: 'Localização deve ter no máximo 60 caracteres' });
  }
  if (dados.validade && !dataValida(dados.validade)) {
    erros.push({ campo: 'validade', mensagem: 'Validade deve ser uma data válida' });
  }

  return { dados, erros };
};
```

- [ ] **Step 4: Rodar os testes**

Run: `npm test`
Expected: PASS — todos.

- [ ] **Step 5: Commit**

```bash
git add backend/validacao backend/tests/validacao.test.js
git commit -m "feat(api): validação de produto reutilizável"
```

---

### Task 5: Leitura de produtos (listagem com busca/filtros/ordenação, resumo, por id)

**Files:**
- Create: `backend/controllers/produtos.js`, `backend/routes/produtos.js`, `backend/tests/produtos-leitura.test.js`
- Modify: `backend/app.js` (montar `/produtos`)

**Interfaces:**
- Consumes: `pool`, `lerId`, `erroInterno`.
- Produces (em `controllers/produtos.js`, reutilizados nas Tasks 6–8):
  - `SELECT_PRODUTO` (string SQL base com joins e campos calculados, termina antes do `WHERE`).
  - `buscarProdutoPorId(id: number, executor = pool) → Promise<object | null>`.
  - Handlers: `listarProdutos`, `resumoProdutos`, `obterProduto`.
- Cada item de produto expõe: todas as colunas de `produtos` + `categoria_nome`, `dono_nome`, `estoque_baixo` (0/1), `vencimento` (`'ok'|'vencendo'|'vencido'`), `valor_total`.

- [ ] **Step 1: Escrever o teste que falha — `backend/tests/produtos-leitura.test.js`**

```js
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, prepararBanco, fecharBanco } from './helpers.js';

before(prepararBanco);
after(fecharBanco);

test('lista todos os produtos com campos calculados', async () => {
  const r = await api.get('/produtos');
  assert.equal(r.status, 200);
  assert.equal(r.body.length, 12);
  const feijao = r.body.find((p) => p.sku === 'ALI-002');
  assert.equal(feijao.categoria_nome, 'Alimentos');
  assert.equal(feijao.dono_nome, 'Ana Souza');
  assert.equal(feijao.estoque_baixo, 1);
  assert.equal(feijao.vencimento, 'vencendo');
  assert.equal(feijao.valor_total, 50.94);
  assert.equal(typeof feijao.quantidade, 'number');
});

test('busca em nome, sku e fornecedor (sem acento/caixa)', async () => {
  const porNome = await api.get('/produtos').query({ busca: 'cafe' });
  assert.deepEqual(porNome.body.map((p) => p.sku), ['BEB-002']);
  const porFornecedor = await api.get('/produtos').query({ busca: 'limpa bem' });
  assert.equal(porFornecedor.body.length, 2);
  const porSku = await api.get('/produtos').query({ busca: 'ele-' });
  assert.equal(porSku.body.length, 2);
});

test('filtra por categoria e por status', async () => {
  const eletronicos = await api.get('/produtos').query({ categoria: 5 });
  assert.equal(eletronicos.body.length, 2);
  const baixo = await api.get('/produtos').query({ status: 'baixo' });
  assert.deepEqual(baixo.body.map((p) => p.sku).sort(), ['ALI-002', 'ALI-003', 'ELE-002', 'LIM-002']);
  const vencendo = await api.get('/produtos').query({ status: 'vencendo' });
  assert.deepEqual(vencendo.body.map((p) => p.sku).sort(), ['ALI-002', 'BEB-002']);
  const vencido = await api.get('/produtos').query({ status: 'vencido' });
  assert.deepEqual(vencido.body.map((p) => p.sku), ['ALI-003']);
});

test('ordena por preço asc e desc', async () => {
  const desc = await api.get('/produtos').query({ ordenar: 'preco', ordem: 'desc' });
  assert.equal(desc.body[0].sku, 'ESC-001');
  const asc = await api.get('/produtos').query({ ordenar: 'preco', ordem: 'asc' });
  assert.equal(asc.body[0].sku, 'ESC-002');
});

test('ordenação ou status inválidos caem no padrão (nome asc, sem filtro)', async () => {
  const padrao = await api.get('/produtos').query({ ordenar: 'nome' });
  const invalido = await api.get('/produtos').query({ ordenar: 'senha_hash; DROP', ordem: 'x', status: 'zzz' });
  assert.equal(invalido.status, 200);
  assert.deepEqual(invalido.body.map((p) => p.id), padrao.body.map((p) => p.id));
});

test('tentativa de SQL injection na busca devolve lista vazia', async () => {
  const r = await api.get('/produtos').query({ busca: "' OR 1=1 -- " });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, []);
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL — 404 "Rota não encontrada" em `/produtos`.

- [ ] **Step 3: Implementar `backend/controllers/produtos.js` (parte de leitura)**

```js
import pool from '../db/mysql.js';
import { lerId, erroInterno } from '../util/http.js';

export const SELECT_PRODUTO = `
  SELECT p.*,
         c.nome AS categoria_nome,
         u.nome AS dono_nome,
         (p.quantidade <= p.quantidade_minima) AS estoque_baixo,
         CASE
           WHEN p.validade IS NULL THEN 'ok'
           WHEN p.validade < CURDATE() THEN 'vencido'
           WHEN p.validade <= CURDATE() + INTERVAL 30 DAY THEN 'vencendo'
           ELSE 'ok'
         END AS vencimento,
         ROUND(p.quantidade * p.preco, 2) AS valor_total
    FROM produtos p
    JOIN categorias c ON c.id = p.categoria_id
    JOIN usuarios u ON u.id = p.usuario_id`;

// Lista fechada: o texto do usuário nunca entra no SQL
const COLUNAS_ORDENACAO = {
  nome: 'p.nome',
  quantidade: 'p.quantidade',
  preco: 'p.preco',
  validade: 'p.validade',
  criado_em: 'p.criado_em',
};

const FILTROS_STATUS = {
  baixo: 'p.quantidade <= p.quantidade_minima',
  vencendo: 'p.validade BETWEEN CURDATE() AND CURDATE() + INTERVAL 30 DAY',
  vencido: 'p.validade < CURDATE()',
};

export const buscarProdutoPorId = async (id, executor = pool) => {
  const [linhas] = await executor.query(`${SELECT_PRODUTO} WHERE p.id = ?`, [id]);
  return linhas[0] ?? null;
};

export const listarProdutos = async (req, res) => {
  try {
    const termo = `%${String(req.query.busca ?? '').trim()}%`;
    const condicoes = ['(p.nome LIKE ? OR p.sku LIKE ? OR p.fornecedor LIKE ?)'];
    const valores = [termo, termo, termo];

    const categoria = lerId(req.query.categoria);
    if (categoria) {
      condicoes.push('p.categoria_id = ?');
      valores.push(categoria);
    }
    const filtroStatus = FILTROS_STATUS[req.query.status];
    if (filtroStatus) condicoes.push(filtroStatus);

    const coluna = COLUNAS_ORDENACAO[req.query.ordenar] ?? COLUNAS_ORDENACAO.nome;
    const direcao = req.query.ordem === 'desc' ? 'DESC' : 'ASC';

    const [linhas] = await pool.query(
      `${SELECT_PRODUTO} WHERE ${condicoes.join(' AND ')} ORDER BY ${coluna} ${direcao}, p.id ASC`,
      valores,
    );
    return res.status(200).json(linhas);
  } catch (erro) {
    return erroInterno(res, erro);
  }
};

export const resumoProdutos = async (req, res) => {
  try {
    const [[resumo]] = await pool.query(`
      SELECT COUNT(*) AS total_produtos,
             COALESCE(ROUND(SUM(quantidade * preco), 2), 0) AS valor_total,
             COALESCE(SUM(quantidade <= quantidade_minima), 0) AS estoque_baixo,
             COALESCE(SUM(validade BETWEEN CURDATE() AND CURDATE() + INTERVAL 30 DAY), 0) AS vencendo,
             COALESCE(SUM(validade < CURDATE()), 0) AS vencidos
        FROM produtos`);
    return res.status(200).json(resumo);
  } catch (erro) {
    return erroInterno(res, erro);
  }
};

export const obterProduto = async (req, res) => {
  const id = lerId(req.params.id);
  if (!id) return res.status(404).json({ erro: 'Produto não encontrado' });
  try {
    const produto = await buscarProdutoPorId(id);
    if (!produto) return res.status(404).json({ erro: 'Produto não encontrado' });
    return res.status(200).json(produto);
  } catch (erro) {
    return erroInterno(res, erro);
  }
};
```

- [ ] **Step 4: Implementar `backend/routes/produtos.js` e montar em `app.js`**

```js
import { Router } from 'express';
import { listarProdutos, resumoProdutos, obterProduto } from '../controllers/produtos.js';

const router = Router();

router.get('/', listarProdutos);
router.get('/resumo', resumoProdutos); // antes de '/:id'
router.get('/:id', obterProduto);

export default router;
```

Em `backend/app.js`:
```js
import rotasProdutos from './routes/produtos.js';
// ...
app.use('/produtos', rotasProdutos);
```

- [ ] **Step 5: Rodar os testes**

Run: `npm test`
Expected: PASS. Se `valor_total` do resumo vier como string, conferir `decimalNumbers: true` no pool. Se `SUM(...)` booleano vier como string, envolver com `CAST(... AS UNSIGNED)`.

- [ ] **Step 6: Commit**

```bash
git add backend/controllers/produtos.js backend/routes/produtos.js backend/app.js backend/tests/produtos-leitura.test.js
git commit -m "feat(api): listagem de produtos com busca, filtros, ordenação e resumo"
```

---

### Task 6: Escrita de produtos (POST, PUT, DELETE com dono)

**Files:**
- Modify: `backend/controllers/produtos.js` (adicionar escrita), `backend/routes/produtos.js`
- Create: `backend/tests/produtos-escrita.test.js`

**Interfaces:**
- Consumes: `validarProduto` (Task 4), `exigirLogin` (Task 3), `SELECT_PRODUTO`/`buscarProdutoPorId` (Task 5).
- Produces:
  - `carregarProdutoDoDono(req, res) → Promise<object | null>`: lê `req.params.id`; se responder 404/403 retorna `null` (e já respondeu); senão retorna o produto. Reutilizado na Task 8.
  - Handlers `criarProduto`, `atualizarProduto`, `excluirProduto`.
  - `removerArquivoImagem(nome: string | null)` — **declarada nesta task como no-op segura** e implementada de fato na Task 8 (ver Step 3).

- [ ] **Step 1: Escrever o teste que falha — `backend/tests/produtos-escrita.test.js`**

```js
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
  sku: 'tst-100', nome: 'Grampeador', categoria_id: 4, unidade: 'un',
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
  assert.equal(r.body.usuario_id, 1);
  assert.equal(r.body.dono_nome, 'Ana Souza');
  const historico = await api.get(`/produtos/${r.body.id}/movimentacoes`);
  // rota de histórico chega na Task 7; aqui conferimos direto no banco via listagem
  assert.ok([200, 404].includes(historico.status));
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
    .send({ sku: 'ALI-001', nome: 'Arroz agulhinha 5kg', categoria_id: 1, unidade: 'pct',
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
    .send({ sku: 'ALI-002', nome: 'X produto', categoria_id: 1, unidade: 'pct', quantidade_minima: 0, preco: 1 });
  assert.equal(duplicado.status, 409);
});

test('DELETE: 401 sem token, 403 não dono, 204 dono, depois 404', async () => {
  assert.equal((await api.delete('/produtos/6')).status, 401);
  assert.equal((await api.delete('/produtos/6').set('Authorization', `Bearer ${tokenBruno}`)).status, 403);
  assert.equal((await api.delete('/produtos/6').set('Authorization', `Bearer ${tokenAna}`)).status, 204);
  assert.equal((await api.get('/produtos/6')).status, 404);
  assert.equal((await api.delete('/produtos/6').set('Authorization', `Bearer ${tokenAna}`)).status, 404);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL — POST/PUT/DELETE em `/produtos` devolvem 404.

- [ ] **Step 3: Adicionar escrita em `backend/controllers/produtos.js`**

Adicionar ao topo:
```js
import { validarProduto } from '../validacao/produto.js';
```

Adicionar ao final do arquivo:
```js
// Implementação real (apagar arquivo) chega na Task 8
export const removerArquivoImagem = async () => {};

const categoriaExiste = async (id) => {
  const [linhas] = await pool.query('SELECT id FROM categorias WHERE id = ?', [id]);
  return linhas.length > 0;
};

const respostaValidacao = (res, erros) =>
  res.status(400).json({ erro: 'Verifique os campos destacados', detalhes: erros });

const respostaSkuDuplicado = (res) =>
  res.status(409).json({ erro: 'Já existe um produto com este código (SKU)' });

export const carregarProdutoDoDono = async (req, res) => {
  const id = lerId(req.params.id);
  const produto = id ? await buscarProdutoPorId(id) : null;
  if (!produto) {
    res.status(404).json({ erro: 'Produto não encontrado' });
    return null;
  }
  if (produto.usuario_id !== req.usuario.id) {
    res.status(403).json({ erro: 'Apenas quem cadastrou pode alterar este produto' });
    return null;
  }
  return produto;
};

export const criarProduto = async (req, res) => {
  const { dados, erros } = validarProduto(req.body);
  if (erros.length) return respostaValidacao(res, erros);

  let conexao;
  try {
    if (!(await categoriaExiste(dados.categoria_id))) {
      return respostaValidacao(res, [{ campo: 'categoria_id', mensagem: 'Categoria não encontrada' }]);
    }
    conexao = await pool.getConnection();
    await conexao.beginTransaction();
    const [resultado] = await conexao.query(
      `INSERT INTO produtos (sku, nome, descricao, categoria_id, unidade, quantidade, quantidade_minima,
                             preco, fornecedor, localizacao, validade, usuario_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [dados.sku, dados.nome, dados.descricao, dados.categoria_id, dados.unidade, dados.quantidade,
        dados.quantidade_minima, dados.preco, dados.fornecedor, dados.localizacao, dados.validade,
        req.usuario.id], // dono vem do TOKEN
    );
    if (dados.quantidade > 0) {
      await conexao.query(
        `INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, observacao)
         VALUES (?, ?, 'entrada', ?, 'Estoque inicial')`,
        [resultado.insertId, req.usuario.id, dados.quantidade],
      );
    }
    await conexao.commit();
    const produto = await buscarProdutoPorId(resultado.insertId);
    return res.status(201).json(produto);
  } catch (erro) {
    if (conexao) await conexao.rollback();
    if (erro.code === 'ER_DUP_ENTRY') return respostaSkuDuplicado(res);
    return erroInterno(res, erro);
  } finally {
    conexao?.release();
  }
};

export const atualizarProduto = async (req, res) => {
  try {
    const produto = await carregarProdutoDoDono(req, res);
    if (!produto) return undefined;

    const { dados, erros } = validarProduto(req.body, { edicao: true });
    if (erros.length) return respostaValidacao(res, erros);
    if (!(await categoriaExiste(dados.categoria_id))) {
      return respostaValidacao(res, [{ campo: 'categoria_id', mensagem: 'Categoria não encontrada' }]);
    }

    await pool.query(
      `UPDATE produtos
          SET sku = ?, nome = ?, descricao = ?, categoria_id = ?, unidade = ?, quantidade_minima = ?,
              preco = ?, fornecedor = ?, localizacao = ?, validade = ?
        WHERE id = ?`,
      [dados.sku, dados.nome, dados.descricao, dados.categoria_id, dados.unidade, dados.quantidade_minima,
        dados.preco, dados.fornecedor, dados.localizacao, dados.validade, produto.id],
    );
    return res.status(200).json(await buscarProdutoPorId(produto.id));
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') return respostaSkuDuplicado(res);
    return erroInterno(res, erro);
  }
};

export const excluirProduto = async (req, res) => {
  try {
    const produto = await carregarProdutoDoDono(req, res);
    if (!produto) return undefined;
    await pool.query('DELETE FROM produtos WHERE id = ?', [produto.id]);
    await removerArquivoImagem(produto.imagem);
    return res.status(204).end();
  } catch (erro) {
    return erroInterno(res, erro);
  }
};
```

Nota: trocar a unidade de um produto existente com quantidade fracionada para `un` é permitido pelo PUT (a regra de inteiros vale para novas quantidades); aceitável e fora do escopo do spec.

- [ ] **Step 4: Registrar rotas em `backend/routes/produtos.js`**

```js
import { Router } from 'express';
import {
  listarProdutos, resumoProdutos, obterProduto, criarProduto, atualizarProduto, excluirProduto,
} from '../controllers/produtos.js';
import { exigirLogin } from '../middlewares/auth.js';

const router = Router();

router.get('/', listarProdutos);
router.get('/resumo', resumoProdutos); // antes de '/:id'
router.get('/:id', obterProduto);
router.post('/', exigirLogin, criarProduto);
router.put('/:id', exigirLogin, atualizarProduto);
router.delete('/:id', exigirLogin, excluirProduto);

export default router;
```

- [ ] **Step 5: Rodar os testes**

Run: `npm test`
Expected: PASS — todos.

- [ ] **Step 6: Commit**

```bash
git add backend/controllers/produtos.js backend/routes/produtos.js backend/tests/produtos-escrita.test.js
git commit -m "feat(api): cadastro, edição e exclusão de produtos com verificação de dono"
```

---

### Task 7: Movimentações com transação

**Files:**
- Create: `backend/controllers/movimentacoes.js`, `backend/tests/movimentacoes.test.js`
- Modify: `backend/routes/produtos.js`, `backend/tests/produtos-escrita.test.js` (tornar estrita a verificação da entrada inicial)

**Interfaces:**
- Consumes: `buscarProdutoPorId` (Task 5), `quantidadeCompativel` (Task 4), `exigirLogin`.
- Produces: `GET /produtos/:id/movimentacoes` → `Array<{ id, produto_id, usuario_id, usuario_nome, tipo, quantidade, observacao, criado_em }>` mais recente primeiro; `POST /produtos/:id/movimentacoes` → 201 com o produto atualizado (mesmo formato de `buscarProdutoPorId`).

- [ ] **Step 1: Escrever o teste que falha — `backend/tests/movimentacoes.test.js`**

```js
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL — 404 em `/produtos/1/movimentacoes`.

- [ ] **Step 3: Implementar `backend/controllers/movimentacoes.js`**

```js
import pool from '../db/mysql.js';
import { lerId, erroInterno } from '../util/http.js';
import { buscarProdutoPorId } from './produtos.js';
import { quantidadeCompativel } from '../validacao/produto.js';

const TIPOS = ['entrada', 'saida'];

export const listarMovimentacoes = async (req, res) => {
  const id = lerId(req.params.id);
  try {
    if (!id || !(await buscarProdutoPorId(id))) {
      return res.status(404).json({ erro: 'Produto não encontrado' });
    }
    const [linhas] = await pool.query(
      `SELECT m.*, u.nome AS usuario_nome
         FROM movimentacoes m
         JOIN usuarios u ON u.id = m.usuario_id
        WHERE m.produto_id = ?
        ORDER BY m.criado_em DESC, m.id DESC`,
      [id],
    );
    return res.status(200).json(linhas);
  } catch (erro) {
    return erroInterno(res, erro);
  }
};

const validarMovimentacao = ({ tipo, quantidade, observacao }) => {
  const detalhes = [];
  if (!TIPOS.includes(tipo)) {
    detalhes.push({ campo: 'tipo', mensagem: 'Tipo deve ser "entrada" ou "saida"' });
  }
  if (!Number.isFinite(quantidade) || quantidade <= 0) {
    detalhes.push({ campo: 'quantidade', mensagem: 'Quantidade deve ser maior que zero' });
  }
  if (observacao && observacao.length > 200) {
    detalhes.push({ campo: 'observacao', mensagem: 'Observação deve ter no máximo 200 caracteres' });
  }
  return detalhes;
};

export const criarMovimentacao = async (req, res) => {
  const id = lerId(req.params.id);
  const tipo = String(req.body?.tipo ?? '');
  const quantidade = Number(req.body?.quantidade);
  const observacao = String(req.body?.observacao ?? '').trim() || null;

  const detalhes = validarMovimentacao({ tipo, quantidade, observacao });
  if (detalhes.length) {
    return res.status(400).json({ erro: 'Verifique os campos destacados', detalhes });
  }
  if (!id) return res.status(404).json({ erro: 'Produto não encontrado' });

  let conexao;
  try {
    conexao = await pool.getConnection();
    await conexao.beginTransaction();

    // FOR UPDATE trava a linha até o commit: duas saídas simultâneas não deixam o saldo negativo
    const [[produto]] = await conexao.query(
      'SELECT quantidade, unidade FROM produtos WHERE id = ? FOR UPDATE',
      [id],
    );
    if (!produto) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Produto não encontrado' });
    }
    if (!quantidadeCompativel(quantidade, produto.unidade)) {
      await conexao.rollback();
      return res.status(400).json({
        erro: 'Verifique os campos destacados',
        detalhes: [{ campo: 'quantidade', mensagem: `Quantidade inválida para a unidade "${produto.unidade}"` }],
      });
    }
    if (tipo === 'saida' && quantidade > produto.quantidade) {
      await conexao.rollback();
      return res.status(409).json({ erro: `Saldo insuficiente (disponível: ${produto.quantidade})` });
    }

    const delta = tipo === 'entrada' ? quantidade : -quantidade;
    await conexao.query(
      'INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, observacao) VALUES (?, ?, ?, ?, ?)',
      [id, req.usuario.id, tipo, quantidade, observacao],
    );
    await conexao.query('UPDATE produtos SET quantidade = quantidade + ? WHERE id = ?', [delta, id]);
    await conexao.commit();

    return res.status(201).json(await buscarProdutoPorId(id));
  } catch (erro) {
    if (conexao) await conexao.rollback();
    return erroInterno(res, erro);
  } finally {
    conexao?.release();
  }
};
```

- [ ] **Step 4: Registrar rotas em `backend/routes/produtos.js`**

Adicionar import e rotas (depois das rotas de `/:id`):
```js
import { listarMovimentacoes, criarMovimentacao } from '../controllers/movimentacoes.js';
// ...
router.get('/:id/movimentacoes', listarMovimentacoes);
router.post('/:id/movimentacoes', exigirLogin, criarMovimentacao);
```

- [ ] **Step 5: Tornar estrito o teste de entrada inicial em `produtos-escrita.test.js`**

Substituir as três últimas linhas do teste `'POST cria com dono do token e entrada inicial ...'` por:
```js
  const historico = await api.get(`/produtos/${r.body.id}/movimentacoes`);
  assert.equal(historico.status, 200);
  assert.equal(historico.body.length, 1);
  assert.equal(historico.body[0].tipo, 'entrada');
  assert.equal(historico.body[0].quantidade, 5);
  assert.equal(historico.body[0].observacao, 'Estoque inicial');
```

- [ ] **Step 6: Rodar os testes**

Run: `npm test`
Expected: PASS — todos.

- [ ] **Step 7: Commit**

```bash
git add backend/controllers/movimentacoes.js backend/routes/produtos.js backend/tests/movimentacoes.test.js backend/tests/produtos-escrita.test.js
git commit -m "feat(api): movimentações de entrada e saída com transação"
```

---

### Task 8: Upload de imagem do produto

**Files:**
- Create: `backend/middlewares/upload.js`, `backend/uploads/.gitkeep`, `backend/tests/imagem.test.js`
- Modify: `backend/controllers/produtos.js` (implementar `removerArquivoImagem`, adicionar `enviarImagem`), `backend/routes/produtos.js`, `backend/app.js` (servir `/uploads`)

**Interfaces:**
- Consumes: `carregarProdutoDoDono`, `buscarProdutoPorId` (Task 6/5).
- Produces:
  - `middlewares/upload.js` → `export const UPLOADS_DIR` (caminho absoluto), `export const uploadImagem` (`multer(...).single('imagem')`).
  - `POST /produtos/:id/imagem` → 200 com produto atualizado; `produto.imagem` é o nome do arquivo; URL pública = `${API_URL}/uploads/${produto.imagem}`.

- [ ] **Step 1: Escrever o teste que falha — `backend/tests/imagem.test.js`**

```js
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL — `Cannot find module '../middlewares/upload.js'`.

- [ ] **Step 3: Implementar `backend/middlewares/upload.js` e criar `backend/uploads/.gitkeep`**

```js
import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

export const UPLOADS_DIR = fileURLToPath(new URL('../uploads', import.meta.url));
mkdirSync(UPLOADS_DIR, { recursive: true });

const EXTENSOES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const armazenamento = multer.diskStorage({
  destination: UPLOADS_DIR,
  // nome aleatório: nunca usamos o nome enviado pelo usuário
  filename: (req, arquivo, cb) => cb(null, `${randomUUID()}${EXTENSOES[arquivo.mimetype]}`),
});

export const uploadImagem = multer({
  storage: armazenamento,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, arquivo, cb) => {
    if (EXTENSOES[arquivo.mimetype]) return cb(null, true);
    const erro = new Error('Formato inválido. Envie JPG, PNG ou WEBP.');
    erro.status = 400;
    return cb(erro);
  },
}).single('imagem');
```

Criar `backend/uploads/.gitkeep` vazio.

- [ ] **Step 4: Atualizar `backend/controllers/produtos.js`**

Adicionar imports no topo:
```js
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { UPLOADS_DIR } from '../middlewares/upload.js';
```

Substituir a função no-op `removerArquivoImagem` por:
```js
export const removerArquivoImagem = async (nome) => {
  if (!nome) return;
  try {
    await unlink(path.join(UPLOADS_DIR, path.basename(nome)));
  } catch (erro) {
    if (erro.code !== 'ENOENT') console.error('Não foi possível remover a imagem:', erro.message);
  }
};
```

Adicionar ao final:
```js
export const enviarImagem = async (req, res) => {
  try {
    const produto = await carregarProdutoDoDono(req, res);
    if (!produto) {
      await removerArquivoImagem(req.file?.filename); // descarta upload de quem não pode
      return undefined;
    }
    if (!req.file) {
      return res.status(400).json({ erro: 'Selecione uma imagem para enviar' });
    }
    await pool.query('UPDATE produtos SET imagem = ? WHERE id = ?', [req.file.filename, produto.id]);
    await removerArquivoImagem(produto.imagem);
    return res.status(200).json(await buscarProdutoPorId(produto.id));
  } catch (erro) {
    await removerArquivoImagem(req.file?.filename);
    return erroInterno(res, erro);
  }
};
```

- [ ] **Step 5: Registrar rota e servir arquivos**

Em `backend/routes/produtos.js`:
```js
import { uploadImagem } from '../middlewares/upload.js';
// adicionar enviarImagem ao import de controllers/produtos.js
router.post('/:id/imagem', exigirLogin, uploadImagem, enviarImagem);
```

Em `backend/app.js`, depois do `express.json`:
```js
import { UPLOADS_DIR } from './middlewares/upload.js';
// ...
app.use('/uploads', express.static(UPLOADS_DIR));
```

- [ ] **Step 6: Rodar os testes**

Run: `npm test`
Expected: PASS — todos os arquivos (categorias, auth, validacao, leitura, escrita, movimentacoes, imagem).

- [ ] **Step 7: Commit**

```bash
git status --short   # uploads/ só deve mostrar .gitkeep
git add backend/middlewares/upload.js backend/uploads/.gitkeep backend/controllers/produtos.js backend/routes/produtos.js backend/app.js backend/tests/imagem.test.js
git commit -m "feat(api): upload de imagem do produto com multer"
```

---

### Task 9: Frontend — layout, resumo e listagem

**Files:**
- Create: `frontend/index.html`, `frontend/css/style.css`, `frontend/img/logo.svg`, `frontend/img/sem-imagem.svg`, `frontend/js/config.js`, `frontend/js/sessao.js`, `frontend/js/api.js`, `frontend/js/ui.js`, `frontend/js/main.js`

**Interfaces:**
- Consumes: API das Tasks 2–8.
- Produces (usados nas Tasks 10–12):
  - `config.js`: `API_URL`.
  - `sessao.js`: `lerSessao()`, `salvarSessao({ token, usuario })`, `limparSessao()`, `obterToken()`, `usuarioAtual()`.
  - `api.js`: `class ErroApi extends Error { status, detalhes }`, `requisicao(caminho, { metodo, corpo, protegida })`, `urlImagem(nome)`.
  - `ui.js`: `el` (mapa de elementos), `escapar(texto)`, `formatarMoeda(n)`, `formatarQuantidade(n, unidade)`, `mostrarToast(mensagem, tipo)`, `renderResumo(resumo)`, `renderCarregando()`, `renderLista(produtos, usuario)`, `preencherCategorias(categorias)`, `atualizarInterfaceSessao(usuario)`.
  - `main.js`: `estado`, `carregarLista()`, `carregarResumo()`, `recarregar()`, `tratarErro(erro, formulario?)`.
  - Cards têm `data-id` e botões com `data-acao` ∈ `historico | movimentar | editar | excluir`.

- [ ] **Step 1: Criar `frontend/js/config.js`, `frontend/js/sessao.js` e `frontend/js/api.js`**

```js
// config.js
export const API_URL = 'http://localhost:3000';
```

```js
// sessao.js — só armazenamento; chamadas de login ficam em main.js
const CHAVE = 'estoque.sessao';

export const lerSessao = () => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE));
  } catch {
    return null;
  }
};
export const salvarSessao = (sessao) => localStorage.setItem(CHAVE, JSON.stringify(sessao));
export const limparSessao = () => localStorage.removeItem(CHAVE);
export const obterToken = () => lerSessao()?.token ?? null;
export const usuarioAtual = () => lerSessao()?.usuario ?? null;
```

```js
// api.js
import { API_URL } from './config.js';
import { obterToken } from './sessao.js';

export class ErroApi extends Error {
  constructor(status, mensagem, detalhes = []) {
    super(mensagem);
    this.status = status;
    this.detalhes = detalhes;
  }
}

export const urlImagem = (nome) => (nome ? `${API_URL}/uploads/${encodeURIComponent(nome)}` : 'img/sem-imagem.svg');

export const requisicao = async (caminho, { metodo = 'GET', corpo, protegida = false } = {}) => {
  const headers = {};
  if (protegida) {
    const token = obterToken();
    if (!token) throw new ErroApi(401, 'Faça login para continuar.');
    headers.Authorization = `Bearer ${token}`;
  }

  let body;
  if (corpo instanceof FormData) {
    body = corpo; // o navegador define o Content-Type multipart
  } else if (corpo !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(corpo);
  }

  let resposta;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, { method: metodo, headers, body });
  } catch {
    throw new ErroApi(0, 'Servidor indisponível. Verifique se a API está rodando.');
  }

  if (resposta.status === 204) return null;
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    throw new ErroApi(resposta.status, dados.erro ?? `Erro ${resposta.status}`, dados.detalhes ?? []);
  }
  return dados;
};
```

- [ ] **Step 2: Criar `frontend/img/logo.svg` e `frontend/img/sem-imagem.svg`**

```svg
<!-- logo.svg -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="Estoque">
  <rect width="32" height="32" rx="7" fill="#0f5c6e"/>
  <path d="M16 6 6 11v10l10 5 10-5V11L16 6Zm0 2.2 7.4 3.7L16 15.6 8.6 11.9 16 8.2ZM8 13.5l7 3.5v7.3l-7-3.5v-7.3Zm16 0v7.3l-7 3.5V17l7-3.5Z" fill="#f2b134"/>
</svg>
```

```svg
<!-- sem-imagem.svg -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" role="img" aria-label="Produto sem imagem">
  <rect width="400" height="260" fill="#e7eef0"/>
  <path d="M200 70 140 100v60l60 30 60-30v-60l-60-30Zm0 13 44 22-44 22-44-22 44-22Zm-48 33 42 21v44l-42-21v-44Zm96 0v44l-42 21v-44l42-21Z" fill="#9db4ba"/>
</svg>
```

- [ ] **Step 3: Criar `frontend/index.html` (layout, sem modais ainda)**

```html
<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Estoque — Controle de Estoque</title>
  <meta name="description" content="Controle de estoque compartilhado: produtos, alertas e movimentações.">
  <link rel="icon" href="img/logo.svg" type="image/svg+xml">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <a class="visually-hidden-focusable pular" href="#conteudo">Pular para o conteúdo</a>

  <header>
    <nav class="navbar navbar-dark barra-topo" aria-label="Principal">
      <div class="container">
        <a class="navbar-brand d-flex align-items-center gap-2" href="#">
          <img src="img/logo.svg" alt="" width="32" height="32">
          <span>Estoque</span>
        </a>
        <div class="d-flex align-items-center gap-2">
          <div id="usuario-info" class="d-none align-items-center gap-2 text-white">
            <span id="usuario-avatar" class="avatar" aria-hidden="true"></span>
            <span class="d-none d-sm-flex flex-column lh-sm">
              <strong id="usuario-nome"></strong>
              <small id="usuario-email" class="texto-claro"></small>
            </span>
          </div>
          <button id="btn-entrar" type="button" class="btn btn-warning btn-sm">
            <i class="bi bi-box-arrow-in-right" aria-hidden="true"></i> Entrar
          </button>
          <button id="btn-sair" type="button" class="btn btn-outline-light btn-sm d-none">
            <i class="bi bi-box-arrow-right" aria-hidden="true"></i> Sair
          </button>
        </div>
      </div>
    </nav>
  </header>

  <main id="conteudo" class="container py-4">
    <section id="resumo" aria-labelledby="titulo-resumo" class="mb-4">
      <h1 id="titulo-resumo" class="h4 mb-3">Visão geral do estoque</h1>
      <div class="row g-3">
        <div class="col-6 col-lg-3">
          <div class="card card-resumo h-100"><div class="card-body">
            <p class="rotulo"><i class="bi bi-box-seam" aria-hidden="true"></i> Produtos</p>
            <p class="valor" id="resumo-total">—</p>
          </div></div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="card card-resumo h-100"><div class="card-body">
            <p class="rotulo"><i class="bi bi-cash-stack" aria-hidden="true"></i> Valor em estoque</p>
            <p class="valor" id="resumo-valor">—</p>
          </div></div>
        </div>
        <div class="col-6 col-lg-3">
          <button type="button" class="card card-resumo card-alerta h-100 w-100 text-start" data-status="baixo"
                  aria-label="Filtrar produtos com estoque baixo">
            <span class="card-body d-block">
              <span class="rotulo d-block"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> Estoque baixo</span>
              <span class="valor d-block" id="resumo-baixo">—</span>
            </span>
          </button>
        </div>
        <div class="col-6 col-lg-3">
          <button type="button" class="card card-resumo card-alerta h-100 w-100 text-start" data-status="vencendo"
                  aria-label="Filtrar produtos vencendo em até 30 dias">
            <span class="card-body d-block">
              <span class="rotulo d-block"><i class="bi bi-calendar-x" aria-hidden="true"></i> Vencendo / vencidos</span>
              <span class="valor d-block" id="resumo-validade">—</span>
            </span>
          </button>
        </div>
      </div>
    </section>

    <section id="filtros" aria-labelledby="titulo-filtros" class="mb-3">
      <h2 id="titulo-filtros" class="visually-hidden">Busca e filtros</h2>
      <form id="form-filtros" class="row g-2 align-items-end" role="search">
        <div class="col-12 col-md-4">
          <label for="filtro-busca" class="form-label">Buscar</label>
          <div class="input-group">
            <span class="input-group-text"><i class="bi bi-search" aria-hidden="true"></i></span>
            <input id="filtro-busca" type="search" class="form-control" placeholder="Nome, SKU ou fornecedor">
          </div>
        </div>
        <div class="col-6 col-md-2">
          <label for="filtro-categoria" class="form-label">Categoria</label>
          <select id="filtro-categoria" class="form-select"><option value="">Todas</option></select>
        </div>
        <div class="col-6 col-md-2">
          <label for="filtro-status" class="form-label">Situação</label>
          <select id="filtro-status" class="form-select">
            <option value="">Todas</option>
            <option value="baixo">Estoque baixo</option>
            <option value="vencendo">Vencendo (30 dias)</option>
            <option value="vencido">Vencidos</option>
          </select>
        </div>
        <div class="col-8 col-md-2">
          <label for="filtro-ordenar" class="form-label">Ordenar por</label>
          <select id="filtro-ordenar" class="form-select">
            <option value="nome">Nome</option>
            <option value="quantidade">Quantidade</option>
            <option value="preco">Preço</option>
            <option value="validade">Validade</option>
            <option value="criado_em">Data de cadastro</option>
          </select>
        </div>
        <div class="col-4 col-md-auto">
          <button id="btn-ordem" type="button" class="btn btn-outline-secondary w-100"
                  aria-label="Ordem crescente. Clique para inverter" data-ordem="asc">
            <i class="bi bi-sort-down-alt" aria-hidden="true"></i>
          </button>
        </div>
        <div class="col-12 col-md text-md-end">
          <button id="btn-novo" type="button" class="btn btn-primary w-100 w-md-auto requer-login d-none">
            <i class="bi bi-plus-lg" aria-hidden="true"></i> Novo produto
          </button>
        </div>
      </form>
    </section>

    <section aria-labelledby="titulo-lista">
      <h2 id="titulo-lista" class="visually-hidden">Produtos</h2>
      <p id="contagem" class="text-body-secondary small mb-2" aria-live="polite"></p>
      <div id="lista" class="row g-3" aria-busy="false"></div>
    </section>
  </main>

  <footer class="rodape py-3 mt-4">
    <div class="container small d-flex flex-column flex-sm-row justify-content-between gap-1">
      <span>Rodrigo Neves Rombaldi — Desenvolvimento Web (FACET-SNP-307)</span>
      <span>UNEMAT Sinop · 2026</span>
    </div>
  </footer>

  <div class="toast-container position-fixed bottom-0 end-0 p-3" id="toasts" aria-live="polite" aria-atomic="true"></div>

  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
  <script type="module" src="js/main.js"></script>
</body>
</html>
```

- [ ] **Step 4: Criar `frontend/css/style.css`**

```css
:root {
  --cor-primaria: #0f5c6e;
  --cor-primaria-escura: #0a4250;
  --cor-alerta: #f2b134;
  --cor-fundo: #f4f7f8;
  --bs-primary: #0f5c6e;
  --bs-primary-rgb: 15, 92, 110;
}

body { background: var(--cor-fundo); min-height: 100vh; display: flex; flex-direction: column; }
main { flex: 1; }

.btn-primary { --bs-btn-bg: var(--cor-primaria); --bs-btn-border-color: var(--cor-primaria);
  --bs-btn-hover-bg: var(--cor-primaria-escura); --bs-btn-hover-border-color: var(--cor-primaria-escura);
  --bs-btn-active-bg: var(--cor-primaria-escura); }

.barra-topo { background: var(--cor-primaria); }
.texto-claro { color: #d6e6ea; }
.avatar { width: 36px; height: 36px; border-radius: 50%; background: var(--cor-alerta); color: #1d1d1d;
  display: inline-flex; align-items: center; justify-content: center; font-weight: 700; }

.pular { position: absolute; top: .5rem; left: .5rem; z-index: 2000; background: #fff; padding: .5rem 1rem; }

/* Foco sempre visível (acessibilidade) */
:focus-visible { outline: 3px solid var(--cor-alerta) !important; outline-offset: 2px; box-shadow: none !important; }

.card-resumo { border: 0; border-left: 5px solid var(--cor-primaria); }
.card-resumo .rotulo { margin: 0; color: #4a5a5e; font-size: .9rem; }
.card-resumo .valor { margin: 0; font-size: 1.6rem; font-weight: 700; color: #16262a; }
.card-alerta { border-left-color: var(--cor-alerta); cursor: pointer; }
.card-alerta:hover { background: #fff8e6; }
.card-alerta[aria-pressed="true"] { background: #fff1c9; }

.card-produto { border: 0; box-shadow: 0 1px 3px rgb(0 0 0 / .08); }
.card-produto .capa { aspect-ratio: 400 / 260; object-fit: cover; background: #e7eef0; }
.card-produto.alerta-baixo { box-shadow: 0 0 0 2px var(--cor-alerta); }
.card-produto .sku { font-family: ui-monospace, monospace; font-size: .8rem; color: #4a5a5e; }

/* Selos com contraste AA */
.selo-baixo { background: #fbe3a6; color: #5c3d00; }
.selo-vencendo { background: #ffd9b3; color: #6b2e00; }
.selo-vencido { background: #b42318; color: #fff; }

.rodape { background: #e1e9eb; color: #33454a; }

@media (min-width: 768px) { .w-md-auto { width: auto !important; } }
```

- [ ] **Step 5: Criar `frontend/js/ui.js`**

```js
import { urlImagem } from './api.js';

const $ = (id) => document.getElementById(id);

export const el = {
  lista: $('lista'),
  contagem: $('contagem'),
  toasts: $('toasts'),
  filtroBusca: $('filtro-busca'),
  filtroCategoria: $('filtro-categoria'),
  filtroStatus: $('filtro-status'),
  filtroOrdenar: $('filtro-ordenar'),
  btnOrdem: $('btn-ordem'),
  btnNovo: $('btn-novo'),
  btnEntrar: $('btn-entrar'),
  btnSair: $('btn-sair'),
  usuarioInfo: $('usuario-info'),
  usuarioAvatar: $('usuario-avatar'),
  usuarioNome: $('usuario-nome'),
  usuarioEmail: $('usuario-email'),
  resumoTotal: $('resumo-total'),
  resumoValor: $('resumo-valor'),
  resumoBaixo: $('resumo-baixo'),
  resumoValidade: $('resumo-validade'),
};

const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapar = (texto) => String(texto ?? '').replace(/[&<>"']/g, (c) => ENTIDADES[c]);

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatarMoeda = (valor) => moeda.format(valor ?? 0);

export const formatarQuantidade = (valor, unidade) =>
  `${Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${unidade}`;

export const formatarData = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');

const diasAte = (iso) => {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${iso}T00:00:00`) - hoje) / 86_400_000);
};

export const mostrarToast = (mensagem, tipo = 'success') => {
  const icones = { success: 'check-circle', danger: 'x-octagon', warning: 'exclamation-triangle', info: 'info-circle' };
  const toast = document.createElement('div');
  toast.className = `toast align-items-center text-bg-${tipo} border-0`;
  toast.setAttribute('role', tipo === 'danger' ? 'alert' : 'status');
  toast.innerHTML = `
    <div class="d-flex">
      <div class="toast-body"><i class="bi bi-${icones[tipo]} me-1" aria-hidden="true"></i>${escapar(mensagem)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Fechar"></button>
    </div>`;
  el.toasts.append(toast);
  toast.addEventListener('hidden.bs.toast', () => toast.remove());
  new bootstrap.Toast(toast, { delay: 5000 }).show();
};

export const renderResumo = (resumo) => {
  el.resumoTotal.textContent = resumo.total_produtos;
  el.resumoValor.textContent = formatarMoeda(resumo.valor_total);
  el.resumoBaixo.textContent = resumo.estoque_baixo;
  el.resumoValidade.textContent = `${resumo.vencendo} / ${resumo.vencidos}`;
};

export const renderCarregando = () => {
  el.lista.setAttribute('aria-busy', 'true');
  el.contagem.textContent = 'Carregando produtos…';
  el.lista.innerHTML = Array.from({ length: 6 }, () => `
    <div class="col-12 col-sm-6 col-lg-4 col-xl-3" aria-hidden="true">
      <div class="card card-produto h-100 placeholder-glow">
        <div class="capa placeholder w-100"></div>
        <div class="card-body">
          <p class="placeholder col-8"></p><p class="placeholder col-5"></p><p class="placeholder col-6"></p>
        </div>
      </div>
    </div>`).join('');
};

const selos = (p) => {
  const lista = [];
  if (p.estoque_baixo) lista.push('<span class="badge selo-baixo">Estoque baixo</span>');
  if (p.vencimento === 'vencido') lista.push('<span class="badge selo-vencido">Vencido</span>');
  if (p.vencimento === 'vencendo') {
    const dias = diasAte(p.validade);
    const texto = dias === 0 ? 'Vence hoje' : `Vence em ${dias} dia${dias === 1 ? '' : 's'}`;
    lista.push(`<span class="badge selo-vencendo">${texto}</span>`);
  }
  return lista.join(' ');
};

const botoesAcao = (p, usuario) => {
  const botoes = [`<button type="button" class="btn btn-sm btn-outline-secondary" data-acao="historico"
      aria-label="Histórico de ${escapar(p.nome)}"><i class="bi bi-clock-history" aria-hidden="true"></i></button>`];
  if (usuario) {
    botoes.push(`<button type="button" class="btn btn-sm btn-outline-primary" data-acao="movimentar"
      aria-label="Entrada ou saída de ${escapar(p.nome)}"><i class="bi bi-arrow-left-right" aria-hidden="true"></i></button>`);
  }
  if (usuario?.id === p.usuario_id) {
    botoes.push(`<button type="button" class="btn btn-sm btn-outline-primary" data-acao="editar"
      aria-label="Editar ${escapar(p.nome)}"><i class="bi bi-pencil" aria-hidden="true"></i></button>`);
    botoes.push(`<button type="button" class="btn btn-sm btn-outline-danger" data-acao="excluir"
      aria-label="Excluir ${escapar(p.nome)}"><i class="bi bi-trash" aria-hidden="true"></i></button>`);
  }
  return botoes.join('');
};

const cardProduto = (p, usuario) => `
  <div class="col-12 col-sm-6 col-lg-4 col-xl-3">
    <article class="card card-produto h-100 ${p.estoque_baixo ? 'alerta-baixo' : ''}" data-id="${p.id}">
      <img src="${urlImagem(p.imagem)}" class="card-img-top capa" alt="${p.imagem ? `Foto de ${escapar(p.nome)}` : ''}"
           loading="lazy">
      <div class="card-body d-flex flex-column gap-1">
        <div class="d-flex justify-content-between gap-2">
          <span class="sku">${escapar(p.sku)}</span>
          <span class="badge text-bg-light">${escapar(p.categoria_nome)}</span>
        </div>
        <h3 class="h6 mb-0">${escapar(p.nome)}</h3>
        <p class="mb-0"><strong>${formatarQuantidade(p.quantidade, p.unidade)}</strong>
          <span class="text-body-secondary small">(mín. ${formatarQuantidade(p.quantidade_minima, p.unidade)})</span></p>
        <p class="mb-0">${formatarMoeda(p.preco)} <span class="text-body-secondary small">· total ${formatarMoeda(p.valor_total)}</span></p>
        ${p.localizacao ? `<p class="mb-0 small"><i class="bi bi-geo-alt" aria-hidden="true"></i> ${escapar(p.localizacao)}</p>` : ''}
        <div class="d-flex flex-wrap gap-1">${selos(p)}</div>
        <p class="mt-auto mb-0 small text-body-secondary">por ${escapar(p.dono_nome)}</p>
      </div>
      <div class="card-footer bg-transparent d-flex gap-1 justify-content-end">${botoesAcao(p, usuario)}</div>
    </article>
  </div>`;

export const renderLista = (produtos, usuario) => {
  el.lista.setAttribute('aria-busy', 'false');
  if (!produtos.length) {
    el.contagem.textContent = 'Nenhum produto encontrado.';
    el.lista.innerHTML = `
      <div class="col-12">
        <div class="text-center bg-white rounded p-5">
          <i class="bi bi-inbox fs-1 text-body-secondary" aria-hidden="true"></i>
          <p class="mt-2 mb-3">Nenhum produto encontrado com esses filtros.</p>
          <button type="button" class="btn btn-outline-primary" data-acao="limpar-filtros">Limpar filtros</button>
        </div>
      </div>`;
    return;
  }
  el.contagem.textContent = `${produtos.length} produto${produtos.length === 1 ? '' : 's'}`;
  el.lista.innerHTML = produtos.map((p) => cardProduto(p, usuario)).join('');
};

// Imagem que falhou ao carregar (arquivo apagado, API fora) vira placeholder — sem onerror inline
el.lista.addEventListener('error', (e) => {
  const imagem = e.target;
  if (imagem.tagName !== 'IMG' || imagem.dataset.falhou) return;
  imagem.dataset.falhou = '1';
  imagem.src = 'img/sem-imagem.svg';
  imagem.alt = '';
}, true); // evento 'error' não borbulha: escuta na fase de captura

export const preencherCategorias = (categorias) => {
  const opcoes = categorias.map((c) => `<option value="${c.id}">${escapar(c.nome)}</option>`).join('');
  el.filtroCategoria.innerHTML = `<option value="">Todas</option>${opcoes}`;
};

const iniciais = (nome) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

export const atualizarInterfaceSessao = (usuario) => {
  const logado = Boolean(usuario);
  document.querySelectorAll('.requer-login').forEach((elemento) => elemento.classList.toggle('d-none', !logado));
  el.btnEntrar.classList.toggle('d-none', logado);
  el.btnSair.classList.toggle('d-none', !logado);
  el.usuarioInfo.classList.toggle('d-none', !logado);
  el.usuarioInfo.classList.toggle('d-flex', logado);
  el.usuarioNome.textContent = usuario?.nome ?? '';
  el.usuarioEmail.textContent = usuario?.email ?? '';
  el.usuarioAvatar.textContent = usuario ? iniciais(usuario.nome) : '';
};
```

- [ ] **Step 6: Criar `frontend/js/main.js` (listagem, filtros, resumo)**

```js
import { requisicao } from './api.js';
import { usuarioAtual, limparSessao } from './sessao.js';
import {
  el, mostrarToast, renderResumo, renderCarregando, renderLista, preencherCategorias, atualizarInterfaceSessao,
} from './ui.js';

export const estado = {
  filtros: { busca: '', categoria: '', status: '', ordenar: 'nome', ordem: 'asc' },
  produtos: [],
  categorias: [],
};

const montarQuery = () => {
  const parametros = new URLSearchParams(
    Object.entries(estado.filtros).filter(([, valor]) => valor !== ''),
  );
  return parametros.toString() ? `?${parametros}` : '';
};

export const tratarErro = (erro) => {
  if (erro.status === 401) {
    limparSessao();
    atualizarInterfaceSessao(null);
    renderLista(estado.produtos, null);
  }
  mostrarToast(erro.message, erro.status === 0 || erro.status >= 500 ? 'danger' : 'warning');
};

export const carregarLista = async () => {
  renderCarregando();
  try {
    estado.produtos = await requisicao(`/produtos${montarQuery()}`);
    renderLista(estado.produtos, usuarioAtual());
  } catch (erro) {
    estado.produtos = [];
    renderLista([], usuarioAtual());
    tratarErro(erro);
  }
};

export const carregarResumo = async () => {
  try {
    renderResumo(await requisicao('/produtos/resumo'));
  } catch (erro) {
    tratarErro(erro);
  }
};

export const recarregar = () => Promise.all([carregarLista(), carregarResumo()]);

const debounce = (funcao, espera = 300) => {
  let temporizador;
  return (...args) => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => funcao(...args), espera);
  };
};

const atualizarFiltro = (campo, valor) => {
  estado.filtros[campo] = valor;
  carregarLista();
};

const sincronizarBotaoOrdem = () => {
  const crescente = estado.filtros.ordem === 'asc';
  el.btnOrdem.dataset.ordem = estado.filtros.ordem;
  el.btnOrdem.innerHTML = `<i class="bi bi-sort-${crescente ? 'down-alt' : 'up'}" aria-hidden="true"></i>`;
  el.btnOrdem.setAttribute('aria-label', `Ordem ${crescente ? 'crescente' : 'decrescente'}. Clique para inverter`);
};

const sincronizarCardsAlerta = () => {
  document.querySelectorAll('.card-alerta').forEach((card) => {
    card.setAttribute('aria-pressed', String(card.dataset.status === estado.filtros.status));
  });
};

const limparFiltros = () => {
  estado.filtros = { busca: '', categoria: '', status: '', ordenar: 'nome', ordem: 'asc' };
  el.filtroBusca.value = '';
  el.filtroCategoria.value = '';
  el.filtroStatus.value = '';
  el.filtroOrdenar.value = 'nome';
  sincronizarBotaoOrdem();
  sincronizarCardsAlerta();
  carregarLista();
};

const ligarFiltros = () => {
  document.getElementById('form-filtros').addEventListener('submit', (e) => e.preventDefault());
  el.filtroBusca.addEventListener('input', debounce((e) => atualizarFiltro('busca', e.target.value.trim())));
  el.filtroCategoria.addEventListener('change', (e) => atualizarFiltro('categoria', e.target.value));
  el.filtroStatus.addEventListener('change', (e) => {
    sincronizarCardsAlerta();
    atualizarFiltro('status', e.target.value);
  });
  el.filtroOrdenar.addEventListener('change', (e) => atualizarFiltro('ordenar', e.target.value));
  el.btnOrdem.addEventListener('click', () => {
    estado.filtros.ordem = estado.filtros.ordem === 'asc' ? 'desc' : 'asc';
    sincronizarBotaoOrdem();
    carregarLista();
  });
  document.querySelectorAll('.card-alerta').forEach((card) => {
    card.addEventListener('click', () => {
      const status = estado.filtros.status === card.dataset.status ? '' : card.dataset.status;
      el.filtroStatus.value = status;
      estado.filtros.status = status;
      sincronizarCardsAlerta();
      carregarLista();
    });
  });
  el.lista.addEventListener('click', (e) => {
    if (e.target.closest('[data-acao="limpar-filtros"]')) limparFiltros();
  });
};

const carregarCategorias = async () => {
  try {
    estado.categorias = await requisicao('/categorias');
    preencherCategorias(estado.categorias);
  } catch (erro) {
    tratarErro(erro);
  }
};

const iniciar = async () => {
  atualizarInterfaceSessao(usuarioAtual());
  ligarFiltros();
  sincronizarBotaoOrdem();
  await carregarCategorias();
  await recarregar();
};

iniciar();
```

- [ ] **Step 7: Verificar no navegador**

1. Em `backend/`: `npm run dev` (segundo plano).
2. Na raiz: `npx --yes serve@14 frontend -l 5500` (segundo plano).
3. Com Playwright: abrir `http://localhost:5500`, tirar screenshot em 1280×800 e em 390×844.

Expected:
- Resumo mostra `12`, `R$ 5.700,11`, `4`, `2 / 1`.
- 12 cards; Feijão e Café com selo "Vence em N dias"; Leite com "Vencido".
- Digitar "cafe" na busca mostra só o Café (sem recarregar a página).
- Clicar no card "Estoque baixo" filtra 4 produtos; clicar de novo limpa.
- Ordenar por Preço + inverter ordem coloca o Papel A4 primeiro.
- Busca "zzz" mostra a mensagem de lista vazia + botão "Limpar filtros" funcionando.
- Parar a API e recarregar: toast "Servidor indisponível…".
- Nenhum erro no console (exceto o fetch recusado no teste acima).
- No celular, 1 coluna, sem rolagem horizontal.

- [ ] **Step 8: Commit**

```bash
git add frontend
git commit -m "feat(front): layout, resumo e listagem com busca, filtros e ordenação"
```

---

### Task 10: Frontend — login, cadastro e sessão

**Files:**
- Modify: `frontend/index.html` (modal de login), `frontend/js/main.js`

**Interfaces:**
- Consumes: `requisicao`, `salvarSessao`, `limparSessao`, `usuarioAtual`, `obterToken`, `atualizarInterfaceSessao`, `mostrarToast`.
- Produces (em `main.js`): `abrirLogin(aviso?: string)`, `marcarErrosCampos(form, detalhes)`, `limparErrosCampos(form)`; `tratarErro(erro, formulario?)` passa a abrir o login em 401 e a marcar campos em 400.

- [ ] **Step 1: Adicionar o modal de login em `frontend/index.html`** (antes do `toast-container`)

```html
  <div class="modal fade" id="modal-login" tabindex="-1" aria-labelledby="titulo-login" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h2 class="modal-title h5" id="titulo-login">Acesse sua conta</h2>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
        </div>
        <div class="modal-body">
          <div id="login-aviso" class="alert alert-warning d-none" role="alert"></div>
          <ul class="nav nav-tabs mb-3" role="tablist">
            <li class="nav-item" role="presentation">
              <button class="nav-link active" id="aba-entrar" data-bs-toggle="tab" data-bs-target="#painel-entrar"
                      type="button" role="tab" aria-controls="painel-entrar" aria-selected="true">Entrar</button>
            </li>
            <li class="nav-item" role="presentation">
              <button class="nav-link" id="aba-cadastrar" data-bs-toggle="tab" data-bs-target="#painel-cadastrar"
                      type="button" role="tab" aria-controls="painel-cadastrar" aria-selected="false">Criar conta</button>
            </li>
          </ul>
          <div class="tab-content">
            <div class="tab-pane fade show active" id="painel-entrar" role="tabpanel" aria-labelledby="aba-entrar">
              <form id="form-login" novalidate>
                <div class="mb-3">
                  <label for="login-email" class="form-label">E-mail</label>
                  <input id="login-email" name="email" type="email" class="form-control" autocomplete="email" required>
                  <div class="invalid-feedback"></div>
                </div>
                <div class="mb-3">
                  <label for="login-senha" class="form-label">Senha</label>
                  <input id="login-senha" name="senha" type="password" class="form-control" autocomplete="current-password" required>
                  <div class="invalid-feedback"></div>
                </div>
                <button type="submit" class="btn btn-primary w-100">Entrar</button>
                <p class="small text-body-secondary mt-2 mb-0">Teste: ana@estoque.com / senha123</p>
              </form>
            </div>
            <div class="tab-pane fade" id="painel-cadastrar" role="tabpanel" aria-labelledby="aba-cadastrar">
              <form id="form-cadastro" novalidate>
                <div class="mb-3">
                  <label for="cadastro-nome" class="form-label">Nome completo</label>
                  <input id="cadastro-nome" name="nome" type="text" class="form-control" autocomplete="name" required minlength="2" maxlength="100">
                  <div class="invalid-feedback"></div>
                </div>
                <div class="mb-3">
                  <label for="cadastro-email" class="form-label">E-mail</label>
                  <input id="cadastro-email" name="email" type="email" class="form-control" autocomplete="email" required>
                  <div class="invalid-feedback"></div>
                </div>
                <div class="mb-3">
                  <label for="cadastro-senha" class="form-label">Senha (mínimo 6 caracteres)</label>
                  <input id="cadastro-senha" name="senha" type="password" class="form-control" autocomplete="new-password" required minlength="6">
                  <div class="invalid-feedback"></div>
                </div>
                <button type="submit" class="btn btn-primary w-100">Criar conta</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
```

- [ ] **Step 2: Atualizar `frontend/js/main.js`**

Trocar o import de sessão por:
```js
import { usuarioAtual, limparSessao, salvarSessao, obterToken } from './sessao.js';
```

Adicionar, logo após o objeto `estado`:
```js
const modalLogin = new bootstrap.Modal(document.getElementById('modal-login'));
const formLogin = document.getElementById('form-login');
const formCadastro = document.getElementById('form-cadastro');
const avisoLogin = document.getElementById('login-aviso');

export const limparErrosCampos = (form) => {
  form.querySelectorAll('.is-invalid').forEach((campo) => campo.classList.remove('is-invalid'));
};

export const marcarErrosCampos = (form, detalhes) => {
  limparErrosCampos(form);
  detalhes.forEach(({ campo, mensagem }) => {
    const entrada = form.elements[campo];
    if (!entrada?.classList) return; // ignora grupos de rádio (RadioNodeList)
    entrada.classList.add('is-invalid');
    const feedback = entrada.closest('.mb-3, [class*="col"]')?.querySelector('.invalid-feedback');
    if (feedback) feedback.textContent = mensagem;
  });
  form.querySelector('.is-invalid')?.focus();
};

export const abrirLogin = (aviso = '') => {
  avisoLogin.textContent = aviso;
  avisoLogin.classList.toggle('d-none', !aviso);
  limparErrosCampos(formLogin);
  limparErrosCampos(formCadastro);
  modalLogin.show();
};
```

Substituir `tratarErro` por:
```js
export const tratarErro = (erro, formulario) => {
  if (erro.status === 400 && formulario && erro.detalhes.length) {
    marcarErrosCampos(formulario, erro.detalhes);
    mostrarToast(erro.message, 'warning');
    return;
  }
  if (erro.status === 401) {
    const estavaLogado = Boolean(obterToken());
    limparSessao();
    atualizarInterfaceSessao(null);
    renderLista(estado.produtos, null);
    document.querySelectorAll('.modal.show').forEach((m) => bootstrap.Modal.getInstance(m)?.hide());
    abrirLogin(estavaLogado ? 'Sua sessão expirou. Entre novamente.' : erro.message);
    return;
  }
  mostrarToast(erro.message, erro.status === 0 || erro.status >= 500 ? 'danger' : 'warning');
};
```

(Atenção: se o 401 vier do próprio `/auth/login`, `tratarErro` não é usado — o login trata seu 401 localmente; veja abaixo.)

Adicionar funções de sessão antes de `iniciar`:
```js
const iniciarSessao = (sessao, mensagem) => {
  salvarSessao(sessao);
  atualizarInterfaceSessao(sessao.usuario);
  modalLogin.hide();
  formLogin.reset();
  formCadastro.reset();
  mostrarToast(mensagem);
  renderLista(estado.produtos, sessao.usuario);
};

const validarObrigatorios = (form, campos) => {
  const detalhes = campos
    .filter(([nome]) => !form.elements[nome].value.trim())
    .map(([campo, rotulo]) => ({ campo, mensagem: `Informe ${rotulo}` }));
  if (detalhes.length) marcarErrosCampos(form, detalhes);
  return detalhes.length === 0;
};

const enviarLogin = async (e) => {
  e.preventDefault();
  if (!validarObrigatorios(formLogin, [['email', 'o e-mail'], ['senha', 'a senha']])) return;
  try {
    const sessao = await requisicao('/auth/login', {
      metodo: 'POST',
      corpo: { email: formLogin.elements.email.value.trim(), senha: formLogin.elements.senha.value },
    });
    iniciarSessao(sessao, `Bem-vindo(a), ${sessao.usuario.nome}!`);
  } catch (erro) {
    if (erro.status === 401) {
      marcarErrosCampos(formLogin, [{ campo: 'senha', mensagem: erro.message }]);
    } else {
      tratarErro(erro, formLogin);
    }
  }
};

const enviarCadastro = async (e) => {
  e.preventDefault();
  const senha = formCadastro.elements.senha.value;
  if (!validarObrigatorios(formCadastro, [['nome', 'seu nome'], ['email', 'o e-mail'], ['senha', 'uma senha']])) return;
  if (senha.length < 6) {
    marcarErrosCampos(formCadastro, [{ campo: 'senha', mensagem: 'A senha deve ter pelo menos 6 caracteres' }]);
    return;
  }
  try {
    const sessao = await requisicao('/auth/registrar', {
      metodo: 'POST',
      corpo: {
        nome: formCadastro.elements.nome.value.trim(),
        email: formCadastro.elements.email.value.trim(),
        senha,
      },
    });
    iniciarSessao(sessao, 'Conta criada com sucesso!');
  } catch (erro) {
    if (erro.status === 409) {
      marcarErrosCampos(formCadastro, [{ campo: 'email', mensagem: erro.message }]);
    } else {
      tratarErro(erro, formCadastro);
    }
  }
};

const sair = () => {
  limparSessao();
  atualizarInterfaceSessao(null);
  renderLista(estado.produtos, null);
  mostrarToast('Você saiu da conta.', 'info');
};

// Confere no servidor se o token salvo ainda vale
const validarSessaoSalva = async () => {
  if (!obterToken()) return;
  try {
    const usuario = await requisicao('/auth/eu', { protegida: true });
    salvarSessao({ token: obterToken(), usuario });
    atualizarInterfaceSessao(usuario);
  } catch (erro) {
    limparSessao();
    atualizarInterfaceSessao(null);
    if (erro.status !== 401) tratarErro(erro);
  }
};

const ligarSessao = () => {
  el.btnEntrar.addEventListener('click', () => abrirLogin());
  el.btnSair.addEventListener('click', sair);
  formLogin.addEventListener('submit', enviarLogin);
  formCadastro.addEventListener('submit', enviarCadastro);
};
```

Substituir `iniciar` por:
```js
const iniciar = async () => {
  atualizarInterfaceSessao(usuarioAtual());
  ligarFiltros();
  ligarSessao();
  sincronizarBotaoOrdem();
  await validarSessaoSalva();
  await carregarCategorias();
  await recarregar();
};
```

- [ ] **Step 3: Verificar no navegador (Playwright)**

Expected:
- Visitante: botão "Entrar" visível; "Novo produto" e botões de movimentar/editar/excluir ocultos.
- Login vazio → campos marcados em vermelho com mensagem, sem requisição.
- Senha errada → mensagem "E-mail ou senha inválidos" no campo senha.
- Login `ana@estoque.com`/`senha123` → toast de boas-vindas, avatar "AS", nome e e-mail no topo, "Novo produto" visível, editar/excluir só nos produtos da Ana; movimentar em todos.
- Criar conta com e-mail existente → erro no campo e-mail; com e-mail novo → logado.
- Recarregar a página → continua logado (validação via `/auth/eu`).
- No DevTools, trocar o token salvo em `localStorage['estoque.sessao']` por lixo e recarregar → volta a visitante sem erro.
- Sair → volta ao estado de visitante.

- [ ] **Step 4: Commit**

```bash
git add frontend/index.html frontend/js/main.js
git commit -m "feat(front): login, cadastro e controle de sessão"
```

---

### Task 11: Frontend — formulário de produto (criar/editar) e exclusão

**Files:**
- Create: `frontend/js/validacao.js`, `frontend/js/formulario.js`, `frontend/tests/validacao.test.js`
- Modify: `frontend/index.html` (modais de produto e de exclusão), `frontend/js/main.js`

**Interfaces:**
- Consumes: `marcarErrosCampos`, `limparErrosCampos`, `tratarErro`, `recarregar`, `estado`, `requisicao`.
- Produces:
  - `validacao.js` → `validarProdutoForm(dados, { edicao }) → Array<{ campo, mensagem }>` (mesmas regras da API).
  - `formulario.js` → `lerFormularioProduto(form) → object`, `preencherFormularioProduto(form, produto | null, categorias)`.
  - `main.js` → `abrirFormularioProduto(produto | null)`, `confirmarExclusao(produto)`.

- [ ] **Step 1: Escrever o teste que falha — `frontend/tests/validacao.test.js`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarProdutoForm } from '../js/validacao.js';

const base = {
  sku: 'TST-1', nome: 'Teste', categoria_id: '1', unidade: 'un',
  quantidade: '3', quantidade_minima: '1', preco: '2.50', validade: '',
};

test('formulário válido não tem erros', () => {
  assert.deepEqual(validarProdutoForm(base), []);
});

test('campos obrigatórios vazios', () => {
  const erros = validarProdutoForm({ ...base, sku: '', nome: '', categoria_id: '', preco: '' });
  assert.deepEqual(erros.map((e) => e.campo).sort(), ['categoria_id', 'nome', 'preco', 'sku']);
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run (na raiz): `node --test frontend/tests/validacao.test.js`
Expected: FAIL — módulo não encontrado.

- [ ] **Step 3: Implementar `frontend/js/validacao.js`**

```js
const INTEIRAS = ['un', 'cx', 'pct'];

const numero = (valor) => (String(valor ?? '').trim() === '' ? null : Number(valor));

const quantidadeInvalida = (valor, unidade, rotulo, campo) => {
  if (valor === null || Number.isNaN(valor) || valor < 0) {
    return { campo, mensagem: `${rotulo} deve ser um número maior ou igual a zero` };
  }
  if (INTEIRAS.includes(unidade) && !Number.isInteger(valor)) {
    return { campo, mensagem: `${rotulo} deve ser inteiro para a unidade "${unidade}"` };
  }
  return null;
};

export const validarProdutoForm = (dados, { edicao = false } = {}) => {
  const sku = String(dados.sku ?? '').trim();
  const nome = String(dados.nome ?? '').trim();
  const preco = numero(dados.preco);

  const erros = [
    (!sku || /\s/.test(sku) || sku.length > 30)
      && { campo: 'sku', mensagem: 'Informe um código de até 30 caracteres, sem espaços' },
    (nome.length < 2 || nome.length > 120) && { campo: 'nome', mensagem: 'Informe um nome entre 2 e 120 caracteres' },
    !dados.categoria_id && { campo: 'categoria_id', mensagem: 'Selecione uma categoria' },
    !edicao && quantidadeInvalida(numero(dados.quantidade), dados.unidade, 'Quantidade', 'quantidade'),
    quantidadeInvalida(numero(dados.quantidade_minima) ?? 0, dados.unidade, 'Estoque mínimo', 'quantidade_minima'),
    (preco === null || Number.isNaN(preco) || preco < 0)
      && { campo: 'preco', mensagem: 'Preço deve ser um número maior ou igual a zero' },
  ];
  return erros.filter(Boolean);
};
```

- [ ] **Step 4: Rodar o teste**

Run: `node --test frontend/tests/validacao.test.js`
Expected: PASS — 5 testes.

- [ ] **Step 5: Implementar `frontend/js/formulario.js`**

```js
import { urlImagem } from './api.js';
import { escapar } from './ui.js';

const CAMPOS = ['sku', 'nome', 'descricao', 'categoria_id', 'unidade', 'quantidade', 'quantidade_minima',
  'preco', 'fornecedor', 'localizacao', 'validade'];

export const lerFormularioProduto = (form) =>
  Object.fromEntries(CAMPOS.map((campo) => [campo, form.elements[campo].value.trim()]));

export const preencherFormularioProduto = (form, produto, categorias) => {
  form.reset();
  form.elements.categoria_id.innerHTML = '<option value="">Selecione…</option>'
    + categorias.map((c) => `<option value="${c.id}">${escapar(c.nome)}</option>`).join('');

  const edicao = Boolean(produto);
  CAMPOS.forEach((campo) => {
    form.elements[campo].value = edicao ? (produto[campo] ?? '') : '';
  });
  if (!edicao) {
    form.elements.unidade.value = 'un';
    form.elements.quantidade_minima.value = '0';
  }
  form.elements.quantidade.disabled = edicao;
  form.querySelector('#dica-quantidade').classList.toggle('d-none', !edicao);

  const previa = form.querySelector('#previa-imagem');
  previa.src = urlImagem(produto?.imagem);
  previa.alt = produto?.imagem ? `Foto atual de ${produto.nome}` : '';
};
```

- [ ] **Step 6: Adicionar os modais em `frontend/index.html`** (antes do `toast-container`)

```html
  <div class="modal fade" id="modal-produto" tabindex="-1" aria-labelledby="titulo-produto" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-scrollable">
      <form class="modal-content" id="form-produto" novalidate>
        <div class="modal-header">
          <h2 class="modal-title h5" id="titulo-produto">Novo produto</h2>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
        </div>
        <div class="modal-body">
          <div class="row g-3">
            <div class="col-md-4 mb-3">
              <label for="produto-sku" class="form-label">Código (SKU) *</label>
              <input id="produto-sku" name="sku" class="form-control text-uppercase" maxlength="30" required>
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-8 mb-3">
              <label for="produto-nome" class="form-label">Nome *</label>
              <input id="produto-nome" name="nome" class="form-control" maxlength="120" required>
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-6 mb-3">
              <label for="produto-categoria" class="form-label">Categoria *</label>
              <select id="produto-categoria" name="categoria_id" class="form-select" required></select>
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-6 mb-3">
              <label for="produto-unidade" class="form-label">Unidade *</label>
              <select id="produto-unidade" name="unidade" class="form-select">
                <option value="un">Unidade (un)</option>
                <option value="kg">Quilo (kg)</option>
                <option value="L">Litro (L)</option>
                <option value="cx">Caixa (cx)</option>
                <option value="pct">Pacote (pct)</option>
              </select>
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-4 mb-3">
              <label for="produto-quantidade" class="form-label">Quantidade inicial *</label>
              <input id="produto-quantidade" name="quantidade" type="number" min="0" step="any" class="form-control"
                     aria-describedby="dica-quantidade">
              <div class="invalid-feedback"></div>
              <div id="dica-quantidade" class="form-text d-none">Para alterar o saldo, use Entrada/Saída.</div>
            </div>
            <div class="col-md-4 mb-3">
              <label for="produto-minima" class="form-label">Estoque mínimo</label>
              <input id="produto-minima" name="quantidade_minima" type="number" min="0" step="any" class="form-control">
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-4 mb-3">
              <label for="produto-preco" class="form-label">Preço unitário (R$) *</label>
              <input id="produto-preco" name="preco" type="number" min="0" step="0.01" class="form-control" required>
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-6 mb-3">
              <label for="produto-fornecedor" class="form-label">Fornecedor</label>
              <input id="produto-fornecedor" name="fornecedor" class="form-control" maxlength="120">
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-6 mb-3">
              <label for="produto-localizacao" class="form-label">Localização</label>
              <input id="produto-localizacao" name="localizacao" class="form-control" maxlength="60"
                     placeholder="Ex.: Corredor B / Prateleira 3">
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-6 mb-3">
              <label for="produto-validade" class="form-label">Validade</label>
              <input id="produto-validade" name="validade" type="date" class="form-control">
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-6 mb-3">
              <label for="produto-imagem" class="form-label">Imagem (JPG, PNG ou WEBP, até 2 MB)</label>
              <input id="produto-imagem" name="imagem" type="file" accept="image/jpeg,image/png,image/webp" class="form-control">
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-8 mb-3">
              <label for="produto-descricao" class="form-label">Descrição</label>
              <textarea id="produto-descricao" name="descricao" class="form-control" rows="3" maxlength="2000"></textarea>
              <div class="invalid-feedback"></div>
            </div>
            <div class="col-md-4 mb-3">
              <img id="previa-imagem" src="img/sem-imagem.svg" alt="" class="img-fluid rounded border">
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
          <button type="submit" class="btn btn-primary" id="btn-salvar-produto">Salvar</button>
        </div>
      </form>
    </div>
  </div>

  <div class="modal fade" id="modal-excluir" tabindex="-1" aria-labelledby="titulo-excluir" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h2 class="modal-title h5" id="titulo-excluir">Excluir produto</h2>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
        </div>
        <div class="modal-body">
          <p>Tem certeza que deseja excluir <strong id="excluir-nome"></strong>? O histórico de movimentações também será apagado.</p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
          <button type="button" class="btn btn-danger" id="btn-confirmar-exclusao">Excluir</button>
        </div>
      </div>
    </div>
  </div>
```

- [ ] **Step 7: Atualizar `frontend/js/main.js`**

Adicionar imports:
```js
import { validarProdutoForm } from './validacao.js';
import { lerFormularioProduto, preencherFormularioProduto } from './formulario.js';
```

Adicionar após as constantes do modal de login:
```js
const modalProduto = new bootstrap.Modal(document.getElementById('modal-produto'));
const formProduto = document.getElementById('form-produto');
const modalExcluir = new bootstrap.Modal(document.getElementById('modal-excluir'));
let produtoEmEdicao = null;
let produtoParaExcluir = null;
```

Adicionar antes de `iniciar`:
```js
const buscarNoEstado = (id) => estado.produtos.find((p) => p.id === id);

export const abrirFormularioProduto = (produto = null) => {
  produtoEmEdicao = produto;
  limparErrosCampos(formProduto);
  preencherFormularioProduto(formProduto, produto, estado.categorias);
  document.getElementById('titulo-produto').textContent = produto ? `Editar ${produto.nome}` : 'Novo produto';
  document.getElementById('btn-salvar-produto').textContent = produto ? 'Salvar alterações' : 'Cadastrar';
  modalProduto.show();
};

const enviarImagemSeHouver = async (id) => {
  const arquivo = formProduto.elements.imagem.files[0];
  if (!arquivo) return;
  const dados = new FormData();
  dados.append('imagem', arquivo);
  await requisicao(`/produtos/${id}/imagem`, { metodo: 'POST', corpo: dados, protegida: true });
};

const salvarProduto = async (e) => {
  e.preventDefault();
  const dados = lerFormularioProduto(formProduto);
  const edicao = Boolean(produtoEmEdicao);
  const arquivo = formProduto.elements.imagem.files[0];

  const erros = validarProdutoForm(dados, { edicao });
  if (arquivo && arquivo.size > 2 * 1024 * 1024) {
    erros.push({ campo: 'imagem', mensagem: 'A imagem deve ter no máximo 2 MB' });
  }
  if (erros.length) {
    marcarErrosCampos(formProduto, erros);
    return;
  }

  const botao = document.getElementById('btn-salvar-produto');
  botao.disabled = true;
  try {
    const salvo = await requisicao(edicao ? `/produtos/${produtoEmEdicao.id}` : '/produtos', {
      metodo: edicao ? 'PUT' : 'POST',
      corpo: dados,
      protegida: true,
    });
    try {
      await enviarImagemSeHouver(salvo.id);
    } catch (erroImagem) {
      mostrarToast(`Produto salvo, mas a imagem não foi enviada: ${erroImagem.message}`, 'warning');
    }
    modalProduto.hide();
    mostrarToast(edicao ? 'Produto atualizado.' : 'Produto cadastrado.');
    await recarregar();
  } catch (erro) {
    if (erro.status === 409) {
      marcarErrosCampos(formProduto, [{ campo: 'sku', mensagem: erro.message }]);
    } else {
      tratarErro(erro, formProduto);
    }
  } finally {
    botao.disabled = false;
  }
};

export const confirmarExclusao = (produto) => {
  produtoParaExcluir = produto;
  document.getElementById('excluir-nome').textContent = produto.nome;
  modalExcluir.show();
};

const excluirConfirmado = async () => {
  try {
    await requisicao(`/produtos/${produtoParaExcluir.id}`, { metodo: 'DELETE', protegida: true });
    modalExcluir.hide();
    mostrarToast('Produto excluído.');
    await recarregar();
  } catch (erro) {
    modalExcluir.hide();
    tratarErro(erro);
  }
};

const mostrarPrevia = () => {
  const arquivo = formProduto.elements.imagem.files[0];
  const previa = document.getElementById('previa-imagem');
  if (arquivo) {
    previa.src = URL.createObjectURL(arquivo);
    previa.alt = 'Pré-visualização da nova imagem';
  }
};

const acoesCard = {
  editar: (produto) => abrirFormularioProduto(produto),
  excluir: (produto) => confirmarExclusao(produto),
};

const ligarProdutos = () => {
  el.btnNovo.addEventListener('click', () => abrirFormularioProduto());
  formProduto.addEventListener('submit', salvarProduto);
  formProduto.elements.imagem.addEventListener('change', mostrarPrevia);
  document.getElementById('btn-confirmar-exclusao').addEventListener('click', excluirConfirmado);
  el.lista.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-acao]');
    const card = e.target.closest('[data-id]');
    if (!botao || !card) return;
    const produto = buscarNoEstado(Number(card.dataset.id));
    acoesCard[botao.dataset.acao]?.(produto);
  });
};
```

Em `iniciar`, chamar `ligarProdutos();` logo após `ligarSessao();`.

- [ ] **Step 8: Verificar no navegador (Playwright), logado como Ana**

Expected:
- "Novo produto" → enviar vazio: campos obrigatórios marcados, sem requisição (aba Network).
- Quantidade `1.5` com unidade `un` → erro no campo.
- Cadastrar `TST-001 / Grampeador / Escritório / un / 5 / 2 / 22,50` com uma imagem PNG → toast, card aparece com a foto, resumo passa para 13 produtos, sem recarregar a página.
- Cadastrar de novo com SKU `ALI-001` → erro "Já existe um produto com este código (SKU)" no campo SKU.
- Editar o Grampeador: título "Editar Grampeador", quantidade desabilitada com a dica, salvar novo preço → card atualizado.
- Excluir o Grampeador → modal com o nome → confirmar → some da lista; resumo volta para 12.
- Logado como Bruno: produtos da Ana não têm editar/excluir.

- [ ] **Step 9: Commit**

```bash
git add frontend
git commit -m "feat(front): formulário de produto com validação, edição, imagem e exclusão"
```

---

### Task 12: Frontend — movimentações e histórico

**Files:**
- Modify: `frontend/index.html` (modais de movimentação e histórico), `frontend/js/ui.js` (`renderHistorico`), `frontend/js/main.js`

**Interfaces:**
- Consumes: `GET/POST /produtos/:id/movimentacoes`, `acoesCard`, `tratarErro`, `recarregar`, `marcarErrosCampos`.
- Produces: `ui.js` → `renderHistorico(movimentacoes, unidade)`; `main.js` → `abrirMovimentacao(produto)`, `abrirHistorico(produto)`.

- [ ] **Step 1: Adicionar os modais em `frontend/index.html`** (antes do `toast-container`)

```html
  <div class="modal fade" id="modal-movimentar" tabindex="-1" aria-labelledby="titulo-movimentar" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <form class="modal-content" id="form-movimentar" novalidate>
        <div class="modal-header">
          <h2 class="modal-title h5" id="titulo-movimentar">Movimentar estoque</h2>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
        </div>
        <div class="modal-body">
          <p class="mb-3">Saldo atual: <strong id="movimentar-saldo"></strong></p>
          <fieldset class="mb-3">
            <legend class="form-label fs-6">Tipo</legend>
            <div class="btn-group w-100" role="group">
              <input type="radio" class="btn-check" name="tipo" id="tipo-entrada" value="entrada" checked>
              <label class="btn btn-outline-success" for="tipo-entrada"><i class="bi bi-box-arrow-in-down" aria-hidden="true"></i> Entrada</label>
              <input type="radio" class="btn-check" name="tipo" id="tipo-saida" value="saida">
              <label class="btn btn-outline-danger" for="tipo-saida"><i class="bi bi-box-arrow-up" aria-hidden="true"></i> Saída</label>
            </div>
          </fieldset>
          <div class="mb-3">
            <label for="movimentar-quantidade" class="form-label">Quantidade *</label>
            <input id="movimentar-quantidade" name="quantidade" type="number" min="0" step="any" class="form-control" required>
            <div class="invalid-feedback"></div>
          </div>
          <div class="mb-3">
            <label for="movimentar-observacao" class="form-label">Observação</label>
            <input id="movimentar-observacao" name="observacao" class="form-control" maxlength="200"
                   placeholder="Ex.: Compra NF 123, requisição da cozinha…">
            <div class="invalid-feedback"></div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
          <button type="submit" class="btn btn-primary">Registrar</button>
        </div>
      </form>
    </div>
  </div>

  <div class="modal fade" id="modal-historico" tabindex="-1" aria-labelledby="titulo-historico" aria-hidden="true">
    <div class="modal-dialog modal-lg modal-dialog-scrollable">
      <div class="modal-content">
        <div class="modal-header">
          <h2 class="modal-title h5" id="titulo-historico">Histórico</h2>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
        </div>
        <div class="modal-body" id="historico-corpo" aria-live="polite"></div>
      </div>
    </div>
  </div>
```

- [ ] **Step 2: Adicionar `renderHistorico` em `frontend/js/ui.js`**

```js
const formatarDataHora = (texto) => {
  const [data, hora = ''] = texto.split(' ');
  return `${formatarData(data)} ${hora.slice(0, 5)}`;
};

export const renderHistorico = (movimentacoes, unidade) => {
  const corpo = document.getElementById('historico-corpo');
  if (!movimentacoes.length) {
    corpo.innerHTML = '<p class="mb-0">Nenhuma movimentação registrada.</p>';
    return;
  }
  const linhas = movimentacoes.map((m) => `
    <tr>
      <td>${formatarDataHora(m.criado_em)}</td>
      <td>${m.tipo === 'entrada'
        ? '<span class="badge text-bg-success">Entrada</span>'
        : '<span class="badge text-bg-danger">Saída</span>'}</td>
      <td class="text-end">${m.tipo === 'entrada' ? '+' : '−'}${formatarQuantidade(m.quantidade, unidade)}</td>
      <td>${escapar(m.usuario_nome)}</td>
      <td>${escapar(m.observacao ?? '—')}</td>
    </tr>`).join('');
  corpo.innerHTML = `
    <div class="table-responsive">
      <table class="table table-sm align-middle">
        <caption class="visually-hidden">Movimentações do produto, mais recentes primeiro</caption>
        <thead><tr><th scope="col">Data</th><th scope="col">Tipo</th><th scope="col" class="text-end">Quantidade</th>
          <th scope="col">Usuário</th><th scope="col">Observação</th></tr></thead>
        <tbody>${linhas}</tbody>
      </table>
    </div>`;
};
```

- [ ] **Step 3: Atualizar `frontend/js/main.js`**

Adicionar `renderHistorico` e `formatarQuantidade` ao import de `./ui.js`.

Adicionar após as constantes dos outros modais:
```js
const modalMovimentar = new bootstrap.Modal(document.getElementById('modal-movimentar'));
const formMovimentar = document.getElementById('form-movimentar');
const modalHistorico = new bootstrap.Modal(document.getElementById('modal-historico'));
let produtoMovimentando = null;
```

Adicionar antes de `ligarProdutos`:
```js
export const abrirHistorico = async (produto) => {
  document.getElementById('titulo-historico').textContent = `Histórico — ${produto.nome}`;
  document.getElementById('historico-corpo').innerHTML =
    '<div class="text-center py-4"><div class="spinner-border" role="status"><span class="visually-hidden">Carregando…</span></div></div>';
  modalHistorico.show();
  try {
    renderHistorico(await requisicao(`/produtos/${produto.id}/movimentacoes`), produto.unidade);
  } catch (erro) {
    modalHistorico.hide();
    tratarErro(erro);
  }
};

export const abrirMovimentacao = (produto) => {
  produtoMovimentando = produto;
  formMovimentar.reset();
  limparErrosCampos(formMovimentar);
  document.getElementById('titulo-movimentar').textContent = `Movimentar — ${produto.nome}`;
  document.getElementById('movimentar-saldo').textContent = formatarQuantidade(produto.quantidade, produto.unidade);
  formMovimentar.elements.quantidade.step = ['un', 'cx', 'pct'].includes(produto.unidade) ? '1' : 'any';
  modalMovimentar.show();
};

const registrarMovimentacao = async (e) => {
  e.preventDefault();
  const tipo = formMovimentar.elements.tipo.value;
  const quantidade = Number(formMovimentar.elements.quantidade.value);
  const observacao = formMovimentar.elements.observacao.value.trim();
  const { unidade, quantidade: saldo } = produtoMovimentando;

  let mensagem = '';
  if (!quantidade || quantidade <= 0) mensagem = 'Informe uma quantidade maior que zero';
  else if (['un', 'cx', 'pct'].includes(unidade) && !Number.isInteger(quantidade)) mensagem = 'Use um número inteiro';
  else if (tipo === 'saida' && quantidade > saldo) mensagem = `Saída maior que o saldo (${formatarQuantidade(saldo, unidade)})`;
  if (mensagem) {
    marcarErrosCampos(formMovimentar, [{ campo: 'quantidade', mensagem }]);
    return;
  }

  try {
    await requisicao(`/produtos/${produtoMovimentando.id}/movimentacoes`, {
      metodo: 'POST',
      corpo: { tipo, quantidade, observacao },
      protegida: true,
    });
    modalMovimentar.hide();
    mostrarToast(`${tipo === 'entrada' ? 'Entrada' : 'Saída'} registrada.`);
    await recarregar();
  } catch (erro) {
    if (erro.status === 409) {
      marcarErrosCampos(formMovimentar, [{ campo: 'quantidade', mensagem: erro.message }]);
    } else {
      tratarErro(erro, formMovimentar);
    }
  }
};
```

Adicionar entradas ao objeto `acoesCard`:
```js
const acoesCard = {
  editar: (produto) => abrirFormularioProduto(produto),
  excluir: (produto) => confirmarExclusao(produto),
  historico: (produto) => abrirHistorico(produto),
  movimentar: (produto) => abrirMovimentacao(produto),
};
```

Em `ligarProdutos`, adicionar:
```js
  formMovimentar.addEventListener('submit', registrarMovimentacao);
```

- [ ] **Step 4: Verificar no navegador (Playwright)**

Expected:
- Visitante: botão Histórico funciona (tabela com data, tipo, quantidade, usuário, observação).
- Logado como Bruno no Arroz (da Ana): Entrada de 10 → toast, card passa de 40 para 50 pct, resumo atualiza; o histórico mostra "Bruno Lima" no topo.
- Saída de 1000 → erro no campo sem requisição; forçar com o DevTools (remover a checagem não é necessário) — basta conferir que um 409 da API também cai no campo (ex.: abrir o modal, em outra aba dar saída de quase tudo, voltar e tentar a saída antiga).
- Parafuso (kg): saída de 0.25 aceita.
- Feijão: entrada até ficar acima do mínimo → selo "Estoque baixo" some e o contador do resumo diminui.

- [ ] **Step 5: Commit**

```bash
git add frontend
git commit -m "feat(front): movimentações de entrada/saída e histórico"
```

---

### Task 13: Frontend — tratamento de erros, acessibilidade e responsividade (revisão)

**Files:**
- Modify: conforme o que a verificação encontrar em `frontend/index.html`, `frontend/css/style.css`, `frontend/js/*.js`

**Interfaces:**
- Consumes: aplicação completa das Tasks 9–12.
- Produces: correções pontuais; nenhuma interface nova.

- [ ] **Step 1: Teste do fluxo 401 → login**

Logado como Ana, no DevTools (Playwright `browser_evaluate`):
```js
const s = JSON.parse(localStorage.getItem('estoque.sessao'));
s.token = s.token.slice(0, -3) + 'abc';
localStorage.setItem('estoque.sessao', JSON.stringify(s));
```
Sem recarregar, tentar editar um produto e salvar.
Expected: o modal de produto fecha, o modal de login abre com "Sua sessão expirou. Entre novamente." e a interface volta para visitante. Corrigir em `tratarErro` se não acontecer.

- [ ] **Step 2: Teste de 404 e 500 com mensagem amigável**

- Abrir a edição de um produto, excluí-lo em outra aba e salvar a edição → toast "Produto não encontrado".
- Parar o MySQL (`Stop-Service MySQL84`) com a API no ar, recarregar a página → toast vermelho "Erro interno do servidor"; religar o MySQL.
Expected: nenhuma mensagem aparece só no console.

- [ ] **Step 3: Auditoria de acessibilidade**

Com Playwright, `browser_snapshot` da página e dos modais; conferir:
- todo `input`/`select`/`textarea` tem `label for` correspondente;
- botões só com ícone têm `aria-label`;
- imagens dos cards: `alt` com o nome quando há foto, `alt=""` no placeholder;
- navegação só com teclado (Tab) mostra contorno âmbar em todos os elementos, inclusive os cards de alerta e os botões dos cards;
- o link "Pular para o conteúdo" aparece ao primeiro Tab;
- hierarquia de títulos: `h1` no resumo, `h2` nas seções e modais, `h3` nos cards.
Corrigir o que faltar.

- [ ] **Step 4: Responsividade**

Screenshots em 360×740, 768×1024 e 1366×768, com e sem login, e com o modal de produto aberto.
Expected: sem rolagem horizontal; filtros empilham no celular; cards 1/2/3–4 colunas; navbar mostra só o avatar no celular.

- [ ] **Step 5: Limpeza de código**

- Procurar código morto e `console.log`: `grep -rn "console.log" frontend/js` → nenhum resultado.
- Conferir que não há funções duplicadas entre `main.js`, `ui.js` e `formulario.js`.
- Rodar `node --test frontend/tests/validacao.test.js` e `npm test` em `backend/` → tudo PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend
git commit -m "fix(front): tratamento de erros, acessibilidade e responsividade"
```

(Se nenhuma correção for necessária, pular o commit e registrar isso no relatório da task.)

---

### Task 14: README completo e checklist de entrega

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: tudo.
- Produces: README final.

- [ ] **Step 1: Escrever `README.md`**

````markdown
# 📦 Controle de Estoque — Full-Stack

Avaliação Final de **Desenvolvimento Web** (FACET-SNP-307 — UNEMAT, Campus Sinop, 2026/2).
Prof. Dr. Ivan Luiz Pedroso Pires.

## Integrante

- **Rodrigo Neves Rombaldi**

## Tema e descrição

Sistema de **controle de estoque compartilhado** para um pequeno almoxarifado.

- Qualquer visitante consulta os produtos, busca, filtra e ordena, e vê o painel de resumo (total de produtos, valor em estoque, estoque baixo, vencendo/vencidos).
- Usuários logados cadastram produtos (com SKU, categoria, unidade, estoque mínimo, preço, fornecedor, localização, validade, descrição e foto) e registram **entradas e saídas**.
- Somente **quem cadastrou** um produto pode editá-lo, trocar a foto ou excluí-lo (os outros recebem 403).
- O saldo de um produto **só muda por movimentação**, e cada movimentação fica no histórico com o nome de quem a fez. Saídas maiores que o saldo são recusadas (409) dentro de uma transação no MySQL.

## Tecnologias

- **Frontend:** HTML5 semântico, CSS3, Bootstrap 5.3, Bootstrap Icons, JavaScript (ES Modules, `fetch` + `async/await`).
- **Backend:** Node.js 20+ (testado no 24), Express 5, mysql2/promise (pool), jsonwebtoken, bcryptjs, multer, cors, dotenv, nodemon.
- **Banco:** MySQL 8.
- **Testes:** `node:test` + supertest.

## Autenticação escolhida

**Opção A — JWT** (Aula 10). Login com e-mail e senha conferidos no banco (senha guardada com hash bcrypt), token assinado com o segredo do `.env` e expiração de 2 horas. O frontend guarda o token e o envia no cabeçalho `Authorization: Bearer <token>` nas rotas protegidas. Token ausente, inválido ou expirado → **401**, e o frontend volta para a tela de login.

## Como executar

Pré-requisitos: Node.js 20+, MySQL 8 em execução e uma forma de servir arquivos estáticos (extensão **Live Server** do VS Code ou `npx serve`).

1. **Clonar**
   ```bash
   git clone <url-deste-repositorio>
   cd estoque-fullstack
   ```
2. **Criar o banco** (cria o banco `estoque` com tabelas e dados de exemplo)
   ```bash
   mysql -u root -p < backend/banco.sql
   ```
3. **Configurar o backend**
   ```bash
   cd backend
   cp .env.example .env      # no Windows: copy .env.example .env
   ```
   Edite o `.env`: preencha `DB_PASSWORD` com a senha do seu MySQL e troque `JWT_SECRET` por um texto longo qualquer.
4. **Instalar e rodar a API** (porta 3000)
   ```bash
   npm install
   npm run dev
   ```
5. **Abrir o frontend** em `http://127.0.0.1:5500` ou `http://localhost:5500`:
   - VS Code: botão direito em `frontend/index.html` → *Open with Live Server*; **ou**
   - Em outro terminal, na raiz do projeto: `npx serve frontend -l 5500`

   (Se usar outra porta, adicione a origem em `CORS_ORIGIN` no `.env`.)

### Usuários de teste

| Nome | E-mail | Senha |
|---|---|---|
| Ana Souza | ana@estoque.com | senha123 |
| Bruno Lima | bruno@estoque.com | senha123 |

Também é possível criar uma conta pela aba **Criar conta**.

## Endpoints da API

🔒 = exige `Authorization: Bearer <token>`.

| Método | Rota | Descrição | Status |
|---|---|---|---|
| POST | `/auth/registrar` | Cria conta `{ nome, email, senha }` → `{ token, usuario }` | 201, 400, 409 |
| POST | `/auth/login` | `{ email, senha }` → `{ token, usuario }` | 200, 400, 401 |
| GET | `/auth/eu` 🔒 | Dados do usuário do token | 200, 401 |
| GET | `/categorias` | Lista categorias | 200 |
| GET | `/produtos?busca=&categoria=&status=&ordenar=&ordem=` | Lista com busca (nome/SKU/fornecedor), filtros (`status`: `baixo`, `vencendo`, `vencido`) e ordenação (`ordenar`: `nome`, `quantidade`, `preco`, `validade`, `criado_em`; `ordem`: `asc`/`desc`) feitas no SQL | 200 |
| GET | `/produtos/resumo` | Totais do painel | 200 |
| GET | `/produtos/:id` | Um produto | 200, 404 |
| POST | `/produtos` 🔒 | Cria (dono = usuário do token; gera entrada inicial) | 201, 400, 401, 409 |
| PUT | `/produtos/:id` 🔒 | Atualiza (exceto quantidade) — só o dono | 200, 400, 401, 403, 404, 409 |
| DELETE | `/produtos/:id` 🔒 | Remove — só o dono | 204, 401, 403, 404 |
| POST | `/produtos/:id/imagem` 🔒 | Upload `multipart/form-data` campo `imagem` (JPG/PNG/WEBP, até 2 MB) — só o dono | 200, 400, 401, 403, 404 |
| GET | `/produtos/:id/movimentacoes` | Histórico do produto | 200, 404 |
| POST | `/produtos/:id/movimentacoes` 🔒 | `{ tipo: 'entrada'\|'saida', quantidade, observacao? }` — qualquer usuário logado | 201, 400, 401, 404, 409 |

Erros sempre em JSON: `{ "erro": "mensagem" }` (validação: `+ "detalhes": [{ "campo", "mensagem" }]`).

## Banco de dados

`backend/banco.sql` cria 4 tabelas relacionadas:

- `usuarios` — dono dos produtos e autor das movimentações;
- `categorias`;
- `produtos` — `usuario_id → usuarios.id`, `categoria_id → categorias.id`;
- `movimentacoes` — `produto_id → produtos.id` (cascade), `usuario_id → usuarios.id`.

## Testes automatizados

```bash
cd backend
cp .env.test.example .env.test   # preencha DB_PASSWORD (usa o banco estoque_test, recriado a cada execução)
npm test
```

E a validação do formulário do frontend: `node --test frontend/tests/validacao.test.js` (na raiz).

## Estrutura

```
frontend/  index.html · css/ · img/ · js/ (config, api, sessao, ui, validacao, formulario, main)
backend/   server.js · app.js · banco.sql · db/ · middlewares/ · routes/ · controllers/ · validacao/ · util/ · uploads/ · tests/
```

## Segurança

- Consultas SQL sempre parametrizadas (`?`); a ordenação usa uma lista fechada de colunas.
- Segredos apenas no `.env` (fora do Git); `.env.example` versionado sem valores reais.
- Senhas com hash bcrypt; CORS restrito à origem do frontend.
- Uploads com nome aleatório, apenas imagens, até 2 MB.
````

- [ ] **Step 2: Checklist do PDF em uma pasta nova**

```bash
cd "/c/Users/PC/AppData/Local/Temp/claude/12058f04ff73ce40/b4f020ab-a3cc-4616-af27-54a9049953e4/scratchpad"
rm -rf clone-teste && git clone "/c/Users/PC/Desktop/Aula Web Unemat/estoque-fullstack" clone-teste
cd clone-teste && ls -a backend   # NÃO deve ter .env, .env.test nem node_modules
```
Seguir o README à risca dentro do clone (banco, `.env`, `npm install`, `npm run dev`, frontend) e conferir:
- [ ] Sem login a lista aparece e `curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:3000/produtos -H "Content-Type: application/json" -d '{}'` → `401`.
- [ ] Logado: criar, editar, buscar, ordenar e excluir um registro, sem recarregar.
- [ ] `Ctrl+C` na API, `npm run dev` de novo → dados continuam lá.
- [ ] Formulário vazio: o frontend avisa; `curl` com token e corpo `{}` → `400` com `detalhes`.
- [ ] `git ls-files | grep -E "\.env$|key\.json|node_modules"` → nenhum resultado.
- [ ] README com nome completo, endpoints e passo a passo.

Apagar a pasta `clone-teste` ao final.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: README completo com execução, endpoints e autenticação"
git log --oneline   # conferir histórico incremental
```

- [ ] **Step 4: Entrega (pelo usuário)**

Informar ao usuário os próximos passos, que só ele pode fazer:
1. Criar o repositório no GitHub (público, ou privado com `ivanpires@unemat.br` como colaborador).
2. `git remote add origin <url>` e `git push -u origin main` (ou pedir para o Claude fazer o push).
3. Enviar o link no SIGAA até **14/12/2026, 23h59**.
