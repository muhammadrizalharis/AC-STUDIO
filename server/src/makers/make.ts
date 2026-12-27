/** Pintu masuk semua pembuat. Fungsi murni: resep yang sama selalu menghasilkan karya yang sama. */
import { moodOf, paletteOf, type Palette } from '../../../shared/mood.ts'
import { dimensions, FRAMES_PER_SECOND, type AudioStyle, type PictureStyle, type Recipe } from '../../../shared/recipe.ts'
import { PICTURE_MAKERS } from './picture/index.ts'
import { Surface } from './picture/surface.ts'
import { Animation, encodePng } from './png.ts'
import { Mix } from './sound/mix.ts'
import { COMPOSERS } from './sound/pieces.ts'
import { encodeWav } from './wav.ts'

export type Media = 'image/png' | 'image/apng' | 'audio/wav'

export interface Product {
  media: Media
  data: Uint8Array
  /** Gambar kecil untuk galeri. Audio memakai gambar gelombangnya. */
  thumb: Uint8Array
  width: number
  height: number
}

/** Digambar sekian kali lebih besar, lalu diperkecil supaya tepinya halus. */
const SMOOTH = 2
const THUMB = 400

/** Menghasilkan bagian yang sudah selesai (0–1), lalu karyanya. */
export function* make(recipe: Recipe): Generator<number, Product> {
  const mood = moodOf(recipe.text, recipe.seed)
  const palette = paletteOf(mood, recipe.seed)
  if (recipe.kind === 'audio') {
    const mix = new Mix(recipe.seconds)
    for (const done of COMPOSERS[recipe.style as AudioStyle]({ ...recipe, mood }, mix)) yield done * 0.9
    return { media: 'audio/wav', data: encodeWav(mix), thumb: encodePng(drawWave(mix, palette)), width: 0, height: 0 }
  }

  const { width, height } = dimensions(recipe)
  const canvas = new Surface(width * SMOOTH, height * SMOOTH)
  const paint = PICTURE_MAKERS[recipe.style as PictureStyle]({
    seed: recipe.seed, width: canvas.width, height: canvas.height, unit: Math.min(canvas.width, canvas.height),
    mood, palette, detail: recipe.detail,
  })
  const frames = Math.max(1, recipe.seconds * FRAMES_PER_SECOND)
  let first: Surface | undefined
  let animation: Animation | undefined
  for (let frame = 0; frame < frames; frame++) {
    for (const done of paint(canvas, frame / frames)) yield ((frame + done) / frames) * 0.95
    const picture = canvas.shrink(SMOOTH)
    first ??= picture
    if (recipe.kind === 'animation') (animation ??= new Animation(FRAMES_PER_SECOND, picture)).add(picture)
  }
  const thumb = encodePng(first!.shrink(Math.ceil(Math.max(width, height) / THUMB)))
  return animation
    ? { media: 'image/apng', data: animation.encode(), thumb, width, height }
    : { media: 'image/png', data: encodePng(first!), thumb, width, height }
}

/** Batang-batang setinggi kerasnya suara pada tiap potongan waktu. */
function drawWave(mix: Mix, { ground, colors }: Palette): Surface {
  const [width, height, bars] = [720, 480, 48]
  const surface = new Surface(width, height)
  surface.fill(ground)
  for (let bar = 0; bar < bars; bar++) {
    const [from, to] = [bar, bar + 1].map((edge) => Math.floor((edge / bars) * mix.length)) as [number, number]
    let power = 0
    for (let i = from; i < to; i++) power += mix.left[i]! ** 2 + mix.right[i]! ** 2
    const half = 6 + Math.min(1, Math.sqrt(power / (to - from) / 2) * 3.2) * height * 0.4
    const x = ((bar + 0.5) / bars) * width
    for (let y = -half; y <= half; y += 1) surface.disc(x, height / 2 + y, 4.5, colors[Math.floor((bar / bars) * colors.length)]!)
  }
  return surface.shrink(2)
}
