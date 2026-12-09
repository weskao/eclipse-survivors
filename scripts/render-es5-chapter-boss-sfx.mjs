// Original procedural Foley, rendered offline. No samples or external dependencies.
// node scripts/render-es5-chapter-boss-sfx.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const profiles = Object.values(JSON.parse(readFileSync(new URL('../src/game/content/chapters/attack-audio.json', import.meta.url), 'utf8')))
const rate = 24000, slot = 3.25, releaseAt = 2, tail = 1.25, tau = Math.PI * 2
const materials = {
  light: { partials: [1, 2, 3.02, 4.01], sweep: [.8, 1.35], strikes: [0], air: .12, weight: .18, decay: 4.6 },
  dark:  { partials: [1, 1.5, 2.11, 3.18], sweep: [1.4, .62], strikes: [0,.13], air: .20, weight: .35, decay: 4.0 },
  glass: { partials: [1, 2.70, 4.08, 7.12], sweep: [1, 1.26], strikes: [0,.045,.082,.142,.211], air: .45, weight: .08, decay: 6.3 },
  rot:   { partials: [1, 1.03, 2.04, 5.11], sweep: [.7, .92], strikes: [0,.18,.34], air: .65, weight: .17, decay: 4.8 },
  bite:  { partials: [1, 1.74, 2.46, 5.22], sweep: [.55, 1.64], strikes: [0,.029], air: .63, weight: .60, decay: 7.0 },
  ring:  { partials: [1, 1.5, 2.99, 4.48], sweep: [1, .75], strikes: [0,.24], air: .22, weight: .41, decay: 3.1 },
}
const fade = (t,len) => Math.max(0, Math.min(1, t/.012, (len-t-.002)/.045))
const ring = (phase, partials) => partials.reduce((sum, p, j) => sum + Math.sin(phase*p)/(j+1), 0)
function render(p, warning) {
  const len = warning ? p.windup : tail
  const a = new Float32Array(Math.round(rate*len))
  const m = materials[p.material]
  let seed = 17239
  for (const ch of p.material) seed = (Math.imul(seed, 33)+ch.charCodeAt(0)) >>> 0
  let phase=0, bass=0, fast=0, slow=0
  for (let i=0;i<a.length;i++) {
    const t=i/rate, u=t/len
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const n=seed/2147483648-1
    fast+=.34*(n-fast); slow+=.038*(n-slow)
    if (warning) {
      const [from,to]=m.sweep
      phase+=tau*p.pitch*(from+(to-from)*u*u)/rate
      const pulse=.68+.32*Math.sin(tau*(p.material==='ring'?3:5)*t + u*u*6)
      // An audible onset, then accelerating energy before the simulation release.
      const pluck=.35*Math.exp(-t*17)
      a[i]=fade(t,len)*(pluck+.17+.65*u**1.6)*(.20*ring(phase,m.partials)*pulse+m.air*(fast-slow)*.45)
    } else {
      phase+=tau*p.pitch*(.73+.58*Math.exp(-t*14))/rate
      bass+=tau*(54+32*Math.exp(-t*30))/rate
      let hits=0
      for (const at of m.strikes) {
        const dt=t-at
        if(dt>=0) hits+=Math.min(1,dt/.003)*Math.exp(-dt*(p.material==='rot'?16:49))
      }
      const body=.32*ring(phase,m.partials)*Math.exp(-t*m.decay)
      const strike=hits*(m.air*(n-fast)+.19*fast)
      const low=m.weight*(.59*Math.sin(bass)+.22*Math.sin(bass*2))*Math.exp(-t*9)
      const decay = (i>1872?a[i-1872]*.19:0)+(i>3408?a[i-3408]*.11:0)
      a[i]=fade(t,len)*(body+strike+low+decay)
    }
  }
  let peak=0
  for (const n of a) peak=Math.max(peak,Math.abs(n))
  const gain=(warning?.24:.52)/peak
  return a.map(n=>n*gain)
}
for (const boss of new Set(profiles.map(p=>p.boss))) {
  const attacks=profiles.filter(p=>p.boss===boss)
  const frames=Math.round(slot*rate*attacks.length), wav=Buffer.alloc(44+frames*2)
  wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32)
  wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(frames*2,40)
  for(const attack of attacks) for(const warning of [true,false]) {
    const pcm=render(attack,warning), start=Math.round((attack.offset+(warning?0:releaseAt))*rate)
    for(let i=0;i<pcm.length;i++)wav.writeInt16LE(Math.round(pcm[i]*32767),44+(start+i)*2)
  }
  writeFileSync(new URL('../public/audio/boss/attacks/'+boss+'.wav',import.meta.url),wav)
  console.log(boss,wav.length)
}
