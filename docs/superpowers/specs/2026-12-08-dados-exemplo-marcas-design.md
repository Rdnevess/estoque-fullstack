# Dados de exemplo ampliados, marcas, paginação e imagens — Design

- **Data:** 2026-12-08
- **Base:** projeto descrito em `2026-12-08-controle-estoque-design.md` (já implementado na `main`).
- **Objetivo:** deixar o sistema com dados de exemplo fiéis a um almoxarifado real: ≥ 100 itens diferentes, cada um com 3 ou 4 marcas, cada item com uma imagem SVG de referência; introduzir o campo `marca` e paginação da listagem.

## 1. Escopo

Dentro:
1. Coluna `marca` em `produtos` (banco, API, validação, busca, ordenação, formulário, card, modais).
2. Paginação de `GET /produtos` (API + controles no frontend).
3. Catálogo + script gerador determinístico dos dados de exemplo e das SVGs.
4. Imagens de exemplo versionadas e servidas por `/uploads/exemplos/`.
5. Estratégia de testes com conjunto pequeno de dados separado (`tests/dados-teste.sql`).
6. README atualizado.

Fora: CRUD de categorias/marcas (marca é texto livre), upload em lote, mudança no visual geral além do necessário.

## 2. Catálogo e dados de exemplo

### Categorias (10, nesta ordem de id)
Alimentos, Bebidas, Laticínios e Frios, Hortifrúti, Higiene Pessoal, Limpeza, Escritório, Eletrônicos, Ferramentas, Descartáveis.

### Itens
- **≥ 100 itens** no total, ~10 por categoria.
- Cada item no catálogo (`backend/ferramentas/catalogo.mjs`) define: `slug` (para a imagem), `nome` (ex.: "Arroz branco 5kg"), `categoria`, `unidade` (`un|kg|L|cx|pct`), `preco` base (R$), `perecivel` + `validadeDias` típica (só perecíveis), `emoji` **ou** `embalagem` (desenho de reserva: `frasco|caixa|pacote|rolo|lata|garrafa|saco|pote`), e `marcas`: lista de **3 ou 4** marcas reais do mercado brasileiro, cada uma com `nivel` (`premium|padrao|popular`).
- Usuários: Ana Souza (`ana@estoque.com`, id 1), Bruno Lima (`bruno@estoque.com`, id 2), **Carla Mendes** (`carla@estoque.com`, id 3), **Diego Rocha** (`diego@estoque.com`, id 4) — todos com senha `senha123` (mesmo hash bcrypt já usado).

### Produtos (item × marca) — ~350–400
- **SKU:** `<PREFIXO_CATEGORIA>-<NNN>-<MARCA3>` (ex.: `ALI-001-CAM`), único, ≤ 30 caracteres, sem espaços, maiúsculo. Prefixos: ALI, BEB, LAT, HOR, HIG, LIM, ESC, ELE, FER, DES. `NNN` = número do item dentro da categoria; `MARCA3` = 3 primeiras letras da marca sem acento/espaço (desempate com dígito se colidir no mesmo item).
- **nome** = nome do item; **marca** = nome da marca.
- **preço** = base × fator do nível (premium 1,15 · padrão 1,00 · popular 0,90) × variação aleatória ±5%, arredondado a centavos.
- **quantidade / quantidade_minima** coerentes com a unidade (inteiros para `un|cx|pct`; até 3 casas para `kg|L`).
- **validade** só para perecíveis, expressa como `CURDATE() + INTERVAL n DAY` (n pode ser negativo).
- **Distribuição de alertas (aproximada):** ~10% com `quantidade <= quantidade_minima`; entre perecíveis, ~8% vencendo em até 30 dias e ~4% vencidos.
- **dono (`usuario_id`)** distribuído entre os 4 usuários.
- **fornecedor** e **localização** preenchidos a partir de listas por categoria; **descrição** curta gerada ("Arroz branco 5kg da marca Camil.").
- **imagem** = `exemplos/<slug>.svg` (compartilhada pelas marcas do item).

### Movimentações
- Cada produto: 1 entrada inicial ("Estoque inicial") + 0 a 3 movimentações extras (entradas e saídas, por usuários variados, observações realistas), com `criado_em` nos últimos 90 dias em ordem cronológica.
- **Invariante:** soma(entradas) − soma(saídas) = `quantidade` do produto; nenhuma saída deixa saldo negativo no ponto em que ocorre.

### Gerador
- `backend/ferramentas/gerar-dados-exemplo.mjs`, script npm `gerar-dados`.
- PRNG com **semente fixa** → saída idêntica a cada execução.
- Reescreve no `backend/banco.sql` **apenas** o bloco entre as linhas `-- INÍCIO DADOS GERADOS` e `-- FIM DADOS GERADOS` (DDL fora do bloco intacto) e regrava `backend/uploads/exemplos/*.svg` (remove SVGs órfãs da pasta).
- **Falha com erro e não grava nada** se: < 100 itens; item com marcas fora de 3–4; SKU duplicado ou > 30; item sem `emoji` nem `embalagem`; invariante de saldo violado; quantidade fracionada em unidade inteira.

## 3. Campo `marca`

- **Banco:** `marca VARCHAR(60) NOT NULL` após `nome`; `INDEX idx_produtos_marca (marca)`.
- **Validação (`validarProduto`, API e espelho no frontend):** obrigatória, 1–60 caracteres após `trim`; erro `{ campo: 'marca', mensagem: 'Informe a marca (até 60 caracteres)' }`.
- **POST/PUT** gravam `marca`.
- **Busca:** `busca` passa a usar `LIKE ?` em `nome`, `sku`, `fornecedor` e `marca`.
- **Ordenação:** `marca` entra no mapa fechado (`p.marca`).
- **Frontend:** campo "Marca *" após "Nome" no formulário (label, invalid-feedback); card mostra a marca sob o nome; opção "Marca" em "Ordenar por"; placeholder da busca "Nome, marca, SKU ou fornecedor"; títulos dos modais de histórico, movimentação e exclusão no formato "Nome — Marca".

## 4. Paginação

- `GET /produtos` aceita `pagina` (inteiro ≥ 1, padrão 1) e `limite` (inteiro 1–100, padrão 24). Inválido/fora da faixa → padrão (sem erro).
- SQL: mesma consulta filtrada com `ORDER BY … LIMIT ? OFFSET ?` (parametrizados) + `SELECT COUNT(*)` com o mesmo `WHERE`.
- **Resposta (sempre):** `{ itens: [...], total, pagina, limite, paginas }` onde `paginas = max(1, ceil(total/limite))`. Página além da última → `itens: []`, 200.
- `/produtos/resumo` inalterado (todos os produtos).
- **Frontend:**
  - `estado.filtros` ganha `pagina` (não incluída na comparação de "filtros padrão"); `limite` fixo 24.
  - Paginação Bootstrap abaixo da grade em `<nav aria-label="Paginação">`: «, primeira, janela de páginas ao redor da atual, "…", última, »; página atual com `aria-current="page"`; oculta quando `paginas === 1`.
  - Texto de contagem: "Mostrando A–B de N produtos" (ou "Nenhum produto encontrado.").
  - Alterar busca/filtro/ordenação → página 1. Trocar de página → recarrega e rola até `#lista`.
  - Após criar/editar/excluir/movimentar → recarrega a mesma página; se ela vier vazia e `pagina > 1`, carrega a anterior.
  - Proteção contra respostas fora de ordem continua valendo.

## 5. Imagens de exemplo

- Estilo (escolhido no companion visual, "opção 1"): canvas 400×260; fundo suave da cor da categoria; faixa de "prateleira" (y 168–182) em tom mais escuro; sombra elíptica sob o objeto; **emoji** grande (font-size ~112) centralizado acima da prateleira; **ou**, se o item não tiver emoji, o desenho da `embalagem` (estilo flat, cor do item/categoria); etiqueta branca arredondada com borda da cor da categoria contendo o nome do item.
- Texto escapado para XML; fonte `Segoe UI, Arial, sans-serif`; `role="img"` e `<title>` com o nome do item.
- Arquivos em `backend/uploads/exemplos/<slug>.svg`; `.gitignore` passa a ter `!backend/uploads/exemplos/` (e conteúdo).
- `urlImagem(nome)` no frontend codifica **cada segmento** (`nome.split('/').map(encodeURIComponent).join('/')`).
- Remover/substituir a imagem de um produto cujo `imagem` começa com `exemplos/` **não apaga** a SVG compartilhada (já garantido por `path.basename`; coberto por teste).

## 6. Testes

- `backend/tests/dados-teste.sql`: os 12 produtos, 2 usuários, 6 categorias e 16 movimentações atuais, agora com `marca`, `TRUNCATE`/`DELETE` prévio das tabelas e reset de `AUTO_INCREMENT`. Ids e valores iguais aos atuais (R$ 5.700,11; 4 baixo; 2 vencendo; 1 vencido) para preservar as asserções existentes.
- `prepararBanco()` executa `banco.sql` (prova que ele roda) **e depois** `dados-teste.sql`.
- Ajustes mecânicos: testes de listagem passam a ler `r.body.itens`.
- Testes novos:
  - marca: obrigatória (400 com campo `marca`), gravada no POST/PUT, busca por marca, `ordenar=marca`;
  - paginação: `limite`/`pagina`, `total`/`paginas`, página além do fim, valores inválidos → padrão, paginação + busca;
  - imagens: `GET /uploads/exemplos/<arquivo>` → 200 `image/svg+xml`; excluir produto com imagem `exemplos/...` não remove o arquivo;
  - `tests/dados-exemplo.test.js`: importa a função pura `gerarDados(catalogo)` exportada pelo gerador (devolve `{ categorias, usuarios, produtos, movimentacoes }` sem gravar nada) e verifica: ≥ 100 itens, 3–4 marcas por item, SKUs únicos e ≤ 30, saldos = histórico, unidades inteiras sem fração, toda `imagem` referenciada existe em `uploads/exemplos/`; e que o bloco gerado no `banco.sql` versionado é idêntico ao que `gerarDados` produz hoje (garante que o arquivo não ficou desatualizado);
  - gerador: duas chamadas de `gerarDados` produzem resultado idêntico (determinismo).
- Frontend: `validacao.test.js` ganha "marca obrigatória"; verificação no navegador (Playwright) de paginação, marca no card/form, imagens renderizando, busca por marca.

## 7. README

Atualizar: descrição (≥ 100 itens × marcas, imagens de referência), usuários de teste (4), tabela de endpoints (`pagina`, `limite`, `marca` na busca/ordenação, formato da resposta paginada), seção "Dados de exemplo" (como regenerar com `npm run gerar-dados`), estrutura de pastas (`ferramentas/`, `uploads/exemplos/`).

## 8. Entrega

Trabalho no branch `feat/dados-exemplo`, com commits incrementais em português (`feat(...)`, `test(...)`, `docs(...)`). Após a revisão final: merge na `main` e `git push` para `origin` (repositório público já existente) — o push é feito após confirmação do usuário. O banco local `estoque` é recriado a partir do novo `banco.sql` ao final (substitui os dados atuais, incluindo o produto de teste "Cafe Verde 500g").
