import type { Engine } from '../engine'
import { finishBossTiming } from '../combat-telemetry'
import { knightGuardOpportunity } from './guard-policy'
import { rangerMove } from './ranger-policy'
import { rangerSurvivalUpgrade } from './ranger-build-policy'
import { clearApproach } from '../world'
import { inventorySnapshot } from '../content/relics/runtime'

const FIXED_STEP = 1 / 60
const POLICIES = {
  casual: { moveEvery: 0, specialEvery: 360, dashEvery: 0 },
  experienced: { moveEvery: 180, specialEvery: 120, dashEvery: 240 },
  expert: { moveEvery: 120, specialEvery: 60, dashEvery: 120 },
}
export type ScreeningPolicy = keyof typeof POLICIES
export type BuildChoicePolicy = 'first' | 'adaptive'

export function chooseScreeningUpgrade<T extends { id: string; level?: number; isEvolution?: boolean }>(options: readonly T[], hero: {hp:number;max:number}, choice: BuildChoicePolicy): T | undefined {
  if (choice==='first') return options[0]
  const low=hero.hp/hero.max<.4
  const score=(item: T) => {
    if(low && (item.id==='maxhp'||item.id==='shield'))return 100
    if(item.isEvolution || item.id.startsWith('evolution2:'))return 90
    if(low && item.id==='heal')return 80
    if(item.id==='damage'||item.id==='haste')return 50+(item.level??0)
    if(item.id==='speed'||item.id==='magnet')return 30
    return 40+(item.level??0)
  }
  return options.reduce<T|undefined>((best,item)=>!best||score(item)>score(best)?item:best,undefined)
}

export function chooseScreeningRelic<T extends {id:string;cursed?:boolean}>(options: readonly T[], hero: {hp:number;max:number}, choice: BuildChoicePolicy): T | undefined {
  if(choice==='first')return options[0]
  const safe=options.filter(item=>!item.cursed)
  if(hero.hp/hero.max<.4){
    const recovery=['relics:tempered-plate','relics:guardian-sigil','relics:bulwark-ring','relics:dawn-feather','relics:merciful-seed','relics:vampire-fang']
    return safe.find(item=>recovery.includes(item.id))??safe[0]
  }
  return safe[0]
}

const DIRECTIONS = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }]

/** Drive only normal engine commands. Offline policy is synthetic, not a human skill rating. */
export function driveScreening(engine: Engine, horizonSeconds: number, policy: ScreeningPolicy, selection: BuildChoicePolicy | boolean = 'first', tacticalRanger = false, survivalRanger = false) {
  const timedKnightGuard = selection === true
  const buildChoice = typeof selection === 'string' ? selection : 'first'
  if (!Number.isFinite(horizonSeconds) || horizonSeconds <= 0 || horizonSeconds > 900)
    throw new RangeError('Expected a positive screening horizon <= 900 seconds')
  if (!Object.hasOwn(POLICIES, policy)) throw new RangeError('Unknown screening policy')
  if (buildChoice!=='first' && buildChoice!=='adaptive') throw new RangeError('Unknown build choice policy')
  const s = engine.state
  const mode = () => engine.state.mode
  if (mode() !== 'play' || s.time !== 0 || !s.hero) throw new Error('Expected a newly started run')
  const input = POLICIES[policy]
  const limit = Math.ceil(horizonSeconds / FIXED_STEP)
  const choiceTrace: { seconds: number; kind: 'upgrade' | 'treasure' | 'event'; offered: string[]; selected: string | null; accepted: boolean }[] = []
  let steps = 0
  const offered: Record<string, number> = {}
  const chosen: Record<string, number> = {}
  const count = (counts: Record<string, number>, id: string) => { counts[id] = (counts[id] ?? 0) + 1 }
  while (steps < limit && mode() !== 'result') {
    // Resolve only real offered choices, without consuming gameplay time.
    let choices = 0
    while (mode() === 'level') {
      if (++choices > 128) throw new Error('Choice loop exceeded its bound')
      const treasure = engine.ui.specialChoice
      if (treasure) {
        const item = chooseScreeningRelic(treasure.items, s.hero!, buildChoice)
        const ids = treasure.items.map(option => option.id)
        for (const id of ids) count(offered, id)
        if (item) engine.chooseTreasure(item.id)
        else engine.cancelTreasure()
        const accepted = engine.ui.specialChoice !== treasure
        if (item && accepted) count(chosen, item.id)
        choiceTrace.push({seconds:s.time,kind:'treasure',offered:ids,selected:item?.id ?? null,accepted})
      } else {
        const options = engine.ui.upgrades
        const upgrade = survivalRanger && s.heroId === 'ranger' ? rangerSurvivalUpgrade(options) : chooseScreeningUpgrade(options, s.hero!, buildChoice)
        if (!upgrade) throw new Error('Level screen has no available choice')
        const ids = options.map(option => option.id)
        for (const id of ids) count(offered, id)
        const beforeQueue = s.levelQueue
        engine.chooseUpgrade(upgrade.id)
        if (s.levelQueue < beforeQueue) count(chosen, upgrade.id)
        choiceTrace.push({seconds:s.time,kind:'upgrade',offered:ids,selected:upgrade.id,accepted:mode() !== 'level' || engine.ui.upgrades !== options})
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
      const offered = event.options.filter(choice => choice.available).map(choice => choice.id)
      if (option) engine.chooseWorldEvent(event.event.id, option.id)
      choiceTrace.push({seconds:s.time,kind:'event',offered,selected:option?.id ?? null,accepted:!!option && engine.ui.worldEventChoice === null})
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
    choiceTrace,
    build: {
      offered, chosen,
      permanentRanks: { ...s.hall?.snapshot.ranks },
      skills: { ...s.hero?.skills }, content: { ...s.content.levels }, contentLevels: { ...s.content.levels },
      evolutions: { ...s.hero?.evolutions },
      relics: inventorySnapshot(s).items.map(item=>({...item})),
    },
    telemetry: JSON.parse(JSON.stringify(s.combatTelemetry)) as typeof s.combatTelemetry,
  }
}
