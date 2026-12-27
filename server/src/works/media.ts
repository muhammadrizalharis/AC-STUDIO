import { Reply } from '../base/reply.ts'
import type { Media } from '../makers/make.ts'

const ENDINGS: Record<Media, string> = { 'image/png': 'png', 'image/apng': 'png', 'audio/wav': 'wav' }

/** `name` hanya boleh dibuat server. Jenisnya dari pembuatnya, bukan dari isian pengguna. */
export function media(file: { media: Media; bytes: Uint8Array }, name: string, save: boolean): Reply {
  return new Reply(200, file.bytes, {
    'Content-Type': file.media,
    'Content-Disposition': `${save ? 'attachment' : 'inline'}; filename="${name}.${ENDINGS[file.media]}"`,
    'Accept-Ranges': 'bytes',
  })
}
