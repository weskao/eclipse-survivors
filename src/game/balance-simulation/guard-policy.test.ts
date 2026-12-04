import { describe, expect, it } from 'vitest'
import { createHero, createState } from '../state'
import { BALANCE } from '../config'
import { knightGuardOpportunity } from './guard-policy'
import type { EnemyProjectile, Mob } from '../types'

function fixture() {
  const s = createState()
  s.mode = 'play'; s.heroId = 'knight'; s.hero = createHero('knight')
  return s
}
function projectile(s: ReturnType<typeof fixture>, extra: Partial<EnemyProjectile> = {}): EnemyProjectile {
  return { x: s.hero!.x + 30, y: s.hero!.y, vx: -100, vy: 0, radius: 4, damage: 10, life: 2, attackRank: 'ordinary', ...extra }
}
describe('offline Knight guard timing policy', () => {
  it('detects an imminent damaging projectile, not a distant, receding, expired or harmless shot', () => {
    const s = fixture(), h = s.hero!
    s.enemyShots = [projectile(s)]
    expect(knightGuardOpportunity(s)).toBe(true)
    for (const extra of [{ vx: 100 }, { x: h.x + 1000 }, { life: 0 }, { damage: 0 }, { attackRank: undefined }, { y: h.y + 1000 }]) {
      s.enemyShots = [projectile(s, extra as Partial<EnemyProjectile>)]
      expect(knightGuardOpportunity(s)).toBe(false)
    }
  })
  it('detects an imminent aimed slam, not a summon or dead actor', () => {
    const s = fixture(), h = s.hero!
    const mob: Mob = { x: h.x+20, y: h.y, type: 'golem', hp: 500, max: 500, r: 15, speed: 0, dmg: 20,
      phase: 0, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0,
      ai: { state: 'windup', attack: 'slam', timer: BALANCE.heroes.classicActive.knight.invSeconds/2,
        aimX: h.x, aimY: h.y, dirX: -1, dirY: 0, cycle: 1 } }
    s.mobs = [mob]
    expect(knightGuardOpportunity(s)).toBe(true)
    mob.ai!.attack = 'summon'; expect(knightGuardOpportunity(s)).toBe(false)
    mob.ai!.attack = 'slam'; mob.ai!.aimX += 1000; expect(knightGuardOpportunity(s)).toBe(false)
    mob.ai!.aimX = h.x; mob.hp = 0; expect(knightGuardOpportunity(s)).toBe(false)
  })
  it('does not request guard while already immune, dashing, paused or another hero', () => {
    const s = fixture()
    s.enemyShots = [projectile(s)]
    s.hero!.inv = 1; expect(knightGuardOpportunity(s)).toBe(false)
    s.hero!.inv = 0; s.hero!.dash = 1; expect(knightGuardOpportunity(s)).toBe(false)
    s.hero!.dash = 0; s.mode = 'paused'; expect(knightGuardOpportunity(s)).toBe(false)
    s.mode = 'play'; s.heroId = 'ranger'; expect(knightGuardOpportunity(s)).toBe(false)
  })
})
