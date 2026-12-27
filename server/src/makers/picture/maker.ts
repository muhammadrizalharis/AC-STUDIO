import { mix, ramp, type Rgb } from '../../../../shared/color.ts'
import type { Mood, Palette } from '../../../../shared/mood.ts'
import type { Surface } from './surface.ts'

export interface Scene {
  seed: number
  /** Ukuran kanvas dalam piksel. */
  width: number
  height: number
  /** Sisi terpendek. Semua ukuran benda dihitung darinya, supaya susunannya sama di segala ukuran. */
  unit: number
  mood: Mood
  palette: Palette
  /** 1–10. */
  detail: number
}

/**
 * Menggambar satu bingkai penuh. `time` 0 sampai kurang dari 1, dan bingkai terakhir harus menyambung ke yang
 * pertama. Tiap `yield` melaporkan bagian yang sudah selesai (0–1).
 */
export type Paint = (surface: Surface, time: number) => Generator<number>

/** Satu warna dari versi redupnya sampai versi terangnya, dalam 64 langkah. */
export const toneSteps = (color: Rgb) => ramp([mix(color, [10, 8, 20], 0.28), color, mix(color, [255, 250, 240], 0.3)], 64)

/** Bagian yang acak ditentukan sekali di sini, lalu dipakai semua bingkai. */
export type PictureMaker = (scene: Scene) => Paint
