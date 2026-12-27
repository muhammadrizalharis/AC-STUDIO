import { useState, type FormEvent } from 'react'
import type { UserCredits } from '../../../shared/api.ts'
import type { User } from '../../../shared/base.ts'
import { api } from '../api.ts'
import { Audit } from '../base/Audit.tsx'
import { count } from '../base/format.ts'
import { useAction, useData } from '../base/hooks.ts'
import { PageBody } from '../base/Shell.tsx'
import { Button, Card, Input, Meter, Notice } from '../base/ui.tsx'
import { Users } from '../base/Users.tsx'
import { fileSize } from '../labels.ts'

function Report() {
  const { data, error } = useData(api.report)
  if (!data) return <Notice>{error}</Notice>
  const figures = [
    ['Menunggu', count(data.queued)], ['Dikerjakan', count(data.running)], ['Karya', count(data.works)], ['Isi berkas', fileSize(data.bytes)],
  ]
  return (
    <div className="grid gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {figures.map(([name, value]) => (
          <div key={name} className="flex flex-col-reverse rounded-2xl bg-raised p-3"><dt className="text-xs text-muted">{name}</dt><dd className="judul text-2xl">{value}</dd></div>
        ))}
      </dl>
      {data.mismatched.length
        ? <Notice>Buku besar tidak cocok pada kiriman nomor {data.mismatched.join(', ')}.</Notice>
        : <Notice tone="success">Buku besar cocok: {count(data.ledger_rows)} baris sudah diperiksa.</Notice>}
    </div>
  )
}

function Allowance({ row, onChanged }: { row: UserCredits; onChanged: () => Promise<void> }) {
  const [daily, setDaily] = useState(String(row.daily))
  const { busy, error, run } = useAction()
  const save = (value: number | null) => run(() => api.setAllowance(row.id, value).then(onChanged))
  return (
    <li className="grid gap-2 py-3">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void save(Number(daily)) }}>
        <div className="grid min-w-40 flex-1 gap-1.5">
          <p className="break-words">{row.name} <span className="text-sm text-muted">{row.username}</span></p>
          <Meter label={`Pemakaian ${row.username}`} value={row.used} max={row.daily} />
          <p className="text-sm text-muted">{row.used} dari {row.daily} terpakai · {row.custom ? 'jatah khusus' : 'jatah bawaan'}</p>
        </div>
        <div className="w-32"><Input label={`Jatah ${row.username}`} type="number" min={0} max={100_000} required value={daily} onChange={(event) => setDaily(event.target.value)} /></div>
        <Button type="submit" variant="quiet" disabled={busy}>Atur</Button>
        {row.custom && <Button variant="plain" disabled={busy} onClick={() => save(null)}>Pakai bawaan</Button>}
      </form>
      <Notice>{error}</Notice>
    </li>
  )
}

function Allowances() {
  const { data, error, reload } = useData(api.allowances)
  const action = useAction()
  function saveDefault(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void action.run(() => api.setDefaultAllowance(Number(new FormData(event.currentTarget).get('daily'))).then(reload))
  }
  if (!data) return <Notice>{error}</Notice>
  return (
    <>
      <form className="flex flex-wrap items-end gap-3" onSubmit={saveDefault}>
        <div className="w-44"><Input label="Jatah bawaan per hari" name="daily" type="number" min={0} max={100_000} required defaultValue={data.daily} /></div>
        <Button type="submit" variant="quiet" disabled={action.busy}>Simpan jatah bawaan</Button>
      </form>
      <Notice>{action.error}</Notice>
      <ul className="mt-2 divide-y divide-line">
        {data.users.map((row) => <Allowance key={`${row.id}:${row.daily}`} row={row} onChanged={reload} />)}
      </ul>
    </>
  )
}

export function Admin({ me }: { me: User }) {
  return (
    <PageBody title="Admin">
      <Card title="Keadaan studio"><Report /></Card>
      <Card title="Jatah kredit"><Allowances /></Card>
      <Card title="Pengguna"><Users me={me} /></Card>
      <Card title="Catatan audit"><Audit /></Card>
    </PageBody>
  )
}
