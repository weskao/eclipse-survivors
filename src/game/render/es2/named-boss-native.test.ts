import { describe, expect, it } from 'vitest'
import manifest from '../../../assets/es5/boss-native/manifest.json'
import { createFakeCtx } from '../fakes'
import { BOSS_DEFINITIONS, type BossId } from '../../content/bosses/definitions'
import type { BossBodyMotion } from '../../content/bosses/controller'
import { createNamedBossCanvasRig, createNamedBossArt, namedBossRecipeIds, namedBossContactMotion } from './named-boss-native'
import type { BossRigPart, BossRigRenderId } from '../pixi-vfx/boss-rig'
const imagesFor=(id:BossRigRenderId)=>Object.fromEntries(Object.entries(manifest.assets[id]).map(([key,entry])=>{
 const image=new Image();Object.defineProperties(image,{naturalWidth:{value:entry.size[0]},naturalHeight:{value:entry.size[1]},complete:{value:true}})
 return [key,image]
})) as Partial<Record<BossRigPart,HTMLImageElement>>

describe('formal named-boss native Canvas art',()=>{
 it('has exact separate recipes for four identities and every phase',()=>expect(namedBossRecipeIds).toHaveLength(12))
 it.each(Object.keys(manifest.assets) as BossRigRenderId[])('%s paints every live/terminal pose at native3x without GPU',id=>{
  const rig=createNamedBossCanvasRig(id,imagesFor(id));const [boss,phaseName]=id.split('/');const phase=Number(phaseName!.slice(-1)) as 1|2|3
  const actor={};const size=255*[1,1.12,1.24][phase-1]!
  const moves:BossBodyMotion[]=[]
  for(const p of [0,.25,.5,.75,1]){
   for(const pose of ['idle','move','hurt','transform','death'] as const)moves.push({pose,phase,progress:p,x:p*20,y:0})
   for(const attackId of BOSS_DEFINITIONS[boss as BossId].phases[phase-1]!)for(const pose of ['windup','attack','recover'] as const)moves.push({pose,phase,progress:p,x:0,y:0,attackId})
  }
  for(const motion of moves){
   const {ctx,drawn}=createFakeCtx();const previous=JSON.stringify(motion)
   expect(rig.paint(ctx,motion,motion.progress,actor,true,size,false)).toBe(true)
   if(motion.pose!=='death'||motion.progress<1)expect(drawn.length).toBeGreaterThan(8)
   expect(rig.density().every(row=>row.density>=3-1e-8)).toBe(true)
   expect(JSON.stringify(motion)).toBe(previous)
  }
  const a=createFakeCtx(),b=createFakeCtx()
  rig.paint(a.ctx,{pose:'move',phase,progress:.2,x:0,y:0},.2,actor,true,size,true)
  rig.paint(b.ctx,{pose:'attack',phase,progress:.8,x:0,y:0},.8,actor,true,size,true)
  expect(a.drawn).toEqual(b.drawn)
  rig.dispose();expect(rig.paint(a.ctx,moves[0]!,1,actor,false,size,false)).toBe(false)
 })
 it('fails malformed source geometry closed before publishing any rig',()=>{
  const id='abyss-monarch/phase-1';const images=imagesFor(id);delete images.head
  expect(()=>createNamedBossCanvasRig(id,images)).toThrow()
 })
 it('does not swap a late-decoded identity during an attack or death',async()=>{
  let resolve!:()=>void;const pending=new Promise<void>(r=>resolve=r)
  const art=createNamedBossArt(async id=>{await pending;return createNamedBossCanvasRig(id,imagesFor(id))})
  const actor={};const snapshot={id:'abyss-monarch' as const,phase:1 as const,bodyMotion:{pose:'attack' as const,phase:1 as const,progress:.2,x:0,y:0},telegraphs:[],projectiles:[]}
  expect(art.select(actor,snapshot,0,false)).toBeUndefined();resolve();await art.ready('abyss-monarch')
  expect(art.select(actor,snapshot,0,false)).toBeUndefined()
  expect(art.select(actor,{...snapshot,bodyMotion:{...snapshot.bodyMotion,pose:'death'}},0,false)).toBeUndefined()
  expect(art.select(actor,{...snapshot,bodyMotion:{...snapshot.bodyMotion,pose:'idle'}},0,false)).toBeTypeOf('function')
  expect(art.select(actor,snapshot,0,false)).toBeTypeOf('function');art.dispose()
 })
})

describe('bounded named encounter lifecycle',()=>{
 it('never starts IO in select, reuses the actor painter, and releases previous boss phases',async()=>{
  const rigs:ReturnType<typeof createNamedBossCanvasRig>[]=[]
  const art=createNamedBossArt(async id=>{const rig=createNamedBossCanvasRig(id,imagesFor(id));rigs.push(rig);return rig})
  const actor={};const snapshot={id:'abyss-monarch' as const,phase:1 as const,bodyMotion:{pose:'idle' as const,phase:1 as const,progress:0,x:0,y:0},telegraphs:[],projectiles:[]}
  expect(art.select(actor,snapshot,0,false)).toBeUndefined();expect(rigs).toHaveLength(0)
  await art.ready('abyss-monarch');expect(rigs).toHaveLength(3)
  const first=art.select(actor,snapshot,0,false)
  expect(art.select(actor,{...snapshot,bodyMotion:{...snapshot.bodyMotion,pose:'attack'}},1,false)).toBe(first)
  await art.ready('frost-sovereign');expect(rigs).toHaveLength(6)
  expect(art.select(actor,snapshot,0,false)).toBeUndefined()
  expect(first?.(createFakeCtx().ctx,255,false)).toBe(false)
  art.dispose()
  for(const rig of rigs)expect(rig.root.destroyed).toBe(true)
 })
 it('disposes stale decodes without loading their remaining phases and serializes new encounters',async()=>{
  let release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve)
  const ids:string[]=[],rigs:ReturnType<typeof createNamedBossCanvasRig>[]=[]
  const art=createNamedBossArt(async id=>{ids.push(id);await gate;const rig=createNamedBossCanvasRig(id,imagesFor(id));rigs.push(rig);return rig})
  const old=art.ready('abyss-monarch');await Promise.resolve()
  const next=art.ready('frost-sovereign');expect(ids).toEqual(['abyss-monarch/phase-1'])
  release();await Promise.all([old,next]);expect(ids).toEqual(['abyss-monarch/phase-1','frost-sovereign/phase-1','frost-sovereign/phase-2','frost-sovereign/phase-3'])
  expect(rigs[0]!.root.destroyed).toBe(true);art.dispose();expect(rigs.every(r=>r.root.destroyed)).toBe(true)
 })
})

it('uses real contact for hurt without interrupting authoritative strike or phase windows',()=>{
 for(const pose of ['windup','attack','transform','death'] as const){const body={pose,phase:1 as const,progress:.3,x:0,y:0};expect(namedBossContactMotion(body,.08)).toBe(body)}
 for(const pose of ['idle','move','recover'] as const){const body={pose,phase:1 as const,progress:.3,x:0,y:0};expect(namedBossContactMotion(body,.08)).toMatchObject({pose:'hurt',progress:.5});expect(namedBossContactMotion(body,0)).toBe(body)}
})
