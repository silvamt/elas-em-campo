// Sons curtos em estilo chiptune, gerados na hora com a Web Audio API (sem
// arquivos de áudio). O jogo começa sem som; a pessoa liga num botão e a
// escolha fica guardada só no aparelho.

let ligado = false;
let ctx = null;

export function somLigado() { return ligado; }

export function ligarSom(sim) {
  ligado = Boolean(sim);
  if (ligado) retomarAudio();
}

/** O navegador só deixa tocar depois de um toque: chamar a cada clique. */
export function retomarAudio() {
  if (!ligado) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ligado = false; }
}

// Uma nota de onda quadrada (ou triangular), com volume baixo e final curto.
function nota(freq, inicio, dur, tipo = 'square', volume = 0.06) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, ctx.currentTime + inicio);
  g.gain.setValueAtTime(volume, ctx.currentTime + inicio);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + inicio + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + inicio);
  o.stop(ctx.currentTime + inicio + dur + 0.02);
}

// Ruído curto (torcida), feito com números aleatórios num buffer.
function ruido(inicio, dur, volume = 0.05) {
  const n = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const fonte = ctx.createBufferSource();
  fonte.buffer = buffer;
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.frequency.value = 900;
  const g = ctx.createGain();
  g.gain.value = volume;
  fonte.connect(filtro).connect(g).connect(ctx.destination);
  fonte.start(ctx.currentTime + inicio);
}

const SONS = {
  apito() { nota(1760, 0, 0.12); nota(1760, 0.16, 0.28); },
  gol() { [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.09, 0.12)); ruido(0.36, 0.9); },
  cartao() { nota(330, 0, 0.1); nota(247, 0.12, 0.18); },
  perdido() { [440, 370, 311].forEach((f, i) => nota(f, i * 0.1, 0.12, 'triangle', 0.08)); },
  sorteio() { nota(988, 0, 0.06); nota(1319, 0.08, 0.1); },
  titulo() {
    [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.14, i === 7 ? 0.5 : 0.12));
    ruido(1.0, 1.4, 0.06);
  }
};

export function tocar(nome) {
  if (!ligado || !ctx || !SONS[nome]) return;
  try { SONS[nome](); } catch { /* sem áudio, segue em silêncio */ }
}
