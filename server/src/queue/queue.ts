/** Antrean karya: menerima kiriman, menjalankan pekerja, dan mengabarkan kemajuannya. */
import { Worker } from 'node:worker_threads'
import type { QueueEvent, Work } from '../../../shared/api.ts'
import type { Recipe } from '../../../shared/recipe.ts'
import type { Database } from '../base/database.ts'
import { HttpError } from '../base/reply.ts'
import { giveBack } from '../credits/ledger.ts'
import type { Settings } from '../settings.ts'
import { ACTIVE, findWork, insertWork, storeProduct, type Origin } from '../works/works.ts'
import type { WorkerMessage } from './worker.ts'

export const MAX_PENDING = 8
export const MAX_WORKS = 500
export const MAX_FILE = 12 * 1024 * 1024
/** Karya yang tiga kali terputus kemungkinan besar penyebabnya, jadi tidak dicoba lagi. */
const MAX_ATTEMPTS = 3
const MAX_WATCHERS = 6
const PING_EVERY = 20_000

interface Job {
  userId: number
  worker: Worker
  timer: NodeJS.Timeout
  progress: number
}

interface Watcher {
  userId: number
  /** Nomor karya yang berubah sejak terakhir dikirim. Peramban yang lambat hanya mendapat keadaan terbaru. */
  changed: Set<number>
  wake: () => void
}

type Limits = Pick<Settings, 'workers' | 'timeLimitSeconds' | 'workerMemory' | 'storage'>

export class Queue {
  readonly #db: Database
  readonly #limits: Limits
  readonly #script: URL
  readonly #jobs = new Map<number, Job>()
  readonly #watchers = new Set<Watcher>()
  #closed = false

  constructor(db: Database, limits: Limits, script = new URL('./worker.ts', import.meta.url)) {
    this.#db = db
    this.#limits = limits
    this.#script = script
  }

  /** Kembalikan karya yang terputus saat aplikasi mati ke antrean, lalu mulai bekerja. */
  resume(): void {
    const stuck = this.#db.all<{ id: number }>("SELECT id FROM works WHERE status = 'running' AND attempts >= ?", MAX_ATTEMPTS)
    for (const { id } of stuck) this.#finish(id, 'failed', `Terputus ${MAX_ATTEMPTS} kali saat dikerjakan.`)
    this.#db.run("UPDATE works SET status = 'queued' WHERE status = 'running'")
    this.#fill()
  }

  /** Semua resep diterima atau semuanya ditolak. */
  submit(userId: number, recipes: Recipe[], origin: Origin = {}): Work[] {
    const ids = this.#db.transaction(() => {
      const { pending, works, bytes } = this.#db.get<{ pending: number; works: number; bytes: number }>(
        `SELECT count(*) FILTER (WHERE status IN ${ACTIVE}) AS pending, count(*) AS works, coalesce(sum(bytes), 0) AS bytes
         FROM works WHERE user_id = ?`, userId,
      )!
      if (pending + recipes.length > MAX_PENDING) throw new HttpError(429, `Paling banyak ${MAX_PENDING} karya di antrean. Tunggu sampai ada yang selesai.`)
      if (works + recipes.length > MAX_WORKS) throw new HttpError(409, `Paling banyak ${MAX_WORKS} karya. Hapus beberapa dulu.`)
      if (bytes >= this.#limits.storage * 1024 * 1024) throw new HttpError(409, 'Ruang simpan Anda penuh. Hapus beberapa karya dulu.')
      return recipes.map((recipe) => insertWork(this.#db, userId, recipe, origin))
    })
    this.#fill()
    return ids.map((id) => this.find(userId, id))
  }

  /** Karya beserta kemajuannya yang hanya ada di memori. */
  find(userId: number, id: number): Work {
    return this.withProgress(findWork(this.#db, userId, id))
  }

  withProgress = (work: Work): Work => ({ ...work, progress: this.#jobs.get(work.id)?.progress ?? work.progress })

  /** Hasilnya false bila karyanya sudah selesai lebih dulu. */
  cancel(userId: number, id: number): boolean {
    const { status } = findWork(this.#db, userId, id)
    if (status !== 'queued' && status !== 'running') return false
    this.#stop(id)
    this.#finish(id, 'cancelled')
    this.#fill()
    return true
  }

  /** Dipanggil saat akun dinonaktifkan atau dihapus. */
  dropUser(userId: number): void {
    for (const [id, job] of this.#jobs) if (job.userId === userId) this.#stop(id)
    for (const { id } of this.#db.all<{ id: number }>(`SELECT id FROM works WHERE user_id = ? AND status IN ${ACTIVE}`, userId)) {
      this.#finish(id, 'cancelled')
    }
    this.#fill()
  }

  close(): void {
    this.#closed = true
    for (const id of [...this.#jobs.keys()]) {
      this.#stop(id)
      // Berhenti dengan tertib bukan kesalahan karyanya, jadi percobaannya tidak dihitung.
      this.#db.run("UPDATE works SET status = 'queued', attempts = attempts - 1 WHERE id = ?", id)
    }
    for (const watcher of this.#watchers) watcher.wake()
  }

  #fill(): void {
    while (!this.#closed && this.#jobs.size < this.#limits.workers) {
      // Yang pekerjaannya sedang paling sedikit berjalan didahulukan, supaya satu orang tidak menguasai antrean.
      const next = this.#db.get<Recipe & { id: number; user_id: number }>(
        `SELECT w.id, w.user_id, w.kind, w.style, w.text, w.seed, w.ratio, w.size, w.detail, w.seconds FROM works w WHERE w.status = 'queued'
         ORDER BY (SELECT count(*) FROM works r WHERE r.status = 'running' AND r.user_id = w.user_id), w.id LIMIT 1`,
      )
      if (!next) return
      const { id, user_id: userId, ...recipe } = next
      this.#db.run("UPDATE works SET status = 'running', attempts = attempts + 1 WHERE id = ?", id)
      this.#run(id, userId, recipe)
      this.#tell(userId, id)
    }
  }

  #run(id: number, userId: number, recipe: Recipe): void {
    const worker = new Worker(this.#script, {
      workerData: recipe,
      // Pekerja tidak butuh pengaturan server, jadi tidak diberi.
      env: {},
      resourceLimits: { maxOldGenerationSizeMb: this.#limits.workerMemory, maxYoungGenerationSizeMb: 32 },
    })
    const fail = (reason: string) => {
      if (this.#jobs.get(id)?.worker !== worker) return
      this.#stop(id)
      this.#finish(id, 'failed', reason)
      this.#fill()
    }
    const timer = setTimeout(() => fail(`Melewati batas ${this.#limits.timeLimitSeconds} detik.`), this.#limits.timeLimitSeconds * 1000)
    this.#jobs.set(id, { userId, worker, timer, progress: 0 })

    worker.on('message', (message: WorkerMessage) => {
      const job = this.#jobs.get(id)
      if (job?.worker !== worker) return
      if ('progress' in message) {
        job.progress = message.progress
        this.#tell(userId, id)
        return
      }
      const { product } = message
      if (product.data.length > MAX_FILE) return fail('Hasilnya terlalu besar. Coba ukuran atau lama yang lebih kecil.')
      try {
        this.#db.transaction(() => storeProduct(this.#db, id, product))
      } catch (error) {
        // Misalnya diska penuh. Tanpa ini aplikasinya ikut berhenti.
        console.error(error)
        return fail('Hasilnya tidak bisa disimpan.')
      }
      this.#stop(id)
      this.#tell(userId, id)
      this.#fill()
    })
    worker.on('error', (error: NodeJS.ErrnoException) => {
      const memory = error.code === 'ERR_WORKER_OUT_OF_MEMORY'
      if (!memory) console.error(error)
      fail(memory ? 'Melewati batas memori.' : 'Pembuatnya gagal. Kredit Anda sudah kembali.')
    })
    worker.on('exit', () => fail('Pembuatnya berhenti sebelum selesai.'))
  }

  #stop(id: number): void {
    const job = this.#jobs.get(id)
    if (!job) return
    this.#jobs.delete(id)
    clearTimeout(job.timer)
    void job.worker.terminate()
  }

  #finish(id: number, status: 'failed' | 'cancelled', error: string | null = null): void {
    const row = this.#db.get<{ user_id: number }>('SELECT user_id FROM works WHERE id = ?', id)
    if (!row) return
    this.#db.transaction(() => {
      this.#db.run('UPDATE works SET status = ?, error = ?, finished_at = ? WHERE id = ?', status, error, Date.now(), id)
      giveBack(this.#db, id, status === 'failed' ? 'gagal' : 'dibatalkan')
    })
    this.#tell(row.user_id, id)
  }

  #tell(userId: number, id: number): void {
    for (const watcher of this.#watchers) {
      if (watcher.userId !== userId) continue
      watcher.changed.add(id)
      watcher.wake()
    }
  }

  #idle(userId: number): boolean {
    return !this.#db.get(`SELECT 1 FROM works WHERE user_id = ? AND status IN ${ACTIVE}`, userId)
  }

  /**
   * Kabar kemajuan untuk satu orang. Berakhir sendiri saat antreannya kosong, supaya tidak ada sambungan yang
   * menganggur. `allowed` diperiksa tiap kali bangun, jadi sesi yang sudah diakhiri tidak menerima kabar lagi.
   */
  watch(userId: number, allowed: () => boolean, signal: AbortSignal): AsyncGenerator<QueueEvent> {
    if ([...this.#watchers].filter((watcher) => watcher.userId === userId).length >= MAX_WATCHERS) {
      throw new HttpError(429, 'Terlalu banyak jendela yang terbuka.')
    }
    return this.#follow(userId, allowed, signal)
  }

  async *#follow(userId: number, allowed: () => boolean, signal: AbortSignal): AsyncGenerator<QueueEvent> {
    let wake = () => {}
    const watcher: Watcher = { userId, changed: new Set(), wake: () => wake() }
    const stop = () => wake()
    this.#watchers.add(watcher)
    signal.addEventListener('abort', stop)
    try {
      for (const { id } of this.#db.all<{ id: number }>(`SELECT id FROM works WHERE user_id = ? AND status IN ${ACTIVE}`, userId)) {
        watcher.changed.add(id)
      }
      while (!signal.aborted && !this.#closed && allowed()) {
        const changed = [...watcher.changed]
        watcher.changed.clear()
        for (const id of changed) {
          const work = this.#tryFind(userId, id)
          if (work) yield { type: 'work', work }
        }
        if (watcher.changed.size) continue
        if (this.#idle(userId)) {
          yield { type: 'end' }
          return
        }
        const quiet = await new Promise<boolean>((resolve) => {
          const timer = setTimeout(() => resolve(true), PING_EVERY)
          wake = () => {
            clearTimeout(timer)
            resolve(false)
          }
        })
        if (quiet) yield { type: 'ping' }
      }
    } finally {
      this.#watchers.delete(watcher)
      signal.removeEventListener('abort', stop)
    }
  }

  /** Karyanya bisa saja sudah dihapus sebelum kabarnya sempat dikirim. */
  #tryFind(userId: number, id: number): Work | null {
    return this.#db.get('SELECT 1 FROM works WHERE id = ? AND user_id = ?', id, userId) ? this.find(userId, id) : null
  }
}
