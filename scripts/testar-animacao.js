import assert from 'node:assert/strict';
import { partidaAnimada } from '../js/animacoes.js';

let proximoId = 0;
let agora = 0;
let fila = [];
const avisos = [];

globalThis.requestAnimationFrame = (callback) => {
  const id = ++proximoId;
  fila.push({ id, callback });
  return id;
};
globalThis.cancelAnimationFrame = (id) => {
  fila = fila.filter((quadro) => quadro.id !== id);
};
globalThis.document = {
  createElement() {
    const contexto = {
      fillRect() {},
      fillText() {},
      measureText: (texto) => ({ width: String(texto).length * 4 })
    };
    return {
      setAttribute() {},
      getContext: () => contexto
    };
  }
};

const palco = { replaceChildren() {} };
const eventos = [
  { minuto: 1, acrescimo: 0, tempoJogo: 1, tipo: 'gol', lado: 0, placar: [1, 0] },
  { minuto: 2, acrescimo: 0, tempoJogo: 2, tipo: 'substituicao', lado: 0 },
  { minuto: 45, acrescimo: 1, tempoJogo: 45.5, tipo: 'gol', lado: 0, placar: [2, 0] },
  { minuto: 90, acrescimo: 1, tempoJogo: 91, tipo: 'amarelo', lado: 1 }
];
const eventosExibidos = [];
const minutosExibidos = [];
let fimDeJogo = false;
let terminou = false;
const avisoOriginal = console.warn;
console.warn = (...args) => avisos.push(args);

try {
  const controle = partidaAnimada(palco, {
    numero: 1,
    placar: [2, 0],
    eventos,
    acrescimos: { primeiro_tempo_segundos: 30, segundo_tempo_segundos: 30 },
    penaltis: null
  }, {
    aoEvento: (ev) => { eventosExibidos.push(ev); },
    aoMinuto: (minuto) => { minutosExibidos.push(minuto); },
    aoFimTempo: () => { fimDeJogo = true; }
  });
  controle.fim.then(() => { terminou = true; });

  async function avancarAte(limite) {
    while (fila.length && agora < limite) {
      const quadro = fila.shift();
      agora += 16;
      quadro.callback(agora);
      await Promise.resolve();
    }
  }

  await avancarAte(6000);
  assert.equal(terminou, false, `A animação não deve encerrar logo após o gol (t=${agora}ms; avisos=${avisos.map(([erro]) => erro?.message).join('; ')}).`);

  await avancarAte(20000);
  assert.deepEqual(eventosExibidos, eventos, 'A animação deve exibir todos os eventos, inclusive nos acréscimos.');
  assert.ok(minutosExibidos.includes('45+1'), 'O relógio deve mostrar os acréscimos do primeiro tempo.');
  assert.ok(minutosExibidos.includes('90+1'), 'O relógio deve mostrar os acréscimos do segundo tempo.');
  assert.equal(fimDeJogo, true, 'A animação deve chegar ao fim depois dos acréscimos.');
  assert.equal(terminou, true, 'A animação deve encerrar depois do fim de jogo.');
  assert.deepEqual(avisos, [], 'A animação não deve falhar ao desenhar o gol ou o fim de jogo.');
} finally {
  console.warn = avisoOriginal;
}

console.log('OK: a animação exibe eventos tardios e encerra após os acréscimos dos dois tempos.');
