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
export function sampleB05(clip,progress,phase,detail={}) {
 if(!b05Clips.includes(clip)||![1,2,3].includes(phase))throw RangeError('Unrecognized B05 clip or phase')
 const t=saturate(Number.isFinite(progress)?progress:0), u=smooth(t)
 const w=Math.sin(t*Math.PI*2), f=Math.sin(t*Math.PI*2-.4), pulse=Math.sin(u*Math.PI)
 const delta={}
 const shift=(id,x=0,y=0,r=0)=>{delta[id]=[x,y,r]}
 if(clip==='idle'||clip==='move'){
  const moving=clip==='move' ? saturate(detail.moveAmount??1) : 0
  shift('body',0,-2*w*(clip==='move'?moving:1),(.014+.021*moving)*w)
  shift('head',0,0,-.02*w)
  shift('cloak-light',0,0,(.04+.06*moving)*f);shift('cloak-dark',0,0,-(.048+.047*moving)*f)
  shift('upper-left',0,0,-(.042+.068*moving)*w);shift('upper-right',0,0,(.042+.073*moving)*w)
  shift('leg-left',0,0,(.043+.107*moving)*Math.max(0,w));shift('leg-right',0,0,-(.041+.109*moving)*Math.max(0,-w))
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
 // Same authored bones, now keyed to the real attack rather than HP phase alone.
 const add=(id,r)=>{const p=delta[id]??[0,0,0];delta[id]=[p[0],p[1],p[2]+r]}
 if(guard||cast){
  if(detail.attack==='light-verdict'){
   add('upper-right',-.22*guard-.10*cast);add('fore-right',-.17*guard);add('staff',-.12*cast)
  }else if(detail.attack==='dark-verdict'){
   add('body',-.08*guard+.10*cast);add('upper-left',-.28*cast);add('cloak-dark',.16*cast);add('halo',.20*cast)
  }else if(detail.attack==='broken-seal'){
   add('upper-left',-.25*guard-.25*cast);add('upper-right',.22*guard+.22*cast);add('halo',-.18*guard+.18*cast)
  }
 }
 const recoil=clip==='death'?0:saturate(detail.recoil??0)
 if(recoil){add('body',-.055*recoil);add('head',-.075*recoil)}
 if(clip==='hurt'){shift('body',-4*pulse,0,-.08*pulse);shift('head',0,0,-.11*pulse)}
 if(clip==='transform'){
  shift('body',0,-7*pulse,.024*pulse);shift('head',0,0,-.06*pulse)
  shift('upper-left',0,0,-.31*pulse);shift('upper-right',0,0,.32*pulse)
  shift('cloak-light',0,0,-.14*pulse);shift('cloak-dark',0,0,.15*pulse);shift('halo',0,0,.22*pulse)
 }
 if(clip==='death'){
  const settle=smooth(t/.7)
  shift('body',-6*settle,32*settle,-.38*settle);shift('head',0,0,-.25*settle)
  shift('upper-left',0,0,.27*settle);shift('upper-right',0,0,-.20*settle)
  shift('halo',0,8*settle,.38*settle)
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
 return {parts,alpha:clip==='death'?1-smooth((t-.72)/.28):1,haloAlpha:[.62,.83,1][phase-1]}
}
