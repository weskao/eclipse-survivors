// Review-only. No candidate can take ownership of a runtime hero body.
export function canShowCandidate(candidate,hero,direction,mode,enabled,reduced){
 return !!enabled&&!reduced&&mode==='joint'&&candidate.hero===hero&&candidate.direction===direction
}
export function candidatePlacement(candidate,parentRest,parentPose){
 const [w,h]=candidate.size,[x,y,bw,bh]=candidate.diagnosticBounds,[px,py]=parentRest
 if(![w,h,x,y,bw,bh,px,py,parentPose.x,parentPose.y,parentPose.rotation].every(Number.isFinite)||Math.min(w,h,bw,bh)<=0)throw Error('Invalid underlay geometry')
 const scale=Math.min(bw/w,bh/h),dx=x+bw/2-px,dy=y+bh/2-py,c=Math.cos(parentPose.rotation),s=Math.sin(parentPose.rotation)
 return {width:w*scale,height:h*scale,x:parentPose.x+c*dx-s*dy,y:parentPose.y+s*dx+c*dy,rotation:parentPose.rotation}
}
