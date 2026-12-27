import { useState } from 'react'
import type { SharedWork } from '../../../shared/api.ts'
import { Button } from '../base/ui.tsx'
import { describe } from '../labels.ts'

/** Karya ukuran penuh. Animasi bisa dijeda, dan tidak bergerak sendiri bila peramban diminta mengurangi gerak. */
export function WorkMedia({ work, file, thumb }: { work: SharedWork; file: string; thumb: string }) {
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const label = describe(work)
  if (work.kind === 'audio') {
    return (
      <figure className="grid gap-3">
        <img src={thumb} alt={`Gelombang suara ${label}`} className="max-h-[50dvh] w-full rounded-2xl object-cover" />
        <audio controls preload="metadata" src={file} aria-label={label} className="w-full" />
      </figure>
    )
  }
  const moving = work.kind === 'animation'
  return (
    <figure className="grid justify-items-center gap-3">
      <img
        src={moving && !playing ? thumb : file} alt={label} width={work.width} height={work.height}
        className={`h-auto max-h-[70dvh] w-auto max-w-full rounded-2xl ${moving ? 'min-w-[min(100%,24rem)]' : ''}`}
      />
      {moving && <Button variant="quiet" onClick={() => setPlaying(!playing)}>{playing ? 'Jeda animasi' : 'Putar animasi'}</Button>}
    </figure>
  )
}
