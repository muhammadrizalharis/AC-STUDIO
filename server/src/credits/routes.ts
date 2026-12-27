/** Kredit sendiri, serta pengaturan jatah untuk admin. */
import type { StudioReport } from '../../../shared/api.ts'
import { findUser } from '../base/accounts.ts'
import { record } from '../base/audit.ts'
import { toCsv } from '../base/csv.ts'
import type { Database } from '../base/database.ts'
import { integer, nullable, optional } from '../base/fields.ts'
import { route, type Route } from '../base/http.ts'
import { download, HttpError } from '../base/reply.ts'
import { creditsOf, defaultDaily, listCredits, listLedger, mismatched, setDaily, setDefaultDaily } from './ledger.ts'

const daily = integer('Kredit per hari', 0, 100_000)
const CSV_ROWS = 10_000

function report(db: Database): StudioReport {
  const totals = db.get<Omit<StudioReport, 'mismatched'>>(
    `SELECT count(*) FILTER (WHERE status = 'queued') AS queued, count(*) FILTER (WHERE status = 'running') AS running,
            count(*) FILTER (WHERE status = 'done') AS works, coalesce(sum(bytes), 0) AS bytes,
            (SELECT count(*) FROM ledger) AS ledger_rows
     FROM works`,
  )!
  return { ...totals, mismatched: mismatched(db) }
}

export function creditRoutes(db: Database): Route[] {
  return [
    route({
      method: 'GET',
      path: '/api/credits',
      access: 'user',
      summary: 'Jatah dan pemakaian hari ini.',
      handle: ({ user }) => creditsOf(db, user.id),
    }),
    route({
      method: 'GET',
      path: '/api/credits/ledger',
      access: 'user',
      summary: 'Baris buku besar milik sendiri, dari yang terbaru.',
      query: { limit: optional(integer('Batas', 1, 500)) },
      handle: ({ user, query }) => listLedger(db, user.id, query.limit ?? 100),
    }),
    route({
      method: 'GET',
      path: '/api/credits/csv',
      access: 'user',
      summary: `Unduh buku besar milik sendiri, paling banyak ${CSV_ROWS} baris terbaru.`,
      handle: ({ user }) => download('buku-besar.csv', 'text/csv', toCsv(
        ['hari', 'waktu', 'kiriman', 'kredit', 'keterangan'],
        listLedger(db, user.id, CSV_ROWS).map((row) => [row.day, new Date(row.at).toISOString(), row.work_id, row.amount, row.label]),
      )),
    }),
    route({
      method: 'GET',
      path: '/api/manage/report',
      access: 'admin',
      summary: 'Keadaan antrean dan hasil pencocokan buku besar.',
      handle: () => report(db),
    }),
    route({
      method: 'GET',
      path: '/api/manage/credits',
      access: 'admin',
      summary: 'Jatah bawaan, serta jatah dan pemakaian hari ini tiap orang.',
      handle: () => ({ daily: defaultDaily(db), users: listCredits(db) }),
    }),
    route({
      method: 'PUT',
      path: '/api/manage/credits',
      access: 'admin',
      summary: 'Ubah jatah bawaan. Langsung berlaku.',
      body: { daily },
      handle({ body, user }) {
        setDefaultDaily(db, body.daily)
        record(db, user.username, 'ubah jatah bawaan', `${body.daily} kredit per hari`)
      },
    }),
    route({
      method: 'PUT',
      path: '/api/manage/credits/:id',
      access: 'admin',
      summary: 'Ubah jatah satu orang. `null` mengembalikannya ke jatah bawaan.',
      body: { daily: nullable(daily) },
      handle({ params, body, user: admin }) {
        const user = findUser(db, params.id)
        if (!user) throw new HttpError(404, 'Pengguna tidak ditemukan.')
        setDaily(db, user.id, body.daily)
        record(db, admin.username, 'ubah jatah', `${user.username}: ${body.daily ?? 'bawaan'}`)
      },
    }),
  ]
}
