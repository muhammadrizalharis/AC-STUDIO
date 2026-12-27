import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileSize, isActive } from '../src/labels.ts'
import { mergeWork } from '../src/studio/queue-list.ts'

const work = (id, changes = {}) => ({ id, status: 'running', progress: 0, finished_at: null, ...changes })

test('kabar baru menggantikan yang lama tanpa mengubah urutan', () => {
  const list = [work(3), work(2), work(1)]
  const merged = mergeWork(list, work(2, { progress: 0.5 }))
  assert.deepEqual(merged.map(({ id, progress }) => [id, progress]), [[3, 0], [2, 0.5], [1, 0]])
  assert.deepEqual(mergeWork(list, work(4)).map(({ id }) => id), [4, 3, 2, 1])
  assert.equal(list[1].progress, 0)
})

test('kemajuan yang terlambat tidak menghidupkan lagi karya yang sudah selesai', () => {
  const list = [work(1, { status: 'cancelled', finished_at: 5 })]
  assert.equal(mergeWork(list, work(1, { progress: 0.9 })), list)
  assert.equal(mergeWork([work(1)], work(1, { status: 'done', finished_at: 5 }))[0].status, 'done')
})

test('hanya yang menunggu dan dikerjakan yang dihitung aktif', () => {
  assert.deepEqual(['queued', 'running', 'done', 'failed', 'cancelled'].filter((status) => isActive({ status })), ['queued', 'running'])
})

test('ukuran berkas ditulis dengan koma', () => {
  assert.deepEqual([fileSize(61_400), fileSize(3_840_044)], ['61 KB', '3,8 MB'])
})
