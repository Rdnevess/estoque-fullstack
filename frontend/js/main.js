import { requisicao } from './api.js';
import { validarProdutoForm, unidadeInteira } from './validacao.js';
import { lerFormularioProduto, preencherFormularioProduto } from './formulario.js';
import { usuarioAtual, limparSessao, salvarSessao, obterToken } from './sessao.js';
import {
  el, mostrarToast, renderResumo, renderCarregando, renderLista, renderErroLista, renderPaginacao, preencherCategorias, atualizarInterfaceSessao,
  renderHistorico, formatarQuantidade, atualizarLegenda, nomeCompleto,
} from './ui.js';

const FILTROS_PADRAO = { busca: '', categoria: '', status: '', ordenar: 'nome', ordem: 'asc' };
const LIMITE_POR_PAGINA = 24;

const estado = {
  filtros: { ...FILTROS_PADRAO },
  pagina: 1,
  paginacao: null,
  produtos: [],
  categorias: [],
};

const modalLogin = new bootstrap.Modal(document.getElementById('modal-login'));
const formLogin = document.getElementById('form-login');
const formCadastro = document.getElementById('form-cadastro');
const avisoLogin = document.getElementById('login-aviso');
const modalProduto = new bootstrap.Modal(document.getElementById('modal-produto'));
const formProduto = document.getElementById('form-produto');
const modalExcluir = new bootstrap.Modal(document.getElementById('modal-excluir'));
const modalMovimentar = new bootstrap.Modal(document.getElementById('modal-movimentar'));
const formMovimentar = document.getElementById('form-movimentar');
const modalHistorico = new bootstrap.Modal(document.getElementById('modal-historico'));
let produtoMovimentando = null;
let produtoEmEdicao = null;
let produtoParaExcluir = null;

const limparErrosCampos = (form) => {
  form.querySelectorAll('.is-invalid').forEach((campo) => campo.classList.remove('is-invalid'));
};

const marcarErrosCampos = (form, detalhes) => {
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

const abrirLogin = (aviso = '') => {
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
  parametros.set('pagina', estado.pagina);
  parametros.set('limite', LIMITE_POR_PAGINA);
  return `?${parametros}`;
};

const tratarErro = (erro, formulario) => {
  if (erro.status === 400 && formulario && erro.detalhes.length) {
    marcarErrosCampos(formulario, erro.detalhes);
    mostrarToast(erro.message, 'warning');
    return;
  }
  if (erro.status === 401) {
    const estavaLogado = Boolean(obterToken());
    limparSessao();
    atualizarInterfaceSessao(null);
    renderLista(estado.produtos, null, estado.paginacao);
    document.querySelectorAll('.modal.show').forEach((m) => bootstrap.Modal.getInstance(m)?.hide());
    abrirLogin(estavaLogado ? 'Sua sessão expirou. Entre novamente.' : erro.message);
    return;
  }
  mostrarToast(erro.message, erro.status === 0 || erro.status >= 500 ? 'danger' : 'warning');
};

let ultimaRequisicaoLista = 0;

const carregarLista = async () => {
  const numero = ++ultimaRequisicaoLista;
  renderCarregando();
  try {
    const resposta = await requisicao(`/produtos${montarQuery()}`);
    if (numero !== ultimaRequisicaoLista) return; // resposta antiga: já existe uma busca mais nova
    if (!resposta.itens.length && estado.pagina > 1 && resposta.total > 0 && resposta.paginas < estado.pagina) {
      estado.pagina = resposta.paginas; // a página ficou vazia (ex.: excluiu o último item dela)
      await carregarLista();
      return;
    }
    estado.produtos = resposta.itens;
    estado.paginacao = resposta;
    renderLista(estado.produtos, usuarioAtual(), estado.paginacao);
    renderPaginacao(estado.paginacao);
  } catch (erro) {
    if (numero !== ultimaRequisicaoLista) return;
    estado.produtos = [];
    estado.paginacao = null;
    renderErroLista();
    tratarErro(erro);
  }
};

const carregarResumo = async () => {
  try {
    renderResumo(await requisicao('/produtos/resumo'));
  } catch (erro) {
    tratarErro(erro);
  }
};

const recarregar = () => Promise.all([carregarLista(), carregarResumo()]);

const debounce = (funcao, espera = 300) => {
  let temporizador;
  return (...args) => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => funcao(...args), espera);
  };
};

const atualizarFiltro = (campo, valor) => {
  estado.filtros[campo] = valor;
  estado.pagina = 1;
  carregarLista();
};

const sincronizarBotaoOrdem = () => {
  const crescente = estado.filtros.ordem === 'asc';
  el.btnOrdem.dataset.ordem = estado.filtros.ordem;
  el.btnOrdem.innerHTML = `<i class="bi bi-sort-${crescente ? 'down-alt' : 'up'}" aria-hidden="true"></i>`;
  el.btnOrdem.setAttribute('aria-label', `Ordem ${crescente ? 'crescente' : 'decrescente'}. Clique para inverter`);
  atualizarLegenda(el.btnOrdem, `Ordem ${crescente ? 'crescente' : 'decrescente'}`);
};

const sincronizarCardsAlerta = () => {
  document.querySelectorAll('.card-alerta').forEach((card) => {
    card.setAttribute('aria-pressed', String(card.dataset.status === estado.filtros.status));
  });
};

const limparFiltros = () => {
  estado.filtros = { ...FILTROS_PADRAO };
  estado.pagina = 1;
  el.filtroBusca.value = '';
  el.filtroCategoria.value = '';
  el.filtroStatus.value = '';
  el.filtroOrdenar.value = 'nome';
  sincronizarBotaoOrdem();
  sincronizarCardsAlerta();
  carregarLista();
};

// Se a API estava fora na abertura, as categorias também não carregaram
const tentarNovamente = async () => {
  if (!estado.categorias.length) await carregarCategorias();
  recarregar();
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
    estado.pagina = 1;
    carregarLista();
  });
  document.querySelectorAll('.card-alerta').forEach((card) => {
    card.addEventListener('click', () => {
      const status = estado.filtros.status === card.dataset.status ? '' : card.dataset.status;
      el.filtroStatus.value = status;
      estado.filtros.status = status;
      sincronizarCardsAlerta();
      estado.pagina = 1;
      carregarLista();
    });
  });
  el.lista.addEventListener('click', (e) => {
    if (e.target.closest('[data-acao="limpar-filtros"]')) limparFiltros();
    if (e.target.closest('[data-acao="tentar-novamente"]')) tentarNovamente();
  });
  el.paginacao.addEventListener('click', async (e) => {
    const botao = e.target.closest('[data-pagina]');
    if (!botao) return;
    estado.pagina = Number(botao.dataset.pagina);
    await carregarLista();
    el.contagem.focus({ preventScroll: true }); // a navegação foi redesenhada: devolve o foco ao topo da lista
    el.contagem.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
  renderLista(estado.produtos, sessao.usuario, estado.paginacao);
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
  renderLista(estado.produtos, null, estado.paginacao);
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
    if (erro.status === 401) {
      limparSessao();
      atualizarInterfaceSessao(null);
    } else {
      tratarErro(erro); // falha de rede ou 5xx: mantém a sessão salva
    }
  }
};

const ligarSessao = () => {
  el.btnEntrar.addEventListener('click', () => abrirLogin());
  el.btnSair.addEventListener('click', sair);
  formLogin.addEventListener('submit', enviarLogin);
  formCadastro.addEventListener('submit', enviarCadastro);
};

const buscarNoEstado = (id) => estado.produtos.find((p) => p.id === id);

const abrirFormularioProduto = (produto = null) => {
  produtoEmEdicao = produto;
  limparErrosCampos(formProduto);
  preencherFormularioProduto(formProduto, produto, estado.categorias);
  document.getElementById('titulo-produto').textContent = produto ? `Editar ${nomeCompleto(produto)}` : 'Novo produto';
  document.getElementById('btn-salvar-produto').textContent = produto ? 'Salvar alterações' : 'Cadastrar';
  modalProduto.show();
};

const enviarImagemSeHouver = async (id) => {
  const arquivo = formProduto.elements.imagem.files[0];
  if (!arquivo) return;
  const dados = new FormData();
  dados.append('imagem', arquivo);
  await requisicao(`/produtos/${id}/imagem`, { metodo: 'POST', corpo: dados, protegida: true });
};

const salvarProduto = async (e) => {
  e.preventDefault();
  const dados = lerFormularioProduto(formProduto);
  const edicao = Boolean(produtoEmEdicao);
  const arquivo = formProduto.elements.imagem.files[0];

  const erros = validarProdutoForm(dados, { edicao });
  if (arquivo && arquivo.size > 2 * 1024 * 1024) {
    erros.push({ campo: 'imagem', mensagem: 'A imagem deve ter no máximo 2 MB' });
  }
  if (erros.length) {
    marcarErrosCampos(formProduto, erros);
    return;
  }

  const botao = document.getElementById('btn-salvar-produto');
  botao.disabled = true;
  try {
    const salvo = await requisicao(edicao ? `/produtos/${produtoEmEdicao.id}` : '/produtos', {
      metodo: edicao ? 'PUT' : 'POST',
      corpo: dados,
      protegida: true,
    });
    try {
      await enviarImagemSeHouver(salvo.id);
    } catch (erroImagem) {
      mostrarToast(`Produto salvo, mas a imagem não foi enviada: ${erroImagem.message}`, 'warning');
    }
    modalProduto.hide();
    mostrarToast(edicao ? 'Produto atualizado.' : 'Produto cadastrado.');
    await recarregar();
  } catch (erro) {
    if (erro.status === 409) {
      marcarErrosCampos(formProduto, [{ campo: 'sku', mensagem: erro.message }]);
    } else {
      tratarErro(erro, formProduto);
    }
  } finally {
    botao.disabled = false;
  }
};

const confirmarExclusao = (produto) => {
  produtoParaExcluir = produto;
  document.getElementById('excluir-nome').textContent = nomeCompleto(produto);
  modalExcluir.show();
};

const excluirConfirmado = async () => {
  const botao = document.getElementById('btn-confirmar-exclusao');
  botao.disabled = true;
  try {
    await requisicao(`/produtos/${produtoParaExcluir.id}`, { metodo: 'DELETE', protegida: true });
    modalExcluir.hide();
    mostrarToast('Produto excluído.');
    await recarregar();
  } catch (erro) {
    modalExcluir.hide();
    if (erro.status === 404) await recarregar(); // já foi excluído: tira o card antigo da tela
    tratarErro(erro);
  } finally {
    botao.disabled = false;
  }
};

const mostrarPrevia = () => {
  const arquivo = formProduto.elements.imagem.files[0];
  const previa = document.getElementById('previa-imagem');
  if (arquivo) {
    previa.src = URL.createObjectURL(arquivo);
    previa.alt = 'Pré-visualização da nova imagem';
  }
};

const abrirHistorico = async (produto) => {
  document.getElementById('titulo-historico').textContent = `Histórico: ${nomeCompleto(produto)}`;
  document.getElementById('historico-corpo').innerHTML =
    '<div class="text-center py-4"><div class="spinner-border" role="status"><span class="visually-hidden">Carregando…</span></div></div>';
  modalHistorico.show();
  try {
    renderHistorico(await requisicao(`/produtos/${produto.id}/movimentacoes`), produto.unidade);
  } catch (erro) {
    modalHistorico.hide();
    tratarErro(erro);
  }
};

const mostrarSaldoAtual = (produto) => {
  document.getElementById('movimentar-saldo').textContent = formatarQuantidade(produto.quantidade, produto.unidade);
};

const abrirMovimentacao = (produto) => {
  produtoMovimentando = produto;
  formMovimentar.reset();
  limparErrosCampos(formMovimentar);
  document.getElementById('titulo-movimentar').textContent = `Movimentar: ${nomeCompleto(produto)}`;
  mostrarSaldoAtual(produto);
  formMovimentar.elements.quantidade.step = unidadeInteira(produto.unidade) ? '1' : 'any';
  modalMovimentar.show();
};

const registrarMovimentacao = async (e) => {
  e.preventDefault();
  const tipo = formMovimentar.elements.tipo.value;
  const quantidade = Number(formMovimentar.elements.quantidade.value);
  const observacao = formMovimentar.elements.observacao.value.trim();
  const { unidade, quantidade: saldo } = produtoMovimentando;

  let mensagem = '';
  if (!quantidade || quantidade <= 0) mensagem = 'Informe uma quantidade maior que zero';
  else if (unidadeInteira(unidade) && !Number.isInteger(quantidade)) mensagem = 'Use um número inteiro';
  else if (tipo === 'saida' && quantidade > saldo) mensagem = `Saída maior que o saldo (${formatarQuantidade(saldo, unidade)})`;
  if (mensagem) {
    marcarErrosCampos(formMovimentar, [{ campo: 'quantidade', mensagem }]);
    return;
  }

  try {
    await requisicao(`/produtos/${produtoMovimentando.id}/movimentacoes`, {
      metodo: 'POST',
      corpo: { tipo, quantidade, observacao },
      protegida: true,
    });
    modalMovimentar.hide();
    mostrarToast(`${tipo === 'entrada' ? 'Entrada' : 'Saída'} registrada.`);
    await recarregar();
  } catch (erro) {
    if (erro.status === 409) {
      await recarregar();
      produtoMovimentando = buscarNoEstado(produtoMovimentando.id) ?? produtoMovimentando;
      mostrarSaldoAtual(produtoMovimentando);
      marcarErrosCampos(formMovimentar, [{ campo: 'quantidade', mensagem: erro.message }]);
    } else {
      tratarErro(erro, formMovimentar);
    }
  }
};

const acoesCard = {
  editar: (produto) => abrirFormularioProduto(produto),
  excluir: (produto) => confirmarExclusao(produto),
  historico: (produto) => abrirHistorico(produto),
  movimentar: (produto) => abrirMovimentacao(produto),
};

const ligarProdutos = () => {
  el.btnNovo.addEventListener('click', () => abrirFormularioProduto());
  formProduto.addEventListener('submit', salvarProduto);
  formMovimentar.addEventListener('submit', registrarMovimentacao);
  formProduto.elements.imagem.addEventListener('change', mostrarPrevia);
  document.getElementById('btn-confirmar-exclusao').addEventListener('click', excluirConfirmado);
  el.lista.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-acao]');
    const card = e.target.closest('[data-id]');
    if (!botao || !card) return;
    const produto = buscarNoEstado(Number(card.dataset.id));
    acoesCard[botao.dataset.acao]?.(produto);
  });
};

const iniciar = async () => {
  atualizarInterfaceSessao(usuarioAtual());
  ligarFiltros();
  ligarSessao();
  ligarProdutos();
  sincronizarBotaoOrdem();
  await validarSessaoSalva();
  await carregarCategorias();
  await recarregar();
};

iniciar();
