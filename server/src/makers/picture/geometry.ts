/** Pola geometris: kisi balok berukuran satu atau dua kotak, masing-masing berisi satu motif dengan tiga warna. */
import type { Rgb } from '../../../../shared/color.ts'
import { Random } from '../../../../shared/random.ts'
import type { PictureMaker } from './maker.ts'

/** Menerima titik di dalam balok (-1 sampai 1) dan menjawab nomor warnanya: 0 dasar, 1 utama, 2 aksen. */
type Motif = (u: number, v: number) => 0 | 1 | 2

const MOTIFS: Motif[] = [
  // Seperempat lingkaran bersarang dari satu sudut.
  (u, v) => {
    const reach = Math.hypot(u + 1, v + 1)
    return reach < 0.7 ? 2 : reach < 2 ? 1 : 0
  },
  // Lingkaran dengan inti.
  (u, v) => {
    const reach = Math.hypot(u, v)
    return reach < 0.36 ? 2 : reach < 0.86 ? 1 : 0
  },
  // Dua setengah lingkaran yang menghadap arah sama.
  (u, v) => (v < 0 ? (Math.hypot(u, v + 1) < 1 ? 1 : 0) : Math.hypot(u, v) < 1 ? 2 : 0),
  // Segitiga siku.
  (u, v) => (u + v < 0 ? 1 : Math.hypot(u - 0.42, v - 0.42) < 0.3 ? 2 : 0),
  // Garis sejajar.
  (u) => (Math.floor((u + 1) * 3) % 2 ? 1 : 0),
  // Daun: irisan dua lingkaran.
  (u, v) => (Math.hypot(u + 1, v + 1) < 2 && Math.hypot(u - 1, v - 1) < 2 ? (u > v ? 1 : 2) : 0),
  // Cincin yang terpotong seperempat.
  (u, v) => {
    const reach = Math.hypot(u, v)
    if (u > 0 && v > 0) return reach < 0.9 ? 2 : 0
    return reach < 0.9 && reach > 0.5 ? 1 : 0
  },
  // Belah ketupat di dalam kotak.
  (u, v) => (Math.abs(u) + Math.abs(v) < 0.5 ? 2 : Math.abs(u) + Math.abs(v) < 1 ? 1 : 0),
]

interface Block {
  column: number
  row: number
  span: number
  motif: Motif
  quarter: number
  inks: [Rgb, Rgb, Rgb]
  delay: number
}

const ease = (t: number) => t * t * (3 - 2 * t)

export const geometry: PictureMaker = ({ seed, width, height, unit, palette, mood, detail }) => {
  const random = new Random(seed, 'geometri')
  const across = 2 + Math.round(detail * 0.9)
  const cell = unit / across
  const columns = Math.ceil(width / cell)
  const rows = Math.ceil(height / cell)
  // Kotak yang terpotong dibagi rata ke kedua tepi.
  const [left, top] = [(columns * cell - width) / 2, (rows * cell - height) / 2]
  const inks = [palette.ground, ...palette.colors]
  const blocks: (Block | undefined)[] = Array(columns * rows)
  // Suasana tenang memakai sedikit motif, suasana ramai memakai semuanya.
  const motifs = random.shuffle(MOTIFS).slice(0, 3 + Math.round(mood.energy * 5))

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (blocks[row * columns + column]) continue
      const roomy = column + 1 < columns && row + 1 < rows && !blocks[row * columns + column + 1]
      const span = roomy && random.chance(0.22) ? 2 : 1
      const back = random.pick(inks)
      const front = random.pick(inks.filter((ink) => ink !== back))
      const accent = random.pick(inks.filter((ink) => ink !== back && ink !== front))
      const block: Block = {
        column, row, span, motif: random.pick(motifs), quarter: random.whole(0, 3), inks: [back, front, accent], delay: random.between(0, 0.5),
      }
      for (let r = 0; r < span; r++) for (let c = 0; c < span; c++) blocks[(row + r) * columns + column + c] = block
    }
  }

  return function* paint(surface, time) {
    for (let y = 0; y < height; y++) {
      const row = Math.floor((y + top) / cell)
      for (let x = 0; x < width; x++) {
        const block = blocks[row * columns + Math.floor((x + left) / cell)]!
        const half = block.span / 2
        const u = ((x + left) / cell - block.column) / half - 1
        const v = ((y + top) / cell - block.row) / half - 1
        // Tiap balok berputar satu kali penuh selama setengah putaran animasi, dengan giliran berbeda.
        const turned = ease(Math.min(1, Math.max(0, (time - block.delay) * 2)))
        const angle = (block.quarter / 4 + turned) * Math.PI * 2
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
        surface.put(x, y, block.inks[block.motif(u * cos - v * sin, u * sin + v * cos)])
      }
      if (y % 32 === 0) yield y / height
    }
  }
}
