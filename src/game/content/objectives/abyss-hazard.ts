import { BALANCE } from '../../config'
import { damageHero } from '../../combat'
import type { GameState, GameHooks } from '../../types'

export interface AbyssWarning {
  x:number; y:number; radius:number; innerRadius:number
  start:number; releaseAt:number; clearAt:number; released:boolean
}
export interface AbyssHazardState {
  epoch:number; scene:number; nextAt:number; warning?:AbyssWarning
}
const schedule=BALANCE.modes.endlessAbyss
const rule=schedule.hazard

export function abyssHazardContains(h:AbyssWarning,x:number,y:number,padding:number):boolean{
  const d2=(x-h.x)**2+(y-h.y)**2
  return d2>=(Math.max(0,h.innerRadius-padding))**2&&d2<=(h.radius+padding)**2
}

/** One run-owned warning; no timer, actor scan, catch-up or parallel world loop. */
export function tickAbyssHazard(s:GameState,hooks:GameHooks):void{
  const hero=s.hero, now=s.time
  if(!hero||hero.hp<=0||s.mode!=='play'||!Number.isFinite(now))return
  const epoch=Math.floor(now/schedule.epochSeconds)
  if(s.runMode!=='endless-eclipse'||!s.endgameModifiers||schedule.phases[epoch%schedule.phases.length]!=='hazard'){
    if(s.abyssHazard)delete s.abyssHazard
    return
  }
  if(!s.abyssHazard||s.abyssHazard.epoch!==epoch||s.abyssHazard.scene!==s.currentScene)
    s.abyssHazard={epoch,scene:s.currentScene,nextAt:now+rule.firstWarningAt}
  const w=s.abyssHazard
  if(s.bossSpawned&&!s.bossDefeated){w.warning=undefined;w.nextAt=now+rule.firstWarningAt;return}
  const h=w.warning
  if(h&&!h.released&&now>=h.releaseAt&&now<h.clearAt){
    h.released=true
    if(abyssHazardContains(h,hero.x,hero.y,17))damageHero(s,rule.damage*s.endgameModifiers.enemyDamage,hooks)
  }
  if(hero.hp<=0||s.mode!=='play')return
  if(h&&now>=h.clearAt)w.warning=undefined
  if(w.warning||now<w.nextAt||now+rule.warningSeconds+rule.releaseVisualSeconds>=(epoch+1)*schedule.epochSeconds)return
  const releaseAt=now+rule.warningSeconds
  w.warning={x:hero.x,y:hero.y,radius:rule.radius,innerRadius:rule.innerRadius,start:now,releaseAt,clearAt:releaseAt+rule.releaseVisualSeconds,released:false}
  w.nextAt=now+rule.periodSeconds
  hooks.sfx('scene')
}
