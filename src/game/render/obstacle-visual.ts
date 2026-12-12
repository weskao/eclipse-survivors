import type { Ctx2D } from './ctx'
import type { MakeCanvas } from './sprites'
import { HERO_OBSTACLE_RADIUS, type WorldObstacle } from '../world'
import type { Hero } from '../types'

type HeroMotion = Pick<Hero, 'x' | 'y' | 'vx' | 'vy'>
const TAU = Math.PI * 2
const BASE_RASTER_SCALE = 8
const BASE_CENTER = 24
const BASE_RADIUS = 16
const BASE_CROP = { x: 7, y: 7, w: 38, h: 36 } as const
// Same material family as the scenery, with a dark side face and lit upper edge.
// Chapters III/IV have their own stone/metal treatments instead of inheriting a biome color.
const MATERIALS = [
  ['#526246', '#202d27', '#d0bf87'], // moss sandstone
  ['#426b80', '#152d43', '#91d7e7'], // storm basalt
  ['#88a9bd', '#294d67', '#e3f9fa'], // glacial stone
  ['#815649', '#35202d', '#e5ac78'], // volcanic slag
  ['#777695', '#323449', '#ede0b7'], // celestial marble
  ['#685875', '#281f38', '#c4a6dc'], // eclipsed obsidian
] as const
export const obstacleTheme = (s: { currentScene: number; chapterWorld?: unknown; eclipseWorld?: unknown }): number => s.eclipseWorld ? 5 : s.chapterWorld ? 4 : Math.max(0, Math.min(3, s.currentScene))

/** Six tight ≥3× sprites (2.004 MiB total RGBA), owned/disposed with RenderAssets.
 * No per-obstacle canvas, gradient, filter or texture allocation during frames. */
export function buildObstacleBases(make: MakeCanvas): HTMLCanvasElement[] {
  return MATERIALS.map(([face, side, rim], theme) => {
    const canvas = make(BASE_CROP.w * BASE_RASTER_SCALE, BASE_CROP.h * BASE_RASTER_SCALE)
    const p = canvas.getContext('2d')
    if (!p) return canvas
    p.save(); p.scale(BASE_RASTER_SCALE, BASE_RASTER_SCALE); p.translate(-BASE_CROP.x, -BASE_CROP.y)
    // Nominal footprint r=16 at (24,24); only the soft cast shadow extends beyond it.
    p.fillStyle = '#050a1490'; p.beginPath(); p.ellipse(26, 29, 17, 12, -.25, 0, TAU); p.fill()
    p.fillStyle = side; p.beginPath(); p.ellipse(24, 25, 14.5, 10.5, 0, 0, TAU); p.fill()
    const bevel = p.createLinearGradient(10, 9, 34, 31)
    bevel.addColorStop(0, rim); bevel.addColorStop(.22, face); bevel.addColorStop(1, side)
    p.fillStyle = bevel; p.strokeStyle = rim; p.lineWidth = .65
    p.beginPath()
    if (theme === 0) p.ellipse(24, 20, 14.5, 11.5, 0, 0, TAU)
    else {
      // Non-color silhouette detail: hexagonal basalt, diamond ice, broken
      // octagonal slag, rectangular marble and triangular obsidian.
      const vertices = [0, 6, 4, 8, 4, 3][theme]!
      const rotation = theme === 4 ? Math.PI / 4 : -Math.PI / 2
      for (let i = 0; i < vertices; i++) {
        const angle = rotation + i * TAU / vertices
        const x = 24 + Math.cos(angle) * 14.5, y = 20 + Math.sin(angle) * 11.5
        if (i === 0) p.moveTo(x, y); else p.lineTo(x, y)
      }
      p.closePath()
    }
    p.fill(); p.stroke()
    // Static bevel seams: warm ruins, cold shards and chapter masonry differ in silhouette detail.
    p.strokeStyle = side; p.lineWidth = .7
    p.beginPath()
    for (let i = 0; i < 3; i++) {
      const x = 15 + i * 8
      p.moveTo(x, 30); p.lineTo(x + (theme % 2 ? 3 : -2), 34 + (i % 2) * 3)
    }
    p.stroke(); p.restore()
    return canvas
  })
}

/** Read actual world contact and attempted velocity; proximity alone is not a blocked move.
 * This visual helper never resolves collision or changes hero movement. */
export function obstacleContactAngle(o: WorldObstacle, hero?: HeroMotion | null): number | undefined {
  if (!hero) return
  const dx = hero.x - o.x, dy = hero.y - o.y
  const reach = o.r + HERO_OBSTACLE_RADIUS
  const distance2 = dx * dx + dy * dy
  if (distance2 < (reach - 1e-5) ** 2 || distance2 > (reach + 1e-5) ** 2 || dx * hero.vx + dy * hero.vy >= -1) return
  return Math.atan2(dy, dx)
}

/** Trim only transparent pixels. The same world transform and texel density still apply. */
export function paintObstacleBase(ctx: Ctx2D, base: HTMLCanvasElement, x: number, y: number, radius: number): void {
  const scale = radius / BASE_RADIUS
  ctx.drawImage(base, x + (BASE_CROP.x - BASE_CENTER) * scale, y + (BASE_CROP.y - BASE_CENTER) * scale,
    BASE_CROP.w * scale, BASE_CROP.h * scale)
}

export function appendObstacleRim(ctx: Ctx2D, x: number, y: number, radius: number): void {
  // Start a disconnected subpath or Canvas joins adjacent collision circles.
  ctx.moveTo(x + radius, y)
  ctx.arc(x, y, radius, 0, TAU)
}

export function strokeObstacleRims(ctx: Ctx2D, theme: number): void {
  ctx.save()
  ctx.globalAlpha = .48
  ctx.strokeStyle = MATERIALS[theme]?.[2] ?? MATERIALS[0][2]; ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.restore()
}

/** The white arc and stops are a separate, readable foreground cue only on contact. */
export function paintObstacleContact(ctx: Ctx2D, x: number, y: number, radius: number, contact: number): void {
  ctx.save()
  ctx.globalAlpha = 1
  ctx.strokeStyle = '#fff5db'; ctx.lineWidth = 4; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(x, y, radius, contact - .42, contact + .42); ctx.stroke()
  const cosine = Math.cos(contact), sine = Math.sin(contact)
  ctx.beginPath()
  for (const offset of [-5, 5]) {
    const px = x + cosine * radius - sine * offset, py = y + sine * radius + cosine * offset
    ctx.moveTo(px + cosine * 2, py + sine * 2); ctx.lineTo(px + cosine * 7, py + sine * 7)
  }
  ctx.lineWidth = 2; ctx.stroke()
  ctx.restore()
}
