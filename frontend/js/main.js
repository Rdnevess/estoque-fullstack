import { requisicao } from './api.js';
import { usuarioAtual, limparSessao } from './sessao.js';
import {
  el, mostrarToast, renderResumo, renderCarregando, renderLista, preencherCategorias, atualizarInterfaceSessao,
} from './ui.js';

export const estado = {
  filtros: { busca: '', categoria: '', status: '', ordenar: 'nome', ordem: 'asc' },
  produtos: [],
  categorias: [],
};

const montarQuery = () => {
  const parametros = new URLSearchParams(
    Object.entries(estado.filtros).filter(([, valor]) => valor !== ''),
  );
  return parametros.toString() ? `?${parametros}` : '';
};

export const tratarErro = (erro) => {
  if (erro.status === 401) {
    limparSessao();
    atualizarInterfaceSessao(null);
    renderLista(estado.produtos, null);
  }
  mostrarToast(erro.message, erro.status === 0 || erro.status >= 500 ? 'danger' : 'warning');
};

export const carregarLista = async () => {
  renderCarregando();
  try {
    estado.produtos = await requisicao(`/produtos${montarQuery()}`);
    renderLista(estado.produtos, usuarioAtual());
  } catch (erro) {
    estado.produtos = [];
    renderLista([], usuarioAtual());
    tratarErro(erro);
  }
};

export const carregarResumo = async () => {
  try {
    renderResumo(await requisicao('/produtos/resumo'));
  } catch (erro) {
    tratarErro(erro);
  }
};

export const recarregar = () => Promise.all([carregarLista(), carregarResumo()]);

const debounce = (funcao, espera = 300) => {
  let temporizador;
  return (...args) => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => funcao(...args), espera);
  };
};

const atualizarFiltro = (campo, valor) => {
  estado.filtros[campo] = valor;
  carregarLista();
};

const sincronizarBotaoOrdem = () => {
  const crescente = estado.filtros.ordem === 'asc';
  el.btnOrdem.dataset.ordem = estado.filtros.ordem;
  el.btnOrdem.innerHTML = `<i class="bi bi-sort-${crescente ? 'down-alt' : 'up'}" aria-hidden="true"></i>`;
  el.btnOrdem.setAttribute('aria-label', `Ordem ${crescente ? 'crescente' : 'decrescente'}. Clique para inverter`);
};

const sincronizarCardsAlerta = () => {
  document.querySelectorAll('.card-alerta').forEach((card) => {
    card.setAttribute('aria-pressed', String(card.dataset.status === estado.filtros.status));
  });
};

const limparFiltros = () => {
  estado.filtros = { busca: '', categoria: '', status: '', ordenar: 'nome', ordem: 'asc' };
  el.filtroBusca.value = '';
  el.filtroCategoria.value = '';
  el.filtroStatus.value = '';
  el.filtroOrdenar.value = 'nome';
  sincronizarBotaoOrdem();
  sincronizarCardsAlerta();
  carregarLista();
};

const ligarFiltros = () => {
  document.getElementById('form-filtros').addEventListener('submit', (e) => e.preventDefault());
  el.filtroBusca.addEventListener('input', debounce((e) => atualizarFiltro('busca', e.target.value.trim())));
  el.filtroCategoria.addEventListener('change', (e) => atualizarFiltro('categoria', e.target.value));
  el.filtroStatus.addEventListener('change', (e) => {
    sincronizarCardsAlerta();
    atualizarFiltro('status', e.target.value);
  });
  el.filtroOrdenar.addEventListener('change', (e) => atualizarFiltro('ordenar', e.target.value));
  el.btnOrdem.addEventListener('click', () => {
    estado.filtros.ordem = estado.filtros.ordem === 'asc' ? 'desc' : 'asc';
    sincronizarBotaoOrdem();
    carregarLista();
  });
  document.querySelectorAll('.card-alerta').forEach((card) => {
    card.addEventListener('click', () => {
      const status = estado.filtros.status === card.dataset.status ? '' : card.dataset.status;
      el.filtroStatus.value = status;
      estado.filtros.status = status;
      sincronizarCardsAlerta();
      carregarLista();
    });
  });
  el.lista.addEventListener('click', (e) => {
    if (e.target.closest('[data-acao="limpar-filtros"]')) limparFiltros();
  });
};

const carregarCategorias = async () => {
  try {
    estado.categorias = await requisicao('/categorias');
    preencherCategorias(estado.categorias);
  } catch (erro) {
    tratarErro(erro);
  }
};

const iniciar = async () => {
  atualizarInterfaceSessao(usuarioAtual());
  ligarFiltros();
  sincronizarBotaoOrdem();
  await carregarCategorias();
  await recarregar();
};

iniciar();
