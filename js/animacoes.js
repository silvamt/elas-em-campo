// Animações em 8 bits do Elas em Campo. Todas são ilustração: o resultado
// (sorteio, placar, cartões) já foi decidido antes pelo jogo ou pelo motor.
// Cada função recebe o elemento onde desenhar e devolve o controle de animar()
// (com parar() e a promessa fim), para o botão "pular" funcionar sempre.

import { COR, PISCA_MS, criarPalco, ret, sprite, animar, lerp, suave } from './pixel.js';

const FONTE = '8px "Elas Pixel", monospace';

/** Garante a fonte de pixel carregada antes de escrever no canvas. */
export async function carregarFonte() {
  try { await document.fonts.load(FONTE); } catch { /* sem fonte, usa monospace */ }
}

function texto(ctx, s, x, y, cor, alinhar = 'left') {
  ctx.font = FONTE;
  ctx.textBaseline = 'top';
  ctx.textAlign = alinhar;
  ctx.fillStyle = cor;
  ctx.fillText(s, Math.round(x), Math.round(y));
}

// ---------------------------------------------------------------------------
// Embaralhar: 4 cartas viradas trocam de lugar e depois se viram.
// Fica no lugar do dado (pedido do Marcus, 16/12/2026).
// ---------------------------------------------------------------------------

export function embaralhar(elemento, quantidade = 4) {
  const L = 160, A = 64;
  const { ctx } = criarPalco(elemento, L, A, 'Embaralhando as atletas sorteadas');
  const larg = 26, alt = 36, gap = 10;
  const x0 = Math.round((L - (quantidade * larg + (quantidade - 1) * gap)) / 2);
  const posicao = (i) => x0 + i * (larg + gap);
  // Duas rodadas de trocas em pares: (0,2)(1,3) e depois (0,1)(2,3).
  const rodadas = [[2, 3, 0, 1], [1, 0, 3, 2]];
  const DUR_TROCA = 360, DUR_VIRA = 260;
  const total = rodadas.length * DUR_TROCA + DUR_VIRA + 120;
  const desenharCarta = (x, y, abertura, frente) => {
    // abertura: 1 = carta inteira, 0 = de lado (meio da virada).
    const l = Math.max(2, Math.round(larg * abertura));
    const cx = x + (larg - l) / 2;
    ret(ctx, cx + 2, y + 2, l, alt, COR.preto);               // sombra dura
    ret(ctx, cx, y, l, alt, frente ? COR.branco : COR.painel);
    ret(ctx, cx, y, l, 2, COR.lilas);
    ret(ctx, cx, y + alt - 2, l, 2, COR.lilas);
    ret(ctx, cx, y, 2, alt, COR.lilas);
    ret(ctx, cx + l - 2, y, 2, alt, COR.lilas);
    if (abertura > 0.7) {
      if (frente) {
        // Silhueta simples de jogadora em bloco (camisa e calção).
        ret(ctx, x + 10, y + 7, 6, 6, COR.roxo);
        ret(ctx, x + 8, y + 14, 10, 9, COR.verde);
        ret(ctx, x + 9, y + 23, 8, 5, COR.roxo);
      } else {
        sprite(ctx, ['.vv.', 'vbbv', 'vbbv', '.vv.'], x + 9, y + 14, { v: COR.verde, b: COR.branco }, 2);
      }
    }
  };
  return animar((t) => {
    ret(ctx, 0, 0, L, A, COR.fundo);
    const y = 14;
    // ordem[i] = em que casa está a carta i.
    let casas = [...Array(quantidade).keys()];
    let fase = Math.floor(t / DUR_TROCA);
    if (fase < rodadas.length) {
      for (let r = 0; r < fase; r++) casas = casas.map((c) => rodadas[r][c] ?? c);
      const k = suave((t % DUR_TROCA) / DUR_TROCA);
      const destino = casas.map((c) => rodadas[fase][c] ?? c);
      for (let i = 0; i < quantidade; i++) {
        const x = lerp(posicao(casas[i]), posicao(destino[i]), k);
        // Quem vai para a direita sobe, quem vai para a esquerda desce: um arco.
        const dir = Math.sign(destino[i] - casas[i]);
        const arco = Math.sin(Math.PI * k) * 8 * dir;
        desenharCarta(x, y - arco, 1, false);
      }
      return true;
    }
    const tv = t - rodadas.length * DUR_TROCA;
    const k = Math.min(1, tv / DUR_VIRA);
    for (let i = 0; i < quantidade; i++) {
      const abertura = k < 0.5 ? 1 - k * 2 : (k - 0.5) * 2;
      desenharCarta(posicao(i), y, abertura, k >= 0.5);
    }
    return t < total;
  });
}

// ---------------------------------------------------------------------------
// Roleta da vaga da repescagem: o destaque passa pelos três confrontos e para
// no sorteado. Uma troca a cada PISCA_MS (menos de 3 por segundo).
// ---------------------------------------------------------------------------

export function roleta(elemento, opcoes, escolhida) {
  const L = 224, A = 100;
  const { ctx } = criarPalco(elemento, L, A, `Sorteio da vaga entre ${opcoes.join(', ')}`);
  const passos = 7 + ((escolhida - 7) % opcoes.length + opcoes.length) % opcoes.length; // termina na escolhida
  const total = passos * PISCA_MS + 700;
  return animar((t) => {
    ret(ctx, 0, 0, L, A, COR.fundo);
    const passo = Math.min(passos, Math.floor(t / PISCA_MS));
    const ativo = passo % opcoes.length;
    const parou = passo >= passos;
    opcoes.forEach((s, i) => {
      const y = 8 + i * 30;
      const marcado = i === ativo;
      ret(ctx, 6, y + 2, L - 10, 24, COR.preto);
      ret(ctx, 4, y, L - 10, 24, marcado ? (parou ? COR.verde : COR.lilas) : COR.painel);
      ret(ctx, 4, y, L - 10, 2, marcado ? COR.branco : COR.roxo);
      texto(ctx, s, L / 2 - 1, y + 8, marcado ? COR.preto : COR.nevoa, 'center');
      if (marcado) sprite(ctx, ['#..', '##.', '###', '##.', '#..'], 8, y + 9, { '#': COR.preto }, 1);
    });
    return t < total;
  });
}
