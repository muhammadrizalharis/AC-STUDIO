/**
 * Buat ulang gambar contoh dengan pembuat yang sebenarnya.
 *
 *   node scripts/buat-contoh.js     menulis web/public/gaya/*.png dan docs/assets/gaya.png
 */
import { writeFileSync } from 'node:fs'
import { AUDIO_STYLES, PICTURE_STYLES } from '../shared/recipe.ts'
import { moodOf, paletteOf } from '../shared/mood.ts'
import { make } from '../server/src/makers/make.ts'
import { PICTURE_MAKERS } from '../server/src/makers/picture/index.ts'
import { Surface } from '../server/src/makers/picture/surface.ts'
import { encodePng } from '../server/src/makers/png.ts'

const CONTOH = {
  flow: ['ombak malam', 21],
  landscape: ['senja di laut', 7],
  geometry: ['pagi riang', 5],
  crystal: ['zamrud emas', 12],
  chords: ['hujan', 3],
  melody: ['pagi', 8],
  rhythm: ['neon kota', 2],
}

/** Tempelkan potongan ke kanvas yang lebih besar. */
function tempel(kanvas, potongan, kiri, atas) {
  for (let y = 0; y < potongan.height; y++) {
    const baris = potongan.data.subarray(y * potongan.width * 3, (y + 1) * potongan.width * 3)
    kanvas.data.set(baris, ((atas + y) * kanvas.width + kiri) * 3)
  }
}

function gambar(gaya, teks, benih, lebar, tinggi, rapat) {
  const kanvas = new Surface(lebar * 2, tinggi * 2)
  const mood = moodOf(teks, benih)
  const lukis = PICTURE_MAKERS[gaya]({
    seed: benih, width: kanvas.width, height: kanvas.height, unit: Math.min(kanvas.width, kanvas.height),
    mood, palette: paletteOf(mood, benih), detail: rapat,
  })
  for (const _ of lukis(kanvas, 0));
  return kanvas.shrink(2)
}

for (const gaya of PICTURE_STYLES) {
  const [teks, benih] = CONTOH[gaya]
  writeFileSync(new URL(`../web/public/gaya/${gaya}.png`, import.meta.url), encodePng(gambar(gaya, teks, benih, 420, 400, 4)))
}
for (const gaya of AUDIO_STYLES) {
  const [text, seed] = CONTOH[gaya]
  const kerja = make({ kind: 'audio', style: gaya, text, seed, ratio: '1:1', size: 'small', detail: 5, seconds: 10 })
  let langkah = kerja.next()
  while (!langkah.done) langkah = kerja.next()
  writeFileSync(new URL(`../web/public/gaya/${gaya}.png`, import.meta.url), langkah.value.thumb)
}

// Satu baris per gaya, satu kolom per teks: teksnya mengubah warna, dan benihnya tetap.
const TEKS = ['senja di laut', 'hutan kabut', 'neon kota malam', 'salju pagi']
const [lebar, tinggi, jarak] = [300, 200, 8]
const lembar = new Surface(TEKS.length * (lebar + jarak) - jarak, PICTURE_STYLES.length * (tinggi + jarak) - jarak)
lembar.fill([20, 18, 22])
for (const [baris, gaya] of PICTURE_STYLES.entries()) {
  for (const [kolom, teks] of TEKS.entries()) {
    tempel(lembar, gambar(gaya, teks, 11, lebar, tinggi, 4), kolom * (lebar + jarak), baris * (tinggi + jarak))
  }
}
writeFileSync(new URL('../docs/assets/gaya.png', import.meta.url), encodePng(lembar))
