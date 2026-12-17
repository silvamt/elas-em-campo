// Simula campanhas na dificuldade Normal, única disponível, e reporta taxas por modo.
// O time é montado automaticamente (em cada sorteio de vaga, escolhe a melhor
// das opções pela força interna), com formação e estilo sorteados.
//
// Uso: node scripts/simular-campanhas.js [campanhas_por_combinacao] [semente]
import { lerJson } from './carregar-node.js';
import { criarRng, escolher } from '../js/aleatorio.js';
import { indexarDados } from '../js/dados.js';
import { criarMontagem, montarAutomaticamente, montarAoAcaso as montarAoAcasoBase, FORMACOES } from '../js/escalacao.js';
import { escalaCopa2027 } from '../js/campanha.js';
import { iniciarCampanha, prepararProximoJogo, jogarJogoAtual, resumoCampanha } from '../js/campanha.js';

const N = Number(process.argv[2] ?? 2000);
const semente = Number(process.argv[3] ?? 12345);
const config = lerJson('config/motor.json');
const dados = indexarDados(lerJson('data/atletas.json'), lerJson('data/selecoes.json'), config, lerJson('data/idades.json').por_id);
const copa = lerJson('data/copa2027.json');
const rng = criarRng(semente);

const ESTILOS = Object.keys(config.estilos).filter((k) => !k.startsWith('_'));
const DIFICULDADE = 'normal';
// Os dois modos (Copa 2027 e Torneio das Lendas). --so-copa simula só a Copa 2027.
const MODOS = process.argv.includes('--so-copa') ? ['copa2027'] : ['copa2027', 'lendas'];

/** Montagem ao acaso (modo preguiça), para comparar com quem escolhe bem. */
const montarAoAcaso = (m) => montarAoAcasoBase(dados, m, rng);

/** Roda N campanhas e devolve as contagens. */
function rodar(modo, dif, montar, n) {
  const r = { titulos: 0, perfeitas: 0, foraGrupo: 0, jogos: 0, gols: 0, amarelos: 0, vermelhos: 0, penaltis: 0, disputas: 0, acrescimosSegundos: 0 };
  for (let k = 0; k < n; k++) {
    const m = criarMontagem(escolher(rng, Object.keys(FORMACOES)));
    montar(m);
    const c = iniciarCampanha({ modo, dificuldade: dif, estilo: escolher(rng, ESTILOS), montagem: m, dados, copa, config, rng });
    while (prepararProximoJogo(c, dados, config, rng)) {
      const j = jogarJogoAtual(c, m, dados, config, rng);
      r.jogos++;
      r.gols += j.placar[0] + j.placar[1];
      r.acrescimosSegundos += j.acrescimos.primeiro_tempo_segundos + j.acrescimos.segundo_tempo_segundos;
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
console.log(`Simulação de campanhas: ${N} por modo na dificuldade Normal (semente ${semente}).`);
if (dados.ficticio) console.log('AVISO: dados FICTÍCIOS de teste.');
console.log('');
console.log('modo      título  perfeita  sai no grupo  gols/jogo  amarelos/jogo  vermelhos/jogo  pênaltis/jogo  acréscimos/jogo  disputas de pênaltis');

const escolheBem = (m) => montarAutomaticamente(dados, m, rng);
for (const modo of MODOS) {
  const { titulos, perfeitas, foraGrupo, jogos, gols, amarelos, vermelhos, penaltis, disputas, acrescimosSegundos } = rodar(modo, DIFICULDADE, escolheBem, N);
  console.log(`${modo.padEnd(9)} ${pct(titulos, N)}  ${pct(perfeitas, N)}  ${pct(foraGrupo, N).padStart(12)}  ${(gols / jogos).toFixed(2).padStart(9)}  ${(amarelos / jogos).toFixed(2).padStart(13)}  ${(vermelhos / jogos).toFixed(3).padStart(14)}  ${(penaltis / jogos).toFixed(3).padStart(13)}  ${(acrescimosSegundos / jogos / 60).toFixed(2).padStart(15)}  ${pct(disputas, jogos).padStart(20)} dos jogos`);
}

// Escolher bem faz diferença? Mesmo motor, time montado ao acaso.
console.log('');
console.log('Comparação na Copa 2027: título com o time montado escolhendo bem x escolhendo ao acaso');
const bem = rodar('copa2027', DIFICULDADE, escolheBem, N);
const acaso = rodar('copa2027', DIFICULDADE, montarAoAcaso, N);
console.log(`  Normal  escolhendo bem ${pct(bem.titulos, N)} · ao acaso ${pct(acaso.titulos, N)} (sai no grupo: ${pct(bem.foraGrupo, N).trim()} x ${pct(acaso.foraGrupo, N).trim()})`);
const esc = escalaCopa2027(dados, config);
console.log(`Faixa de força das adversárias de 2027: ${esc.minima.toFixed(1)} a ${esc.maxima.toFixed(1)} (interna, nunca exibida).`);
console.log(`Tempo: ${((Date.now() - inicio) / 1000).toFixed(1)} s.`);
