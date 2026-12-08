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
- Os dados de exemplo trazem **108 itens** de 10 categorias, cada um em **3 ou 4 marcas** (367 produtos), com imagem de referência, alertas de estoque baixo/validade e histórico de movimentações.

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
   git clone https://github.com/Rdnevess/estoque-fullstack.git
   cd estoque-fullstack
   ```
2. **Criar o banco** (cria o banco `estoque` com tabelas e dados de exemplo)
   ```bash
   mysql -u root -p < backend/banco.sql
   ```
   No Windows, o `<` não funciona no PowerShell. Use uma destas alternativas:
   - PowerShell: `Get-Content backend/banco.sql | mysql -u root -p`
   - cmd: `mysql -u root -p < backend\banco.sql`
   - MySQL Workbench: File → Open SQL Script → escolha `backend/banco.sql` → Execute

   Se o comando `mysql` não for reconhecido, use o caminho completo, por exemplo `"C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe"`.

   **Atenção:** o script executa `DROP DATABASE IF EXISTS estoque`, ou seja, recria o banco do zero (dados anteriores são apagados).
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
| Carla Mendes | carla@estoque.com | senha123 |
| Diego Rocha | diego@estoque.com | senha123 |

Também é possível criar uma conta pela aba **Criar conta**.

## Endpoints da API

🔒 = exige `Authorization: Bearer <token>`.

| Método | Rota | Descrição | Status |
|---|---|---|---|
| POST | `/auth/registrar` | Cria conta `{ nome, email, senha }` → `{ token, usuario }` | 201, 400, 409 |
| POST | `/auth/login` | `{ email, senha }` → `{ token, usuario }` | 200, 400, 401 |
| GET | `/auth/eu` 🔒 | Dados do usuário do token | 200, 401 |
| GET | `/categorias` | Lista categorias (somente leitura) | 200 |
| GET | `/produtos?busca=&categoria=&status=&ordenar=&ordem=&pagina=&limite=` | Lista com busca (nome, **marca**, SKU e fornecedor), filtros (`status`: `baixo`, `vencendo`, `vencido`) e ordenação (`ordenar`: `nome`, `marca`, `quantidade`, `preco`, `validade`, `criado_em`; `ordem`: `asc`/`desc`) feitas no SQL; paginação com `pagina` (padrão 1) e `limite` (padrão 24, máx. 100); resposta `{ itens, total, pagina, limite, paginas }` | 200 |
| GET | `/produtos/resumo` | Totais do painel | 200 |
| GET | `/produtos/:id` | Um produto | 200, 404 |
| POST | `/produtos` 🔒 | Cria (dono = usuário do token; gera entrada inicial; **`marca` obrigatória**) | 201, 400, 401, 409 |
| PUT | `/produtos/:id` 🔒 | Atualiza (exceto quantidade; **`marca` obrigatória**) — só o dono | 200, 400, 401, 403, 404, 409 |
| DELETE | `/produtos/:id` 🔒 | Remove — só o dono | 204, 401, 403, 404 |
| POST | `/produtos/:id/imagem` 🔒 | Upload `multipart/form-data` campo `imagem` (JPG/PNG/WEBP, até 2 MB) — só o dono | 200, 400, 401, 403, 404 |
| GET | `/produtos/:id/movimentacoes` | Histórico do produto | 200, 404 |
| POST | `/produtos/:id/movimentacoes` 🔒 | `{ tipo: 'entrada'\|'saida', quantidade, observacao? }` — qualquer usuário logado | 201, 400, 401, 404, 409 |

As imagens enviadas ficam em `backend/uploads/` e são servidas em `/uploads/<arquivo>`.

Erros sempre em JSON: `{ "erro": "mensagem" }` (validação: `+ "detalhes": [{ "campo", "mensagem" }]`).

## Banco de dados

`backend/banco.sql` cria 4 tabelas relacionadas:

- `usuarios` — dono dos produtos e autor das movimentações;
- `categorias`;
- `produtos` — `usuario_id → usuarios.id`, `categoria_id → categorias.id`;
- `movimentacoes` — `produto_id → produtos.id` (cascade), `usuario_id → usuarios.id`.

## Dados de exemplo

O bloco de dados do `backend/banco.sql` e as imagens em `backend/uploads/exemplos/` são **gerados** a partir de `backend/ferramentas/catalogo.mjs`:

```bash
cd backend
npm run gerar-dados
```

O gerador é determinístico (sempre produz o mesmo resultado) e se recusa a gravar se encontrar dados inconsistentes (SKU repetido, saldo que não bate com o histórico etc.). Os testes automatizados usam um conjunto pequeno e fixo (`backend/tests/dados-teste.sql`), carregado depois do `banco.sql`.

## Testes automatizados

```bash
cd backend
cp .env.test.example .env.test   # preencha DB_PASSWORD (usa o banco estoque_test, recriado a cada execução)
npm test
```

E os testes do frontend (validação do formulário e paginação), na raiz:

```bash
node --test frontend/tests/*.test.js
```

## Estrutura

```
frontend/  index.html · css/ · img/ · js/ (config, api, sessao, ui, validacao, paginacao, formulario, main) · tests/
backend/   server.js · app.js · banco.sql · db/ · middlewares/ · routes/ · controllers/ · validacao/ · util/ · ferramentas/ · uploads/ · uploads/exemplos/ · tests/
```

## Segurança

- Consultas SQL sempre parametrizadas (`?`); a ordenação usa uma lista fechada de colunas.
- Segredos apenas no `.env` (fora do Git); `.env.example` versionado sem valores reais.
- Senhas com hash bcrypt; CORS restrito à origem do frontend.
- Uploads com nome aleatório, apenas imagens, até 2 MB.
