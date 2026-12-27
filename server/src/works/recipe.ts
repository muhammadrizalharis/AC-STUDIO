/** Pemeriksaan resep dari API, dengan nilai bawaan untuk isian yang tidak dikirim. */
import {
  KINDS, MAX_SEED, MAX_TEXT, RATIOS, SECONDS, SIZES, STYLES, stylesOf, type Recipe,
} from '../../../shared/recipe.ts'
import { choice, FieldError, integer, optional, text, type Values } from '../base/fields.ts'

export const recipeFields = {
  kind: choice('Jenis', KINDS),
  style: choice('Gaya', STYLES),
  text: optional(text('Teks', { min: 0, max: MAX_TEXT })),
  seed: optional(integer('Benih', 0, MAX_SEED)),
  ratio: optional(choice('Bentuk', RATIOS)),
  size: optional(choice('Ukuran', SIZES)),
  detail: optional(integer('Kerapatan', 1, 10)),
  seconds: optional(integer('Lama', 0, 30)),
}

export const randomSeed = () => Math.floor(Math.random() * (MAX_SEED + 1))

/** Isian yang tidak berlaku untuk jenisnya diganti nilai tetap, supaya resep yang sama selalu tertulis sama. */
export function completeRecipe(given: Values<typeof recipeFields>): Recipe {
  const { kind, style } = given
  if (!stylesOf(kind).includes(style)) throw new FieldError('Gaya ini bukan untuk jenis karya tersebut.')
  const { min, max, usual } = SECONDS[kind]
  const seconds = kind === 'image' ? 0 : (given.seconds ?? usual)
  if (seconds < min || seconds > max) throw new FieldError(`Lama harus ${min}–${max} detik.`)
  return {
    kind,
    style,
    text: given.text ?? '',
    seed: given.seed ?? randomSeed(),
    ratio: kind === 'audio' ? '1:1' : (given.ratio ?? '3:2'),
    size: kind === 'audio' ? 'small' : (given.size ?? 'medium'),
    detail: given.detail ?? 5,
    seconds,
  }
}
