/** Resep karya: semua yang menentukan hasilnya, beserta batas dan harganya. Dipakai server dan tampilan. */
export const KINDS = ['image', 'animation', 'audio'] as const
export const PICTURE_STYLES = ['flow', 'landscape', 'geometry', 'crystal'] as const
export const AUDIO_STYLES = ['chords', 'melody', 'rhythm'] as const
export const STYLES = [...PICTURE_STYLES, ...AUDIO_STYLES] as const
export const RATIOS = ['1:1', '3:2', '2:3', '16:9'] as const
export const SIZES = ['small', 'medium', 'large'] as const

export type Kind = (typeof KINDS)[number]
export type PictureStyle = (typeof PICTURE_STYLES)[number]
export type AudioStyle = (typeof AUDIO_STYLES)[number]
export type Style = (typeof STYLES)[number]
export type Ratio = (typeof RATIOS)[number]
export type Size = (typeof SIZES)[number]

export interface Recipe {
  kind: Kind
  style: Style
  text: string
  seed: number
  ratio: Ratio
  size: Size
  /** 1 (longgar) sampai 10 (rapat). */
  detail: number
  /** Lama animasi atau audio. Selalu 0 untuk gambar. */
  seconds: number
}

export const MAX_SEED = 999_999_999
export const MAX_TEXT = 200
export const FRAMES_PER_SECOND = 12

export const KIND_NAMES: Record<Kind, string> = { image: 'Gambar', animation: 'Animasi', audio: 'Audio' }

export const STYLE_NAMES: Record<Style, string> = {
  flow: 'Aliran',
  landscape: 'Pemandangan',
  geometry: 'Geometri',
  crystal: 'Kristal',
  chords: 'Akor',
  melody: 'Nada',
  rhythm: 'Irama',
}

/** Lama yang boleh dipilih, dalam detik. */
export const SECONDS: Record<Kind, { min: number; max: number; usual: number }> = {
  image: { min: 0, max: 0, usual: 0 },
  animation: { min: 1, max: 4, usual: 2 },
  audio: { min: 5, max: 30, usual: 15 },
}

/** Sisi terpanjang dalam piksel. Animasi lebih kecil karena bingkainya banyak. */
const LONGEST: Record<'image' | 'animation', Record<Size, number>> = {
  image: { small: 512, medium: 768, large: 1152 },
  animation: { small: 240, medium: 320, large: 400 },
}

export const stylesOf = (kind: Kind): readonly Style[] => (kind === 'audio' ? AUDIO_STYLES : PICTURE_STYLES)

export function dimensions({ kind, ratio, size }: Pick<Recipe, 'kind' | 'ratio' | 'size'>): { width: number; height: number } {
  if (kind === 'audio') return { width: 0, height: 0 }
  const [across, down] = ratio.split(':').map(Number) as [number, number]
  const unit = LONGEST[kind][size] / Math.max(across, down)
  return { width: Math.round(across * unit), height: Math.round(down * unit) }
}

const SIZE_PRICE: Record<Size, number> = { small: 1, medium: 2, large: 4 }

/** Harga dalam kredit, kira-kira sebanding dengan lama pengerjaannya. */
export function price({ kind, size, seconds }: Pick<Recipe, 'kind' | 'size' | 'seconds'>): number {
  switch (kind) {
    case 'image': return SIZE_PRICE[size]
    case 'animation': return SIZE_PRICE[size] * seconds
    case 'audio': return Math.ceil(seconds / 10)
  }
}
