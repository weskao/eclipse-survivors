export function localJoint(parent,child){if(![...parent,...child].every(Number.isFinite))throw Error('invalid pivot');return [child[0]-parent[0],child[1]-parent[1]]}
export function pose(phase,reduced=false){if(reduced||!Number.isFinite(phase))return {hip:0,knee:0,ring:0};const s=Math.sin(phase*2*Math.PI);return {hip:.12*s,knee:.18*Math.max(0,s),ring:.06*s}}
