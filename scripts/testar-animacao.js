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
  { minuto: 1, tipo: 'gol', lado: 0, placar: [1, 0] },
  { minuto: 2, tipo: 'substituicao', lado: 0 }
];
let golExibido = false;
let fimDeJogo = false;
let terminou = false;
const avisoOriginal = console.warn;
console.warn = (...args) => avisos.push(args);

try {
  const controle = partidaAnimada(palco, { numero: 1, placar: [1, 0], eventos, penaltis: null }, {
    aoEvento: () => { golExibido = true; },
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
  assert.equal(golExibido, true, 'A partida deve exibir o gol.');
  assert.equal(terminou, false, `A animação não deve encerrar logo após o gol (t=${agora}ms; avisos=${avisos.map(([erro]) => erro?.message).join('; ')}).`);

  await avancarAte(12000);
  assert.equal(fimDeJogo, true, 'A animação deve chegar ao fim do tempo normal.');
  assert.equal(terminou, true, 'A animação deve encerrar depois do fim de jogo.');
  assert.deepEqual(avisos, [], 'A animação não deve falhar ao desenhar o gol ou o fim de jogo.');
} finally {
  console.warn = avisoOriginal;
}

console.log('OK: a animação continua após o primeiro gol e encerra no fim de jogo.');
