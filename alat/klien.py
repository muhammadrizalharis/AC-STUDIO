"""Klien kecil untuk API AC-STUDIO. Hanya memakai pustaka standar Python."""
import getpass
import json
import os
import sys
from http.cookiejar import CookieJar
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPCookieProcessor, Request, build_opener


class Ditolak(Exception):
    """Server menolak permintaan. Pesannya bisa langsung ditampilkan."""

    def __init__(self, status: int, pesan: str):
        super().__init__(pesan)
        self.status = status


class Klien:
    def __init__(self, pengguna: str, alamat: str = os.environ.get("ALAMAT", "http://localhost:8000")):
        self.alamat = alamat.rstrip("/")
        # Sesi disimpan di cookie, sama seperti peramban.
        self._buka = build_opener(HTTPCookieProcessor(CookieJar())).open
        sandi = getpass.getpass("Kata sandi: ") if sys.stdin.isatty() else input()
        self.minta("POST", "/auth/login", username=pengguna, password=sandi)

    def _kirim(self, metode: str, jalur: str, isi: bytes | None = None) -> bytes:
        kepala = {"Content-Type": "application/json", "X-Requested-With": "acstudio"}
        try:
            with self._buka(Request(f"{self.alamat}/api{jalur}", isi, kepala, method=metode), timeout=60) as jawaban:
                return jawaban.read()
        except HTTPError as galat:
            raise Ditolak(galat.code, json.load(galat)["detail"]) from None

    def ambil(self, jalur: str, **pilihan):
        return json.loads(self._kirim("GET", f"{jalur}?{urlencode(pilihan)}"))

    def minta(self, metode: str, jalur: str, **isi):
        jawaban = self._kirim(metode, jalur, json.dumps(isi).encode())
        return json.loads(jawaban) if jawaban else None

    def unduh(self, nomor: int) -> bytes:
        return self._kirim("GET", f"/works/{nomor}/file")
