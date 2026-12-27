import { useCallback, useState, type FormEvent } from 'react'
import type { Work } from '../../../shared/api.ts'
import { KIND_NAMES, price, STYLE_NAMES } from '../../../shared/recipe.ts'
import { api, fileUrl, thumbUrl } from '../api.ts'
import { dateTime } from '../base/format.ts'
import { useAction, useData } from '../base/hooks.ts'
import { Icon } from '../base/icons.tsx'
import { PageBody } from '../base/Shell.tsx'
import { Button, buttonClass, Card, Confirm, Input, Notice, Select } from '../base/ui.tsx'
import { fileSize, isActive, RATIO_NAMES, SIZE_NAMES } from '../labels.ts'
import { saveDraft } from '../studio/draft.ts'
import { MoodStrip } from '../studio/MoodStrip.tsx'
import { useQueue } from '../studio/useQueue.ts'
import { WorkMedia } from '../studio/WorkMedia.tsx'
import { SharePanel } from './SharePanel.tsx'

function RecipeTable({ work }: { work: Work }) {
  const rows: [string, string][] = [
    ['Jenis', `${KIND_NAMES[work.kind]} ${STYLE_NAMES[work.style]}`],
    ['Teks', work.text || 'tanpa teks'],
    ['Benih', String(work.seed)],
    ['Kerapatan', `${work.detail} dari 10`],
    ...(work.kind === 'audio' ? [] : [['Ukuran', `${SIZE_NAMES[work.size]}, ${RATIO_NAMES[work.ratio]}, ${work.width} × ${work.height} piksel`] as [string, string]]),
    ...(work.seconds ? [['Lama', `${work.seconds} detik`] as [string, string]] : []),
    ['Berkas', fileSize(work.bytes)],
    ['Dibuat', dateTime(work.created_at)],
  ]
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
      {rows.map(([name, value]) => (
        <div key={name} className="contents">
          <dt className="text-muted">{name}</dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Details({ work, onChanged }: { work: Work; onChanged: () => Promise<void> }) {
  const { data: projects } = useData(api.projects)
  const { refresh } = useQueue()
  const { busy, error, run } = useAction()
  const [count, setCount] = useState(2)
  const [removing, setRemoving] = useState(false)
  const change = (part: Partial<Work>) => run(() => api.update({ ...work, ...part }).then(onChanged))

  function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void change({ title: String(new FormData(event.currentTarget).get('title')) })
  }

  return (
    <>
      <Card>
        <div className="grid gap-3">
          <form className="flex items-end gap-2" onSubmit={rename}>
            <div className="min-w-0 flex-1"><Input label="Judul" name="title" defaultValue={work.title} maxLength={80} required /></div>
            <Button type="submit" variant="quiet" disabled={busy}>Simpan</Button>
          </form>
          <Select label="Proyek" value={work.project_id ?? ''} disabled={busy} onChange={(event) => change({ project_id: Number(event.target.value) || null })}>
            <option value="">Tanpa proyek</option>
            {projects?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select>
          <div className="flex flex-wrap gap-2">
            <Button variant="quiet" aria-pressed={work.starred} disabled={busy} onClick={() => change({ starred: !work.starred })}>
              <Icon name="star" className={`size-4 ${work.starred ? 'fill-accent text-accent' : ''}`} />{work.starred ? 'Lepas tanda' : 'Tandai'}
            </Button>
            <a href={`${fileUrl(work.id)}?download=true`} download className={buttonClass('quiet')}><Icon name="download" />Unduh</a>
            <Button variant="danger" onClick={() => setRemoving(true)}><Icon name="trash" />Hapus</Button>
          </div>
          <Notice>{error}</Notice>
        </div>
      </Card>
      <Card title="Resep" action={<a href="#/" className={buttonClass('quiet')} onClick={() => saveDraft(work)}>Pakai di Studio</a>}>
        <div className="grid gap-3">
          <MoodStrip text={work.text} seed={work.seed} />
          <RecipeTable work={work} />
          <div className="flex items-end gap-2 border-t border-line pt-3">
            <div className="w-28">
              <Select label="Jumlah variasi" value={count} onChange={(event) => setCount(Number(event.target.value))}>
                {[1, 2, 3, 4].map((value) => <option key={value}>{value}</option>)}
              </Select>
            </div>
            <Button
              disabled={busy}
              onClick={() => run(async () => {
                await api.variations(work.id, count)
                await refresh()
                location.hash = '/antrean'
              })}
            >
              <Icon name="dice" />Buat variasi · {count * price(work)} kredit
            </Button>
          </div>
        </div>
      </Card>
      <SharePanel work={work} onChanged={onChanged} />
      {removing && (
        <Confirm
          title={`Hapus ${work.title}?`}
          action="Hapus karya"
          busy={busy}
          onClose={() => setRemoving(false)}
          onConfirm={async () => {
            if (await run(() => api.remove(work.id).then(refresh))) location.hash = '/galeri'
            else setRemoving(false)
          }}
        >
          Berkas dan tautan bagikannya ikut hilang. Kreditnya tidak kembali.
        </Confirm>
      )}
    </>
  )
}

export function WorkPage({ id }: { id: number }) {
  const { data: work, error, reload } = useData(useCallback(() => api.work(id), [id]))
  if (!work) return error ? <PageBody title="Karya"><Notice>{error}</Notice></PageBody> : null
  if (work.status !== 'done') {
    return (
      <PageBody title={work.title}>
        <Notice>{isActive(work) ? 'Karya ini belum jadi. Lihat kemajuannya di Antrean.' : 'Karya ini tidak jadi.'}</Notice>
      </PageBody>
    )
  }
  return (
    <PageBody title={work.title} action={<a href="#/galeri" className={buttonClass('quiet')}>Ke galeri</a>}>
      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <WorkMedia work={work} file={fileUrl(work.id)} thumb={thumbUrl(work.id)} />
        <div className="grid min-w-0 gap-5"><Details work={work} onChanged={reload} /></div>
      </div>
    </PageBody>
  )
}
