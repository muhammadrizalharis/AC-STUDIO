/** Alat bantu uji alur. ALAMAT, ADMIN, dan SANDI diisi oleh scripts/uji-alur.sh. */
import assert from 'node:assert/strict'
import type { TestContext } from 'node:test'
import { chromium, type Browser, type Page } from 'playwright-core'

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} belum diisi. Jalankan lewat ./scripts/uji-alur.sh`)
  return value
}

export const ADDRESS = required('ALAMAT')
export const ADMIN = required('ADMIN')
export const ADMIN_PASSWORD = required('SANDI')
export const PASSWORD = 'kata-sandi-uji'

let browser: Promise<Browser> | undefined
const launch = () => (browser ??= chromium.launch({ executablePath: process.env.PERAMBAN }))
export const closeBrowser = async () => (await browser)?.close()

/** Buka jendela baru. Pengujian gagal bila ada kesalahan JavaScript atau pelanggaran CSP. */
export async function openPage(t: TestContext, width = 1280, height = 800): Promise<Page> {
  const context = await (await launch()).newContext({ viewport: { width, height }, locale: 'id-ID', permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) problems.push(message.text())
  })
  t.after(async () => {
    await context.close()
    assert.deepEqual(problems, [])
  })
  await page.goto(ADDRESS)
  return page
}

export async function signIn(page: Page, username: string, password: string): Promise<void> {
  await page.getByLabel('Nama pengguna').fill(username)
  await page.getByLabel('Kata sandi').fill(password)
  await page.getByRole('button', { name: 'Masuk', exact: true }).click()
}

export async function register(page: Page, username: string): Promise<void> {
  await page.getByRole('button', { name: 'Belum punya akun' }).click()
  await page.getByLabel('Nama pengguna').fill(username)
  await page.getByLabel('Nama lengkap').fill('Pengguna Uji')
  await page.getByLabel('Kata sandi').fill(PASSWORD)
  await page.getByRole('button', { name: 'Daftar', exact: true }).click()
  await page.getByRole('heading', { name: 'Studio', exact: true }).waitFor()
}

/** Buka halaman lewat menu, baik dari rel di layar lebar maupun dari bilah bawah di layar sempit. */
export async function openMenu(page: Page, name: string): Promise<void> {
  await page.locator('nav').filter({ visible: true }).first().waitFor()
  const link = page.locator('nav').getByRole('link', { name, exact: true }).filter({ visible: true })
  if (!(await link.count())) await page.getByRole('button', { name: 'Lainnya' }).click()
  await link.click()
  await page.getByRole('heading', { name, exact: true, level: 1 }).waitFor()
}

/** Susun dan kirim karya di studio, lalu tunggu sampai jadi. Hasilnya judul karyanya. */
export async function make(page: Page, text: string, style: string, seed: number, kind = 'Gambar'): Promise<string> {
  await compose(page, text, style, seed, kind)
  await page.getByRole('button', { name: /^Buat · / }).click()
  await page.getByRole('link', { name: `Buka ${style} ${seed}` }).waitFor({ timeout: 60_000 })
  return `${style} ${seed}`
}

export async function compose(page: Page, text: string, style: string, seed: number, kind = 'Gambar'): Promise<void> {
  await page.getByRole('radio', { name: kind, exact: true }).check({ force: true })
  await page.getByLabel('Teks suasana').fill(text)
  await page.getByRole('radio', { name: style }).check({ force: true })
  if (kind !== 'Audio') await page.getByLabel('Ukuran').selectOption('small')
  await page.getByLabel('Benih').fill(String(seed))
}
