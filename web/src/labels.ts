import type { Status, Work } from '../../shared/api.ts'
import { STYLE_NAMES, type Ratio, type Size, type Style } from '../../shared/recipe.ts'

export const STATUS_NAMES: Record<Status, string> = {
  queued: 'Menunggu',
  running: 'Dikerjakan',
  done: 'Jadi',
  failed: 'Gagal',
  cancelled: 'Dibatalkan',
}

export const RATIO_NAMES: Record<Ratio, string> = { '1:1': 'Persegi', '3:2': 'Mendatar', '2:3': 'Tegak', '16:9': 'Lebar' }
export const SIZE_NAMES: Record<Size, string> = { small: 'Kecil', medium: 'Sedang', large: 'Besar' }

export const STYLE_HINTS: Record<Style, string> = {
  flow: 'Sapuan mengikuti angin',
  landscape: 'Langit, bukit, dan air',
  geometry: 'Ubin lingkaran dan segitiga',
  crystal: 'Pecahan kaca berwarna',
  chords: 'Akor panjang yang tenang',
  melody: 'Petikan dan melodi',
  rhythm: 'Tabuhan, bas, dan petikan',
}

export const isActive = ({ status }: Pick<Work, 'status'>) => status === 'queued' || status === 'running'

/** Keterangan untuk pembaca layar. Teks pengguna tidak dipakai di halaman bagikan, jadi boleh kosong. */
export const describe = ({ style, title }: Pick<Work, 'style' | 'title'>) => `${title}, gaya ${STYLE_NAMES[style]}`

export const fileSize = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`
