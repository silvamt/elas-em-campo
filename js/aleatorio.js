// Gerador de números aleatórios com semente (mulberry32) e funções de sorteio.
// Usado tanto no navegador quanto nos scripts em Node, para resultados reproduzíveis.

/** Cria um gerador que devolve números em [0, 1). */
export function criarRng(semente = Date.now()) {
  let a = semente >>> 0;
  const rng = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Permite salvar e restaurar o estado do gerador.
  rng.estado = () => a;
  rng.restaurar = (s) => { a = s >>> 0; };
  return rng;
}

/** Semente aleatória para o navegador (ou Node), sem depender de dados de quem joga. */
export function sementeAleatoria() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  }
  return Math.floor(Math.random() * 2 ** 32);
}

/** Inteiro em [min, max]. */
export function inteiro(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Escolhe um item de uma lista com probabilidade uniforme. */
export function escolher(rng, lista) {
  return lista[Math.floor(rng() * lista.length)];
}

/** Escolhe um item de acordo com pesos (lista de números não negativos). */
export function escolherPonderado(rng, lista, pesos) {
  const total = pesos.reduce((s, p) => s + p, 0);
  if (total <= 0) return escolher(rng, lista);
  let r = rng() * total;
  for (let i = 0; i < lista.length; i++) {
    r -= pesos[i];
    if (r < 0) return lista[i];
  }
  return lista[lista.length - 1];
}

/** Embaralha uma cópia da lista (Fisher–Yates). */
export function embaralhar(rng, lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/** Sorteia um valor de uma distribuição de Poisson com média lambda (método de Knuth). */
export function poisson(rng, lambda) {
  const limite = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng();
  } while (p > limite);
  return k - 1;
}
