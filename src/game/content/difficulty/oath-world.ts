import { BALANCE } from '../../config'
import { damageHero } from '../../combat'
import type { GameHooks, GameState } from '../../types'
import { runModifiers } from './run-config'
import { clearApproach, pointIsClear, radialPoint } from '../../world'

type EnvironmentOath = 'soul-sanctum' | 'eclipse-corruption'
export interface OathHazard {
  x: number; y: number; radius: number; innerRadius: number
  start: number; releaseAt: number; clearAt: number; released: boolean
}
export interface OathWorld {
  kind: EnvironmentOath; scene: number; cycle: number; nextAt: number; hazard?: OathHazard
}
const rules = BALANCE.difficulties.environmentOathCandidates

export function oathHazardContains(h: OathHazard, x: number, y: number, padding: number): boolean {
  const d2 = (x-h.x)**2+(y-h.y)**2
  return d2 <= (h.radius+padding)**2 && (h.innerRadius===0 || d2 >= Math.max(0,h.innerRadius-padding)**2)
}

/** Only on circle warning creation: at most eight cached terrain queries. */
function hasCircleEscape(s: GameState, actorRadius: number, radius: number, seconds: number): boolean {
  const hero=s.hero!
  const reach=radius+actorRadius+1
  if (hero.speed*seconds<reach) return false
  for(let i=0;i<8;i++){
    const target=radialPoint(hero,i/8,reach)
    if(pointIsClear(s.currentScene,target,actorRadius)&&clearApproach(s.currentScene,hero,target,actorRadius))return true
  }
  return false
}

/** One run-owned warning; no additional actor scan, timer, listener or catch-up attacks. */
export function tickOathWorld(s: GameState, hooks: GameHooks, actorRadius: number): void {
  const hero=s.hero
  if (!hero || hero.hp<=0 || s.mode!=='play' || !Number.isFinite(s.time)) return
  const difficulty=s.difficulty
  if (!difficulty || !('oaths' in difficulty) || s.runMode!=='standard') { if(s.oathWorld) delete s.oathWorld; return }
  const kind=difficulty.oaths.includes('soul-sanctum')?'soul-sanctum':difficulty.oaths.includes('eclipse-corruption')?'eclipse-corruption':null
  if (!kind) { if(s.oathWorld) delete s.oathWorld; return }
  const rule=rules[kind], now=s.time
  if (!s.oathWorld || s.oathWorld.kind!==kind || s.oathWorld.scene!==s.currentScene)
    s.oathWorld={kind,scene:s.currentScene,cycle:0,nextAt:now+rule.firstWarningAt}
  const w=s.oathWorld
  // Never combine an environmental tell with a live boss's arena mechanics.
  if (s.bossSpawned && !s.bossDefeated) { w.hazard=undefined; w.nextAt=now+rule.firstWarningAt; return }
  const h=w.hazard
  if (h && !h.released && now>=h.releaseAt && now<h.clearAt) {
    h.released=true
    if (oathHazardContains(h,hero.x,hero.y,actorRadius))
      damageHero(s,rule.damage*runModifiers(s).enemyDamage,hooks)
  }
  if (s.mode!=='play' || hero.hp<=0) return
  if(h && now>=h.clearAt)w.hazard=undefined
  if(w.hazard || now<w.nextAt)return
  const ring=kind==='eclipse-corruption'||w.cycle%2===0||!hasCircleEscape(s,actorRadius,rule.radius,rule.warningSeconds)
  w.cycle++
  const releaseAt=now+rule.warningSeconds
  w.hazard={x:hero.x,y:hero.y,radius:rule.radius,innerRadius:ring?rule.innerRadius:0,start:now,releaseAt,clearAt:releaseAt+rule.releaseVisualSeconds,released:false}
  w.nextAt=now+rule.periodSeconds
  hooks.sfx(kind==='soul-sanctum'?'scene':'boss')
}
