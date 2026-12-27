/** Memilih 256 warna yang mewakili sebuah gambar (median cut), supaya berkas animasi tidak terlalu besar. */
import type { Rgb } from '../../../shared/color.ts'
import type { Surface } from './picture/surface.ts'

/** Warna dikelompokkan dengan 6 bit per saluran. */
const BINS = 1 << 18
const binOf = (red: number, green: number, blue: number) => ((red >> 2) << 12) | ((green >> 2) << 6) | (blue >> 2)
const colorOf = (bin: number): Rgb => [((bin >> 12) << 2) | 2, (((bin >> 6) & 63) << 2) | 2, ((bin & 63) << 2) | 2]

interface Box {
  entries: { color: Rgb; pixels: number }[]
  pixels: number
  /** Saluran dengan rentang terlebar, dan lebarnya. */
  channel: number
  spread: number
}

function box(entries: Box['entries']): Box {
  const spreads = [0, 1, 2].map((channel) => {
    let [low, high] = [255, 0]
    for (const { color } of entries) {
      low = Math.min(low, color[channel]!)
      high = Math.max(high, color[channel]!)
    }
    return high - low
  })
  const spread = Math.max(...spreads)
  return { entries, spread, channel: spreads.indexOf(spread), pixels: entries.reduce((sum, { pixels }) => sum + pixels, 0) }
}

/** Belah kotak di tengah jumlah pikselnya, bukan di tengah warnanya. */
function split({ entries, channel, pixels }: Box): [Box, Box] {
  const sorted = entries.toSorted((a, b) => a.color[channel]! - b.color[channel]!)
  let [seen, at] = [0, 0]
  while (at < sorted.length - 1 && seen + sorted[at]!.pixels <= pixels / 2) seen += sorted[at++]!.pixels
  const cut = Math.max(1, at)
  return [box(sorted.slice(0, cut)), box(sorted.slice(cut))]
}

function choose({ data }: Surface): Rgb[] {
  const counts = new Uint32Array(BINS)
  for (let i = 0; i < data.length; i += 3) counts[binOf(data[i]!, data[i + 1]!, data[i + 2]!)]!++
  const used: Box['entries'] = []
  for (const [bin, pixels] of counts.entries()) if (pixels) used.push({ color: colorOf(bin), pixels })
  const boxes = [box(used)]
  while (boxes.length < 256) {
    const weight = ({ entries, pixels, spread }: Box) => (entries.length > 1 ? spread * Math.sqrt(pixels) : 0)
    const widest = boxes.reduce((best, next) => (weight(next) > weight(best) ? next : best))
    if (!weight(widest)) break
    boxes.splice(boxes.indexOf(widest), 1, ...split(widest))
  }
  return boxes.map(({ entries, pixels }) => {
    const average = (channel: number) => Math.round(entries.reduce((sum, entry) => sum + entry.color[channel]! * entry.pixels, 0) / pixels)
    return [average(0), average(1), average(2)]
  })
}

/** Palet dari satu gambar, dan nomor warna terdekatnya untuk gambar lain. */
export class Quantizer {
  readonly colors: Rgb[]
  readonly #nearest = new Int16Array(BINS).fill(-1)

  constructor(sample: Surface) {
    this.colors = choose(sample)
  }

  #find(bin: number): number {
    const wanted = colorOf(bin)
    let [best, closest] = [0, Infinity]
    for (const [i, color] of this.colors.entries()) {
      const distance = (color[0] - wanted[0]) ** 2 + (color[1] - wanted[1]) ** 2 + (color[2] - wanted[2]) ** 2
      if (distance < closest) [best, closest] = [i, distance]
    }
    return (this.#nearest[bin] = best)
  }

  /** Satu bita per piksel: nomor warna di `colors`. */
  indexes({ data, width, height }: Surface): Uint8Array {
    const result = new Uint8Array(width * height)
    for (let i = 0; i < result.length; i++) {
      const bin = binOf(data[i * 3]!, data[i * 3 + 1]!, data[i * 3 + 2]!)
      const known = this.#nearest[bin]!
      result[i] = known >= 0 ? known : this.#find(bin)
    }
    return result
  }
}
