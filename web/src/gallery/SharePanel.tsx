import { useState } from 'react'
import type { Work } from '../../../shared/api.ts'
import { api } from '../api.ts'
import { useAction } from '../base/hooks.ts'
import { Icon } from '../base/icons.tsx'
import { Button, Card, Input, Notice } from '../base/ui.tsx'

/** Buat dan cabut tautan bagikan. Tautannya hanya bisa dilihat sekali, saat dibuat. */
export function SharePanel({ work, onChanged }: { work: Work; onChanged: () => Promise<void> }) {
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)
  const { busy, error, run } = useAction()

  const create = () => run(async () => {
    const { token } = await api.share(work.id)
    setLink(`${location.origin}/#/lihat/${token}`)
    setCopied(false)
    await onChanged()
  })
  const revoke = () => run(async () => {
    await api.unshare(work.id)
    setLink('')
    await onChanged()
  })

  return (
    <Card title="Bagikan">
      <div className="grid gap-3">
        <p className="text-sm text-muted">
          Siapa pun yang memegang tautannya bisa melihat dan mengunduh karya ini beserta <b className="text-text">judulnya</b>. Nama Anda, teks, dan proyeknya tidak ikut.
        </p>
        {link && (
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1"><Input label="Tautan, hanya tampil sekali" readOnly value={link} onFocus={(event) => event.target.select()} /></div>
            <Button variant="quiet" onClick={() => run(() => navigator.clipboard.writeText(link).then(() => setCopied(true)))}><Icon name="copy" />Salin</Button>
          </div>
        )}
        <Notice tone="success">{copied && 'Tautan disalin.'}</Notice>
        {work.shared && !link && <p className="text-sm">Ada tautan yang masih berlaku. Membuat yang baru mematikan yang lama.</p>}
        <Notice>{error}</Notice>
        <div className="flex flex-wrap gap-2">
          <Button variant="quiet" disabled={busy} onClick={create}><Icon name="link" />{work.shared ? 'Buat tautan baru' : 'Buat tautan'}</Button>
          {work.shared && <Button variant="danger" disabled={busy} onClick={revoke}>Cabut tautan</Button>}
        </div>
      </div>
    </Card>
  )
}
