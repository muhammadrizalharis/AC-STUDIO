/** Antrean milik sendiri dan kabar kemajuannya. */
import { sessionUser } from '../base/accounts.ts'
import type { Database } from '../base/database.ts'
import { route, type Route } from '../base/http.ts'
import { events } from '../base/reply.ts'
import { clearHistory, recentWorks } from '../works/works.ts'
import type { Queue } from './queue.ts'

export function queueRoutes(db: Database, queue: Queue): Route[] {
  return [
    route({
      method: 'GET',
      path: '/api/queue',
      access: 'user',
      summary: 'Kiriman yang menunggu dan berjalan, lalu yang terakhir selesai. Paling banyak 30.',
      handle: ({ user }) => recentWorks(db, user.id).map(queue.withProgress),
    }),
    route({
      method: 'GET',
      path: '/api/queue/events',
      access: 'user',
      summary: 'Kabar kemajuan sebagai Server-Sent Events. Berakhir dengan `{"type":"end"}` saat antreannya kosong.',
      handle: ({ user, token, signal }) => events(queue.watch(user.id, () => sessionUser(db, token) !== null, signal)),
    }),
    route({
      method: 'DELETE',
      path: '/api/queue/history',
      access: 'user',
      summary: 'Hapus kiriman gagal dan batal dari riwayat. Baris buku besarnya tetap ada.',
      handle: ({ user }) => ({ removed: clearHistory(db, user.id) }),
    }),
  ]
}
