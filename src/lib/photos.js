import imageCompression from 'browser-image-compression'

export const BUCKET = 'fotos'
export const MAX_POR_VISITA = 12

// Foto de celular tem 4 MB e 4000px de largura — subir isso no 4G da
// praia é sofrimento. 1600px e ~0,4 MB continuam ótimos na tela e
// cabem uns milhares no 1 GB do plano free.
const OPCOES = {
  maxWidthOrHeight: 1600,
  maxSizeMB: 0.4,
  useWebWorker: true,
  fileType: 'image/jpeg',
  initialQuality: 0.8,
}

export async function comprimir(file) {
  // Se a compressão falhar (formato exótico, worker bloqueado),
  // sobe o original em vez de perder a foto.
  try {
    return await imageCompression(file, OPCOES)
  } catch {
    return file
  }
}

// fotos/<couple_id>/<visit_id>/<uuid>.jpg — o couple_id vem primeiro
// porque a policy do Storage separa os casais pela primeira pasta.
export function caminhoDaFoto(coupleId, visitId) {
  return `${coupleId}/${visitId}/${crypto.randomUUID()}.jpg`
}

export function formatBytes(bytes) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
