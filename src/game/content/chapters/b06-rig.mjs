// B06 Corruption: native, identity-preserving detached assets. Candidate calibration.
const bind = [
  // [id, parent, localX, localY, restAngle, imagePivotX, imagePivotY, sourcePixelScale]
  ['root', null, 0, 0, 0],
  ['pelvis', 'root', 0, -122, 0],
  ['torso', 'pelvis', 0, 0, 0, .56, .82, .245],
  ['head', 'torso', 5, -69, 0, .63, .84, .182],
  ['halo', 'head', 0, -31, 0, .52, .5, .286],
  ['back-cloak', 'torso', 0, -61, 0, .55, .10, .32],
  ['far-thigh', 'pelvis', 13, -4, -.12, .23, .10, .162],
  ['far-shin-and-boot', 'far-thigh', 14, 49, .11, .36, .12, .146],
  ['near-thigh', 'pelvis', -14, -3, .09, .72, .15, .168],
  ['near-shin-and-boot', 'near-thigh', -9, 50, -.06, .57, .12, .153],
  ['tabard', 'pelvis', -1, -1, 0, .61, .08, .231],
  ['far-upper-arm', 'torso', 28, -58, -.34, .80, .21, .147],
  ['far-forearm', 'far-upper-arm', -9, 38, -.1, .30, .16, .129],
  ['far-claw', 'far-forearm', 15, 34, -.1, .27, .11, .117],
  ['near-upper-arm', 'torso', -31, -54, .24, .44, .19, .157],
  ['near-forearm', 'near-upper-arm', 4, 40, .22, .24, .15, .136],
  ['near-claw', 'near-forearm', 16, 37, -.44, .30, .11, .121],
]
export const b06SlotOrder = Object.freeze([
  'halo','back-cloak','far-upper-arm','far-forearm','far-claw',
  'far-thigh','far-shin-and-boot','near-thigh','near-shin-and-boot','torso','tabard',
  'head','near-upper-arm','near-forearm','near-claw',
])
export const b06Clips = Object.freeze(['idle','move','windup','action','recovery','hurt','transform','death'])
const clamp = n => Math.max(0,Math.min(1,n))
const smooth = n => clamp(n)**2 * (3 - 2*clamp(n))
export function sampleB06(clip, progress, phase, detail={}) {
  if (!b06Clips.includes(clip) || ![1,2,3].includes(phase)) throw RangeError('Unrecognized Devourer rig clip or phase')
  const t = clamp(Number.isFinite(progress) ? progress : 0)
  const wave = Math.sin(t * Math.PI * 2)
  const pulse = Math.sin(Math.PI * smooth(t))
  const follow = Math.sin(t * Math.PI * 2 - .27)
  const u = smooth(t)
  const p = (phase - 1) / 2
  const motion = {}
  const move = (id, angle, x=0,y=0) => {motion[id] = [x,y,angle]}
  if (clip==='idle'){
    move('torso', .018*wave, 0, -.9*wave);move('head', -.022*wave);move('back-cloak', .045*follow)
    move('near-upper-arm', -.041*wave);move('far-upper-arm', .032*wave);move('tabard', .041*follow)
  }
  if (clip==='move'){
    const amount=clamp(detail.moveAmount??1), waveMove=wave*amount, followMove=follow*amount
    move('pelvis', 0, 0, -Math.abs(waveMove)*2.8);move('torso', .04*amount)
    move('near-thigh', .20*waveMove);move('far-thigh', -.20*waveMove)
    move('near-shin-and-boot', -.23*Math.max(0,waveMove));move('far-shin-and-boot', -.23*Math.max(0,-waveMove))
    move('near-upper-arm', -.17*waveMove);move('far-upper-arm', .17*waveMove)
    move('back-cloak', .12*amount+.08*followMove);move('tabard', .085*waveMove)
  }
  const charge = clip==='windup' ? u : clip==='action' ? 1-u : 0
  const strike = clip==='action' ? u : clip==='recovery' ? 1-u : 0
  if(charge || strike){
    move('torso', -.14*charge+.17*strike, -2*charge+4*strike, 3*charge-2*strike)
    move('head', .08*charge-.13*strike)
    move('near-upper-arm', .67*charge-(.66+.10*p)*strike)
    move('near-forearm', -.64*charge+.33*strike);move('near-claw', .19*charge-.22*strike)
    move('far-upper-arm', -.44*charge+.46*strike);move('far-forearm', -.24*charge-.29*strike)
    move('tabard', -.11*charge+.11*strike);move('back-cloak', -.07*charge+.19*strike)
  }
  const add=(id,angle)=>{const p=motion[id]??[0,0,0];motion[id]=[p[0],p[1],p[2]+angle]}
  if(charge||strike){
    if(detail.attack==='corruption'){
      add('torso',.10*charge);add('head',.18*charge-.12*strike);add('near-claw',.18*strike)
    }else if(detail.attack==='devour'){
      add('head',-.18*charge+.24*strike);add('near-upper-arm',-.26*strike);add('far-upper-arm',.28*strike)
    }else if(detail.attack==='eclipse-ring'){
      add('near-upper-arm',.32*charge+.24*strike);add('far-upper-arm',-.32*charge-.24*strike);add('halo',.22*strike)
    }
  }
  const recoil=clip==='death'?0:clamp(detail.recoil??0)
  if(recoil){add('torso',-.07*recoil);add('head',-.08*recoil)}
  if(clip==='hurt'){move('torso', -.15*pulse,-3*pulse);move('head', -.13*pulse);move('near-upper-arm', .12*pulse)}
  if(clip==='transform'){
    move('torso', -.09*pulse,0,-3*pulse);move('head', -.17*pulse)
    move('near-upper-arm', .63*pulse);move('far-upper-arm',-.58*pulse);move('back-cloak',.16*pulse)
  }
  if(clip==='death'){
    const landed=smooth(t/.7)
    move('pelvis',-.08*landed,-16*landed,31*landed);move('torso',-.73*landed);move('head',-.27*landed)
    move('near-thigh',-.28*landed);move('far-thigh',.16*landed);move('near-upper-arm',.45*landed);move('far-upper-arm',-.16*landed)
  }
  const out={}
  for (const [id,parent,x0,y0,angle0,px,py,scale] of bind) {
    const [dx,dy,angle] = motion[id] ?? [0,0,0], x=x0+dx,y=y0+dy
    const a=parent ? out[parent] : {x:0,y:0,rotation:0}
    const c=Math.cos(a.rotation),s=Math.sin(a.rotation)
    const extra=id==='halo' ? 1+(phase-1)*.025+(clip==='transform'?.10*pulse:0) : 1
    out[id]={x:a.x+x*c-y*s,y:a.y+x*s+y*c,rotation:a.rotation+angle+angle0,pivot:[px,py],scale:scale*extra}
  }
  // Ground the lower measured sole without translating individual joints.
  // Through a stride, the planted boot keeps the actor on its shared contact plane.
  if (clip==='idle'||clip==='move') {
    const sole = (id,x,y) => {
      const b=out[id]
      return b.y+b.scale*(x*Math.sin(b.rotation)+y*Math.cos(b.rotation))
    }
    const below=Math.max(sole('near-shin-and-boot',13,460),sole('far-shin-and-boot',106,398))
    for(const id of b06SlotOrder)out[id].y-=below
  }
  return {parts:out,alpha:clip==='death'?1-smooth((t-.72)/.28):1,haloAlpha:.65+.26*p+(clip==='transform'?.09*pulse:0)}
}
