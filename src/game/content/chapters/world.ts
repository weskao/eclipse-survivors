import { BALANCE } from '../../config'
import { damageHero } from '../../combat'
import type { GameHooks, GameState } from '../../types'

export type ChapterHazardKind = 'light' | 'dark' | 'rift'
export interface ChapterHazard {
  kind: ChapterHazardKind; x: number; y: number; radius: number; innerRadius: number
  start: number; releaseAt: number; clearAt: number; released: boolean
}
export interface ChapterWorld {
  cycle: number; nextAt: number; hazard?: ChapterHazard
}
const rule = BALANCE.world.shatteredHeavenCandidate
const kinds = ['light','rift','dark','rift'] as const

export function createChapterWorld(seed: number): ChapterWorld {
  return {cycle:(seed >>> 0) & 2,nextAt:rule.firstWarningAt}
}
export function chapterHazardContains(hazard: ChapterHazard,x:number,y:number,actorRadius:number): boolean {
  const d2=(x-hazard.x)**2+(y-hazard.y)**2
  return d2 <= (hazard.radius+actorRadius)**2 &&
    (hazard.innerRadius===0 || d2 >= Math.max(0,hazard.innerRadius-actorRadius)**2)
}
/** One visible warning at a time, fixed geometry shared by draw and hit. No catch-up burst. */
export function tickChapterWorld(state: GameState,hooks: GameHooks,actorRadius:number, allowNewWarning=true): void {
  const world=state.chapterWorld,hero=state.hero
  if(!world||!hero||state.mode!=='play'||hero.hp<=0||!Number.isFinite(state.time))return
  const now=state.time
  const hazard=world.hazard
  if(hazard&&!hazard.released&&now>=hazard.releaseAt&&now<hazard.clearAt){
    hazard.released=true
    if(hazard.kind==='rift')hooks.sfx('chapter-rift-release')
    if(chapterHazardContains(hazard,hero.x,hero.y,actorRadius))damageHero(state,rule.damage[hazard.kind],hooks)
  }
  if(state.mode!=='play'||hero.hp<=0)return
  if(hazard&&now>=hazard.clearAt)world.hazard=undefined
  if(!allowNewWarning||world.hazard||now<world.nextAt)return
  const kind=kinds[world.cycle++ % kinds.length]!
  const releaseAt=now+rule.warningSeconds
  world.hazard={kind,x:hero.x,y:hero.y,radius:rule.radius,innerRadius:kind==='dark'?rule.innerRadius:0,
    start:now,releaseAt,clearAt:releaseAt+rule.releaseVisualSeconds,released:false}
  world.nextAt=now+rule.periodSeconds
  hooks.sfx(kind==='rift'?'chapter-rift-warning':'chapter-inversion')
}
