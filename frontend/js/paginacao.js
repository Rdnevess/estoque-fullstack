// Páginas a mostrar: primeira, última e até 2 vizinhas da atual; "…" marca os saltos
export const paginasVisiveis = (atual, total) => {
  const paginas = new Set([1, total]);
  for (let p = atual - 2; p <= atual + 2; p += 1) {
    if (p >= 1 && p <= total) paginas.add(p);
  }
  const ordenadas = [...paginas].sort((a, b) => a - b);
  return ordenadas.flatMap((p, i) => (i > 0 && p - ordenadas[i - 1] > 1 ? ['…', p] : [p]));
};
