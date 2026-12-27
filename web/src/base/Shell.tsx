import { useEffect, useState, type ReactNode } from 'react'
import type { User } from '../../../shared/base.ts'
import { Icon, type IconName } from './icons.tsx'
import { useTheme } from './theme.ts'
import { Modal } from './ui.tsx'

export interface Page {
  route: string
  label: string
  icon: IconName
  adminOnly?: boolean
  /** Angka kecil di sudut ikon, misalnya jumlah yang sedang dikerjakan. */
  badge?: number
}

interface Props {
  brand: ReactNode
  /** Empat yang pertama tampil di bilah bawah layar sempit. Sisanya ada di menu Lainnya. */
  pages: Page[]
  user: User
  route: string
  onLogout: () => void
  children: ReactNode
}

const ITEM = 'relative grid cursor-pointer justify-items-center gap-1 rounded-2xl px-1 py-2 text-xs text-muted hover:bg-raised hover:text-text aria-[current]:bg-raised aria-[current]:font-semibold aria-[current]:text-brand'

function PageLink({ page, route }: { page: Page; route: string }) {
  return (
    <a href={`#/${page.route}`} aria-current={route === page.route ? 'page' : undefined} className={ITEM}>
      <Icon name={page.icon} className="size-5" />
      {page.label}
      {!!page.badge && (
        <span aria-hidden="true" className="absolute top-1 right-3 grid size-4 place-items-center rounded-full bg-accent text-[0.625rem] font-bold text-ink">{page.badge}</span>
      )}
    </a>
  )
}

/** Kerangka halaman: rel alat di kiri untuk layar lebar, bilah bawah untuk layar sempit. */
export function Shell({ brand, pages, user, route, onLogout, children }: Props) {
  const [open, setOpen] = useState(false)
  const [light, toggleTheme] = useTheme()
  const key = location.hash
  useEffect(() => setOpen(false), [key])
  const visible = pages.filter((page) => !page.adminOnly || user.role === 'admin')

  const tools = (
    <>
      <button type="button" className={ITEM} aria-label={light ? 'Pakai tema gelap' : 'Pakai tema terang'} onClick={toggleTheme}>
        <Icon name={light ? 'moon' : 'sun'} className="size-5" />
        Tema
      </button>
      <button type="button" className={ITEM} title={user.name} onClick={onLogout}>
        <Icon name="exit" className="size-5" />
        Keluar
      </button>
    </>
  )

  return (
    <div className="flex h-dvh flex-col lg:grid lg:grid-cols-[6rem_1fr]">
      <aside className="hidden min-h-0 flex-col gap-1 overflow-y-auto bg-panel p-2 lg:flex">
        <a href="#/" className="mx-auto my-2">{brand}</a>
        <nav aria-label="Menu utama" className="grid gap-1">
          {visible.map((page) => <PageLink key={page.route} page={page} route={route} />)}
        </nav>
        <div className="mt-auto grid gap-1">{tools}</div>
      </aside>
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="garis-warna" />
        {children}
      </main>
      <nav aria-label="Menu bawah" className="grid grid-cols-5 gap-1 bg-panel p-1 lg:hidden">
        {visible.slice(0, 4).map((page) => <PageLink key={page.route} page={page} route={route} />)}
        <button type="button" className={ITEM} aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <Icon name="more" className="size-5" />
          Lainnya
        </button>
      </nav>
      {open && (
        <Modal title="Menu lainnya" onClose={() => setOpen(false)} className="mx-auto mt-auto mb-4">
          <nav aria-label="Menu lainnya" className="grid grid-cols-3 gap-2 p-4">
            {visible.slice(4).map((page) => <PageLink key={page.route} page={page} route={route} />)}
            {tools}
          </nav>
        </Modal>
      )}
    </div>
  )
}

/** Halaman biasa dengan judul. */
export function PageBody({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-5xl gap-5 px-4 py-6 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">{title}</h1>
        {action}
      </div>
      {children}
    </div>
  )
}
