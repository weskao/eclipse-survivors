import {Application, Assets, Container, Sprite} from 'pixi.js';
import {sampleRig} from './pose.mjs';
const status=document.querySelector('#status');
const phase=document.querySelector('#phase'),clip=document.querySelector('#clip'),replay=document.querySelector('#replay'),toggle=document.querySelector('#toggle');
const rig=await fetch(new URL('./rig.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('rig.json');return r.json()});
const app=new Application();await app.init({width:900,height:660,background:0x171923,antialias:true,resolution:Math.min(devicePixelRatio,2),autoDensity:true,autoStart:false});
// The responsive wrapper owns CSS size; Pixi still owns the DPR-scaled backing buffer.
app.canvas.style.removeProperty('width');app.canvas.style.removeProperty('height');
const layer=new Container();layer.position.set(450,490);layer.scale.set(1.9);app.stage.addChild(layer);document.querySelector('#view').append(app.canvas);
const urls=rig.slots.map(s=>new URL(`./webp/celestial-archon-${s.texture}.webp`,import.meta.url).href);const textures=await Promise.all(urls.map(url=>Assets.load(url)));const slots=rig.slots.map((s,i)=>{const sprite=new Sprite(textures[i]);sprite.anchor.set(...s.anchor);layer.addChild(sprite);return {s,sprite}});
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let t=0,paused=motion.matches,disposed=false;
function paint(){const p=sampleRig(rig,clip.value,t,Number(phase.value));for(const {s,sprite} of slots){const b=p.bones[s.bone];sprite.position.set(b.x,b.y);sprite.rotation=b.rotation;const scale=s.scale/rig.textureScale*(s.bone==='halo'?p.halo.scale:1);sprite.scale.set(scale*(s.mirrorX?-1:1),scale);sprite.alpha=s.bone==='halo'?p.halo.alpha:1}layer.alpha=p.alpha;}
const finished=()=>!rig.clips[clip.value].loop&&t>=rig.clips[clip.value].duration;
const active=()=>!disposed&&!paused&&!document.hidden;
function syncPlayback(){toggle.textContent=finished()?'播放':paused?'繼續':'暫停'}
function tick(ticker){t+=Math.min(ticker.deltaMS,50)/1000;paint();if(finished()){app.stop();syncPlayback()}}
function refresh(){paint();app.render();if(active()&&!finished())app.start();else app.stop();syncPlayback()}
function reset(){t=0;refresh()}
function replayClip(){paused=false;reset()}
function togglePlay(){if(finished()){replayClip();return}paused=!paused;refresh()}
function onMotionChange(event){if(event.matches){paused=true;refresh()}}
phase.addEventListener('change',refresh);clip.addEventListener('change',reset);replay.addEventListener('click',replayClip);toggle.addEventListener('click',togglePlay);motion.addEventListener('change',onMotionChange);document.addEventListener('visibilitychange',refresh);app.ticker.add(tick);
window.addEventListener('pagehide',()=>{disposed=true;app.stop();app.ticker.remove(tick);document.removeEventListener('visibilitychange',refresh);motion.removeEventListener('change',onMotionChange);phase.removeEventListener('change',refresh);clip.removeEventListener('change',reset);replay.removeEventListener('click',replayClip);toggle.removeEventListener('click',togglePlay);app.destroy(true,{children:true,texture:false,textureSource:false});void Promise.allSettled(urls.map(url=>Assets.unload(url)))},{once:true});
status.textContent=`${slots.length} parts · ${rig.bones.length} bones · candidate`;refresh();
