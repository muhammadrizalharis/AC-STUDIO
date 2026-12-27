/** Karya di basis data. Setiap fungsi meminta pemiliknya, sehingga karya orang lain sama dengan tidak ada. */
import type { Work, WorkPage } from '../../../shared/api.ts'
import { KIND_NAMES, price, STYLE_NAMES, type Kind, type Recipe } from '../../../shared/recipe.ts'
import type { Database } from '../base/database.ts'
import { HttpError } from '../base/reply.ts'
import { spend } from '../credits/ledger.ts'
import type { Media, Product } from '../makers/make.ts'

type Row = Omit<Work, 'starred' | 'shared' | 'progress'> & { starred: number; shared: number }

const COLUMNS = `w.id, w.title, w.kind, w.style, w.text, w.seed, w.ratio, w.size, w.detail, w.seconds, w.status, w.error, w.credits,
  w.starred, w.project_id, w.parent_id, w.width, w.height, w.bytes, w.created_at, w.finished_at,
  EXISTS (SELECT 1 FROM shares s WHERE s.work_id = w.id) AS shared`

const toWork = (row: Row): Work => ({ ...row, starred: row.starred === 1, shared: row.shared === 1, progress: row.status === 'done' ? 1 : 0 })

export const ACTIVE = "('queued', 'running')"
const PAGE = 24

export function findWork(db: Database, userId: number, id: number): Work {
  const row = db.get<Row>(`SELECT ${COLUMNS} FROM works w WHERE w.id = ? AND w.user_id = ?`, id, userId)
  if (!row) throw new HttpError(404, 'Karya tidak ditemukan.')
  return toWork(row)
}

export interface Search {
  text?: string
  kind?: Kind
  project?: number
  starred?: boolean
  /** Hanya karya dengan nomor lebih kecil, untuk halaman berikutnya. */
  before?: number
}

export function searchWorks(db: Database, userId: number, { text = '', kind, project, starred, before }: Search): WorkPage {
  // Tanda % dan _ yang diketik orang dicari sebagai huruf biasa.
  const pattern = `%${text.replace(/[\\%_]/g, '\\$&')}%`
  const rows = db.all<Row>(
    `SELECT ${COLUMNS} FROM works w
     WHERE w.user_id = ?1 AND w.status = 'done' AND (w.title LIKE ?2 ESCAPE '\\' OR w.text LIKE ?2 ESCAPE '\\')
       AND (?3 IS NULL OR w.kind = ?3) AND (?4 IS NULL OR w.project_id = ?4) AND (?5 = 0 OR w.starred = 1) AND (?6 IS NULL OR w.id < ?6)
     ORDER BY w.id DESC LIMIT ?7`,
    userId, pattern, kind ?? null, project ?? null, starred ? 1 : 0, before ?? null, PAGE + 1,
  )
  return { works: rows.slice(0, PAGE).map(toWork), more: rows.length > PAGE }
}

/** Kiriman yang masih berjalan, lalu beberapa yang terakhir. */
export function recentWorks(db: Database, userId: number): Work[] {
  return db.all<Row>(
    `SELECT ${COLUMNS} FROM works w WHERE w.user_id = ? ORDER BY w.status IN ${ACTIVE} DESC, w.id DESC LIMIT 30`, userId,
  ).map(toWork)
}

export interface Origin {
  projectId?: number | null
  parentId?: number | null
  at?: number
}

/** Catat kiriman beserta kreditnya. Panggil di dalam transaksi. */
export function insertWork(db: Database, userId: number, recipe: Recipe, { projectId = null, parentId = null, at = Date.now() }: Origin = {}): number {
  const credits = price(recipe)
  // Judulnya tidak memakai teks pengguna, karena judul ikut terlihat di halaman bagikan.
  const id = db.insert(
    `INSERT INTO works (user_id, project_id, parent_id, title, kind, style, text, seed, ratio, size, detail, seconds, credits, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    userId, projectId, parentId, `${STYLE_NAMES[recipe.style]} ${recipe.seed}`, recipe.kind, recipe.style, recipe.text, recipe.seed,
    recipe.ratio, recipe.size, recipe.detail, recipe.seconds, credits, at,
  )
  if (!spend(db, userId, id, credits, `${KIND_NAMES[recipe.kind]} ${STYLE_NAMES[recipe.style]}`, at)) {
    throw new HttpError(409, `Kredit Anda hari ini tidak cukup. Karya ini butuh ${credits} kredit.`)
  }
  return id
}

/** Simpan hasil kiriman. Panggil di dalam transaksi. */
export function storeProduct(db: Database, id: number, { media, data, thumb, width, height }: Product, at = Date.now()): void {
  db.run('INSERT INTO files (work_id, media, data, thumb) VALUES (?, ?, ?, ?)', id, media, data, thumb)
  db.run("UPDATE works SET status = 'done', width = ?, height = ?, bytes = ?, finished_at = ? WHERE id = ?",
    width, height, data.length + thumb.length, at, id)
}

export function updateWork(db: Database, id: number, title: string, starred: boolean, projectId: number | null): void {
  db.run('UPDATE works SET title = ?, starred = ?, project_id = ? WHERE id = ?', title, starred ? 1 : 0, projectId, id)
}

export function removeWork(db: Database, id: number): void {
  db.run('DELETE FROM works WHERE id = ?', id)
}

/** Hapus kiriman gagal dan batal dari riwayat. Baris buku besarnya tetap ada. */
export function clearHistory(db: Database, userId: number): number {
  return db.run("DELETE FROM works WHERE user_id = ? AND status IN ('failed', 'cancelled')", userId)
}

export function readFile(db: Database, workId: number, part: 'data' | 'thumb'): { media: Media; bytes: Uint8Array } {
  const row = db.get<{ media: Media; bytes: Uint8Array }>(
    `SELECT ${part === 'data' ? 'media, data' : "'image/png' AS media, thumb"} AS bytes FROM files WHERE work_id = ?`, workId,
  )
  if (!row) throw new HttpError(404, 'Karya tidak ditemukan.')
  return row
}
