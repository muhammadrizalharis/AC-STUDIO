/** Tangga nada, akor, dan pola pukulan yang dipilih dari suasana. */
import type { Mood } from '../../../../shared/mood.ts'
import type { Random } from '../../../../shared/random.ts'

const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  // Lima nada berjarak sama, kira-kira seperti slendro. Laras gamelan yang sebenarnya berbeda di tiap perangkat.
  slendro: [0, 2.4, 4.8, 7.2, 9.6],
} as const

const PROGRESSIONS: Record<'sad' | 'glad', number[][]> = {
  sad: [[0, 5, 2, 6], [0, 3, 5, 4], [0, 6, 5, 6]],
  glad: [[0, 4, 5, 3], [0, 3, 4, 3], [0, 5, 3, 4], [0, 2, 3, 4]],
}

const VILLAGE = ['batik', 'sawah', 'padang']

export interface Key {
  beatsPerMinute: number
  /** Lama satu birama empat ketuk, dalam detik. */
  bar: number
  /** Derajat akor untuk tiap birama, berulang. */
  progression: readonly number[]
  /** Frekuensi derajat ke-`degree`. Derajat di atas satu tangga naik ke oktaf berikutnya. */
  pitch(degree: number, octave?: number): number
}

export function keyOf(mood: Mood, random: Random): Key {
  const village = mood.known.some((word) => VILLAGE.includes(word))
  const name = village ? 'slendro' : mood.joy < 0.3 ? 'minor' : mood.joy < 0.55 ? 'dorian' : mood.joy < 0.72 ? 'lydian' : 'major'
  const scale = SCALES[name]
  const root = 45 + random.whole(0, 9)
  const beatsPerMinute = Math.round(56 + 76 * mood.energy + random.between(-4, 4))
  return {
    beatsPerMinute,
    bar: 240 / beatsPerMinute,
    progression: random.pick(PROGRESSIONS[mood.joy < 0.55 ? 'sad' : 'glad']),
    pitch(degree, octave = 0) {
      const climb = Math.floor(degree / scale.length)
      const semitones = root + scale[degree - climb * scale.length]! + 12 * (climb + octave)
      return 440 * 2 ** ((semitones - 69) / 12)
    },
  }
}

/** Irama Euklides: `hits` pukulan disebar serata mungkin di `steps` langkah. */
export const euclid = (hits: number, steps: number, shift = 0): boolean[] =>
  Array.from({ length: steps }, (_, i) => (((i + shift) * hits) % steps) < hits)
