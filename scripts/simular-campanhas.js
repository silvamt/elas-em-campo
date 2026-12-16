// Simula milhares de campanhas e reporta taxas por dificuldade e por modo.
// O time é montado automaticamente (escolhe, em cada sorteio, a atleta que
// melhor encaixa numa vaga livre), com formação e estilo sorteados.
//
// Uso: node scripts/simular-campanhas.js [campanhas_por_combinacao] [semente]
// Meta inicial (CLAUDE.md): campanha perfeita rara, menos de 5% no difícil.

import { lerJson } from './carregar-node.js';
import { criarRng, escolher } from '../js/aleatorio.js';
import { indexarDados } from '../js/dados.js';
import { criarMontagem, montarAutomaticamente, FORMACOES } from '../js/escalacao.js';
import { iniciarCampanha, prepararProximoJogo, jogarJogoAtual, resumoCampanha } from '../js/campanha.js';

const N = Number(process.argv[2] ?? 2000);
const semente = Number(process.argv[3] ?? 12345);
const config = lerJson('config/motor.json');
const dados = indexarDados(lerJson('data/atletas.json'), lerJson('data/selecoes.json'), config);
const copa = lerJson('data/copa2027.json');
const rng = criarRng(semente);

const ESTILOS = Object.keys(config.estilos).filter((k) => !k.startsWith('_'));
const DIFICULDADES = Object.keys(config.dificuldade).filter((k) => !k.startsWith('_'));
// Torneio das Lendas desligado no jogo por enquanto: a simulação foca na Copa 2027.
const MODOS = process.argv.includes('--lendas') ? ['copa2027', 'lendas'] : ['copa2027'];

function pct(x, n) { return `${((100 * x) / n).toFixed(1)}%`.padStart(6); }

const inicio = Date.now();
console.log(`Simulação de campanhas: ${N} por modo e dificuldade (semente ${semente}).`);
if (dados.ficticio) console.log('AVISO: dados FICTÍCIOS de teste.');
console.log('');
console.log('modo      dificuldade  título  perfeita  sai no grupo  gols/jogo  amarelos/jogo  vermelhos/jogo  pênaltis/jogo  disputas de pênaltis');

const meta = {};
for (const modo of MODOS) {
  for (const dif of DIFICULDADES) {
    let titulos = 0, perfeitas = 0, foraGrupo = 0, jogos = 0, gols = 0, amarelos = 0, vermelhos = 0, penaltis = 0, disputas = 0;
    for (let n = 0; n < N; n++) {
      const m = criarMontagem(escolher(rng, Object.keys(FORMACOES)));
      montarAutomaticamente(dados, m, rng);
      const c = iniciarCampanha({ modo, dificuldade: dif, estilo: escolher(rng, ESTILOS), montagem: m, dados, copa, config, rng });
      while (prepararProximoJogo(c, dados, config, rng)) {
        const j = jogarJogoAtual(c, m, dados, config, rng);
        jogos++;
        gols += j.placar[0] + j.placar[1];
        for (const ev of j.eventos) {
          if (ev.tipo === 'amarelo' || ev.tipo === 'segundo_amarelo') amarelos++;
          if (ev.tipo === 'segundo_amarelo' || ev.tipo === 'vermelho') vermelhos++;
          if (ev.tipo === 'gol_penalti' || ev.tipo === 'penalti_perdido') penaltis++;
        }
        if (j.penaltis) disputas++;
      }
      const r = resumoCampanha(c, dados);
      if (c.situacao === 'campea') titulos++;
      if (r.perfeita) perfeitas++;
      if (c.eliminadaNoGrupo) foraGrupo++;
    }
    meta[`${modo}|${dif}`] = perfeitas / N;
    console.log(`${modo.padEnd(9)} ${config.dificuldade[dif].nome.padEnd(11)} ${pct(titulos, N)}  ${pct(perfeitas, N)}  ${pct(foraGrupo, N).padStart(12)}  ${(gols / jogos).toFixed(2).padStart(9)}  ${(amarelos / jogos).toFixed(2).padStart(13)}  ${(vermelhos / jogos).toFixed(3).padStart(14)}  ${(penaltis / jogos).toFixed(3).padStart(13)}  ${pct(disputas, jogos).padStart(20)} dos jogos`);
  }
}
console.log('');
const ok = MODOS.every((m) => meta[`${m}|dificil`] < 0.05);
console.log(`Meta "campanha perfeita < 5% no difícil": ${ok ? 'OK' : 'NÃO ATINGIDA'} (${MODOS.map((m) => `${m}: ${(100 * meta[`${m}|dificil`]).toFixed(1)}%`).join(', ')}).`);
console.log(`Tempo: ${((Date.now() - inicio) / 1000).toFixed(1)} s.`);
