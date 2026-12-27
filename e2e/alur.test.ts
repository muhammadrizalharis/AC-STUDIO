/** Alur lengkap lewat peramban sungguhan, terhadap container yang sedang berjalan. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import type { Page } from 'playwright-core'
import { ADDRESS, ADMIN, ADMIN_PASSWORD, closeBrowser, compose, make, openMenu, openPage, PASSWORD, register, signIn } from './bantu.ts'

after(closeBrowser)

const signOut = (page: Page) => page.getByRole('button', { name: 'Keluar' }).first().click()
const imageSize = (page: Page, name: string) => page.getByRole('img', { name }).evaluate(async (image: HTMLImageElement) => {
  await image.decode()
  return [image.naturalWidth, image.naturalHeight]
})

test('membuat gambar, lalu mengelolanya di galeri', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-gambar')
  assert.equal(await page.getByRole('link', { name: 'Admin' }).count(), 0)
  await page.getByText('bukan model AI').waitFor()

  await compose(page, 'senja di laut', 'Kristal', 77)
  await page.getByText('senja, laut').waitFor()
  await page.getByRole('button', { name: 'Buat · 1 kredit' }).click()
  await page.getByRole('link', { name: 'Buka Kristal 77' }).click()
  assert.deepEqual(await imageSize(page, 'Kristal 77, gaya Kristal'), [512, 341])

  await page.getByLabel('Judul').fill('Jendela <b>kaca</b>')
  await page.getByRole('button', { name: 'Simpan', exact: true }).click()
  await page.getByRole('heading', { name: 'Jendela <b>kaca</b>' }).waitFor()
  await page.getByRole('button', { name: 'Tandai' }).click()
  await page.getByRole('button', { name: 'Lepas tanda' }).waitFor()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Unduh' }).click()])
  assert.match(download.suggestedFilename(), /^acstudio-\d+\.png$/)
  assert.equal(readFileSync(await download.path()).toString('latin1', 1, 4), 'PNG')

  await openMenu(page, 'Galeri')
  await page.getByLabel('Proyek baru').fill('Sampul majalah')
  await page.getByRole('button', { name: 'Tambah' }).click()
  await page.getByLabel('Nama proyek (0 karya)').waitFor()
  await page.getByRole('link', { name: /Jendela/ }).click()
  // Galeri juga punya pilihan Proyek, jadi halaman karyanya ditunggu dulu.
  await page.getByRole('heading', { name: 'Resep' }).waitFor()
  await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'PUT'),
    page.getByRole('combobox', { name: 'Proyek' }).selectOption({ label: 'Sampul majalah' }),
  ])
  await page.getByRole('link', { name: 'Ke galeri' }).click()
  await page.getByLabel('Nama proyek (1 karya)').waitFor()
  const tiles = page.getByRole('list', { name: 'Karya' }).getByRole('listitem')
  await page.getByLabel('Cari judul atau teks').fill('tidak ada yang begini')
  await page.getByText('Tidak ada karya yang cocok.').waitFor()
  await page.getByLabel('Cari judul atau teks').fill('SENJA')
  await tiles.first().waitFor()
  await page.getByLabel('Bertanda').check()
  await page.getByRole('combobox', { name: 'Proyek' }).selectOption({ label: 'Sampul majalah' })
  await page.waitForLoadState('networkidle')
  assert.equal(await tiles.count(), 1)
  await page.getByRole('link', { name: /Jendela/ }).waitFor()

  await tiles.first().click()
  await page.getByRole('button', { name: 'Hapus' }).click()
  await page.getByRole('button', { name: 'Hapus karya' }).click()
  await page.getByText('Belum ada karya.').waitFor()
})

test('variasi dari karya lama, dan resepnya dipakai lagi di studio', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-variasi')
  await make(page, 'hutan', 'Geometri', 5)
  await page.getByRole('link', { name: 'Buka Geometri 5' }).click()
  await page.getByLabel('Jumlah variasi').selectOption('3')
  await page.getByRole('button', { name: 'Buat variasi · 3 kredit' }).click()
  await page.getByRole('heading', { name: 'Antrean', exact: true }).waitFor()
  await page.getByText('Antrean Anda kosong.').waitFor({ timeout: 60_000 })
  assert.equal(await page.getByRole('link', { name: /^Geometri \d+$/ }).count(), 4)

  await page.getByRole('link', { name: 'Geometri 5', exact: true }).click()
  await page.getByRole('link', { name: 'Pakai di Studio' }).click()
  assert.equal(await page.getByLabel('Benih').inputValue(), '5')
  assert.equal(await page.getByLabel('Teks suasana').inputValue(), 'hutan')
  assert.ok(await page.getByRole('radio', { name: 'Geometri' }).isChecked())
})

test('animasi bergerak dan bisa dijeda; audio bisa diputar dan digeser', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-gerak')
  await make(page, 'riang', 'Geometri', 9, 'Animasi')
  const frames = await page.getByRole('img', { name: 'Geometri 9' }).evaluate(async (image: HTMLImageElement) => {
    const { body, headers } = await fetch(image.src)
    // ImageDecoder belum ada di tipe TypeScript.
    const Decoder = (globalThis as any).ImageDecoder
    const decoder = new Decoder({ data: body, type: headers.get('content-type') })
    await decoder.completed
    return [decoder.type, decoder.tracks.selectedTrack.animated, decoder.tracks.selectedTrack.frameCount]
  })
  assert.deepEqual(frames, ['image/apng', true, 24])
  await page.getByRole('button', { name: 'Jeda animasi' }).click()
  assert.match((await page.getByRole('img', { name: 'Geometri 9' }).getAttribute('src'))!, /\/thumb$/)

  await make(page, 'hujan', 'Akor', 3, 'Audio')
  const audio = page.locator('audio')
  const seconds = await audio.evaluate(async (player: HTMLAudioElement) => {
    if (player.readyState < 1) await new Promise((resolve) => (player.onloadedmetadata = resolve))
    player.currentTime = 9
    await new Promise((resolve) => (player.onseeked = resolve))
    return [player.duration, player.currentTime]
  })
  assert.deepEqual(seconds, [15, 9])
})

test('kemajuan terlihat langsung, dan membatalkan mengembalikan kredit', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-batal')
  await compose(page, 'badai', 'Aliran', 4, 'Animasi')
  await page.getByLabel('Ukuran').selectOption('large')
  await page.getByLabel('Lama').fill('4')
  await page.getByRole('button', { name: 'Buat · 16 kredit' }).click()
  const bar = page.getByRole('progressbar', { name: 'Kemajuan Aliran 4' })
  await page.waitForFunction(() => (document.querySelector('progress')?.value ?? 0) > 1, undefined, { timeout: 30_000 })
  // Kemajuannya tetap berjalan walau berpindah halaman.
  await openMenu(page, 'Antrean')
  await bar.waitFor()
  await page.getByRole('button', { name: 'Batalkan Aliran 4' }).click()
  await page.getByText('Dibatalkan. Kredit sudah kembali.').waitFor()
  await openMenu(page, 'Kredit')
  await page.getByText('+16').waitFor()
  await page.getByText('−16').waitFor()
  assert.match(await page.locator('main').innerText(), /40\s+tersisa dari 40/)
})

test('tautan bagikan bisa dibuka tanpa akun, tidak membawa data pemilik, dan bisa dicabut', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-bagikan')
  await make(page, 'rindu rahasia keluarga', 'Pemandangan', 12)
  await page.getByRole('link', { name: 'Buka Pemandangan 12' }).click()
  await page.getByRole('button', { name: 'Buat tautan' }).click()
  const link = await page.getByLabel('Tautan, hanya tampil sekali').inputValue()
  await page.getByRole('button', { name: 'Salin' }).click()
  await page.getByText('Tautan disalin.').waitFor()
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), link)

  const guest = await openPage(t, 390, 800)
  await guest.goto(link)
  await guest.reload()
  await guest.getByRole('heading', { name: 'Pemandangan 12' }).waitFor()
  assert.deepEqual(await imageSize(guest, 'Pemandangan 12'), [512, 341])
  assert.doesNotMatch(await guest.content(), /uji-bagikan|Pengguna Uji|rahasia/)

  await openMenu(page, 'Bagikan')
  await page.getByRole('button', { name: 'Cabut Pemandangan 12' }).click()
  await page.getByText('Belum ada yang dibagikan.').waitFor()
  await guest.reload()
  await guest.getByRole('alert').filter({ hasText: 'tidak berlaku' }).waitFor()
})

test('admin mengatur jatah, melihat pencocokan buku besar, dan menonaktifkan akun', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-jatah')
  await signOut(page)
  await signIn(page, ADMIN, ADMIN_PASSWORD)
  await openMenu(page, 'Admin')
  await page.getByText(/^Buku besar cocok: \d+ baris/).waitFor()
  const row = page.getByRole('listitem').filter({ has: page.getByLabel('Jatah uji-jatah') })
  await row.getByLabel('Jatah uji-jatah').fill('1')
  await row.getByRole('button', { name: 'Atur' }).click()
  await row.getByText('0 dari 1 terpakai').waitFor()

  const other = await openPage(t)
  await signIn(other, 'uji-jatah', PASSWORD)
  await make(other, 'emas', 'Kristal', 1)
  await other.getByRole('button', { name: /^Buat · 1/ }).click()
  await other.getByRole('alert').filter({ hasText: 'Kredit Anda hari ini tidak cukup' }).waitFor()

  const account = page.getByRole('listitem').filter({ has: page.getByLabel('Peran uji-jatah') })
  await account.getByRole('button', { name: 'Nonaktifkan' }).click()
  await account.getByRole('button', { name: 'Aktifkan', exact: true }).waitFor()
  await other.reload()
  await signIn(other, 'uji-jatah', PASSWORD)
  await other.getByRole('alert').filter({ hasText: 'salah' }).waitFor()
})

test('ganti kata sandi, tema, lalu hapus akun', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-akun')
  const theme = () => page.evaluate(() => document.documentElement.dataset.tema)
  const before = await theme()
  await page.getByRole('button', { name: /Pakai tema/ }).click()
  await page.reload()
  assert.notEqual(await theme(), before)

  await openMenu(page, 'Akun')
  await page.getByLabel('Kata sandi sekarang').fill(PASSWORD)
  await page.getByLabel('Kata sandi baru').fill('sandi-baru-uji')
  await page.getByRole('button', { name: 'Ganti kata sandi' }).click()
  await page.getByRole('status').filter({ hasText: 'Kata sandi diganti' }).waitFor()
  await page.getByLabel('Kata sandi untuk menghapus').fill('sandi-baru-uji')
  await page.getByRole('button', { name: 'Hapus akun' }).click()
  await page.getByRole('button', { name: 'Hapus selamanya' }).click()
  await page.getByRole('heading', { name: 'Masuk' }).waitFor()
  await signIn(page, 'uji-akun', 'sandi-baru-uji')
  await page.getByRole('alert').waitFor()
})

test('membuat karya dengan papan ketik saja', async (t) => {
  const page = await openPage(t)
  await register(page, 'uji-ketik')
  const focused = () => page.evaluate(() => {
    const element = document.activeElement as HTMLInputElement
    return element.labels?.[0]?.innerText ?? element.textContent ?? ''
  })
  const tabTo = async (name: RegExp) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab')
      if (name.test(await focused())) return
    }
    assert.fail(`${name} tidak terjangkau dengan Tab`)
  }
  await tabTo(/^Gambar/)
  await tabTo(/^Teks suasana/)
  await page.keyboard.type('pagi riang')
  await tabTo(/^Aliran/)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  assert.match(await focused(), /^Geometri/)
  await tabTo(/^Buat · /)
  await page.keyboard.press('Enter')
  await page.getByRole('link', { name: /^Buka Geometri/ }).waitFor({ timeout: 60_000 })

  await page.setViewportSize({ width: 390, height: 800 })
  const more = page.getByRole('button', { name: 'Lainnya' })
  await more.focus()
  await page.keyboard.press('Enter')
  const menu = page.getByRole('dialog', { name: 'Menu lainnya' })
  await menu.waitFor()
  await page.keyboard.press('Escape')
  await menu.waitFor({ state: 'detached' })
})

for (const [width, height] of [[360, 740], [768, 1024], [1360, 850]] as const) {
  test(`tidak ada yang keluar layar pada lebar ${width}`, async (t) => {
    const page = await openPage(t, width, height)
    await signIn(page, ADMIN, ADMIN_PASSWORD)
    await page.getByRole('heading', { name: 'Studio', exact: true }).waitFor()
    await make(page, 'emas', 'Kristal', width)
    const check = async (name: string) => {
      await page.waitForLoadState('networkidle')
      const outside = await page.evaluate(() => [...document.querySelectorAll('body *')]
        .filter((element) => element.getBoundingClientRect().right > innerWidth + 1 && !element.closest('[role=region], .sr-only'))
        .map((element) => element.outerHTML.slice(0, 120)))
      assert.deepEqual(outside, [], name)
      const unlabeled = await page.evaluate(() => [...document.querySelectorAll<HTMLInputElement>('input, select, textarea')]
        .filter((field) => !field.labels?.length && !field.ariaLabel).length)
      assert.equal(unlabeled, 0, `isian tanpa label di ${name}`)
    }
    await check('Studio')
    await page.getByRole('link', { name: `Buka Kristal ${width}` }).click()
    await page.getByRole('heading', { name: 'Resep' }).waitFor()
    await check('Karya')
    for (const name of ['Antrean', 'Galeri', 'Kredit', 'Bagikan', 'Admin', 'Akun', 'Bantuan']) {
      await openMenu(page, name)
      await check(name)
    }
  })
}

test('alat Python: membuat dan mengunduh banyak karya', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'acstudio-uji-'))
  t.after(() => rmSync(folder, { recursive: true }))
  const run = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync('python3', ['-B', 'alat/buat_banyak.py', ADMIN, ...args], {
      env: { ...process.env, ALAMAT: ADDRESS }, input: `${ADMIN_PASSWORD}\n`, encoding: 'utf8',
    })
    return { status, stdout, stderr }
  }
  const pictures = run('--teks', 'senja', 'hutan', '--gaya', 'geometry', 'crystal', '--ukuran', 'small', '--benih', '3', '--keluar', folder)
  assert.equal(pictures.status, 0, pictures.stderr)
  assert.match(pictures.stdout, /4 dikirim, 0 tidak jadi/)
  assert.equal(readdirSync(folder).filter((name) => /^\d+-(geometry|crystal)-3\.png$/.test(name)).length, 4)
  const mixed = run('--teks', 'x', '--gaya', 'flow', '--jenis', 'audio', '--keluar', folder)
  assert.equal(mixed.status, 1)
  assert.match(mixed.stderr, /Gaya ini bukan untuk jenis karya tersebut/)
})
