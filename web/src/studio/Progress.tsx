import type { Work } from '../../../shared/api.ts'
import { api } from '../api.ts'
import { useAction } from '../base/hooks.ts'
import { Button, Meter, Notice } from '../base/ui.tsx'
import { STATUS_NAMES } from '../labels.ts'
import { useQueue } from './useQueue.ts'

/** Kemajuan sebuah karya beserta tombol batalnya. */
export function Progress({ work }: { work: Work }) {
  const { refresh } = useQueue()
  const { busy, error, run } = useAction()
  const percent = Math.round(work.progress * 100)
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span>{STATUS_NAMES[work.status]}{work.status === 'running' && ` · ${percent}%`}</span>
        <Button variant="quiet" disabled={busy} onClick={() => run(() => api.cancel(work.id).finally(refresh))}>
          Batalkan<span className="sr-only"> {work.title}</span>
        </Button>
      </div>
      <Meter label={`Kemajuan ${work.title}`} value={percent} max={100} />
      <Notice>{error}</Notice>
    </div>
  )
}
