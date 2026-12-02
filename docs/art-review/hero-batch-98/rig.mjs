// Review-only rigid hierarchy. Each rest pivot is in original frame pixels.
export function createRig(parts){
 const indices=new Map(); parts.forEach((p,i)=>{if(typeof p.id!=='string'||indices.has(p.id)||!Array.isArray(p.pivotWorld)||p.pivotWorld.length!==2||!p.pivotWorld.every(Number.isFinite))throw Error('Invalid rig part');indices.set(p.id,i)})
 const parents=parts.map(p=>{if(p.parent==null)return -1;const i=indices.get(p.parent);if(i===undefined)throw Error('Missing parent: '+p.parent);return i})
 const order=[],state=new Uint8Array(parts.length)
 function visit(i){if(state[i]===1)throw Error('Cyclic hierarchy');if(state[i]===2)return;state[i]=1;if(parents[i]>=0)visit(parents[i]);state[i]=2;order.push(i)}
 for(let i=0;i<parts.length;i++)visit(i)
 const out=parts.map(()=>({x:0,y:0,rotation:0}))
 return {pose(angles={}){for(const i of order){const p=parts[i],j=parents[i],o=out[i],a=angles[p.id]??0;if(!Number.isFinite(a))throw Error('Invalid angle');if(j<0){o.x=p.pivotWorld[0];o.y=p.pivotWorld[1];o.rotation=a;continue}const q=out[j],base=parts[j].pivotWorld,dx=p.pivotWorld[0]-base[0],dy=p.pivotWorld[1]-base[1],c=Math.cos(q.rotation),s=Math.sin(q.rotation);o.x=q.x+c*dx-s*dy;o.y=q.y+s*dx+c*dy;o.rotation=q.rotation+a}return out}}
}
export function sampleRig(parts,t,reduced=false,mode='joint'){
 if(reduced||mode==='rest')return {};if(!Number.isFinite(t))throw Error('Invalid clock');const angles={};for(const p of parts){if(p.motion){const {amplitude,phase}=p.motion;if(!Number.isFinite(amplitude)||!Number.isFinite(phase)||Math.abs(amplitude)>.2)throw Error('Invalid diagnostic motion');angles[p.id]=Math.sin(t*Math.PI*2+phase)*amplitude}}return angles
}
