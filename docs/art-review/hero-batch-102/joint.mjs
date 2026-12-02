export function transform(point,pivot,angle){const x=point[0]-pivot[0],y=point[1]-pivot[1],c=Math.cos(angle),s=Math.sin(angle);return [pivot[0]+x*c-y*s,pivot[1]+x*s+y*c]}
export function mayActivate(part){return part?.status==='APPROVED'&&part.pivotVerified===true&&part.native3x===true}
