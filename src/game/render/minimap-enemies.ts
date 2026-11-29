import type { Ctx2D } from './ctx'

type EnemyMarker = { x: number; y: number; type: string }

export function drawMinimapEnemies(p: Ctx2D, mobs: readonly EnemyMarker[], heroX: number, heroY: number, scale: number): void {
  // Bound the overlap checks; keep the original paint order for intersecting
  // markers, including a two-pixel antialiasing guard around their bounds.
  const points: number[] = []
  let boss = false
  for (const e of mobs) {
    const x = 76 + (e.x - heroX) * scale
    const y = 55 + (e.y - heroY) * scale
    if (x < 4 || x > 148 || y < 4 || y > 106) continue
    const nextBoss = e.type === 'boss'
    const r = nextBoss ? 4 : 1.6
    let flush = points.length >= 32 || (points.length > 0 && boss !== nextBoss)
    for (let i = 0; !flush && i < points.length; i += 2) {
      if (Math.abs(x - points[i]!) <= r * 2 + 2 && Math.abs(y - points[i + 1]!) <= r * 2 + 2) flush = true
    }
    if (flush) {
      p.fill()
      points.length = 0
    }
    if (!points.length) {
      boss = nextBoss
      p.fillStyle = boss ? '#f1b47e' : '#eb8179'
      p.beginPath()
    }
    // Separate subpaths prevent Canvas from connecting distant circles.
    p.moveTo(x + r, y)
    p.arc(x, y, r, 0, Math.PI * 2)
    points.push(x, y)
  }
  if (points.length) p.fill()
}
