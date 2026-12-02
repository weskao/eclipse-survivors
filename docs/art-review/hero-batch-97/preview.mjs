import { Application, Container, Sprite, Assets } from 'pixi.js'
import { placement } from './placement.mjs'
const manifests=import.meta.glob('./parts/*/*/manifest.json',{eager:true,import:'default'})
const urls=import.meta.glob('./parts/*/*/*.webp',{eager:true,query:'?url',import:'default'})
const entries=Object.entries(manifests)
const hero=document.querySelector('#hero'),status=document.querySelector('#status')
const app=new Application()
await app.init({width:700,height:460,background:0x222a36,autoStart:false,resolution:Math.min(devicePixelRatio,2),antialias:true})
document.querySelector('#stage').append(app.canvas)
for(const [key,m] of entries)hero.add(new Option(m.hero+' / '+m.direction,key))
let generation=0
async function draw(){
 const current=++generation,m=manifests[hero.value];if(!m)return
 const explode=document.querySelector('#explode').checked,scale=(document.querySelector('#large').checked?294:147)/Math.max(...m.sourceFrameSize)
 status.textContent='Loading…'
 try{
  const dir=hero.value.slice(0,hero.value.lastIndexOf('/')+1)
  const textures=await Promise.all(m.parts.map(part=>{const url=urls[dir+part.file];if(!url)throw new Error('Missing '+part.file);return Assets.load(url)}))
  if(current!==generation)return
  for(const old of app.stage.removeChildren())old.destroy({children:true})
  const root=new Container();root.position.set((700-m.sourceFrameSize[0]*scale)/2,(460-m.sourceFrameSize[1]*scale)/2);app.stage.addChild(root)
  for(let i=0;i<m.parts.length;i++){
   const part=m.parts[i],t=textures[i];if(t.width!==part.size[0]||t.height!==part.size[1])throw new Error('Texture dimensions differ')
   const p=placement(part,scale),s=new Sprite(t);s.anchor.set(p.ax,p.ay);s.scale.set(scale)
   s.position.set(p.x+(explode?(p.x-m.sourceFrameSize[0]*scale/2)*.8:0),p.y+(explode?(p.y-m.sourceFrameSize[1]*scale/2)*.8:0));root.addChild(s)
  }
  app.render();status.textContent=m.parts.length+' visible cuts · QA_PENDING · '+(explode?'exploded diagnostic':'rest-pose assembly')
 }catch(e){if(current===generation){for(const old of app.stage.removeChildren())old.destroy({children:true});app.render();status.textContent=String(e)}}
}
for(const el of [hero,document.querySelector('#explode'),document.querySelector('#large')])el.addEventListener('change',draw)
await draw()
