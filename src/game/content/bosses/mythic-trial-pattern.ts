import type { BossTelegraph } from './controller'
import type { Point } from '../../types'

export type MythicPatternRule = Readonly<{ pattern: 'cluster' | 'sector' | 'double-slam' | 'alternating-ring' | 'split-beam' | 'terminal-ring'; offset: number }>

/** Reuse the existing warning/hit geometry; every added hit is visible before release. */
export function trialGeometry(base: BossTelegraph[], rule: MythicPatternRule, turn: number, hero: Point, boss: Point): BossTelegraph[] {
  const first = base[0]
  if (!first) return base
  switch (rule.pattern) {
    case 'cluster': {
      const dx = hero.x - boss.x, dy = hero.y - boss.y
      const distance = Math.hypot(dx, dy)
      const x = distance ? -dy / distance : 0, y = distance ? dx / distance : 1
      return [-1, 1].map(sign => ({ ...first, x: hero.x + sign * x * rule.offset, y: hero.y + sign * y * rule.offset }))
    }
    case 'sector':
      return [{ ...first, safeAngle: Math.atan2(hero.y - boss.y, hero.x - boss.x) + (turn % 2 ? -1 : 1) * rule.offset }]
    case 'double-slam': {
      const center = turn % 2 ? hero : boss
      return [{ ...first, x: center.x, y: center.y }]
    }
    case 'alternating-ring':
      return turn % 2 ? [{ ...first, shape: 'circle', radius: first.innerRadius, innerRadius: 0 }] : base
    case 'split-beam':
      return [-1,1].map(sign=>({...first,angle:first.angle+sign*rule.offset}))
    case 'terminal-ring':
      return [{...first,shape:'ring',x:hero.x,y:hero.y,innerRadius:rule.offset}]
  }
}
