/** Buku besar kredit. Sisa kredit tidak pernah disimpan, selalu dihitung dari baris-barisnya. */
import type { Credits, LedgerEntry, UserCredits } from '../../../shared/api.ts'
import type { Database } from '../base/database.ts'

const WITA = 8 * 3_600_000

/** Hari berganti pukul 00.00 WITA. */
export const dayOf = (at: number) => new Date(at + WITA).toISOString().slice(0, 10)

export function defaultDaily(db: Database): number {
  return db.get<{ daily: number }>('SELECT daily FROM default_allowance')!.daily
}

export function setDefaultDaily(db: Database, daily: number): void {
  db.run('UPDATE default_allowance SET daily = ?', daily)
}

/** `null` mengembalikan orang itu ke jatah bawaan. */
export function setDaily(db: Database, userId: number, daily: number | null): void {
  if (daily === null) db.run('DELETE FROM allowances WHERE user_id = ?', userId)
  else db.run('INSERT INTO allowances (user_id, daily) VALUES (?, ?) ON CONFLICT DO UPDATE SET daily = excluded.daily', userId, daily)
}

export function creditsOf(db: Database, userId: number, at = Date.now()): Credits {
  return db.get<Credits>(
    `SELECT coalesce((SELECT daily FROM allowances WHERE user_id = ?), (SELECT daily FROM default_allowance)) AS daily,
            coalesce((SELECT -sum(amount) FROM ledger WHERE user_id = ? AND day = ?), 0) AS used`,
    userId, userId, dayOf(at),
  )!
}

export function listCredits(db: Database): UserCredits[] {
  return db.all<Omit<UserCredits, 'custom'> & { custom: number }>(
    `SELECT u.id, u.username, u.name, coalesce(a.daily, d.daily) AS daily, a.daily IS NOT NULL AS custom,
            coalesce((SELECT -sum(amount) FROM ledger WHERE user_id = u.id AND day = ?), 0) AS used
     FROM users u CROSS JOIN default_allowance d LEFT JOIN allowances a ON a.user_id = u.id
     ORDER BY u.username`,
    dayOf(Date.now()),
  ).map((row) => ({ ...row, custom: row.custom === 1 }))
}

/** Hasilnya false bila sisanya kurang. Panggil di transaksi yang sama dengan pencatatan kirimannya. */
export function spend(db: Database, userId: number, workId: number, amount: number, label: string, at = Date.now()): boolean {
  const { daily, used } = creditsOf(db, userId, at)
  if (used + amount > daily) return false
  db.run("INSERT INTO ledger (user_id, work_id, at, day, entry, amount, label) VALUES (?, ?, ?, ?, 'spend', ?, ?)",
    userId, workId, at, dayOf(at), -amount, label)
  return true
}

/** Kredit kembali ke hari saat ia dipakai, jadi kiriman kemarin yang gagal tidak menambah jatah hari ini. */
export function giveBack(db: Database, workId: number, reason: string): void {
  db.run(
    `INSERT INTO ledger (user_id, work_id, at, day, entry, amount, label)
     SELECT user_id, work_id, ?, day, 'return', -amount, label || ' · ' || ? FROM ledger WHERE work_id = ? AND entry = 'spend'`,
    Date.now(), reason, workId,
  )
}

export function listLedger(db: Database, userId: number, limit: number): LedgerEntry[] {
  return db.all('SELECT id, work_id, at, day, amount, label FROM ledger WHERE user_id = ? ORDER BY id DESC LIMIT ?', userId, limit)
}

/** Kiriman yang jumlah barisnya tidak sesuai statusnya: yang gagal atau batal harus nol, sisanya sebesar harganya. */
export function mismatched(db: Database): number[] {
  return db.all<{ id: number }>(
    `SELECT w.id FROM works w LEFT JOIN ledger l ON l.work_id = w.id GROUP BY w.id
     HAVING coalesce(sum(l.amount), 0) <> CASE WHEN w.status IN ('failed', 'cancelled') THEN 0 ELSE -w.credits END`,
  ).map(({ id }) => id)
}
