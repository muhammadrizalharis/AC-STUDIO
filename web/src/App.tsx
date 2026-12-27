import { useEffect, useState } from 'react'
import type { User } from '../../shared/base.ts'
import { PICTURE_STYLES, STYLE_NAMES } from '../../shared/recipe.ts'
import { Account } from './base/Account.tsx'
import { ApiError, baseApi } from './base/api.ts'
import { useRoute } from './base/hooks.ts'
import { Login } from './base/Login.tsx'
import { PageBody, Shell, type Page } from './base/Shell.tsx'
import { Notice } from './base/ui.tsx'
import { GalleryPage } from './gallery/GalleryPage.tsx'
import { WorkPage } from './gallery/WorkPage.tsx'
import { isActive } from './labels.ts'
import { Admin } from './pages/Admin.tsx'
import { CreditsPage } from './pages/Credits.tsx'
import { Help } from './pages/Help.tsx'
import { SharedPage } from './share/SharedPage.tsx'
import { SharesPage } from './share/SharesPage.tsx'
import { QueuePage } from './studio/QueuePage.tsx'
import { Studio } from './studio/Studio.tsx'
import { QueueContext, useQueueState } from './studio/useQueue.ts'

const PAGES: Page[] = [
  { route: '', label: 'Studio', icon: 'brush' },
  { route: 'antrean', label: 'Antrean', icon: 'queue' },
  { route: 'galeri', label: 'Galeri', icon: 'grid' },
  { route: 'kredit', label: 'Kredit', icon: 'coin' },
  { route: 'bagikan', label: 'Bagikan', icon: 'link' },
  { route: 'admin', label: 'Admin', icon: 'shield', adminOnly: true },
  { route: 'akun', label: 'Akun', icon: 'user' },
  { route: 'bantuan', label: 'Bantuan', icon: 'help' },
]

const LOGO = <img src="/logo.svg" alt="AC-STUDIO" className="size-12" />
const BRAND = <><img src="/logo.svg" alt="" className="size-10" /><span className="judul">AC-STUDIO</span></>

const SAMPLES = (
  <div className="grid h-full grid-cols-2 grid-rows-2">
    {PICTURE_STYLES.map((style) => (
      <figure key={style} className="relative min-h-0">
        <img src={`/gaya/${style}.png`} alt="" className="absolute size-full object-cover" />
        <figcaption className="absolute bottom-3 left-3 rounded-full bg-panel px-3 py-1 text-xs">{STYLE_NAMES[style]}</figcaption>
      </figure>
    ))}
  </div>
)

/** Muat ulang halamannya, supaya tidak ada data orang sebelumnya yang tertinggal di memori. */
function leave() {
  sessionStorage.clear()
  location.hash = '/'
  location.reload()
}

function Workspace({ user, route, item }: { user: User; route: string; item: string | undefined }) {
  const queue = useQueueState()
  const active = queue.works.filter(isActive).length
  const known = PAGES.map((page) => (page.route === 'antrean' ? { ...page, badge: active } : page))

  function page() {
    switch (route) {
      case '': return <Studio />
      case 'antrean': return <QueuePage />
      case 'galeri': return <GalleryPage />
      case 'karya': if (Number(item) > 0) return <WorkPage key={item} id={Number(item)} />; break
      case 'bagikan': return <SharesPage />
      case 'kredit': return <CreditsPage />
      case 'akun': return <Account user={user} data="Karya, proyek, tautan bagikan, dan buku besar kredit" onRemoved={leave} />
      case 'bantuan': return <Help />
      case 'admin': if (user.role === 'admin') return <Admin me={user} />
    }
    return <PageBody title="Tidak ditemukan"><Notice>Halaman ini tidak ada.</Notice></PageBody>
  }

  return (
    <QueueContext value={queue}>
      <Shell brand={LOGO} pages={known} user={user} route={route} onLogout={() => void baseApi.logout().catch(() => undefined).then(leave)}>
        {page()}
      </Shell>
    </QueueContext>
  )
}

export default function App() {
  const [route = '', item] = useRoute()
  // undefined: masih diperiksa; null: belum masuk
  const [user, setUser] = useState<User | null>()
  const [error, setError] = useState('')
  const visiting = route === 'lihat'

  useEffect(() => {
    if (visiting) return
    baseApi.me().then(setUser, (reason: ApiError) => (reason.status === 401 ? setUser(null) : setError(reason.message)))
  }, [visiting])

  if (visiting) return <SharedPage token={item ?? ''} brand={BRAND} />
  if (error) return <Notice>{error}</Notice>
  if (user === undefined) return null
  if (user === null) return <Login brand={BRAND} tagline="Gambar, animasi, dan audio dari rumus, di komputer Anda sendiri." aside={SAMPLES} onSignedIn={setUser} />
  return <Workspace user={user} route={route} item={item} />
}
