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
