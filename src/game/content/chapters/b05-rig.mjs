import rig from '../../../assets/es5/candidates/batch-04/stage-10/rig.json' with { type:'json' }
const overflowAssets = {
  halo: { scale:.195, pivot:[.49,.53] },
  'cloak-light':{scale:.203,pivot:[.91,.08]},
  'cloak-dark':{scale:.208,pivot:[.31,.075]},
  staff:{scale:.199,pivot:[.52,.53]},
}
export const b05SlotOrder = Object.freeze(rig.slots.map(s=>s.texture))
export const b05Clips = Object.freeze(['idle','move','windup','action','recovery','hurt','transform','death'])
const saturate = n => Math.max(0,Math.min(1,n))
const smooth = n => saturate(n)**2 * (3-2*saturate(n))
export function sampleB05(clip,progress,phase) {
 if(!b05Clips.includes(clip)||![1,2,3].includes(phase))throw RangeError('Unrecognized B05 clip or phase')
 const t=saturate(Number.isFinite(progress)?progress:0), u=smooth(t)
 const w=Math.sin(t*Math.PI*2), f=Math.sin(t*Math.PI*2-.4), pulse=Math.sin(u*Math.PI)
 const delta={}
 const shift=(id,x=0,y=0,r=0)=>{delta[id]=[x,y,r]}
 if(clip==='idle'||clip==='move'){
  const moving=clip==='move'
  shift('body',0,-2*w,moving?.035*w:.014*w)
  shift('head',0,0,-.02*w)
  shift('cloak-light',0,0,(moving?.10:.04)*f);shift('cloak-dark',0,0,-(moving?.095:.048)*f)
  shift('upper-left',0,0,-(moving?.11:.042)*w);shift('upper-right',0,0,(moving?.115:.042)*w)
  shift('leg-left',0,0,(moving?.15:.043)*Math.max(0,w));shift('leg-right',0,0,-(moving?.15:.041)*Math.max(0,-w))
 }
 const guard=clip==='windup'?u:clip==='action'?1-u:0
 const cast=clip==='action'?u:clip==='recovery'?1-u:0
 if(guard||cast){
  const p=(phase-1)/2
  shift('body',3*cast,-3*guard-5*cast,-.06*guard+.075*cast)
  shift('head',0,0,.075*guard-.12*cast)
  shift('upper-left',0,0,.23*guard-(.33+.10*p)*cast);shift('fore-left',0,0,-.29*guard+.23*cast)
  shift('upper-right',0,0,-.56*guard+(.29+.08*p)*cast);shift('fore-right',0,0,-.19*guard-.27*cast)
  shift('staff',0,0,.19*guard+.13*cast)
  shift('halo',0,0,.08*guard-.075*cast)
  shift('cloak-light',0,0,-.14*cast);shift('cloak-dark',0,0,.13*cast)
 }
 if(clip==='hurt'){shift('body',-4*pulse,0,-.08*pulse);shift('head',0,0,-.11*pulse)}
 if(clip==='transform'){
  shift('body',0,-7*pulse,.024*pulse);shift('head',0,0,-.06*pulse)
  shift('upper-left',0,0,-.31*pulse);shift('upper-right',0,0,.32*pulse)
  shift('cloak-light',0,0,-.14*pulse);shift('cloak-dark',0,0,.15*pulse);shift('halo',0,0,.22*pulse)
 }
 if(clip==='death'){
  shift('body',-6*u,32*u,-.38*u);shift('head',0,0,-.25*u)
  shift('upper-left',0,0,.27*u);shift('upper-right',0,0,-.20*u)
  shift('halo',0,8*u,.38*u)
 }
 const bones={}
 for(const {id,parent,x:x0,y:y0} of rig.bones){
  const [dx,dy,r]=delta[id]??[0,0,0], x=x0+dx,y=y0+dy
  const a=parent?bones[parent]:{x:0,y:0,rotation:0}
  const c=Math.cos(a.rotation),s=Math.sin(a.rotation)
  bones[id]={x:a.x+x*c-y*s,y:a.y+x*s+y*c,rotation:a.rotation+r}
 }
 const parts={}
 for(const slot of rig.slots){
  const adjusted=overflowAssets[slot.texture]
  const scale=(adjusted?.scale??Math.min(1,slot.scale)/3)*(slot.texture==='halo'
    ?[.85,1.05,1.25][phase-1]+(clip==='transform'?.14*pulse:0):1)
  parts[slot.texture]={...bones[slot.bone],pivot:adjusted?.pivot??slot.anchor,scale,mirrorX:!!slot.mirrorX}
 }
 return {parts,alpha:clip==='death'?1-smooth((t-.35)/.65):1,haloAlpha:[.62,.83,1][phase-1]}
}
