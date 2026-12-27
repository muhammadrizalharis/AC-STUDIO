/** Resep yang sedang disusun. Disimpan selama tab terbuka, dan bisa diisi dari karya lama. */
import { MAX_SEED, type Recipe } from '../../../shared/recipe.ts'

const KEY = 'resep'

export const randomSeed = () => Math.floor(Math.random() * (MAX_SEED + 1))

export function loadDraft(): Recipe {
  const saved = sessionStorage.getItem(KEY)
  return saved
    ? (JSON.parse(saved) as Recipe)
    : { kind: 'image', style: 'flow', text: '', seed: randomSeed(), ratio: '3:2', size: 'medium', detail: 5, seconds: 0 }
}

export function saveDraft({ kind, style, text, seed, ratio, size, detail, seconds }: Recipe): void {
  sessionStorage.setItem(KEY, JSON.stringify({ kind, style, text, seed, ratio, size, detail, seconds }))
}
