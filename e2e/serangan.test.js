/** Percobaan serangan sederhana terhadap container yang sedang berjalan. Semuanya harus ditolak. */
import assert from 'node:assert/strict'
import { request } from 'node:http'
import { before, test } from 'node:test'
import { ADDRESS, ADMIN, ADMIN_PASSWORD, PASSWORD } from './bantu.ts'

const { port } = new URL(ADDRESS)
const KARYA = { kind: 'image', style: 'geometry', size: 'small', seed: 1 }
const HEADERS = { 'X-Requested-With': 'acstudio', 'Content-Type': 'application/json' }

/** Permintaan mentah, karena `fetch` merapikan alamat dan menolak header Host palsu. */
function send(options, body = '') {
  return new Promise((resolve, reject) => {
    const headers = { 'Content-Length': Buffer.byteLength(body), ...options.headers }
    const outgoing = request({ host: '127.0.0.1', port, ...options, headers }, (incoming) => {
      let text = ''
      incoming.setEncoding('utf8').on('data', (chunk) => (text += chunk))
      incoming.on('end', () => resolve({
        status: incoming.statusCode, body: text, cookie: incoming.headers['set-cookie']?.[0]?.split(';')[0] ?? '',
      }))
    })
    outgoing.on('error', reject)
    outgoing.end(body)
  })
}

const post = (path, body, cookie = '', headers = HEADERS) =>
  send({ method: 'POST', path, headers: { ...headers, Cookie: cookie } }, JSON.stringify(body))

let victim = ''
let attacker = ''
let admin = ''
before(async () => {
  const account = (username) => post('/api/auth/register', { username, name: 'Pengguna Uji', password: PASSWORD })
  victim = (await account('uji-korban')).cookie
  attacker = (await account('uji-penyerang')).cookie
  admin = (await post('/api/auth/login', { username: ADMIN, password: ADMIN_PASSWORD })).cookie
  assert.ok(victim && attacker && admin)
})

test('keluar dari folder tampilan', async () => {
  for (const path of ['/../../data/acstudio.db', '/..%2f..%2fdata%2facstudio.db', '/%2e%2e/server/src/main.ts', '/assets/../../package.json', '//data/acstudio.db', '/server/src/main.ts']) {
    const answer = await send({ path })
    assert.ok([400, 404].includes(answer.status), `${path}: ${answer.status}`)
    assert.doesNotMatch(answer.body, /SQLite|import/)
  }
})

test('host palsu', async () => {
  assert.equal((await send({ path: '/api/health', headers: { Host: 'jahat.example' } })).status, 400)
})

test('permintaan dari situs lain, tanpa header wajib', async () => {
  const answer = await post('/api/works', KARYA, victim, { 'Content-Type': 'text/plain', Origin: 'https://jahat.example' })
  assert.equal(answer.status, 403)
  assert.equal((await send({ path: '/api/queue', headers: { Cookie: victim } })).body, '[]')
})

test('isi terlalu besar', async () => {
  // Diulang, karena sambungan yang diputus terlalu cepat hanya kadang-kadang menghilangkan jawabannya.
  for (let i = 0; i < 20; i++) {
    assert.equal((await post('/api/works', { ...KARYA, text: 'x'.repeat(3_000_000) }, attacker)).status, 413)
  }
})

test('karya orang lain, dan tautan yang ditebak', async () => {
  const { id } = JSON.parse((await post('/api/works', { ...KARYA, text: 'kenari rahasia' }, victim)).body)
  const attempts = [
    ['GET', `/api/works/${id}`], ['GET', `/api/works/${id}/file`], ['GET', `/api/works/${id}/thumb`], ['POST', `/api/works/${id}/share`],
    ['POST', `/api/works/${id}/cancel`], ['POST', `/api/works/${id}/variations`, { count: 4 }], ['DELETE', `/api/works/${id}`],
    ['PUT', `/api/works/${id}`, { title: 'x', starred: true, project_id: null }],
  ]
  for (const [method, path, body] of attempts) {
    const answer = await send({ method, path, headers: { ...HEADERS, Cookie: attacker } }, method === 'GET' ? '' : JSON.stringify(body ?? {}))
    assert.equal(answer.status, 404, `${method} ${path}`)
    assert.doesNotMatch(answer.body, /kenari/)
    assert.equal((await send({ path: `/api/works/${id}/file` })).status, 401)
  }
  assert.equal((await send({ path: `/api/works/${id}`, headers: { Cookie: victim } })).status, 200)
  assert.equal((await send({ path: `/api/shared?token=${'A'.repeat(43)}` })).status, 404)
  assert.equal((await send({ path: `/api/shared/file?token=../../data/acstudio.db` })).status, 422)
})

test('jalur admin dan mengangkat diri menjadi admin', async () => {
  for (const path of ['/api/manage/users', '/api/manage/audit', '/api/manage/credits', '/api/manage/report']) {
    assert.equal((await send({ path, headers: { Cookie: attacker } })).status, 403, path)
    assert.equal((await send({ path })).status, 401, path)
    assert.equal((await send({ path, headers: { Cookie: admin } })).status, 200, path)
  }
  assert.equal((await post('/api/auth/register', { username: 'uji-naik', name: 'X', password: PASSWORD, role: 'admin' })).status, 422)
  const raise = await send({ method: 'PUT', path: '/api/manage/users/1', headers: { ...HEADERS, Cookie: attacker } }, '{"role":"admin","active":true}')
  assert.equal(raise.status, 403)
})

test('resep yang tidak wajar tidak sampai ke pembuatnya', async () => {
  const aneh = [
    { width: 100_000 }, { size: 'raksasa' }, { detail: 1e9 }, { detail: '5; rm -rf' }, { kind: 'animation', seconds: 600 }, { style: '../../cli' },
    { style: '__proto__' }, { seed: 'NaN' }, { credits: -100 },
  ]
  for (const ubah of aneh) assert.equal((await post('/api/works', { ...KARYA, ...ubah }, attacker)).status, 422, JSON.stringify(ubah))
  const search = await send({ path: `/api/works?text=${encodeURIComponent("' OR 1=1; DROP TABLE users; --")}`, headers: { Cookie: attacker } })
  assert.deepEqual([search.status, JSON.parse(search.body).works], [200, []])
})

test('membanjiri antrean dan memakai kredit bersamaan', async () => {
  const besar = { ...KARYA, kind: 'animation', style: 'flow', size: 'large', seconds: 4 }
  const answers = await Promise.all(Array.from({ length: 12 }, () => post('/api/works', besar, attacker)))
  // Jatah 40 kredit hanya cukup untuk dua karya seharga 16.
  assert.deepEqual(answers.map(({ status }) => status).filter((status) => status === 201).length, 2)
  for (const { status, body } of answers) if (status === 201) await post(`/api/works/${JSON.parse(body).id}/cancel`, {}, attacker)
  const murah = await Promise.all(Array.from({ length: 12 }, () => post('/api/works', { ...KARYA, size: 'large' }, attacker)))
  assert.equal(murah.filter(({ status }) => status === 201).length, 8)
  assert.equal(murah.filter(({ status }) => status === 429).length, 4)
  assert.equal((await send({ path: '/api/health' })).status, 200)
})

test('menebak kata sandi', async () => {
  const guesses = await Promise.all(Array.from({ length: 12 }, (_, i) => post('/api/auth/login', { username: 'uji-korban', password: `tebakan-${i}` })))
  assert.equal(guesses.filter(({ status }) => status === 401).length, 5)
  assert.equal(guesses.filter(({ status }) => status === 429).length, 7)
})
