# Pengaturan

Semua pengaturan dibaca dari variabel lingkungan saat aplikasi dinyalakan. Nilai yang salah membuat aplikasi berhenti
dengan pesan yang menyebut nama variabelnya.

```bash
PORT=8080 WORKERS=4 ./scripts/mulai.sh
```

| Variabel | Bawaan | Arti |
|---|---|---|
| `PORT` | `8000` | Port di komputer Anda. Hanya dibuka di `127.0.0.1`. |
| `LISTEN_ADDRESS` | `127.0.0.1` | Alamat yang didengarkan bila dijalankan tanpa Docker. Di container selalu `0.0.0.0`, dan yang membatasinya adalah `compose.yaml`. |
| `WORKERS` | `2` | Karya yang dikerjakan bersamaan (1–16). |
| `TIME_LIMIT_SECONDS` | `90` | Lama paling panjang untuk satu karya (5–900). |
| `WORKER_MEMORY_MB` | `128` | Memori JavaScript tiap pekerja (32–1024). |
| `STORAGE_MB` | `200` | Ruang simpan tiap orang (1–10000). |
| `SESSION_HOURS` | `12` | Lama sesi sebelum harus masuk lagi (1–168). |
| `COOKIE_SECURE` | `false` | Isi `true` bila dibuka lewat HTTPS. |
| `ALLOW_REGISTRATION` | `true` | Apakah orang boleh mendaftar sendiri. |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1` | Nama yang dilayani, dipisah koma, tanpa port. |
| `TRUSTED_PROXIES` | kosong | Alamat proksi yang header `X-Forwarded-For`-nya dipercaya. |
| `DATABASE_PATH` | `acstudio.db` | Letak berkas basis data. Di container selalu `/data/acstudio.db`. |

Container dibatasi 2 inti prosesor dan 1 GB memori di `compose.yaml`. Bila menaikkan `WORKERS`, naikkan keduanya juga.
Sediakan kira-kira 200 MB untuk tiap pekerja.

Jatah kredit tidak diatur di sini, tetapi di menu **Admin**, karena bisa berubah tanpa menyalakan ulang.

## Batas yang ditulis di kode

| Batas | Nilai | Letak |
|---|---|---|
| Panjang teks suasana | 200 huruf | `shared/recipe.ts` |
| Sisi terpanjang gambar | 1.152 piksel | `shared/recipe.ts` |
| Sisi terpanjang animasi | 400 piksel | `shared/recipe.ts` |
| Lama animasi dan audio | 4 detik dan 30 detik | `shared/recipe.ts` |
| Kiriman di antrean per orang | 8 | `server/src/queue/queue.ts` |
| Karya per orang, termasuk yang gagal | 500 | `server/src/queue/queue.ts` |
| Ukuran satu berkas | 12 MB | `server/src/queue/queue.ts` |
| Kiriman per orang, termasuk yang dibatalkan | 120 per 10 menit | `server/src/works/routes.ts` |
| Proyek per orang | 50 | `server/src/works/projects.ts` |
| Permintaan ke tautan bagikan per alamat | 600 per 5 menit | `server/src/works/shares.ts` |
| Ukuran permintaan | 128 KB | `server/src/base/guard.ts` |

Ruang simpan diperiksa saat kiriman masuk, sebelum besarnya berkas diketahui. Jadi pemakaiannya bisa sedikit melewati
batas.
