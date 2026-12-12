import { BALANCE } from '../../config'
import { advanceRunClock } from '../../math'
import { armFrostZone, advanceFrostZone } from './frost-zone'
import { absorbSoulLink, grantSoulLink, grantPriestLinks, tickSoulLink, type SoulLink } from './soul-link'
import type { RunModifiers } from '../difficulty/run-config'
import { ENEMY_DEFINITIONS, type FactionAffix, type FactionKind } from './definitions'

/** Shared front guard geometry: damage and its warning must agree. */
export const FACTION_FRONT_GUARD_DOT = .35
export const MAX_FACTION_ENEMIES = 130
export const MAX_FACTION_PROJECTILES = 100
export const MAX_FACTION_ZONES = 64
export const FACTION_BEAM_LENGTH = 400
export const FACTION_BEAM_HALF_WIDTH = 34
export const FACTION_VARIANT_RULES = {
  'molten-bomber': { base: 'fire-imp', ...BALANCE.enemies.moltenBomberCandidate },
  'void-walker': { base: 'phantom', ...BALANCE.enemies.voidWalkerCandidate },
  'frost-weaver': { base: 'frost-wraith', ...BALANCE.enemies.frostWeaverCandidate },
  'ragebreaker': { base: 'berserker', ...BALANCE.enemies.ragebreakerCandidate },
  'astral-artillery': { base: 'crystal-sentinel', ...BALANCE.enemies.astralArtilleryCandidate },
  'spellguard': { base: 'shield-guardian', ...BALANCE.enemies.spellguardCandidate },
  'phantom-hunter': { base: 'shadow-assassin', ...BALANCE.enemies.phantomHunterCandidate },
  'abyss-priest': { base: 'necromancer', ...BALANCE.enemies.abyssPriestCandidate },
  'night-sniper': { base: 'dark-archer', ...BALANCE.enemies.nightSniperCandidate },
  'corruption-apostle': { base: 'plague-carrier', ...BALANCE.enemies.corruptionApostleCandidate },
} as const
export type FactionVariant = keyof typeof FACTION_VARIANT_RULES
const VARIANT_BY_BASE = Object.fromEntries(Object.entries(FACTION_VARIANT_RULES).map(([variant, rule]) => [rule.base, variant])) as Partial<Record<FactionKind, FactionVariant>>

/** Stable replacement draw, independent of the shared gameplay RNG. Zero share keeps the base. */
export function resolveVariant(base: FactionKind, seed: number, advancedShare: number): FactionVariant | undefined {
  if (!Number.isSafeInteger(seed) || !Number.isFinite(advancedShare) || advancedShare <= 0 || advancedShare > 1) return undefined
  const variant = VARIANT_BY_BASE[base]
  if (!variant) return undefined
  let hash = seed >>> 0
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d)
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b)
  hash = (hash ^ (hash >>> 16)) >>> 0
  return hash / 0x100000000 < advancedShare ? variant : undefined
}

export type FactionAiState = 'approach' | 'phase' | 'windup' | 'attack' | 'recover'
export type FactionStatus = 'poison' | 'freeze' | 'burn' | 'erosion' | 'frost-slow' | undefined

export interface FactionEnemy {
  id: number
  kind: FactionKind
  x: number
  y: number
  hp: number
  max: number
  radius: number
  speed: number
  damage: number
  affix?: FactionAffix
  /** Isolated candidates only; not admitted to normal/random spawning. */
  variant?: FactionVariant
  /** Shared bounded armor clock for EL01 and E05. */
  ironwallPhase?: number
  ragePending?: boolean
  rageArmed?: boolean
  /** Bounded phase for the isolated D2 Swift candidate. */
  swiftPhase?: number
  summonedBy?: number
  rewardXpMultiplier?: number
  summonsMade: number
  state: FactionAiState
  timer: number
  phaseCooldown: number
  cycle: number
  aimX: number
  aimY: number
  facingX: number
  facingY: number
  hitThisAttack: boolean
  /** Pure presentation: never changes position, range or the FSM. */
  hitTime?: number
  hitX?: number
  hitY?: number
  knockRemaining?: number
  releaseFx?: number
  visualHold?: number
  visualFrame?: number
  lastVisualHoldAt?: number
  deathVisual?: number
  deathVisualTotal?: number
  slow?: number
  orbCooldown?: number
}

export interface FactionProjectile {
  x: number; y: number; vx: number; vy: number
  radius: number; damage: number; life: number
  sourceId: number; kind: FactionKind; status: FactionStatus
  attackRank?: 'ordinary' | 'elite'
}

export interface FactionZone {
  x: number; y: number; radius: number
  endX?: number; endY?: number
  damage: number; life: number; delay: number; interval: number; tick: number
  status: FactionStatus; sourceId: number; kind: FactionKind
  frostBurst?: true
  /** Isolated one-shot warning; expires on its first burst attempt. */
  singleBurst?: true
  attackRank?: 'ordinary' | 'elite'
}

export interface FactionRuntime {
  readonly modifiers?: RunModifiers
  enemies: FactionEnemy[]
  fallen: FactionEnemy[]
  projectiles: FactionProjectile[]
  zones: FactionZone[]
  soulLink?: SoulLink
  priestLinks?: SoulLink[]
  nextId: number
  /** Set from GameState.mobs.length when the legacy and faction simulations coexist. */
  legacyMobCount: number
}

export interface FactionHit {
  contact?: boolean
  kind: FactionKind
  sourceId: number
  attackRank?: 'ordinary' | 'elite'
  angle?: number
  status?: Exclude<FactionStatus, undefined>
  duration?: number
}

export interface FactionReward {
  kind: FactionKind
  x: number
  y: number
  xp: number
  elite: boolean
}

export interface FactionArena {
  runtime: FactionRuntime
  hero: { x: number; y: number }
  width: number
  height: number
  /** Integrator supplies the current live legacy population for a shared 130-mob cap. */
  legacyMobCount?: number
  /** Required by the integrating game when walls can obstruct an attack. */
  lineOfSight?(fromX: number, fromY: number, toX: number, toY: number): boolean
  /** Return true only if damage actually landed (not dashing, shielded or invulnerable). */
  onHeroDamage(damage: number, hit: FactionHit): boolean
  /** Optional cue for telegraphs; renderers may also inspect state, aim and zones directly. */
  onTelegraph?(enemy: FactionEnemy): void
  onAttackRelease?(enemy: FactionEnemy): void
  /** Presentation-only release, including misses; expires with the authoritative zone. */
  onZoneBurst?(zone: FactionZone): void
}

export function createFactionRuntime(modifiers?: RunModifiers): FactionRuntime {
  return { enemies: [], fallen: [], projectiles: [], zones: [], nextId: 1, legacyMobCount: 0, ...(modifiers ? { modifiers } : {}) }
}

/** Spawn is explicit: ContentPack registration never calls this function. */
export function spawnFactionEnemy(
  runtime: FactionRuntime,
  kind: FactionKind,
  x: number,
  y: number,
  options: { affix?: FactionAffix; summonedBy?: number; rewardXpMultiplier?:number; ironwall?: boolean; periodicSwift?: boolean; variant?: FactionVariant } = {},
): FactionEnemy | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || runtime.enemies.length + runtime.legacyMobCount >= MAX_FACTION_ENEMIES) return null
  const def = ENEMY_DEFINITIONS[kind]
  if (!def || (options.affix === 'fury' && !BALANCE.enemies.furyCandidate.kinds.includes(kind)) ||
      (options.affix === 'soul-link' && kind !== 'necromancer') ||
      (options.affix === 'frost' && kind !== 'frost-wraith') ||
      (options.affix === 'revenge' && !BALANCE.enemies.revengeCandidate.kinds.includes(kind)) ||
      (options.affix === 'erosion' && !BALANCE.enemies.erosionCandidate.kinds.includes(kind)) ||
      (options.affix === 'quake' && kind !== 'berserker')) return null
  const variant = options.variant && Object.hasOwn(FACTION_VARIANT_RULES, options.variant) ? FACTION_VARIANT_RULES[options.variant] : undefined
  if (options.variant !== undefined && (!variant || variant.base !== kind || options.affix !== undefined || options.summonedBy !== undefined)) return null
  const elite = !!options.affix
  const max = Math.round((variant?.hp ?? def.hp) * (elite ? 1.7 : 1) * (runtime.modifiers?.enemyHp ?? 1))
  const enemy: FactionEnemy = {
    id: runtime.nextId++, kind, x, y, hp: max, max,
    radius: def.radius, speed: def.speed * (runtime.modifiers?.enemySpeed ?? 1), damage: Math.round((variant?.damage ?? def.damage) * (elite ? 1.2 : 1) * (runtime.modifiers?.enemyDamage ?? 1)),
    ...(options.periodicSwift && options.affix === 'swift' ? { swiftPhase: 0 } : {}),
    ...(variant ? { variant: options.variant, ...(options.variant === 'spellguard' ? { ironwallPhase: 0 } : {}) } : options.ironwall && options.affix === 'armored' && kind !== 'shield-guardian' && kind !== 'phantom' ? { ironwallPhase: 0 } : {}),
    affix: options.affix, summonedBy: options.summonedBy, rewardXpMultiplier:options.rewardXpMultiplier,
    summonsMade: 0, state: 'approach', timer: 0, phaseCooldown: 0, cycle: 0,
    aimX: x, aimY: y, facingX: -1, facingY: 0, hitThisAttack: false,
  }
  runtime.enemies.push(enemy)
  return enemy
}

const squared = (dx: number, dy: number): number => dx * dx + dy * dy
const distanceToSegmentSquared = (
  px: number, py: number, x: number, y: number, dx: number, dy: number,
): number => {
  const t = Math.max(0, Math.min(1, ((px - x) * dx + (py - y) * dy) / Math.max(0.00001, squared(dx, dy))))
  return squared(px - x - dx * t, py - y - dy * t)
}

function visibleToHero(a: FactionArena, e: FactionEnemy): boolean {
  // An enemy outside the hero-centered viewport cannot secretly begin an attack.
  // Leave a small culling margin so large actors remain visible at the edge.
  return Math.abs(a.hero.x - e.x) <= Math.max(0, a.width) * 0.5 + 40
    && Math.abs(a.hero.y - e.y) <= Math.max(0, a.height) * 0.5 + 40
}

function hasSight(a: FactionArena, e: FactionEnemy): boolean {
  return !a.lineOfSight || a.lineOfSight(e.x, e.y, a.hero.x, a.hero.y)
}

function hitHero(a: FactionArena, e: FactionEnemy, damage = e.damage, status?: Exclude<FactionStatus, undefined>): void {
  const landed = a.onHeroDamage(damage, {
    kind: e.kind, sourceId: e.id, attackRank: e.affix ? 'elite' : 'ordinary', contact:true,
    angle: Math.atan2(a.hero.y - e.y, a.hero.x - e.x), ...(status ? { status, duration: status === 'freeze' ? 1.2 : 2 } : {}),
  })
  if (landed && e.affix === 'vampiric') e.hp = Math.min(e.max, e.hp + damage * 0.35)
}

function addZone(
  r: FactionRuntime, e: FactionEnemy, x: number, y: number, radius: number,
  damage: number, status: FactionStatus, delay = 0.3, life = 2, singleBurst = false,
): void {
  if (r.zones.length >= MAX_FACTION_ZONES) return
  r.zones.push({ x, y, radius, damage, life, delay, interval: 0.65, tick: 0,
    status, sourceId: e.id, kind: e.kind, ...(singleBurst ? { singleBurst: true, attackRank: e.affix ? 'elite' : 'ordinary' } as const : {}) })
}

function addProjectile(
  r: FactionRuntime, e: FactionEnemy, spread: number, speed: number,
  status: FactionStatus,
): void {
  if (r.projectiles.length >= MAX_FACTION_PROJECTILES) return
  const dx = e.aimX - e.x, dy = e.aimY - e.y
  const angle = Math.atan2(dy, dx) + spread
  r.projectiles.push({
    x: e.x, y: e.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    radius: 7, damage: e.damage, life: 2.8, sourceId: e.id, kind: e.kind, status,
    attackRank: e.affix ? 'elite' : 'ordinary',
  })
}

/** Shared pose selection for the renderer and hit-stop snapshot. */
export function factionPoseFrame(e: FactionEnemy, clock: number, evolvedSpecial = true): number {
  // The evolved sixth cel is an ability follow-through, not Phantom's invulnerable
  // phase. Read existing attack clocks only: never invent an FSM state or delay
  // the warning, collision, release, or recovery to make artwork reachable.
  if (evolvedSpecial && e.variant) {
    if (e.variant === 'phantom-hunter' && e.state === 'attack' && e.timer > 0 &&
      e.timer <= BALANCE.enemies.phantomHunterCandidate.dashSeconds / 2) return 5
    const abilityActive = e.variant === 'spellguard' ? isIronwallActive(e)
      : e.variant === 'ragebreaker' ? e.rageArmed && e.hp <= e.max * .5 : true
    if (abilityActive && e.state === 'recover' && (e.releaseFx ?? 0) > 0 && (e.releaseFx ?? 0) <= .16) return 5
  }
  return e.state === 'phase' ? 5 : e.state === 'windup' ? 2 : e.state === 'attack' ? 3
    : e.state === 'recover' ? ((e.releaseFx ?? 0) > .16 ? 3 : 4) : (Math.floor(clock * 6 + e.id) & 1)
}

/** The presentation and damage owners can read the exact same bounded phase. */
export function isIronwallActive(enemy: FactionEnemy): boolean {
  const rule = BALANCE.enemies.ironwallCandidate
  return enemy.ironwallPhase !== undefined && enemy.ironwallPhase >= rule.periodSeconds - rule.activeSeconds
}

/** Damage accounting lives here, not in legacy hit(); reward ownership stays with integration. */
export function damageFactionEnemy(
  runtime: FactionRuntime,
  e: FactionEnemy,
  damage: number,
  sourceX: number,
  sourceY: number,
  onReward?: (reward: FactionReward) => void,
  onDamage?: (potential: number, effective: number) => void,
): number {
  if (e.hp <= 0 || e.state === 'phase' || !Number.isFinite(damage) || damage <= 0) return 0
  if (!Number.isFinite(sourceX) || !Number.isFinite(sourceY)) return 0
  let multiplier = e.variant === 'spellguard' ? 1 : e.ironwallPhase !== undefined ? (isIronwallActive(e) ? BALANCE.enemies.ironwallCandidate.damageMultiplier : 1) : e.affix === 'armored' ? 0.65 : 1
  if (e.kind === 'shield-guardian') {
    const dx = sourceX - e.x, dy = sourceY - e.y
    const length = Math.sqrt(squared(dx, dy))
    if (length > 0 && (dx * e.facingX + dy * e.facingY) / length > FACTION_FRONT_GUARD_DOT) {
      multiplier *= e.variant === 'spellguard' ? (isIronwallActive(e) ? BALANCE.enemies.ironwallCandidate.damageMultiplier : 1) : 0.3
    }
  }
  const potential = absorbSoulLink(runtime, e, damage * multiplier)
  if (potential <= 0) return 0
  const actual = Math.min(e.hp, potential)
  e.hp = Math.max(0, e.hp - actual)
  const dx = e.x - sourceX, dy = e.y - sourceY
  const distance = Math.hypot(dx, dy)
  e.hitTime = 0.24
  e.hitX = distance > 0.001 ? dx / distance : 0
  e.hitY = distance > 0.001 ? dy / distance : 0
  if (e.hp > 0 && (e.state === 'approach' || e.state === 'recover')) e.knockRemaining = .10
  if (e.hp === 0) {
    e.deathVisual = e.deathVisualTotal = e.affix ? .46 : e.radius >= 24 ? .36 : .28
    const def = ENEMY_DEFINITIONS[e.kind]
    onReward?.({ kind: e.kind, x: e.x, y: e.y,
      xp: Math.round(def.xp * (e.affix ? 1.7 : 1) * (e.rewardXpMultiplier ?? 1)), elite: !!e.affix })
    if (e.affix === 'revenge') {
      const rule = BALANCE.enemies.revengeCandidate
      addZone(runtime, e, e.x, e.y, rule.radius, e.damage, undefined, rule.delaySeconds, rule.delaySeconds, true)
    }
    if (e.affix === 'explosive') addZone(runtime, e, e.x, e.y, 75, e.damage, 'burn', 0.45, 0.8)
    if (e.affix === 'frost') for (const zone of runtime.zones) {
      if (zone.frostBurst && zone.sourceId === e.id) zone.life = 0
    }
    if (e.affix === 'frozen') addZone(runtime, e, e.x, e.y, 75, e.damage * 0.4, 'freeze', 0.4, 1.3)
  }
  onDamage?.(potential, actual)
  return actual
}

function move(e: FactionEnemy, hero: FactionArena['hero'], dt: number): void {
  const dx = hero.x - e.x, dy = hero.y - e.y
  const length = Math.max(0.001, Math.sqrt(squared(dx, dy)))
  const dirX = dx / length, dirY = dy / length
  e.facingX = dirX; e.facingY = dirY
  const kind = e.kind
  const rage = kind === 'berserker' && e.hp <= e.max * 0.5 && (e.variant !== 'ragebreaker' || e.rageArmed) ? 1.75 : 1
  const rule = BALANCE.enemies.swiftCandidate
  const swift = e.swiftPhase !== undefined ? (e.swiftPhase >= rule.periodSeconds - rule.activeSeconds ? rule.speedMultiplier : 1) : e.affix === 'swift' ? 1.45 : 1
  const step = Math.min(length, e.speed * rage * swift * ((e.slow ?? 0) > 0 ? BALANCE.enemies.ai.slowedSpeedMultiplier : 1) * dt)
  let toward = 1, strafe = 0
  if (kind === 'shadow-assassin') { toward = 0.6; strafe = e.cycle % 2 ? -1.05 : 1.05 }
  if (kind === 'dark-archer') { toward = length < 170 ? -0.7 : length > 290 ? 0.75 : 0; strafe = 0.6 }
  if (kind === 'necromancer') toward = length < 150 ? -0.65 : 0.65
  if (kind === 'frost-wraith') toward = length < 160 ? -0.5 : 0.8
  if (kind === 'crystal-sentinel') toward = length < 200 ? -0.4 : 0.4
  e.x += (dirX * toward - dirY * strafe) * step
  e.y += (dirY * toward + dirX * strafe) * step
}

export function factionWindupSeconds(e: FactionEnemy): number {
  if (e.variant === 'void-walker') return BALANCE.enemies.voidWalkerCandidate.windupSeconds
  if (e.variant === 'ragebreaker' && e.hp <= e.max * .5) return BALANCE.enemies.ragebreakerCandidate.windupSeconds
  if (e.affix === 'quake') return BALANCE.enemies.quakeCandidate.windupSeconds
  return ENEMY_DEFINITIONS[e.kind].windup * (e.affix === 'swift' && e.swiftPhase === undefined ? 0.8 : 1)
}

/** Same candidate geometry for the authoritative hit and warning overlay. */
export function factionBerserkerRadius(e: FactionEnemy): number { return e.affix === 'quake' ? BALANCE.enemies.quakeCandidate.radius : e.radius + 47 }

function telegraph(a: FactionArena, e: FactionEnemy): void {
  const dx = a.hero.x - e.x, dy = a.hero.y - e.y
  const length = Math.max(0.001, Math.sqrt(squared(dx, dy)))
  e.facingX = dx / length
  e.facingY = dy / length
  e.aimX = a.hero.x; e.aimY = a.hero.y
  if (e.variant === 'phantom-hunter') {
    const rule = BALANCE.enemies.phantomHunterCandidate
    const reach = Math.min(length, rule.dashSpeed * rule.dashSeconds)
    e.aimX = e.x + e.facingX * reach; e.aimY = e.y + e.facingY * reach
  } else if (e.variant === 'void-walker') {
    const rule = BALANCE.enemies.voidWalkerCandidate
    const step = Math.min(rule.stepDistance, Math.max(0, length - rule.stopDistance))
    e.aimX = e.x + e.facingX * step; e.aimY = e.y + e.facingY * step
  }
  e.state = 'windup'
  e.releaseFx = 0
  e.timer = factionWindupSeconds(e)
  if (e.variant === 'ragebreaker') e.ragePending = e.hp <= e.max * .5
  e.cycle++
  a.onTelegraph?.(e)
}

function summon(r: FactionRuntime, e: FactionEnemy, hero: FactionArena['hero']): void {
  if (e.summonsMade >= 8 || e.hp <= 0) return
  let living = 0
  for (const other of r.enemies) if (other.hp > 0 && other.summonedBy === e.id) living++
  const count = Math.min(2, 4 - living, 8 - e.summonsMade, MAX_FACTION_ENEMIES - r.enemies.length - r.legacyMobCount)
  for (let i = 0; i < count; i++) {
    const angle = (e.summonsMade + i) * 2.399963229728653
    let x = e.x + Math.cos(angle) * 110
    let y = e.y + Math.sin(angle) * 110
    const dx = x - hero.x, dy = y - hero.y
    const distance = Math.sqrt(squared(dx, dy))
    if (distance < 120) {
      x = hero.x + (distance > 0.001 ? dx / distance : 1) * 120
      y = hero.y + (distance > 0.001 ? dy / distance : 0) * 120
    }
    const spawned = spawnFactionEnemy(r, 'shadow-assassin', x, y, { summonedBy: e.id })
    if (spawned) {
      e.summonsMade++
      if (e.affix === 'soul-link') grantSoulLink(r, e, spawned, BALANCE.enemies.soulLinkCandidate)
    }
  }
}

function fireAttack(a: FactionArena, e: FactionEnemy): void {
  const r = a.runtime, hero = a.hero
  switch (e.kind) {
    case 'necromancer':
      if (e.variant === 'abyss-priest') grantPriestLinks(r, e, BALANCE.enemies.abyssPriestCandidate)
      else summon(r, e, hero)
      break
    case 'dark-archer':
      addProjectile(r, e, 0, 215, e.affix === 'erosion' ? 'erosion' : undefined)
      break
    case 'frost-wraith':
      if (e.affix === 'frost') armFrostZone(r, e, BALANCE.enemies.frostCandidate, MAX_FACTION_ZONES)
      else if (e.variant === 'frost-weaver') {
        const rule = BALANCE.enemies.frostWeaverCandidate
        if (r.zones.length < MAX_FACTION_ZONES) r.zones.push({ x:e.x,y:e.y,endX:e.x+e.facingX*rule.length,endY:e.y+e.facingY*rule.length,radius:rule.radius,damage:e.damage,life:rule.warningSeconds,delay:rule.warningSeconds,interval:.65,tick:0,status:'frost-slow',sourceId:e.id,kind:e.kind,singleBurst:true,attackRank:'ordinary' })
      } else addProjectile(r, e, 0, 195, 'freeze')
      break
    case 'plague-carrier':
      if (e.variant === 'corruption-apostle') {
        const rule = BALANCE.enemies.corruptionApostleCandidate
        addZone(r, e, e.aimX, e.aimY, rule.radius, e.damage, 'poison', rule.warningSeconds, rule.lifetimeSeconds)
      } else addZone(r, e, e.aimX, e.aimY, 75, e.damage, 'poison', 0.25, 2.7)
      break
    case 'fire-imp':
      if (e.variant === 'molten-bomber') {
        const rule = BALANCE.enemies.moltenBomberCandidate
        addZone(r, e, e.aimX, e.aimY, rule.radius, e.damage, undefined, rule.delaySeconds, rule.delaySeconds, true)
      } else addZone(r, e, e.aimX, e.aimY, 82, e.damage, 'burn', 0.3, 0.95)
      break
    case 'crystal-sentinel': {
      // Lock aim before the long warning; a moving hero can evade this line.
      const dx = e.facingX * FACTION_BEAM_LENGTH, dy = e.facingY * FACTION_BEAM_LENGTH
      if (distanceToSegmentSquared(hero.x, hero.y, e.x, e.y, dx, dy) <= FACTION_BEAM_HALF_WIDTH ** 2) hitHero(a, e)
      break
    }
    case 'shield-guardian':
      if (squared(hero.x - e.x, hero.y - e.y) <= (e.radius + 50) ** 2) hitHero(a, e)
      break
    case 'berserker':
      if (squared(hero.x - e.x, hero.y - e.y) <= factionBerserkerRadius(e) ** 2) hitHero(a, e)
      break
    case 'phantom':
      if (e.variant === 'void-walker') {
        if (a.lineOfSight && !a.lineOfSight(e.x,e.y,e.aimX,e.aimY)) break
        e.x=e.aimX; e.y=e.aimY
      }
      if (squared(hero.x - e.x, hero.y - e.y) <= (e.radius + 48) ** 2 && (e.variant !== 'void-walker' || hasSight(a,e))) hitHero(a, e)
      break
    case 'shadow-assassin':
      break
  }
  if (e.affix === 'arcane' && e.kind !== 'shadow-assassin') {
    addProjectile(r, e, -0.12, 210, undefined)
    addProjectile(r, e, 0.12, 210, undefined)
  }
  if (e.affix === 'frozen' && e.kind !== 'frost-wraith')
    addProjectile(r, e, 0, 180, 'freeze')
}

function tickProjectiles(a: FactionArena, dt: number): void {
  const projectiles = a.runtime.projectiles
  let write = 0
  for (let i = 0; i < projectiles.length; i++) {
    const p = projectiles[i]!
    const x = p.x, y = p.y
    const travel = Math.min(dt, Math.max(0, p.life))
    const dx = p.vx * travel, dy = p.vy * travel
    p.x += dx; p.y += dy; p.life -= dt
    if (travel > 0 && distanceToSegmentSquared(a.hero.x, a.hero.y, x, y, dx, dy) <= (p.radius + 15) ** 2
      && (!a.lineOfSight || a.lineOfSight(x, y, a.hero.x, a.hero.y))) {
      // The parent may already be dead; projectiles still deliver their own locked payload.
      const landed = a.onHeroDamage(p.damage, {
        kind: p.kind,
        sourceId: p.sourceId, attackRank: p.attackRank, angle: Math.atan2(p.vy, p.vx),
        ...(p.status ? { status: p.status, duration: p.status === 'erosion' ? BALANCE.enemies.erosionCandidate.durationSeconds : 1.2 } : {}),
      })
      if (landed) {
        // A rare hit may look up its source; never scan all enemies per projectile/frame.
        const source = a.runtime.enemies.find(e => e.id === p.sourceId)
        if (source?.affix === 'vampiric' && source.hp > 0)
          source.hp = Math.min(source.max, source.hp + p.damage * 0.35)
      }
      p.life = 0
    }
    if (p.life > 0) projectiles[write++] = p
  }
  projectiles.length = write
}

function hitZone(a: FactionArena, zone: FactionZone): void {
  if (squared(zone.x - a.hero.x, zone.y - a.hero.y) <= (zone.radius + 15) ** 2
    && (!a.lineOfSight || a.lineOfSight(zone.x, zone.y, a.hero.x, a.hero.y))) {
    a.onHeroDamage(zone.damage, {
      kind: zone.kind, sourceId: zone.sourceId,
      ...(zone.status ? { status: zone.status, duration: zone.status === 'poison' ? 2 : 1.2 } : {}),
    })
  }
}

function tickZones(a: FactionArena, dt: number, existingZones: number): void {
  const zones = a.runtime.zones
  let write = 0
  for (let i = 0; i < zones.length; i++) {
    const zone = zones[i]!
    // An attack released in this step has not elapsed any of its warning yet.
    if (i >= existingZones) {
      if (zone.life > 0) zones[write++] = zone
      continue
    }
    if (zone.frostBurst) {
      if (advanceFrostZone(zone, dt)) hitZone(a, zone)
      if (zone.life > 0) zones[write++] = zone
      continue
    }
    if (zone.singleBurst) {
      zone.delay = Math.max(0, -advanceRunClock(-zone.delay, dt))
      zone.life = zone.delay
    } else {
      zone.life -= dt
      zone.delay -= dt
    }
    if ((zone.singleBurst || zone.life > 0) && zone.delay <= 0) {
      zone.tick -= dt
      if (zone.tick <= 0) {
        zone.tick = zone.interval
        if (zone.singleBurst && zone.attackRank === 'ordinary' && (zone.kind === 'fire-imp' || zone.status === 'frost-slow')) a.onZoneBurst?.(zone)
        if ((zone.endX !== undefined && zone.endY !== undefined ? distanceToSegmentSquared(a.hero.x,a.hero.y,zone.x,zone.y,zone.endX-zone.x,zone.endY-zone.y) : squared(zone.x - a.hero.x, zone.y - a.hero.y)) <= (zone.radius + 15) ** 2
          && (!a.lineOfSight || a.lineOfSight(zone.x, zone.y, a.hero.x, a.hero.y))) {
          a.onHeroDamage(zone.damage, {
            kind: zone.kind,
            sourceId: zone.sourceId,
            ...(zone.singleBurst ? { attackRank: zone.attackRank ?? 'elite' } as const : {}),
            ...(zone.status ? { status: zone.status, duration: zone.status === 'frost-slow' ? BALANCE.enemies.frostWeaverCandidate.slowSeconds : zone.status === 'poison' ? 2 : 1.2 } : {}),
          })
        }
      }
    }
    if (zone.life > 0) zones[write++] = zone
  }
  zones.length = write
}

/** EL02: only shorten recovery, never the committed attack warning. */
function recoveryAfterAttack(e: FactionEnemy): number {
  const def = ENEMY_DEFINITIONS[e.kind]
  if (e.variant === 'abyss-priest') return BALANCE.enemies.abyssPriestCandidate.periodSeconds - def.windup
  const rule = BALANCE.enemies.furyCandidate
  if (e.affix !== 'fury' || !rule.kinds.includes(e.kind) || e.hp >= e.max * rule.hpThreshold) return def.recover
  return Math.max(0, (def.windup + def.recover) / rule.attackRateMultiplier - def.windup)
}

/** Independent, allocation-light FSM. Run from the integration owner's fixed simulation tick. */
export function tickFactionEnemies(a: FactionArena, dt: number): void {
  if (!Number.isFinite(dt) || dt <= 0) return
  const { runtime: r, hero } = a
  if (r.soulLink || r.priestLinks?.length) tickSoulLink(r, dt)
  let fallenWrite = 0
  for (const e of r.fallen) {
    e.deathVisual = Math.max(0, (e.deathVisual ?? 0) - dt)
    if (e.deathVisual > 0) r.fallen[fallenWrite++] = e
  }
  r.fallen.length = fallenWrite
  if (a.legacyMobCount !== undefined && Number.isFinite(a.legacyMobCount))
    r.legacyMobCount = Math.max(0, Math.floor(a.legacyMobCount))
  // Snapshot length: necromancer summons start acting on the following tick.
  const count = r.enemies.length
  const existingZones = r.zones.length
  for (let i = 0; i < count; i++) {
    const e = r.enemies[i]!
    if (!e || e.hp <= 0) continue
    if (e.ironwallPhase !== undefined) e.ironwallPhase = advanceRunClock(e.ironwallPhase, dt) % BALANCE.enemies.ironwallCandidate.periodSeconds
    if (e.swiftPhase !== undefined) e.swiftPhase = advanceRunClock(e.swiftPhase, dt) % BALANCE.enemies.swiftCandidate.periodSeconds
    e.phaseCooldown = Math.max(0, e.phaseCooldown - dt)
    if (e.slow) e.slow = Math.max(0, e.slow - dt)
    if (e.orbCooldown) e.orbCooldown = Math.max(0, e.orbCooldown - dt)
    if (e.visualHold) e.visualHold = Math.max(0, e.visualHold - dt)
    if (e.hitTime) e.hitTime = Math.max(0, e.hitTime - dt)
    if (e.releaseFx) e.releaseFx = Math.max(0, e.releaseFx - dt)
    // Mass-scaled, bounded contact motion; never relocate a committed telegraph or attack.
    if (e.knockRemaining) {
      const duration = Math.min(dt, e.knockRemaining)
      e.knockRemaining = Math.max(0, e.knockRemaining - dt)
      if (e.state === 'approach' || e.state === 'recover') {
        const strength = 115 * Math.min(1, 16 / Math.max(1, e.radius)) * (e.affix === 'armored' ? .6 : 1)
        e.x += (e.hitX ?? 0) * duration * strength
        e.y += (e.hitY ?? 0) * duration * strength
      }
    }
    if (e.state === 'phase') {
      e.timer -= dt
      if (e.timer <= 0) e.state = 'approach'
      continue
    }
    if (e.state === 'recover') {
      e.timer -= dt
      if (e.timer <= 0) e.state = 'approach'
      continue
    }
    if (e.state === 'windup') {
      // Never finish an offscreen or occluded windup without a visible fair attack.
      if (!visibleToHero(a, e) || !hasSight(a, e)) {
        if (e.ragePending) e.ragePending = false
        e.state = 'recover'; e.timer = 0.4; continue
      }
      e.timer -= dt
      if (e.timer <= 0) {
        e.releaseFx = 0.32
        a.onAttackRelease?.(e)
        if (e.ragePending) { e.rageArmed = true; e.ragePending = false }
        if (e.kind === 'shadow-assassin') {
          e.state = 'attack'; e.timer = e.variant === 'phantom-hunter' ? BALANCE.enemies.phantomHunterCandidate.dashSeconds : .34; e.hitThisAttack = false
        } else {
          fireAttack(a, e)
          e.state = 'recover'
          e.timer = recoveryAfterAttack(e)
        }
      }
      continue
    }
    if (e.state === 'attack') {
      // A swept segment prevents high-dt assassin dashes tunneling through a hero.
      const ox = e.x, oy = e.y
      const dx = e.aimX - e.x, dy = e.aimY - e.y
      const len = Math.max(0.001, Math.sqrt(squared(dx, dy)))
      const candidate = e.variant === 'phantom-hunter' ? BALANCE.enemies.phantomHunterCandidate : undefined
      const step = Math.min(len, candidate ? candidate.dashSpeed * Math.min(dt, Math.max(0, e.timer)) : 300 * dt)
      const nextX = e.x + dx / len * step, nextY = e.y + dy / len * step
      if (candidate && a.lineOfSight && !a.lineOfSight(ox, oy, nextX, nextY)) { e.state = 'recover'; e.timer = .85; continue }
      e.x = nextX; e.y = nextY
      if (!e.hitThisAttack && distanceToSegmentSquared(hero.x, hero.y, ox, oy, e.x - ox, e.y - oy) <= (e.radius + 15) ** 2 && (!candidate || !a.lineOfSight || a.lineOfSight(ox, oy, hero.x, hero.y))) {
        hitHero(a, e)
        e.hitThisAttack = true
      }
      e.timer -= dt
      if (e.timer <= 0) { e.state = 'recover'; e.timer = 0.85 }
      continue
    }
    const def = ENEMY_DEFINITIONS[e.kind]
    if (e.kind === 'phantom' && e.variant !== 'void-walker' && e.phaseCooldown === 0
      && squared(hero.x - e.x, hero.y - e.y) < 170 * 170) {
      e.state = 'phase'; e.timer = 0.65; e.phaseCooldown = 4.5
      continue
    }
    // Flanking/spacing movement is deterministic; no A* or per-frame crowd scan.
    move(e, hero, dt)
    if (visibleToHero(a, e)
      && squared(hero.x - e.x, hero.y - e.y) <= def.range * def.range
      && (e.kind !== 'necromancer' || e.summonsMade < 8)
      && hasSight(a, e)) telegraph(a, e)
  }
  tickProjectiles(a, dt)
  tickZones(a, dt, existingZones)
}

/** Integrator invokes after resolving damage and on run reset to release per-run memory. */
export function cleanupFactionEnemies(runtime: FactionRuntime): void {
  let write = 0
  for (const enemy of runtime.enemies) {
    if (enemy.hp > 0) runtime.enemies[write++] = enemy
    else if (enemy.deathVisual) {
      if (runtime.fallen.length >= 24) runtime.fallen.shift()
      runtime.fallen.push(enemy)
    }
  }
  runtime.enemies.length = write
  // Live projectiles/zones intentionally finish their brief, bounded lifetimes.
}
