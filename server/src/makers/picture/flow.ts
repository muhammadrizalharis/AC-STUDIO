/** Medan aliran: ribuan sapuan yang mengikuti arah derau, dari yang lebar di belakang sampai yang tipis di depan. */
import { mix } from '../../../../shared/color.ts'
import { Random } from '../../../../shared/random.ts'
import { createNoise } from '../noise.ts'
import { toneSteps, type PictureMaker } from './maker.ts'

const TURN = Math.PI * 2

export const flow: PictureMaker = ({ seed, width, height, unit, mood, palette, detail }) => {
  const random = new Random(seed, 'aliran')
  const noise = createNoise(random.whole(1, 1e9), 2)
  const tint = createNoise(random.whole(1, 1e9))
  const scale = random.between(0.8, 1.7) * (0.8 + 0.5 * mood.energy)
  const heading = random.between(0, TURN)
  const swirl = 0.5 + 0.9 * mood.energy
  const tones = palette.colors.map(toneSteps)
  const shadow = mix(palette.ground, [0, 0, 0], palette.dark ? 0.35 : 0.12)

  const strands = Array.from({ length: 200 + 190 * detail }, () => ({
    x: random.between(-0.15, width / unit + 0.15),
    y: random.between(-0.15, height / unit + 0.15),
    // Dipangkatkan supaya sapuan lebar jarang dan yang tipis banyak.
    radius: 0.0024 + 0.0125 * random.next() ** 3,
    length: random.between(0.18, 0.6),
    shade: random.between(-0.3, 0.3),
  })).sort((a, b) => b.radius - a.radius)

  return function* paint(surface, time) {
    surface.fill(palette.ground)
    for (const [i, strand] of strands.entries()) {
      const step = Math.max(strand.radius * 0.2, 1.2 / unit)
      const steps = Math.ceil(strand.length / step)
      const path: [x: number, y: number, radius: number][] = []
      let { x, y } = strand
      let [dx, dy] = [0, 0]
      for (let k = 0; k < steps; k++) {
        // Arahnya berubah pelan, jadi cukup dihitung tiap empat langkah.
        if (k % 4 === 0) {
          const angle = heading + noise(x * scale, y * scale, time * 2) * TURN * swirl
          dx = Math.cos(angle) * step
          dy = Math.sin(angle) * step
        }
        x += dx
        y += dy
        path.push([x * unit, y * unit, strand.radius * unit * Math.sin((Math.PI * (k + 1)) / (steps + 1)) ** 0.5])
      }
      for (const [px, py, radius] of path) surface.disc(px, py, radius + unit * 0.0014, shadow)
      const place = 0.5 + 0.8 * tint(strand.x * 1.3, strand.y * 1.3) + strand.shade
      const tone = tones[Math.min(4, Math.max(0, Math.floor(place * 5)))]!
      for (const [k, [px, py, radius]] of path.entries()) surface.disc(px, py, radius, tone[Math.floor((k / steps) * tone.length)]!)
      if (i % 64 === 0) yield i / strands.length
    }
  }
}
