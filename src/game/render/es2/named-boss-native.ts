import { ImageSource, Matrix, Sprite, Texture, type Container } from 'pixi.js'
import manifest from '../../../assets/es5/boss-native/manifest.json'
import type { BossBodyMotion, BossSnapshot } from '../../content/bosses/controller'
import type { BossId } from '../../content/bosses/definitions'
import type { Ctx2D } from '../ctx'
import { createBossRig } from '../pixi-vfx/boss-rig-pixi'
import type { BossRigPart, BossRigRenderId } from '../pixi-vfx/boss-rig'
import { NAMED_BOSS_URLS } from './named-boss-native-urls'
import { bossPhaseVisualScale, BOSS_BASE_DRAW_PX } from './boss-phase-layout'

export { namedBossContactMotion } from './deferred-named-boss'

export const namedBossRecipeIds = Object.keys(manifest.assets) as BossRigRenderId[]
type Images = Partial<Record<BossRigPart, HTMLImageElement>>
type RecordPart = { path:string; size:number[]; alphaBounds:number[] }
const recipe=(id:BossRigRenderId)=>manifest.assets[id] as Record<string,RecordPart>
const smooth=(n:number)=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t)}

/** Reuse the exact authored joint tree, but paint into the existing world Canvas.
 * No WebGL context, intermediate bitmap, extra ticker or hitbox ownership. */
export function createNamedBossCanvasRig(id:BossRigRenderId,images:Images){
 const specs=recipe(id)
 if(!specs)throw Error('Unknown named-boss recipe')
 const textures:Partial<Record<BossRigPart,Texture>>={}
 const sources=new Map<Texture,{key:string;image:HTMLImageElement;alpha:readonly number[]}>()
 for(const [key,spec] of Object.entries(specs)){
  const image=images[key as BossRigPart]
  if(!image?.complete||image.naturalWidth!==spec.size[0]||image.naturalHeight!==spec.size[1])throw Error('Incomplete named-boss source: '+id+'/'+key)
 }
 for(const [key,spec] of Object.entries(specs)){
  const image=images[key as BossRigPart]!
  const texture=new Texture({source:new ImageSource({resource:image})})
  textures[key as BossRigPart]=texture;sources.set(texture,{key,image,alpha:spec.alphaBounds})
 }
 const material=id.endsWith('/phase-2')&&!id.startsWith('infernal-titan/')
 const rig=createBossRig(id,textures,material,true)
 rig.root.visible=true
 const sprites:Sprite[]=[]
 const collect=(node:Container)=>{if(node instanceof Sprite)sprites.push(node);for(const child of node.children)collect(child)}
 collect(rig.root)
 const matrix=new Matrix()
 let disposed=false,top=0
 const phase=Number(id.slice(-1)) as 1|2|3
 const maxSize=BOSS_BASE_DRAW_PX*bossPhaseVisualScale(phase)
 const density=()=>sprites.map(sprite=>{
  const source=sources.get(sprite.texture)!;const m=sprite.getGlobalTransform(matrix)
  const alphaWidth=source.alpha[2]!-source.alpha[0]!,alphaHeight=source.alpha[3]!-source.alpha[1]!
  const x=Math.hypot(m.a,m.b),y=Math.hypot(m.c,m.d)
  return {part:source.key,source:recipe(id)[source.key]!.path,alphaPixels:[alphaWidth,alphaHeight],
   displayAxes:[alphaWidth*x,alphaHeight*y],density:Math.min(1/x,1/y)}
 })
 const visit=(ctx:Ctx2D,node:Container)=>{
  ctx.save();node.updateLocalTransform();const m=node.localTransform
  ctx.transform(m.a,m.b,m.c,m.d,m.tx,m.ty)
  if(node instanceof Sprite){const image=sources.get(node.texture)!.image
   ctx.drawImage(image,-node.anchor.x*image.naturalWidth,-node.anchor.y*image.naturalHeight)
  }
  for(const child of node.children)visit(ctx,child)
  ctx.restore()
 }
 // Joint animation uses only rotations/translations. Root and sprite scales
 // remain constant for all poses; guard actual sampled texture axes, not padding.
 rig.pose({pose:'idle',progress:0,phase,x:0,y:0},0,0,0,maxSize)
 if(density().some(row=>!Number.isFinite(row.density)||row.density<3-1e-8)){
  rig.root.destroy({children:true});for(const texture of sources.keys())texture.destroy(true)
  throw Error('Insufficient native3x named-boss source: '+id)
 }
 return {
  id,root:rig.root,density,paintTop:()=>top,
  paint(ctx:Ctx2D,motion:BossBodyMotion,clock:number,actor:object,pursuing:boolean,size:number,reduced:boolean){
   if(disposed||motion.phase!==phase||!Number.isFinite(motion.progress)||!Number.isFinite(size)||size<=0||size>maxSize+.001)return false
   const sampled=reduced?{...motion,pose:'idle' as const,progress:0}:motion
   rig.pose(sampled,reduced?0:clock,0,0,size,reduced?undefined:{actor,pursuing})
   top=Infinity
   for(const sprite of sprites){const source=sources.get(sprite.texture)!;const m=sprite.getGlobalTransform(matrix)
    for(const x of [source.alpha[0]!,source.alpha[2]!])for(const y of [source.alpha[1]!,source.alpha[3]!])
     top=Math.min(top,m.b*(x-sprite.anchor.x*source.image.naturalWidth)+m.d*(y-sprite.anchor.y*source.image.naturalHeight)+m.ty)
   }
   ctx.save()
   if(motion.pose==='death')ctx.globalAlpha*=1-smooth((motion.progress-.25)/.75)
   visit(ctx,rig.root);ctx.restore();return true
  },
  dispose(){if(disposed)return;disposed=true;rig.root.destroy({children:true});for(const texture of sources.keys())texture.destroy(true);sources.clear();sprites.length=0},
 }
}
export type NamedBossCanvasRig=ReturnType<typeof createNamedBossCanvasRig>
export type NamedBossPainter=((ctx:Ctx2D,size:number,reduced:boolean)=>boolean)&{paintTop:()=>number}

async function loadRig(id:BossRigRenderId):Promise<NamedBossCanvasRig>{
 const parts=Object.entries(recipe(id));const loaded:Images={};let next=0
 // Bound decode concurrency even for large capes; publication is atomic.
 const workers=await Promise.allSettled(Array.from({length:Math.min(2,parts.length)},async()=>{
  while(next<parts.length){const [key,spec]=parts[next++]!;const load=NAMED_BOSS_URLS[spec.path.replace(/^src\//,'../../../')]
   if(!load)throw Error('Missing pinned named-boss URL: '+spec.path)
   const image=new Image();image.decoding='async';image.src=await load();await image.decode();loaded[key as BossRigPart]=image
  }
 }))
 const failed=workers.find(result=>result.status==='rejected');if(failed?.status==='rejected')throw failed.reason
 return createNamedBossCanvasRig(id,loaded)
}

/** One cache per mounted engine. All phases publish together; never swap a
 * partially decoded outfit during a committed strike, transform or corpse. */
export function createNamedBossArt(loader:(id:BossRigRenderId)=>Promise<NamedBossCanvasRig>=loadRig){
 let currentId:BossId|undefined, phases:Partial<Record<1|2|3,NamedBossCanvasRig>>={}
 let loading:Promise<void>|undefined, queue=Promise.resolve(), generation=0, disposed=false
 type PaintState={id:BossId;rig:NamedBossCanvasRig;body:BossBodyMotion;clock:number;pursuing:boolean;paint:NamedBossPainter}
 const actors=new WeakMap<object,PaintState>()
 const clear=()=>{for(const rig of Object.values(phases))rig.dispose();phases={}}
 const prepare=(id:BossId)=>{
  if(disposed)return Promise.resolve()
  if(currentId===id&&loading)return loading
  if(currentId===id&&phases[1])return Promise.resolve()
  const token=++generation;currentId=id;clear()
  // Serialize encounters too: a superseded decode finishes before the new one.
  // Stale results never publish and their sources are immediately released.
  const task=queue.then(async()=>{
   const next:Partial<Record<1|2|3,NamedBossCanvasRig>>={}
   try{
    for(const phase of [1,2,3] as const){
     if(disposed||token!==generation)return
     next[phase]=await loader(`${id}/phase-${phase}`)
    }
    if(!disposed&&token===generation){phases=next;return}
   }catch{/* Exact-source failure leaves the original character fallback. */}
   finally{
    if(phases!==next)for(const rig of Object.values(next))rig.dispose()
    if(token===generation)loading=undefined
   }
  })
  queue=task;loading=task;return task
 }
 return {
  ready:prepare,
  select(actor:object,snapshot:BossSnapshot,clock:number,pursuing:boolean):NamedBossPainter|undefined{
   if(disposed||!snapshot.id||!snapshot.phase||!snapshot.bodyMotion||snapshot.bodyMotion.phase!==snapshot.phase)return
   const id=snapshot.id;if(currentId!==id)return
   const rig=phases[snapshot.phase];if(!rig)return
   const body=snapshot.bodyMotion
   let state=actors.get(actor)
   if(!state||state.id!==id){
    if(body.pose!=='idle'&&body.pose!=='move')return
    state={id,rig,body,clock,pursuing,paint:undefined!}
    const ref=state
    state.paint=Object.assign((ctx:Ctx2D,size:number,reduced:boolean)=>ref.rig.paint(ctx,ref.body,ref.clock,actor,ref.pursuing,size,reduced),{paintTop:()=>ref.rig.paintTop()})
    actors.set(actor,state)
   }else{state.rig=rig;state.body=body;state.clock=clock;state.pursuing=pursuing}
   return state.paint
  },
  dispose(){if(disposed)return;disposed=true;++generation;clear();currentId=undefined;loading=undefined},
 }
}
export type NamedBossArt=ReturnType<typeof createNamedBossArt>

const portraits=new Map<BossId,Promise<string>>()
let portraitQueue:Promise<unknown>=Promise.resolve()
/** Static, bounded four-entry archive cache. Only this boss's P1 sources decode;
 * no combat simulation, GPU canvas or animation loop is started by the Bestiary. */
export function namedBossPortrait(id:BossId):Promise<string>{
 if(!['abyss-monarch','frost-sovereign','infernal-titan','eclipse-seraph'].includes(id))return Promise.reject(Error('Unknown named boss portrait'))
 let task=portraits.get(id)
 if(!task){task=portraitQueue.then(async()=>{
  const rig=await loadRig(`${id}/phase-1`)
  try{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=1152
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Portrait Canvas unavailable')
   ctx.scale(3,3);ctx.translate(192,340)
   rig.paint(ctx,{pose:'idle',phase:1,progress:0,x:0,y:0},0,{},false,255,true)
   return canvas.toDataURL('image/webp',.94)
  }finally{rig.dispose()}
 });portraitQueue=task.catch(()=>{});portraits.set(id,task)}
 return task
}
