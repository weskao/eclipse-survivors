import { BALANCE } from '../config'
import type { GameState } from '../types'

/** Offline screening only. Approximate visible threat timing, never mutate actors,
 * force damage, predict RNG, or claim a successful guard before actual combat. */
export function knightGuardOpportunity(s: GameState): boolean {
  const h = s.hero
  if (s.mode !== 'play' || s.heroId !== 'knight' || !h || h.hp <= 0 || h.inv > 0 || h.dash > 0) return false
  const window = BALANCE.heroes.classicActive.knight.invSeconds
  const ai = BALANCE.enemies.ai
  for (const p of s.enemyShots) {
    if (p.damage <= 0 || !p.attackRank || p.life <= 0) continue
    const x = p.x - h.x, y = p.y - h.y
    const speed2 = p.vx * p.vx + p.vy * p.vy
    if (speed2 <= 0) continue
    const time = -(x * p.vx + y * p.vy) / speed2
    if (time < 0 || time > Math.min(window, p.life)) continue
    if ((x + p.vx * time) ** 2 + (y + p.vy * time) ** 2 < (p.radius + ai.projectileContactMargin) ** 2) return true
  }
  return s.mobs.some(m => {
    const a = m.ai
    if (m.hp <= 0 || m.dmg <= 0 || !a || a.state !== 'windup' || a.timer > window || a.timer < 0 || a.attack !== 'slam') return false
    const radius = m.type === 'boss' ? ai.slamRadius.boss : m.elite ? ai.slamRadius.elite : ai.slamRadius.default
    return (a.aimX - h.x) ** 2 + (a.aimY - h.y) ** 2 <= (radius + ai.slamContactMargin) ** 2
  })
}
