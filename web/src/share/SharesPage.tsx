import { api, thumbUrl } from '../api.ts'
import { dateTime } from '../base/format.ts'
import { useAction, useData } from '../base/hooks.ts'
import { PageBody } from '../base/Shell.tsx'
import { Button, Card, Empty, Notice } from '../base/ui.tsx'

export function SharesPage() {
  const { data: shares, error, reload } = useData(api.shares)
  const action = useAction()
  return (
    <PageBody title="Bagikan">
      <Notice>{error || action.error}</Notice>
      <Card title="Tautan yang masih berlaku">
        {shares?.length === 0 && <Empty>Belum ada yang dibagikan. Buka sebuah karya, lalu tekan Buat tautan.</Empty>}
        <ul className="divide-y divide-line">
          {shares?.map((share) => (
            <li key={share.work_id} className="flex flex-wrap items-center gap-4 py-3">
              <img src={thumbUrl(share.work_id)} alt="" loading="lazy" className="size-14 rounded-xl object-cover" />
              <p className="min-w-40 flex-1 break-words">
                <a href={`#/karya/${share.work_id}`} className="font-semibold underline-offset-4 hover:underline">{share.title}</a>
                <span className="block text-sm text-muted">sejak {dateTime(share.created_at)}</span>
              </p>
              <Button variant="danger" disabled={action.busy} onClick={() => action.run(() => api.unshare(share.work_id).then(reload))}>
                Cabut<span className="sr-only"> {share.title}</span>
              </Button>
            </li>
          ))}
        </ul>
      </Card>
      <p className="text-sm text-muted">Alamat tautan tidak disimpan, hanya sidiknya. Bila lupa menyalinnya, buat tautan baru dari halaman karyanya.</p>
    </PageBody>
  )
}
