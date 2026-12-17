// Animações em 8 bits do Elas em Campo. Todas são ilustração: o resultado
// (sorteio, placar, cartões) já foi decidido antes pelo jogo ou pelo motor.
// Cada função recebe o elemento onde desenhar e devolve o controle de animar()
// (com parar() e a promessa fim), para o botão "pular" funcionar sempre.

import { COR, PISCA_MS, criarPalco, ret, sprite, animar, lerp, suave, numeros, larguraNumeros } from './pixel.js';
import { t } from './textos.js';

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
  const { ctx } = criarPalco(elemento, L, A, t('canvas.shuffle'));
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
  const { ctx } = criarPalco(elemento, L, A, t('canvas.draw_slot', { teams: opcoes.join(', ') }));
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

// ---------------------------------------------------------------------------
// Sorteio do grupo do Torneio das Lendas: as três adversárias aparecem uma a
// uma; cada caixa pisca entre outras seleções históricas antes de parar na
// sorteada. Troca no máximo a cada PISCA_MS (menos de 3 vezes por segundo).
// ---------------------------------------------------------------------------

export function sorteioGrupo(elemento, finais, candidatas) {
  const L = 224, A = 100;
  const { ctx } = criarPalco(elemento, L, A, t('canvas.draw_group', { teams: finais.join(', ') }));
  const PISCADAS = 4; // trocas de nome em cada caixa antes de parar
  const fase = PISCADAS * PISCA_MS + 300; // duração de cada caixa
  const total = finais.length * fase + 700;
  const lista = candidatas.length ? candidatas : finais;
  return animar((t) => {
    ret(ctx, 0, 0, L, A, COR.fundo);
    finais.forEach((nome, i) => {
      const y = 8 + i * 30;
      const local = t - i * fase;
      const parou = local >= PISCADAS * PISCA_MS;
      const vazia = local < 0;
      const mostrado = vazia ? '?' : (parou ? nome : lista[(i * 7 + Math.floor(local / PISCA_MS)) % lista.length]);
      ret(ctx, 6, y + 2, L - 10, 24, COR.preto);
      ret(ctx, 4, y, L - 10, 24, parou ? COR.verde : (vazia ? COR.painel : COR.lilas));
      ret(ctx, 4, y, L - 10, 2, parou ? COR.branco : COR.roxo);
      texto(ctx, mostrado, L / 2 - 1, y + 8, vazia ? COR.nevoa : COR.preto, 'center');
      if (parou) sprite(ctx, ['....#', '...##', '#.##.', '###..', '.#...'], 10, y + 9, { '#': COR.preto }, 1);
    });
    return t < total;
  });
}

// ---------------------------------------------------------------------------
// Partida: campo visto de cima, jogadoras em bloco e a bola em lances curtos
// que ilustram os eventos já calculados pelo motor (gol, pênalti, cartão).
// Depois do tempo normal, se houver, a disputa de pênaltis cobrança a cobrança.
// ---------------------------------------------------------------------------

// Cores dos dois lados: camisa e calção (e a camisa da goleira).
const LADOS = [
  { camisa: COR.verde, calcao: COR.roxo, goleira: COR.azul },
  { camisa: COR.laranja, calcao: COR.branco, goleira: COR.rosa }
];

// Gerador simples só para a ilustração (não mexe no sorteio do jogo).
function geradorLance(semente) {
  let s = (semente * 2654435761) >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const PL = 192, PA = 120;           // tamanho do palco da partida
const TOPO = 16;                    // faixa do placar
const CAMPO = { x0: 4, x1: 187, y0: 18, y1: 115 };
const MEIO_Y = 67;

function desenharCampo(ctx) {
  // Gramado em faixas chapadas.
  for (let x = 0; x < PL; x += 16) ret(ctx, x, TOPO, 16, PA - TOPO, (x / 16) % 2 ? COR.grama2 : COR.grama1);
  const b = COR.branco;
  const { x0, x1, y0, y1 } = CAMPO;
  ret(ctx, x0, y0, x1 - x0 + 1, 1, b); ret(ctx, x0, y1, x1 - x0 + 1, 1, b);
  ret(ctx, x0, y0, 1, y1 - y0 + 1, b); ret(ctx, x1, y0, 1, y1 - y0 + 1, b);
  ret(ctx, 96, y0, 1, y1 - y0 + 1, b);
  // Círculo central, ponto a ponto.
  for (let a = 0; a < 64; a++) {
    const ang = (a / 64) * Math.PI * 2;
    ret(ctx, 96 + Math.round(Math.cos(ang) * 12), MEIO_Y + Math.round(Math.sin(ang) * 12), 1, 1, b);
  }
  // Grandes áreas, pequenas áreas, marcas do pênalti e gols.
  for (const lado of [0, 1]) {
    const xa = lado ? x1 - 27 : x0;
    ret(ctx, xa, 43, 28, 1, b); ret(ctx, xa, 91, 28, 1, b);
    ret(ctx, lado ? xa : x0 + 27, 43, 1, 49, b);
    const xp = lado ? x1 - 9 : x0;
    ret(ctx, xp, 57, 10, 1, b); ret(ctx, xp, 77, 10, 1, b);
    ret(ctx, lado ? xp : x0 + 9, 57, 1, 21, b);
    ret(ctx, lado ? 168 : 23, MEIO_Y, 1, 1, b);
    const xg = lado ? x1 + 1 : 0;
    ret(ctx, xg, 59, 4, 1, b); ret(ctx, xg, 75, 4, 1, b);
    ret(ctx, lado ? xg + 3 : xg, 59, 1, 17, b);
  }
}

function jogadora(ctx, x, y, cores, goleira = false) {
  ret(ctx, x - 1, y + 3, 5, 1, COR.preto);                  // sombra
  ret(ctx, x - 2, y - 4, 5, 4, goleira ? cores.goleira : cores.camisa);
  ret(ctx, x - 2, y, 5, 2, cores.calcao);
  ret(ctx, x - 1, y - 6, 3, 2, COR.preto);                  // cabeça em bloco
}

function bola(ctx, x, y) {
  ret(ctx, x, y + 1, 2, 2, COR.preto);
  ret(ctx, x - 1, y - 1, 3, 3, COR.branco);
}

// Posições de base (o lado 0 ataca para a direita; o lado 1 é o espelho).
const BASE = [[14, MEIO_Y], [42, 46], [42, 88], [70, 54], [70, 80], [88, MEIO_Y]];

function faixaPlacar(ctx, placar, minuto) {
  ret(ctx, 0, 0, PL, TOPO, COR.preto);
  ret(ctx, 4, 4, 6, 5, LADOS[0].camisa); ret(ctx, 4, 9, 6, 3, LADOS[0].calcao);
  ret(ctx, PL - 10, 4, 6, 5, LADOS[1].camisa); ret(ctx, PL - 10, 9, 6, 3, LADOS[1].calcao);
  const s = `${placar[0]} x ${placar[1]}`;
  numeros(ctx, s, Math.round((PL - larguraNumeros(s, 2)) / 2), 3, COR.branco, 2);
  if (minuto !== null) texto(ctx, `${minuto}'`, 16, 4, COR.nevoa);
}

function faixaTexto(ctx, s, y, fundo = COR.preto, cor = COR.branco) {
  ctx.font = FONTE;
  const l = Math.ceil(ctx.measureText(s).width) + 8;
  const x = Math.round((PL - l) / 2);
  ret(ctx, x + 2, y + 2, l, 12, COR.preto);
  ret(ctx, x, y, l, 12, fundo);
  texto(ctx, s, PL / 2, y + 2, cor, 'center');
}

/** Árbitra em pixel levantando o cartão: cor, ícone e texto juntos. */
function cenaCartao(ctx, ev, tempo) {
  ret(ctx, 34, 26, 128, 86, COR.preto);
  ret(ctx, 32, 24, 128, 86, COR.nevoa);
  ret(ctx, 32, 24, 128, 2, COR.branco);
  // Árbitra (silhueta genérica): cabeça, camisa e calção escuros, pernas.
  const ax = 58, ay = 46;
  ret(ctx, ax + 2, ay, 8, 8, COR.roxo);
  ret(ctx, ax, ay + 9, 12, 16, COR.preto);
  ret(ctx, ax, ay + 25, 12, 6, COR.painel);
  ret(ctx, ax + 1, ay + 31, 4, 12, COR.roxo); ret(ctx, ax + 7, ay + 31, 4, 12, COR.roxo);
  ret(ctx, ax - 3, ay + 10, 3, 12, COR.preto);               // braço baixo
  // Braço que sobe com o cartão.
  const k = suave(tempo / 380);
  const alto = Math.round(lerp(0, 16, k));
  ret(ctx, ax + 12, ay + 10 - alto, 3, 12, COR.preto);
  const segundo = ev.tipo === 'segundo_amarelo';
  const vermelho = ev.tipo === 'vermelho' || (segundo && tempo > 750);
  const cx = ax + 12, cy = ay - 6 - alto;
  if (k > 0.6) {
    ret(ctx, cx + 1, cy + 1, 10, 13, COR.preto);
    ret(ctx, cx, cy, 10, 13, vermelho ? COR.vermelho : COR.amarelo);
    // Ícone no cartão, para não depender só da cor: "!" no amarelo, "X" no vermelho.
    if (vermelho) sprite(ctx, ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], cx + 2, cy + 4, { '#': COR.branco }, 1);
    else sprite(ctx, ['#', '#', '#', '.', '#'], cx + 4, cy + 4, { '#': COR.preto }, 1);
  }
  // Quem levou: uma jogadora do lado punido, ao lado da árbitra.
  jogadora(ctx, 124, 74, LADOS[ev.lado]);
  const rotulo = segundo
    ? (tempo > 750 ? t('canvas.red_card') : t('canvas.second_yellow'))
    : ev.tipo === 'vermelho' ? t('canvas.red_card') : t('canvas.yellow_card');
  texto(ctx, rotulo, 96, 96, COR.preto, 'center');
}

/** Troca vista da lateral, na mesma linguagem visual dos cartões. */
function cenaSubstituicao(ctx, ev, tempo) {
  const cores = LADOS[ev.lado];
  ret(ctx, 44, 35, 108, 62, COR.preto);
  ret(ctx, 42, 33, 108, 62, COR.nevoa);
  ret(ctx, 42, 33, 108, 2, COR.branco);
  ret(ctx, 42, 35, 108, 29, COR.grama2);
  ret(ctx, 42, 64, 108, 1, COR.branco);

  // Duas trajetórias separadas: sai à esquerda, entra à direita.
  const k = suave((tempo - 80) / 590);
  jogadora(ctx, 64, lerp(54, 77, k), cores);
  jogadora(ctx, 128, lerp(77, 54, k), cores);
  const setaCima = ['..#..', '.###.', '#####', '..#..', '..#..', '..#..', '..#..'];
  sprite(ctx, [...setaCima].reverse(), 81, 55, { '#': COR.branco }, 1);
  sprite(ctx, setaCima, 106, 55, { '#': COR.branco }, 1);
  texto(ctx, t('canvas.substitution'), PL / 2, 85, COR.preto, 'center');
}

/** Cena de gol: a bola entra e a tela alterna (menos de 3 trocas por segundo). */
function cenaGol(ctx, ev, tempo, placar) {
  const troca = Math.floor(tempo / PISCA_MS) % 2;
  ret(ctx, 0, TOPO, PL, PA - TOPO, troca ? COR.roxo : COR.painel);
  ret(ctx, 22, 30, 148, 76, COR.preto);
  ret(ctx, 20, 28, 148, 76, COR.fundo);
  ctx.font = '16px "Elas Pixel", monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.fillStyle = COR.verde;
  ctx.fillText(t('canvas.goal'), 96, 36);
  const s = `${placar[0]} x ${placar[1]}`;
  numeros(ctx, s, Math.round((PL - larguraNumeros(s, 5)) / 2), 64, COR.branco, 5);
  jogadora(ctx, 32, 98, LADOS[ev.lado]);
  jogadora(ctx, 160, 98, LADOS[ev.lado]);
}

/** Mesma cobrança vista de frente na partida e na disputa de desempate. */
function cenaCobranca(ctx, k, u, n, durantePartida = false) {
  if (durantePartida) ret(ctx, 0, TOPO, PL, PA - TOPO, COR.fundo);
  // Gol visto de frente, com a rede em grade.
  ret(ctx, 0, 20, PL, 64, COR.fundo);
  for (let y = 84; y < PA; y += 6) ret(ctx, 0, y, PL, 6, (y / 6) % 2 ? COR.grama1 : COR.grama2);
  for (let x = 42; x < 150; x += 6) ret(ctx, x, 38, 1, 46, COR.painel);
  for (let y = 38; y < 84; y += 6) ret(ctx, 42, y, 108, 1, COR.painel);
  ret(ctx, 40, 36, 112, 2, COR.branco); ret(ctx, 40, 36, 2, 48, COR.branco); ret(ctx, 150, 36, 2, 48, COR.branco);
  // Para onde vai a bola e para onde pula a goleira (só ilustração).
  const r = geradorLance(n * 31 + k.lado + 5);
  const lado = r() < 0.5 ? -1 : 1;
  const alto = r() < 0.5;
  let alvo = [96 + lado * 36, alto ? 48 : 70];
  let pulo = -lado;                                     // gol: a goleira erra o canto
  let rotulo = t('canvas.goal');
  if (!k.convertido) {
    if (n % 3 === 2) { alvo = [96 + lado * 66, 30]; rotulo = t('canvas.missed_shot'); }   // por cima e para fora
    else { pulo = lado; rotulo = t('canvas.saved'); alvo = [96 + lado * 30, 62]; }
  }
  const kv = suave((u - 250) / 420);
  // Goleira do lado que defende: em pé ou esticada no pulo.
  const gl = LADOS[1 - k.lado];
  if (kv <= 0) {
    ret(ctx, 91, 56, 10, 14, gl.goleira); ret(ctx, 93, 50, 6, 6, COR.preto);
    ret(ctx, 91, 70, 10, 4, gl.calcao); ret(ctx, 92, 74, 3, 10, COR.preto); ret(ctx, 97, 74, 3, 10, COR.preto);
  } else {
    const gx = Math.round(lerp(96, 96 + pulo * 30, kv));
    ret(ctx, gx - 12, 62, 24, 8, gl.goleira);
    ret(ctx, pulo > 0 ? gx + 12 : gx - 18, 62, 6, 6, COR.preto);
    ret(ctx, pulo > 0 ? gx - 18 : gx + 12, 64, 6, 4, gl.calcao);
  }
  // Cobradora e bola.
  ret(ctx, 72, 100, 8, 8, LADOS[k.lado].camisa); ret(ctx, 72, 108, 8, 4, LADOS[k.lado].calcao);
  const bxy = kv <= 0 ? [96, 110] : [lerp(96, alvo[0], kv), lerp(110, alvo[1], kv)];
  const raio = kv < 0.5 ? 3 : 2;
  ret(ctx, bxy[0] - raio, bxy[1] - raio, raio * 2, raio * 2, COR.branco);
  ret(ctx, bxy[0] - raio, bxy[1] + raio, raio * 2, 1, COR.preto);
  if (durantePartida && u < 700) faixaTexto(ctx, t('canvas.penalty'), TOPO + 3);
  if (u >= 700) {
    const resultado = durantePartida && !k.convertido ? t('canvas.penalty_lost') : rotulo;
    faixaTexto(ctx, resultado, 88, k.convertido ? COR.verde : COR.vermelho, k.convertido ? COR.preto : COR.branco);
  }
}

export function partidaAnimada(elemento, jogo, avisos = {}) {
  const { ctx } = criarPalco(elemento, PL, PA, t('canvas.match'));
  const sorte = geradorLance(jogo.numero * 97 + jogo.placar[0] * 7 + jogo.placar[1]);
  const MS_MINUTO = 55;
  const DUR = { gol: 2400, gol_penalti: 1850, penalti_perdido: 1500, amarelo: 1500, segundo_amarelo: 1800, vermelho: 1600, substituicao: 1050 };
  const eventos = jogo.eventos;
  const primeiroTempoExtra = (jogo.acrescimos?.primeiro_tempo_segundos ?? 0) / 60;
  const segundoTempoExtra = (jogo.acrescimos?.segundo_tempo_segundos ?? 0) / 60;
  const inicioSegundoTempo = 45 + primeiroTempoExtra;
  const fimJogo = 90 + primeiroTempoExtra + segundoTempoExtra;
  const minutoVisivel = (tempoJogo) => {
    if (tempoJogo < 45) return Math.floor(tempoJogo);
    if (primeiroTempoExtra > 0 && tempoJogo < inicioSegundoTempo) {
      return `45+${Math.max(1, Math.ceil(tempoJogo - 45))}`;
    }
    if (tempoJogo < 90 + primeiroTempoExtra) {
      return Math.max(46, 45 + Math.floor(tempoJogo - inicioSegundoTempo));
    }
    if (segundoTempoExtra > 0 && tempoJogo < fimJogo) {
      return `90+${Math.max(1, Math.ceil(tempoJogo - 90 - primeiroTempoExtra))}`;
    }
    return segundoTempoExtra > 0 ? `90+${Math.ceil(segundoTempoExtra)}` : 90;
  };
  const rotuloMinutoEvento = (ev) => ev.acrescimo ? `${ev.minuto}+${ev.acrescimo}` : ev.minuto;
  const placar = [0, 0];
  const emCampo = [6, 6];
  let relogio = 0;          // ms de jogo corrido (fora das cenas)
  let ultimo = 0;
  let idx = 0;
  let cena = null;          // { ev, inicio, bolaDe }
  let fimTempo = null;      // instante em que o tempo regulamentar e os acréscimos acabaram
  let penal = null;         // estado da disputa de pênaltis
  let minutoAvisado = null;
  // O passe fica pausado durante a cena e retoma do mesmo ponto.
  const MS_PASSE = 440;
  let bolaDe = [96, MEIO_Y], bolaPara = null, bolaT = 0;
  const coordenadasBola = () => {
    if (!bolaPara) return bolaDe;
    const k = suave(bolaT / MS_PASSE);
    return [lerp(bolaDe[0], bolaPara[0], k), lerp(bolaDe[1], bolaPara[1], k)];
  };

  const posicoes = (lado, t) => BASE.slice(0, emCampo[lado]).map(([x, y], i) => {
    const ox = Math.sin(t / 420 + i * 1.7 + lado) * 3;
    const oy = Math.cos(t / 530 + i * 2.3 + lado * 2) * 3;
    return [lado ? PL - x + ox : x + ox, y + oy, i === 0];
  });

  const alvoPasse = (t) => {
    const alvos = [0, 1].flatMap((lado) =>
      posicoes(lado, t).slice(1).map(([x, y]) => [x + (lado ? -3 : 3), y]));
    const dist = ([x, y]) => Math.hypot(x - bolaDe[0], y - bolaDe[1]);
    const longe = alvos.filter((p) => dist(p) >= 22);
    return longe.length ? longe[Math.floor(sorte() * longe.length)] :
      alvos.reduce((a, b) => dist(a) >= dist(b) ? a : b);
  };

  const desenharJogo = (t, bx, by, minuto) => {
    desenharCampo(ctx);
    for (const lado of [0, 1]) for (const [x, y, gk] of posicoes(lado, t)) jogadora(ctx, x, y, LADOS[lado], gk);
    bola(ctx, bx, by);
    faixaPlacar(ctx, placar, minuto);
  };

  const quadroPenaltis = (t) => {
    const p = jogo.penaltis;
    if (!penal) penal = { inicio: t, mostradas: 0 };
    const POR = 1250;
    const dt = t - penal.inicio;
    const n = Math.floor(dt / POR);
    if (n >= p.cobrancas.length) return dt < p.cobrancas.length * POR + 900;
    const k = p.cobrancas[n];
    const u = dt - n * POR;
    if (u >= 700 && penal.mostradas <= n) { penal.mostradas = n + 1; avisos.aoCobranca?.(k); }
    // Placar das cobranças: um ícone por cobrança (verde com visto ou vermelho com X).
    ret(ctx, 0, 0, PL, 20, COR.preto);
    for (const lado of [0, 1]) {
      const y = 2 + lado * 9;
      ret(ctx, 3, y, 6, 4, LADOS[lado].camisa); ret(ctx, 3, y + 4, 6, 3, LADOS[lado].calcao);
      const feitas = p.cobrancas.slice(0, penal.mostradas).filter((c) => c.lado === lado).slice(-12);
      feitas.forEach((c, i) => {
        const x = 13 + i * 9;
        ret(ctx, x, y, 7, 7, c.convertido ? COR.verde : COR.vermelho);
        const icone = c.convertido ? ['.....', '....#', '...#.', '#.#..', '.#...'] : ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'];
        sprite(ctx, icone, x + 1, y + 1, { '#': c.convertido ? COR.preto : COR.branco }, 1);
      });
    }
    const ultima = penal.mostradas ? p.cobrancas[penal.mostradas - 1].placar : [0, 0];
    const s = `${ultima[0]} x ${ultima[1]}`;
    numeros(ctx, s, PL - 4 - larguraNumeros(s, 2), 4, COR.branco, 2);
    cenaCobranca(ctx, k, u, n);
    return true;
  };

  return animar((tempo) => {
    const dt = tempo - ultimo;
    ultimo = tempo;
    if (penal || (fimTempo !== null && tempo - fimTempo > 900 && jogo.penaltis)) return quadroPenaltis(tempo);

    // Cena de um evento em curso.
    if (cena) {
      const u = tempo - cena.inicio;
      const ev = cena.ev;
      const rotuloMinuto = rotuloMinutoEvento(ev);
      if (ev.tipo === 'gol_penalti' || ev.tipo === 'penalti_perdido') {
        faixaPlacar(ctx, placar, rotuloMinuto);
        cenaCobranca(ctx, { lado: ev.lado, convertido: ev.tipo === 'gol_penalti' }, u, Number(ev.minuto), true);
      } else if (ev.tipo === 'gol') {
        const atacaDireita = ev.lado === 0;
        const de = cena.bolaDe;
        const ate = [atacaDireita ? 190 : 1, cena.alturaGol];
        if (u < 700) {
          const k = suave(u / 700);
          desenharJogo(tempo, lerp(de[0], ate[0], k), lerp(de[1], ate[1], k), rotuloMinuto);
        } else cenaGol(ctx, ev, u - 700, placar);
      } else {
        desenharJogo(tempo, ...cena.bolaDe, rotuloMinuto);
        if (ev.tipo === 'substituicao') cenaSubstituicao(ctx, ev, u);
        else cenaCartao(ctx, ev, u);
      }
      if (u < DUR[ev.tipo]) return true;
      if (ev.tipo === 'vermelho' || ev.tipo === 'segundo_amarelo') emCampo[ev.lado] = Math.max(2, emCampo[ev.lado] - 1);
      if (ev.tipo === 'gol' || ev.tipo === 'gol_penalti') {
        bolaDe = [96, MEIO_Y]; bolaPara = null; bolaT = 0;
      }
      cena = null;
      return true;
    }

    // Tempo normal correndo.
    if (fimTempo === null) relogio += dt;
    const tempoJogo = relogio / MS_MINUTO;
    const minuto = minutoVisivel(tempoJogo);
    if (minuto !== minutoAvisado) { minutoAvisado = minuto; avisos.aoMinuto?.(minuto); }
    if (idx < eventos.length && (eventos[idx].tempoJogo ?? eventos[idx].minuto) <= tempoJogo) {
      const ev = eventos[idx++];
      if (ev.placar) { placar[0] = ev.placar[0]; placar[1] = ev.placar[1]; }
      cena = { ev, inicio: tempo, bolaDe: coordenadasBola(), alturaGol: MEIO_Y - 3 + Math.round(sorte() * 6) };
      avisos.aoEvento?.(ev);
      return true;
    }
    if (tempoJogo >= fimJogo && idx >= eventos.length) {
      const [bx, by] = coordenadasBola();
      if (fimTempo === null) { fimTempo = tempo; avisos.aoFimTempo?.(); }
      desenharJogo(tempo, bx, by, minutoVisivel(tempoJogo));
      faixaTexto(ctx, jogo.penaltis ? t('canvas.penalties') : t('canvas.full_time'), 60);
      return tempo - fimTempo < 1000 || Boolean(jogo.penaltis);
    }
    if (!bolaPara) bolaPara = alvoPasse(tempo);
    bolaT += dt;
    if (bolaT >= MS_PASSE) {
      bolaDe = bolaPara;
      bolaPara = alvoPasse(tempo);
      bolaT %= MS_PASSE;
    }
    desenharJogo(tempo, ...coordenadasBola(), minuto);
    return true;
  }, 180000);
}

// ---------------------------------------------------------------------------
// Título: troféu genérico em pixel (taça de duas alças, desenhada para o jogo,
// sem imitar nenhuma taça oficial) e confete caindo.
// ---------------------------------------------------------------------------

const TROFEU = [
  '...pppppppppp...',
  'aa.pyyyyyyyop.aa',
  'a..pyyyyyyyop..a',
  'a..pyyyyyyyop..a',
  '.a.pyyyyyyyop.a.',
  '..apyyyyyyyopa..',
  '...pyyyyyyyop...',
  '....pyyyyyop....',
  '.....pyyyop.....',
  '......pyop......',
  '.......yo.......',
  '.......yo.......',
  '......pyop......',
  '.....pyyyop.....',
  '....pppppppp....',
  '....pvvvvvvp....',
  '....pvvvvvvp....',
  '....pppppppp....'
];

function desenharTrofeu(ctx, x, y) {
  sprite(ctx, TROFEU, x, y, { p: COR.preto, y: COR.amarelo, o: COR.laranja, a: COR.amarelo, v: COR.roxo }, 3);
}

export function titulo(elemento, animado = true) {
  const L = 160, A = 96;
  const { ctx } = criarPalco(elemento, L, A, t('canvas.trophy'));
  const tx = Math.round((L - 16 * 3) / 2), ty = 14;
  const sorte = geradorLance(2027);
  const cores = [COR.rosa, COR.verde, COR.azul, COR.lilas, COR.amarelo, COR.laranja];
  const confete = Array.from({ length: 48 }, () => ({
    x: sorte() * L, y: -sorte() * A, v: 0.025 + sorte() * 0.035, cor: cores[Math.floor(sorte() * cores.length)],
    fase: sorte() * 6, chao: A - 3 - Math.floor(sorte() * 4)
  }));
  const quadro = (t) => {
    ret(ctx, 0, 0, L, A, COR.fundo);
    for (let x = 0; x < L; x += 16) ret(ctx, x, A - 8, 16, 8, (x / 16) % 2 ? COR.grama2 : COR.grama1);
    desenharTrofeu(ctx, tx, ty);
    for (const c of confete) {
      const y = Math.min(c.chao, c.y + c.v * t);
      const x = c.x + (y < c.chao ? Math.sin(t / 300 + c.fase) * 3 : 0);
      ret(ctx, x, y, 2, y < c.chao ? 2 : 1, c.cor);
    }
  };
  if (!animado) { quadro(100000); return null; }
  return animar((t) => { quadro(t); return t < 4200; });
}
