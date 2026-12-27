/** Pembuat gambar, animasi, dan audio, tanpa server. */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { Random } from '../../shared/random.ts'
import { AUDIO_STYLES, dimensions, PICTURE_STYLES, type Recipe } from '../../shared/recipe.ts'
import { make, type Product } from '../src/makers/make.ts'
import { createNoise } from '../src/makers/noise.ts'
import { Surface } from '../src/makers/picture/surface.ts'
import { encodePng } from '../src/makers/png.ts'
import { Quantizer } from '../src/makers/quantize.ts'
import { pluck } from '../src/makers/sound/instruments.ts'
import { Mix, RATE } from '../src/makers/sound/mix.ts'
import { euclid } from '../src/makers/sound/theory.ts'
import { MAX_FILE } from '../src/queue/queue.ts'
import { readPng } from './read-png.ts'

const BASE: Recipe = { kind: 'image', style: 'flow', text: 'senja di laut', seed: 7, ratio: '3:2', size: 'small', detail: 3, seconds: 0 }

function produce(changes: Partial<Recipe> = {}): Product & { reports: number[] } {
  const work = make({ ...BASE, ...changes })
  const reports: number[] = []
  for (;;) {
    const { done, value } = work.next()
    if (done) return { ...value, reports }
    reports.push(value)
  }
}

const digest = (data: Uint8Array) => createHash('sha256').update(data).digest('hex').slice(0, 16)

/** Rata-rata beda tiap saluran warna, 0–255. */
function difference(a: Uint8Array, b: Uint8Array): number {
  assert.equal(a.length, b.length)
  return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]!), 0) / a.length
}

for (const style of PICTURE_STYLES) {
  test(`gambar ${style}: sama untuk resep yang sama, berbeda untuk benih atau teks lain`, () => {
    const first = produce({ style })
    assert.deepEqual([first.media, first.width, first.height], ['image/png', 512, 341])
    assert.equal(digest(produce({ style }).data), digest(first.data))
    const { frames: [pixels], width, height } = readPng(first.data)
    assert.deepEqual([width, height], [512, 341])
    // Gambarnya sungguh berisi: banyak warna, bukan satu bidang polos.
    assert.ok(new Set(Array.from({ length: 4000 }, (_, i) => pixels!.subarray(i * 129, i * 129 + 3).join())).size > 15)
    for (const change of [{ seed: 8 }, { text: 'hutan' }, { detail: 9 }]) {
      assert.ok(difference(readPng(produce({ style, ...change }).data).frames[0]!, pixels!) > 3, JSON.stringify(change))
    }
    const { width: thumbWidth } = readPng(first.thumb)
    assert.equal(thumbWidth, 256)
  })

  test(`gambar ${style}: susunannya sama di ukuran lain`, () => {
    const small = readPng(produce({ style, ratio: '1:1' }).data)
    const large = readPng(produce({ style, ratio: '1:1', size: 'large' }).data)
    // Keduanya diperkecil sampai 16×16, supaya yang dibandingkan susunannya, bukan rincian halusnya.
    const coarse = ({ width, height, frames }: typeof small) => new Surface(width, height, frames[0]).shrink(width / 16).data
    assert.ok(difference(coarse(small), coarse(large)) < 12)
  })

  test(`animasi ${style}: bergerak, dan bingkai terakhirnya menyambung ke yang pertama`, () => {
    const { media, data } = produce({ style, kind: 'animation', seconds: 1 })
    assert.equal(media, 'image/apng')
    const { frames } = readPng(data)
    assert.equal(frames.length, 12)
    const steps = frames.map((frame, i) => difference(frame, frames[(i + 1) % frames.length]!))
    assert.ok(Math.max(...steps) > 0.2)
    // Sambungannya tidak boleh lebih kasar daripada gerakan biasa.
    assert.ok(steps.at(-1)! <= Math.max(...steps.slice(0, -1)) * 1.3, steps.join())
  })
}

test('hasil pembuat tidak berubah tanpa disengaja', () => {
  // Bila perubahannya disengaja, ganti sidiknya dan catat di CHANGELOG: karya dari resep lama akan berbeda.
  const pictures = PICTURE_STYLES.map((style) => [style, digest(readPng(produce({ style }).data).frames[0]!)])
  const sounds = AUDIO_STYLES.map((style) => [style, digest(produce({ style, kind: 'audio', seconds: 5 }).data)])
  assert.deepEqual(Object.fromEntries([...pictures, ...sounds]), {
    flow: '9e825beffd0463fa',
    landscape: '4eeb0fd4eb05681a',
    geometry: '2203762c7562d772',
    crystal: 'f4e12f34c4329364',
    chords: '9027da59153d13e6',
    melody: '181ad0c7619c1cdc',
    rhythm: 'e3150156e8793571',
  })
})

test('kemajuan selalu naik dan tidak pernah lebih dari satu', () => {
  for (const changes of [{}, { kind: 'animation', seconds: 1 }, { kind: 'audio', style: 'rhythm', seconds: 5 }] as const) {
    const { reports } = produce(changes)
    assert.ok(reports.length > 1)
    assert.deepEqual(reports, reports.toSorted((a, b) => a - b))
    assert.ok(reports[0]! >= 0 && reports.at(-1)! < 1)
  }
})

for (const style of AUDIO_STYLES) {
  test(`audio ${style}: WAV yang benar, tidak pecah, dan bisa diulang`, () => {
    const first = produce({ style, kind: 'audio', seconds: 6 })
    const file = Buffer.from(first.data)
    assert.equal(first.media, 'audio/wav')
    assert.deepEqual([file.toString('latin1', 0, 4), file.toString('latin1', 8, 16)], ['RIFF', 'WAVEfmt '])
    assert.equal(file.readUInt32LE(4), file.length - 8)
    assert.deepEqual([file.readUInt16LE(22), file.readUInt32LE(24), file.readUInt16LE(34)], [2, 32_000, 16])
    assert.equal(file.length, 44 + 6 * 32_000 * 4)
    const samples = Array.from({ length: 6 * 32_000 * 2 }, (_, i) => file.readInt16LE(44 + i * 2) / 32768)
    const peak = samples.reduce((high, value) => Math.max(high, Math.abs(value)), 0)
    assert.ok(peak > 0.8 && peak < 0.9, `puncak ${peak}`)
    const loudness = (from: number, to: number) => Math.sqrt(samples.slice(from, to).reduce((sum, value) => sum + value ** 2, 0) / (to - from))
    assert.ok(loudness(0, samples.length) > 0.03)
    // Awal dan akhirnya senyap supaya tidak ada bunyi klik.
    assert.ok(Math.abs(samples[0]!) < 0.001 && loudness(samples.length - 200, samples.length) < 0.001)
    assert.equal(digest(produce({ style, kind: 'audio', seconds: 6 }).data), digest(first.data))
    assert.notEqual(digest(produce({ style, kind: 'audio', seconds: 6, seed: 8 }).data), digest(first.data))
    assert.deepEqual([readPng(first.thumb).width, readPng(first.thumb).height], [360, 240])
  })
}

test('karya terberat masih di bawah batas ukuran berkas', () => {
  const { data } = produce({ kind: 'animation', size: 'large', ratio: '1:1', detail: 10, seconds: 1 })
  // Ukurannya sebanding dengan jumlah bingkai, dan yang terpanjang empat detik.
  assert.ok(data.length * 4 < MAX_FILE, `${data.length}`)
})

test('ukuran gambar mengikuti bentuknya', () => {
  assert.deepEqual(dimensions({ kind: 'image', ratio: '16:9', size: 'large' }), { width: 1152, height: 648 })
  assert.deepEqual(dimensions({ kind: 'image', ratio: '2:3', size: 'medium' }), { width: 512, height: 768 })
  assert.deepEqual(dimensions({ kind: 'animation', ratio: '1:1', size: 'large' }), { width: 400, height: 400 })
  assert.deepEqual(dimensions({ kind: 'audio', ratio: '1:1', size: 'small' }), { width: 0, height: 0 })
})

test('PNG: setiap piksel kembali utuh', () => {
  const noise = createNoise(5)
  const picture = new Surface(37, 23)
  for (let y = 0; y < 23; y++) for (let x = 0; x < 37; x++) picture.put(x, y, [x * 6, y * 11, Math.floor(128 + 127 * noise(x / 5, y / 5))])
  assert.deepEqual(Buffer.from(readPng(encodePng(picture)).frames[0]!), Buffer.from(picture.data))
})

test('palet: warna yang jumlahnya sedikit tidak berubah jauh, dan tidak pernah lebih dari 256', () => {
  const few = new Surface(4, 1, Uint8Array.from([250, 10, 10, 10, 250, 10, 10, 10, 250, 255, 255, 255]))
  const quantizer = new Quantizer(few)
  assert.equal(quantizer.colors.length, 4)
  const indexes = quantizer.indexes(few)
  assert.equal(new Set(indexes).size, 4)
  assert.ok(indexes.every((index, i) => quantizer.colors[index]!.every((part, channel) => Math.abs(part - few.data[i * 3 + channel]!) < 4)))
  const many = new Surface(256, 64)
  for (let y = 0; y < 64; y++) for (let x = 0; x < 256; x++) many.put(x, y, [x, y * 4, (x * y) % 256])
  assert.equal(new Quantizer(many).colors.length, 256)
  assert.equal(new Quantizer(new Surface(8, 8)).colors.length, 1)
})

test('derau: halus, terbatas, dan berulang di sumbu ketiga', () => {
  const noise = createNoise(42, 3)
  for (let i = 0; i < 500; i++) {
    const [x, y, z] = [i * 0.37 - 40, i * 0.21 - 9, (i * 0.13) % 3]
    assert.ok(Math.abs(noise(x, y, z)) <= 1.1)
    assert.ok(Math.abs(noise(x, y, z) - noise(x + 1e-4, y, z)) < 1e-3)
  }
  assert.ok(Math.abs(noise(1.3, 2.7, 0) - noise(1.3, 2.7, 2.9999)) < 1e-3)
  assert.notEqual(noise(1.3, 2.7, 0.5), createNoise(43, 3)(1.3, 2.7, 0.5))
})

test('petikan senar berbunyi di nada yang diminta', () => {
  for (const frequency of [98, 220, 392]) {
    const mix = new Mix(1)
    pluck(mix, new Random(1, 'uji'), { at: 0, frequency, loud: 1 })
    const power = (wanted: number) => {
      let [real, imaginary] = [0, 0]
      for (let i = 0; i < mix.length; i++) {
        const angle = (2 * Math.PI * wanted * i) / RATE
        real += mix.left[i]! * Math.cos(angle)
        imaginary += mix.left[i]! * Math.sin(angle)
      }
      return Math.hypot(real, imaginary)
    }
    // Dicari di sekitar nada yang diminta. Satu persen kira-kira seperenam jarak dua tuts piano.
    const candidates = Array.from({ length: 81 }, (_, i) => frequency * (0.96 + i * 0.001))
    const loudest = candidates.reduce((best, next) => (power(next) > power(best) ? next : best))
    assert.ok(Math.abs(loudest / frequency - 1) < 0.01, `${frequency} terdengar ${loudest}`)
  }
})

test('irama Euklides menyebar pukulan serata mungkin', () => {
  const pattern = (hits: number, steps: number) => euclid(hits, steps).map((on) => (on ? 'x' : '.')).join('')
  assert.equal(pattern(4, 16), 'x...x...x...x...')
  assert.equal(pattern(3, 8), 'x..x..x.')
  assert.equal(pattern(8, 8), 'xxxxxxxx')
  for (let hits = 1; hits <= 16; hits++) assert.equal(euclid(hits, 16, 5).filter(Boolean).length, hits)
})
