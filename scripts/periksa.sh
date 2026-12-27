#!/usr/bin/env bash
# Jalankan semua pemeriksaan yang juga dijalankan CI. Pakai sebelum mengirim perubahan.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -d node_modules ] || npm ci

echo "==> Tipe"
npm run --silent typecheck

echo "==> Pengujian"
npm test --silent
python3 -B -m unittest discover -s alat

echo "==> Dokumentasi API sesuai kode"
npm run --silent api -- --periksa

echo "==> Tampilan"
npm run --silent build -- --logLevel warn

echo "==> Skrip"
for berkas in scripts/*.sh; do bash -n "$berkas"; done

echo "==> Dependensi"
npm audit --audit-level=low

echo "Semua pemeriksaan lulus."
