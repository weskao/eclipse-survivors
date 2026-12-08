const compass=['e','se','s','sw','w','nw','n','ne']
const heroes=new Set(['crimson-paladin','knight','ranger','wizard','shadowblade','spirit-summoner'])
export function observedTerminalLane({hero,pose,settledFacing,requestedDirection,observeActual=false,paints}) {
  if(!heroes.has(hero)||!['death','victory'].includes(pose)||!Number.isInteger(settledFacing)||
      !compass[settledFacing]||!compass.includes(requestedDirection)||!paints?.length) return null
  const actual=compass[settledFacing]
  if(!observeActual&&actual!==requestedDirection) return null
  const root='/docs/art-review/es4-hero-canvas/'+hero+'/'+pose+'-'+actual+'/'
  if(!paints.every(({path})=>typeof path==='string'&&path.startsWith(root)&&/^page-\d+\.webp$/.test(path.slice(root.length)))) return null
  return {direction:actual,root}
}
