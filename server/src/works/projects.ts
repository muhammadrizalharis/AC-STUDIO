/** Proyek: pengelompokan karya di galeri. */
import type { Project } from '../../../shared/api.ts'
import type { Database } from '../base/database.ts'
import { text } from '../base/fields.ts'
import { route, type Route } from '../base/http.ts'
import { HttpError, json } from '../base/reply.ts'

const LIMIT = 50
const name = text('Nama proyek', { max: 60 })

export function requireProject(db: Database, userId: number, id: number): void {
  if (!db.get('SELECT 1 FROM projects WHERE id = ? AND user_id = ?', id, userId)) throw new HttpError(404, 'Proyek tidak ditemukan.')
}

function requireFreeName(db: Database, userId: number, wanted: string, except = 0): void {
  if (db.get('SELECT 1 FROM projects WHERE user_id = ? AND name = ? AND id <> ?', userId, wanted, except)) {
    throw new HttpError(409, 'Nama proyek sudah dipakai.')
  }
}

const listProjects = (db: Database, userId: number) => db.all<Project>(
  `SELECT p.id, p.name, (SELECT count(*) FROM works w WHERE w.project_id = p.id AND w.status = 'done') AS works
   FROM projects p WHERE p.user_id = ? ORDER BY p.name`, userId,
)

export function createProject(db: Database, userId: number, title: string): number {
  return db.insert('INSERT INTO projects (user_id, name, created_at) VALUES (?, ?, ?)', userId, title, Date.now())
}

export function projectRoutes(db: Database): Route[] {
  return [
    route({
      method: 'GET',
      path: '/api/projects',
      access: 'user',
      summary: 'Semua proyek beserta jumlah karyanya.',
      handle: ({ user }) => listProjects(db, user.id),
    }),
    route({
      method: 'POST',
      path: '/api/projects',
      access: 'user',
      summary: `Buat proyek. Paling banyak ${LIMIT} per orang.`,
      body: { name },
      handle({ user, body }) {
        if (listProjects(db, user.id).length >= LIMIT) throw new HttpError(409, `Paling banyak ${LIMIT} proyek.`)
        requireFreeName(db, user.id, body.name)
        const project: Project = { id: createProject(db, user.id, body.name), name: body.name, works: 0 }
        return json(project, 201)
      },
    }),
    route({
      method: 'PUT',
      path: '/api/projects/:id',
      access: 'user',
      summary: 'Ganti nama proyek.',
      body: { name },
      handle({ user, params, body }) {
        requireProject(db, user.id, params.id)
        requireFreeName(db, user.id, body.name, params.id)
        db.run('UPDATE projects SET name = ? WHERE id = ?', body.name, params.id)
      },
    }),
    route({
      method: 'DELETE',
      path: '/api/projects/:id',
      access: 'user',
      summary: 'Hapus proyek. Karya di dalamnya tetap ada di galeri.',
      handle({ user, params }) {
        requireProject(db, user.id, params.id)
        db.run('DELETE FROM projects WHERE id = ?', params.id)
      },
    }),
  ]
}
