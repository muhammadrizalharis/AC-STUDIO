import { useEffect } from 'react'
import { price } from '../../../shared/recipe.ts'
import { api } from '../api.ts'
import { count, dateTime } from '../base/format.ts'
import { useData } from '../base/hooks.ts'
import { Icon } from '../base/icons.tsx'
import { PageBody } from '../base/Shell.tsx'
import { buttonClass, Card, Empty, Meter, Notice } from '../base/ui.tsx'
import { useQueue } from '../studio/useQueue.ts'

const EXAMPLES = [
  ['Gambar kecil, sedang, besar', ['small', 'medium', 'large'].map((size) => price({ kind: 'image', size: size as 'small', seconds: 0 })).join(', ')],
  ['Animasi kecil, per detik', String(price({ kind: 'animation', size: 'small', seconds: 1 }))],
  ['Animasi besar, per detik', String(price({ kind: 'animation', size: 'large', seconds: 1 }))],
  ['Audio, tiap 10 detik', String(price({ kind: 'audio', size: 'small', seconds: 10 }))],
] as const

export function CreditsPage() {
  const { credits, works } = useQueue()
  const { data: rows, error, reload } = useData(api.ledger)
  const settled = works.filter(({ finished_at }) => finished_at).length
  useEffect(() => void reload(), [settled, reload])
  return (
    <PageBody title="Kredit" action={<a href="/api/credits/csv" download className={buttonClass('quiet')}><Icon name="download" />Unduh CSV</a>}>
      <Notice>{error}</Notice>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Hari ini">
          {credits && (
            <div className="grid gap-3">
              <p><span className="judul text-5xl font-semibold text-brand">{count(credits.daily - credits.used)}</span> <span className="text-muted">tersisa dari {count(credits.daily)}</span></p>
              <Meter label="Kredit terpakai" value={credits.used} max={credits.daily} />
              <p className="text-sm text-muted">Jatah kembali penuh pukul 00.00 WITA. Sisa hari ini tidak ditabung.</p>
            </div>
          )}
        </Card>
        <Card title="Harga">
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
            {EXAMPLES.map(([name, value]) => <div key={name} className="contents"><dt className="text-muted">{name}</dt><dd className="text-right">{value} kredit</dd></div>)}
          </dl>
        </Card>
      </div>
      <Card title="Buku besar">
        {rows?.length === 0 && <Empty>Belum ada kredit yang dipakai.</Empty>}
        {!!rows?.length && (
          <div className="max-h-[32rem] overflow-auto" tabIndex={0} role="region" aria-label="Baris buku besar">
            <table className="w-full text-sm">
              <thead className="text-left text-muted">
                <tr><th className="py-2 pr-4 font-normal">Waktu</th><th className="py-2 pr-4 font-normal">Keterangan</th><th className="py-2 text-right font-normal">Kredit</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 pr-4 text-muted">{dateTime(row.at)}</td>
                    <td className="py-2 pr-4">{row.label} <span className="text-muted">#{row.work_id}</span></td>
                    <td className={`py-2 text-right font-semibold tabular-nums ${row.amount > 0 ? 'text-good' : ''}`}>{row.amount > 0 ? `+${row.amount}` : `−${-row.amount}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </PageBody>
  )
}
