import type { Rgb } from '../../../../shared/color.ts'

/** Kanvas RGB, tiga bita per piksel. */
export class Surface {
  readonly width: number
  readonly height: number
  readonly data: Uint8Array

  constructor(width: number, height: number, data = new Uint8Array(width * height * 3)) {
    this.width = width
    this.height = height
    this.data = data
  }

  put(x: number, y: number, color: Rgb): void {
    const at = (y * this.width + x) * 3
    this.data[at] = color[0]
    this.data[at + 1] = color[1]
    this.data[at + 2] = color[2]
  }

  /** Campur dengan warna yang sudah ada. `share` 0 (tidak terlihat) sampai 1 (menutup). */
  blend(x: number, y: number, color: Rgb, share: number): void {
    const at = (y * this.width + x) * 3
    for (let i = 0; i < 3; i++) this.data[at + i] = this.data[at + i]! + (color[i]! - this.data[at + i]!) * share + 0.5
  }

  fill(color: Rgb): void {
    for (let i = 0; i < this.data.length; i++) this.data[i] = color[i % 3]!
  }

  disc(centerX: number, centerY: number, size: number, color: Rgb): void {
    // Lingkaran yang lebih kecil bisa jatuh di antara piksel dan hilang.
    const radius = Math.max(size, 0.75)
    const top = Math.max(0, Math.ceil(centerY - radius))
    const bottom = Math.min(this.height - 1, Math.floor(centerY + radius))
    for (let y = top; y <= bottom; y++) {
      const half = Math.sqrt(radius * radius - (y - centerY) ** 2)
      const right = Math.min(this.width - 1, Math.floor(centerX + half))
      for (let x = Math.max(0, Math.ceil(centerX - half)); x <= right; x++) this.put(x, y, color)
    }
  }

  /** Perkecil dengan merata-ratakan kotak `factor` × `factor`. Ini yang membuat tepinya halus. */
  shrink(factor: number): Surface {
    const small = new Surface(Math.floor(this.width / factor), Math.floor(this.height / factor))
    const area = factor * factor
    for (let y = 0, out = 0; y < small.height; y++) {
      for (let x = 0; x < small.width; x++) {
        for (let channel = 0; channel < 3; channel++) {
          let sum = 0
          for (let dy = 0; dy < factor; dy++) {
            const row = ((y * factor + dy) * this.width + x * factor) * 3 + channel
            for (let dx = 0; dx < factor; dx++) sum += this.data[row + dx * 3]!
          }
          small.data[out++] = Math.round(sum / area)
        }
      }
    }
    return small
  }
}
