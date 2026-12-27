# API

> Berkas ini dibuat otomatis oleh `scripts/tulis-api.js`. Jangan disunting langsung.

- Semua jalur selain bertanda 🔓 butuh cookie sesi dari `POST /api/auth/login`. Tanda 🛡️ berarti khusus admin.
- Permintaan selain `GET` wajib menyertakan header `X-Requested-With: acstudio`, dan isinya dikirim sebagai JSON.
- Isian yang tidak dikenal ditolak. Kesalahan dikirim sebagai `{"detail": "pesan"}`.
- Bentuk jawabannya ada di `shared/base.ts` dan `shared/api.ts`. Bentuk resepnya ada di `shared/recipe.ts`. Contoh dari Python
  ada di `alat/klien.py`.

## Sistem

### `GET /api/health` 🔓

Tanda bahwa aplikasi berjalan.

## Akun

### `GET /api/auth/config` 🔓

Apakah pendaftaran dibuka.

### `POST /api/auth/register` 🔓

Buat akun dan langsung masuk. Peran selalu pengguna biasa.

| Isian | Bentuk | Wajib |
|---|---|---|
| `username` | teks (3–32 huruf) | ya |
| `name` | teks (1–60 huruf) | ya |
| `password` | teks (10–128 huruf) | ya |

### `POST /api/auth/login` 🔓

Masuk. Sesinya disimpan di cookie.

| Isian | Bentuk | Wajib |
|---|---|---|
| `username` | teks (3–32 huruf) | ya |
| `password` | teks (1–128 huruf) | ya |

### `POST /api/auth/logout`

Akhiri sesi ini.

### `POST /api/auth/logout-others`

Akhiri semua sesi lain milik akun ini.

### `GET /api/auth/me`

Akun yang sedang masuk.

### `POST /api/auth/password`

Ganti kata sandi. Sesi di perangkat lain berakhir.

| Isian | Bentuk | Wajib |
|---|---|---|
| `old` | teks (1–128 huruf) | ya |
| `new` | teks (10–128 huruf) | ya |

### `POST /api/auth/remove`

Hapus akun sendiri beserta semua datanya.

| Isian | Bentuk | Wajib |
|---|---|---|
| `password` | teks (1–128 huruf) | ya |

## Karya

### `GET /api/works`

Karya yang sudah jadi, 24 per halaman dari yang terbaru. `before` diisi nomor karya terakhir yang sudah terlihat.

| Isian | Bentuk | Wajib |
|---|---|---|
| `text` | teks (0–100 huruf) | tidak |
| `kind` | `image` atau `animation` atau `audio` | tidak |
| `project` | bilangan (1–1000000000000) | tidak |
| `starred` | ya/tidak | tidak |
| `before` | bilangan (1–1000000000000) | tidak |

### `POST /api/works`

Kirim satu karya ke antrean. Kreditnya langsung dipotong. Benih yang kosong dipilih acak.

| Isian | Bentuk | Wajib |
|---|---|---|
| `kind` | `image` atau `animation` atau `audio` | ya |
| `style` | `flow` atau `landscape` atau `geometry` atau `crystal` atau `chords` atau `melody` atau `rhythm` | ya |
| `text` | teks (0–200 huruf) | tidak |
| `seed` | bilangan (0–999999999) | tidak |
| `ratio` | `1:1` atau `3:2` atau `2:3` atau `16:9` | tidak |
| `size` | `small` atau `medium` atau `large` | tidak |
| `detail` | bilangan (1–10) | tidak |
| `seconds` | bilangan (0–30) | tidak |
| `project_id` | bilangan (1–1000000000000) atau null | tidak |

### `GET /api/works/:id`

Satu karya beserta resepnya.

### `PUT /api/works/:id`

Ubah judul, tanda bintang, dan proyek sebuah karya.

| Isian | Bentuk | Wajib |
|---|---|---|
| `title` | teks (1–80 huruf) | ya |
| `starred` | ya/tidak | ya |
| `project_id` | bilangan (1–1000000000000) atau null | ya |

### `DELETE /api/works/:id`

Hapus karya beserta berkas dan tautannya. Yang masih di antrean dibatalkan lebih dulu.

### `POST /api/works/:id/cancel`

Batalkan karya yang menunggu atau sedang dikerjakan. Kreditnya kembali.

### `POST /api/works/:id/variations`

Kirim beberapa karya dengan resep yang sama tetapi benih baru.

| Isian | Bentuk | Wajib |
|---|---|---|
| `count` | bilangan (1–4) | ya |

### `GET /api/works/:id/file`

Berkas karyanya: PNG, APNG, atau WAV. Mendukung permintaan sebagian (`Range`).

| Isian | Bentuk | Wajib |
|---|---|---|
| `download` | ya/tidak | tidak |

### `GET /api/works/:id/thumb`

Gambar kecil untuk galeri, selalu PNG.

## Antrean

### `GET /api/queue`

Kiriman yang menunggu dan berjalan, lalu yang terakhir selesai. Paling banyak 30.

### `GET /api/queue/events`

Kabar kemajuan sebagai Server-Sent Events. Berakhir dengan `{"type":"end"}` saat antreannya kosong.

### `DELETE /api/queue/history`

Hapus kiriman gagal dan batal dari riwayat. Baris buku besarnya tetap ada.

## Proyek

### `GET /api/projects`

Semua proyek beserta jumlah karyanya.

### `POST /api/projects`

Buat proyek. Paling banyak 50 per orang.

| Isian | Bentuk | Wajib |
|---|---|---|
| `name` | teks (1–60 huruf) | ya |

### `PUT /api/projects/:id`

Ganti nama proyek.

| Isian | Bentuk | Wajib |
|---|---|---|
| `name` | teks (1–60 huruf) | ya |

### `DELETE /api/projects/:id`

Hapus proyek. Karya di dalamnya tetap ada di galeri.

## Bagikan

### `GET /api/shares`

Karya sendiri yang tautannya masih berlaku.

### `POST /api/works/:id/share`

Buat tautan bagikan. Tokennya hanya dijawab sekali, dan tautan lama karya ini berhenti berlaku.

### `DELETE /api/works/:id/share`

Cabut tautan bagikan.

### `GET /api/shared` 🔓

Karya di balik sebuah tautan, tanpa keterangan tentang pemiliknya.

| Isian | Bentuk | Wajib |
|---|---|---|
| `token` | teks (43–43 huruf) | ya |

### `GET /api/shared/file` 🔓

Berkas karya di balik sebuah tautan.

| Isian | Bentuk | Wajib |
|---|---|---|
| `token` | teks (43–43 huruf) | ya |

### `GET /api/shared/thumb` 🔓

Gambar kecil karya di balik sebuah tautan.

| Isian | Bentuk | Wajib |
|---|---|---|
| `token` | teks (43–43 huruf) | ya |

## Kredit

### `GET /api/credits`

Jatah dan pemakaian hari ini.

### `GET /api/credits/ledger`

Baris buku besar milik sendiri, dari yang terbaru.

| Isian | Bentuk | Wajib |
|---|---|---|
| `limit` | bilangan (1–500) | tidak |

### `GET /api/credits/csv`

Unduh buku besar milik sendiri, paling banyak 10000 baris terbaru.

## Pengelolaan

### `GET /api/manage/users` 🛡️

Semua akun.

### `PUT /api/manage/users/:id` 🛡️

Ubah peran atau aktifkan akun. Akun yang dinonaktifkan langsung keluar.

| Isian | Bentuk | Wajib |
|---|---|---|
| `role` | `user` atau `admin` | ya |
| `active` | ya/tidak | ya |

### `GET /api/manage/audit` 🛡️

Catatan audit terbaru.

| Isian | Bentuk | Wajib |
|---|---|---|
| `limit` | bilangan (1–500) | tidak |

### `GET /api/manage/report` 🛡️

Keadaan antrean dan hasil pencocokan buku besar.

### `GET /api/manage/credits` 🛡️

Jatah bawaan, serta jatah dan pemakaian hari ini tiap orang.

### `PUT /api/manage/credits` 🛡️

Ubah jatah bawaan. Langsung berlaku.

| Isian | Bentuk | Wajib |
|---|---|---|
| `daily` | bilangan (0–100000) | ya |

### `PUT /api/manage/credits/:id` 🛡️

Ubah jatah satu orang. `null` mengembalikannya ke jatah bawaan.

| Isian | Bentuk | Wajib |
|---|---|---|
| `daily` | bilangan (0–100000) atau null | ya |
