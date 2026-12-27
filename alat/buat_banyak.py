"""Buat banyak karya sekaligus, tunggu sampai jadi, lalu unduh semuanya.

    python alat/buat_banyak.py sari --teks "senja di laut" "hutan kabut" --gaya flow crystal --keluar hasil
    python alat/buat_banyak.py sari --daftar judul.txt --jenis audio --gaya chords --lama 20

Setiap teks dipasangkan dengan setiap gaya. Kata sandi ditanyakan saat dijalankan. Alamat lain bisa diisi lewat
variabel ALAMAT. Yang tidak kebagian tempat di antrean menunggu, dan yang kreditnya kurang dilewati.
"""
import argparse
import itertools
import sys
import time
from pathlib import Path

from klien import Ditolak, Klien

GAYA = {"image": ["flow", "landscape", "geometry", "crystal"], "audio": ["chords", "melody", "rhythm"]}
GAYA["animation"] = GAYA["image"]
JEDA = 1.0


def baca_pilihan() -> argparse.Namespace:
    pengurai = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    pengurai.add_argument("pengguna")
    pengurai.add_argument("--teks", nargs="+", default=[], help="teks suasana")
    pengurai.add_argument("--daftar", type=Path, help="berkas berisi satu teks per baris")
    pengurai.add_argument("--jenis", choices=GAYA, default="image")
    pengurai.add_argument("--gaya", nargs="+", help="bawaannya semua gaya untuk jenis itu")
    pengurai.add_argument("--ukuran", choices=["small", "medium", "large"], default="medium")
    pengurai.add_argument("--benih", type=int, help="benih yang sama untuk semua karya")
    pengurai.add_argument("--lama", type=int, help="lama animasi atau audio, dalam detik")
    pengurai.add_argument("--keluar", type=Path, default=Path("hasil"), help="folder tujuan")
    pilihan = pengurai.parse_args()
    if pilihan.daftar:
        pilihan.teks += [baris.strip() for baris in pilihan.daftar.read_text("utf-8").splitlines() if baris.strip()]
    if not pilihan.teks:
        pengurai.error("isi --teks atau --daftar")
    return pilihan


def kirim(klien: Klien, resep: dict) -> int:
    """Kirim satu resep. Bila antreannya penuh, tunggu sampai ada tempat."""
    while True:
        try:
            return klien.minta("POST", "/works", **resep)["id"]
        except Ditolak as galat:
            if galat.status != 429:
                raise
            time.sleep(JEDA)


def tunggu(klien: Klien, nomor: int) -> dict:
    while (karya := klien.ambil(f"/works/{nomor}"))["status"] in ("queued", "running"):
        time.sleep(JEDA)
    return karya


def main() -> int:
    pilihan = baca_pilihan()
    klien = Klien(pilihan.pengguna)
    tambahan = {"seed": pilihan.benih, "seconds": pilihan.lama}
    tambahan = {nama: nilai for nama, nilai in tambahan.items() if nilai is not None}

    terkirim = []
    gagal = 0
    for teks, gaya in itertools.product(pilihan.teks, pilihan.gaya or GAYA[pilihan.jenis]):
        resep = {"kind": pilihan.jenis, "style": gaya, "text": teks, "size": pilihan.ukuran, **tambahan}
        try:
            terkirim.append(kirim(klien, resep))
        except Ditolak as galat:
            gagal += 1
            print(f"{gaya} · {teks}: {galat}", file=sys.stderr)

    pilihan.keluar.mkdir(parents=True, exist_ok=True)
    for nomor in terkirim:
        karya = tunggu(klien, nomor)
        if karya["status"] != "done":
            gagal += 1
            print(f"{karya['title']}: {karya['error'] or 'dibatalkan'}", file=sys.stderr)
            continue
        berkas = pilihan.keluar / f"{nomor}-{karya['style']}-{karya['seed']}.{'wav' if karya['kind'] == 'audio' else 'png'}"
        berkas.write_bytes(klien.unduh(nomor))
        print(f"{berkas} · {karya['text']}")
    print(f"{len(terkirim)} dikirim, {gagal} tidak jadi.")
    return 1 if gagal else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Ditolak as galat:
        sys.exit(str(galat))
