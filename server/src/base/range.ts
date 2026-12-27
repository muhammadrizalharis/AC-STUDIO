import { Reply } from './reply.ts'

/**
 * Layani permintaan sebagian isi, yang dipakai peramban saat menggeser pemutar audio. Hanya berlaku untuk jawaban
 * yang menyatakan `Accept-Ranges`. Bentuk yang tidak dikenal dijawab dengan isi utuh, seperti yang diizinkan HTTP.
 */
export function cutRange(reply: Reply, range: string | undefined): Reply {
  const { body, headers } = reply
  if (!range || !headers['Accept-Ranges'] || !(body instanceof Uint8Array)) return reply
  const [, first = '', last = ''] = /^bytes=(\d{0,12})-(\d{0,12})$/.exec(range) ?? []
  if (!first && !last) return reply
  const size = body.length
  const start = first ? Number(first) : Math.max(0, size - Number(last))
  const end = first && last ? Math.min(size - 1, Number(last)) : size - 1
  if (start > end) return new Reply(416, '', { 'Content-Range': `bytes */${size}` })
  return new Reply(206, body.subarray(start, end + 1), { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}` })
}
