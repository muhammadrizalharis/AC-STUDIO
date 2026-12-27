/** Galeri dan pengiriman karya. */
import type { Database } from '../base/database.ts'
import { choice, integer, nullable, optional, text, toggle } from '../base/fields.ts'
import { route, type Route } from '../base/http.ts'
import { Limiter } from '../base/limiter.ts'
import { HttpError, json } from '../base/reply.ts'
import type { Queue } from '../queue/queue.ts'
import { KINDS } from '../../../shared/recipe.ts'
import { media } from './media.ts'
import { requireProject } from './projects.ts'
import { completeRecipe, randomSeed, recipeFields } from './recipe.ts'
import { findWork, readFile, removeWork, searchWorks, updateWork } from './works.ts'

const projectId = nullable(integer('Proyek', 1, 1e12))

export function workRoutes(db: Database, queue: Queue): Route[] {
  // Mengirim lalu membatalkan berulang kali tidak memakai kredit, jadi jumlahnya dibatasi di sini.
  const submissions = new Limiter(120, 10)

  function submit(userId: number, ...rest: Parameters<Queue['submit']> extends [number, ...infer Rest] ? Rest : never) {
    if (!submissions.take(String(userId))) throw new HttpError(429, 'Terlalu banyak kiriman. Coba lagi beberapa menit lagi.')
    return queue.submit(userId, ...rest)
  }

  return [
    route({
      method: 'GET',
      path: '/api/works',
      access: 'user',
      summary: 'Karya yang sudah jadi, 24 per halaman dari yang terbaru. `before` diisi nomor karya terakhir yang sudah terlihat.',
      query: {
        text: optional(text('Pencarian', { min: 0, max: 100 })),
        kind: optional(choice('Jenis', KINDS)),
        project: optional(integer('Proyek', 1, 1e12)),
        starred: optional(toggle('Bertanda')),
        before: optional(integer('Sebelum', 1, 1e12)),
      },
      handle: ({ user, query }) => searchWorks(db, user.id, query),
    }),
    route({
      method: 'POST',
      path: '/api/works',
      access: 'user',
      summary: 'Kirim satu karya ke antrean. Kreditnya langsung dipotong. Benih yang kosong dipilih acak.',
      body: { ...recipeFields, project_id: optional(projectId) },
      handle({ user, body: { project_id = null, ...given } }) {
        if (project_id !== null) requireProject(db, user.id, project_id)
        return json(submit(user.id, [completeRecipe(given)], { projectId: project_id })[0], 201)
      },
    }),
    route({
      method: 'GET',
      path: '/api/works/:id',
      access: 'user',
      summary: 'Satu karya beserta resepnya.',
      handle: ({ user, params }) => queue.find(user.id, params.id),
    }),
    route({
      method: 'PUT',
      path: '/api/works/:id',
      access: 'user',
      summary: 'Ubah judul, tanda bintang, dan proyek sebuah karya.',
      body: { title: text('Judul', { max: 80 }), starred: toggle('Bertanda'), project_id: projectId },
      handle({ user, params, body }) {
        findWork(db, user.id, params.id)
        if (body.project_id !== null) requireProject(db, user.id, body.project_id)
        updateWork(db, params.id, body.title, body.starred, body.project_id)
        return queue.find(user.id, params.id)
      },
    }),
    route({
      method: 'DELETE',
      path: '/api/works/:id',
      access: 'user',
      summary: 'Hapus karya beserta berkas dan tautannya. Yang masih di antrean dibatalkan lebih dulu.',
      handle({ user, params }) {
        queue.cancel(user.id, params.id)
        removeWork(db, params.id)
      },
    }),
    route({
      method: 'POST',
      path: '/api/works/:id/cancel',
      access: 'user',
      summary: 'Batalkan karya yang menunggu atau sedang dikerjakan. Kreditnya kembali.',
      handle({ user, params }) {
        if (!queue.cancel(user.id, params.id)) throw new HttpError(409, 'Karya ini sudah selesai.')
      },
    }),
    route({
      method: 'POST',
      path: '/api/works/:id/variations',
      access: 'user',
      summary: 'Kirim beberapa karya dengan resep yang sama tetapi benih baru.',
      body: { count: integer('Jumlah', 1, 4) },
      handle({ user, params, body }) {
        const { kind, style, text, ratio, size, detail, seconds, project_id: projectId } = findWork(db, user.id, params.id)
        const recipes = Array.from({ length: body.count }, () => ({ kind, style, text, seed: randomSeed(), ratio, size, detail, seconds }))
        return json(submit(user.id, recipes, { projectId, parentId: params.id }), 201)
      },
    }),
    route({
      method: 'GET',
      path: '/api/works/:id/file',
      access: 'user',
      summary: 'Berkas karyanya: PNG, APNG, atau WAV. Mendukung permintaan sebagian (`Range`).',
      query: { download: optional(toggle('Unduh')) },
      handle({ user, params, query }) {
        findWork(db, user.id, params.id)
        return media(readFile(db, params.id, 'data'), `acstudio-${params.id}`, query.download ?? false)
      },
    }),
    route({
      method: 'GET',
      path: '/api/works/:id/thumb',
      access: 'user',
      summary: 'Gambar kecil untuk galeri, selalu PNG.',
      handle({ user, params }) {
        findWork(db, user.id, params.id)
        return media(readFile(db, params.id, 'thumb'), `acstudio-${params.id}-kecil`, false)
      },
    }),
  ]
}
