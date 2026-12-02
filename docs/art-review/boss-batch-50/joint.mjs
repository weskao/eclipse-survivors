export function wingPose(phase,reduced=false){if(reduced||!Number.isFinite(phase))return {left:0,right:0};const left=Math.sin(phase*Math.PI*2)*.12;return {left,right:-left || 0}}
