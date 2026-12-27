import type { Work } from '../../../shared/api.ts'

/** Masukkan kabar terbaru ke daftar, terbaru di atas. Kemajuan yang datang terlambat tidak menimpa hasil akhirnya. */
export function mergeWork(works: Work[], news: Work): Work[] {
  const known = works.find(({ id }) => id === news.id)
  if (known?.finished_at && !news.finished_at) return works
  return [news, ...works.filter(({ id }) => id !== news.id)].toSorted((a, b) => b.id - a.id)
}
