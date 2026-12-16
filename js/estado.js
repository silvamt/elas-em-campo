// Salvamento local do progresso (só no aparelho de quem joga; nada sai dele).

const CHAVE = 'elas-em-campo:estado:v1';

export function salvar(estado) {
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch { /* sem espaço ou modo privado: segue sem salvar */ }
}

export function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    return bruto ? JSON.parse(bruto) : null;
  } catch { return null; }
}

export function apagar() {
  try { localStorage.removeItem(CHAVE); } catch { /* nada a fazer */ }
}
