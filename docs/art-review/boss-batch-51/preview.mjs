import { Application,Assets,Container,Sprite,Graphics } from 'pixi.js'
import manifest from './manifest.json'; import {pose,relative} from './joint.mjs'
const $=id=>document.getElementById(id),motion=matchMedia('(prefers-reduced-motion: reduce)'),app=new Application();let raf=0,disposed=false
await app.init({width:820,height:540,background:0x223347,autoStart:false,resolution:Math.min(devicePixelRatio,2),antialias:true});$('stage').append(app.canvas)
try{
 const urls=import.meta.glob('./*.webp',{eager:true,query:'?url',import:'default'}),parts=new Map(await Promise.all(manifest.parts.map(async p=>{const t=await Assets.load(urls['./'+p.file]);if(t.width!==p.size[0]||t.height!==p.size[1])throw Error('Texture size mismatch');return [p.id,{...p,texture:t}]})))
 const roots=[],connectors=new Container();const scale=.32
 for(const [i,side] of ['left','right'].entries()){
  const r=parts.get('wing-root-'+side),o=parts.get('wing-outer-'+side),c=parts.get('shoulder-connector-'+side)
  const root=new Container(),outer=new Container();root.position.set(i?448:372,200);root.scale.set(scale);outer.position.set(...relative(o.pivotInWing,r.pivotInWing));root.addChild(outer)
  const os=new Sprite(o.texture);os.position.set(...relative(o.origin,o.pivotInWing));outer.addChild(os)
  const rs=new Sprite(r.texture);rs.position.set(...relative(r.origin,r.pivotInWing));root.addChild(rs)
  const mark=new Graphics();mark.circle(0,0,8).fill(0xffd27c);root.addChild(mark);const om=new Graphics();om.circle(0,0,8).fill(0x91f0ff);outer.addChild(om);app.stage.addChild(root);roots.push({root,outer,sign:i?1:-1})
  const cs=new Sprite(c.texture);cs.anchor.set(.5);cs.scale.set(.15);cs.position.set(i?500:320,444);connectors.addChild(cs)
 }
 app.stage.addChild(connectors)
 function paint(){let p=pose(Number($('phase').value),motion.matches);for(const r of roots){r.root.rotation=r.sign*p.root;r.outer.rotation=r.sign*p.outer}connectors.visible=$('connectors').checked;app.render()}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0}
 function tick(t){raf=0;if(disposed||document.hidden||motion.matches||!$('play').checked)return;$('phase').value=String(t/2400%1);paint();raf=requestAnimationFrame(tick)}
 function refresh(){stop();paint();if(!disposed&&!document.hidden&&!motion.matches&&$('play').checked)raf=requestAnimationFrame(tick)}
 for(const id of ['phase','play','connectors'])$(id).addEventListener('input',refresh);motion.addEventListener('change',refresh);document.addEventListener('visibilitychange',refresh);window.addEventListener('pagehide',()=>{disposed=true;stop();app.destroy(true,{children:true})},{once:true});$('status').textContent='6 textures loaded · diagnostic only · amber = root, cyan = outer joint';refresh()
}catch(e){$('status').textContent=String(e)}
