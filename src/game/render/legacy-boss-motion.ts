import type { Mob } from '../types'
import { BOSS_BASE_DRAW_PX } from './es2/boss-phase-layout'

export const LEGACY_BOSS_WORLD_WIDTH = BOSS_BASE_DRAW_PX
export const LEGACY_BOSS_WORLD_HEIGHT = 266
export const LEGACY_BOSS_POSES = ['idle', 'step-a', 'step-a-pass', 'step-b', 'step-b-pass', 'windup', 'release', 'cast', 'recover', 'hurt', 'fall', 'defeat'] as const
export type LegacyBossMotion = (typeof LEGACY_BOSS_POSES)[number]

export function chooseLegacyBossPose(mob: Mob, move: LegacyBossMotion, reduced: boolean): LegacyBossMotion | undefined {
  if (mob.type !== 'boss' || mob.bossArtId || mob.chapterBossId) return
  if (mob.hp <= 0) return !reduced && (mob.deathVisual ?? 0) > (mob.deathVisualTotal ?? .7) * .68 ? 'fall' : 'defeat'
  if (reduced) return 'idle'
  const ai = mob.ai
  if (ai?.state === 'windup') return 'windup'
  if (ai && (ai.state === 'attack' || (ai.releaseFx ?? 0) > .07)) {
    return ai.attack === 'bolt' || ai.attack === 'summon' ? 'cast' : 'release'
  }
  if (mob.hit > .08) return 'hurt'
  if (ai?.state === 'recover') return 'recover'
  if (ai?.state === 'approach') return move
  return 'idle'
}

export type LegacyBossStride = { x: number; y: number; clock: number; distance: number; pose: LegacyBossMotion }
export function createLegacyBossStride(mob: Mob, clock: number): LegacyBossStride {
  return { x: mob.x, y: mob.y, clock, distance: 0, pose: 'idle' }
}

// Read actual world displacement. Stagger, spawn and camera offsets do not fake walking.
export function measureLegacyBossStride(stride: LegacyBossStride, mob: Mob, clock: number): LegacyBossMotion {
  const dt = clock - stride.clock
  const dx = mob.x - stride.x, dy = mob.y - stride.y
  if (dt === 0 && dx === 0 && dy === 0) return stride.pose
  stride.x = mob.x; stride.y = mob.y; stride.clock = clock
  const travelled = Math.hypot(dx, dy)
  if (dt < 0 || dt > .2 || travelled > Math.max(12, dt * 420)) {
    stride.distance = 0
    return stride.pose = 'idle'
  }
  if (mob.ai?.state !== 'approach' || travelled < .035 || !Number.isFinite(travelled)) return stride.pose = 'idle'
  stride.distance = (stride.distance + travelled) % 56
  return stride.pose = stride.distance < 14 ? 'step-a' : stride.distance < 28 ? 'step-a-pass'
    : stride.distance < 42 ? 'step-b' : 'step-b-pass'
}

export function nativeLegacyBossRect(w: number, h: number, sx: number, sy: number, pose: LegacyBossMotion, anchor?: readonly number[]) {
  const boxHeight = sy * (pose === 'defeat' ? .7 : pose === 'fall' ? .84 : 1)
  const scale = Math.min(sx / w, boxHeight / h, 1 / 3)
  const width = w * scale, height = h * scale
  return { x: -(anchor?.[0] ?? w / 2) * scale, y: 4 - (anchor?.[1] ?? h) * scale, width, height }
}
