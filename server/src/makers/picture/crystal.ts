/** Kristal: diagram Voronoi. Tiap piksel ikut titik terdekat, lalu sel dipecah menjadi sisi-sisi yang memantulkan cahaya. */
import { mix, type Rgb } from '../../../../shared/color.ts'
import { Random } from '../../../../shared/random.ts'
import { createNoise } from '../noise.ts'
import { toneSteps, type PictureMaker } from './maker.ts'

const TURN = Math.PI * 2

export const crystal: PictureMaker = ({ seed, width, height, unit, mood, palette, detail }) => {
  const random = new Random(seed, 'kristal')
  const tint = createNoise(random.whole(1, 1e9))
  const cells = 2.5 + detail * 1.3
  const columns = Math.ceil((width / unit) * cells) + 4
  const rows = Math.ceil((height / unit) * cells) + 4
  const light = random.between(0, TURN)
  const tones = palette.colors.map(toneSteps)
  const edge: Rgb = palette.dark ? mix(palette.colors[4]!, [255, 255, 255], 0.4) : palette.ground
  const deep = mix(palette.ground, [0, 0, 0], palette.dark ? 0.5 : 0.75)

  // Satu titik per kotak kisi, digeser acak. Titik terdekat selalu ada di kotak itu atau tetangganya.
  const sites = Array.from({ length: columns * rows }, (_, i) => {
    const column = (i % columns) - 2
    const row = Math.floor(i / columns) - 2
    const sides = random.whole(4, 7)
    return {
      x: column + random.between(0.15, 0.85),
      y: row + random.between(0.15, 0.85),
      sway: random.between(0.04, 0.15) * (0.5 + mood.energy),
      phase: random.between(0, TURN),
      tone: tones[Math.min(4, Math.max(0, Math.floor((0.5 + 0.8 * tint((column / cells) * 1.4, (row / cells) * 1.4) + random.between(-0.3, 0.3)) * 5)))]!,
      sides,
      turn: random.between(0, TURN),
      gloss: Array.from({ length: sides }, () => random.between(0.2, 0.8)),
    }
  })

  return function* paint(surface, time) {
    const places = sites.map((site) => ({
      ...site,
      x: site.x + Math.cos(time * TURN + site.phase) * site.sway,
      y: site.y + Math.sin(time * TURN + site.phase) * site.sway,
    }))
    for (let py = 0; py < height; py++) {
      const y = (py / unit) * cells
      const row = Math.floor(y) + 2
      for (let px = 0; px < width; px++) {
        const x = (px / unit) * cells
        const column = Math.floor(x) + 2
        let nearest = Infinity
        let second = Infinity
        let owner = places[0]!
        let rival = owner
        for (let r = Math.max(0, row - 2); r <= Math.min(rows - 1, row + 2); r++) {
          for (let c = Math.max(0, column - 2); c <= Math.min(columns - 1, column + 2); c++) {
            const site = places[r * columns + c]!
            const distance = (site.x - x) ** 2 + (site.y - y) ** 2
            if (distance < nearest) {
              second = nearest
              rival = owner
              nearest = distance
              owner = site
            } else if (distance < second) {
              second = distance
              rival = site
            }
          }
        }
        const angle = Math.atan2(y - owner.y, x - owner.x)
        const side = Math.floor((((angle + owner.turn) / TURN + 2) % 1) * owner.sides)
        // Jarak ke garis tengah antara dua titik, yaitu ke tepi selnya.
        const border = (second - nearest) / (2 * Math.hypot(rival.x - owner.x, rival.y - owner.y))
        const facet = owner.gloss[side]! + 0.3 * Math.cos(angle - light) * Math.sqrt(nearest)
        surface.put(px, py, owner.tone[Math.min(63, Math.max(0, Math.floor(facet * 64)))]!)
        if (border < 0.02) surface.blend(px, py, edge, 0.8)
        else if (border < 0.17) surface.blend(px, py, deep, 0.4 * (1 - border / 0.17))
      }
      if (py % 32 === 0) yield py / height
    }
  }
}
