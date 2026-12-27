/** Pembaca PNG dan APNG kecil untuk memeriksa hasil penulisnya. Ditulis terpisah supaya kesalahannya tidak saling menutupi. */
import assert from 'node:assert/strict'
import { crc32, inflateSync } from 'node:zlib'

export interface Decoded {
  width: number
  height: number
  /** RGB tiap bingkai. */
  frames: Uint8Array<ArrayBuffer>[]
}

function unfilter(lines: Uint8Array, width: number, height: number, channels: number): Uint8Array<ArrayBuffer> {
  const stride = width * channels
  assert.equal(lines.length, (stride + 1) * height)
  const pixels = new Uint8Array(stride * height)
  const at = (x: number, y: number) => (x < 0 || y < 0 ? 0 : pixels[y * stride + x]!)
  for (let y = 0; y < height; y++) {
    const filter = lines[y * (stride + 1)]!
    for (let x = 0; x < stride; x++) {
      const [left, up, corner] = [at(x - channels, y), at(x, y - 1), x < channels ? 0 : at(x - channels, y - 1)]
      const guess = left + up - corner
      const nearest = [left, up, corner].reduce((best, next) => (Math.abs(guess - next) < Math.abs(guess - best) ? next : best))
      const base = [0, left, up, Math.floor((left + up) / 2), nearest][filter]
      assert.notEqual(base, undefined, `saringan ${filter} tidak dikenal`)
      pixels[y * stride + x] = lines[y * (stride + 1) + 1 + x]! + base!
    }
  }
  return pixels
}

export function readPng(file: Uint8Array): Decoded {
  const bytes = Buffer.from(file)
  assert.equal(bytes.toString('latin1', 0, 8), '\x89PNG\r\n\x1a\n')
  let [width, height, type, at, order, announced] = [0, 0, 0, 8, 0, 1]
  let palette = Buffer.alloc(0)
  const frames: Buffer[][] = []
  for (let name = ''; name !== 'IEND'; ) {
    const length = bytes.readUInt32BE(at)
    name = bytes.toString('latin1', at + 4, at + 8)
    const body = bytes.subarray(at + 8, at + 8 + length)
    assert.equal(bytes.readUInt32BE(at + 8 + length), crc32(bytes.subarray(at + 4, at + 8 + length)), `CRC ${name}`)
    at += length + 12
    if (name === 'IHDR') [width, height, type] = [body.readUInt32BE(0), body.readUInt32BE(4), body[9]!]
    else if (name === 'PLTE') palette = body
    else if (name === 'acTL') announced = body.readUInt32BE(0)
    else if (name === 'fcTL') {
      assert.equal(body.readUInt32BE(0), order++)
      frames.push([])
    } else if (name === 'fdAT') {
      assert.equal(body.readUInt32BE(0), order++)
      frames.at(-1)!.push(body.subarray(4))
    } else if (name === 'IDAT') {
      if (!frames.length) frames.push([])
      frames.at(-1)!.push(body)
    } else assert.equal(name, 'IEND')
  }
  assert.equal(at, bytes.length)
  assert.equal(frames.length, announced)
  return {
    width,
    height,
    frames: frames.map((parts) => {
      const pixels = unfilter(inflateSync(Buffer.concat(parts)), width, height, type === 3 ? 1 : 3)
      return type === 3 ? Uint8Array.from([...pixels].flatMap((index) => [...palette.subarray(index * 3, index * 3 + 3)])) : pixels
    }),
  }
}
