// Sorteios do jogo: seleção + edição (montagem), árbitra, vaga da repescagem
// e adversárias do Torneio das Lendas.

import { escolher, escolherPonderado, embaralhar } from './aleatorio.js';
export { sortearElenco } from './escalacao.js';

// Sílabas para nomes INVENTADOS de árbitras (nunca nomes de árbitras reais).
const SIL = ['an', 'be', 'ci', 'da', 'el', 'fi', 'ga', 'he', 'il', 'jo', 'ka', 'le', 'mi', 'no', 'or', 'pa', 'ri', 'sa', 'tu', 'vi', 'ya', 'ze'];
const FIM = ['a', 'ra', 'na', 'lia', 'ne', 'sa'];
const SOB = ['vask', 'lorne', 'mirel', 'tavik', 'oslen', 'brandi', 'quessa', 'dorin', 'feltri', 'nuvar'];

function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

/** Árbitra fictícia com nome inventado e perfil sorteado. */
export function sortearArbitra(config, rng) {
  const prob = config.arbitragem.probabilidade_perfil;
  const perfis = Object.keys(prob);
  const perfil = escolherPonderado(rng, perfis, perfis.map((p) => prob[p]));
  const nome = `${cap(escolher(rng, SIL) + escolher(rng, SIL) + escolher(rng, FIM))} ${cap(escolher(rng, SOB))}`;
  return { nome, perfil, ficticia: true };
}

/** Vaga da repescagem intercontinental: sempre sorteada (a pessoa não escolhe). */
export function sortearVaga(copa, rng) {
  return escolher(rng, copa.repescagem);
}

/**
 * Adversárias do Torneio das Lendas: elencos completos, nunca uma seleção+edição
 * de onde saiu alguma atleta do time da pessoa, nem uma já enfrentada.
 */
export function sortearAdversariasLendas(dados, proibidos, quantidade, rng, preferirFortes = false, forcaEquipe = null) {
  const pool = dados.listaElencos.filter((e) => !proibidos.has(e.id));
  if (pool.length < quantidade) throw new Error('Não há seleções históricas suficientes para sortear adversárias.');
  if (!preferirFortes) return embaralhar(rng, pool).slice(0, quantidade);
  // No mata-mata: sorteia 3 candidatas e fica com a mais forte (quem chegou longe costuma ser forte).
  const escolhidas = [];
  for (let i = 0; i < quantidade; i++) {
    const restantes = pool.filter((e) => !escolhidas.includes(e));
    const cand = embaralhar(rng, restantes).slice(0, 3);
    cand.sort((a, b) => forcaEquipe(b.id) - forcaEquipe(a.id));
    escolhidas.push(cand[0]);
  }
  return escolhidas;
}
