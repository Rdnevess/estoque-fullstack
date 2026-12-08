# Controle de Estoque Full-Stack — Design

- **Data:** 2026-12-08
- **Contexto:** Avaliação Final — Desenvolvimento Web (FACET-SNP-307, UNEMAT Sinop, 2026/2)
- **Prazo de entrega:** 14/12/2026, 23h59 (SIGAA)
- **Equipe:** individual (Rodrigo Neves Rombaldi)
- **Autenticação escolhida:** Opção A — JWT + bcrypt

## 1. Objetivo

Aplicação web de **controle de estoque compartilhado**: qualquer visitante consulta os produtos; usuários logados cadastram produtos e registram entradas/saídas; só o dono de um produto edita, troca a imagem ou exclui o cadastro. Frontend estático (HTML + Bootstrap + JS puro) consome uma API própria em Node.js/Express com MySQL.

## 2. Arquitetura

Abordagem A: frontend e backend **separados**, comunicando por `fetch` com CORS restrito à origem do frontend.

```
estoque-fullstack/
├── README.md
├── .gitignore
├── docs/superpowers/specs/…
├── frontend/
│   ├── index.html            Bootstrap 5.3 + Bootstrap Icons (CDN)
│   ├── css/style.css
│   ├── img/sem-imagem.svg
│   └── js/
│       ├── config.js         API_URL
│       ├── api.js            requisicao(): fetch + token + erros
│       ├── sessao.js         token/usuário no localStorage; login, cadastro, logout
│       ├── ui.js             render de cards, resumo, histórico, toasts, carregando/vazio
│       ├── formulario.js     validação do formulário de produto e marcação de campos
│       └── main.js           estado dos filtros + ligação de eventos
└── backend/
    ├── package.json          "type": "module"; scripts dev (nodemon), start, test
    ├── server.js             importa app.js e chama listen
    ├── app.js                cors, express.json, /uploads estático, rotas, erros (exportado p/ testes)
    ├── .env.example
    ├── .env.test.example
    ├── banco.sql
    ├── db/mysql.js           pool mysql2/promise
    ├── middlewares/auth.js   exigirLogin
    ├── middlewares/upload.js multer
    ├── middlewares/erros.js  404 de rota, erros do multer → 400, 500 genérico
    ├── validacao/produto.js  validarProduto(body, { edicao }) → lista de erros
    ├── routes/               auth.js, produtos.js, categorias.js
    ├── controllers/          auth.js, produtos.js, movimentacoes.js, categorias.js
    ├── uploads/.gitkeep
    └── tests/                preparar-banco.js + *.test.js
```

- Frontend roda em `http://127.0.0.1:5500` (Live Server ou `npx serve`); API em `http://localhost:3000`.
- `server.js` fica enxuto (critério B1); toda a montagem fica em `app.js` para os testes usarem `supertest` sem abrir porta.

## 3. Banco de dados (`backend/banco.sql`)

Script idempotente: `DROP DATABASE IF EXISTS estoque; CREATE DATABASE estoque CHARACTER SET utf8mb4;` e tabelas InnoDB.

### usuarios
| coluna | tipo | regras |
|---|---|---|
| id | INT PK AUTO_INCREMENT | |
| nome | VARCHAR(100) | NOT NULL |
| email | VARCHAR(150) | NOT NULL UNIQUE |
| senha_hash | CHAR(60) | NOT NULL (bcrypt) |
| criado_em | DATETIME | DEFAULT CURRENT_TIMESTAMP |

### categorias
| coluna | tipo | regras |
|---|---|---|
| id | INT PK AUTO_INCREMENT | |
| nome | VARCHAR(60) | NOT NULL UNIQUE |

### produtos
| coluna | tipo | regras |
|---|---|---|
| id | INT PK AUTO_INCREMENT | |
| sku | VARCHAR(30) | NOT NULL UNIQUE |
| nome | VARCHAR(120) | NOT NULL |
| descricao | TEXT | NULL |
| categoria_id | INT | NOT NULL, FK → categorias.id ON DELETE RESTRICT |
| unidade | ENUM('un','kg','L','cx','pct') | NOT NULL DEFAULT 'un' |
| quantidade | DECIMAL(10,3) | NOT NULL DEFAULT 0, CHECK (quantidade >= 0) |
| quantidade_minima | DECIMAL(10,3) | NOT NULL DEFAULT 0, CHECK (>= 0) |
| preco | DECIMAL(10,2) | NOT NULL, CHECK (preco >= 0) |
| fornecedor | VARCHAR(120) | NULL |
| localizacao | VARCHAR(60) | NULL |
| validade | DATE | NULL |
| imagem | VARCHAR(255) | NULL (nome do arquivo em uploads/) |
| usuario_id | INT | NOT NULL, FK → usuarios.id ON DELETE RESTRICT (dono) |
| criado_em | DATETIME | DEFAULT CURRENT_TIMESTAMP |
| atualizado_em | DATETIME | DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP |

### movimentacoes
| coluna | tipo | regras |
|---|---|---|
| id | INT PK AUTO_INCREMENT | |
| produto_id | INT | NOT NULL, FK → produtos.id ON DELETE CASCADE |
| usuario_id | INT | NOT NULL, FK → usuarios.id |
| tipo | ENUM('entrada','saida') | NOT NULL |
| quantidade | DECIMAL(10,3) | NOT NULL, CHECK (quantidade > 0) |
| observacao | VARCHAR(200) | NULL |
| criado_em | DATETIME | DEFAULT CURRENT_TIMESTAMP |

### Regras de dados
- **A quantidade só muda por movimentação.** No `POST /produtos`, a quantidade informada gera automaticamente uma movimentação `entrada` com observação "Estoque inicial" (se > 0). O `PUT` ignora/rejeita mudanças de quantidade.
- Para unidades `un`, `cx`, `pct`, quantidades (produto, mínima e movimentação) devem ser inteiras; `kg` e `L` aceitam até 3 casas.
- Categorias são somente leitura pela API (vêm do `banco.sql`).

### Dados de exemplo
- 2 usuários: `ana@estoque.com` e `bruno@estoque.com`, senha `senha123` (hash bcrypt pré-gerado, documentado no README).
- 6 categorias: Alimentos, Bebidas, Limpeza, Escritório, Eletrônicos, Ferramentas.
- ~12 produtos distribuídos entre os dois usuários, incluindo casos de estoque baixo, vencendo em ≤ 30 dias e vencido. Datas de validade relativas usam `CURDATE() + INTERVAL n DAY` para continuarem válidas em qualquer data de correção.
- Movimentações coerentes com as quantidades (entrada inicial de cada produto + algumas saídas).

## 4. API

Formato de erro único: `{ "erro": "mensagem", "detalhes": [{ "campo": "...", "mensagem": "..." }] }` (`detalhes` só em 400 de validação).

🔒 = exige `Authorization: Bearer <token>`.

| Método e rota | Função | Status |
|---|---|---|
| POST `/auth/registrar` | Cria usuário; devolve `{ token, usuario }` | 201, 400, 409 |
| POST `/auth/login` | Verifica senha com bcrypt; devolve `{ token, usuario }` | 200, 400, 401 |
| GET `/auth/eu` 🔒 | Usuário do token | 200, 401 |
| GET `/categorias` | Lista categorias (ordem alfabética) | 200 |
| GET `/produtos` | Lista com busca, filtros e ordenação (abaixo) | 200 |
| GET `/produtos/resumo` | `{ total_produtos, valor_total, estoque_baixo, vencendo, vencidos }` | 200 |
| GET `/produtos/:id` | Produto + `categoria_nome` + `dono_nome` | 200, 404 |
| POST `/produtos` 🔒 | Cria; dono = `req.usuario.id`; entrada inicial | 201, 400, 401, 409 |
| PUT `/produtos/:id` 🔒 | Atualiza (exceto quantidade); só o dono | 200, 400, 401, 403, 404, 409 |
| DELETE `/produtos/:id` 🔒 | Remove produto (+ arquivo de imagem); só o dono | 204, 401, 403, 404 |
| POST `/produtos/:id/imagem` 🔒 | Upload multipart campo `imagem`; substitui anterior; só o dono | 200, 400, 401, 403, 404 |
| GET `/produtos/:id/movimentacoes` | Histórico + `usuario_nome`, mais recente primeiro | 200, 404 |
| POST `/produtos/:id/movimentacoes` 🔒 | Entrada/saída por qualquer usuário logado (transação) | 201, 400, 401, 404, 409 |

`/:id` não numérico → 404. Rota inexistente → 404 JSON.

### Listagem `GET /produtos`
Parâmetros de query (todos opcionais):
- `busca` — `LIKE ?` em `nome`, `sku` e `fornecedor`.
- `categoria` — id da categoria (inteiro; inválido é ignorado).
- `status` — `baixo` (`quantidade <= quantidade_minima`), `vencendo` (validade entre hoje e hoje+30), `vencido` (validade < hoje). Outro valor é ignorado.
- `ordenar` — mapa fechado `{ nome, quantidade, preco, validade, criado_em }` → coluna; padrão `nome`.
- `ordem` — `desc` → `DESC`, qualquer outro → `ASC`.

Cada item inclui os campos calculados no SQL: `categoria_nome`, `dono_nome`, `estoque_baixo` (0/1), `vencimento` (`'ok' | 'vencendo' | 'vencido'`; `'ok'` quando não há validade), `valor_total` (`quantidade * preco`).

### Validação do produto (`validacao/produto.js`)
- `sku`: obrigatório, 1–30 caracteres, sem espaços.
- `nome`: obrigatório, 2–120 caracteres.
- `categoria_id`: obrigatório, inteiro, deve existir (senão 400 com detalhe no campo).
- `unidade`: um dos valores do ENUM.
- `quantidade` (só criação), `quantidade_minima`: número ≥ 0; inteiro para `un/cx/pct`.
- `preco`: número ≥ 0.
- `descricao` ≤ 2000, `fornecedor` ≤ 120, `localizacao` ≤ 60: opcionais; string vazia vira `NULL`.
- `validade`: opcional, formato `AAAA-MM-DD` válido.
- `usuario_id` e `quantidade` enviados no PUT são ignorados (o dono sempre vem do token).

### Movimentações
- Body: `{ tipo: 'entrada'|'saida', quantidade > 0, observacao? (≤ 200) }`; inteiro para `un/cx/pct`.
- Fluxo: `getConnection` → `beginTransaction` → `SELECT quantidade, unidade FROM produtos WHERE id = ? FOR UPDATE` → (404 se não existe) → se saída > saldo, `rollback` e **409** `"Saldo insuficiente (disponível: X)"` → `INSERT` movimentação → `UPDATE` quantidade → `commit` → 201 com produto atualizado. `release()` no `finally`; `rollback` no `catch`.

### Erros
- Todo controller usa `try/catch`; `ER_DUP_ENTRY` no SKU/e-mail → 409; demais → 500 `{ erro: 'Erro interno do servidor' }` com o erro real só no `console.error`.
- `middlewares/erros.js`: rota não encontrada → 404; `MulterError`/tipo inválido → 400; JSON malformado → 400; resto → 500.

## 5. Autenticação e segurança

- Cadastro: nome 2–100, e-mail válido (normalizado para minúsculas), senha ≥ 6 caracteres; `bcrypt.hash(senha, 10)`; e-mail repetido → 409.
- Login: e-mail ou senha ausentes → 400; credenciais erradas → 401 com mensagem genérica "E-mail ou senha inválidos".
- Token: `jwt.sign({ id, nome, email }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN || '2h' })`.
- `exigirLogin`: mesmo padrão do PDF — `return res.status(401)` em todos os ramos, `try/catch` em `jwt.verify`, preenche `req.usuario`. Aplicado por rota (só escritas e `/auth/eu`).
- Dono: helper `buscarProdutoDoDono(id, usuarioId)` → 404 se não existe, 403 `"Apenas quem cadastrou pode alterar este produto"` se for de outro usuário.
- SQL 100% parametrizado com `?`; ordenação por mapa fechado.
- `cors({ origin: CORS_ORIGIN.split(',') })`.
- Upload: `multer.diskStorage`, nome `randomUUID()` + extensão, só `image/jpeg|png|webp`, limite 2 MB; servidos em `/uploads`. Ao trocar imagem ou excluir produto, o arquivo antigo é removido (falha ao remover é só logada).
- `express.json({ limit: '100kb' })`.
- Servidor recusa iniciar sem `JWT_SECRET` (mensagem clara no terminal).
- `.gitignore` criado antes do primeiro commit: `node_modules/`, `.env`, `.env.test`, chaves, `backend/uploads/*` (exceto `.gitkeep`), logs, `.playwright-mcp/`.

### `.env.example`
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

## 6. Frontend

Página única `index.html`, HTML semântico, Bootstrap 5.3 + Bootstrap Icons via CDN, JS em módulos ES (`<script type="module">`).

### Layout
- `<header>`: navbar com logo/nome "Estoque"; à direita, se logado: avatar com iniciais + nome + e-mail + botão **Sair**; senão: botão **Entrar**.
- `<main>`:
  - `section#resumo`: 4 cards — Produtos, Valor em estoque (R$, `Intl.NumberFormat('pt-BR')`), Estoque baixo, Vencendo/vencidos. Cards de alerta clicáveis aplicam o filtro `status`.
  - `section#filtros`: busca (debounce 300 ms), select Categoria, select Status, select Ordenar por, botão alternar asc/desc, botão **+ Novo produto** (só logado).
  - `section#lista`: grade responsiva (1 col celular, 2 tablet, 3–4 desktop). Card: imagem (ou `sem-imagem.svg`), nome, SKU, categoria, quantidade + unidade, preço, selos (Estoque baixo / Vence em N dias / Vencido), "por {dono}". Ações: Histórico (todos), Entrada/Saída (logado), Editar e Excluir (só dono).
- `<footer>`: nome do aluno, disciplina, ano.

### Modais
1. Login / Criar conta (abas).
2. Produto — mesmo formulário para criar e editar; quantidade desabilitada na edição com dica "use Entrada/Saída"; campo de imagem com pré-visualização.
3. Movimentação — tipo, quantidade, observação; mostra saldo atual.
4. Histórico — tabela data, tipo, quantidade, usuário, observação.
5. Confirmação de exclusão com o nome do produto.

### Comportamento
- Início: se há token, `GET /auth/eu`; 401 → limpa sessão e segue como visitante. Depois carrega categorias, resumo e lista.
- Carregando: cards *placeholder* + `aria-busy="true"`. Vazio: "Nenhum produto encontrado" + botão "Limpar filtros".
- Filtros montam query string com `URLSearchParams`.
- Salvar: validação no JS (mesmas regras da API) com `is-invalid`/`invalid-feedback` → POST/PUT → se houver arquivo, POST imagem → toast de sucesso → recarrega lista e resumo sem recarregar a página.
- Excluir: modal de confirmação → DELETE → recarrega.
- Movimentar: modal → POST → atualiza lista, resumo e (se aberto) histórico.
- `api.js` (`requisicao(caminho, { metodo, corpo, protegida })`): adiciona `Authorization: Bearer` quando há token; 400 com `detalhes` → devolve para o formulário marcar campos; 401 em rota protegida → limpa sessão, abre modal de login com aviso "Sua sessão expirou. Entre novamente."; 403/404/409/500 → toast com a mensagem da API; falha de rede → toast "Servidor indisponível".
- Elementos que exigem login usam uma classe utilitária e são escondidos/mostrados por uma única função `atualizarInterfaceSessao()`.

### Acessibilidade e qualidade
- `label for` em todos os campos; `alt` em imagens; `aria-label` em botões só com ícone; região de toasts `aria-live="polite"`; `:focus-visible` com contorno visível; selos com contraste AA.
- Arrow functions, funções pequenas por responsabilidade, sem `onclick` inline, delegação de eventos na lista, `map`/`filter`/`sort` para montar cards e opções.
- Identidade: azul petróleo como cor principal, âmbar para alertas, ícones `bi-box-seam` e afins.

## 7. Testes

- Backend: `node:test` + `supertest`, `npm test`.
- Banco separado `estoque_test`: `tests/preparar-banco.js` lê `banco.sql`, substitui o nome do banco e executa (com `multipleStatements`) antes da suíte — também prova que o `banco.sql` é funcional. Configuração via `.env.test` (exemplo versionado em `.env.test.example`).
- Casos:
  - Auth: registrar 201/400/409; login 200/400/401; `/auth/eu` sem token, token inválido e token expirado → 401.
  - Produtos: busca, filtro por categoria e status, ordenação asc/desc, ordenação inválida cai no padrão; GET id 200/404; POST 401/400/409/201 (dono vem do token mesmo com `usuario_id` no body; entrada inicial criada); PUT/DELETE 403 não-dono, 404 inexistente, 200/204 dono; resumo com valores esperados.
  - Movimentações: entrada soma; saída subtrai; saída > saldo → 409 e saldo intacto; quantidade ≤ 0 → 400; outro usuário logado → 201.
  - Upload: png válido 200; `.txt` 400; sem token 401.
  - Segurança: `busca=' OR 1=1 --` → 200 com lista vazia, sem erro.
- Frontend: verificação manual/Playwright do checklist da seção 8 do PDF em desktop e celular, incluindo 401 → login e formulário vazio.

## 8. README e entrega

README na raiz com: nome completo (Rodrigo Neves Rombaldi); tema e descrição; tecnologias; pré-requisitos; passo a passo (iniciar MySQL, `mysql -u root -p < backend/banco.sql`, copiar `.env.example` → `.env`, `npm install`, `npm run dev`, abrir `frontend/index.html` com Live Server); usuários de teste; tabela de endpoints com status; "Autenticação: JWT (Opção A)"; regras de negócio (dono, movimentações); como rodar os testes.

Histórico de commits incremental (um por etapa: estrutura → banco → servidor → auth → CRUD → resumo/categorias → movimentações → upload → testes → frontend em etapas → README). Push para o GitHub só quando o usuário pedir. Checklist final: clonar em pasta nova, seguir o README, confirmar ausência de `.env`, `key.json` e `node_modules` no repositório.

## 9. Fora do escopo

- CRUD de categorias pela interface.
- Recuperação de senha, papéis/perfis de administrador.
- Paginação (volume de dados da avaliação é pequeno).
- Deploy em nuvem.
