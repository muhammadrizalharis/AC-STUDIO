/** Penulis PNG dan APNG (animasi). Pemadatannya memakai zlib bawaan Node; sisanya ditulis menurut spesifikasi PNG. */
import { crc32, deflateSync } from 'node:zlib'
import type { Surface } from './picture/surface.ts'
import { Quantizer } from './quantize.ts'

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const COLOR = 2
const INDEXED = 3

function chunk(name: string, ...parts: Uint8Array[]): Buffer {
  const body = Buffer.concat([Buffer.from(name, 'latin1'), ...parts])
  const framed = Buffer.alloc(body.length + 8)
  framed.writeUInt32BE(body.length - 4, 0)
  body.copy(framed, 4)
  framed.writeUInt32BE(crc32(body), body.length + 4)
  return framed
}

function numbers(...fields: [value: number, bytes: number][]): Buffer {
  const packed = Buffer.alloc(fields.reduce((sum, [, bytes]) => sum + bytes, 0))
  let at = 0
  for (const [value, bytes] of fields) at = packed.writeUIntBE(value, at, bytes)
  return packed
}

const header = ({ width, height }: Surface, type: number) =>
  chunk('IHDR', numbers([width, 4], [height, 4], [8, 1], [type, 1], [0, 1], [0, 1], [0, 1]))

/** Tebakan Paeth dari spesifikasi PNG: tetangga yang paling dekat dengan kiri + atas - kiriatas. */
function paeth(left: number, up: number, corner: number): number {
  const guess = left + up - corner
  const toLeft = Math.abs(guess - left)
  const toUp = Math.abs(guess - up)
  const toCorner = Math.abs(guess - corner)
  return toLeft <= toUp && toLeft <= toCorner ? left : toUp <= toCorner ? up : corner
}

const FILTERS: ((left: number, up: number, corner: number) => number)[] = [
  () => 0,
  (left) => left,
  (_, up) => up,
  (left, up) => (left + up) >> 1,
  paeth,
]

/** Tiap baris memakai saringan yang selisihnya paling kecil, karena angka kecil lebih mudah dipadatkan. */
function filterLines({ width, height, data }: Surface): Buffer {
  const stride = width * 3
  const lines = Buffer.alloc((stride + 1) * height)
  const attempt = Buffer.alloc(stride)
  for (let y = 0; y < height; y++) {
    const row = y * stride
    const out = y * (stride + 1)
    let best = Infinity
    for (const [kind, predict] of FILTERS.entries()) {
      let cost = 0
      for (let i = 0; i < stride; i++) {
        const left = i >= 3 ? data[row + i - 3]! : 0
        const up = y ? data[row + i - stride]! : 0
        const corner = y && i >= 3 ? data[row + i - stride - 3]! : 0
        const change = (data[row + i]! - predict(left, up, corner)) & 255
        attempt[i] = change
        cost += change < 128 ? change : 256 - change
      }
      if (cost < best) {
        best = cost
        lines[out] = kind
        attempt.copy(lines, out + 1)
      }
    }
  }
  return lines
}

export const encodePng = (picture: Surface) => Buffer.concat([
  SIGNATURE, header(picture, COLOR), chunk('IDAT', deflateSync(filterLines(picture), { level: 7 })), chunk('IEND'),
])

/** Mengumpulkan bingkai yang sudah dipadatkan, supaya gambar mentahnya tidak menumpuk di memori. */
export class Animation {
  readonly #framesPerSecond: number
  readonly #first: Surface
  readonly #quantizer: Quantizer
  readonly #parts: Buffer[] = []
  #frames = 0
  #order = 0

  /** Semua bingkai memakai palet dari bingkai pertama, yang juga harus dikirim lewat `add`. */
  constructor(framesPerSecond: number, first: Surface) {
    this.#framesPerSecond = framesPerSecond
    this.#first = first
    this.#quantizer = new Quantizer(first)
  }

  add(frame: Surface): void {
    const { width, height } = frame
    const indexes = this.#quantizer.indexes(frame)
    const lines = Buffer.alloc((width + 1) * height)
    for (let y = 0; y < height; y++) lines.set(indexes.subarray(y * width, (y + 1) * width), y * (width + 1) + 1)
    const pixels = deflateSync(lines, { level: 7 })
    this.#parts.push(chunk('fcTL', numbers(
      [this.#order++, 4], [width, 4], [height, 4], [0, 4], [0, 4], [1, 2], [this.#framesPerSecond, 2], [0, 1], [0, 1],
    )))
    // Bingkai pertama ditulis sebagai gambar biasa, jadi pembaca PNG lama tetap bisa menampilkannya.
    this.#parts.push(this.#frames++ ? chunk('fdAT', numbers([this.#order++, 4]), pixels) : chunk('IDAT', pixels))
  }

  encode(): Buffer {
    return Buffer.concat([
      SIGNATURE,
      header(this.#first, INDEXED),
      chunk('PLTE', Buffer.from(this.#quantizer.colors.flat())),
      chunk('acTL', numbers([this.#frames, 4], [0, 4])),
      ...this.#parts,
      chunk('IEND'),
    ])
  }
}
