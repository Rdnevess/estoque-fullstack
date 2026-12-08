import { urlImagem } from './api.js';
import { escapar, nomeCompleto } from './ui.js';

const CAMPOS = ['sku', 'nome', 'marca', 'descricao', 'categoria_id', 'unidade', 'quantidade', 'quantidade_minima',
  'preco', 'fornecedor', 'localizacao', 'validade'];

export const lerFormularioProduto = (form) =>
  Object.fromEntries(CAMPOS.map((campo) => [campo, form.elements[campo].value.trim()]));

export const preencherFormularioProduto = (form, produto, categorias) => {
  form.reset();
  form.elements.categoria_id.innerHTML = '<option value="">Selecione…</option>'
    + categorias.map((c) => `<option value="${c.id}">${escapar(c.nome)}</option>`).join('');

  const edicao = Boolean(produto);
  CAMPOS.forEach((campo) => {
    form.elements[campo].value = edicao ? (produto[campo] ?? '') : '';
  });
  if (!edicao) {
    form.elements.unidade.value = 'un';
    form.elements.quantidade_minima.value = '0';
  }
  form.elements.quantidade.disabled = edicao;
  form.querySelector('#dica-quantidade').classList.toggle('d-none', !edicao);

  const previa = form.querySelector('#previa-imagem');
  previa.src = urlImagem(produto?.imagem);
  previa.alt = produto?.imagem ? `Foto atual de ${nomeCompleto(produto)}` : '';
};
