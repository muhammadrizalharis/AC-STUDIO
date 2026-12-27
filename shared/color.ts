/** Warna dalam ruang OKLab, supaya campuran dan gradasinya terlihat rata di mata. */
export type Rgb = readonly [red: number, green: number, blue: number]
type Lab = readonly [light: number, a: number, b: number]

const toLinear = (value: number) => {
  const part = value / 255
  return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
}

const toByte = (linear: number) => {
  const part = Math.min(1, Math.max(0, linear))
  return Math.round(255 * (part <= 0.0031308 ? part * 12.92 : 1.055 * part ** (1 / 2.4) - 0.055))
}

function toLab([red, green, blue]: Rgb): Lab {
  const [r, g, b] = [toLinear(red), toLinear(green), toLinear(blue)]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromLab([light, a, b]: Lab): Rgb {
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    toByte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toByte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toByte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

/** `light` 0–1, `chroma` kira-kira 0–0,3, `hue` dalam derajat. */
export function oklch(light: number, chroma: number, hue: number): Rgb {
  const angle = (hue * Math.PI) / 180
  return fromLab([light, chroma * Math.cos(angle), chroma * Math.sin(angle)])
}

export function mix(from: Rgb, to: Rgb, share: number): Rgb {
  const [a, b] = [toLab(from), toLab(to)]
  return fromLab([a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share])
}

/** Tangga warna yang sudah dihitung, karena mencampur di OKLab terlalu mahal untuk tiap piksel. */
export function ramp(colors: readonly Rgb[], steps = 512): Rgb[] {
  return Array.from({ length: steps }, (_, i) => {
    const place = (i / (steps - 1)) * (colors.length - 1)
    const start = Math.min(Math.floor(place), colors.length - 2)
    return mix(colors[start]!, colors[start + 1]!, place - start)
  })
}

export const hex = (color: Rgb) => `#${color.map((part) => part.toString(16).padStart(2, '0')).join('')}`
