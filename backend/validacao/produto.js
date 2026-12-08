const UNIDADES = ['un', 'kg', 'L', 'cx', 'pct'];
const UNIDADES_INTEIRAS = ['un', 'cx', 'pct'];
export const QUANTIDADE_MAXIMA = 9_999_999.999; // DECIMAL(10,3)
export const PRECO_MAXIMO = 99_999_999.99; // DECIMAL(10,2)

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
  } else if (valor > QUANTIDADE_MAXIMA) {
    erros.push({ campo, mensagem: `${rotulo} deve ser no máximo 9.999.999,999` });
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
    marca: texto(corpo.marca),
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
  if (!dados.marca || dados.marca.length > 60) {
    erros.push({ campo: 'marca', mensagem: 'Informe a marca (até 60 caracteres)' });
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
  } else if (dados.preco > PRECO_MAXIMO) {
    erros.push({ campo: 'preco', mensagem: 'Preço deve ser no máximo 99.999.999,99' });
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
