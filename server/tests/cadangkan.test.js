/** scripts/cadangkan.sh dengan `docker` tiruan, jadi tidak butuh container. */
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const SKRIP = fileURLToPath(new URL('../../scripts/cadangkan.sh', import.meta.url))

/** Siapkan folder kosong dan `docker` yang menjalankan `perintah`. */
function siapkan(t, perintah) {
  const akar = mkdtempSync(join(tmpdir(), 'acstudio-uji-'))
  t.after(() => rmSync(akar, { recursive: true }))
  const [bin, folder] = [join(akar, 'bin'), join(akar, 'cadangan')]
  mkdirSync(bin)
  writeFileSync(join(bin, 'docker'), `#!/bin/sh\n${perintah}\n`)
  chmodSync(join(bin, 'docker'), 0o755)
  const jalankan = () => new Promise((selesai) => {
    const env = { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}` }
    execFile(SKRIP, [folder], { env }, (galat, keluaran) => selesai({ kode: galat?.code ?? 0, keluaran }))
  })
  return { folder, jalankan }
}

test('cadangan pada detik yang sama tidak saling menimpa, berurutan maupun bersamaan', async (t) => {
  // Tiap panggilan menulis nomor prosesnya, dan cukup lama supaya yang bersamaan benar-benar tumpang tindih.
  const { folder, jalankan } = siapkan(t, 'echo "awal $$"; sleep 0.3; echo "akhir $$"')
  const hasil = [await jalankan(), await jalankan(), ...await Promise.all([jalankan(), jalankan(), jalankan()])]
  assert.deepEqual(hasil.map(({ kode }) => kode), [0, 0, 0, 0, 0])
  const nama = readdirSync(folder)
  assert.equal(nama.length, 5, nama.join())
  assert.ok(nama.every((berkas) => /^acstudio-\d{8}-\d{6}\.db$/.test(berkas)), nama.join())
  const isi = nama.map((berkas) => readFileSync(join(folder, berkas), 'utf8'))
  // Tidak ada yang tertimpa, dan tidak ada yang tercampur.
  assert.equal(new Set(isi).size, 5)
  for (const teks of isi) assert.match(teks, /^awal (\d+)\nakhir \1\n$/)
  for (const berkas of nama) assert.equal(statSync(join(folder, berkas)).mode & 0o777, 0o600)
})

test('cadangan yang gagal tidak meninggalkan berkas', async (t) => {
  const { folder, jalankan } = siapkan(t, 'echo "baru sebagian"; exit 3')
  assert.equal((await jalankan()).kode, 3)
  assert.deepEqual(readdirSync(folder), [])
})
