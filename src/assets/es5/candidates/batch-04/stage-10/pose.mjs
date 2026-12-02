// Candidate rigid-part skeletal rig, independent of the game simulation.
export function sampleRig(rig,clip,seconds,phase){
 const c=rig.clips[clip],p=rig.phases.find(p=>p.id===phase);if(!c||!p)throw new RangeError('Unknown clip/phase');
 const time=Number.isFinite(seconds)?Math.max(0,seconds):0;
 const u=c.loop?(time%c.duration)/c.duration:Math.min(1,time/c.duration),wave=Math.sin(u*Math.PI*2),pulse=Math.sin(u*Math.PI);
 const offsets={};const move=(id,x=0,y=0,rotation=0)=>offsets[id]={x,y,rotation};
 if(clip==='idle'){move('body',0,-3*wave,.018*wave);move('cloak-light',0,0,.045*wave);move('cloak-dark',0,0,-.045*wave);move('head',0,0,-.025*wave);move('upper-left',0,0,-.04*wave);move('upper-right',0,0,.04*wave)}
 // From fixed hip pivots: one leg advances while the other remains at its stance angle.
 if(clip==='move'){move('body',0,-3*Math.abs(wave),.035*wave);move('leg-left',0,0,.16*Math.max(0,wave));move('leg-right',0,0,.16*Math.max(0,-wave));move('upper-left',0,0,-.14*wave);move('upper-right',0,0,.14*wave);move('cloak-light',0,0,.09*wave);move('cloak-dark',0,0,-.09*wave)}
 if(clip==='attack'){move('body',4*pulse,-2*pulse,.12*pulse);move('upper-right',0,0,-.9*pulse);move('fore-right',0,0,-.45*pulse);move('upper-left',0,0,.18*pulse)}
 if(clip==='skill'){move('body',0,-9*pulse,0);move('upper-left',0,0,.8*pulse);move('upper-right',0,0,-.8*pulse);move('fore-left',0,0,.35*pulse);move('fore-right',0,0,-.35*pulse);move('cloak-light',0,0,.13*pulse);move('cloak-dark',0,0,-.13*pulse)}
 if(clip==='hit'){move('body',-7*pulse,0,-.1*pulse);move('head',0,0,-.12*pulse)}
 if(clip==='die'){move('body',0,36*u,.4*u);move('head',0,0,.25*u);move('upper-left',0,0,.35*u);move('upper-right',0,0,-.35*u)}
 const bones={};for(const b of rig.bones){const o=offsets[b.id]??{x:0,y:0,rotation:0};const x=b.x+o.x,y=b.y+o.y;const parent=b.parent?bones[b.parent]:{x:0,y:0,rotation:0};if(!parent)throw new Error(`Missing parent ${b.parent}`);const cos=Math.cos(parent.rotation),sin=Math.sin(parent.rotation);bones[b.id]={x:parent.x+x*cos-y*sin,y:parent.y+x*sin+y*cos,rotation:parent.rotation+o.rotation}}
 return {bones,halo:{alpha:Math.min(1,p.haloAlpha+(clip==='skill'?.22*pulse:0)),scale:p.haloScale*(1+(clip==='skill'?.16*pulse:0))},alpha:clip==='die'?1-u:1};
}
