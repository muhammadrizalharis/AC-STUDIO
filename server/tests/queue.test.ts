/** Antrean: urutan, pembatalan, pekerja yang berperilaku buruk, dan aplikasi yang mati di tengah jalan. */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import type { QueueEvent, Work } from '../../shared/api.ts'
import { openDatabase } from '../src/app.ts'
import { creditsOf, mismatched } from '../src/credits/ledger.ts'
import { MAX_PENDING } from '../src/queue/queue.ts'
import { Client, FAKE_WORKER, start } from './help.ts'
import { readPng } from './read-png.ts'

const statuses = async (client: Client) =>
  Object.fromEntries((await client.get<Work[]>('/queue')).body.map(({ id, status }) => [id, status]))

const until = async (check: () => Promise<boolean>) => {
  for (let i = 0; i < 200; i++) {
    if (await check()) return
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  assert.fail('Tidak tercapai dalam 5 detik.')
}

test('karya sungguhan: dikirim, dikerjakan di pekerja, dan berkasnya benar', async (t) => {
  const app = await start(t, {}, null)
  const ani = await app.signIn('ani')
  const sent = await ani.make({ kind: 'animation', style: 'landscape', text: 'senja di laut', size: 'small', detail: 8, seconds: 1 })
  assert.equal(sent.status, 201)
  assert.deepEqual([sent.body.status, sent.body.credits, sent.body.title], ['running', 1, 'Pemandangan 1'])

  const events = await Array.fromAsync(ani.follow())
  assert.equal(events.at(-1)!.type, 'end')
  const works = events.flatMap((event) => (event.type === 'work' ? [event.work] : []))
  assert.equal(works.at(-1)!.status, 'done')
  const progress = works.map((work) => work.progress)
  assert.deepEqual(progress, progress.toSorted((a, b) => a - b))
  assert.ok(progress.some((value) => value > 0 && value < 1), progress.join())

  const response = await fetch(`http://127.0.0.1:${app.port}/api/works/${sent.body.id}/file`, { headers: { Cookie: ani.cookie } })
  assert.equal(response.headers.get('content-type'), 'image/apng')
  assert.equal(readPng(new Uint8Array(await response.arrayBuffer())).frames.length, 12)
})

test('yang menunggu dikerjakan bergiliran antarorang', async (t) => {
  const app = await start(t, { workers: 2 })
  const [ani, budi] = [await app.signIn('ani'), await app.signIn('budi')]
  const first = []
  for (let i = 0; i < 4; i++) first.push((await ani.make({ text: 'menunggu' })).body.id)
  const other = (await budi.make({ text: 'menunggu' })).body.id
  assert.deepEqual(await statuses(ani), { [first[0]!]: 'running', [first[1]!]: 'running', [first[2]!]: 'queued', [first[3]!]: 'queued' })
  assert.deepEqual(await statuses(budi), { [other]: 'queued' })
  // Budi mengirim paling akhir, tetapi belum punya pekerjaan yang berjalan.
  await ani.post(`/works/${first[0]}/cancel`)
  assert.deepEqual(await statuses(budi), { [other]: 'running' })
  assert.equal((await statuses(ani))[first[2]!], 'queued')
})

test('membatalkan yang menunggu dan yang berjalan mengembalikan kredit satu kali', async (t) => {
  const app = await start(t, { workers: 1 })
  const ani = await app.signIn('ani')
  const running = (await ani.make({ text: 'macet', size: 'large' })).body.id
  const queued = (await ani.make({ text: 'macet' })).body.id
  assert.equal((await ani.get('/credits')).body.used, 5)
  assert.equal((await ani.post(`/works/${queued}/cancel`)).status, 204)
  assert.equal((await ani.post(`/works/${running}/cancel`)).status, 204)
  assert.equal((await ani.get('/credits')).body.used, 0)
  // Dibatalkan lagi, bahkan bersamaan, tidak menambah kredit.
  const again = await Promise.all([1, 2, 3].map(() => ani.post(`/works/${running}/cancel`)))
  assert.deepEqual(again.map(({ status }) => status), [409, 409, 409])
  assert.equal((await ani.get('/credits')).body.used, 0)
  assert.deepEqual(await statuses(ani), { [running]: 'cancelled', [queued]: 'cancelled' })
  // Pekerja yang macet benar-benar berhenti, jadi kiriman berikutnya mendapat giliran.
  assert.equal((await ani.finish()).status, 'done')
  assert.deepEqual(mismatched(app.db), [])
})

test('pekerja yang gagal tidak merusak antrean, dan rinciannya tidak bocor', async (t) => {
  const app = await start(t, { workers: 1, workerMemory: 32 })
  const log = t.mock.method(console, 'error', () => {})
  const ani = await app.signIn('ani')
  const expected = { rusak: /Pembuatnya gagal/, pergi: /berhenti sebelum selesai/, kebesaran: /terlalu besar/, boros: /batas memori/ }
  for (const [text, message] of Object.entries(expected)) {
    const work = await ani.finish({ text })
    assert.equal(work.status, 'failed', text)
    assert.match(work.error!, message)
    assert.equal((await ani.get(`/works/${work.id}/file`)).status, 404)
  }
  assert.equal(log.mock.callCount(), 1)
  assert.equal((await ani.finish()).status, 'done')
  assert.deepEqual((await ani.get('/credits')).body, { daily: 40, used: 1 })
  assert.deepEqual(mismatched(app.db), [])
  assert.deepEqual((await ani.remove('/queue/history')).body, { removed: 4 })
  assert.equal((await ani.get('/queue')).body.length, 1)
})

test('karya yang melewati batas waktu dihentikan', async (t) => {
  const app = await start(t, { timeLimitSeconds: 0.3 })
  const ani = await app.signIn('ani')
  const work = await ani.finish({ text: 'macet' })
  assert.deepEqual([work.status, work.error], ['failed', 'Melewati batas 0.3 detik.'])
  assert.equal((await ani.get('/credits')).body.used, 0)
})

test('jumlah kiriman, jumlah karya, dan ruang simpan dibatasi', async (t) => {
  const app = await start(t, { workers: 1, storage: 1 })
  const budi = await app.signIn('budi')
  await budi.finish()
  app.db.run('UPDATE works SET bytes = ? WHERE user_id = ?', 2 * 1024 * 1024, budi.user.id)
  const full = await budi.make()
  assert.equal(full.status, 409)
  assert.match(JSON.stringify(full.body), /penuh/)

  const ani = await app.signIn('ani')
  const { id } = await ani.finish()
  for (let i = 0; i < MAX_PENDING - 1; i++) assert.equal((await ani.make({ text: 'menunggu' })).status, 201)
  // Dua variasi tidak muat, jadi tidak satu pun diterima.
  assert.equal((await ani.post(`/works/${id}/variations`, { count: 2 })).status, 429)
  assert.equal((await ani.make()).status, 201)
  assert.equal((await ani.make()).status, 429)
})

function databaseFile(t: TestContext): string {
  const folder = mkdtempSync(join(tmpdir(), 'acstudio-uji-'))
  t.after(() => rmSync(folder, { recursive: true }))
  return join(folder, 'uji.db')
}

test('karya yang terputus kembali ke antrean saat aplikasi dinyalakan lagi', async (t) => {
  const databasePath = databaseFile(t)
  const before = await start(t, { databasePath, workers: 1 })
  const ani = await before.signIn('ani')
  const running = (await ani.make({ text: 'macet', style: 'geometry' })).body.id
  const queued = (await ani.make({ text: 'macet', style: 'geometry' })).body.id
  // Berkasnya disalin selagi berjalan, sama seperti keadaan bila listrik padam.
  const crashed = `${databasePath}.mati`
  before.db.run('VACUUM INTO ?', crashed)
  assert.equal(openDatabase(crashed).get<{ status: string }>('SELECT status FROM works WHERE id = ?', running)!.status, 'running')

  const after = await start(t, { databasePath: crashed }, null)
  const again = new Client(after.port)
  again.cookie = ani.cookie
  assert.deepEqual([(await again.settled(running)).status, (await again.settled(queued)).status], ['done', 'done'])
  assert.equal(creditsOf(after.db, ani.user.id).used, 2)
  assert.deepEqual(mismatched(after.db), [])
})

test('berhenti dengan tertib mengembalikan pekerjaan ke antrean tanpa menghitungnya sebagai percobaan', async (t) => {
  const databasePath = databaseFile(t)
  const app = await start(t, { databasePath })
  const ani = await app.signIn('ani')
  const { id } = (await ani.make({ text: 'macet' })).body
  app.queue.close()
  assert.deepEqual({ ...app.db.get<object>('SELECT status, attempts FROM works WHERE id = ?', id) }, { status: 'queued', attempts: 0 })
})

test('karya yang tiga kali membuat aplikasi mati tidak dicoba lagi', async (t) => {
  const databasePath = databaseFile(t)
  const db = openDatabase(databasePath)
  const app = await start(t, { databasePath })
  const ani = await app.signIn('ani')
  const { id } = (await ani.make({ text: 'macet' })).body
  app.queue.close()
  db.run("UPDATE works SET status = 'running', attempts = 3 WHERE id = ?", id)
  db.close()
  const after = await start(t, { databasePath }, FAKE_WORKER)
  const again = new Client(after.port)
  again.cookie = ani.cookie
  const { body } = await again.get<Work>(`/works/${id}`)
  assert.deepEqual([body.status, body.error], ['failed', 'Terputus 3 kali saat dikerjakan.'])
  assert.equal(creditsOf(after.db, ani.user.id).used, 0)
})

test('kabar antrean hanya untuk pemiliknya, dan berhenti saat sesinya diakhiri', async (t) => {
  const app = await start(t)
  const [ani, budi] = [await app.signIn('ani'), await app.signIn('budi')]
  const { id } = (await ani.make({ text: 'menunggu' })).body
  await budi.make({ text: 'menunggu' })
  const seen: QueueEvent[] = []
  const reading = (async () => { for await (const event of ani.follow()) seen.push(event) })()
  await until(async () => seen.length > 2)
  await ani.post('/auth/logout')
  await reading
  assert.ok(seen.every((event) => event.type === 'work' && event.work.id === id))
})

test('jumlah sambungan kabar per orang dibatasi, dan yang ditutup dilepas', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  await ani.make({ text: 'menunggu' })
  const leave = new AbortController()
  const open = Array.from({ length: 6 }, () => ani.follow(leave.signal))
  await Promise.all(open.map((events) => events.next()))
  await assert.rejects(ani.follow().next(), /429/)
  leave.abort()
  await until(async () => ani.follow().next().then(() => true, () => false))
})

test('menonaktifkan akun menghentikan pekerjaannya', async (t) => {
  const app = await start(t, { workers: 1 })
  const [admin, ani] = [await app.signIn('kepala', 'admin'), await app.signIn('ani')]
  for (let i = 0; i < 2; i++) await ani.make({ text: 'macet' })
  await admin.put(`/manage/users/${ani.user.id}`, { role: 'user', active: false })
  const rows = app.db.all<{ status: string }>('SELECT status FROM works')
  assert.deepEqual(rows.map(({ status }) => status), ['cancelled', 'cancelled'])
  assert.equal((await admin.finish()).status, 'done')
})

test('menghapus akun saat karyanya dikerjakan', async (t) => {
  const app = await start(t, { workers: 1 })
  const [admin, ani] = [await app.signIn('kepala', 'admin'), await app.signIn('ani')]
  await ani.make({ text: 'macet' })
  assert.equal((await ani.post('/auth/remove', { password: 'kata-sandi-uji' })).status, 200)
  assert.equal((await admin.finish()).status, 'done')
  assert.equal(app.db.get<{ total: number }>('SELECT count(*) AS total FROM ledger')!.total, 1)
})
