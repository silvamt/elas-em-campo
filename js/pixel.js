// Motor gráfico em 8 bits: paleta limitada, canvas de baixa resolução ampliado
// com os pixels à mostra, desenhos feitos em código e um laço de animação com
// requestAnimationFrame que sempre pode ser pulado.
//
// Regras de acessibilidade (especificação do projeto, 6.1):
// - nada pisca mais de 3 vezes por segundo (PISCA_MS >= 334 ms por troca);
// - toda animação tem botão "pular" e respeita "reduzir movimento";
// - a cor nunca é a única pista (cartões têm ícone e texto).

// Paleta de 16 cores chapadas (sem degradê). Os nomes dizem o uso principal.
export const COR = {
  preto: '#0d0719',
  fundo: '#1a0f2e',
  painel: '#2b1a4a',
  roxo: '#6a4ca3',
  lilas: '#c9a7ff',
  branco: '#f7f2ff',
  nevoa: '#d9cdef',
  verde: '#5ee08a',
  grama1: '#2f8f4e',
  grama2: '#3aa55c',
  amarelo: '#ffd400',
  vermelho: '#e0201b',
  salmao: '#ff7b7b',
  rosa: '#ff9ad5',
  azul: '#4fa3ff',
  laranja: '#ffa94d'
};

// Tempo mínimo entre duas trocas de algo que pisca: no máximo 3 por segundo.
export const PISCA_MS = 340;

/**
 * Cria um palco: um <canvas> de baixa resolução dentro do elemento dado,
 * ampliado pelo CSS com image-rendering: pixelated.
 */
export function criarPalco(elemento, largura = 160, altura = 100, rotulo = '') {
  const canvas = document.createElement('canvas');
  canvas.width = largura;
  canvas.height = altura;
  canvas.className = 'palco';
  canvas.setAttribute('role', 'img');
  if (rotulo) canvas.setAttribute('aria-label', rotulo);
  elemento.replaceChildren(canvas);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx, largura, altura };
}

export function ret(ctx, x, y, l, a, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(l), Math.round(a));
}

/**
 * Desenha um sprite descrito em texto: cada caractere é um pixel e cada letra
 * aponta para uma cor do mapa; '.' é transparente.
 */
export function sprite(ctx, linhas, x, y, cores, escala = 1) {
  linhas.forEach((linha, j) => {
    for (let i = 0; i < linha.length; i++) {
      const c = cores[linha[i]];
      if (c) ret(ctx, x + i * escala, y + j * escala, escala, escala, c);
    }
  });
}

// Fonte de números 3x5 para placares dentro do canvas (desenhada à mão).
const DIGITOS = {
  0: ['###', '#.#', '#.#', '#.#', '###'],
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['###', '..#', '###', '#..', '###'],
  3: ['###', '..#', '.##', '..#', '###'],
  4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '###', '..#', '###'],
  6: ['###', '#..', '###', '#.#', '###'],
  7: ['###', '..#', '.#.', '.#.', '.#.'],
  8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '###'],
  x: ['...', '#.#', '.#.', '#.#', '...'],
  '-': ['...', '...', '###', '...', '...']
};

/** Escreve números (e "x" ou "-") com a fonte 3x5, ampliada por `escala`. */
export function numeros(ctx, texto, x, y, cor, escala = 1) {
  let cx = x;
  for (const ch of String(texto)) {
    const d = DIGITOS[ch];
    if (d) sprite(ctx, d, cx, y, { '#': cor }, escala);
    cx += (ch === ' ' ? 2 : 4) * escala;
  }
  return cx - x;
}

/** Largura, em pixels do palco, de um texto escrito com numeros(). */
export function larguraNumeros(texto, escala = 1) {
  let l = 0;
  for (const ch of String(texto)) l += (ch === ' ' ? 2 : 4) * escala;
  return l - escala;
}

/**
 * Laço de animação. `quadro(t)` recebe o tempo em ms desde o início e devolve
 * true enquanto houver o que desenhar. Devolve um controle com parar() e uma
 * promessa `fim` que resolve quando acaba ou é pulada.
 */
export function animar(quadro, duracaoMax = 20000) {
  let id = 0;
  let inicio = 0;
  let acabou = false;
  let resolver;
  const fim = new Promise((r) => { resolver = r; });
  const terminar = () => {
    if (acabou) return;
    acabou = true;
    cancelAnimationFrame(id);
    resolver();
  };
  const passo = (agora) => {
    if (acabou) return;
    if (!inicio) inicio = agora;
    const t = agora - inicio;
    let continua = false;
    try { continua = quadro(t) && t < duracaoMax; } catch (e) { console.warn(e); }
    if (continua) id = requestAnimationFrame(passo); else terminar();
  };
  id = requestAnimationFrame(passo);
  return { parar: terminar, fim };
}

// Funções de movimento.
export const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
export const suave = (k) => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); };
