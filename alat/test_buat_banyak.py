"""Pengujian alat pembuat banyak karya, dengan klien tiruan sehingga tidak butuh server.

python3 -m unittest discover -s alat
"""
import io
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest import mock

import buat_banyak
from klien import Ditolak


class KlienTiruan:
    """Antreannya memuat dua karya, dan setiap karya jadi setelah ditanya dua kali."""

    def __init__(self, pengguna: str):
        self.karya: dict[int, dict] = {}

    def minta(self, metode: str, jalur: str, **resep):
        if resep["text"] == "mahal":
            raise Ditolak(409, "Kredit Anda hari ini tidak cukup.")
        for karya in self.karya.values():
            karya["sisa"] -= 1
        if sum(karya["sisa"] > 0 for karya in self.karya.values()) >= 2:
            raise Ditolak(429, "Antrean penuh.")
        nomor = len(self.karya) + 1
        self.karya[nomor] = {"seed": 7, "title": f"Karya {nomor}", "error": None, **resep, "sisa": 2}
        return {"id": nomor}

    def ambil(self, jalur: str) -> dict:
        karya = self.karya[int(jalur.rsplit("/", 1)[1])]
        karya["sisa"] -= 1
        selesai = "failed" if karya["text"] == "rusak" else "done"
        return {**karya, "status": "running" if karya["sisa"] > 0 else selesai}

    def unduh(self, nomor: int) -> bytes:
        return b"isi %d" % nomor


class BuatBanyak(unittest.TestCase):
    def jalankan(self, *pilihan: str) -> tuple[int, str, str, list[str]]:
        keluaran, galat = io.StringIO(), io.StringIO()
        with (
            tempfile.TemporaryDirectory() as folder,
            mock.patch.object(buat_banyak, "Klien", KlienTiruan),
            mock.patch.object(buat_banyak, "JEDA", 0),
            mock.patch.object(sys, "argv", ["buat_banyak.py", "sari", *pilihan, "--keluar", folder]),
            redirect_stdout(keluaran),
            redirect_stderr(galat),
        ):
            hasil = buat_banyak.main()
            return hasil, keluaran.getvalue(), galat.getvalue(), sorted(p.name for p in Path(folder).iterdir())

    def test_menunggu_tempat_saat_antreannya_penuh(self):
        hasil, keluaran, _, berkas = self.jalankan("--teks", "senja", "hutan", "--gaya", "flow", "crystal", "geometry")
        self.assertEqual(hasil, 0)
        self.assertIn("6 dikirim, 0 tidak jadi.", keluaran)
        self.assertEqual(berkas[:2], ["1-flow-7.png", "2-crystal-7.png"])
        self.assertEqual(len(berkas), 6)

    def test_yang_ditolak_dan_gagal_dilaporkan_tanpa_menghentikan_yang_lain(self):
        hasil, keluaran, galat, berkas = self.jalankan("--teks", "mahal", "rusak", "pagi", "--jenis", "audio", "--gaya", "chords")
        self.assertEqual(hasil, 1)
        self.assertIn("chords · mahal: Kredit Anda", galat)
        self.assertIn("2 dikirim, 2 tidak jadi.", keluaran)
        self.assertEqual(berkas, ["2-chords-7.wav"])


if __name__ == "__main__":
    unittest.main()
