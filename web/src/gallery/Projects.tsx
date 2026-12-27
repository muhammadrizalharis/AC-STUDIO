import { useState, type FormEvent } from 'react'
import type { Project } from '../../../shared/api.ts'
import { api } from '../api.ts'
import { useAction } from '../base/hooks.ts'
import { Button, Card, Confirm, Input, Notice } from '../base/ui.tsx'

/** Buat, ganti nama, dan hapus proyek. */
export function Projects({ projects, onChanged }: { projects: Project[]; onChanged: () => Promise<void> }) {
  const [removing, setRemoving] = useState<Project>()
  const { busy, error, run } = useAction()

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (await run(() => api.createProject(String(new FormData(form).get('name'))).then(onChanged))) form.reset()
  }

  function rename(event: FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault()
    void run(() => api.renameProject(id, String(new FormData(event.currentTarget).get('name'))).then(onChanged))
  }

  return (
    <Card title="Proyek">
      <form className="flex max-w-md items-end gap-2" onSubmit={create}>
        <div className="min-w-0 flex-1"><Input label="Proyek baru" name="name" maxLength={60} required /></div>
        <Button type="submit" disabled={busy}>Tambah</Button>
      </form>
      <div className="mt-3"><Notice>{error}</Notice></div>
      <ul className="divide-y divide-line">
        {projects.map((project) => (
          <li key={project.id} className="py-3">
            <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => rename(event, project.id)}>
              <div className="min-w-44 flex-1"><Input label={`Nama proyek (${project.works} karya)`} name="name" defaultValue={project.name} maxLength={60} required /></div>
              <Button type="submit" variant="quiet" disabled={busy}>Simpan<span className="sr-only"> {project.name}</span></Button>
              <Button variant="plain" onClick={() => setRemoving(project)}>Hapus<span className="sr-only"> {project.name}</span></Button>
            </form>
          </li>
        ))}
      </ul>
      {removing && (
        <Confirm
          title={`Hapus proyek ${removing.name}?`}
          action="Hapus proyek"
          busy={busy}
          onClose={() => setRemoving(undefined)}
          onConfirm={async () => {
            await run(() => api.removeProject(removing.id).then(onChanged))
            setRemoving(undefined)
          }}
        >
          Karya di dalamnya tetap ada di galeri.
        </Confirm>
      )}
    </Card>
  )
}
