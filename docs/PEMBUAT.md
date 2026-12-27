# Pembuat

Semua karya dihitung dengan rumus. Tidak ada model AI, tidak ada gambar atau rekaman yang disimpan sebagai bahan.
Pembuatnya fungsi murni: masukannya hanya resep, dan keluarannya hanya berkas.

<img src="assets/gaya.png" width="100%" alt="Empat gaya gambar dengan empat teks yang berbeda" />

## Dari resep menjadi karya

| Isian | Memengaruhi |
|---|---|
| `kind`, `style` | Pembuat mana yang dipakai |
| `text` | Warna, gelap terang, keramaian, tangga nada, tempo |
| `seed` | Susunan: letak bukit, arah sapuan, urutan nada |
| `detail` | Kerapatan: jumlah sapuan, ukuran kotak, banyaknya nada |
| `ratio`, `size`, `seconds` | Ukuran dan lama |

1. **Suasana** (`shared/mood.ts`). Teks dipecah menjadi kata. Kata yang ada di kamus membawa empat angka: hue,
   keramaian, terang, dan keriangan. Angkanya dirata-rata, tetapi hue tidak, karena rata-rata jingga dan biru hanya
   menghasilkan ungu. Teks tanpa kata yang dikenali memakai sidiknya, dan teks kosong memakai benihnya.
2. **Palet** (`shared/mood.ts`, `shared/color.ts`). Satu warna dasar dan lima warna dibuat di ruang OKLab. Hue yang
   dekat kuning mendapat tempat terang, dan yang dekat biru keunguan mendapat tempat gelap.
3. **Bilangan acak** (`shared/random.ts`). Algoritma sfc32 dengan benih dan sebuah label. Labelnya memisahkan deret,
   jadi mengubah cara menggambar tidak ikut mengubah warnanya.
4. **Pembuat** menggambar atau membunyikan, lalu penulis berkas menyimpannya.

Tampilan memakai berkas yang sama untuk langkah 1 dan 2. Karena itu palet yang terlihat di Studio sama persis dengan
yang dipakai server.

## Gambar

Gambar dibuat dua kali lebih besar, lalu tiap kotak 2×2 dirata-ratakan supaya tepinya halus. Semua ukuran benda
dihitung dari sisi terpendek, sehingga susunannya sama di ukuran kecil dan besar.

| Gaya | Cara kerja |
|---|---|
| **Aliran** `flow.ts` | Derau gradien menentukan arah di setiap titik. Ratusan sampai ribuan sapuan mengikuti arah itu. Yang lebar digambar lebih dulu, dan tiap sapuan punya bayangan tipis. |
| **Pemandangan** `landscape.ts` | Langit bergradasi dengan awan dari empat lapis derau, lalu punggung bukit dari yang jauh ke yang dekat. Bukit yang jauh memudar ke warna langit. Suasana ramai membuat puncaknya runcing. |
| **Geometri** `geometry.ts` | Kisi berisi balok satu atau dua kotak. Tiap balok memilih satu dari delapan motif, arah, dan tiga warna. |
| **Kristal** `crystal.ts` | Diagram Voronoi: tiap piksel ikut titik terdekat. Sel dipecah menjadi sisi-sisi dengan terang yang berbeda, dan garis tepinya dihitung dari jarak ke batas sel. |

Di gaya Pemandangan, beberapa kata mengubah isinya: *laut, ombak, pantai, sungai, pulau, karang* menambah air dengan
bayangannya, *hujan* dan *badai* menambah hujan, serta *salju* dan *es* menambah salju.

## Animasi

Animasi memakai pembuat gambar yang sama, 12 bingkai per detik. Setiap pembuat menerima `time` dari 0 sampai kurang
dari 1, dan harus kembali ke keadaan awal di ujungnya:

- Derau punya sumbu ketiga yang berulang, jadi awan dan arah sapuan menyambung.
- Titik kristal bergerak di lingkaran kecil.
- Balok geometri berputar satu kali penuh dengan giliran berbeda.

Pengujian membandingkan bingkai terakhir dengan yang pertama, dan gagal bila sambungannya lebih kasar daripada gerakan
biasa.

Berkasnya APNG, yaitu PNG dengan bingkai tambahan. Agar tidak terlalu besar, 256 warna dipilih dari bingkai pertama
dengan *median cut* (`quantize.ts`). Akibatnya, langit yang bergradasi halus bisa terlihat sedikit bergaris.

## Audio

WAV stereo 16 bit, 32.000 contoh per detik.

| Gaya | Cara kerja |
|---|---|
| **Akor** `chords` | Satu akor per birama, tiap nadanya dua gelombang yang sedikit sumbang, dengan denting lonceng sesekali. |
| **Nada** `melody` | Petikan beruntun dari nada akor, dan melodi yang berjalan naik turun di tangga nadanya. |
| **Irama** `rhythm` | Tabuhan dengan pola Euklides, yaitu pukulan yang disebar serata mungkin, ditambah bas dan petikan. |

- Keriangan memilih tangga nada, dari minor sampai mayor. Keramaian memilih tempo.
- Kata *batik*, *sawah*, dan *padang* memakai lima nada berjarak sama. Itu hanya kira-kira slendro. Laras gamelan yang
  sebenarnya berbeda di tiap perangkat.
- Petikan memakai cara Karplus–Strong: derau pendek yang diputar sambil diperhalus. Pengujian memastikan nadanya
  meleset kurang dari satu persen.
- Gema, penyamaan keras, serta awal dan akhir yang landai dikerjakan di `sound/mix.ts`.

## Yang dijamin dan yang tidak

- Resep yang sama menghasilkan berkas yang sama di versi aplikasi dan Node yang sama. Piksel dan bunyinya juga sudah
  diperiksa sama antara Node 22 dan 24.
- **Versi aplikasi berikutnya boleh menghasilkan karya yang berbeda** dari resep lama. Perubahan seperti itu harus
  disengaja: pengujian menyimpan sidik satu karya untuk tiap gaya.
- Karya lama tidak dibuat ulang. Yang disimpan adalah berkasnya, bukan hanya resepnya.

## Menambah gaya gambar

Sebuah pembuat gambar menerima `Scene` sekali, lalu mengembalikan fungsi yang menggambar satu bingkai. Contoh lengkap,
sebuah gaya bernama Riak:

```ts
// server/src/makers/picture/ripple.ts
import { Random } from '../../../../shared/random.ts'
import { ramp } from '../../../../shared/color.ts'
import type { PictureMaker } from './maker.ts'

export const ripple: PictureMaker = ({ seed, width, height, unit, palette, detail }) => {
  const random = new Random(seed, 'riak')
  const [x, y] = [random.between(0, width), random.between(0, height)]
  const shades = ramp(palette.colors)
  return function* paint(surface, time) {
    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        const wave = Math.sin((Math.hypot(px - x, py - y) / unit) * detail * 8 - time * Math.PI * 2)
        surface.put(px, py, shades[Math.floor((wave * 0.5 + 0.5) * 511)]!)
      }
      if (py % 32 === 0) yield py / height
    }
  }
}
```

1. Tulis pembuatnya di `server/src/makers/picture/`.
2. Tambahkan namanya di `PICTURE_STYLES` dan `STYLE_NAMES` (`shared/recipe.ts`), daftar di
   `server/src/makers/picture/index.ts`, dan `STYLE_HINTS` (`web/src/labels.ts`). Pemeriksa tipe menunjukkan yang
   terlewat.
3. Tambahkan contohnya di `scripts/buat-contoh.js`, lalu jalankan `npm run contoh`.
4. Jalankan `npm test`. Gaya baru otomatis ikut diuji: bisa diulang, susunannya sama di ukuran lain, dan animasinya
   menyambung. Sidiknya ditambahkan di `server/tests/makers.test.ts`.

Aturan yang perlu diikuti:

- Jangan memakai `Math.random()`, jam, atau apa pun di luar resep.
- Hitung ukuran dari `unit`, bukan dari jumlah piksel.
- Panggil `yield` secara berkala. Tanpa itu kemajuannya tidak bergerak.
- Tentukan yang acak di luar `paint`, supaya semua bingkai memakai susunan yang sama.

## Menambah gaya audio

Penyusun lagu ada di `server/src/makers/sound/pieces.ts`. Ia menerima resep dan `Mix` kosong, menambahkan bunyi dari
`instruments.ts`, lalu memanggil `finish`. Daftarkan di `COMPOSERS`, lalu ikuti langkah 2 sampai 4 di atas dengan
`AUDIO_STYLES`.

## Menambah kata

Tambahkan barisnya di `WORDS` (`shared/mood.ts`). Kata dicocokkan persis, jadi *kabut* dikenali tetapi *berkabut*
tidak.
