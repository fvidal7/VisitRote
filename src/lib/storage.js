// Espelho local (localStorage). Tudo aqui é best-effort: se o navegador
// recusar (aba anônima, cota cheia), o app segue só com o estado em memória.

export function readJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* segue o jogo */
  }
}
