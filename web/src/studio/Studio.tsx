import { useRef, useState } from 'react'
import type { Work } from '../../../shared/api.ts'
import { api, fileUrl, thumbUrl } from '../api.ts'
import { useAction, useData } from '../base/hooks.ts'
import { Icon } from '../base/icons.tsx'
import { Button, buttonClass, Notice } from '../base/ui.tsx'
import { isActive } from '../labels.ts'
import { Composer } from './Composer.tsx'
import { Progress } from './Progress.tsx'
import { useQueue } from './useQueue.ts'
import { WorkMedia } from './WorkMedia.tsx'

function Stage({ work, onSent }: { work: Work | undefined; onSent: (work: Work) => void }) {
  const { refresh } = useQueue()
  const { busy, error, run } = useAction()
  if (!work) {
    return (
      <div className="kanvas-kosong grid min-h-72 place-items-center rounded-2xl p-6 text-center text-muted">
        <p>Karya pertama Anda akan muncul di sini.<br />Isi teks suasana, pilih gaya, lalu tekan Buat.</p>
      </div>
    )
  }
  if (isActive(work)) {
    return (
      <div className="grid gap-4">
        <div className="kanvas-kosong dikerjakan aspect-[3/2] rounded-2xl" />
        <Progress work={work} />
      </div>
    )
  }
  return (
    <div className="grid gap-4">
      {work.status === 'done'
        ? <WorkMedia key={work.id} work={work} file={fileUrl(work.id)} thumb={thumbUrl(work.id)} />
        : <Notice>{work.error ?? 'Karya ini dibatalkan.'} Kreditnya sudah kembali.</Notice>}
      <Notice>{error}</Notice>
      {work.status === 'done' && (
        <div className="flex flex-wrap items-center gap-2">
          <a href={`#/karya/${work.id}`} className={buttonClass('quiet')}>Buka {work.title}</a>
          <Button
            variant="quiet" disabled={busy}
            onClick={() => run(async () => {
              onSent((await api.variations(work.id, 1))[0]!)
              await refresh()
            })}
          >
            <Icon name="dice" />Buat variasi
          </Button>
          <a href={`${fileUrl(work.id)}?download=true`} download className={buttonClass('quiet')}><Icon name="download" />Unduh</a>
        </div>
      )}
    </div>
  )
}

export function Studio() {
  const { works, error } = useQueue()
  const [chosen, setChosen] = useState<number>()
  const { data: projects } = useData(api.projects)
  const shown = works.find(({ id }) => id === chosen) ?? works[0]
  const results = useRef<HTMLElement>(null)
  const choose = (work: Work) => setChosen(work.id)
  const done = works.filter(({ status }) => status === 'done').slice(0, 8)

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[26rem_1fr] lg:px-8">
      <h1 className="text-3xl font-semibold lg:col-span-2">Studio</h1>
      <Composer
        projects={projects ?? []}
        onSent={(work) => {
          choose(work)
          // Di layar sempit hasilnya ada di bawah formulir yang panjang.
          if (matchMedia('(max-width: 1023px)').matches) results.current?.scrollIntoView()
        }}
      />
      <section ref={results} aria-label="Hasil" className="grid min-w-0 gap-5 self-start lg:sticky lg:top-6">
        <Notice>{error}</Notice>
        <Stage work={shown} onSent={choose} />
        {done.length > 1 && (
          <ul aria-label="Baru jadi" className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {done.map((work) => (
              <li key={work.id}>
                <button
                  type="button" aria-label={`Lihat ${work.title}`} aria-pressed={work.id === shown?.id} onClick={() => choose(work)}
                  className="block w-full cursor-pointer overflow-hidden rounded-xl border-2 border-transparent aria-pressed:border-brand"
                >
                  <img src={thumbUrl(work.id)} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
