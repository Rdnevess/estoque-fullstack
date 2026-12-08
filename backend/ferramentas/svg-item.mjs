// Imagem de referência 400×260: emoji grande sobre uma "prateleira" + etiqueta com o nome do item.
// Itens sem emoji usam um desenho simples de embalagem.
import { EMBALAGENS } from './catalogo.mjs';

const escaparXml = (texto) => String(texto)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const escurecer = (hex, fator = 0.7) => {
  const n = parseInt(hex.slice(1), 16);
  const canal = (deslocamento) => Math.round(((n >> deslocamento) & 255) * fator);
  return `#${[16, 8, 0].map((d) => canal(d).toString(16).padStart(2, '0')).join('')}`;
};

// Todos os desenhos apoiam a base em y = 166 (topo da prateleira)
const DESENHOS = {
  frasco: (cor, escuro) => `<rect x="188" y="52" width="24" height="18" rx="4" fill="${escuro}"/>
  <path d="M172 76 q28 -11 56 0 l6 17 v64 a9 9 0 0 1 -9 9 h-50 a9 9 0 0 1 -9 -9 v-64z" fill="${cor}"/>
  <rect x="176" y="104" width="48" height="36" rx="5" fill="#fff" opacity=".9"/>`,
  garrafa: (cor, escuro) => `<rect x="190" y="40" width="20" height="12" rx="3" fill="${escuro}"/>
  <path d="M192 52 h16 v18 q22 10 22 34 v53 a9 9 0 0 1 -9 9 h-42 a9 9 0 0 1 -9 -9 v-53 q0 -24 22 -34z" fill="${cor}"/>
  <rect x="174" y="110" width="52" height="30" rx="4" fill="#fff" opacity=".9"/>`,
  caixa: (cor, escuro) => `<rect x="140" y="70" width="120" height="96" rx="6" fill="${cor}"/>
  <rect x="140" y="70" width="120" height="18" rx="6" fill="${escuro}"/>
  <rect x="160" y="104" width="80" height="40" rx="5" fill="#fff" opacity=".9"/>`,
  pacote: (cor, escuro) => `<path d="M150 66 h100 l8 14 v77 a9 9 0 0 1 -9 9 h-98 a9 9 0 0 1 -9 -9 v-77z" fill="${cor}"/>
  <path d="M150 66 h100 l-6 -10 h-88z" fill="${escuro}"/>
  <rect x="158" y="98" width="84" height="44" rx="6" fill="#fff" opacity=".9"/>`,
  rolo: (cor, escuro) => `<ellipse cx="200" cy="150" rx="60" ry="16" fill="${escuro}"/>
  <rect x="140" y="86" width="120" height="64" fill="${cor}"/>
  <ellipse cx="200" cy="86" rx="60" ry="16" fill="${cor}"/>
  <ellipse cx="200" cy="86" rx="60" ry="16" fill="#fff" opacity=".45"/>
  <ellipse cx="200" cy="86" rx="16" ry="5" fill="${escuro}"/>`,
  lata: (cor, escuro) => `<rect x="160" y="80" width="80" height="80" fill="${cor}"/>
  <ellipse cx="200" cy="160" rx="40" ry="6" fill="${escuro}"/>
  <ellipse cx="200" cy="80" rx="40" ry="6" fill="#d9dde2"/>
  <rect x="160" y="100" width="80" height="34" fill="#fff" opacity=".9"/>`,
  saco: (cor, escuro) => `<path d="M160 74 q40 -12 80 0 q18 40 12 83 a9 9 0 0 1 -9 9 h-86 a9 9 0 0 1 -9 -9 q-6 -43 12 -83z" fill="${cor}"/>
  <rect x="186" y="60" width="28" height="14" rx="4" fill="${escuro}"/>
  <rect x="168" y="104" width="64" height="38" rx="6" fill="#fff" opacity=".9"/>`,
  pote: (cor, escuro) => `<path d="M150 92 h100 l-10 66 a9 9 0 0 1 -9 8 h-62 a9 9 0 0 1 -9 -8z" fill="${cor}"/>
  <rect x="144" y="80" width="112" height="14" rx="5" fill="${escuro}"/>
  <rect x="168" y="108" width="64" height="30" rx="5" fill="#fff" opacity=".9"/>`,
};

// Largura estimada ~0,58 em por caractere (negrito); a etiqueta tem 260 de largura útil ~236
const tamanhoFonte = (nome) => Math.max(12, Math.min(20, Math.floor(236 / (nome.length * 0.58))));

export const svgItem = (item, categoria) => {
  const desenho = EMBALAGENS.includes(item.visual)
    ? DESENHOS[item.visual](categoria.cor, escurecer(categoria.cor))
    : `<text x="200" y="150" font-size="112" text-anchor="middle" font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">${item.visual}</text>`;
  const nome = escaparXml(item.nome);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" width="400" height="260" role="img" aria-labelledby="t">
  <title id="t">${nome}</title>
  <rect width="400" height="260" fill="${categoria.fundo}"/>
  <rect y="168" width="400" height="14" fill="${categoria.prateleira}"/>
  <ellipse cx="200" cy="166" rx="66" ry="8" fill="#000" opacity=".12"/>
  ${desenho}
  <rect x="70" y="196" width="260" height="44" rx="10" fill="#fff" stroke="${categoria.cor}" stroke-width="3"/>
  <text x="200" y="225" font-family="'Segoe UI',Arial,sans-serif" font-size="${tamanhoFonte(item.nome)}" font-weight="700" fill="#2b2b2b" text-anchor="middle">${nome}</text>
</svg>
`;
};
