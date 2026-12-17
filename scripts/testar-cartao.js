import assert from 'node:assert/strict';
import { desenharCartao } from '../js/compartilhar.js';

const telas = [];
globalThis.document = {
  createElement() {
    const chamadas = [];
    const contexto = {
      font: '8px "Elas Pixel", monospace',
      textAlign: 'left',
      fillRect() {},
      fillText(texto, x, y) { chamadas.push({ texto: String(texto), x, y, font: this.font, align: this.textAlign }); },
      measureText(texto) {
        const tamanho = Number(this.font.match(/(\d+)px/)?.[1] ?? 8);
        return { width: [...String(texto)].length * tamanho * 0.6 };
      },
      drawImage() {}
    };
    const tela = { width: 0, height: 0, chamadas, getContext: () => contexto };
    telas.push(tela);
    return tela;
  }
};

const info = {
  cenario: 'A hypothetical intercontinental play-off place in the 2027 tournament',
  resultado: 'Eliminated after the quarter-final and a penalty shootout',
  perfeita: false,
  jogos: Array.from({ length: 7 }, (_, i) => ({
    fase: `Knockout stage match number ${i + 1}`,
    placar: [2, 1],
    adversaria: `Winner of the long intercontinental play-off between Austria and El Salvador ${i + 1}`,
    penaltis: i === 6 ? [5, 4] : null,
    venceu: true,
    empate: false
  })),
  artilheira: 'Top scorer: Alex Morgan scored five goals for her team',
  cartoes: 'Yellow cards: 12; red cards: 3',
  arbitra: 'Strictest referee: Adriana Silva (five cards in match seven)',
  formacao: '4-3-3',
  escalacao: Array.from({ length: 11 }, (_, i) => `Player ${i + 1} with a long sporting name`),
  aviso: 'Free, non-commercial game; not affiliated with FIFA, CBF, federations, or clubs.',
  textos: {
    matches: 'MATCHES',
    topScorer: 'TEAM TOP SCORER',
    cards: 'CARDS',
    strictestReferee: 'STRICTEST REFEREE',
    lineup: 'LINE-UP',
    penaltyAbbr: 'pens.'
  }
};

const imagem = desenharCartao(info);
const canvasPequeno = telas[0];
const textos = canvasPequeno.chamadas.map(({ texto }) => texto);
const textoRenderizado = textos.join(' ').toLocaleLowerCase().replace(/\s+/g, ' ');
const normalizar = (texto) => texto.toLocaleLowerCase().replace(/\s+/g, ' ');

for (const frase of [
  info.cenario,
  info.resultado.toUpperCase(),
  ...info.jogos.flatMap((jogo) => [
    jogo.fase,
    `${jogo.adversaria}${jogo.penaltis ? ` (${info.textos.penaltyAbbr} ${jogo.penaltis[0]}x${jogo.penaltis[1]})` : ''}`
  ]),
  info.artilheira,
  info.cartoes,
  info.arbitra,
  ...info.escalacao,
  info.aviso
]) {
  assert.ok(textoRenderizado.includes(normalizar(frase)), `Frase incompleta no cartão: ${frase}`);
}

assert.ok(textos.every((texto) => !texto.includes('…')), 'O cartão não deve substituir o fim das frases por reticências.');
assert.ok(canvasPequeno.height > 480, 'A altura do cartão deve crescer para acomodar o conteúdo.');
assert.equal(imagem.width, canvasPequeno.width * 3);
assert.equal(imagem.height, canvasPequeno.height * 3);

for (const chamada of canvasPequeno.chamadas) {
  const tamanho = Number(chamada.font.match(/(\d+)px/)?.[1] ?? 8);
  const largura = [...chamada.texto].length * tamanho * 0.6;
  const esquerda = chamada.align === 'center' ? chamada.x - largura / 2 : chamada.x;
  assert.ok(esquerda >= 0 && esquerda + largura <= canvasPequeno.width, `Texto fora da largura do cartão: ${chamada.texto}`);
  assert.ok(chamada.y + tamanho <= canvasPequeno.height - 10, `Texto cortado na base do cartão: ${chamada.texto}`);
}

console.log('OK: o cartão mantém as frases completas e aumenta a altura quando necessário.');
