// Gera os dados de exemplo do banco.sql a partir do catálogo (determinístico: mesma semente = mesmo resultado).
import { CATEGORIAS, ITENS, EMBALAGENS } from './catalogo.mjs';
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { svgItem, estiloMarca } from './svg-item.mjs';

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

export const arquivoImagem = (slugItem, nomeMarca) =>
  `${slugItem}-${semAcento(nomeMarca).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.svg`;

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
        imagem: `exemplos/${arquivoImagem(item.slug, marca.nome)}`,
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
  const imagens = new Set();
  for (const p of dados.produtos) {
    if (skus.has(p.sku)) problemas.push(`SKU repetido: ${p.sku}`);
    skus.add(p.sku);
    if (imagens.has(p.imagem)) problemas.push(`imagem repetida: ${p.imagem}`);
    imagens.add(p.imagem);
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
  for (const [indiceItem, item] of ITENS.entries()) {
    for (const [indiceMarca, textoMarca] of item.marcas.entries()) {
      const marca = lerMarca(textoMarca).nome;
      const arquivo = arquivoImagem(item.slug, marca);
      esperados.add(arquivo);
      await writeFile(path.join(PASTA_EXEMPLOS, arquivo), svgItem(item, marca, estiloMarca(indiceItem, indiceMarca)));
    }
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
