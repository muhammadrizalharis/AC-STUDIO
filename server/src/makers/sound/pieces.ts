/** Tiga penyusun lagu. Tiap `yield` melaporkan bagian yang sudah selesai (0–1). */
import type { Mood } from '../../../../shared/mood.ts'
import { Random } from '../../../../shared/random.ts'
import type { AudioStyle } from '../../../../shared/recipe.ts'
import { bass, bell, hat, kick, pad, pluck, snare } from './instruments.ts'
import { finish, Mix } from './mix.ts'
import { euclid, keyOf } from './theory.ts'

interface Brief {
  seed: number
  mood: Mood
  detail: number
  seconds: number
}

type Composer = (brief: Brief, mix: Mix) => Generator<number>

/** Akor panjang dengan sesekali denting di atasnya. */
const chords: Composer = function* ({ seed, mood, detail, seconds }, mix) {
  const random = new Random(seed, 'akor')
  const { bar, progression, pitch } = keyOf(mood, random)
  const bright = 0.15 + 0.6 * mood.light
  for (let i = 0; i * bar < seconds; i++) {
    const at = i * bar
    const degree = progression[i % progression.length]!
    pad(mix, { at, frequency: pitch(degree, -1), loud: 0.5 }, bar, 0.2)
    // Nada tengah kadang dinaikkan satu oktaf supaya susunannya tidak selalu sama.
    for (const step of [0, 2, 4]) pad(mix, { at, frequency: pitch(degree + step, random.chance(0.3) ? 1 : 0), loud: 0.3 }, bar, bright)
    for (let k = 0; k < detail; k++) {
      if (!random.chance(0.45)) continue
      const beat = random.whole(0, 7) / 8
      bell(mix, { at: at + beat * bar, frequency: pitch(degree + random.pick([0, 2, 4, 7]), 1), loud: 0.1, pan: random.between(-0.7, 0.7) })
    }
    yield at / seconds
  }
  finish(mix, 1)
}

/** Petikan beruntun dan satu melodi yang berjalan naik turun di tangga nadanya. */
const melody: Composer = function* ({ seed, mood, detail, seconds }, mix) {
  const random = new Random(seed, 'nada')
  const { bar, progression, pitch } = keyOf(mood, random)
  const steps = detail > 6 ? 16 : 8
  const figure = Array.from({ length: steps }, () => random.pick([0, 2, 4, 7, 9]))
  const played = euclid(Math.max(3, Math.round((steps * (3 + detail)) / 14)), steps, random.whole(0, steps - 1))
  let line = 4
  for (let i = 0; i * bar < seconds; i++) {
    const at = i * bar
    const degree = progression[i % progression.length]!
    bass(mix, { at, frequency: pitch(degree, -1), loud: 0.28 }, bar * 0.9)
    for (const [k, on] of played.entries()) {
      if (!on) continue
      const loud = 0.34 + (k % 4 === 0 ? 0.12 : 0) + random.between(-0.04, 0.04)
      pluck(mix, random, { at: at + (k / steps) * bar, frequency: pitch(degree + figure[k]!), loud, pan: k % 2 ? 0.45 : -0.45 }, mood.light)
    }
    for (let beat = 0; beat < 4; beat++) {
      if (random.chance(0.35)) continue
      line = Math.min(12, Math.max(2, line + random.pick([-2, -1, -1, 1, 1, 2])))
      pluck(mix, random, { at: at + (beat / 4) * bar, frequency: pitch(line, 1), loud: 0.4 }, 0.8)
    }
    yield at / seconds
  }
  finish(mix, 0.55)
}

/** Tabuhan dengan pola Euklides, bas, dan petikan pendek. */
const rhythm: Composer = function* ({ seed, mood, detail, seconds }, mix) {
  const random = new Random(seed, 'irama')
  const { bar, progression, pitch } = keyOf({ ...mood, energy: 0.4 + 0.6 * mood.energy }, random)
  const kicks = euclid(random.pick([3, 4, 5]), 16)
  const hats = euclid(Math.min(16, 4 + detail), 16, random.whole(0, 3))
  const lows = euclid(random.pick([3, 5, 6, 7]), 16)
  const plucks = euclid(2 + Math.round(detail / 2), 16, random.whole(0, 5))
  const swing = random.between(0, 0.14)
  for (let i = 0; i * bar < seconds; i++) {
    const at = i * bar
    const degree = progression[Math.floor(i / 2) % progression.length]!
    const opening = i === 0
    for (let k = 0; k < 16; k++) {
      const time = at + ((k + (k % 2 ? swing : 0)) / 16) * bar
      if (kicks[k]) kick(mix, time, 0.85)
      if (k % 8 === 4 && !opening) snare(mix, random, time, 0.5)
      if (hats[k]) hat(mix, random, time, k % 4 === 2 ? 0.2 : 0.12, k === 14)
      if (lows[k] && !opening) bass(mix, { at: time, frequency: pitch(degree + (k > 11 ? 4 : 0), -1), loud: 0.42 }, bar / 9)
      if (plucks[k]) pluck(mix, random, { at: time, frequency: pitch(degree + random.pick([0, 2, 4, 7]), 1), loud: 0.3, pan: random.between(-0.6, 0.6) }, 0.6)
    }
    yield at / seconds
  }
  finish(mix, 0.2)
}

export const COMPOSERS: Record<AudioStyle, Composer> = { chords, melody, rhythm }
