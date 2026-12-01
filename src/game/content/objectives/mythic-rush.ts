import { BALANCE } from '../../config'
import { advanceRunClock } from '../../math'
import type { Mob } from '../../types'
import type { BossId } from '../bosses/definitions'

export const MYTHIC_RUSH_ORDER: readonly BossId[] = Object.freeze(['abyss-monarch','frost-sovereign','infernal-titan','eclipse-seraph'] as const)
const order = MYTHIC_RUSH_ORDER
type Choice = 'heal' | 'upgrade' | 'relic'
type Status = 'active' | 'victory' | 'defeat' | 'withdrawn'

/** Isolated M02 contract. The host owns actual mythic identity, combat and committed choice effects. */
export function createMythicRushRuntime(isMythicActor: (actor: Mob) => boolean) {
  const rule = BALANCE.modes.mythicRush
  let seconds = 0, clears = 0, intermission = false, playing = true, choosing = false
  let status: Status = 'active'
  let pending: Mob | null = null
  let completed = new WeakSet<Mob>()
  function nextBoss(): BossId | null {
    return status === 'active' && playing && !pending && !intermission && seconds >= (rule.bossReadySeconds[clears] ?? Infinity) ? order[clears] ?? null : null
  }
  function finish(outcome: Exclude<Status,'active'>) {
    status = outcome; pending = null; intermission = false
  }
  return {
    snapshot: () => ({ seconds, clears, status, intermission }),
    nextBoss,
    tick(dt: number, isPlaying = true) {
      playing = isPlaying
      if (status !== 'active' || !playing || intermission || !Number.isFinite(dt) || dt <= 0) return
      seconds = Math.min(rule.timeLimitSeconds, advanceRunClock(seconds, dt))
      if (seconds >= rule.timeLimitSeconds) finish('defeat')
    },
    registerBoss(actor: Mob) {
      const next = nextBoss()
      if (!next || actor.type !== 'boss' || actor.bossArtId !== next || !Number.isFinite(actor.hp) || actor.hp <= 0 || completed.has(actor) || !isMythicActor(actor)) return false
      pending = actor; return true
    },
    discardBoss(actor: Mob) {
      if (status !== 'active' || pending !== actor || !Number.isFinite(actor.hp) || actor.hp <= 0) return false
      pending = null; return true
    },
    defeatMob(actor: Mob) {
      if (status !== 'active' || !playing || pending !== actor || actor.bossArtId !== order[clears] || !Number.isFinite(actor.hp) || actor.hp > 0) return false
      completed.add(actor); pending = null; clears++
      if (clears === order.length) finish('victory')
      else intermission = true
      return true
    },
    chooseIntermission(kind: Choice, commit: (request: {kind: Choice; healMissingFraction: number}) => boolean) {
      if (status !== 'active' || !intermission || choosing || !['heal','upgrade','relic'].includes(kind)) return false
      choosing = true
      try {
        if (commit({kind, healMissingFraction: kind === 'heal' ? rule.healMissingFraction : 0}) !== true || !intermission) return false
        intermission = false; return true
      } catch { return false } finally { choosing = false }
    },
    heroDefeated(hero: { hp: number }) {
      if (status !== 'active' || !Number.isFinite(hero.hp) || hero.hp > 0) return false
      finish('defeat'); return true
    },
    withdraw() { if (status === 'active') finish('withdrawn') },
    reset() {
      if (choosing) return
      seconds = clears = 0; intermission = false; playing = true; status = 'active'; pending = null; completed = new WeakSet<Mob>()
    },
  }
}
