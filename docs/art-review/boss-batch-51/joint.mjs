export function relative(child,parent){return [child[0]-parent[0],child[1]-parent[1]]}
export function pose(phase,reduced){const t=reduced||!Number.isFinite(phase)?0:phase*2*Math.PI;return {root:Math.sin(t)*.12,outer:Math.sin(t*1)*.09}}
