import { runVfxPass } from './plan'

export const ATMOSPHERE_SLOTS = 50
export interface AtmosphereFrame { width: number; height: number; clock: number; weather: string }
export interface AtmospherePose { x: number; y: number; width: number; height: number; rotation: number; alpha: number; tint: number }

const STYLES = {
  sunshower: { light: 0xffce86, mote: 0xffe6b4, n: 26, vx: 11, vy: 16, size: 6, alpha: .37 },
  storm:  { light: 0x8cb5ff, mote: 0xb5d6fa, n: 48, vx: -66, vy: 222, size: 3, alpha: .48 },
  snow:   { light: 0xc3eaff, mote: 0xe5f6ff, n: 48, vx: 15, vy: 41, size: 6, alpha: .59 },
  embers: { light: 0xff875a, mote: 0xffb16d, n: 38, vx: 12, vy: -51, size: 6, alpha: .51 },
}
const style = (weather: string) => Object.hasOwn(STYLES, weather) ? STYLES[weather as keyof typeof STYLES] : STYLES.sunshower
const wrap = (value: number, period: number) => ((value % period) + period) % period
const fraction = (value: number) => value - Math.floor(value)

export function atmosphereRequested(dev: boolean, search: string): boolean {
  return dev && new URLSearchParams(search).get('es4PixiSceneQa') === '1'
}

export function fitsAtmosphereSurface(width: number, height: number, dpr: number): boolean {
  const w = Math.ceil(width * dpr), h = Math.ceil(height * dpr)
  return dpr > 0 && w > 0 && h > 0 && w <= 4096 && h <= 4096 && w * h <= 3_500_000
}

export function atmosphereCount(weather: string): number { return style(weather).n + 2 }

export function atmospherePose(f: AtmosphereFrame, i: number, out: AtmospherePose = {} as AtmospherePose): AtmospherePose {
  const { width: w, height: h, clock: t, weather } = f
  const p = style(weather)
  if (i < 2) {
    // Broad edge lights leave the hero, attack previews and HUD readable.
    out.x = w * (i === 0 ? .16 : .88); out.y = h * (i === 0 ? .11 : .78)
    out.width = Math.max(w * .88, Math.min(h, 540) * .72)
    out.height = Math.max(160, h * (i === 0 ? .59 : .50))
    out.tint = p.light; out.alpha = i === 0 ? .163 : .09; out.rotation = i === 0 ? -.23 : -.44
  } else {
    const lane = i % 3
    const depth = .65 + lane * .32
    const size = p.size * depth
    out.x = wrap(fraction(i * .6180339887) * (w + 120) + t * p.vx * depth + 11 * Math.sin(t * .8 + i), w + 120) - 60
    out.y = wrap(fraction(i * .7548776662) * (h + 120) + t * p.vy * depth, h + 120) - 60
    out.width = size
    out.height = weather === 'storm' ? size * 7 : weather === 'snow' ? size : size * .78
    out.rotation = weather === 'storm' ? .29 : -.23
    out.alpha = p.alpha * (.54 + .16 * lane)
    out.tint = p.mote
  }
  return out
}

export function paintBattleWeather(pixi: (() => boolean) | undefined, canvas: () => void): void {
  runVfxPass(() => pixi?.() === true, canvas)
}
