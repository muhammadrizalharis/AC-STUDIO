# AC-STUDIO — Studio Kreatif Prosedural

Studio *self-hosted* untuk membuat **gambar**, **animasi**, dan **audio** dari teks pendek dan sebuah benih
(*seed*), dengan antrean, kredit harian, dan galeri pribadi.

![License](https://img.shields.io/badge/license-MIT-blue)
![Frontend](https://img.shields.io/badge/frontend-React%2019-61dafb)
![Backend](https://img.shields.io/badge/backend-Node.js-5fa04e)
![Pembuat](https://img.shields.io/badge/pembuat-prosedural,%20bukan%20AI-e0234e)
![Dependensi server](https://img.shields.io/badge/dependensi%20server-0-purple)

<img src="docs/assets/gaya.png" width="100%" alt="Empat gaya gambar, masing-masing dengan empat teks berbeda dan benih yang sama" />

<sub>Setiap baris satu gaya, setiap kolom satu teks: *senja di laut*, *hutan kabut*, *neon kota malam*, *salju pagi*.
Benihnya sama, jadi yang berubah hanya warna dan suasananya. Lembar ini dibuat oleh `npm run contoh`.</sub>

## Tentang

Repositori ini adalah **edisi terbuka**, ditulis terpisah dari awal supaya cara kerjanya mudah dipelajari. Ia
berfungsi penuh tanpa internet, tanpa GPU, dan tanpa kunci API.

> **Tidak ada model AI di sini.** Karyanya dihitung dengan rumus. Teks tidak dipahami artinya: studio mencari kata
> yang ada di kamus kecilnya, lalu memakainya untuk memilih warna dan suasana. Menulis "kucing di atas meja" tidak
> akan menghasilkan gambar kucing.

### Bedanya dengan versi asli

| | Edisi terbuka ini | Versi asli (AXON-RYZR) |
|---|---|---|
| **Kode** | Terbuka, di repositori ini | Privat |
| **Pembuat** | Rumus: medan aliran, derau, geometri, Voronoi, sintesis bunyi | Model AI generatif di GPU |
| **Hasil** | Gambar, animasi pendek, audio | Gambar dan video |
| **Peran teks** | Memilih warna dan suasana | Menjelaskan isi gambar |
| **Data** | Satu berkas SQLite | Beberapa layanan data |
| **Akses** | Akun sendiri, di komputer sendiri | Akun yang dikelola pemiliknya |

## Fitur

- **Empat gaya gambar dan animasi**: Aliran, Pemandangan, Geometri, dan Kristal. Animasinya menyambung di ujungnya.
- **Tiga gaya audio**: Akor, Nada, dan Irama, dengan tangga nada dan tempo dari suasana.
- **Bisa diulang**: resep yang sama selalu menghasilkan karya yang sama. Ini diuji.
- **Palet langsung**: warna yang akan dipakai terlihat selagi Anda mengetik.
- **Antrean** di *worker thread* dengan batas waktu, memori, dan ukuran. Kemajuannya langsung terlihat, bisa
  dibatalkan, dan karya yang terputus saat aplikasi mati dikerjakan lagi.
- **Kredit harian dengan buku besar**: setiap kredit yang keluar atau kembali punya barisnya.
- **Galeri pribadi**: cari, tandai, kelompokkan ke proyek, dan buat variasi dari karya lama.
- **Tautan bagikan** yang acak dan bisa dicabut, tanpa membawa nama, teks, atau proyek pemiliknya.
- **Admin**: pengguna, jatah kredit, pencocokan buku besar, dan catatan audit.
- **Tampilan** bahasa Indonesia, gelap dan terang, bisa dipakai di HP dan dengan papan ketik.

<img src="docs/assets/studio.png" width="100%" alt="Halaman studio: formulir resep di kiri dan pemandangan senja di laut di kanan" />

<table>
<tr>
<td width="50%"><img src="docs/assets/galeri.png" alt="Galeri karya" /></td>
<td width="50%"><img src="docs/assets/antrean.png" alt="Antrean dengan kemajuan dua animasi" /></td>
</tr>
<tr>
<td width="50%"><img src="docs/assets/karya.png" alt="Halaman satu karya beserta resepnya" /></td>
<td width="50%"><img src="docs/assets/kredit.png" alt="Sisa kredit dan buku besarnya" /></td>
</tr>
</table>

<p align="center">
<img src="docs/assets/hp-studio.png" width="30%" alt="Studio di layar HP dengan tema terang" />
<img src="docs/assets/hp-karya.png" width="30%" alt="Halaman karya di layar HP" />
</p>

## Menjalankan

Prasyarat: Docker dan Docker Compose.

```bash
git clone https://github.com/muhammadrizalharis/AC-STUDIO.git
cd AC-STUDIO
./scripts/mulai.sh admin
```

Skrip itu membangun aplikasi, menunggu sampai siap, lalu meminta kata sandi untuk admin pertama.
Buka **http://localhost:8000**.

### Berisi data contoh

```bash
./scripts/mulai.sh --contoh   # kata sandi akunnya hanya ditampilkan sekali
```

### Pengembangan lokal

Butuh Node.js 22.18 atau lebih baru.

```bash
./scripts/kembangkan.sh       # server di port 8000, tampilan di http://localhost:5173
```

### Membuat banyak karya dari terminal

Hanya memakai pustaka standar Python.

```bash
python3 alat/buat_banyak.py admin --teks "senja di laut" "hutan kabut" --gaya flow crystal --keluar hasil
```

## Arsitektur

```mermaid
flowchart LR
    U["Peramban"] -->|"/api"| S["Server Node.js"]
    S -->|"kemajuan, SSE"| U
    S --> DB[("SQLite: antrean, buku besar, berkas")]
    S --> Q["Antrean"]
    Q -->|"resep"| W["Worker thread"]
    W --> G["Pembuat gambar dan animasi"]
    W --> A["Pembuat audio"]
    G -->|"PNG, APNG"| Q
    A -->|"WAV"| Q
    P["alat/ Python"] -->|"/api"| S
```

## Teknologi

| Lapisan | Teknologi |
|---------|-----------|
| Tampilan | React 19, TypeScript, Vite 8, Tailwind CSS 4 |
| Server | Node.js tanpa dependensi: `node:http`, `node:sqlite`, `node:worker_threads`, `node:zlib` |
| Pembuat | TypeScript murni, termasuk penulis PNG, APNG, dan WAV |
| Data | SQLite |
| Kontainer | Docker, Docker Compose |
| Pengujian | `node:test`, `unittest`, Playwright |

## Dokumentasi

| Dokumen | Isi |
|---------|-----|
| [Pembuat](docs/PEMBUAT.md) | Cara kerja tiap pembuat dan cara menambah yang baru |
| [Kredit](docs/KREDIT.md) | Harga, buku besar, dan aturan pengembaliannya |
| [Panduan pengguna](docs/PANDUAN-PENGGUNA.md) | Membuat karya, galeri, berbagi, dan tugas admin |
| [Arsitektur](docs/ARSITEKTUR.md) | Perjalanan sebuah kiriman dan alasan rancangannya |
| [API](docs/API.md) | Semua jalur API |
| [Keamanan](docs/KEAMANAN.md) | Yang dilindungi dan yang belum |
| [Pengaturan](docs/PENGATURAN.md) | Semua variabel lingkungan dan batas |
| [Pengembangan](docs/PENGEMBANGAN.md) | Menjalankan, menguji, dan mengubah kode |

## Struktur

```
server/src/makers/    # Pembuat gambar, animasi, dan audio, serta penulis berkasnya
server/src/queue/     # Antrean dan pekerja
server/src/credits/   # Buku besar dan jatah
server/src/works/     # Galeri, proyek, dan tautan bagikan
server/src/base/      # Akun, sesi, keamanan, basis data, dan peladen HTTP
server/tests/         # Pengujian server dan pembuat
shared/               # Resep, suasana, warna, dan bentuk data untuk server dan tampilan
web/                  # Tampilan React
e2e/                  # Uji alur lewat peramban dan percobaan serangan
alat/                 # Pembuat banyak karya lewat API, dalam Python
scripts/              # Memasang, memeriksa, dan mencadangkan
docs/                 # Penjelasan rancangan dan API
```

## Tes

```bash
./scripts/periksa.sh    # tipe, pengujian, dokumentasi API, dan dependensi
./scripts/uji-alur.sh   # alur lengkap dan percobaan serangan terhadap container
```

## Berkontribusi

Laporan masalah dan perbaikan dipersilakan. Baca [`CONTRIBUTING.md`](CONTRIBUTING.md) terlebih dahulu.
Untuk celah keamanan, ikuti [`SECURITY.md`](SECURITY.md).

## Lisensi

| | |
|---|---|
| **Kode di repositori ini** | Lisensi [MIT](LICENSE), bebas dipakai dan diubah. |
| **Karya yang Anda buat** | Milik Anda. Lisensi ini tidak mengatur hasil pembuatnya. |
| **Versi asli (AXON-RYZR)** | © 2026 Muhammad Rizal Haris. Privat, dan bukan bagian dari repositori ini. |
| **Nama dan logo** | AC-STUDIO dan logonya tetap milik pemiliknya, tidak termasuk lisensi MIT. |
