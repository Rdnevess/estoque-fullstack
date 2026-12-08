export const lerId = (valor) => {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
};

export const erroInterno = (res, erro) => {
  console.error(erro);
  return res.status(500).json({ erro: 'Erro interno do servidor' });
};
