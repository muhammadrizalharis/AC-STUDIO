/** Alamat yang didengarkan, diperiksa pada proses yang sesungguhnya. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { connect, createServer, type AddressInfo } from 'node:net'
import { networkInterfaces } from 'node:os'
import { test, type TestContext } from 'node:test'
import { fileURLToPath } from 'node:url'

const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url))
const outside = Object.values(networkInterfaces()).flat().find((item) => item?.family === 'IPv4' && !item.internal)?.address

async function run(t: TestContext, changes: Record<string, string> = {}): Promise<number> {
  const probe = createServer().listen(0)
  await once(probe, 'listening')
  const { port } = probe.address() as AddressInfo
  probe.close()
  await once(probe, 'close')
  const { LISTEN_ADDRESS: _, ...env } = process.env
  const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', MAIN], {
    env: { ...env, PORT: String(port), DATABASE_PATH: ':memory:', ...changes }, stdio: ['ignore', 'pipe', 'inherit'],
  })
  t.after(() => server.kill())
  await once(server.stdout, 'data')
  return port
}

const reachable = (host: string, port: number) => new Promise<boolean>((resolve) => {
  const socket = connect(port, host, () => resolve(true)).on('error', () => resolve(false))
  socket.on('connect', () => socket.destroy())
})

test('tanpa pengaturan, server tidak bisa dihubungi dari jaringan', { skip: !outside && 'komputer ini tidak punya alamat jaringan' }, async (t) => {
  const port = await run(t)
  assert.equal(await reachable('127.0.0.1', port), true)
  assert.equal(await reachable(outside!, port), false)
  // Pembanding: dengan alamat terbuka percobaan yang sama berhasil, jadi kegagalan di atas bukan karena jaringannya.
  assert.equal(await reachable(outside!, await run(t, { LISTEN_ADDRESS: '0.0.0.0' })), true)
})
