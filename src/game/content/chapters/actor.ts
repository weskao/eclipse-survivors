// Candidate for src/game/content/chapters/actor.ts; the host opts in only after full art admission.
import { damageHero, flushDeferredBossHit } from '../../combat'
import { recordBossPhase, startBossTiming } from '../../combat-telemetry'
import { MAX_MOBS } from '../../constants'
import { clearSpawnPoint } from '../../spawn'
import type { BossStepAdapter } from '../../step'
import type { GameState, Mob } from '../../types'
import { resolveObstacleCollision } from '../../world'
import { chapterBossPhaseLabel, chapterBossPresentation, chapterBossWarningOverlaps, createChapterBossTimeline, type ChapterBossAttack, type ChapterBossId, type ChapterBossPhase } from './encounter'

const encounterData = {
  'celestial-archon': { hp: 4400, radius: 48, speed: 42, linger: 135 },
  'eclipse-devourer': { hp: 5200, radius: 50, speed: 49, linger: 122 },
} as const
const attackDamage: Readonly<Record<ChapterBossAttack, number>> = {
  'light-verdict': 18, 'dark-verdict': 20, 'broken-seal': 25, 'corruption': 19, 'devour': 26, 'eclipse-ring': 28,
}
function phaseAt(boss: Mob): ChapterBossPhase {
  const fraction = boss.hp / boss.max
  return fraction <= 1/3 ? 3 : fraction <= 2/3 ? 2 : 1
}
type Actor = Mob & { chapterBossId: ChapterBossId }
interface Options {
  readonly id: ChapterBossId
  artReady(): boolean
  onPhase?(id: ChapterBossId, phase: ChapterBossPhase): void
}
export function createChapterEncounterActor(options: Options) {
  const { id } = options
  const def = encounterData[id], title = chapterBossPresentation[id].title
  let state: GameState | undefined, actor: Actor | undefined
  let timeline: ReturnType<typeof createChapterBossTimeline> | undefined
  let transformAt = -Infinity, lastReleaseAt = -Infinity, lastClearAt = -Infinity, left = false
  const scope = (s: GameState) => s.runMode === 'standard' && !s.apexMythicTrial && !s.mythicRush && !s.buildLab &&
    (id === 'celestial-archon' ? !!s.chapterWorld && !s.eclipseWorld : !!s.eclipseWorld && !s.chapterWorld)
  const adapter: BossStepAdapter = {
     hasChapterWarning(s) {
       const warning=timeline?.warning()
       return s===state && !!actor && actor.hp>0 && !!warning && s.time<warning.clearsAt
     },
    spawn(s,hooks) {
      const hero = s.hero
      if (!scope(s) || !options.artReady() || actor || s.bossSpawned || s.mode !== 'play' || !hero || hero.hp <= 0 ||
        s.mobs.length + (hooks.otherLivingActors?.() ?? 0) >= MAX_MOBS + 1 || s.mobs.some(m => m.type === 'boss' && m.hp > 0)) return
      // Try both sides before waiting for next scheduler tick; never overlap blocked scenery.
      const offset = Math.max(121, Math.min(230, s.W * .28))
      const point = clearSpawnPoint(s,.48,offset,offset,def.radius) ?? clearSpawnPoint(s,Math.PI-.48,offset,offset,def.radius)
      if (!point) return
      actor = {
        ...point, type: 'boss', chapterBossId: id, bossPhase: 1, hp: def.hp, max: def.hp, r: def.radius, speed: def.speed, dmg: 11,
        phase: 0, hit: 0, stagger: 0, slow: 0, kx: 0, ky: 0, sequentialPhaseGate: true,
        ai: { state:'recover', timer: 1_000_000, attack:'slam', aimX:point.x,aimY:point.y,dirX:0,dirY:0,cycle:0 },
      }
      left = point.x > hero.x
      state = s
      timeline = createChapterBossTimeline(id, s.time)
      s.mobs.push(actor)
      startBossTiming(s, id)
      s.bossSpawned = true
      s.bossDefeated = false
      hooks.sfx('boss')
      hooks.message(title + ' · ' + chapterBossPhaseLabel(id,1))
      options.onPhase?.(id,1)
    },
    tick(s,dt,hooks) {
      const hero = s.hero
      if (!actor || !timeline || s !== state || s.mode !== 'play' || !hero || hero.hp <= 0 || !Number.isFinite(dt) || dt <= 0) return
      if(actor.hp <= 0){ timeline.cancel(); return }
      actor.bossMoving = false
      const now = s.time, phase = actor.bossPhase ?? 1
      if (phase === 3 && actor.sequentialPhaseGate && now >= transformAt + 1.35) {
        flushDeferredBossHit(s,actor,hooks)
        if (actor.hp <= 0){ timeline.cancel(); return }
      }
      // The already visible effect always finishes; only the next warning
       // waits for an existing chapter event's damage/visual window to end.
       const environment=s.chapterWorld?.hazard??s.eclipseWorld?.hazard
       const event = timeline.advance({ now, phase:phaseAt(actor), boss:actor, hero, running:true,
         allowNewWarning:!environment||environment.clearAt<=now })
      if (event?.type === 'phase') {
        transformAt = now
        actor.bossPhase = event.phase
        recordBossPhase(s,id,event.phase)
        actor.bodyContactSafeUntil = now + 1.35
        options.onPhase?.(id,event.phase)
        hooks.message(title + ' · ' + chapterBossPhaseLabel(id,event.phase))
      } else if (event?.type === 'warning') {
        hooks.sfx(id === 'celestial-archon' ? 'chapter-rift-warning' : 'chapter-corruption-warning')
      } else if (event?.type === 'release') {
        lastReleaseAt = event.warning.releasesAt; lastClearAt = event.warning.clearsAt
        hooks.sfx(id === 'celestial-archon' ? 'chapter-rift-release' : 'chapter-corruption-release')
        if (chapterBossWarningOverlaps(event.warning,hero,17)) damageHero(s,attackDamage[event.warning.id],hooks)
      }
      if (timeline.warning() || now < transformAt + 1.35 || s.mode !== 'play' || hero.hp <= 0) return
      const dx = hero.x-actor.x, dy = hero.y-actor.y
      const length = Math.hypot(dx,dy)
      if (length <= def.linger) return
      const travel = Math.min(length - def.linger, actor.speed * Math.min(.08,dt))
      left = dx < 0
      const point = resolveObstacleCollision(s.currentScene,actor.x+dx/length*travel,actor.y+dy/length*travel,actor.r*.65)
      actor.bossMoving = Math.hypot(point.x-actor.x,point.y-actor.y) > .05
      actor.x=point.x;actor.y=point.y
    }
  }
  return {
    adapter,
    reset() { timeline?.cancel(); state=undefined;actor=undefined;timeline=undefined;transformAt=-Infinity;lastReleaseAt=-Infinity;lastClearAt=-Infinity;left=false },
    snapshot(s: GameState) {
      if (!actor || !timeline || s!==state) return null
      return { actor, warning:timeline.warning(), transformAt, lastReleaseAt, lastClearAt, left }
    },
  }
}
