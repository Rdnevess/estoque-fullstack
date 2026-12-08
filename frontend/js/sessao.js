// sessao.js — só armazenamento; chamadas de login ficam em main.js
const CHAVE = 'estoque.sessao';

export const lerSessao = () => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE));
  } catch {
    return null;
  }
};
export const salvarSessao = (sessao) => localStorage.setItem(CHAVE, JSON.stringify(sessao));
export const limparSessao = () => localStorage.removeItem(CHAVE);
export const obterToken = () => lerSessao()?.token ?? null;
export const usuarioAtual = () => lerSessao()?.usuario ?? null;
