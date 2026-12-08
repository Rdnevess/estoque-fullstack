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
