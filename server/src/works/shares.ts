/** Tautan bagikan. Tokennya acak 256 bit, dan basis data hanya menyimpan sidiknya. */
import type { Share, SharedWork } from '../../../shared/api.ts'
import { record } from '../base/audit.ts'
import type { Database } from '../base/database.ts'
import { text } from '../base/fields.ts'
import { route, type Route } from '../base/http.ts'
import { Limiter } from '../base/limiter.ts'
import { newToken, tokenDigest } from '../base/passwords.ts'
import { HttpError, json } from '../base/reply.ts'
import { media } from './media.ts'
import { findWork, readFile } from './works.ts'

const token = text('Tautan', { min: 43, max: 43, pattern: /^[\w-]+$/, rule: 'Tautan tidak lengkap.' })

type Found = SharedWork & { id: number }

export function shareRoutes(db: Database): Route[] {
  const visits = new Limiter(600, 5)

  function open(value: string, address: string): Found {
    if (!visits.take(address)) throw new HttpError(429, 'Terlalu banyak permintaan. Coba lagi nanti.')
    // Tautan ikut mati saat pemiliknya dinonaktifkan.
    const work = db.get<Found>(
      `SELECT w.id, w.title, w.kind, w.style, w.width, w.height, w.seconds
       FROM shares s JOIN works w ON w.id = s.work_id JOIN users u ON u.id = w.user_id
       WHERE s.digest = ? AND u.active = 1`,
      tokenDigest(value),
    )
    if (!work) throw new HttpError(404, 'Tautan ini tidak berlaku atau sudah dicabut.')
    return work
  }

  return [
    route({
      method: 'GET',
      path: '/api/shares',
      access: 'user',
      summary: 'Karya sendiri yang tautannya masih berlaku.',
      handle: ({ user }) => db.all<Share>(
        `SELECT s.work_id, w.title, s.created_at FROM shares s JOIN works w ON w.id = s.work_id
         WHERE w.user_id = ? ORDER BY s.created_at DESC`, user.id,
      ),
    }),
    route({
      method: 'POST',
      path: '/api/works/:id/share',
      access: 'user',
      summary: 'Buat tautan bagikan. Tokennya hanya dijawab sekali, dan tautan lama karya ini berhenti berlaku.',
      handle({ user, params }) {
        const work = findWork(db, user.id, params.id)
        if (work.status !== 'done') throw new HttpError(409, 'Karya ini belum jadi.')
        const fresh = newToken()
        db.run(
          `INSERT INTO shares (work_id, digest, created_at) VALUES (?, ?, ?)
           ON CONFLICT (work_id) DO UPDATE SET digest = excluded.digest, created_at = excluded.created_at`,
          work.id, tokenDigest(fresh), Date.now(),
        )
        record(db, user.username, 'bagikan karya', `nomor ${work.id}`)
        return json({ token: fresh }, 201)
      },
    }),
    route({
      method: 'DELETE',
      path: '/api/works/:id/share',
      access: 'user',
      summary: 'Cabut tautan bagikan.',
      handle({ user, params }) {
        const work = findWork(db, user.id, params.id)
        if (db.run('DELETE FROM shares WHERE work_id = ?', work.id)) record(db, user.username, 'cabut tautan', `nomor ${work.id}`)
      },
    }),
    route({
      method: 'GET',
      path: '/api/shared',
      access: 'public',
      summary: 'Karya di balik sebuah tautan, tanpa keterangan tentang pemiliknya.',
      query: { token },
      handle({ query, address }): SharedWork {
        const { id: _, ...work } = open(query.token, address)
        return work
      },
    }),
    route({
      method: 'GET',
      path: '/api/shared/file',
      access: 'public',
      summary: 'Berkas karya di balik sebuah tautan.',
      query: { token },
      handle({ query, address }) {
        const { id } = open(query.token, address)
        return media(readFile(db, id, 'data'), 'karya', false)
      },
    }),
    route({
      method: 'GET',
      path: '/api/shared/thumb',
      access: 'public',
      summary: 'Gambar kecil karya di balik sebuah tautan.',
      query: { token },
      handle({ query, address }) {
        const { id } = open(query.token, address)
        return media(readFile(db, id, 'thumb'), 'karya-kecil', false)
      },
    }),
  ]
}
