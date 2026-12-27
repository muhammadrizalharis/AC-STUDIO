# Pengembangan

Butuh Node.js 22.18 atau lebih baru, Python 3.10 untuk alat baris perintah, dan Docker untuk uji alur.

```bash
./scripts/kembangkan.sh   # server di port 8000, tampilan di http://localhost:5173
./scripts/periksa.sh      # pemeriksaan sebelum mengirim perubahan
./scripts/uji-alur.sh     # alur lengkap dan percobaan serangan, di container sementara
npm run contoh            # buat ulang gambar contoh gaya setelah pembuatnya berubah
```

Bila port itu sudah dipakai, isi `PORT` untuk server dan `PORT_TAMPILAN` untuk tampilan.

Uji alur butuh Chromium. Pasang dengan `npx playwright-core install chromium`, atau tunjuk yang sudah ada:

```bash
PERAMBAN=/usr/bin/chromium ./scripts/uji-alur.sh
```

## Letak perubahan

| Ingin mengubah | Mulai dari |
|---|---|
| Gaya, kata, atau warna | [`PEMBUAT.md`](PEMBUAT.md) |
| Harga atau aturan kredit | `shared/recipe.ts` dan `server/src/credits/ledger.ts`, lalu [`KREDIT.md`](KREDIT.md) |
| Urutan antrean dan batasnya | `server/src/queue/queue.ts` |
| Jalur API dan isiannya | `routes.ts` di folder fiturnya, lalu `npm run api` |
| Halaman | `web/src/`, lalu daftarkan di `App.tsx` |
| Akun, sesi, dan komponen dasar | `server/src/base/` dan `web/src/base/` |

## Kebiasaan di kode ini

- TypeScript dijalankan langsung oleh Node, jadi hanya sintaks yang bisa dihapus yang dipakai: tanpa `enum`, dan impor
  menyebut akhiran `.ts`.
- `routes.ts` memeriksa hak dan membentuk jawaban. Aturan yang rumit ada di berkas lain di folder yang sama.
- `base/` tidak boleh mengimpor dari folder fitur, dan `makers/` tidak boleh mengimpor dari server.
- Yang mengubah `works` dan `ledger` bersamaan harus ada di dalam satu transaksi.
- Semua jalur API baru wajib masuk. Pengujian gagal bila ada jalur terbuka yang tidak terdaftar.
- Pesan kesalahan untuk pengguna ditulis dalam bahasa Indonesia.

## Menguji antrean

Sebagian besar pengujian memakai pekerja tiruan di `server/tests/data/pekerja-uji.js`, supaya cepat. Teks pada resepnya
menentukan perilakunya: `macet`, `boros`, `rusak`, `pergi`, `kebesaran`, atau `menunggu`. Pembuat yang sebenarnya diuji di
`makers.test.ts`, di dua pengujian antrean, dan di uji alur.

## Mengubah tabel

Edisi ini belum memakai migrasi. Tabel baru dibuat otomatis dari `schema.sql`, tetapi perubahan pada tabel yang sudah ada
tidak. Saat mengembangkan, hapus `acstudio.db` agar dibuat ulang. Bila datanya sudah dipakai orang, tambahkan migrasi
lebih dulu.

## Mencadangkan dan memulihkan

```bash
./scripts/cadangkan.sh                            # ke folder cadangan/
./scripts/pulihkan.sh cadangan/acstudio-....db    # data sekarang dicadangkan dulu
```

Nama berkasnya memuat waktu sampai detik. Dua cadangan pada detik yang sama tidak saling menimpa: yang kedua menunggu
detik berikutnya.

Cadangannya memuat semua karya, jadi bisa besar. Saat mencadangkan, basis data sementara ada dua salinan. Jangan
meng-commit folder `cadangan/`. Isinya data pengguna.
