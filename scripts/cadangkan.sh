#!/usr/bin/env bash
# Salin basis data tanpa menghentikan aplikasi. Pakai: ./scripts/cadangkan.sh [FOLDER]
set -euo pipefail
cd "$(dirname "$0")/.."

folder="${1:-cadangan}"
umask 077
mkdir -p "$folder"
[ -w "$folder" ] || { echo "Folder $folder tidak bisa ditulis." >&2; exit 1; }

# Namanya dipesan dengan berkas kosong. `set -C` menolak nama yang sudah ada, jadi dua cadangan pada detik yang
# sama tidak saling menimpa, termasuk yang berjalan bersamaan.
until berkas="$folder/acstudio-$(date +%Y%m%d-%H%M%S).db"; (set -C; : >"$berkas") 2>/dev/null; do sleep 0.2; done
trap 'rm -f "$berkas.sementara"; [ -s "$berkas" ] || rm -f "$berkas"' EXIT

docker compose exec -T acstudio node server/src/cli.ts cadangkan >"$berkas.sementara"
mv "$berkas.sementara" "$berkas"
echo "Tersimpan: $berkas ($(du -h "$berkas" | cut -f1))"
