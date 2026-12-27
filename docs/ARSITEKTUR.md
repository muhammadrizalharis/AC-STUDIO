# Arsitektur

## Perjalanan sebuah kiriman

1. Tampilan mengirim `POST /api/works`. `base/guard.ts` memeriksa host, header, dan ukurannya. `base/http.ts` memeriksa
   sesi dan isiannya. `works/recipe.ts` melengkapi resepnya.
2. `queue/queue.ts` memeriksa batas orang itu, lalu mencatat kiriman dan memotong kreditnya dalam satu transaksi.
3. Bila ada tempat, sebuah *worker thread* dijalankan. Satu pekerja mengerjakan satu karya, dan yang ia terima hanya
   resepnya.
4. Pembuat di dalam pekerja adalah *generator*. Tiap `yield` berisi bagian yang sudah selesai, dan paling sering delapan
   kali per detik angkanya dikirim ke antrean.
5. Berkas yang jadi disimpan bersama gambar kecilnya, dan statusnya menjadi `done`.
6. Selama itu, tampilan mendengarkan `GET /api/queue/events`.

## Antrean

| Kejadian | Yang terjadi |
|---|---|
| Beberapa orang mengirim | Giliran berikutnya untuk orang yang karyanya paling sedikit dikerjakan saat itu, lalu yang mengirim lebih dulu |
| Dibatalkan | Pekerjanya dihentikan paksa, dan kreditnya kembali |
| Melewati batas waktu, memori, atau ukuran | Sama seperti dibatalkan, tetapi statusnya gagal |
| Aplikasi dihentikan dengan tertib | Karyanya kembali ke antrean |
| Aplikasi mati mendadak | Karyanya kembali ke antrean saat aplikasi dinyalakan. Setelah tiga kali terputus, ia dianggap gagal. |
| Akun dinonaktifkan atau dihapus | Semua pekerjaannya dihentikan |

Antreannya ada di tabel `works`, jadi tidak ada layanan antrean terpisah. Yang hanya ada di memori adalah kemajuannya.

## Kabar kemajuan

Tiap jendela yang mendengarkan punya kumpulan nomor karya yang berubah. Bila perambannya lambat, kabar yang lama tidak
menumpuk. Ia cukup mendapat keadaan terbaru. Alirannya berakhir sendiri saat antreannya kosong, dan sesinya diperiksa
lagi di setiap kabar.

## Dua lapis kode

| Lapis | Isi | Aturannya |
|---|---|---|
| `server/src/base/`, `web/src/base/`, `shared/base.ts` | Akun, sesi, pembatas, pemeriksaan permintaan, basis data, audit, perintah terminal, dan komponen antarmuka | Tidak tahu apa-apa tentang studio |
| Folder lain | Pembuat, antrean, kredit, galeri, dan bagikan | Boleh memakai lapis dasar |

`makers/` juga tidak mengenal server. Ia bisa dipakai dari skrip biasa, seperti di `scripts/buat-contoh.js`.

## Keputusan rancangan

| Keputusan | Alasan |
|---|---|
| Satu pekerja baru untuk tiap karya | Membatalkan cukup dengan mematikannya, dan sisa memorinya pasti hilang. Biaya menyalakannya puluhan milidetik, kecil dibandingkan pengerjaannya. |
| Berkas disimpan di SQLite | Satu cadangan memuat semuanya, dan menghapus akun pasti menghapus berkasnya. Akibatnya basis datanya besar, jadi ruang tiap orang dibatasi. |
| Isi berkas di tabel terpisah | Membaca daftar galeri tidak ikut membaca berkasnya. |
| Server tanpa dependensi | Node sudah punya HTTP, SQLite, scrypt, zlib, dan bisa menjalankan TypeScript langsung. Image akhirnya tidak memuat `node_modules`. |
| Jalur ditulis sebagai data | Satu definisi `route({ method, path, access, body })` dipakai untuk memeriksa hak, memeriksa isian, tipe TypeScript, dan [`API.md`](API.md). |
| Suasana dihitung di `shared/` | Palet yang dilihat pengguna sebelum mengirim sama dengan yang dipakai. |
| Token bagikan ada di belakang `#` | Peramban tidak mengirim bagian itu saat membuka halaman, jadi tidak masuk ke catatan server atau proksi. Ia baru dikirim ke `/api/shared`. |

`node:sqlite` masih bertanda percobaan di Node 22, dan peringatannya dimatikan di skrip. Semua pemakaiannya ada di
`base/database.ts` dan `base/cli.ts`.
