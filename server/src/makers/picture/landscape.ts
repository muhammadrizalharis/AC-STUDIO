/** Pemandangan: langit, awan, dan punggung bukit dari derau berlapis. Air dan cuaca muncul bila teksnya menyebutnya. */
import { mix, oklch, ramp, type Rgb } from '../../../../shared/color.ts'
import type { Mood } from '../../../../shared/mood.ts'
import { Random } from '../../../../shared/random.ts'
import { cellValue, createNoise, layered } from '../noise.ts'
import type { PictureMaker } from './maker.ts'
import type { Surface } from './surface.ts'

const TURN = Math.PI * 2
const WATER = ['laut', 'ombak', 'pantai', 'sungai', 'pulau', 'karang']
const RAIN = ['hujan', 'badai']
const SNOW = ['salju', 'es']

const mentions = (mood: Mood, words: string[]) => mood.known.some((word) => words.includes(word))
const clamp = (value: number) => Math.min(1, Math.max(0, value))

export const landscape: PictureMaker = ({ seed, width, height, unit, mood, palette, detail }) => {
  const random = new Random(seed, 'pemandangan')
  const relief = createNoise(random.whole(1, 1e9))
  const vapor = createNoise(random.whole(1, 1e9), 2)
  const stars = random.whole(1, 1e9)
  const { colors, dark, ground } = palette
  const glow = mix(oklch(0.95, 0.06, 85), colors[4]!, 0.3)
  const sky = ramp(dark ? [ground, mix(ground, colors[1]!, 0.55), mix(colors[2]!, glow, 0.35)] : [mix(colors[3]!, ground, 0.25), mix(colors[4]!, ground, 0.55), ground])
  const cloud = dark ? mix(colors[3]!, ground, 0.35) : ([255, 255, 255] as const)

  const horizon = random.between(0.5, 0.66) * height
  const sun = { x: random.between(0.2, 0.8) * width, y: horizon - random.between(0.05, 0.36) * height, radius: random.between(0.05, 0.12) * unit }
  const water = mentions(mood, WATER) ? horizon + 0.07 * height : null
  const cloudiness = random.between(-0.05, 0.22)

  // Dari bukit terjauh ke terdekat. Yang jauh memudar ke warna langit di kaki langit.
  const count = 3 + Math.round(detail / 2)
  const near = mix(mix(ground, [0, 0, 0], dark ? 0.55 : 0.8), colors[0]!, 0.18)
  const ridges = Array.from({ length: count }, (_, i) => {
    const depth = i / (count - 1)
    const base = water && i < count - 1 ? horizon - 0.03 * height * (1 - depth) : horizon + (height * 0.94 - horizon) * depth ** 1.3
    const color = mix(sky[511]!, near, 0.16 + 0.8 * depth)
    const rough = 1.2 + 1.4 * depth + mood.energy
    const tall = (0.2 - 0.09 * depth) * (0.7 + 0.8 * mood.energy) * unit
    const crest = Array.from({ length: width }, (_, x) => {
      const place = (x / unit) * rough + i * 31.7
      const hill = layered(relief, 6, place, i * 7.3) * 1.5
      const peak = 0.7 - Math.abs(layered(relief, 5, place * 0.8 + 71.3, i * 3.7)) * 3
      // Suasana ramai mengganti bukit yang landai dengan puncak yang runcing.
      return base - tall * (hill + (peak - hill) * mood.energy)
    })
    if (i >= count - 2) plantTrees(crest, random, unit * (0.02 + 0.035 * depth), detail)
    return { color, mist: mix(color, sky[511]!, 0.6 * (1 - depth * 0.7)), top: base - tall * 0.6, crest }
  })

  const flakes = Array.from({ length: 60 + detail * 30 }, () => ({
    x: random.next(), y: random.next(), size: random.between(0.0012, 0.004) * unit, speed: random.whole(1, 3),
  }))

  function* paintSky(surface: Surface, time: number): Generator<number> {
    const bottom = Math.min(height, Math.ceil(horizon + 0.12 * height))
    // Awan dihitung untuk tiap kotak 2×2, karena bagian ini yang paling lama dan tepinya memang lembut.
    const puffs = new Float32Array(Math.ceil(width / 2))
    for (let y = 0; y < bottom; y++) {
      if (y % 2 === 0) {
        for (let i = 0; i < puffs.length; i++) puffs[i] = layered(vapor, 4, (i * 2 / unit) * 1.6, (y / unit) * 5, time * 2) + cloudiness - 0.12
      }
      const fall = clamp(y / horizon)
      for (let x = 0; x < width; x++) {
        const away = Math.hypot(x - sun.x, y - sun.y)
        surface.put(x, y, sky[Math.floor(fall * 511)]!)
        const halo = Math.exp(-away / (sun.radius * 3.2)) * (0.75 + 0.05 * Math.sin(time * TURN))
        surface.blend(x, y, glow, away < sun.radius ? 1 : halo * 0.75)
        const puff = puffs[x >> 1]!
        if (puff > 0) surface.blend(x, y, cloud, clamp(puff * 3.2) * 0.7)
      }
      if (y % 24 === 0) yield y / height
    }
  }

  function paintStars(surface: Surface, time: number): void {
    const spacing = unit / 42
    for (let row = 0; row * spacing < horizon; row++) {
      for (let column = 0; column * spacing < width; column++) {
        const luck = cellValue(stars, column, row)
        if (luck > 0.3) continue
        const x = (column + cellValue(stars + 1, column, row)) * spacing
        const y = (row + cellValue(stars + 2, column, row)) * spacing
        const twinkle = 0.7 + 0.3 * Math.sin(time * TURN + luck * 40)
        const size = unit * (0.0008 + 0.0016 * cellValue(stars + 3, column, row)) * twinkle
        if (Math.hypot(x - sun.x, y - sun.y) > sun.radius * 1.4) surface.disc(x, y, size, mix(glow, [255, 255, 255], 0.5))
      }
    }
  }

  function paintRidge(surface: Surface, { color, mist, top, crest }: (typeof ridges)[number]): void {
    const shades = ramp([color, mist], 128)
    for (let x = 0; x < width; x++) {
      for (let y = Math.max(0, Math.ceil(crest[x]!)); y < height; y++) {
        surface.put(x, y, shades[Math.floor(clamp((y - top) / (0.24 * unit)) * 127)]!)
      }
    }
  }

  /** Bayangan dari yang sudah digambar di atas garis air, digoyang riak. */
  function paintWater(surface: Surface, shore: number, time: number): void {
    const tone = mix(colors[1]!, ground, 0.5)
    for (let y = Math.ceil(shore); y < height; y++) {
      const deep = (y - shore) / (height - shore)
      for (let x = 0; x < width; x++) {
        const ripple = vapor((x / unit) * (9 - 6 * deep), (y / unit) * (60 - 38 * deep), time * 2)
        const fromX = Math.min(width - 1, Math.max(0, Math.round(x + ripple * unit * 0.05 * (0.3 + deep))))
        const fromY = Math.max(0, Math.round(shore - 1 - (y - shore) * 0.95 - Math.abs(ripple) * unit * 0.05))
        const at = (fromY * width + fromX) * 3
        const seen: Rgb = [surface.data[at]!, surface.data[at + 1]!, surface.data[at + 2]!]
        surface.put(x, y, seen)
        surface.blend(x, y, tone, 0.25 + 0.4 * deep)
        if (ripple > 0.28) surface.blend(x, y, glow, (ripple - 0.28) * 0.9)
      }
    }
  }

  function paintWeather(surface: Surface, time: number): void {
    const rain = mentions(mood, RAIN)
    if (!rain && !mentions(mood, SNOW)) return
    for (const { x, y, size, speed } of flakes) {
      const top = ((y + time * speed) % 1) * height
      if (rain) for (let k = 0; k < 14; k++) surface.disc(x * width - k * size * 0.5, top + k * size * 1.6, size * 0.4, mix(glow, ground, 0.35))
      else surface.disc(x * width + Math.sin((time + y) * TURN) * unit * 0.01, top, size, [250, 251, 255])
    }
  }

  return function* paint(surface, time) {
    for (const done of paintSky(surface, time)) yield done * 0.8
    if (dark) paintStars(surface, time)
    for (const [i, ridge] of ridges.entries()) {
      if (water && i === count - 1) paintWater(surface, water, time)
      paintRidge(surface, ridge)
    }
    yield 0.95
    paintWeather(surface, time)
  }
}

/** Tambahkan siluet cemara: segitiga sempit dengan tepi bertingkat. */
function plantTrees(crest: number[], random: Random, tall: number, detail: number): void {
  const trees = Math.round(((crest.length / tall) * (0.4 + detail * 0.09)) / 1.6)
  for (let i = 0; i < trees; i++) {
    const center = random.between(0, crest.length - 1)
    const height = tall * random.between(0.5, 1.2)
    const half = height * 0.2
    const foot = crest[Math.round(center)]!
    for (let x = Math.max(0, Math.ceil(center - half)); x <= Math.min(crest.length - 1, center + half); x++) {
      const inward = 1 - Math.abs(x - center) / half
      const tier = (inward * 4) % 1
      crest[x] = Math.min(crest[x]!, foot - height * clamp(inward - 0.12 * tier))
    }
  }
}
