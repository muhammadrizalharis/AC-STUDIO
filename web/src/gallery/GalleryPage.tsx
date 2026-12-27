import { useEffect, useRef, useState } from 'react'
import type { Work } from '../../../shared/api.ts'
import { KIND_NAMES, KINDS, type Kind } from '../../../shared/recipe.ts'
import { api, thumbUrl, type GallerySearch } from '../api.ts'
import { useAction, useData } from '../base/hooks.ts'
import { Icon } from '../base/icons.tsx'
import { PageBody } from '../base/Shell.tsx'
import { Button, Checkbox, Empty, Input, Notice, Select } from '../base/ui.tsx'
import { Projects } from './Projects.tsx'

const EVERYTHING: GallerySearch = { text: '', kind: '', project: '', starred: false }

function Tile({ work }: { work: Work }) {
  return (
    <li>
      <a href={`#/karya/${work.id}`} className="group block overflow-hidden rounded-2xl bg-panel">
        <img src={thumbUrl(work.id)} alt="" loading="lazy" className="aspect-square w-full object-cover group-hover:brightness-110" />
        <span className="flex items-center gap-1.5 px-3 pt-2 text-sm font-semibold">
          <span className="min-w-0 flex-1 truncate">{work.title}</span>
          {work.starred && <><Icon name="star" className="size-4 fill-accent text-accent" /><span className="sr-only">bertanda bintang</span></>}
          {work.shared && <><Icon name="link" className="size-4 text-muted" /><span className="sr-only">dibagikan</span></>}
        </span>
        <span className="block px-3 pb-2.5 text-xs text-muted">{KIND_NAMES[work.kind]}</span>
      </a>
    </li>
  )
}

export function GalleryPage() {
  const [search, setSearch] = useState(EVERYTHING)
  const [works, setWorks] = useState<Work[]>()
  const [more, setMore] = useState(false)
  const { error, busy, run } = useAction()
  const projects = useData(api.projects)
  const latest = useRef(search)
  const change = (part: Partial<GallerySearch>) => setSearch((current) => ({ ...current, ...part }))

  useEffect(() => {
    let current = true
    latest.current = search
    // Ditunda sebentar supaya tidak mencari di tiap ketikan.
    const timer = setTimeout(() => void run(async () => {
      const page = await api.works(search)
      if (!current) return
      setWorks(page.works)
      setMore(page.more)
    }), search.text ? 250 : 0)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [search, run])

  const loadMore = () => run(async () => {
    const page = await api.works(search, works!.at(-1)!.id)
    // Pencariannya sudah diganti selagi menunggu.
    if (latest.current !== search) return
    setWorks([...works!, ...page.works])
    setMore(page.more)
  })

  return (
    <PageBody title="Galeri">
      <form role="search" className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]" onSubmit={(event) => event.preventDefault()}>
        <div className="max-sm:col-span-2"><Input label="Cari judul atau teks" type="search" maxLength={100} value={search.text} onChange={(event) => change({ text: event.target.value })} /></div>
        <Select label="Jenis" value={search.kind} onChange={(event) => change({ kind: event.target.value as Kind | '' })}>
          <option value="">Semua</option>
          {KINDS.map((kind) => <option key={kind} value={kind}>{KIND_NAMES[kind]}</option>)}
        </Select>
        <Select label="Proyek" value={search.project} onChange={(event) => change({ project: event.target.value })}>
          <option value="">Semua</option>
          {projects.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Select>
        <Checkbox label="Bertanda" checked={search.starred} onChange={(event) => change({ starred: event.target.checked })} />
      </form>
      <Notice>{error || projects.error}</Notice>
      {works?.length === 0 && <Empty>{Object.values(search).some(Boolean) ? 'Tidak ada karya yang cocok.' : 'Belum ada karya. Buat yang pertama di Studio.'}</Empty>}
      {!!works?.length && (
        <ul aria-label="Karya" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {works.map((work) => <Tile key={work.id} work={work} />)}
        </ul>
      )}
      {more && <Button variant="quiet" className="justify-self-center" disabled={busy} onClick={loadMore}>Tampilkan lagi</Button>}
      <Projects
        projects={projects.data ?? []}
        onChanged={async () => {
          await projects.reload()
          change({ project: '' })
        }}
      />
    </PageBody>
  )
}
