// Imagem de compartilhamento gerada no próprio navegador (canvas), sem fotos e
// sem enviar nada para servidor. Desenha em baixa resolução, na fonte de pixel,
// e amplia 3 vezes com os pixels à mostra (1080 x 1440).

import { COR, ret, numeros, larguraNumeros } from './pixel.js';

const L = 360, A = 480, ESCALA = 3;
const FONTE = '8px "Elas Pixel", monospace';

function escrever(ctx, s, x, y, cor, alinhar = 'left', fonte = FONTE) {
  ctx.font = fonte;
  ctx.textBaseline = 'top';
  ctx.textAlign = alinhar;
  ctx.fillStyle = cor;
  ctx.fillText(s, x, y);
}

/** Corta um texto para caber na largura (em pixels do canvas pequeno). */
function caber(ctx, s, largura) {
  ctx.font = FONTE;
  if (ctx.measureText(s).width <= largura) return s;
  let r = s;
  while (r.length > 1 && ctx.measureText(`${r}…`).width > largura) r = r.slice(0, -1);
  return `${r}…`;
}

/**
 * info: { cenario, resultado, perfeita, jogos: [{ fase, placar, adversaria, penaltis }],
 *         artilheira, cartoes, arbitra, formacao, escalacao: [nomes], aviso }
 * Devolve o canvas grande, pronto para virar imagem.
 */
export function desenharCartao(info) {
  const peq = document.createElement('canvas');
  peq.width = L; peq.height = A;
  const ctx = peq.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  ret(ctx, 0, 0, L, A, COR.fundo);
  // Faixa de gramado no topo e no pé.
  for (let x = 0; x < L; x += 16) {
    ret(ctx, x, 0, 16, 10, (x / 16) % 2 ? COR.grama2 : COR.grama1);
    ret(ctx, x, A - 10, 16, 10, (x / 16) % 2 ? COR.grama2 : COR.grama1);
  }
  escrever(ctx, 'ELAS EM CAMPO', L / 2, 22, COR.verde, 'center', '16px "Elas Pixel", monospace');
  if (info.cenario) escrever(ctx, caber(ctx, info.cenario, L - 24), L / 2, 46, COR.nevoa, 'center');

  // Resultado em destaque.
  ret(ctx, 14, 64, L - 24, 40, COR.preto);
  ret(ctx, 12, 62, L - 24, 40, info.perfeita ? COR.verde : COR.painel);
  // Resultado em letra grande; se for comprido ("Eliminada: quartas de final"), em letra menor.
  const res = info.resultado.toUpperCase();
  ctx.font = '16px "Elas Pixel", monospace';
  const grandeCabe = ctx.measureText(res).width <= L - 40;
  const yRes = info.perfeita ? 70 : (grandeCabe ? 74 : 78);
  escrever(ctx, grandeCabe ? res : caber(ctx, res, L - 40), L / 2, yRes, info.perfeita ? COR.preto : COR.amarelo, 'center',
    grandeCabe ? '16px "Elas Pixel", monospace' : FONTE);
  if (info.perfeita) escrever(ctx, info.textos?.perfect ?? 'CAMPANHA PERFEITA: 7 VITÓRIAS', L / 2, 88, COR.preto, 'center');

  // Os jogos, um por linha, com o placar em números de pixel.
  let y = 116;
  escrever(ctx, info.textos?.matches ?? 'JOGOS', 14, y, COR.azul); y += 14;
  for (const j of info.jogos) {
    ret(ctx, 12, y - 2, L - 24, 16, COR.painel);
    escrever(ctx, j.fase, 16, y + 2, COR.nevoa);
    const p = `${j.placar[0]} x ${j.placar[1]}`;
    numeros(ctx, p, 120, y + 1, j.venceu ? COR.verde : j.empate ? COR.amarelo : COR.salmao, 2);
    const resto = caber(ctx, `${j.adversaria}${j.penaltis ? ` (pên. ${j.penaltis[0]}x${j.penaltis[1]})` : ''}`, L - 24 - 162);
    escrever(ctx, resto, 120 + larguraNumeros('0 x 0', 2) + 8, y + 2, COR.branco);
    y += 18;
  }

  // Destaques da campanha.
  y += 8;
  const linhas = [
    [info.textos?.topScorer ?? 'ARTILHEIRA', info.artilheira],
    [info.textos?.cards ?? 'CARTÕES', info.cartoes],
    [info.textos?.strictestReferee ?? 'ÁRBITRA MAIS RIGOROSA', info.arbitra]
  ].filter(([, v]) => v);
  for (const [rotulo, v] of linhas) {
    escrever(ctx, rotulo, 14, y, COR.azul); y += 12;
    escrever(ctx, caber(ctx, v, L - 28), 14, y, COR.branco); y += 16;
  }

  // Escalação (só nomes, sem fotos).
  y += 4;
  escrever(ctx, `${info.textos?.lineup ?? 'ESCALAÇÃO'} (${info.formacao})`, 14, y, COR.azul); y += 12;
  info.escalacao.forEach((n, i) => {
    const col = i % 2, x = col ? L / 2 + 2 : 14;
    escrever(ctx, caber(ctx, n, L / 2 - 18), x, y, COR.nevoa);
    if (col || i === info.escalacao.length - 1) y += 12;
  });

  escrever(ctx, caber(ctx, info.aviso, L - 20), L / 2, A - 24, COR.lilas, 'center');

  // Amplia sem suavizar: pixels grandes e nítidos.
  const grande = document.createElement('canvas');
  grande.width = L * ESCALA; grande.height = A * ESCALA;
  const g = grande.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(peq, 0, 0, L * ESCALA, A * ESCALA);
  return grande;
}

export function canvasParaBlob(canvas) {
  return new Promise((ok, erro) => canvas.toBlob((b) => (b ? ok(b) : erro(new Error('sem imagem'))), 'image/png'));
}

/** Tenta o compartilhamento do aparelho; se não houver, devolve false. */
export async function compartilharArquivo(blob, texto) {
  const arquivo = new File([blob], 'elas-em-campo.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], text: texto }); return true; } catch { return false; }
  }
  return false;
}
