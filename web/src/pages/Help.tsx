import { KNOWN_WORDS } from '../../../shared/mood.ts'
import { SECONDS, STYLE_NAMES, STYLES } from '../../../shared/recipe.ts'
import { PageBody } from '../base/Shell.tsx'
import { Card } from '../base/ui.tsx'
import { STYLE_HINTS } from '../labels.ts'

export function Help() {
  return (
    <PageBody title="Bantuan">
      <Card title="Bagaimana karyanya dibuat?">
        <div className="grid gap-2 text-sm">
          <p><b>Tidak ada model AI di sini.</b> Gambar, animasi, dan audio dihitung dengan rumus dari resep Anda: gaya, benih, kerapatan, dan suasana.</p>
          <p>Teks tidak dipahami artinya. Studio mencari kata yang ada di kamus kecilnya, lalu memakainya untuk memilih warna, gelap terang, dan keramaian. Menulis “kucing di atas meja” tidak akan menghasilkan gambar kucing.</p>
          <p>Di gaya Pemandangan, kata seperti <i>laut</i> menambah air, <i>hujan</i> menambah hujan, dan <i>salju</i> menambah salju.</p>
        </div>
      </Card>
      <Card title="Benih dan variasi">
        <p className="text-sm">Resep yang sama selalu menghasilkan karya yang sama. Ganti benihnya untuk mendapat susunan lain dengan suasana yang mirip. Tombol Buat variasi di halaman karya melakukannya untuk Anda.</p>
      </Card>
      <Card title="Gaya">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {STYLES.map((style) => <div key={style} className="contents"><dt className="font-semibold">{STYLE_NAMES[style]}</dt><dd className="text-muted">{STYLE_HINTS[style]}</dd></div>)}
        </dl>
        <p className="mt-3 text-sm text-muted">Animasi paling lama {SECONDS.animation.max} detik dan audio paling lama {SECONDS.audio.max} detik.</p>
      </Card>
      <Card title={`Kata yang dikenali (${KNOWN_WORDS.length})`}>
        <ul className="flex flex-wrap gap-1.5 text-sm">
          {KNOWN_WORDS.toSorted().map((word) => <li key={word} className="rounded-full bg-raised px-2.5 py-1">{word}</li>)}
        </ul>
      </Card>
      <Card title="Kredit dan antrean">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Kredit dipotong saat kiriman masuk antrean, dan kembali bila gagal atau dibatalkan.</li>
          <li>Menghapus karya yang sudah jadi tidak mengembalikan kredit.</li>
          <li>Halaman boleh ditutup. Karyanya tetap dikerjakan.</li>
          <li>Karya yang terputus karena aplikasi berhenti dikerjakan ulang dari awal.</li>
        </ul>
      </Card>
    </PageBody>
  )
}
