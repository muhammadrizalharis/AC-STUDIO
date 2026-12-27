/** Alat musik sintetis. Semua waktu dalam detik, dan `loud` 0–1. */
import type { Random } from '../../../../shared/random.ts'
import { RATE, type Mix } from './mix.ts'

const TURN = Math.PI * 2

interface Note {
  at: number
  frequency: number
  loud: number
  pan?: number
}

/** Senar dipetik (Karplus–Strong): derau pendek berputar di jalur tunda sambil diperhalus tiap putaran. */
export function pluck(mix: Mix, random: Random, { at, frequency, loud, pan = 0 }: Note, bright = 0.5): void {
  const period = RATE / frequency - 0.5
  const string = new Float32Array(Math.floor(period) + 1)
  let soft = 0
  for (let i = 0; i < string.length; i++) string[i] = soft += (random.between(-1, 1) - soft) * (0.15 + 0.6 * bright)
  const fraction = period - Math.floor(period)
  const start = Math.round(at * RATE)
  const samples = Math.min(mix.length - start, RATE * 3)
  let last = 0
  for (let i = 0; i < samples; i++) {
    const here = i % string.length
    const heard = string[here]!
    const next = string[(here + 1) % string.length]!
    // Dibaca di antara dua titik supaya nadanya tepat walau panjang jalurnya bukan bilangan bulat.
    const tuned = heard * fraction + next * (1 - fraction)
    string[here] = (tuned + last) * 0.498
    last = tuned
    mix.add(start + i, heard * loud, pan)
  }
}

/** Bunyi panjang yang naik dan turun perlahan. Dua gelombang yang sedikit sumbang membuatnya lebar. */
export function pad(mix: Mix, { at, frequency, loud }: Note, seconds: number, bright = 0.4): void {
  const start = Math.round(at * RATE)
  const samples = Math.round(seconds * 1.35 * RATE)
  for (const [detune, pan] of [[0.9965, -0.6], [1.0035, 0.6]] as const) {
    const pace = (TURN * frequency * detune) / RATE
    for (let i = 0; i < samples && start + i < mix.length; i++) {
      const place = i / samples
      const shape = Math.sin(Math.PI * place ** 0.7) ** 1.5
      const phase = i * pace
      const open = bright * (0.6 + 0.4 * Math.sin(place * TURN))
      const tone = Math.sin(phase) + open * (0.5 * Math.sin(2 * phase) + 0.33 * Math.sin(3 * phase) + 0.12 * Math.sin(5 * phase))
      mix.add(start + i, tone * shape * loud * 0.4, pan)
    }
  }
}

/** Denting lonceng: beberapa nada yang tidak kelipatan bulat, masing-masing meluruh sendiri. */
export function bell(mix: Mix, { at, frequency, loud, pan = 0 }: Note): void {
  const start = Math.round(at * RATE)
  for (const [ratio, share, life] of [[1, 1, 1.6], [2.76, 0.45, 0.7], [5.4, 0.2, 0.3]] as const) {
    if (frequency * ratio > RATE / 2.2) continue
    for (let i = 0; i < life * 4 * RATE && start + i < mix.length; i++) {
      const time = i / RATE
      mix.add(start + i, Math.sin(TURN * frequency * ratio * time) * Math.exp(-time / life * 3) * share * loud * Math.min(1, time * 400), pan)
    }
  }
}

export function bass(mix: Mix, { at, frequency, loud }: Note, seconds: number): void {
  const start = Math.round(at * RATE)
  const samples = Math.round(seconds * RATE)
  for (let i = 0; i < samples; i++) {
    const phase = (TURN * frequency * i) / RATE
    const shape = Math.min(1, i / 200, (samples - i) / 800) * Math.exp((-1.5 * i) / samples)
    mix.add(start + i, Math.tanh(1.6 * Math.sin(phase) + 0.5 * Math.sin(2 * phase)) * shape * loud, 0)
  }
}

export function kick(mix: Mix, at: number, loud: number): void {
  const start = Math.round(at * RATE)
  let phase = 0
  for (let i = 0; i < 0.35 * RATE; i++) {
    const time = i / RATE
    phase += (TURN * (46 + 120 * Math.exp(-time * 32))) / RATE
    mix.add(start + i, Math.sin(phase) * Math.exp(-time * 11) * loud, 0)
  }
}

export function snare(mix: Mix, random: Random, at: number, loud: number): void {
  const start = Math.round(at * RATE)
  let low = 0
  for (let i = 0; i < 0.22 * RATE; i++) {
    const time = i / RATE
    const noise = random.between(-1, 1)
    low += (noise - low) * 0.25
    mix.add(start + i, ((noise - low) * 0.7 * Math.exp(-time * 20) + Math.sin(TURN * 185 * time) * 0.5 * Math.exp(-time * 28)) * loud, 0.1)
  }
}

export function hat(mix: Mix, random: Random, at: number, loud: number, open: boolean): void {
  const start = Math.round(at * RATE)
  let before = 0
  for (let i = 0; i < (open ? 0.2 : 0.05) * RATE; i++) {
    const noise = random.between(-1, 1)
    mix.add(start + i, (noise - before) * 0.5 * Math.exp((-i / RATE) * (open ? 18 : 90)) * loud, -0.25)
    before = noise
  }
}
