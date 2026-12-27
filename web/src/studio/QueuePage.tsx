import type { Work } from '../../../shared/api.ts'
import { KIND_NAMES, STYLE_NAMES } from '../../../shared/recipe.ts'
import { api, thumbUrl } from '../api.ts'
import { dateTime } from '../base/format.ts'
import { useAction } from '../base/hooks.ts'
import { PageBody } from '../base/Shell.tsx'
import { Button, Card, Empty, Notice } from '../base/ui.tsx'
import { isActive, STATUS_NAMES } from '../labels.ts'
import { Progress } from './Progress.tsx'
import { useQueue } from './useQueue.ts'

function Row({ work }: { work: Work }) {
  const failed = work.status === 'failed' || work.status === 'cancelled'
  return (
    <li className="grid grid-cols-[3.5rem_1fr] items-center gap-4 py-3">
      {work.status === 'done'
        ? <img src={thumbUrl(work.id)} alt="" loading="lazy" className="size-14 rounded-xl object-cover" />
        : <span className={`kanvas-kosong size-14 rounded-xl ${isActive(work) ? 'dikerjakan' : ''}`} />}
      <div className="grid min-w-0 gap-1">
        <p className="break-words">
          {work.status === 'done' ? <a href={`#/karya/${work.id}`} className="font-semibold underline-offset-4 hover:underline">{work.title}</a> : <b className="font-semibold">{work.title}</b>}
          <span className="block text-sm text-muted">
            {KIND_NAMES[work.kind]} {STYLE_NAMES[work.style]} · {work.credits} kredit · {dateTime(work.created_at)}
          </span>
        </p>
        {isActive(work) && <Progress work={work} />}
        {failed && <p className="text-sm text-danger">{STATUS_NAMES[work.status]}. {work.error} Kredit sudah kembali.</p>}
      </div>
    </li>
  )
}

export function QueuePage() {
  const { works, error, refresh } = useQueue()
  const action = useAction()
  const active = works.filter(isActive)
  const finished = works.filter((work) => !isActive(work))
  return (
    <PageBody title="Antrean">
      <Notice>{error || action.error}</Notice>
      <Card title="Sedang berjalan">
        {active.length ? <ul className="divide-y divide-line">{active.map((work) => <Row key={work.id} work={work} />)}</ul> : <Empty>Antrean Anda kosong.</Empty>}
      </Card>
      <Card
        title="Terakhir selesai"
        action={finished.some(({ status }) => status !== 'done') && (
          <Button variant="quiet" disabled={action.busy} onClick={() => action.run(() => api.clearHistory().then(refresh))}>Bersihkan yang gagal dan batal</Button>
        )}
      >
        {finished.length ? <ul className="divide-y divide-line">{finished.map((work) => <Row key={work.id} work={work} />)}</ul> : <Empty>Belum ada yang selesai.</Empty>}
      </Card>
    </PageBody>
  )
}
