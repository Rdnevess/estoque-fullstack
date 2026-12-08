import { requisicao } from './api.js';
import { usuarioAtual, limparSessao, salvarSessao, obterToken } from './sessao.js';
import {
  el, mostrarToast, renderResumo, renderCarregando, renderLista, preencherCategorias, atualizarInterfaceSessao,
} from './ui.js';

export const estado = {
  filtros: { busca: '', categoria: '', status: '', ordenar: 'nome', ordem: 'asc' },
  produtos: [],
  categorias: [],
};

const modalLogin = new bootstrap.Modal(document.getElementById('modal-login'));
const formLogin = document.getElementById('form-login');
const formCadastro = document.getElementById('form-cadastro');
const avisoLogin = document.getElementById('login-aviso');

export const limparErrosCampos = (form) => {
  form.querySelectorAll('.is-invalid').forEach((campo) => campo.classList.remove('is-invalid'));
};

export const marcarErrosCampos = (form, detalhes) => {
  limparErrosCampos(form);
  detalhes.forEach(({ campo, mensagem }) => {
    const entrada = form.elements[campo];
    if (!entrada?.classList) return; // ignora grupos de rádio (RadioNodeList)
    entrada.classList.add('is-invalid');
    const feedback = entrada.closest('.mb-3, [class*="col"]')?.querySelector('.invalid-feedback');
    if (feedback) feedback.textContent = mensagem;
  });
  form.querySelector('.is-invalid')?.focus();
};

export const abrirLogin = (aviso = '') => {
  avisoLogin.textContent = aviso;
  avisoLogin.classList.toggle('d-none', !aviso);
  limparErrosCampos(formLogin);
  limparErrosCampos(formCadastro);
  modalLogin.show();
};

const montarQuery = () => {
  const parametros = new URLSearchParams(
    Object.entries(estado.filtros).filter(([, valor]) => valor !== ''),
  );
  return parametros.toString() ? `?${parametros}` : '';
};

export const tratarErro = (erro, formulario) => {
  if (erro.status === 400 && formulario && erro.detalhes.length) {
    marcarErrosCampos(formulario, erro.detalhes);
    mostrarToast(erro.message, 'warning');
    return;
  }
  if (erro.status === 401) {
    const estavaLogado = Boolean(obterToken());
    limparSessao();
    atualizarInterfaceSessao(null);
    renderLista(estado.produtos, null);
    document.querySelectorAll('.modal.show').forEach((m) => bootstrap.Modal.getInstance(m)?.hide());
    abrirLogin(estavaLogado ? 'Sua sessão expirou. Entre novamente.' : erro.message);
    return;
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

const iniciarSessao = (sessao, mensagem) => {
  salvarSessao(sessao);
  atualizarInterfaceSessao(sessao.usuario);
  modalLogin.hide();
  formLogin.reset();
  formCadastro.reset();
  mostrarToast(mensagem);
  renderLista(estado.produtos, sessao.usuario);
};

const validarObrigatorios = (form, campos) => {
  const detalhes = campos
    .filter(([nome]) => !form.elements[nome].value.trim())
    .map(([campo, rotulo]) => ({ campo, mensagem: `Informe ${rotulo}` }));
  if (detalhes.length) marcarErrosCampos(form, detalhes);
  return detalhes.length === 0;
};

const enviarLogin = async (e) => {
  e.preventDefault();
  if (!validarObrigatorios(formLogin, [['email', 'o e-mail'], ['senha', 'a senha']])) return;
  try {
    const sessao = await requisicao('/auth/login', {
      metodo: 'POST',
      corpo: { email: formLogin.elements.email.value.trim(), senha: formLogin.elements.senha.value },
    });
    iniciarSessao(sessao, `Bem-vindo(a), ${sessao.usuario.nome}!`);
  } catch (erro) {
    if (erro.status === 401) {
      marcarErrosCampos(formLogin, [{ campo: 'senha', mensagem: erro.message }]);
    } else {
      tratarErro(erro, formLogin);
    }
  }
};

const enviarCadastro = async (e) => {
  e.preventDefault();
  const senha = formCadastro.elements.senha.value;
  if (!validarObrigatorios(formCadastro, [['nome', 'seu nome'], ['email', 'o e-mail'], ['senha', 'uma senha']])) return;
  if (senha.length < 6) {
    marcarErrosCampos(formCadastro, [{ campo: 'senha', mensagem: 'A senha deve ter pelo menos 6 caracteres' }]);
    return;
  }
  try {
    const sessao = await requisicao('/auth/registrar', {
      metodo: 'POST',
      corpo: {
        nome: formCadastro.elements.nome.value.trim(),
        email: formCadastro.elements.email.value.trim(),
        senha,
      },
    });
    iniciarSessao(sessao, 'Conta criada com sucesso!');
  } catch (erro) {
    if (erro.status === 409) {
      marcarErrosCampos(formCadastro, [{ campo: 'email', mensagem: erro.message }]);
    } else {
      tratarErro(erro, formCadastro);
    }
  }
};

const sair = () => {
  limparSessao();
  atualizarInterfaceSessao(null);
  renderLista(estado.produtos, null);
  mostrarToast('Você saiu da conta.', 'info');
};

// Confere no servidor se o token salvo ainda vale
const validarSessaoSalva = async () => {
  if (!obterToken()) return;
  try {
    const usuario = await requisicao('/auth/eu', { protegida: true });
    salvarSessao({ token: obterToken(), usuario });
    atualizarInterfaceSessao(usuario);
  } catch (erro) {
    limparSessao();
    atualizarInterfaceSessao(null);
    if (erro.status !== 401) tratarErro(erro);
  }
};

const ligarSessao = () => {
  el.btnEntrar.addEventListener('click', () => abrirLogin());
  el.btnSair.addEventListener('click', sair);
  formLogin.addEventListener('submit', enviarLogin);
  formCadastro.addEventListener('submit', enviarCadastro);
};

const iniciar = async () => {
  atualizarInterfaceSessao(usuarioAtual());
  ligarFiltros();
  ligarSessao();
  sincronizarBotaoOrdem();
  await validarSessaoSalva();
  await carregarCategorias();
  await recarregar();
};

iniciar();
