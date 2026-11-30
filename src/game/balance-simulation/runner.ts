import type { Engine } from '../engine'
import { finishBossTiming } from '../combat-telemetry'
import { knightGuardOpportunity } from './guard-policy'
import { rangerMove } from './ranger-policy'
import { clearApproach } from '../world'

const FIXED_STEP = 1 / 60
const POLICIES = {
  casual: { moveEvery: 0, specialEvery: 360, dashEvery: 0 },
  experienced: { moveEvery: 180, specialEvery: 120, dashEvery: 240 },
  expert: { moveEvery: 120, specialEvery: 60, dashEvery: 120 },
}
export type ScreeningPolicy = keyof typeof POLICIES
const DIRECTIONS = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }]

/** Drive only normal engine commands. Offline policy is synthetic, not a human skill rating. */
export function driveScreening(engine: Engine, horizonSeconds: number, policy: ScreeningPolicy, timedKnightGuard = false, tacticalRanger = false) {
  if (!Number.isFinite(horizonSeconds) || horizonSeconds <= 0 || horizonSeconds > 900)
    throw new RangeError('Expected a positive screening horizon <= 900 seconds')
  if (!Object.hasOwn(POLICIES, policy)) throw new RangeError('Unknown screening policy')
  const s = engine.state
  const mode = () => engine.state.mode
  if (mode() !== 'play' || s.time !== 0 || !s.hero) throw new Error('Expected a newly started run')
  const input = POLICIES[policy]
  const limit = Math.ceil(horizonSeconds / FIXED_STEP)
  let steps = 0
  while (steps < limit && mode() !== 'result') {
    // Resolve only real offered choices, without consuming gameplay time.
    let choices = 0
    while (mode() === 'level') {
      if (++choices > 128) throw new Error('Choice loop exceeded its bound')
      const treasure = engine.ui.specialChoice
      if (treasure) {
        const item = treasure.items[0]
        if (item) engine.chooseTreasure(item.id)
        else engine.cancelTreasure()
      } else {
        const upgrade = engine.ui.upgrades[0]
        if (!upgrade) throw new Error('Level screen has no available choice')
        engine.chooseUpgrade(upgrade.id)
      }
    }
    if (mode() === 'result') break
    if (mode() !== 'play') throw new Error('Unexpected screening mode: ' + mode())
    if (steps % 60 === 0 && s.hero && policy !== 'casual') {
      const hero = s.hero
      const nearby = engine.ui.worldEventMarkers.find(event => (event.x - hero.x) ** 2 + (event.y - hero.y) ** 2 <= 64 ** 2)
      if (nearby) engine.openWorldEvent(nearby.id)
    }
    const event = engine.ui.worldEventChoice
    if (event) {
      const option = event.options.find(choice => choice.available)
      if (option) engine.chooseWorldEvent(event.event.id, option.id)
      if (engine.ui.worldEventChoice) engine.closeWorldEvent()
    }
    if (mode() !== 'play') continue
    if (tacticalRanger && s.heroId === 'ranger' && s.hero) {
      if (steps % 12 === 0) {
        const hero = s.hero
        engine.setStick(rangerMove(hero,s.mobs,s.stars,p=>clearApproach(s.currentScene,hero,p)))
      }
    } else if (input.moveEvery && steps % input.moveEvery === 0) {
      engine.setStick(DIRECTIONS[Math.floor(steps / input.moveEvery) % DIRECTIONS.length]!)
    }
    if (timedKnightGuard && s.heroId === 'knight') {
      if (engine.ui.heroSpecial?.cooldown === 0 && knightGuardOpportunity(s)) engine.activateHeroSpecial()
    } else if (steps % input.specialEvery === 0) engine.activateHeroSpecial()
    if (input.dashEvery && steps % input.dashEvery === 0 && !(timedKnightGuard && s.heroId === 'knight' && (s.hero?.inv ?? 0) > 0)) engine.dash()
    if (mode() !== 'play') continue
    const before = s.time
    engine.advance(FIXED_STEP)
    steps++
    if (s.time <= before && mode() !== 'result') throw new Error('Screening clock did not advance')
  }
  const activeBoss = s.combatTelemetry.activeBossTiming
  if (activeBoss) finishBossTiming(s, activeBoss.id, false)
  const result = engine.ui.runResult
  if (mode() === 'result' && !result) throw new Error('Missing authoritative run result')
  return {
    outcome: mode() === 'result' ? (result?.victory ? 'win' : 'loss') : 'censored',
    steps, seconds: s.time, kills: s.kill,
    damageDealt: s.damageDealt, damageTaken: s.damageTaken,
    hp: s.hero?.hp ?? null, maxHp: s.hero?.max ?? null,
    level: s.hero?.level ?? null,
    embers: mode() === 'result' ? engine.ui.rewards?.embers ?? null : null,
    telemetry: JSON.parse(JSON.stringify(s.combatTelemetry)) as typeof s.combatTelemetry,
  }
}
