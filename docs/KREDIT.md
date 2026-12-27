# Kredit

Kredit membagi waktu komputer secara adil. Tidak ada hubungannya dengan uang.

<img src="assets/kredit.png" width="100%" alt="Sisa kredit hari ini, daftar harga, dan buku besar" />

## Harga

| Karya | Kecil | Sedang | Besar |
|---|---|---|---|
| Gambar | 1 | 2 | 4 |
| Animasi, per detik | 1 | 2 | 4 |
| Audio, tiap 10 detik yang dimulai | 1 | | |

Harganya dihitung oleh `price()` di `shared/recipe.ts`. Tampilan memakai fungsi yang sama, jadi harga di tombol Buat
selalu sama dengan yang dipotong.

## Jatah

Tiap orang punya jatah harian, bawaannya 40. Admin bisa mengubah jatah bawaan atau memberi jatah khusus. Hari berganti
pukul 00.00 WITA, dan sisanya tidak ditabung.

## Buku besar

Sisa kredit **tidak disimpan di mana pun**. Ia selalu dihitung dari tabel `ledger`:

```
sisa hari ini = jatah harian + jumlah semua baris hari ini
```

| Kejadian | Baris |
|---|---|
| Kiriman masuk antrean | `spend`, negatif, sebesar harganya |
| Kiriman gagal atau dibatalkan | `return`, positif, sebesar yang dipotong |
| Karya jadi | tidak ada baris baru |
| Karya yang sudah jadi dihapus | tidak ada baris baru, kreditnya tidak kembali |

Aturan yang dijaga basis data, bukan hanya oleh kode:

- Satu kiriman paling banyak punya satu baris `spend` dan satu baris `return`. Kredit tidak bisa kembali dua kali.
- `spend` selalu negatif dan `return` selalu positif.
- Baris tidak bisa diubah. Baris juga tidak bisa dihapus, kecuali bersama akunnya.

## Dua kiriman yang datang bersamaan

Memeriksa sisa, mencatat kiriman, dan memotong kredit terjadi dalam satu transaksi `BEGIN IMMEDIATE`. Kiriman kedua baru
diperiksa setelah yang pertama tercatat. Pengujian mengirim enam karya seharga dua kredit secara serentak dengan jatah
lima, dan memastikan tepat dua yang diterima. Yang ditolak tidak meninggalkan baris apa pun.

Beberapa variasi dari satu karya juga satu transaksi: semuanya diterima, atau tidak satu pun.

## Kredit kembali ke hari pemakaiannya

Kiriman yang dibuat pukul 23.59 lalu gagal lewat tengah malam mengembalikan kredit ke hari kemarin. Jatah hari ini tidak
bertambah karenanya.

## Pencocokan

Halaman Admin membandingkan setiap kiriman dengan barisnya:

| Status kiriman | Jumlah barisnya harus |
|---|---|
| menunggu, dikerjakan, jadi | minus harganya |
| gagal, dibatalkan | nol |

Nomor kiriman yang tidak cocok ditampilkan. Kiriman yang sudah dihapus tidak bisa dicocokkan lagi, tetapi barisnya tetap
ada di buku besar.

## Yang tidak dilakukan

- Kredit tidak bisa dipindahkan ke orang lain.
- Admin tidak bisa menambah kredit untuk satu hari saja. Yang bisa diubah hanya jatah hariannya.
- Harganya perkiraan. Aliran yang rapat bisa memakan waktu beberapa kali lebih lama daripada Geometri dengan harga yang
  sama.
