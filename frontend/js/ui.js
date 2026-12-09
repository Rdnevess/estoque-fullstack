import { urlImagem } from './api.js';
import { paginasVisiveis } from './paginacao.js';

const $ = (id) => document.getElementById(id);

export const el = {
  lista: $('lista'),
  contagem: $('contagem'),
  paginacao: $('paginacao'),
  toasts: $('toasts'),
  filtroBusca: $('filtro-busca'),
  filtroCategoria: $('filtro-categoria'),
  filtroStatus: $('filtro-status'),
  filtroOrdenar: $('filtro-ordenar'),
  btnOrdem: $('btn-ordem'),
  btnNovo: $('btn-novo'),
  btnEntrar: $('btn-entrar'),
  btnSair: $('btn-sair'),
  usuarioInfo: $('usuario-info'),
  usuarioAvatar: $('usuario-avatar'),
  usuarioNome: $('usuario-nome'),
  usuarioEmail: $('usuario-email'),
  resumoTotal: $('resumo-total'),
  resumoValor: $('resumo-valor'),
  resumoBaixo: $('resumo-baixo'),
  resumoValidade: $('resumo-validade'),
};

const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapar = (texto) => String(texto ?? '').replace(/[&<>"']/g, (c) => ENTIDADES[c]);

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatarMoeda = (valor) => moeda.format(valor ?? 0);

export const formatarQuantidade = (valor, unidade) =>
  `${Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${unidade}`;

export const formatarData = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');

const diasAte = (iso) => {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${iso}T00:00:00`) - hoje) / 86_400_000);
};

export const mostrarToast = (mensagem, tipo = 'success') => {
  const icones = { success: 'check-circle', danger: 'x-octagon', warning: 'exclamation-triangle', info: 'info-circle' };
  const repetido = [...el.toasts.querySelectorAll('.toast-body')].some((corpo) => corpo.textContent.trim() === mensagem);
  if (repetido) return;
  const toast = document.createElement('div');
  toast.className = `toast align-items-center text-bg-${tipo} border-0`;
  toast.setAttribute('role', tipo === 'danger' ? 'alert' : 'status');
  toast.innerHTML = `
    <div class="d-flex">
      <div class="toast-body"><i class="bi bi-${icones[tipo]} me-1" aria-hidden="true"></i>${escapar(mensagem)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Fechar"></button>
    </div>`;
  el.toasts.append(toast);
  toast.addEventListener('hidden.bs.toast', () => toast.remove());
  new bootstrap.Toast(toast, { delay: 5000 }).show();
};

export const renderResumo = (resumo) => {
  el.resumoTotal.textContent = resumo.total_produtos;
  el.resumoValor.textContent = formatarMoeda(resumo.valor_total);
  el.resumoBaixo.textContent = resumo.estoque_baixo;
  el.resumoValidade.textContent = `${resumo.vencendo} / ${resumo.vencidos}`;
};

export const renderCarregando = () => {
  renderPaginacao(null);
  el.lista.setAttribute('aria-busy', 'true');
  el.contagem.textContent = 'Carregando produtos…';
  descartarTooltipsDaLista();
  el.lista.innerHTML = Array.from({ length: 6 }, () => `
    <div class="col-12 col-sm-6 col-lg-4 col-xl-3" aria-hidden="true">
      <div class="card card-produto h-100 placeholder-glow">
        <div class="capa placeholder w-100"></div>
        <div class="card-body">
          <p class="placeholder col-8"></p><p class="placeholder col-5"></p><p class="placeholder col-6"></p>
        </div>
      </div>
    </div>`).join('');
};

const selos = (p) => {
  const lista = [];
  if (p.estoque_baixo) lista.push('<span class="badge selo-baixo">Estoque baixo</span>');
  if (p.vencimento === 'vencido') lista.push('<span class="badge selo-vencido">Vencido</span>');
  if (p.vencimento === 'vencendo') {
    const dias = diasAte(p.validade);
    const texto = dias === 0 ? 'Vence hoje' : `Vence em ${dias} dia${dias === 1 ? '' : 's'}`;
    lista.push(`<span class="badge selo-vencendo">${texto}</span>`);
  }
  return lista.join(' ');
};

export const nomeCompleto = (produto) => `${produto.nome} — ${produto.marca}`;

// Botão só com ícone: aria-label para leitores de tela + tooltip (legenda) ao passar o mouse ou focar
const botaoAcao = ({ acao, cor, icone, legenda, rotulo }) => `
  <button type="button" class="btn btn-sm btn-outline-${cor}" data-acao="${acao}"
          aria-label="${rotulo}" data-bs-toggle="tooltip" data-bs-title="${legenda}">
    <i class="bi bi-${icone}" aria-hidden="true"></i>
  </button>`;

const botoesAcao = (p, usuario) => {
  const nome = escapar(nomeCompleto(p));
  const botoes = [botaoAcao({ acao: 'historico', cor: 'secondary', icone: 'clock-history',
    legenda: 'Histórico', rotulo: `Histórico de ${nome}` })];
  if (usuario) {
    botoes.push(botaoAcao({ acao: 'movimentar', cor: 'primary', icone: 'arrow-left-right',
      legenda: 'Entrada / Saída', rotulo: `Entrada ou saída de ${nome}` }));
  }
  if (usuario?.id === p.usuario_id) {
    botoes.push(botaoAcao({ acao: 'editar', cor: 'primary', icone: 'pencil',
      legenda: 'Editar', rotulo: `Editar ${nome}` }));
    botoes.push(botaoAcao({ acao: 'excluir', cor: 'danger', icone: 'trash',
      legenda: 'Excluir', rotulo: `Excluir ${nome}` }));
  }
  return botoes.join('');
};

// Tooltips: uma instância delegada serve para todos os botões, inclusive os cards redesenhados
new bootstrap.Tooltip(document.body, { selector: '[data-bs-toggle="tooltip"]', trigger: 'hover focus' });

const instanciasTooltip = (raiz) => [...raiz.querySelectorAll('[data-bs-toggle="tooltip"]')]
  .map((botao) => bootstrap.Tooltip.getInstance(botao))
  .filter(Boolean);

const fecharTooltips = () => instanciasTooltip(document).forEach((t) => t.hide());

// Antes de redesenhar a lista, descarta os tooltips dos botões que vão sumir (evita balão "preso")
const descartarTooltipsDaLista = () => instanciasTooltip(el.lista).forEach((t) => t.dispose());

// Troca a legenda de um botão (ex.: ordem crescente/decrescente) descartando o tooltip antigo
export const atualizarLegenda = (botao, texto) => {
  bootstrap.Tooltip.getInstance(botao)?.dispose();
  botao.dataset.bsToggle = 'tooltip';
  botao.dataset.bsTitle = texto;
};

// Ao clicar num botão com legenda (ex.: abre um modal), esconde o balão
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-bs-toggle="tooltip"]')) fecharTooltips();
});

const cardProduto = (p, usuario) => `
  <div class="col-12 col-sm-6 col-lg-4 col-xl-3">
    <article class="card card-produto h-100 ${p.estoque_baixo ? 'alerta-baixo' : ''}" data-id="${p.id}">
      <img src="${urlImagem(p.imagem)}" class="card-img-top capa" alt="${p.imagem ? `Imagem de ${escapar(nomeCompleto(p))}` : ''}"
           loading="lazy">
      <div class="card-body d-flex flex-column gap-1">
        <div class="d-flex justify-content-between gap-2">
          <span class="sku">${escapar(p.sku)}</span>
          <span class="badge text-bg-light">${escapar(p.categoria_nome)}</span>
        </div>
        <h3 class="h6 mb-0">${escapar(p.nome)}</h3>
        <p class="mb-0 small text-body-secondary">${escapar(p.marca)}</p>
        <p class="mb-0"><strong>${formatarQuantidade(p.quantidade, p.unidade)}</strong>
          <span class="text-body-secondary small">(mín. ${formatarQuantidade(p.quantidade_minima, p.unidade)})</span></p>
        <p class="mb-0">${formatarMoeda(p.preco)} <span class="text-body-secondary small">· total ${formatarMoeda(p.valor_total)}</span></p>
        ${p.localizacao ? `<p class="mb-0 small"><i class="bi bi-geo-alt" aria-hidden="true"></i> ${escapar(p.localizacao)}</p>` : ''}
        <div class="d-flex flex-wrap gap-1">${selos(p)}</div>
        <p class="mt-auto mb-0 small text-body-secondary">por ${escapar(p.dono_nome)}</p>
      </div>
      <div class="card-footer bg-transparent d-flex gap-1 justify-content-end">${botoesAcao(p, usuario)}</div>
    </article>
  </div>`;

export const renderLista = (produtos, usuario, paginacao = null) => {
  el.lista.setAttribute('aria-busy', 'false');
  descartarTooltipsDaLista();
  if (!produtos.length) {
    el.contagem.textContent = 'Nenhum produto encontrado.';
    el.lista.innerHTML = `
      <div class="col-12">
        <div class="text-center bg-white rounded p-5">
          <i class="bi bi-inbox fs-1 text-body-secondary" aria-hidden="true"></i>
          <p class="mt-2 mb-3">Nenhum produto encontrado com esses filtros.</p>
          <button type="button" class="btn btn-outline-primary" data-acao="limpar-filtros">Limpar filtros</button>
        </div>
      </div>`;
    return;
  }
  el.contagem.textContent = paginacao
    ? `Mostrando ${(paginacao.pagina - 1) * paginacao.limite + 1}–${(paginacao.pagina - 1) * paginacao.limite + produtos.length} de ${paginacao.total} produto${paginacao.total === 1 ? '' : 's'}`
    : `${produtos.length} produto${produtos.length === 1 ? '' : 's'}`;
  el.lista.innerHTML = produtos.map((p) => cardProduto(p, usuario)).join('');
};

export const renderErroLista = () => {
  renderPaginacao(null);
  el.lista.setAttribute('aria-busy', 'false');
  descartarTooltipsDaLista();
  el.contagem.textContent = 'Não foi possível carregar os produtos.';
  el.lista.innerHTML = `
    <div class="col-12">
      <div class="text-center bg-white rounded p-5" role="alert">
        <i class="bi bi-wifi-off fs-1 text-body-secondary" aria-hidden="true"></i>
        <p class="mt-2 mb-3">Não foi possível carregar os produtos.</p>
        <button type="button" class="btn btn-outline-primary" data-acao="tentar-novamente">Tentar novamente</button>
      </div>
    </div>`;
};

const itemPagina = ({ rotulo, pagina, ativo = false, desabilitado = false, legenda }) => {
  if (desabilitado) {
    return `<li class="page-item disabled"><span class="page-link"><span aria-hidden="true">${rotulo}</span>${legenda ? `<span class="visually-hidden">${legenda}</span>` : ''}</span></li>`;
  }
  return `<li class="page-item${ativo ? ' active' : ''}">
      <button type="button" class="page-link" data-pagina="${pagina}" ${ativo ? 'aria-current="page"' : ''}
              ${legenda ? `aria-label="${legenda}"` : ''}>${rotulo}</button>
    </li>`;
};

export const renderPaginacao = (paginacao) => {
  if (!paginacao || paginacao.paginas <= 1) {
    el.paginacao.classList.add('d-none');
    el.paginacao.innerHTML = '';
    return;
  }
  const { pagina, paginas } = paginacao;
  const numeros = paginasVisiveis(pagina, paginas).map((p) => (p === '…'
    ? itemPagina({ rotulo: '…', desabilitado: true })
    : itemPagina({ rotulo: p, pagina: p, ativo: p === pagina, legenda: `Página ${p}` })));
  el.paginacao.innerHTML = `<ul class="pagination justify-content-center flex-wrap mb-0">
    ${itemPagina({ rotulo: '&laquo;', pagina: pagina - 1, desabilitado: pagina === 1, legenda: 'Página anterior' })}
    ${numeros.join('')}
    ${itemPagina({ rotulo: '&raquo;', pagina: pagina + 1, desabilitado: pagina === paginas, legenda: 'Próxima página' })}
  </ul>`;
  el.paginacao.classList.remove('d-none');
};

// Imagem que falhou ao carregar (arquivo apagado, API fora) vira placeholder — sem onerror inline
el.lista.addEventListener('error', (e) => {
  const imagem = e.target;
  if (imagem.tagName !== 'IMG' || imagem.dataset.falhou) return;
  imagem.dataset.falhou = '1';
  imagem.src = 'img/sem-imagem.svg';
  imagem.alt = '';
}, true); // evento 'error' não borbulha: escuta na fase de captura

export const preencherCategorias = (categorias) => {
  const opcoes = categorias.map((c) => `<option value="${c.id}">${escapar(c.nome)}</option>`).join('');
  el.filtroCategoria.innerHTML = `<option value="">Todas</option>${opcoes}`;
};

const iniciais = (nome) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

export const atualizarInterfaceSessao = (usuario) => {
  const logado = Boolean(usuario);
  document.querySelectorAll('.requer-login').forEach((elemento) => elemento.classList.toggle('d-none', !logado));
  el.btnEntrar.classList.toggle('d-none', logado);
  el.btnSair.classList.toggle('d-none', !logado);
  el.usuarioInfo.classList.toggle('d-none', !logado);
  el.usuarioInfo.classList.toggle('d-flex', logado);
  el.usuarioNome.textContent = usuario?.nome ?? '';
  el.usuarioEmail.textContent = usuario?.email ?? '';
  el.usuarioAvatar.textContent = usuario ? iniciais(usuario.nome) : '';
};

const formatarDataHora = (texto) => {
  const [data, hora = ''] = texto.split(' ');
  return `${formatarData(data)} ${hora.slice(0, 5)}`;
};

export const renderHistorico = (movimentacoes, unidade) => {
  const corpo = document.getElementById('historico-corpo');
  if (!movimentacoes.length) {
    corpo.innerHTML = '<p class="mb-0">Nenhuma movimentação registrada.</p>';
    return;
  }
  const linhas = movimentacoes.map((m) => `
    <tr>
      <td>${formatarDataHora(m.criado_em)}</td>
      <td>${m.tipo === 'entrada'
        ? '<span class="badge text-bg-success">Entrada</span>'
        : '<span class="badge text-bg-danger">Saída</span>'}</td>
      <td class="text-end">${m.tipo === 'entrada' ? '+' : '−'}${formatarQuantidade(m.quantidade, unidade)}</td>
      <td>${escapar(m.usuario_nome)}</td>
      <td>${escapar(m.observacao ?? '—')}</td>
    </tr>`).join('');
  corpo.innerHTML = `
    <div class="table-responsive">
      <table class="table table-sm align-middle">
        <caption class="visually-hidden">Movimentações do produto, mais recentes primeiro</caption>
        <thead><tr><th scope="col">Data</th><th scope="col">Tipo</th><th scope="col" class="text-end">Quantidade</th>
          <th scope="col">Usuário</th><th scope="col">Observação</th></tr></thead>
        <tbody>${linhas}</tbody>
      </table>
    </div>`;
};
