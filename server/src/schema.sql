-- Tabel studio. Tabel akun ada di base/schema.sql.
CREATE TABLE IF NOT EXISTS projects (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, name)
) STRICT;

-- Satu baris adalah satu kiriman: mula-mula antrean, lalu karya di galeri bila berhasil.
CREATE TABLE IF NOT EXISTS works (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  project_id  INTEGER REFERENCES projects (id) ON DELETE SET NULL,
  parent_id   INTEGER REFERENCES works (id) ON DELETE SET NULL,
  title       TEXT NOT NULL,
  kind        TEXT NOT NULL,
  style       TEXT NOT NULL,
  text        TEXT NOT NULL,
  seed        INTEGER NOT NULL,
  ratio       TEXT NOT NULL,
  size        TEXT NOT NULL,
  detail      INTEGER NOT NULL,
  seconds     INTEGER NOT NULL,
  status      TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'done', 'failed', 'cancelled')),
  error       TEXT,
  attempts    INTEGER NOT NULL DEFAULT 0,
  credits     INTEGER NOT NULL,
  starred     INTEGER NOT NULL DEFAULT 0 CHECK (starred IN (0, 1)),
  width       INTEGER NOT NULL DEFAULT 0,
  height      INTEGER NOT NULL DEFAULT 0,
  bytes       INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  finished_at INTEGER
) STRICT;
CREATE INDEX IF NOT EXISTS works_user ON works (user_id, id);
CREATE INDEX IF NOT EXISTS works_active ON works (status) WHERE status IN ('queued', 'running');

-- Isi karya dipisah supaya daftar galeri tidak ikut membaca berkasnya.
CREATE TABLE IF NOT EXISTS files (
  work_id INTEGER PRIMARY KEY REFERENCES works (id) ON DELETE CASCADE,
  media   TEXT NOT NULL,
  data    BLOB NOT NULL,
  thumb   BLOB NOT NULL
) STRICT;

-- Yang disimpan hanya sidik tokennya, jadi tautan tidak bisa disusun ulang dari basis data.
CREATE TABLE IF NOT EXISTS shares (
  work_id    INTEGER PRIMARY KEY REFERENCES works (id) ON DELETE CASCADE,
  digest     TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS default_allowance (daily INTEGER NOT NULL) STRICT;
INSERT INTO default_allowance SELECT 40 WHERE NOT EXISTS (SELECT 1 FROM default_allowance);

CREATE TABLE IF NOT EXISTS allowances (
  user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  daily   INTEGER NOT NULL
) STRICT;

-- Buku besar kredit. Satu kiriman paling banyak punya satu baris keluar dan satu baris kembali.
CREATE TABLE IF NOT EXISTS ledger (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  work_id INTEGER NOT NULL,
  at      INTEGER NOT NULL,
  day     TEXT NOT NULL,
  entry   TEXT NOT NULL,
  amount  INTEGER NOT NULL,
  label   TEXT NOT NULL,
  UNIQUE (work_id, entry),
  CHECK ((entry = 'spend' AND amount < 0) OR (entry = 'return' AND amount > 0))
) STRICT;
CREATE INDEX IF NOT EXISTS ledger_day ON ledger (user_id, day);

CREATE TRIGGER IF NOT EXISTS ledger_fixed BEFORE UPDATE ON ledger
BEGIN SELECT RAISE(ABORT, 'buku besar tidak boleh diubah'); END;

-- Baris hanya hilang bersama akunnya.
CREATE TRIGGER IF NOT EXISTS ledger_kept BEFORE DELETE ON ledger
WHEN EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id)
BEGIN SELECT RAISE(ABORT, 'buku besar tidak boleh dihapus'); END;
