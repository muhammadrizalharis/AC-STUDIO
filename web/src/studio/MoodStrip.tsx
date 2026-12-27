import { hex } from '../../../shared/color.ts'
import { moodOf, paletteOf } from '../../../shared/mood.ts'

/** Palet yang akan dipakai, dihitung di peramban dengan fungsi yang sama seperti di server. */
export function MoodStrip({ text, seed }: { text: string; seed: number }) {
  const mood = moodOf(text, seed)
  const { ground, colors } = paletteOf(mood, seed)
  return (
    <div className="grid gap-1.5">
      <div role="img" aria-label="Palet yang akan dipakai" className="flex h-8 overflow-hidden rounded-xl">
        {[ground, ...colors].map((color, i) => <span key={i} className="flex-1" style={{ background: hex(color) }} />)}
      </div>
      <p className="text-xs text-muted">
        {mood.known.length > 0
          ? <>Kata yang dikenali: <b className="text-text">{mood.known.join(', ')}</b></>
          : text.trim() ? 'Tidak ada kata yang dikenali, jadi warnanya diambil dari sidik teksnya.' : 'Tanpa teks, warnanya mengikuti benih.'}
      </p>
    </div>
  )
}
