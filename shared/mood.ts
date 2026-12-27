/**
 * Memetakan teks menjadi suasana, lalu menjadi palet. Ini kamus kecil, bukan model bahasa: hanya kata yang
 * terdaftar yang dikenali. Tampilan memakai fungsi yang sama untuk menunjukkan paletnya sebelum dikirim.
 */
import { oklch, type Rgb } from './color.ts'
import { hashText, Random } from './random.ts'

/** hue: derajat warna. energy: tenang ke ramai. light: gelap ke terang. joy: muram ke riang. */
type Feeling = readonly [hue: number, energy: number, light: number, joy: number]

const WORDS: Record<string, Feeling> = {
  // Waktu dan langit
  fajar: [50, 0.35, 0.65, 0.7], pagi: [85, 0.45, 0.8, 0.8], siang: [90, 0.6, 0.9, 0.7], senja: [38, 0.4, 0.4, 0.5],
  sore: [55, 0.4, 0.6, 0.6], malam: [275, 0.2, 0.1, 0.4], bintang: [265, 0.3, 0.12, 0.6], bulan: [250, 0.2, 0.2, 0.4],
  matahari: [75, 0.7, 0.8, 0.9], pelangi: [330, 0.8, 0.8, 1], langit: [240, 0.3, 0.75, 0.7], awan: [230, 0.2, 0.85, 0.6],
  galaksi: [300, 0.6, 0.08, 0.6],
  // Alam
  laut: [225, 0.45, 0.45, 0.6], ombak: [215, 0.7, 0.5, 0.6], pantai: [80, 0.5, 0.8, 0.8], sungai: [200, 0.45, 0.55, 0.6],
  hujan: [235, 0.4, 0.3, 0.3], badai: [265, 0.95, 0.15, 0.2], kabut: [220, 0.1, 0.6, 0.35], salju: [225, 0.15, 0.95, 0.5],
  gunung: [255, 0.35, 0.45, 0.5], hutan: [150, 0.4, 0.3, 0.5], sawah: [130, 0.35, 0.7, 0.7], daun: [140, 0.4, 0.6, 0.7],
  gurun: [70, 0.35, 0.7, 0.4], padang: [100, 0.35, 0.7, 0.6], bunga: [350, 0.5, 0.75, 0.9], mawar: [10, 0.45, 0.45, 0.7],
  melati: [110, 0.2, 0.92, 0.7], lembah: [160, 0.3, 0.4, 0.5], pulau: [190, 0.5, 0.7, 0.8], karang: [25, 0.6, 0.5, 0.7],
  // Benda
  api: [40, 0.95, 0.25, 0.5], lava: [32, 0.9, 0.12, 0.3], es: [215, 0.2, 0.9, 0.4], kaca: [205, 0.3, 0.8, 0.5],
  emas: [88, 0.5, 0.5, 0.8], perak: [250, 0.3, 0.75, 0.5], tembaga: [50, 0.4, 0.35, 0.5], kristal: [290, 0.5, 0.4, 0.6],
  batik: [60, 0.5, 0.35, 0.6], kota: [285, 0.8, 0.2, 0.5], lampu: [80, 0.6, 0.2, 0.7], neon: [340, 0.95, 0.08, 0.7],
  kopi: [55, 0.3, 0.25, 0.5], jeruk: [60, 0.7, 0.8, 0.9], zamrud: [160, 0.45, 0.35, 0.6],
  // Rasa
  tenang: [205, 0.1, 0.55, 0.6], damai: [165, 0.1, 0.65, 0.7], sepi: [250, 0.05, 0.25, 0.2], sunyi: [255, 0.05, 0.2, 0.25],
  sedih: [255, 0.15, 0.2, 0.05], rindu: [320, 0.25, 0.35, 0.2], hangat: [55, 0.4, 0.6, 0.75], dingin: [230, 0.2, 0.6, 0.35],
  riang: [80, 0.85, 0.85, 1], gembira: [70, 0.85, 0.85, 1], semangat: [30, 0.95, 0.6, 0.9], marah: [25, 1, 0.15, 0.1],
  misteri: [300, 0.4, 0.1, 0.2], mimpi: [310, 0.25, 0.5, 0.6], ramai: [20, 0.95, 0.6, 0.8], lembut: [345, 0.15, 0.8, 0.7],
  megah: [290, 0.6, 0.3, 0.6], cinta: [0, 0.5, 0.5, 0.85], harapan: [120, 0.45, 0.75, 0.85],
  // Warna
  merah: [25, 0.7, 0.4, 0.6], jingga: [55, 0.7, 0.6, 0.8], kuning: [100, 0.7, 0.85, 0.9], hijau: [145, 0.45, 0.5, 0.6],
  biru: [255, 0.4, 0.4, 0.5], ungu: [300, 0.45, 0.35, 0.5], nila: [275, 0.35, 0.25, 0.4], gelap: [270, 0.3, 0.05, 0.3],
  terang: [95, 0.5, 0.95, 0.8],
}

export const KNOWN_WORDS = Object.keys(WORDS)

export interface Mood {
  /** Satu hue untuk tiap kata yang dikenali, paling banyak tiga. */
  hues: number[]
  energy: number
  light: number
  joy: number
  /** Kata pada teks yang ada di kamus. */
  known: string[]
}

export function moodOf(text: string, seed: number): Mood {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? []
  const known = [...new Set(words.filter((word) => Object.hasOwn(WORDS, word)))]
  if (!known.length) {
    // Teks tanpa kata yang dikenali tetap memberi suasana yang tetap; teks kosong mengikuti benihnya.
    const random = new Random(words.length ? hashText(words.join(' ')) : seed, 'suasana')
    return { hues: [random.between(0, 360)], energy: random.next(), light: random.next(), joy: random.next(), known }
  }
  const feelings = known.map((word) => WORDS[word]!)
  const average = (pick: (feeling: Feeling) => number) => feelings.reduce((sum, feeling) => sum + pick(feeling), 0) / feelings.length
  return {
    hues: feelings.slice(0, 3).map(([hue]) => hue),
    energy: average(([, energy]) => energy),
    light: average(([, , light]) => light),
    joy: average(([, , , joy]) => joy),
    known,
  }
}

export interface Palette {
  /** Warna dasar di belakang gambar. */
  ground: Rgb
  dark: boolean
  /** Lima warna, dari yang paling gelap ke yang paling terang. */
  colors: readonly Rgb[]
}

/** Jarak hue tiap warna dari satu hue suasana, dalam derajat. */
const SCHEMES = [
  [-30, -10, 10, 30, 50],
  [-25, 0, 20, 40, 180],
  [-20, 0, 25, 150, 200],
  [-15, 0, 20, 110, 235],
  [-60, -30, 0, 20, 45],
] as const

/** Kuning (105°) terlihat wajar bila terang, dan biru keunguan (285°) bila gelap. */
const naturalLight = (hue: number) => Math.cos(((hue - 105) * Math.PI) / 180)

export function paletteOf(mood: Mood, seed: number): Palette {
  const random = new Random(seed, 'palet')
  const [main] = mood.hues as [number]
  const turn = random.between(-14, 14)
  // Beberapa kata membagi lima warna di antara mereka. Merata-ratakan jingga dan biru hanya menghasilkan ungu.
  const spread = mood.hues.length > 1
    ? Array.from({ length: 5 }, (_, i) => mood.hues[i % mood.hues.length]! + random.between(-16, 16))
    : random.pick(SCHEMES).map((offset) => main + turn + offset)
  const hues = spread.sort((a, b) => naturalLight(a) - naturalLight(b))
  const dark = mood.light < 0.5
  const chroma = 0.09 + 0.09 * mood.energy
  const [low, high] = dark ? [0.36, 0.88] : [0.44, 0.9]
  return {
    dark,
    ground: dark ? oklch(0.14 + 0.12 * mood.light, 0.035, main - 20) : oklch(0.9 + 0.07 * mood.light, 0.022, main + 20),
    colors: hues.map((hue, i) => {
      const light = low + ((high - low) * i) / (hues.length - 1)
      // Warna yang sangat terang tidak bisa sepekat warna sedang.
      return oklch(light + random.between(-0.03, 0.03), chroma * (light > 0.8 ? 0.7 : 1), hue)
    }),
  }
}
