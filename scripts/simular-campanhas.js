// Simula milhares de campanhas e reporta taxas por dificuldade e por modo.
// O time é montado automaticamente (em cada sorteio de vaga, escolhe a melhor
// das opções pela força interna), com formação e estilo sorteados.
//
// Uso: node scripts/simular-campanhas.js [campanhas_por_combinacao] [semente]
// Meta inicial (CLAUDE.md): campanha perfeita rara, menos de 5% no difícil.

import { lerJson } from './carregar-node.js';
import { criarRng, escolher } from '../js/aleatorio.js';
import { indexarDados } from '../js/dados.js';
import { criarMontagem, montarAutomaticamente, FORMACOES, proximaVaga, garantirSorteio, escolherAtleta } from '../js/escalacao.js';
import { escalaCopa2027 } from '../js/campanha.js';
import { iniciarCampanha, prepararProximoJogo, jogarJogoAtual, resumoCampanha } from '../js/campanha.js';

const N = Number(process.argv[2] ?? 2000);
const semente = Number(process.argv[3] ?? 12345);
const config = lerJson('config/motor.json');
const dados = indexarDados(lerJson('data/atletas.json'), lerJson('data/selecoes.json'), config);
const copa = lerJson('data/copa2027.json');
const rng = criarRng(semente);

const ESTILOS = Object.keys(config.estilos).filter((k) => !k.startsWith('_'));
const DIFICULDADES = Object.keys(config.dificuldade).filter((k) => !k.startsWith('_'));
// Os dois modos (Copa 2027 e Torneio das Lendas). --so-copa simula só a Copa 2027.
const MODOS = process.argv.includes('--so-copa') ? ['copa2027'] : ['copa2027', 'lendas'];

/**
 * Montagem "ao acaso": em cada sorteio, escolhe qualquer uma das opções.
 * Serve para comparar com a montagem que escolhe bem (montarAutomaticamente)
 * e ver se escolher bem faz diferença.
 */
function montarAoAcaso(m) {
  while (proximaVaga(m)) {
    garantirSorteio(dados, m, rng);
    escolherAtleta(dados, m, escolher(rng, m.sorteio.opcoes));
  }
}

/** Roda N campanhas e devolve as contagens. */
function rodar(modo, dif, montar, n) {
  const r = { titulos: 0, perfeitas: 0, foraGrupo: 0, jogos: 0, gols: 0, amarelos: 0, vermelhos: 0, penaltis: 0, disputas: 0 };
  for (let k = 0; k < n; k++) {
    const m = criarMontagem(escolher(rng, Object.keys(FORMACOES)));
    montar(m);
    const c = iniciarCampanha({ modo, dificuldade: dif, estilo: escolher(rng, ESTILOS), montagem: m, dados, copa, config, rng });
    while (prepararProximoJogo(c, dados, config, rng)) {
      const j = jogarJogoAtual(c, m, dados, config, rng);
      r.jogos++;
      r.gols += j.placar[0] + j.placar[1];
      for (const ev of j.eventos) {
        if (ev.tipo === 'amarelo' || ev.tipo === 'segundo_amarelo') r.amarelos++;
        if (ev.tipo === 'segundo_amarelo' || ev.tipo === 'vermelho') r.vermelhos++;
        if (ev.tipo === 'gol_penalti' || ev.tipo === 'penalti_perdido') r.penaltis++;
      }
      if (j.penaltis) r.disputas++;
    }
    if (c.situacao === 'campea') r.titulos++;
    if (resumoCampanha(c, dados).perfeita) r.perfeitas++;
    if (c.eliminadaNoGrupo) r.foraGrupo++;
  }
  return r;
}

function pct(x, n) { return `${((100 * x) / n).toFixed(1)}%`.padStart(6); }

const inicio = Date.now();
console.log(`Simulação de campanhas: ${N} por modo e dificuldade (semente ${semente}).`);
if (dados.ficticio) console.log('AVISO: dados FICTÍCIOS de teste.');
console.log('');
console.log('modo      dificuldade  título  perfeita  sai no grupo  gols/jogo  amarelos/jogo  vermelhos/jogo  pênaltis/jogo  disputas de pênaltis');

const meta = {};
const escolheBem = (m) => montarAutomaticamente(dados, m, rng);
for (const modo of MODOS) {
  for (const dif of DIFICULDADES) {
    const { titulos, perfeitas, foraGrupo, jogos, gols, amarelos, vermelhos, penaltis, disputas } = rodar(modo, dif, escolheBem, N);
    meta[`${modo}|${dif}`] = perfeitas / N;
    console.log(`${modo.padEnd(9)} ${config.dificuldade[dif].nome.padEnd(11)} ${pct(titulos, N)}  ${pct(perfeitas, N)}  ${pct(foraGrupo, N).padStart(12)}  ${(gols / jogos).toFixed(2).padStart(9)}  ${(amarelos / jogos).toFixed(2).padStart(13)}  ${(vermelhos / jogos).toFixed(3).padStart(14)}  ${(penaltis / jogos).toFixed(3).padStart(13)}  ${pct(disputas, jogos).padStart(20)} dos jogos`);
  }
}

// Escolher bem faz diferença? Mesmo motor, time montado ao acaso.
console.log('');
console.log('Comparação na Copa 2027: título com o time montado escolhendo bem x escolhendo ao acaso');
for (const dif of DIFICULDADES) {
  const bem = rodar('copa2027', dif, escolheBem, N);
  const acaso = rodar('copa2027', dif, montarAoAcaso, N);
  console.log(`  ${config.dificuldade[dif].nome.padEnd(8)} escolhendo bem ${pct(bem.titulos, N)} · ao acaso ${pct(acaso.titulos, N)} (sai no grupo: ${pct(bem.foraGrupo, N).trim()} x ${pct(acaso.foraGrupo, N).trim()})`);
}
const esc = escalaCopa2027(dados, config);
console.log(`Faixa de força das adversárias de 2027: ${esc.minima.toFixed(1)} a ${esc.maxima.toFixed(1)} (interna, nunca exibida).`);
console.log('');
const ok = MODOS.every((m) => meta[`${m}|dificil`] < 0.05);
console.log(`Meta "campanha perfeita < 5% no difícil": ${ok ? 'OK' : 'NÃO ATINGIDA'} (${MODOS.map((m) => `${m}: ${(100 * meta[`${m}|dificil`]).toFixed(1)}%`).join(', ')}).`);
console.log(`Tempo: ${((Date.now() - inicio) / 1000).toFixed(1)} s.`);
