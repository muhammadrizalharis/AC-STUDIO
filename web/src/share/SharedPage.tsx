import { useCallback, type ReactNode } from 'react'
import { KIND_NAMES, STYLE_NAMES } from '../../../shared/recipe.ts'
import { api } from '../api.ts'
import { useData } from '../base/hooks.ts'
import { Notice } from '../base/ui.tsx'
import { WorkMedia } from '../studio/WorkMedia.tsx'

/** Halaman untuk pemegang tautan. Bisa dibuka tanpa akun. */
export function SharedPage({ token, brand }: { token: string; brand: ReactNode }) {
  const { data: work, error } = useData(useCallback(() => api.shared(token), [token]))
  const address = (part: string) => `/api/shared/${part}?token=${encodeURIComponent(token)}`
  return (
    <div className="grid min-h-dvh grid-rows-[auto_auto_1fr_auto]">
      <div className="garis-warna" />
      <header className="flex items-center gap-3 px-5 py-4 text-lg font-semibold">{brand}</header>
      <main className="mx-auto grid w-full max-w-4xl content-center gap-4 px-4 py-4">
        <Notice>{error}</Notice>
        {work && (
          <>
            <WorkMedia work={work} file={address('file')} thumb={address('thumb')} />
            <div className="text-center">
              <h1 className="text-3xl font-semibold break-words">{work.title}</h1>
              <p className="text-sm text-muted">{KIND_NAMES[work.kind]} {STYLE_NAMES[work.style]}</p>
            </div>
          </>
        )}
      </main>
      <footer className="px-5 py-4 text-center text-xs text-muted">Dibuat dengan rumus di AC-STUDIO, bukan oleh model AI.</footer>
    </div>
  )
}
