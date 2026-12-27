import { useState, type FormEvent, type ReactNode } from 'react'
import type { User } from '../../../shared/base.ts'
import { baseApi } from './api.ts'
import { useAction, useData } from './hooks.ts'
import { Button, Card, Input, Notice } from './ui.tsx'

interface Props {
  brand: ReactNode
  tagline: string
  /** Hiasan di samping formulir, hanya di layar lebar. */
  aside: ReactNode
  onSignedIn: (user: User) => void
}

export function Login({ brand, tagline, aside, onSignedIn }: Props) {
  const [registering, setRegistering] = useState(false)
  const { data: config } = useData(baseApi.config)
  const { busy, error, run } = useAction()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '')
    const username = value('username').trim().toLowerCase()
    void run(async () => {
      onSignedIn(registering
        ? await baseApi.register(username, value('name'), value('password'))
        : await baseApi.login(username, value('password')))
    })
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_28rem]">
      <div className="hidden lg:block">{aside}</div>
      <main className="mx-auto grid w-full max-w-sm content-center gap-5 px-4 py-10">
        <div className="grid gap-2">
          <h1 className="flex items-center gap-3 text-3xl font-semibold">{brand}</h1>
          <p className="text-muted">{tagline}</p>
        </div>
        <Card title={registering ? 'Buat akun' : 'Masuk'}>
          <form className="grid gap-3" onSubmit={submit}>
            <Input label="Nama pengguna" name="username" autoComplete="username" autoCapitalize="none" required />
            {registering && <Input label="Nama lengkap" name="name" autoComplete="name" required />}
            <Input
              label={registering ? 'Kata sandi (minimal 10 huruf)' : 'Kata sandi'}
              name="password"
              type="password"
              autoComplete={registering ? 'new-password' : 'current-password'}
              minLength={registering ? 10 : undefined}
              required
            />
            <Notice>{error}</Notice>
            <Button type="submit" disabled={busy}>{registering ? 'Daftar' : 'Masuk'}</Button>
          </form>
        </Card>
        {config?.allow_registration && (
          <Button variant="quiet" onClick={() => setRegistering(!registering)}>
            {registering ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}
          </Button>
        )}
      </main>
    </div>
  )
}
