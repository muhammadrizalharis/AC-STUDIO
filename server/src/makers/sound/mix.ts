/** Tempat semua suara dijumlahkan, beserta gema dan perapian akhirnya. */
export const RATE = 32_000

export class Mix {
  readonly length: number
  readonly left: Float32Array
  readonly right: Float32Array

  constructor(seconds: number) {
    this.length = Math.round(seconds * RATE)
    this.left = new Float32Array(this.length)
    this.right = new Float32Array(this.length)
  }

  /** `pan` -1 (kiri) sampai 1 (kanan). Bunyi di luar panjang karya diabaikan. */
  add(at: number, value: number, pan: number): void {
    if (at < 0 || at >= this.length) return
    this.left[at]! += value * Math.sqrt((1 - pan) / 2)
    this.right[at]! += value * Math.sqrt((1 + pan) / 2)
  }
}

/** Gema Schroeder: empat putaran sejajar untuk ekornya, lalu dua penyebar supaya pantulannya tidak terdengar satu per satu. */
function reverb(dry: Float32Array, spread: number, decay: number): Float32Array {
  const wet = new Float32Array(dry.length)
  for (const milliseconds of [29.7, 37.1, 41.1, 43.7]) {
    const loop = new Float32Array(Math.round(((milliseconds + spread) / 1000) * RATE))
    let soft = 0
    for (let i = 0; i < dry.length; i++) {
      const at = i % loop.length
      const heard = loop[at]!
      soft += (heard - soft) * 0.55
      loop[at] = dry[i]! + soft * decay
      wet[i]! += heard / 4
    }
  }
  for (const milliseconds of [5, 1.7]) {
    const loop = new Float32Array(Math.round((milliseconds / 1000) * RATE))
    for (let i = 0; i < wet.length; i++) {
      const at = i % loop.length
      const delayed = loop[at]!
      const input = wet[i]! + delayed * 0.6
      loop[at] = input
      wet[i] = delayed - input * 0.6
    }
  }
  return wet
}

/** Tambah gema, samakan kerasnya, lalu landaikan awal dan akhirnya. */
export function finish(mix: Mix, room: number): void {
  for (const [side, spread] of [[mix.left, 0], [mix.right, 0.8]] as const) {
    const wet = reverb(side, spread, 0.72 + 0.16 * room)
    for (let i = 0; i < side.length; i++) side[i] = Math.tanh((side[i]! + wet[i]! * (0.25 + 0.5 * room)) * 0.7)
  }
  let peak = 1e-6
  for (const side of [mix.left, mix.right]) for (const value of side) peak = Math.max(peak, Math.abs(value))
  const [rise, fall] = [0.02 * RATE, Math.min(2.5 * RATE, mix.length / 3)]
  for (const side of [mix.left, mix.right]) {
    for (let i = 0; i < side.length; i++) {
      const slope = Math.min(1, i / rise, (side.length - 1 - i) / fall)
      side[i] = (side[i]! / peak) * 0.89 * slope
    }
  }
}
