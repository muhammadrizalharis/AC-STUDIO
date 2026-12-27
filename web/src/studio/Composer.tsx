import { useEffect, useState, type FormEvent } from 'react'
import type { Project, Work } from '../../../shared/api.ts'
import {
  KIND_NAMES, KINDS, MAX_SEED, MAX_TEXT, price, RATIOS, SECONDS, SIZES, STYLE_NAMES, stylesOf, type Kind, type Ratio, type Recipe, type Size,
} from '../../../shared/recipe.ts'
import { api } from '../api.ts'
import { useAction } from '../base/hooks.ts'
import { Icon } from '../base/icons.tsx'
import { Button, Input, Notice, Select, Slider, TextArea } from '../base/ui.tsx'
import { RATIO_NAMES, SIZE_NAMES, STYLE_HINTS } from '../labels.ts'
import { loadDraft, randomSeed, saveDraft } from './draft.ts'
import { MoodStrip } from './MoodStrip.tsx'
import { useQueue } from './useQueue.ts'

const CHOICE = 'cursor-pointer has-checked:bg-raised has-checked:text-text has-focus-visible:outline-2 has-focus-visible:outline-accent'

export function Composer({ projects, onSent }: { projects: Project[]; onSent: (work: Work) => void }) {
  const [recipe, setRecipe] = useState(loadDraft)
  const [project, setProject] = useState('')
  const { credits, refresh } = useQueue()
  const { busy, error, run } = useAction()
  const { kind, style, text, seed, ratio, size, detail, seconds } = recipe
  const left = credits ? credits.daily - credits.used : null
  const cost = price(recipe)

  useEffect(() => saveDraft(recipe), [recipe])
  const change = (part: Partial<Recipe>) => setRecipe((current) => ({ ...current, ...part }))

  function changeKind(next: Kind) {
    const styles = stylesOf(next)
    change({ kind: next, style: styles.includes(style) ? style : styles[0], seconds: SECONDS[next].usual })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      onSent(await api.make(recipe, project ? Number(project) : null))
      // Benih berikutnya sudah siap, supaya menekan Buat lagi menghasilkan karya yang berbeda.
      change({ seed: randomSeed() })
      await refresh()
    })
  }

  return (
    <form className="grid gap-4 rounded-3xl bg-panel p-5" onSubmit={submit}>
      <fieldset className="grid grid-cols-3 gap-1 rounded-2xl bg-ink p-1">
        <legend className="sr-only">Jenis karya</legend>
        {KINDS.map((option) => (
          <label key={option} className={`${CHOICE} rounded-xl px-2 py-2 text-center text-sm text-muted has-checked:font-semibold`}>
            <input type="radio" name="kind" className="sr-only" checked={kind === option} onChange={() => changeKind(option)} />
            {KIND_NAMES[option]}
          </label>
        ))}
      </fieldset>

      <TextArea label="Teks suasana" rows={2} maxLength={MAX_TEXT} placeholder="Misalnya: senja di laut yang tenang" value={text} onChange={(event) => change({ text: event.target.value })} />
      <MoodStrip text={text} seed={seed} />

      <fieldset>
        <legend className="mb-1.5 text-sm text-muted">Gaya</legend>
        <div className="grid gap-2 min-[25rem]:grid-cols-2">
          {stylesOf(kind).map((option) => (
            <label key={option} className={`${CHOICE} flex items-center gap-2.5 overflow-hidden rounded-2xl border-2 border-line pr-2 text-sm has-checked:border-brand`}>
              <input type="radio" name="style" className="sr-only" checked={style === option} onChange={() => change({ style: option })} />
              <img src={`/gaya/${option}.png`} alt="" className="size-16 object-cover" />
              <span className="min-w-0"><b className="font-semibold">{STYLE_NAMES[option]}</b><span className="block text-xs text-muted">{STYLE_HINTS[option]}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      {kind !== 'audio' && (
        <div className="grid grid-cols-2 gap-3">
          <Select label="Bentuk" value={ratio} onChange={(event) => change({ ratio: event.target.value as Ratio })}>
            {RATIOS.map((option) => <option key={option} value={option}>{RATIO_NAMES[option]} ({option})</option>)}
          </Select>
          <Select label="Ukuran" value={size} onChange={(event) => change({ size: event.target.value as Size })}>
            {SIZES.map((option) => <option key={option} value={option}>{SIZE_NAMES[option]}</option>)}
          </Select>
        </div>
      )}
      <div className={`grid gap-3 ${kind === 'image' ? '' : 'sm:grid-cols-2'}`}>
        <Slider label="Kerapatan" shown={`${detail} dari 10`} min={1} max={10} value={detail} onChange={(event) => change({ detail: Number(event.target.value) })} />
        {kind !== 'image' && (
          <Slider
            label="Lama" shown={`${seconds} detik`} min={SECONDS[kind].min} max={SECONDS[kind].max} value={seconds}
            onChange={(event) => change({ seconds: Number(event.target.value) })}
          />
        )}
      </div>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Input
            label="Benih" type="number" min={0} max={MAX_SEED} step={1} required value={seed}
            onChange={(event) => change({ seed: Math.min(MAX_SEED, Math.max(0, Math.floor(Number(event.target.value)))) })}
          />
        </div>
        <Button variant="quiet" onClick={() => change({ seed: randomSeed() })}><Icon name="dice" />Acak</Button>
      </div>
      {projects.length > 0 && (
        <Select label="Masukkan ke proyek" value={project} onChange={(event) => setProject(event.target.value)}>
          <option value="">Tanpa proyek</option>
          {projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Select>
      )}

      <Notice>{error}</Notice>
      <Button type="submit" className="text-base" disabled={busy}>Buat · {cost} kredit</Button>
      <p className="text-center text-xs text-muted">
        {left !== null && <>Sisa hari ini {left} dari {credits!.daily} kredit. </>}
        Dibuat dengan rumus, bukan model AI. Teks hanya mengatur warna dan suasana.
      </p>
    </form>
  )
}
