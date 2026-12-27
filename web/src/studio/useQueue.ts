import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { Credits, QueueEvent, Work } from '../../../shared/api.ts'
import { api } from '../api.ts'
import { isActive } from '../labels.ts'
import { mergeWork } from './queue-list.ts'

export interface QueueState {
  works: Work[]
  credits: Credits | null
  error: string
  refresh: () => Promise<void>
}

/** Satu antrean dipakai semua halaman, supaya kemajuannya tetap berjalan saat berpindah halaman. */
export function useQueueState(): QueueState {
  const [works, setWorks] = useState<Work[]>([])
  const [credits, setCredits] = useState<Credits | null>(null)
  const [error, setError] = useState('')
  const [round, setRound] = useState(0)

  const refresh = useCallback(async () => {
    try {
      const [queue, balance] = await Promise.all([api.queue(), api.credits()])
      setWorks(queue)
      setCredits(balance)
      setError('')
    } catch (reason) {
      setError((reason as Error).message)
    }
    setRound((count) => count + 1)
  }, [])

  useEffect(() => void refresh(), [refresh])

  const busy = works.some(isActive)
  useEffect(() => {
    if (!busy) return
    // Sambungannya hanya ada selama antreannya berisi. Bila terputus, peramban menyambung lagi sendiri.
    const source = new EventSource('/api/queue/events')
    source.onmessage = ({ data }: MessageEvent<string>) => {
      const event = JSON.parse(data) as QueueEvent
      if (event.type === 'work') setWorks((list) => mergeWork(list, event.work))
      else if (event.type === 'end') {
        source.close()
        void refresh()
      }
    }
    return () => source.close()
  }, [busy, round, refresh])

  return useMemo(() => ({ works, credits, error, refresh }), [works, credits, error, refresh])
}

export const QueueContext = createContext<QueueState | null>(null)
export const useQueue = () => useContext(QueueContext)!
