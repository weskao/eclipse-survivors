// Review only: exact source knee shared across overlapping crops. No game-body ownership.
export function canShowLeg(c,hero,direction,mode,enabled,reduced){return !!enabled&&!reduced&&mode==='joint'&&hero===c.hero&&direction===c.direction}
export function legPlacement(c,part,parentRest,parentPose){
 const [l,t,r,b]=part.rect,[kx,ky]=c.kneeSource,[x,y]=c.kneeRest,[px,py]=parentRest,s=c.scale;
 if(![l,t,r,b,kx,ky,x,y,px,py,s,parentPose.x,parentPose.y,parentPose.rotation].every(Number.isFinite)||r<=l||b<=t||s<=0||kx<l||kx>r||ky<t||ky>b)throw Error('Invalid leg geometry');
 const dx=x-px,dy=y-py,a=parentPose.rotation;
 return {x:parentPose.x+Math.cos(a)*dx-Math.sin(a)*dy,y:parentPose.y+Math.sin(a)*dx+Math.cos(a)*dy,rotation:a,ax:(kx-l)/(r-l),ay:(ky-t)/(b-t),scale:s};
}
