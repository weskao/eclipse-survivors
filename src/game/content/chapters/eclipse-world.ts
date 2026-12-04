import { BALANCE } from '../../config'
import { damageHero } from '../../combat'
import { pointIsClear } from '../../world'
import type { GameHooks, GameState, Point } from '../../types'
import type { FactionBridge } from '../enemies/integration'
import type { FactionKind } from '../enemies/definitions'

interface BaseHazard { start:number; releaseAt:number; clearAt:number; released:boolean }
export interface Corruption extends BaseHazard {kind:'corruption';x:number;y:number;radius:number;innerRadius:number}
interface InvasionPoint extends Point {kind:FactionKind}
interface Invasion extends BaseHazard {kind:'invasion';points:InvasionPoint[]}
export interface EclipseWorld {cycle:number;nextAt:number;hazard?:Corruption|Invasion}
const rule=BALANCE.world.totalEclipseCandidate
const roster=['shadow-assassin','frost-wraith','fire-imp','shield-guardian'] as const

export function createEclipseWorld(seed:number):EclipseWorld{
  return {cycle:(seed>>>0)&1,nextAt:rule.firstWarningAt}
}
export function corruptionContains(h:Corruption,x:number,y:number,actorRadius:number):boolean{
  const d2=(x-h.x)**2+(y-h.y)**2
  return d2<=(h.radius+actorRadius)**2&&d2>=Math.max(0,h.innerRadius-actorRadius)**2
}
/** Fixed visible positions; the existing faction bridge owns admission, AI and rewards. */
export function tickEclipseWorld(state:GameState,hooks:GameHooks,actorRadius:number,factions?:FactionBridge,clear=pointIsClear,allowNewWarning=true):void{
  const world=state.eclipseWorld,hero=state.hero
  if(!world||!hero||state.mode!=='play'||hero.hp<=0||!Number.isFinite(state.time))return
  const now=state.time,h=world.hazard
  if(h&&!h.released&&now>=h.releaseAt&&now<h.clearAt){
    h.released=true
    if(h.kind==='corruption'){
      hooks.sfx('chapter-corruption-release')
      if(corruptionContains(h,hero.x,hero.y,actorRadius))damageHero(state,rule.corruptionDamage,hooks)
    }else if(factions){
      for(const p of h.points){
        if(factions.availableSpawnSlots(state)<=0)break
        if((p.x-hero.x)**2+(p.y-hero.y)**2<rule.minSpawnDistance**2||!clear(state.currentScene,p,rule.markerRadius))continue
        factions.spawn(state,p.kind,p.x,p.y)
      }
    }
  }
  if(state.mode!=='play'||hero.hp<=0)return
  if(h&&now>=h.clearAt)world.hazard=undefined
  if(!allowNewWarning||world.hazard||now<world.nextAt)return
  const cycle=world.cycle++,releaseAt=now+rule.warningSeconds
  const base={start:now,releaseAt,clearAt:releaseAt+rule.releaseVisualSeconds,released:false}
  world.nextAt=now+rule.periodSeconds
  if(cycle%2===0){
    world.hazard={...base,kind:'corruption',x:hero.x,y:hero.y,radius:rule.radius,innerRadius:rule.innerRadius}
    hooks.sfx('chapter-corruption-warning')
  }else if(factions&&factions.availableSpawnSlots(state)>0){
    const points:InvasionPoint[]=[]
    for(let i=0;i<rule.invasionCount;i++){
      const angle=(cycle*0.25+i/rule.invasionCount)*Math.PI*2
      const p={x:hero.x+Math.cos(angle)*rule.invasionRadius,y:hero.y+Math.sin(angle)*rule.invasionRadius}
      if(clear(state.currentScene,p,rule.markerRadius))points.push({...p,kind:roster[(cycle+i)%roster.length]!})
    }
    if(points.length){world.hazard={...base,kind:'invasion',points};hooks.sfx('chapter-invasion')}
  }
}
