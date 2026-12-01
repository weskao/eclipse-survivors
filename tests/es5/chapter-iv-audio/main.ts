import { createAudioSystem } from '../../../src/game/audio/engine'
import { createEs2AudioAdapter } from '../../../src/game/audio/es2/adapter'
import type { Es2Scene } from '../../../src/game/audio/es2/score'
import type { SfxCue } from '../../../src/game/types'
const audio=createAudioSystem({bgm:new Audio(),storage:null})
const port=audio.createEs2Port!()
const adapter=createEs2AudioAdapter({audio,...port})
const controller=new AbortController(), signal=controller.signal
const status=document.querySelector<HTMLElement>('#status')!
const buttons=[...document.querySelectorAll<HTMLButtonElement>('[data-scene]')]
let raf=0, playing=false
function frame(){if(!playing)return;adapter.tick('play');raf=requestAnimationFrame(frame)}
function wake(){audio.setExternalScoreActive?.(true);audio.onScreen('play');adapter.wakeFromGesture()}
function stop(){playing=false;cancelAnimationFrame(raf);raf=0;adapter.interrupt();for(const b of buttons)b.setAttribute('aria-pressed','false');status.textContent='已停止 / Stopped'}
audio.setMusicVolume(65);audio.setSfxVolume(75)
for(const button of buttons)button.addEventListener('click',()=>{
  wake();adapter.setScene(button.dataset.scene as Es2Scene)
  for(const b of buttons)b.setAttribute('aria-pressed',String(b===button))
  status.textContent='播放中 / Playing: '+button.textContent
  if(!playing){playing=true;raf=requestAnimationFrame(frame)}
},{signal})
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-cue]'))button.addEventListener('click',()=>{
  wake();audio.playSfx(button.dataset.cue as SfxCue);status.textContent='音效 / SFX: '+button.textContent
},{signal})
document.querySelector('#stop')!.addEventListener('click',stop,{signal})
for(const [id,set] of [['music',(v:number)=>audio.setMusicVolume(v)],['sfx',(v:number)=>audio.setSfxVolume(v)]] as const)
  document.querySelector<HTMLInputElement>('#'+id)!.addEventListener('input',event=>set(Number((event.currentTarget as HTMLInputElement).value)),{signal})
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},{signal})
window.addEventListener('pagehide',()=>{stop();controller.abort();adapter.dispose();audio.dispose()},{once:true,signal})
