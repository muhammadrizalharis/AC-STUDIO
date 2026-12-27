/** Resep, suasana, dan bilangan acak yang dipakai bersama oleh server dan tampilan. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mix, oklch, ramp } from '../../shared/color.ts'
import { KNOWN_WORDS, moodOf, paletteOf } from '../../shared/mood.ts'
import { hashText, Random } from '../../shared/random.ts'
import { price } from '../../shared/recipe.ts'

test('deret acak bisa diulang dan tersebar rata', () => {
  const take = (seed, label = 'uji') => {
    const random = new Random(seed, label)
    return Array.from({ length: 5 }, () => random.next())
  }
  assert.deepEqual(take(1), take(1))
  assert.notDeepEqual(take(1), take(2))
  assert.notDeepEqual(take(1), take(1, 'lain'))
  const random = new Random(9, 'uji')
  const counts = Array(10).fill(0)
  for (let i = 0; i < 20_000; i++) counts[Math.floor(random.next() * 10)]++
  assert.ok(counts.every((count) => Math.abs(count - 2000) < 200), counts.join())
  assert.deepEqual(new Set(Array.from({ length: 200 }, () => random.whole(1, 3))), new Set([1, 2, 3]))
  assert.deepEqual(random.shuffle([1, 2, 3, 4, 5]).toSorted(), [1, 2, 3, 4, 5])
})

test('suasana hanya mengenali kata di kamusnya, dan melaporkannya', () => {
  const mood = moodOf('Senja, di LAUT yang lautnya tenang', 1)
  assert.deepEqual(mood.known, ['senja', 'laut', 'tenang'])
  assert.deepEqual(mood.hues.length, 3)
  assert.ok(moodOf('api badai marah', 1).energy > moodOf('sepi sunyi tenang', 1).energy)
  assert.ok(moodOf('salju pagi terang', 1).light > moodOf('malam gelap', 1).light)
  assert.ok(moodOf('riang gembira', 1).joy > moodOf('sedih rindu', 1).joy)
  // Nama bawaan objek JavaScript bukan kata kamus.
  assert.deepEqual(moodOf('constructor toString __proto__', 1).known, [])
})

test('teks yang tidak dikenali tetap memberi suasana yang sama, dan teks kosong mengikuti benih', () => {
  assert.deepEqual(moodOf('xyzzy plugh', 1), moodOf('Xyzzy,  plugh!', 2))
  assert.notDeepEqual(moodOf('xyzzy', 1), moodOf('plugh', 1))
  assert.notDeepEqual(moodOf('', 1), moodOf('', 2))
})

test('palet: lima warna dari gelap ke terang di atas dasar yang sesuai', () => {
  const brightness = ([red, green, blue]) => 0.3 * red + 0.59 * green + 0.11 * blue
  for (const text of ['', 'senja di laut', ...KNOWN_WORDS]) {
    for (const seed of [1, 2, 3]) {
      const { ground, colors, dark } = paletteOf(moodOf(text, seed), seed)
      assert.equal(colors.length, 5)
      assert.ok(brightness(colors[4]) - brightness(colors[0]) > 60, text)
      assert.ok(dark ? brightness(ground) < 70 : brightness(ground) > 190, `${text} ${ground}`)
      assert.ok([ground, ...colors].flat().every((part) => Number.isInteger(part) && part >= 0 && part <= 255))
    }
  }
})

test('campuran warna bergerak dari satu ujung ke ujung lain', () => {
  assert.deepEqual(mix([200, 30, 60], [10, 90, 180], 0), [200, 30, 60])
  assert.deepEqual(mix([200, 30, 60], [10, 90, 180], 1), [10, 90, 180])
  assert.deepEqual(oklch(1, 0, 0), [255, 255, 255])
  assert.deepEqual(oklch(0, 0, 0), [0, 0, 0])
  const steps = ramp([[0, 0, 0], [255, 255, 255]], 16)
  assert.deepEqual([steps.length, steps[0], steps[15]], [16, [0, 0, 0], [255, 255, 255]])
})

test('harga mengikuti ukuran dan lama', () => {
  assert.equal(price({ kind: 'image', size: 'small', seconds: 0 }), 1)
  assert.equal(price({ kind: 'image', size: 'large', seconds: 0 }), 4)
  assert.equal(price({ kind: 'animation', size: 'medium', seconds: 3 }), 6)
  assert.deepEqual([5, 10, 11, 30].map((seconds) => price({ kind: 'audio', size: 'small', seconds })), [1, 1, 2, 3])
})

test('sidik teks tetap sama selamanya', () => {
  assert.deepEqual(['', 'a', 'senja'].map(hashText), [1572119809, 1469464775, 4153628888])
})
