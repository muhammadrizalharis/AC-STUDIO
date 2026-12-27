/** Bentuk data studio yang dikirim server dan dipakai tampilan. */
import type { Recipe } from './recipe.ts'

export type Status = 'queued' | 'running' | 'done' | 'failed' | 'cancelled'

export interface Work extends Recipe {
  id: number
  title: string
  status: Status
  /** 0 sampai 1. */
  progress: number
  error: string | null
  credits: number
  starred: boolean
  project_id: number | null
  parent_id: number | null
  /** 0 untuk audio dan untuk karya yang belum jadi. */
  width: number
  height: number
  bytes: number
  /** Apakah ada tautan bagikan yang masih berlaku. */
  shared: boolean
  created_at: number
  finished_at: number | null
}

export interface WorkPage {
  works: Work[]
  more: boolean
}

export interface Project {
  id: number
  name: string
  works: number
}

export interface Share {
  work_id: number
  title: string
  created_at: number
}

/** Yang dilihat pemegang tautan. Sengaja tidak memuat nama pemilik, teks, proyek, atau nomor karya. */
export type SharedWork = Pick<Work, 'title' | 'kind' | 'style' | 'width' | 'height' | 'seconds'>

export type QueueEvent = { type: 'work'; work: Work } | { type: 'ping' } | { type: 'end' }

export interface Credits {
  daily: number
  used: number
}

export interface LedgerEntry {
  id: number
  work_id: number
  at: number
  day: string
  /** Negatif bila keluar, positif bila kembali. */
  amount: number
  label: string
}

export interface UserCredits extends Credits {
  id: number
  username: string
  name: string
  /** Apakah jatahnya diatur khusus, bukan jatah bawaan. */
  custom: boolean
}

export interface StudioReport {
  queued: number
  running: number
  works: number
  bytes: number
  ledger_rows: number
  /** Nomor kiriman yang catatan kreditnya tidak cocok. Seharusnya selalu kosong. */
  mismatched: number[]
}
