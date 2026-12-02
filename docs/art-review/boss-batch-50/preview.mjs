import { Application, Assets, Sprite, Graphics } from 'pixi.js'
import manifest from './manifest.json'
import { wingPose } from './joint.mjs'
const urls=import.meta.glob('./*.webp',{eager:true,query:'?url',import:'default'})
const $=id=>document.getElementById(id),phase=$('phase'),play=$('play'),motion=matchMedia('(prefers-reduced-motion: reduce)')
const app=new Application(); await app.init({width:560,height:440,background:0x202e3d,autoStart:false,resolution:Math.min(devicePixelRatio,2),antialias:true})
$('stage').append(app.canvas)
let raf=0,disposed=false
try{
 const textures=await Promise.all(manifest.parts.map(async p=>{const t=await Assets.load(urls['./'+p.file]);if(t.width!==p.size[0]||t.height!==p.size[1])throw Error('Texture size mismatch');return t}))
 const sprites=manifest.parts.map((p,i)=>{const s=new Sprite(textures[i]);s.anchor.set(...p.pivot);s.scale.set(.30);s.position.set(i?315:245,180);app.stage.addChild(s);return s})
 const marker=new Graphics();for(const s of sprites)marker.circle(s.x,s.y,4).fill(0xffcd78);app.stage.addChild(marker)
 function paint(){const p=wingPose(Number(phase.value),motion.matches);sprites[0].rotation=p.left;sprites[1].rotation=p.right;app.render()}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0}
 function loop(ts){raf=0;if(disposed||document.hidden||motion.matches||!play.checked)return;phase.value=String((ts/2000)%1);paint();raf=requestAnimationFrame(loop)}
 function refresh(){stop();paint();if(!disposed&&!document.hidden&&!motion.matches&&play.checked)raf=requestAnimationFrame(loop)}
 phase.addEventListener('input',refresh);play.addEventListener('change',refresh);motion.addEventListener('change',refresh);document.addEventListener('visibilitychange',refresh)
 window.addEventListener('pagehide',()=>{disposed=true;stop();app.destroy(true,{children:true})},{once:true});$('status').textContent='2 wings loaded · pivot and scale provisional';refresh()
}catch(e){$('status').textContent=String(e)}
