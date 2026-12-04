import { describe, expect, it } from 'vitest'
import { moveHero } from '../../movement'
import { createHero, createState } from '../../state'
import { pointIsClear, resolveObstacleCollision } from '../../world'
import type { GameHooks, Point } from '../../types'
import { createFactionBridge } from '../enemies/integration'
import { createChapterEncounterActor } from './actor'
import { createEclipseWorld, tickEclipseWorld } from './eclipse-world'
import { step } from '../../step'
import { sceneIndexAt } from '../../scene'
import { getMode } from '../../../meta/modes'
import { chapterBossWarningOverlaps, createChapterBossTimeline, type ChapterBossId, type ChapterBossPhase, type ChapterBossWarning } from './encounter'

const radius=17,speed=172,stepSize=1/60
const locations: readonly {scene:number; hero:Point; boss:Point}[] = Array.from({length:4},(_,scene)=>
  [{x:0,y:0},{x:310,y:342},{x:-460,y:235},{x:820,y:-470},{x:-950,y:-720}].map((center,i)=>{
    // Never treat an invalid terrain spawn as an impossible encounter.
    const hero=resolveObstacleCollision(scene,center.x,center.y,radius+1)
    const a=(i+1)*1.89
    const boss=resolveObstacleCollision(scene,hero.x+Math.cos(a)*132,hero.y+Math.sin(a)*132,48)
    return {scene,hero,boss}
  }),
).flat()
function nextWarning(id:ChapterBossId,phase:ChapterBossPhase,points:{hero:Point;boss:Point}):ChapterBossWarning {
  const t=createChapterBossTimeline(id,0)
  const frame=(now:number)=>({now,phase,running:true,...points})
  for(let now=.02;now<9;now+=.02){
    const result=t.advance(frame(now))
    if(result?.type==='warning'&&result.warning.phase===phase)return result.warning
  }
  throw Error('Missing expected authoritative warning')
}
function canWalkOut(h:ChapterBossWarning,scene:number,initial:Point,status?:{remaining:number;multiplier:number}):boolean {
  if(!chapterBossWarningOverlaps(h,initial,radius))return true
  // Measured base speed, normal easing and collision, no Dash or movement talent.
  // Allow 120 ms between seeing the telegraph and pressing a direction.
  const steps=Math.floor((h.releasesAt-h.issuedAt-.12)/stepSize)
  for(let bearing=0;bearing<24;bearing++){
    const angle=bearing*Math.PI/12, s=createState()
    s.currentScene=scene
    const hero=s.hero=createHero('knight')
    hero.speed=speed;hero.x=initial.x;hero.y=initial.y
    const direction={x:Math.cos(angle),y:Math.sin(angle)}
    for(let i=0;i<steps;i++){
      moveHero(s,direction,stepSize,status && .12+i*stepSize<status.remaining?status.multiplier:1)
      const point=resolveObstacleCollision(scene,hero.x,hero.y,radius)
      hero.x=point.x;hero.y=point.y
    }
    if(!chapterBossWarningOverlaps(h,hero,radius) && pointIsClear(scene,hero,radius-.01))return true
  }
  return false
}
describe('chapter boss windups are avoidable at baseline speed in representative terrain',()=>{
 it.each([
  ['celestial-archon',1,'light-verdict'],['celestial-archon',2,'dark-verdict'],['celestial-archon',3,'broken-seal'],
  ['eclipse-devourer',1,'corruption'],['eclipse-devourer',2,'devour'],['eclipse-devourer',3,'eclipse-ring'],
 ] as const)('%s phase %s: %s', (id,phase,name)=>{
  let contested=0
  for(const {scene,hero,boss} of locations){
    expect(pointIsClear(scene,hero,radius)).toBe(true)
    const warning=nextWarning(id,phase,{hero,boss})
    expect(warning.id).toBe(name)
    if(chapterBossWarningOverlaps(warning,hero,radius))contested++
    expect(canWalkOut(warning,scene,hero),
      `no walk-only route for ${id}/${phase} in scene ${scene} at ${hero.x},${hero.y}`).toBe(true)
  }
  if(name==='broken-seal') expect(contested).toBe(0) // Its tell anchors the safe central pocket on the hero.
  else expect(contested).toBeGreaterThan(0)
 })
})


// Stock hazard admission and shooting AI, not an injected test-only freeze.
function invaderArena() {
 const s=createState(), hero=s.hero=createHero('knight')
 s.mode='play'; s.runMode='standard'; s.W=1280; s.H=720
 s.time=getMode('standard').bossAt; s.currentScene=sceneIndexAt(s.time)
 hero.x=0; hero.y=0; hero.speed=speed; hero.attack=9000; s.spawnT=9000
 const factions=createFactionBridge({random:()=>.5})
 const hooks:GameHooks={sfx:()=>{},message:()=>{},offerUpgrades:()=>{},end:()=>{}}
 const world=s.eclipseWorld=createEclipseWorld(1)
 world.nextAt=s.time
 tickEclipseWorld(s,hooks,radius,factions)
 const h=world.hazard
 if(h?.kind!=='invasion')throw Error('Expected stock fourth-chapter invasion')
 s.time=h.releaseAt
 tickEclipseWorld(s,hooks,radius,factions)
 const invader=factions.runtime.enemies.find(enemy=>enemy.kind==='frost-wraith')
 if(!invader)throw Error('Invasion never admitted its Frost Wraith')
 // Stage the already spawned wave in the origin clearing to isolate its
 // timing. The Wraith still chooses and releases its own real projectile.
 for(const enemy of factions.runtime.enemies) if(enemy!==invader)enemy.hp=0
 invader.x=158;invader.y=0
 for(let i=0;i<180&&!factions.statuses.freeze;i++)factions.tick(s,stepSize,hooks)
 if(!factions.statuses.freeze)throw Error('Stock Wraith did not apply its projectile freeze')
 return {s,hero,hooks,factions,invader}
}

describe('the Devourer and a surviving Chapter IV Frost Wraith',()=>{
 it.each([
  [1,'corruption'],[2,'devour'],[3,'eclipse-ring'],
 ] as const)('phase %s %s leaves a sampled walk-only route with real invasion freeze', (phase,id)=>{
  const {factions}=invaderArena(), status={remaining:factions.statuses.freeze!.remaining,multiplier:factions.movementMultiplier}
  expect(status.remaining).toBeCloseTo(1.2)
  expect(status.multiplier).toBe(.6)
  for(const {scene,hero,boss} of locations) {
    const warning=nextWarning('eclipse-devourer',phase,{hero,boss})
    expect(warning.id).toBe(id)
    expect(canWalkOut(warning,scene,hero,status),
      `frozen walk-only route lost: ${id} scene ${scene} at ${hero.x},${hero.y}`).toBe(true)
  }
 })
 it('has a real world-bridge freeze, readable corruption tell and legal walk-out on the same step clock',()=>{
  const {s,hero,hooks,factions,invader}=invaderArena()
  const controller=createChapterEncounterActor({id:'eclipse-devourer',artReady:()=>true})
  s.eclipseWorld!.nextAt=Infinity
  s.eclipseWorld!.hazard=undefined
  function advance(x=0,y=0){step(s,stepSize,{x,y},hooks,undefined,controller.adapter,factions)}
  advance()
  expect(controller.snapshot(s)?.actor.chapterBossId).toBe('eclipse-devourer')
  const deadline=s.time+.85
  while(s.time<deadline)advance()
  // Same invader gets a genuine second shot timed immediately before the
  // boss tell. Positioning the attacker does not skip its release or hit test.
  invader.x=-80;invader.y=0
  invader.state='windup';invader.timer=.001;invader.aimX=hero.x;invader.aimY=hero.y
  hero.inv=0
  let warning=controller.snapshot(s)?.warning
  for(let i=0;i<30&&!warning;i++){advance();warning=controller.snapshot(s)?.warning}
  expect(warning?.id).toBe('corruption')
  expect(factions.statuses.freeze?.remaining).toBeGreaterThan(1.05)
  for(let i=0;i<8;i++)advance()
  // A still-living invader may land another projectile before release;
  // isolate the boss impact step rather than demanding immunity to the wave.
  let beforeRelease=s.damageTaken
  while(s.time<warning!.releasesAt){
    beforeRelease=s.damageTaken
    advance(0,1)
  }
  expect(invader.hp).toBeGreaterThan(0)
  expect(chapterBossWarningOverlaps(warning!,hero,radius)).toBe(false)
  expect(s.damageTaken).toBe(beforeRelease)
 })
})
