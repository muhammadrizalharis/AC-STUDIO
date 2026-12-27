/** Bilangan acak yang bisa diulang: benih yang sama selalu menghasilkan deret yang sama di komputer mana pun. */

/** FNV-1a 32 bit, dengan pengacakan akhir supaya teks yang mirip tidak menghasilkan angka yang mirip. */
export function hashText(text: string): number {
  let hash = 0x811c9dc5
  for (const byte of new TextEncoder().encode(text)) hash = Math.imul(hash ^ byte, 0x01000193)
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  return (hash ^ (hash >>> 13)) >>> 0
}

export class Random {
  #a: number
  #b: number
  #c: number
  #counter = 1

  /** `label` memisahkan deret: warna tidak berubah walau cara menggambarnya berubah. */
  constructor(seed: number, label: string) {
    this.#a = hashText(`${label}:${seed}:a`)
    this.#b = hashText(`${label}:${seed}:b`)
    this.#c = hashText(`${label}:${seed}:c`)
    for (let i = 0; i < 12; i++) this.next()
  }

  /** Bilangan 0 sampai kurang dari 1 (algoritma sfc32). */
  next(): number {
    const sum = (this.#a + this.#b + this.#counter++) | 0
    this.#a = this.#b ^ (this.#b >>> 9)
    this.#b = (this.#c + (this.#c << 3)) | 0
    this.#c = (((this.#c << 21) | (this.#c >>> 11)) + sum) | 0
    return (sum >>> 0) / 4294967296
  }

  between(low: number, high: number): number {
    return low + (high - low) * this.next()
  }

  /** Bilangan bulat dari `low` sampai `high`, keduanya ikut. */
  whole(low: number, high: number): number {
    return low + Math.floor((high - low + 1) * this.next())
  }

  chance(share: number): boolean {
    return this.next() < share
  }

  shuffle<T>(items: readonly T[]): T[] {
    const mixed = [...items]
    for (let i = mixed.length - 1; i > 0; i--) {
      const j = this.whole(0, i)
      ;[mixed[i], mixed[j]] = [mixed[j]!, mixed[i]!]
    }
    return mixed
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)]!
  }
}
