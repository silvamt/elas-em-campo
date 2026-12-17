import assert from 'node:assert/strict';
import { lerJson } from './carregar-node.js';
import { ladoPorForca, simularPartida } from '../js/motor.js';

const config = structuredClone(lerJson('config/motor.json'));
config.substituicoes.ativo = false;
config.faltas_e_cartoes.chance_amarelo_por_falta = 1;
config.faltas_e_cartoes.chance_vermelho_direto_por_falta = 0;
config.faltas_e_cartoes.chance_penalti_por_falta = 0;

const forcar = new Map([
  [181, 0],   // falta e amarelo no minuto 45
  [184, 0],   // segundo amarelo no primeiro intervalo de acréscimo
  [188, 0],   // falta no segundo intervalo, sem cartão (autora já expulsa)
  [375, 0],   // falta e amarelo no minuto 90
  [382, 0],   // segundo amarelo no primeiro intervalo do segundo tempo
  [385, 0]
]);
const criarRng = (forcadas) => {
  let chamadas = 0;
  return () => forcadas.get(chamadas++) ?? 0.99;
};
const jogo = simularPartida(
  ladoPorForca('Casa', 80),
  ladoPorForca('Fora', 80),
  {},
  config,
  criarRng(forcar)
);

assert.deepEqual(jogo.acrescimos, {
  primeiro_tempo_segundos: 60,
  segundo_tempo_segundos: 60
});
assert.deepEqual(
  jogo.eventos.filter((ev) => ev.tipo === 'amarelo' || ev.tipo === 'segundo_amarelo')
    .map(({ minuto, acrescimo, tempoJogo }) => ({ minuto, acrescimo, tempoJogo })),
  [
    { minuto: 45, acrescimo: 0, tempoJogo: 45 },
    { minuto: 45, acrescimo: 1, tempoJogo: 45.5 },
    { minuto: 90, acrescimo: 0, tempoJogo: 91 },
    { minuto: 90, acrescimo: 1, tempoJogo: 91.5 }
  ]
);
assert.ok(jogo.eventos.every((ev) => Number.isFinite(ev.tempoJogo)));

const configComLimite = structuredClone(config);
configComLimite.acrescimos.max_eventos_contabilizados_por_tempo = 1;
assert.throws(
  () => simularPartida(ladoPorForca('Casa', 80), ladoPorForca('Fora', 80), {}, configComLimite, criarRng(forcar)),
  /Limite de eventos contabilizados no período excedido/
);

const configGol = structuredClone(config);
const golTardio = simularPartida(
  ladoPorForca('Casa', 80),
  ladoPorForca('Fora', 80),
  {},
  configGol,
  criarRng(new Map([[181, 0], [184, 0], [187, 0]]))
);
assert.deepEqual(golTardio.placar, [1, 0]);
assert.deepEqual(golTardio.acrescimos, { primeiro_tempo_segundos: 60, segundo_tempo_segundos: 0 });
assert.ok(golTardio.eventos.some((ev) => ev.tipo === 'gol' && ev.minuto === 45 && ev.acrescimo === 1));

const configVermelho = structuredClone(config);
configVermelho.faltas_e_cartoes.chance_amarelo_por_falta = 0;
configVermelho.faltas_e_cartoes.chance_vermelho_direto_por_falta = 1;
const vermelho = simularPartida(
  ladoPorForca('Casa', 80),
  ladoPorForca('Fora', 80),
  {},
  configVermelho,
  criarRng(new Map([[181, 0], [184, 0]]))
);
assert.ok(vermelho.eventos.some((ev) => ev.tipo === 'vermelho'));
assert.equal(vermelho.acrescimos.primeiro_tempo_segundos, 30);

const configPenalti = structuredClone(config);
configPenalti.faltas_e_cartoes.chance_amarelo_por_falta = 0;
configPenalti.faltas_e_cartoes.chance_penalti_por_falta = 1;
configPenalti.faltas_e_cartoes.conversao_penalti = 1;
const penalti = simularPartida(
  ladoPorForca('Casa', 80),
  ladoPorForca('Fora', 80),
  {},
  configPenalti,
  criarRng(new Map([[181, 0], [183, 0], [184, 0]]))
);
assert.ok(penalti.eventos.some((ev) => ev.tipo === 'gol_penalti'));
assert.equal(penalti.acrescimos.primeiro_tempo_segundos, 30);
console.log('OK: eventos nos dois tempos acrescentam 30 segundos, inclusive durante os acréscimos.');
