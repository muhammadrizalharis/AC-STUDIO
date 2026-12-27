/** Isi basis data dengan contoh: tiga orang karangan, proyek, dan karya yang sungguh dibuat oleh pembuatnya. */
import { randomBytes } from 'node:crypto'
import { SECONDS, stylesOf, type Kind, type Ratio, type Recipe, type Style } from '../../shared/recipe.ts'
import { openDatabase } from './app.ts'
import { createUser, findByUsername, updateUser } from './base/accounts.ts'
import { make } from './makers/make.ts'
import { loadSettings } from './settings.ts'
import { createProject } from './works/projects.ts'
import { insertWork, storeProduct, updateWork } from './works/works.ts'

const PEOPLE = [
  { username: 'dewi-demo', name: 'Dewi Anggraini', role: 'admin' },
  { username: 'galih-demo', name: 'Galih Prasetyo', role: 'user' },
  { username: 'sari-demo', name: 'Sari Maharani', role: 'user' },
] as const

const PROJECTS = ['Sampul majalah kampus', 'Latar panggung']

const PIECES: [style: Style, text: string, ratio: Ratio, kind?: Kind][] = [
  ['landscape', 'senja di pantai', '16:9'],
  ['flow', 'ombak laut malam', '3:2'],
  ['geometry', 'pagi yang riang', '1:1'],
  ['crystal', 'zamrud dan emas', '1:1'],
  ['chords', 'hujan yang sepi', '1:1'],
  ['landscape', 'gunung berkabut', '2:3'],
  ['flow', 'api', '1:1', 'animation'],
  ['geometry', 'neon kota', '3:2'],
  ['rhythm', 'pasar ramai', '1:1'],
  ['crystal', 'mimpi ungu', '2:3'],
  ['landscape', 'salju pagi', '3:2'],
  ['flow', 'hutan', '2:3'],
]

const HOUR = 3_600_000

const db = openDatabase(loadSettings().databasePath)
if (PEOPLE.some(({ username }) => findByUsername(db, username))) {
  console.error('Data contoh sudah ada.')
  process.exit(1)
}

function produce(recipe: Recipe) {
  const work = make(recipe)
  for (;;) {
    const step = work.next()
    if (step.done) return step.value
  }
}

console.log('Akun contoh. Kata sandinya hanya ditampilkan sekali:\n')
for (const [person, { username, name, role }] of PEOPLE.entries()) {
  const password = randomBytes(12).toString('base64url')
  const { id: userId } = await createUser(db, username, name, password)
  updateUser(db, userId, role, true)
  const projects = PROJECTS.map((title) => createProject(db, userId, title))
  const pieces = PIECES.slice(0, PIECES.length - person * 4)
  for (const [i, [style, text, ratio, given]] of pieces.entries()) {
    const kind = given ?? (stylesOf('audio').includes(style) ? 'audio' : 'image')
    const recipe: Recipe = {
      kind, style, text, seed: 1000 * (person + 1) + i, ratio, size: kind === 'image' ? 'medium' : 'small', detail: 4 + (i % 5), seconds: SECONDS[kind].usual,
    }
    const product = produce(recipe)
    const at = Date.now() - (pieces.length - i) * 7 * HOUR
    const project = projects[i % 3] ?? null
    // Satu transaksi, supaya aplikasi yang sedang berjalan tidak sempat mengambilnya dari antrean.
    db.transaction(() => {
      const id = insertWork(db, userId, recipe, { projectId: project, at })
      storeProduct(db, id, product, at + 4000)
      updateWork(db, id, text[0]!.toUpperCase() + text.slice(1), i % 4 === 0, project)
    })
  }
  console.log(username.padEnd(12), password)
}
db.close()
