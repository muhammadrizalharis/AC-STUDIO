# Panduan pengguna

## Membuat akun

Buka aplikasi, tekan **Belum punya akun? Daftar**, lalu isi nama dan kata sandi minimal 10 huruf. Bila tombol itu tidak
ada, pendaftaran sedang ditutup. Hubungi admin.

## Membuat karya

<img src="assets/studio.png" width="100%" alt="Halaman studio" />

1. Pilih **Gambar**, **Animasi**, atau **Audio**.
2. Isi **Teks suasana**, misalnya *senja di laut yang tenang*. Paletnya langsung terlihat, beserta kata yang dikenali.
   Teks boleh kosong.
3. Pilih gaya, lalu atur bentuk, ukuran, kerapatan, atau lamanya.
4. Tekan **Buat**. Harganya tertulis di tombol.

Teks hanya mengatur warna dan suasana. Studio tidak memahami kalimat, jadi menulis nama benda tidak akan menggambar benda
itu. Daftar kata yang dikenali ada di menu **Bantuan**.

**Benih** menentukan susunannya. Resep yang sama dengan benih yang sama selalu menghasilkan karya yang sama. Setelah
menekan Buat, benihnya diganti otomatis supaya karya berikutnya berbeda.

## Antrean

<img src="assets/antrean.png" width="100%" alt="Halaman antrean dengan dua animasi yang sedang dikerjakan" />

Gambar biasanya jadi dalam beberapa detik. Animasi besar yang rapat bisa butuh setengah menit atau lebih. Halamannya boleh
ditutup, karyanya tetap dikerjakan.

Tombol **Batalkan** menghentikan karyanya dan mengembalikan kreditnya. Paling banyak delapan karya bisa menunggu
bersamaan.

## Galeri

<img src="assets/galeri.png" width="100%" alt="Halaman galeri" />

- **Cari** mencocokkan judul dan teks suasana. Saring lagi menurut jenis, proyek, atau tanda bintang.
- **Proyek** mengelompokkan karya. Menghapus proyek tidak menghapus karyanya.
- Buka sebuah karya untuk mengganti judul, menandai, mengunduh, atau menghapusnya.
- **Buat variasi** mengirim karya baru dengan resep yang sama tetapi benih lain.
- **Pakai di Studio** menyalin resepnya supaya bisa Anda ubah.

Berkasnya PNG untuk gambar, APNG untuk animasi (berakhiran `.png`), dan WAV untuk audio. Sebagian penampil gambar hanya
menunjukkan bingkai pertama APNG. Peramban bisa memutarnya.

## Berbagi

Tekan **Buat tautan** di halaman karya, lalu salin. Tautannya **hanya tampil sekali**. Bila hilang, buat yang baru, dan
yang lama berhenti berlaku.

Pemegang tautan melihat karya dan **judulnya**. Nama Anda, teks suasana, proyek, dan karya lain tidak terlihat. Periksa
judulnya sebelum berbagi.

Menu **Bagikan** menampilkan semua tautan yang masih berlaku. **Cabut** mematikannya saat itu juga, tetapi tidak menarik
salinan yang sudah diunduh orang.

## Kredit

Jatahnya kembali penuh setiap pukul 00.00 WITA. Halaman **Kredit** menampilkan sisa, harga, dan buku besarnya. Kredit
kembali bila karya gagal atau dibatalkan, tetapi tidak bila karya yang sudah jadi dihapus. Rinciannya ada di
[`KREDIT.md`](KREDIT.md).

## Akun

- **Ganti kata sandi** mengeluarkan semua perangkat lain.
- **Hapus akun** menghapus karya, proyek, tautan, dan buku besar Anda. Tidak bisa dibatalkan.

## Tugas admin

<img src="assets/admin.png" width="100%" alt="Halaman admin: keadaan studio dan jatah kredit" />

| Bagian | Kegunaan |
|---|---|
| Keadaan studio | Isi antrean, jumlah karya, dan hasil pencocokan buku besar |
| Jatah kredit | Ubah jatah bawaan atau jatah satu orang |
| Pengguna | Ubah peran, atau nonaktifkan akun. Akun yang dinonaktifkan langsung keluar, pekerjaannya berhenti, dan tautannya mati. |
| Catatan audit | Siapa melakukan apa, dan kapan |

Admin tidak bisa membuka karya orang lain lewat aplikasi. Admin aktif yang terakhir tidak bisa diturunkan, dinonaktifkan,
atau dihapus.

Bila lupa kata sandi admin, ganti dari terminal server:

```bash
docker compose exec acstudio node server/src/cli.ts ganti-sandi NAMA_PENGGUNA
```
