/** Buku besar kredit. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { LedgerEntry, StudioReport } from '../../shared/api.ts'
import type { Recipe } from '../../shared/recipe.ts'
import { creditsOf, dayOf, giveBack, mismatched, spend } from '../src/credits/ledger.ts'
import { insertWork } from '../src/works/works.ts'
import { start } from './help.ts'

const RECIPE: Recipe = { kind: 'image', style: 'flow', text: '', seed: 1, ratio: '1:1', size: 'small', detail: 5, seconds: 0 }

test('kiriman yang datang bersamaan tidak bisa memakai kredit yang sama', async (t) => {
  const app = await start(t)
  const [admin, ani] = [await app.signIn('kepala', 'admin'), await app.signIn('ani')]
  await admin.put(`/manage/credits/${ani.user.id}`, { daily: 5 })
  // Masing-masing dua kredit, jadi hanya dua yang muat.
  const answers = await Promise.all(Array.from({ length: 6 }, () => ani.make({ size: 'medium' })))
  assert.deepEqual(answers.map(({ status }) => status).toSorted(), [201, 201, 409, 409, 409, 409])
  assert.deepEqual((await ani.get('/credits')).body, { daily: 5, used: 4 })
  // Yang ditolak tidak meninggalkan jejak apa pun.
  assert.equal((await ani.get('/queue')).body.length, 2)
  assert.equal((await ani.get('/credits/ledger')).body.length, 2)
  assert.deepEqual(mismatched(app.db), [])
})

test('beberapa variasi dibayar sekaligus atau tidak sama sekali', async (t) => {
  const app = await start(t)
  const [admin, ani] = [await app.signIn('kepala', 'admin'), await app.signIn('ani')]
  const { id } = await ani.finish({ size: 'medium' })
  await admin.put(`/manage/credits/${ani.user.id}`, { daily: 7 })
  assert.equal((await ani.post(`/works/${id}/variations`, { count: 3 })).status, 409)
  assert.equal((await ani.get('/credits')).body.used, 2)
  assert.equal((await ani.post(`/works/${id}/variations`, { count: 2 })).status, 201)
  assert.equal((await ani.get('/credits')).body.used, 6)
})

test('setiap kredit keluar dan kembali punya barisnya', async (t) => {
  const app = await start(t, { workers: 1 })
  const ani = await app.signIn('ani')
  const kept = await ani.finish({ kind: 'audio', style: 'chords', seconds: 25 })
  const undone = (await ani.make({ kind: 'animation', style: 'flow', seconds: 3, text: 'macet' })).body
  await ani.post(`/works/${undone.id}/cancel`)
  const { body: rows } = await ani.get<LedgerEntry[]>('/credits/ledger')
  assert.deepEqual(rows.map(({ work_id, amount, label }) => [work_id, amount, label]), [
    [undone.id, 3, 'Animasi Aliran · dibatalkan'],
    [undone.id, -3, 'Animasi Aliran'],
    [kept.id, -3, 'Audio Akor'],
  ])
  // Menghapus karyanya tidak mengembalikan kredit, dan barisnya tetap ada.
  await ani.remove(`/works/${kept.id}`)
  assert.equal((await ani.get('/credits')).body.used, 3)
  assert.equal((await ani.get('/credits/ledger')).body.length, 3)
})

test('kredit kembali ke hari pemakaiannya, dan jatah baru datang saat hari berganti', async (t) => {
  const app = await start(t)
  const { user } = await app.signIn('ani')
  const yesterday = Date.now() - 86_400_000
  const id = app.db.transaction(() => insertWork(app.db, user.id, RECIPE, { at: yesterday }))
  assert.equal(creditsOf(app.db, user.id, yesterday).used, 1)
  assert.equal(creditsOf(app.db, user.id).used, 0)
  giveBack(app.db, id, 'gagal')
  assert.equal(creditsOf(app.db, user.id, yesterday).used, 0)
  assert.equal(creditsOf(app.db, user.id).used, 0)
  assert.equal(dayOf(Date.UTC(2026, 4, 1, 15, 59)), '2026-05-01')
  assert.equal(dayOf(Date.UTC(2026, 4, 1, 16, 0)), '2026-05-02')
})

test('buku besar tidak bisa diubah, dihapus, atau dicatat dua kali', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { id } = await ani.finish()
  assert.throws(() => app.db.run('UPDATE ledger SET amount = -9'), /tidak boleh diubah/)
  assert.throws(() => app.db.run('DELETE FROM ledger'), /tidak boleh dihapus/)
  assert.throws(() => spend(app.db, ani.user.id, id, 1, 'ulang'), /UNIQUE/)
  giveBack(app.db, id, 'uji')
  assert.throws(() => giveBack(app.db, id, 'uji lagi'), /UNIQUE/)
  // Karyanya jadi, tetapi kreditnya kembali: pencocokan harus menemukannya.
  assert.deepEqual(mismatched(app.db), [id])
  const admin = await app.signIn('kepala', 'admin')
  const { body } = await admin.get<StudioReport>('/manage/report')
  assert.deepEqual([body.works, body.ledger_rows, body.mismatched], [1, 2, [id]])
})

test('admin mengatur jatah bawaan dan jatah khusus', async (t) => {
  const app = await start(t)
  const [admin, ani] = [await app.signIn('kepala', 'admin'), await app.signIn('ani')]
  assert.equal((await admin.put('/manage/credits', { daily: 3 })).status, 204)
  assert.equal((await ani.get('/credits')).body.daily, 3)
  await admin.put(`/manage/credits/${ani.user.id}`, { daily: 0 })
  assert.equal((await ani.make()).status, 409)
  const { body } = await admin.get('/manage/credits')
  assert.deepEqual(body.users.map(({ username, daily, custom }: any) => [username, daily, custom]), [['ani', 0, true], ['kepala', 3, false]])
  await admin.put(`/manage/credits/${ani.user.id}`, { daily: null })
  assert.equal((await ani.get('/credits')).body.daily, 3)
  assert.equal((await admin.put('/manage/credits/999', { daily: 1 })).status, 404)
  assert.equal((await admin.put('/manage/credits', { daily: -1 })).status, 422)
})

test('unduhan CSV hanya memuat milik sendiri', async (t) => {
  const app = await start(t)
  const [ani, budi] = [await app.signIn('ani'), await app.signIn('budi')]
  const mine = await ani.finish({ style: 'geometry' })
  await budi.finish({ style: 'flow' })
  const response = await fetch(`http://127.0.0.1:${app.port}/api/credits/csv`, { headers: { Cookie: ani.cookie } })
  assert.equal(response.headers.get('content-disposition'), 'attachment; filename="buku-besar.csv"')
  const lines = (await response.text()).trim().split('\r\n')
  assert.equal(lines.length, 2)
  assert.match(lines[1]!, new RegExp(`,${mine.id},-1,Gambar Geometri$`))
})
