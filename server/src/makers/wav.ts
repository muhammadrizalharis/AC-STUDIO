import { RATE, type Mix } from './sound/mix.ts'

/** WAV stereo 16 bit. */
export function encodeWav({ left, right, length }: Mix): Buffer {
  const bytes = length * 4
  const file = Buffer.alloc(44 + bytes)
  file.write('RIFF', 0, 'latin1')
  file.writeUInt32LE(36 + bytes, 4)
  file.write('WAVEfmt ', 8, 'latin1')
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20)
  file.writeUInt16LE(2, 22)
  file.writeUInt32LE(RATE, 24)
  file.writeUInt32LE(RATE * 4, 28)
  file.writeUInt16LE(4, 32)
  file.writeUInt16LE(16, 34)
  file.write('data', 36, 'latin1')
  file.writeUInt32LE(bytes, 40)
  for (let i = 0; i < length; i++) {
    file.writeInt16LE(Math.round(left[i]! * 32767), 44 + i * 4)
    file.writeInt16LE(Math.round(right[i]! * 32767), 46 + i * 4)
  }
  return file
}
