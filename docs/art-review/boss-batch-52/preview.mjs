import {Application,Container,Sprite,Assets} from 'pixi.js';
import {pose,localJoint} from './joint.mjs';
const manifest=await fetch(new URL('./manifest.json',import.meta.url)).then(r=>r.json());
const app=new Application();await app.init({width:680,height:460,background:0x202632,autoStart:false});document.querySelector('#stage').append(app.canvas);
const texture=async p=>Assets.load(new URL(p.file,import.meta.url).href);
const part=id=>manifest.parts.find(p=>p.id===id);const limbs=[];
for(const [i,side] of ['left','right'].entries()){
 const thigh=part('thigh-'+side),shin=part('shin-foot-'+side),hip=new Container(),knee=new Container();
 const top=new Sprite(await texture(thigh)),bottom=new Sprite(await texture(shin));top.position.set(-thigh.pivot[0],-thigh.pivot[1]);bottom.position.set(-shin.pivot[0],-shin.pivot[1]);
 const hp=thigh.pivot.map((x,j)=>x+thigh.origin[j]);const kp=shin.pivot.map((x,j)=>x+shin.origin[j]);knee.position.set(...localJoint(hp,kp));hip.addChild(knee,top);knee.addChild(bottom);hip.scale.set(.35);hip.position.set(235+i*210,55);app.stage.addChild(hip);limbs.push({hip,knee});
}
const ringPart=part('lava-ring'),ring=new Sprite(await texture(ringPart));ring.anchor.set(.5);ring.position.set(340,310);ring.scale.set(.8);app.stage.addChild(ring);
const phase=document.querySelector('#phase'),reduced=document.querySelector('#reduced'),toggle=document.querySelector('#ring');reduced.checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
function draw(){const p=pose(Number(phase.value),reduced.checked);limbs.forEach(({hip,knee},i)=>{hip.rotation=p.hip*(i?-1:1);knee.rotation=(i?-1:1)*p.knee});ring.visible=toggle.checked;ring.rotation=p.ring;app.render()}
for(const e of [phase,reduced,toggle])e.addEventListener('input',draw);draw();window.addEventListener('pagehide',()=>{for(const e of [phase,reduced,toggle])e.removeEventListener('input',draw);app.destroy(true,{children:true});},{once:true});
