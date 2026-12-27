/** Merakit aplikasi dari bagian dasar dan fitur-fiturnya. */
import { readFileSync } from 'node:fs'
import type { Server } from 'node:http'
import { Database } from './base/database.ts'
import { createApp, route, type Route } from './base/http.ts'
import { authRoutes } from './base/routes/auth.ts'
import { manageRoutes } from './base/routes/manage.ts'
import { Assets } from './base/static.ts'
import { creditRoutes } from './credits/routes.ts'
import { Queue } from './queue/queue.ts'
import { queueRoutes } from './queue/routes.ts'
import type { Settings } from './settings.ts'
import { projectRoutes } from './works/projects.ts'
import { workRoutes } from './works/routes.ts'
import { shareRoutes } from './works/shares.ts'

const schema = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8')

export const openDatabase = (path: string) => new Database(path, schema('base/schema.sql'), schema('schema.sql'))

export interface App {
  server: Server
  db: Database
  queue: Queue
  routes: Route[]
  close(): void
}

/** `script` hanya diganti oleh pengujian, untuk mencoba pekerja yang berperilaku buruk. */
export function build(settings: Settings, script?: URL): App {
  const db = openDatabase(settings.databasePath)
  const queue = new Queue(db, settings, script)
  const dropWork = (userId: number) => queue.dropUser(userId)

  const routes = [
    route({
      method: 'GET',
      path: '/api/health',
      access: 'public',
      summary: 'Tanda bahwa aplikasi berjalan.',
      handle: () => ({ ok: true }),
    }),
    ...authRoutes(db, settings, dropWork),
    ...workRoutes(db, queue),
    ...queueRoutes(db, queue),
    ...projectRoutes(db),
    ...shareRoutes(db),
    ...manageRoutes(db, dropWork),
    ...creditRoutes(db),
  ]

  const server = createApp({ settings, db, routes, assets: new Assets(settings.assetsPath) })
  queue.resume()
  return {
    server,
    db,
    queue,
    routes,
    close() {
      queue.close()
      server.close(() => db.close())
      server.closeIdleConnections()
    },
  }
}
