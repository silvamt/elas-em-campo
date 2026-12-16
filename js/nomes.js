// Nome exibido das atletas.
//
// Decisão de 16/12/2026: os nomes aparecem como estão nos dados (nome
// esportivo original). A troca provisória A -> 4, E -> 3, I -> 1, O -> 0 foi
// desligada a pedido do Marcus; a regra segue em config/exibicao.json e pode
// ser religada lá.

let regra = { trocar_letras_por_numeros: false, mapa: { a: '4', e: '3', i: '1', o: '0' } };

/** Define a regra a partir de config/exibicao.json (chamado ao carregar o jogo). */
export function configurarNomes(exibicao) {
  if (exibicao?.nomes_atletas) regra = exibicao.nomes_atletas;
}

/**
 * Nome como aparece na tela. Remove o acento só das letras trocadas
 * (ex.: "Débora" -> "D3b0r4"); as demais letras ficam como estão.
 */
export function nomeExibicao(nome) {
  if (nome == null) return nome;
  if (!regra.trocar_letras_por_numeros) return nome;
  let saida = '';
  for (const ch of nome) {
    const base = ch.normalize('NFD').charAt(0).toLowerCase();
    saida += Object.prototype.hasOwnProperty.call(regra.mapa, base) ? regra.mapa[base] : ch;
  }
  return saida;
}
