/** Derau gradien tiga dimensi. Sumbu ketiganya berulang, sehingga animasi yang memakainya menyambung di ujungnya. */

function corner(seed: number, x: number, y: number, z: number): number {
  let hash = seed ^ Math.imul(x, 0x1b873593) ^ Math.imul(y, 0x2545f491) ^ Math.imul(z, 0x5bd1e995)
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d)
  hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39)
  return (hash ^ (hash >>> 15)) >>> 0
}

/** Bilangan acak 0–1 yang tetap untuk satu kotak. */
export const cellValue = (seed: number, x: number, y: number) => corner(seed, x, y, 0x3c6ef372) / 4294967296

/** Hasil kali titik dengan salah satu dari dua belas arah menuju rusuk kubus. */
function slope(hash: number, x: number, y: number, z: number): number {
  const edge = hash % 12
  const first = edge < 8 ? x : y
  const second = edge < 4 ? y : z
  return (hash & 0x10000 ? first : -first) + (hash & 0x20000 ? second : -second)
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export type Noise = (x: number, y: number, z?: number) => number

/** Hasilnya kira-kira -1 sampai 1. `period` adalah panjang satu putaran sumbu z. */
export function createNoise(seed: number, period = 1): Noise {
  return (x, y, z = 0) => {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const z0 = Math.floor(z)
    const fx = x - x0
    const fy = y - y0
    const fz = z - z0
    const near = z0 % period
    const far = (z0 + 1) % period
    const u = fade(fx)
    const v = fade(fy)
    const layer = (depth: number, dz: number) => lerp(
      lerp(slope(corner(seed, x0, y0, depth), fx, fy, dz), slope(corner(seed, x0 + 1, y0, depth), fx - 1, fy, dz), u),
      lerp(slope(corner(seed, x0, y0 + 1, depth), fx, fy - 1, dz), slope(corner(seed, x0 + 1, y0 + 1, depth), fx - 1, fy - 1, dz), u),
      v,
    )
    return lerp(layer(near, fz), layer(far, fz - 1), fade(fz))
  }
}

/** Beberapa lapis derau yang makin halus dan makin lemah. */
export function layered(noise: Noise, layers: number, x: number, y: number, z = 0): number {
  let total = 0
  let strength = 0.5
  let scale = 1
  for (let i = 0; i < layers; i++) {
    // Digeser supaya titik nol tiap lapis tidak bertumpuk di tempat yang sama.
    total += strength * noise(x * scale + i * 17.3, y * scale - i * 9.1, z)
    strength /= 2
    scale *= 2
  }
  return total
}
