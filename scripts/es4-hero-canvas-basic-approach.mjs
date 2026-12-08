/** Choose real Battle movement for an ordinary basic replay. Never aims the hero by writing state. */
const octants=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
export function basicApproach({position,spacing},heading) {
  if(!position||!spacing?.targets?.length||!(spacing.range>10))return null
  const range=spacing.range, axis=heading.map(v=>v/Math.hypot(...heading))
  const at=(x,y)=>spacing.targets.map(({x:a,y:b,radius})=>{
    const dx=a-position.x-x,dy=b-position.y-y
    const p=dx*axis[0]+dy*axis[1], c=Math.abs(dx*axis[1]-dy*axis[0]),gap=Math.hypot(dx,dy)-radius
    return {gap,aligned:p>0&&c<=p*.34,penalty:c+Math.max(0,-p)}
  }).sort((a,b)=>a.gap-b.gap)[0]
  const here=at(0,0)
  if(here.aligned&&here.gap>14&&here.gap<=range*.96)return {hold:true}
  const choices=octants.flatMap(direction=>[26,55,90].map(distance=>{
    const [dx,dy]=direction.map(v=>v/Math.hypot(...direction)*distance)
    const p=at(dx,dy),adjacent=at(dx*.5,dy*.5)
    return{hold:false,direction,distance,score:Number(p.aligned)*115-Math.abs(p.gap-range*.72)*.62
      -.22*p.penalty-.12*distance-Math.max(0,14-adjacent.gap)*5}
  })).sort((a,b)=>b.score-a.score)
  const {hold,direction,distance}=choices[0]
  return {hold,direction,distance}
}
