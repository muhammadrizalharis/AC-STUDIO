/** Pekerja: satu utas untuk satu karya. Semua yang ia tahu datang dari resepnya. */
import { parentPort, workerData } from 'node:worker_threads'
import type { Recipe } from '../../../shared/recipe.ts'
import { make, type Product } from '../makers/make.ts'

export type WorkerMessage = { progress: number } | { product: Product }

const REPORT_EVERY = 120

const say = (message: WorkerMessage) => parentPort!.postMessage(message)

let reported = 0
const work = make(workerData as Recipe)
for (;;) {
  const { done, value } = work.next()
  if (done) {
    say({ product: value })
    break
  }
  if (performance.now() - reported > REPORT_EVERY) {
    reported = performance.now()
    say({ progress: value })
  }
}
