/** Pekerja palsu untuk pengujian antrean. Teks pada resepnya menentukan perilakunya. */
import { parentPort, workerData } from 'node:worker_threads'

const hasil = (ukuran) => ({
  product: { media: 'image/png', data: new Uint8Array(ukuran).fill(7), thumb: new Uint8Array(20).fill(1), width: 30, height: 20 },
})

switch (workerData.text) {
  case 'macet':
    parentPort.postMessage({ progress: 0.25 })
    for (;;);
  case 'menunggu':
    // Berjalan terus sampai dihentikan, sambil melaporkan kemajuan.
    parentPort.postMessage({ progress: 0.5 })
    setInterval(() => parentPort.postMessage({ progress: 0.5 }), 50)
    break
  case 'boros': {
    const simpanan = []
    for (;;) simpanan.push(Array.from({ length: 1e5 }, (_, i) => ({ i })))
  }
  case 'rusak':
    throw new Error('rincian yang tidak boleh sampai ke pengguna')
  case 'pergi':
    process.exit(0)
  case 'kebesaran':
    parentPort.postMessage(hasil(13 * 1024 * 1024))
    break
  default:
    parentPort.postMessage(hasil(1000 + (workerData.seed % 100)))
}
