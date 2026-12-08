import { API_URL } from './config.js';
import { obterToken } from './sessao.js';

export class ErroApi extends Error {
  constructor(status, mensagem, detalhes = []) {
    super(mensagem);
    this.status = status;
    this.detalhes = detalhes;
  }
}

// Codifica cada parte do caminho (ex.: "exemplos/arroz.svg") sem transformar a "/" em %2F
export const urlImagem = (nome) => (nome
  ? `${API_URL}/uploads/${nome.split('/').map(encodeURIComponent).join('/')}`
  : 'img/sem-imagem.svg');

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
