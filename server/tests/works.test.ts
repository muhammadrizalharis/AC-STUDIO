/** Galeri, proyek, variasi, dan tautan bagikan. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Project, Share, SharedWork, Work, WorkPage } from '../../shared/api.ts'
import { send, start, type TestApp } from './help.ts'

const raw = (app: TestApp, path: string, cookie = '', headers = {}) => send(app.port, { path: `/api${path}`, headers: { Cookie: cookie, ...headers } })

test('resep diperiksa dan dilengkapi', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { body } = await ani.post<Work>('/works', { kind: 'audio', style: 'melody', ratio: '16:9', size: 'large' })
  assert.deepEqual([body.ratio, body.size, body.seconds, body.detail, body.text, body.credits], ['1:1', 'small', 15, 5, '', 2])
  assert.ok(body.seed >= 0 && body.seed <= 999_999_999)
  const wrong = [
    { style: 'melody' }, { kind: 'audio' }, { kind: 'video' }, { style: 'constructor' }, { detail: 11 }, { detail: 0 }, { seed: -1 },
    { seed: 1e10 }, { seed: 1.5 }, { text: 'x'.repeat(201) }, { text: 5 }, { size: 'raksasa' }, { ratio: '100:1' }, { width: 99_999 },
    { kind: 'animation', seconds: 5 }, { kind: 'animation', seconds: 0 }, { kind: 'audio', style: 'chords', seconds: 31 }, { title: 'x' },
  ]
  for (const change of wrong) {
    const answer = await ani.make(change as never)
    assert.equal(answer.status, 422, JSON.stringify(change))
  }
  assert.equal((await ani.get('/queue')).body.length, 1)
})

test('mencari, menandai, dan mengelompokkan karya', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { body: project } = await ani.post<Project>('/projects', { name: 'Sampul' })
  const sea = await ani.finish({ text: 'laut 100% biru', project_id: project.id })
  const forest = await ani.finish({ text: 'hutan_lebat', style: 'flow' })
  const song = await ani.finish({ kind: 'audio', style: 'rhythm' })
  const find = async (query: string) => (await ani.get<WorkPage>(`/works?${encodeURI(query)}`)).body.works.map(({ id }) => id)

  assert.deepEqual(await find(''), [song.id, forest.id, sea.id])
  assert.deepEqual(await find('text=LAUT'), [sea.id])
  assert.deepEqual(await find('text=irama'), [song.id])
  assert.deepEqual(await find('text=100%'), [sea.id])
  assert.deepEqual(await find('text=_'), [forest.id])
  assert.deepEqual(await find("text=' OR 1=1 --"), [])
  assert.deepEqual(await find('kind=audio'), [song.id])
  assert.deepEqual(await find(`project=${project.id}`), [sea.id])

  const changed = await ani.put<Work>(`/works/${forest.id}`, { title: 'Rimba', starred: true, project_id: project.id })
  assert.deepEqual([changed.body.title, changed.body.starred, changed.body.project_id], ['Rimba', true, project.id])
  assert.deepEqual(await find('starred=true'), [forest.id])
  assert.deepEqual((await ani.get('/projects')).body, [{ id: project.id, name: 'Sampul', works: 2 }])

  assert.equal((await ani.put(`/projects/${project.id}`, { name: 'Sampul baru' })).status, 204)
  assert.equal((await ani.remove(`/projects/${project.id}`)).status, 204)
  assert.equal((await ani.get<Work>(`/works/${forest.id}`)).body.project_id, null)
  assert.equal((await ani.remove(`/works/${sea.id}`)).status, 204)
  assert.equal((await ani.get(`/works/${sea.id}`)).status, 404)
  assert.equal(app.db.get('SELECT 1 FROM files WHERE work_id = ?', sea.id), undefined)
})

test('galeri dibagi per halaman', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  for (let i = 0; i < 26; i++) await ani.finish()
  const { body: first } = await ani.get<WorkPage>('/works')
  assert.deepEqual([first.works.length, first.more], [24, true])
  const { body: second } = await ani.get<WorkPage>(`/works?before=${first.works.at(-1)!.id}`)
  assert.deepEqual([second.works.length, second.more], [2, false])
})

test('nama proyek tidak boleh kembar, dan jumlahnya dibatasi', async (t) => {
  const app = await start(t)
  const [ani, budi] = [await app.signIn('ani'), await app.signIn('budi')]
  const { body: first } = await ani.post<Project>('/projects', { name: 'Satu' })
  assert.equal((await ani.post('/projects', { name: 'Satu' })).status, 409)
  assert.equal((await budi.post('/projects', { name: 'Satu' })).status, 201)
  const { body: second } = await ani.post<Project>('/projects', { name: 'Dua' })
  assert.equal((await ani.put(`/projects/${second.id}`, { name: 'Satu' })).status, 409)
  assert.equal((await ani.put(`/projects/${first.id}`, { name: 'Satu' })).status, 204)
  for (let i = 2; i < 50; i++) await ani.post('/projects', { name: `Proyek ${i}` })
  assert.equal((await ani.post('/projects', { name: 'Kelebihan' })).status, 409)
})

test('variasi memakai resep yang sama dengan benih baru', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { body: project } = await ani.post<Project>('/projects', { name: 'Sampul' })
  const old = await ani.finish({ text: 'senja', style: 'flow', detail: 8, project_id: project.id })
  const { status, body } = await ani.post<Work[]>(`/works/${old.id}/variations`, { count: 3 })
  assert.equal(status, 201)
  const recipe = ({ kind, style, text, ratio, size, detail, seconds, project_id }: Work) => [kind, style, text, ratio, size, detail, seconds, project_id]
  for (const work of body) assert.deepEqual([...recipe(work), work.parent_id], [...recipe(old), old.id])
  assert.equal(new Set([old, ...body].map(({ seed }) => seed)).size, 4)
  assert.equal((await ani.post(`/works/${old.id}/variations`, { count: 5 })).status, 422)
})

test('karya, berkas, dan proyek orang lain dijawab sama seperti yang tidak ada', async (t) => {
  const app = await start(t)
  const [ani, budi] = [await app.signIn('ani'), await app.signIn('budi')]
  const { body: project } = await ani.post<Project>('/projects', { name: 'Rahasia' })
  const { id } = await ani.finish({ project_id: project.id })
  const mine = await budi.finish()
  const change = { title: 'Dicuri', starred: true, project_id: null }
  const attempts = (target: number): [string, string, unknown?][] => [
    ['GET', `/works/${target}`], ['GET', `/works/${target}/file`], ['GET', `/works/${target}/thumb`], ['PUT', `/works/${target}`, change],
    ['DELETE', `/works/${target}`], ['POST', `/works/${target}/cancel`], ['POST', `/works/${target}/variations`, { count: 1 }],
    ['POST', `/works/${target}/share`], ['DELETE', `/works/${target}/share`],
  ]
  for (const [i, [method, path, body]] of attempts(id).entries()) {
    const [taken, missing] = [await budi.call(method, path, body), await budi.call(method, attempts(9999)[i]![1], body)]
    assert.deepEqual([taken.status, taken.body], [404, missing.body], `${method} ${path}`)
  }
  assert.equal((await budi.put(`/projects/${project.id}`, { name: 'x' })).status, 404)
  assert.equal((await budi.remove(`/projects/${project.id}`)).status, 404)
  assert.equal((await budi.make({ project_id: project.id })).status, 404)
  assert.equal((await budi.put(`/works/${mine.id}`, { ...change, project_id: project.id })).status, 404)
  assert.equal((await budi.get<WorkPage>(`/works?project=${project.id}`)).body.works.length, 0)
  assert.equal((await ani.get<Work>(`/works/${id}`)).body.title, 'Kristal 1')
})

test('berkas disajikan dengan tipe dan nama yang dibuat server', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { id } = await ani.finish({ seed: 5 })
  await ani.put(`/works/${id}`, { title: '../../jahat".html', starred: false, project_id: null })
  const shown = await raw(app, `/works/${id}/file`, ani.cookie)
  assert.deepEqual([shown.status, shown.headers['content-type'], shown.headers['content-disposition'], shown.headers['cache-control']],
    [200, 'image/png', `inline; filename="acstudio-${id}.png"`, 'no-store'])
  assert.equal(shown.body.length, 1005)
  assert.equal((await raw(app, `/works/${id}/file?download=true`, ani.cookie)).headers['content-disposition'], `attachment; filename="acstudio-${id}.png"`)
  const part = await raw(app, `/works/${id}/file`, ani.cookie, { Range: 'bytes=10-19' })
  assert.deepEqual([part.status, part.headers['content-range'], part.body.length], [206, 'bytes 10-19/1005', 10])
  assert.equal((await raw(app, `/works/${id}/thumb`, ani.cookie)).body.length, 20)
})

test('tautan bagikan: hanya karyanya yang terlihat, dan bisa dicabut', async (t) => {
  const app = await start(t)
  const [admin, ani] = [await app.signIn('kepala', 'admin'), await app.signIn('ani')]
  const { body: project } = await ani.post<Project>('/projects', { name: 'Proyek rahasia' })
  const { id } = await ani.finish({ text: 'kalimat pribadi', project_id: project.id })
  const share = async () => (await ani.post<{ token: string }>(`/works/${id}/share`)).body.token
  const token = await share()
  assert.match(token, /^[\w-]{43}$/)
  // Yang disimpan hanya sidiknya.
  assert.ok(!JSON.stringify([app.db.all('SELECT * FROM shares'), app.db.all('SELECT * FROM audit')]).includes(token))
  assert.deepEqual((await ani.get<Share[]>('/shares')).body.map(({ work_id }) => work_id), [id])
  assert.equal((await ani.get<Work>(`/works/${id}`)).body.shared, true)

  const guest = app.guest()
  const { body: seen } = await guest.get<SharedWork>(`/shared?token=${token}`)
  assert.deepEqual(seen, { title: 'Kristal 1', kind: 'image', style: 'crystal', width: 30, height: 20, seconds: 0 })
  const file = await raw(app, `/shared/file?token=${token}`)
  assert.deepEqual([file.status, file.headers['content-type'], file.headers['content-disposition']], [200, 'image/png', 'inline; filename="karya.png"'])
  assert.equal((await raw(app, `/shared/thumb?token=${token}`)).status, 200)

  // Tautan baru menggantikan yang lama.
  const fresh = await share()
  assert.equal((await guest.get(`/shared?token=${token}`)).status, 404)
  assert.equal((await guest.get(`/shared?token=${fresh}`)).status, 200)

  // Akun yang dinonaktifkan tidak lagi membagikan apa pun.
  await admin.put(`/manage/users/${ani.user.id}`, { role: 'user', active: false })
  assert.equal((await raw(app, `/shared/file?token=${fresh}`)).status, 404)
  await admin.put(`/manage/users/${ani.user.id}`, { role: 'user', active: true })
  await ani.post('/auth/login', { username: 'ani', password: 'kata-sandi-uji' })
  assert.equal((await ani.remove(`/works/${id}/share`)).status, 204)
  for (const path of ['/shared', '/shared/file', '/shared/thumb']) assert.equal((await raw(app, `${path}?token=${fresh}`)).status, 404)
  assert.equal((await ani.get('/shares')).body.length, 0)
  for (const wrong of ['', '?token=', '?token=pendek', `?token=${'a'.repeat(44)}`, `?token=${"'".repeat(43)}`]) {
    assert.equal((await raw(app, `/shared${wrong}`)).status, 422, wrong)
  }
})

test('menghapus karya mematikan tautannya, dan yang belum jadi tidak bisa dibagikan', async (t) => {
  const app = await start(t)
  const ani = await app.signIn('ani')
  const { id } = await ani.finish()
  const { token } = (await ani.post<{ token: string }>(`/works/${id}/share`)).body
  await ani.remove(`/works/${id}`)
  assert.equal((await app.guest().get(`/shared?token=${token}`)).status, 404)
  const waiting = (await ani.make({ text: 'macet' })).body.id
  assert.equal((await ani.post(`/works/${waiting}/share`)).status, 409)
  // Menghapus yang masih berjalan membatalkannya lebih dulu.
  assert.equal((await ani.remove(`/works/${waiting}`)).status, 204)
  assert.equal((await ani.get('/credits')).body.used, 1)
})
