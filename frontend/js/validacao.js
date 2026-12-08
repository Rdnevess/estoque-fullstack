const INTEIRAS = ['un', 'cx', 'pct'];
const QUANTIDADE_MAXIMA = 9_999_999.999; // DECIMAL(10,3) no banco
const PRECO_MAXIMO = 99_999_999.99; // DECIMAL(10,2) no banco

export const unidadeInteira = (unidade) => INTEIRAS.includes(unidade);

const numero = (valor) => (String(valor ?? '').trim() === '' ? null : Number(valor));

const quantidadeInvalida = (valor, unidade, rotulo, campo) => {
  if (valor === null || Number.isNaN(valor) || valor < 0) {
    return { campo, mensagem: `${rotulo} deve ser um número maior ou igual a zero` };
  }
  if (valor > QUANTIDADE_MAXIMA) {
    return { campo, mensagem: `${rotulo} deve ser no máximo 9.999.999,999` };
  }
  if (unidadeInteira(unidade) && !Number.isInteger(valor)) {
    return { campo, mensagem: `${rotulo} deve ser inteiro para a unidade "${unidade}"` };
  }
  return null;
};

export const validarProdutoForm = (dados, { edicao = false } = {}) => {
  const sku = String(dados.sku ?? '').trim();
  const nome = String(dados.nome ?? '').trim();
  const marca = String(dados.marca ?? '').trim();
  const preco = numero(dados.preco);

  const erros = [
    (!sku || /\s/.test(sku) || sku.length > 30)
      && { campo: 'sku', mensagem: 'Informe um código de até 30 caracteres, sem espaços' },
    (nome.length < 2 || nome.length > 120) && { campo: 'nome', mensagem: 'Informe um nome entre 2 e 120 caracteres' },
    (!marca || marca.length > 60) && { campo: 'marca', mensagem: 'Informe a marca (até 60 caracteres)' },
    !dados.categoria_id && { campo: 'categoria_id', mensagem: 'Selecione uma categoria' },
    !edicao && quantidadeInvalida(numero(dados.quantidade), dados.unidade, 'Quantidade', 'quantidade'),
    quantidadeInvalida(numero(dados.quantidade_minima) ?? 0, dados.unidade, 'Estoque mínimo', 'quantidade_minima'),
    (preco === null || Number.isNaN(preco) || preco < 0)
      && { campo: 'preco', mensagem: 'Preço deve ser um número maior ou igual a zero' },
    preco > PRECO_MAXIMO && { campo: 'preco', mensagem: 'Preço deve ser no máximo 99.999.999,99' },
  ];
  return erros.filter(Boolean);
};
