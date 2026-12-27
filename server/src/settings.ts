/** Pengaturan aplikasi. Penjelasan tiap variabel ada di docs/PENGATURAN.md. */
import { baseSettings, number, type BaseSettings, type Env } from './base/settings.ts'

export interface Settings extends BaseSettings {
  /** Karya yang dikerjakan bersamaan. */
  workers: number
  timeLimitSeconds: number
  /** Memori JavaScript tiap pekerja, dalam MB. */
  workerMemory: number
  /** Ruang simpan tiap orang, dalam MB. */
  storage: number
}

export function loadSettings(env: Env = process.env): Settings {
  return {
    ...baseSettings('acstudio', env),
    workers: number(env, 'WORKERS', 2, 1, 16),
    timeLimitSeconds: number(env, 'TIME_LIMIT_SECONDS', 90, 5, 900),
    workerMemory: number(env, 'WORKER_MEMORY_MB', 128, 32, 1024),
    storage: number(env, 'STORAGE_MB', 200, 1, 10_000),
  }
}
