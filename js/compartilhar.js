// Imagem de compartilhamento gerada no próprio navegador (canvas), sem fotos e
// sem enviar nada para servidor. Desenha em baixa resolução e amplia 3 vezes,
// com altura ajustada para exibir o texto completo.

import { COR, ret, numeros, larguraNumeros } from './pixel.js';

const L = 360, ALTURA_MINIMA = 480, ESCALA = 3, ENTRELINHA = 10;
const FONTE = '8px "Elas Pixel", monospace';
const FONTE_RESULTADO = '16px "Elas Pixel", monospace';

function escrever(ctx, s, x, y, cor, alinhar = 'left', fonte = FONTE) {
  ctx.font = fonte;
  ctx.textBaseline = 'top';
  ctx.textAlign = alinhar;
  ctx.fillStyle = cor;
  ctx.fillText(s, x, y);
}

function quebrarLinhas(ctx, texto, largura, fonte = FONTE) {
  const palavras = String(texto ?? '').trim().split(/\s+/).filter(Boolean);
  if (!palavras.length) return [];
  ctx.font = fonte;
  const linhas = [];
  let linha = '';

  for (const palavra of palavras) {
    if (ctx.measureText(palavra).width > largura) {
      if (linha) linhas.push(linha);
      linha = '';
      let parte = '';
      for (const caractere of palavra) {
        if (parte && ctx.measureText(parte + caractere).width > largura) {
          linhas.push(parte);
          parte = caractere;
        } else parte += caractere;
      }
      linha = parte;
      continue;
    }

    const candidata = linha ? `${linha} ${palavra}` : palavra;
    if (ctx.measureText(candidata).width <= largura) linha = candidata;
    else {
      linhas.push(linha);
      linha = palavra;
    }
  }
  if (linha) linhas.push(linha);
  return linhas;
}

function escreverLinhas(ctx, linhas, x, y, cor, alinhar = 'left', fonte = FONTE, entrelinha = ENTRELINHA) {
  linhas.forEach((linha, indice) => escrever(ctx, linha, x, y + indice * entrelinha, cor, alinhar, fonte));
}

/**
 * info: { cenario, resultado, perfeita, jogos: [{ fase, placar, adversaria, penaltis }],
 *         artilheira, cartoes, arbitra, formacao, escalacao: [nomes], aviso }
 * Devolve o canvas grande, pronto para virar imagem.
 */
export function desenharCartao(info) {
  const peq = document.createElement('canvas');
  peq.width = L; peq.height = 1;
  const medida = peq.getContext('2d');

  const cenario = quebrarLinhas(medida, info.cenario, L - 24);
  const resultado = quebrarLinhas(medida, info.resultado.toUpperCase(), L - 40, FONTE_RESULTADO);
  const perfeita = info.perfeita
    ? quebrarLinhas(medida, info.textos?.perfect ?? 'CAMPANHA PERFEITA: 7 VITÓRIAS', L - 24)
    : [];
  const jogos = info.jogos.map((jogo) => ({
    jogo,
    fase: quebrarLinhas(medida, jogo.fase, L - 88),
    adversaria: quebrarLinhas(medida, `${jogo.adversaria}${jogo.penaltis ? ` (${info.textos?.penaltyAbbr ?? 'pên.'} ${jogo.penaltis[0]}x${jogo.penaltis[1]})` : ''}`, L - 32)
  }));
  const destaques = [
    [info.textos?.topScorer ?? 'ARTILHEIRA', info.artilheira],
    [info.textos?.cards ?? 'CARTÕES', info.cartoes],
    [info.textos?.strictestReferee ?? 'ÁRBITRA MAIS RIGOROSA', info.arbitra]
  ].filter(([, valor]) => valor).map(([rotulo, valor]) => ({
    rotulo: quebrarLinhas(medida, rotulo, L - 28),
    valor: quebrarLinhas(medida, valor, L - 28)
  }));
  const tituloEscalacao = quebrarLinhas(medida, `${info.textos?.lineup ?? 'ESCALAÇÃO'} (${info.formacao})`, L - 28);
  const escalacao = [];
  for (let i = 0; i < info.escalacao.length; i += 2) {
    const esquerda = quebrarLinhas(medida, info.escalacao[i], L / 2 - 18);
    const direita = info.escalacao[i + 1]
      ? quebrarLinhas(medida, info.escalacao[i + 1], L / 2 - 18)
      : [];
    escalacao.push({ esquerda, direita, linhas: Math.max(esquerda.length, direita.length) });
  }
  const aviso = quebrarLinhas(medida, info.aviso, L - 20);

  let yResultado = Math.max(62, 46 + cenario.length * ENTRELINHA + 6);
  const alturaResultado = Math.max(40, 12 + resultado.length * 18 + perfeita.length * ENTRELINHA);
  let y = yResultado + alturaResultado + 10;
  const yTituloJogos = y;
  y += 14;
  for (const linha of jogos) {
    linha.y = y;
    linha.altura = linha.fase.length * ENTRELINHA + 2 + linha.adversaria.length * ENTRELINHA + 8;
    y += linha.altura + 2;
  }

  y += 6;
  for (const destaque of destaques) {
    destaque.y = y;
    destaque.yValor = y + destaque.rotulo.length * ENTRELINHA;
    y += (destaque.rotulo.length + destaque.valor.length) * ENTRELINHA + 4;
  }

  const yTituloEscalacao = y;
  y += tituloEscalacao.length * ENTRELINHA + 2;
  for (const linha of escalacao) {
    linha.y = y;
    y += linha.linhas * ENTRELINHA;
  }
  const yAviso = y + 8;
  const A = Math.max(ALTURA_MINIMA, Math.ceil(yAviso + aviso.length * ENTRELINHA + 16));
  peq.height = A;
  const ctx = peq.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Faixa de gramado no topo e no pé.
  ret(ctx, 0, 0, L, A, COR.fundo);
  for (let x = 0; x < L; x += 16) {
    ret(ctx, x, 0, 16, 10, (x / 16) % 2 ? COR.grama2 : COR.grama1);
    ret(ctx, x, A - 10, 16, 10, (x / 16) % 2 ? COR.grama2 : COR.grama1);
  }
  escrever(ctx, 'ELAS EM CAMPO', L / 2, 22, COR.verde, 'center', '16px "Elas Pixel", monospace');
  escreverLinhas(ctx, cenario, L / 2, 46, COR.nevoa, 'center');

  // Resultado em destaque.
  ret(ctx, 14, yResultado + 2, L - 24, alturaResultado, COR.preto);
  ret(ctx, 12, yResultado, L - 24, alturaResultado, info.perfeita ? COR.verde : COR.painel);
  escreverLinhas(ctx, resultado, L / 2, yResultado + 6, info.perfeita ? COR.preto : COR.amarelo, 'center', FONTE_RESULTADO, 18);
  escreverLinhas(ctx, perfeita, L / 2, yResultado + 6 + resultado.length * 18, COR.preto, 'center');

  // Os jogos, um por linha, com o placar em números de pixel.
  escrever(ctx, info.textos?.matches ?? 'JOGOS', 14, yTituloJogos, COR.azul);
  for (const linha of jogos) {
    ret(ctx, 12, linha.y - 2, L - 24, linha.altura, COR.painel);
    escreverLinhas(ctx, linha.fase, 16, linha.y, COR.nevoa);
    const placar = `${linha.jogo.placar[0]} x ${linha.jogo.placar[1]}`;
    numeros(ctx, placar, L - 16 - larguraNumeros(placar, 2), linha.y + 1,
      linha.jogo.venceu ? COR.verde : linha.jogo.empate ? COR.amarelo : COR.salmao, 2);
    escreverLinhas(ctx, linha.adversaria, 16, linha.y + linha.fase.length * ENTRELINHA + 2, COR.branco);
  }

  // Destaques da campanha.
  for (const destaque of destaques) {
    escreverLinhas(ctx, destaque.rotulo, 14, destaque.y, COR.azul);
    escreverLinhas(ctx, destaque.valor, 14, destaque.yValor, COR.branco);
  }

  // Escalação (só nomes, sem fotos).
  escreverLinhas(ctx, tituloEscalacao, 14, yTituloEscalacao, COR.azul);
  for (const linha of escalacao) {
    escreverLinhas(ctx, linha.esquerda, 14, linha.y, COR.nevoa);
    escreverLinhas(ctx, linha.direita, L / 2 + 2, linha.y, COR.nevoa);
  }

  escreverLinhas(ctx, aviso, L / 2, yAviso, COR.lilas, 'center');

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
