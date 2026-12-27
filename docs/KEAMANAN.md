# Keamanan

Cara melaporkan celah ada di [`SECURITY.md`](../SECURITY.md). Halaman ini menjelaskan apa yang sudah dilindungi,
bagaimana caranya, dan apa yang belum.

## Yang dilindungi

Letak ditulis relatif terhadap `server/src/`.

| Ancaman | Perlindungan | Letak |
|---|---|---|
| Menjalankan kode lewat resep | Resep hanya berisi angka dalam rentang tertentu, pilihan dari daftar, dan teks pendek. Teks hanya dicocokkan dengan kamus. | `works/recipe.ts` |
| Menghabiskan server lewat karya yang berat | Batas ukuran, lama, kerapatan, waktu, memori, ukuran berkas, jumlah kiriman, jumlah karya, ruang simpan, dan kredit. | `queue/queue.ts`, `works/recipe.ts` |
| Melihat karya orang lain | Setiap pencarian disaring menurut pemilik. "Milik orang lain" dan "tidak ada" dijawab sama. | `works/` |
| Menebak tautan bagikan | Token 256 bit yang hanya disimpan sidiknya, dan pembatas per alamat. | `works/shares.ts` |
| Tautan yang membocorkan pemiliknya | Jawabannya hanya judul, jenis, gaya, dan ukuran. Nama berkasnya tetap. Judul bawaan tidak memuat teks pengguna. | `works/shares.ts` |
| Tautan yang terlupa | Bisa dilihat dan dicabut di halaman Bagikan. Ikut mati saat karya dihapus atau akunnya dinonaktifkan. | `works/shares.ts` |
| Berkas yang dibaca sebagai halaman | Tidak ada unggahan. Tipe berkas berasal dari pembuatnya, namanya dibuat server, dan `nosniff` selalu ada. | `works/media.ts` |
| Memakai kredit yang sama dua kali | Pemeriksaan dan pemotongan ada di satu transaksi, dan basis data menolak baris ganda. | `credits/ledger.ts` |
| Mengangkat diri menjadi admin | Isian yang tidak dikenal ditolak, termasuk `role` saat mendaftar. | `base/fields.ts`, `base/routes/manage.ts` |
| Jalur yang lupa dijaga | Tiap jalur wajib menyebut siapa yang boleh. Pengujian gagal bila ada jalur terbuka yang tidak terdaftar. | `base/http.ts` |
| Kebocoran basis data | Kata sandi disimpan sebagai hash scrypt bergaram, token sesi dan bagikan sebagai sidik SHA-256. | `base/passwords.ts` |
| Menebak kata sandi | Dibatasi 5 kali gagal per akun dan 50 kali per alamat dalam 15 menit, dihitung sebelum hash dimulai. | `base/routes/auth.ts` |
| Mencari nama akun yang ada | Jawabannya sama untuk akun yang ada dan yang tidak ada, dan hash tetap dihitung. | `base/passwords.ts` |
| Permintaan dari situs lain (CSRF) | Cookie `SameSite=Strict`, ditambah header wajib yang tidak bisa dipasang situs lain. | `base/guard.ts` |
| Skrip yang disisipkan (XSS) | React menulis semua teks sebagai teks, CSP hanya mengizinkan skrip milik aplikasi, dan cookie tidak terbaca skrip. | `base/guard.ts` |
| Domain palsu ke komputer lokal (DNS rebinding) | Hanya nama di `ALLOWED_HOSTS` yang dilayani. | `base/guard.ts` |
| Terbuka ke jaringan tanpa disengaja | Tanpa Docker, server hanya mendengarkan `127.0.0.1`. Dengan Docker, `compose.yaml` hanya membuka port di alamat yang sama. | `base/settings.ts`, `compose.yaml` |
| Mengambil berkas server | Hanya berkas tampilan yang terdaftar saat mulai yang disajikan. | `base/static.ts` |
| Rumus berbahaya di Excel | Sel CSV yang diawali tanda rumus dinetralkan. | `base/csv.ts` |

Container berjalan sebagai pengguna biasa, tanpa hak istimewa, dan berkas aplikasinya hanya bisa dibaca. Aplikasi tidak
pernah memanggil program lain atau membuka alamat luar. Pengujiannya ada di `server/tests/`. Percobaan serangan terhadap
container yang berjalan ada di `e2e/serangan.test.js`.

## Yang belum dilindungi

- **Batas memori pekerja hanya untuk objek JavaScript.** Kanvas dan berkas ada di luar batas itu. Ukurannya dibatasi oleh
  pilihan ukuran, dan batas terakhirnya adalah memori container.
- **Pekerja bukan kotak pasir.** Ia utas di proses yang sama. Ini cukup karena yang dijalankan hanya pembuat bawaan. Jangan
  memakai cara ini untuk menjalankan kode dari orang lain.
- **Siapa pun yang memegang tautan bagikan bisa meneruskannya.** Mencabut tautan tidak menarik salinan yang sudah diunduh.
- **Token bagikan ikut di alamat `/api/shared`.** Proksi di depan aplikasi bisa mencatatnya.
- **Isi yang dihapus masih bisa tertinggal** di ruang kosong berkas basis data dan di cadangan lama.
- **Basis data tidak dienkripsi.** Siapa pun yang bisa membaca berkasnya bisa melihat semua karya.
- **Tidak ada verifikasi email atau dua langkah.** Tutup pendaftaran dengan `ALLOW_REGISTRATION=false` bila tidak ingin
  orang mendaftar sendiri. Satu orang bisa membuat beberapa akun untuk mendapat jatah lebih.
- **Saat mendaftar, nama yang sudah dipakai akan ditolak,** jadi keberadaan sebuah nama bisa dicoba dari sana.
  Pendaftaran dibatasi 10 kali per jam per alamat.
- **Orang lain bisa mengunci akun Anda selama 15 menit** dengan sengaja salah sandi lima kali. Sesi yang sudah terbuka
  tidak terpengaruh.
- **Hitungan percobaan disimpan di memori,** jadi kembali nol saat aplikasi dinyalakan ulang.
- **Pembatas per alamat menganggap tiap alamat IPv6 berbeda.**
- **Catatan audit dan buku besar bisa diubah** oleh orang yang punya akses langsung ke berkas basis data.

## Bila ingin dibuka ke jaringan

Bawaannya hanya bisa dibuka dari komputer yang menjalankannya. Sebelum mengubah itu:

1. Pasang proksi HTTPS di depan aplikasi, misalnya Caddy atau Nginx. Jangan membuka port aplikasi langsung ke jaringan.
2. Isi `COOKIE_SECURE=true` dan `ALLOWED_HOSTS` dengan domain Anda.
3. Isi `TRUSTED_PROXIES` dengan alamat proksi seperti yang terlihat oleh aplikasi. Tanpa ini, semua orang terhitung dari
   satu alamat.
4. Matikan pencatatan alamat lengkap untuk `/api/shared` di proksi.
5. Pertimbangkan `ALLOW_REGISTRATION=false`.
6. Jadwalkan `scripts/cadangkan.sh`, lalu coba pulihkan sekali.
