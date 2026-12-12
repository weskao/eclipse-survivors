// Shared native chapter art for formal ES5 campaign and rehearsal.
// Canvas is the default: source parts reach the main DPR backing store directly,
// without the optional legacy Pixi compositor's 1.5x intermediate downsample.
import { Application, Container, ImageSource, Sprite, Texture } from 'pixi.js'
import type { Ctx2D } from '../../render/ctx'
import type { ChapterBossAttack, ChapterBossPhase } from './encounter'
export type ChapterBossClip = 'idle'|'move'|'windup'|'action'|'recovery'|'hurt'|'transform'|'death'
type ArtSource = Readonly<{url:string; width:number; height:number}>
type SlotPose = Readonly<{x:number;y:number;rotation:number;scale:number;pivot:readonly number[];mirrorX?:boolean}>
export interface ChapterBossDetail {
  readonly attack?: ChapterBossAttack
  readonly moveAmount?: number
  readonly recoil?: number
}
export interface ChapterBossRigArt {
  readonly order: readonly string[]
  readonly sources: Readonly<Record<string,ArtSource>>
  sample(clip: ChapterBossClip, progress:number, phase:ChapterBossPhase, detail?: ChapterBossDetail): {
    parts: Record<string,SlotPose>; alpha:number; haloAlpha:number
  }
}
export interface ChapterBossMotion extends ChapterBossDetail {
  readonly clip: ChapterBossClip; readonly progress: number; readonly phase: ChapterBossPhase;
  readonly left: boolean; readonly flash: boolean
}
type RendererInfoContext = {
  readonly RENDERER: number
  getExtension(name:'WEBGL_debug_renderer_info'): { readonly UNMASKED_RENDERER_WEBGL: number } | null
  getParameter(name:number): unknown
}
/** A software GL compositor adds a full extra render/copy every frame.
 * An unavailable or masked renderer name is not evidence of software GL. */
export function isSoftwareChapterRenderer(gl: RendererInfoContext): boolean {
  try {
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const name: unknown = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
    return typeof name === 'string' && /swiftshader|llvmpipe|softpipe|software rasteriz|microsoft basic render driver/i.test(name)
  } catch {
    return false
  }
}
/** Same decoded art and coordinates on both PixiJS 8 and the low-power 2D
 * fallback. No rig installs on partially loaded imagery. */
export async function createChapterBossArt(rig: ChapterBossRigArt, canvasOnly = true) {
  const keys=Object.keys(rig.sources)
  if (!keys.length || new Set(rig.order).size !== rig.order.length || keys.length !== rig.order.length)
    throw Error('Invalid chapter sprite catalog')
  const decoded=await Promise.all(rig.order.map(async id=>{
    const file = rig.sources[id]
    if(!file) throw Error('Missing chapter boss rig part: '+id)
    const image=new Image()
    image.src=file.url
    await image.decode()
    if(image.naturalWidth!==file.width || image.naturalHeight!==file.height) throw Error('Wrong chapter sprite size: '+id)
    return {id,image}
  }))
  const w=580,h=470,anchorX=w/2,anchorY=h-88
  let app: Application | undefined, layer: Container | undefined
  let sprites: Array<{id:string;sprite:Sprite}> = []
  let lost=false, disposed=false
  const contextLost=(e:Event)=>{e.preventDefault();lost=true}
  const releasePixi = () => {
    if (!app) return
    app.canvas.removeEventListener('webglcontextlost',contextLost)
    const previous = app
    app=undefined;layer=undefined;sprites=[]
    previous.destroy(true,{children:true,texture:true,textureSource:true})
  }
  if (!canvasOnly) try {
    const next=new Application()
    await next.init({width:w,height:h,resolution:Math.min(1.5,window.devicePixelRatio||1),preference:['webgl'],
      backgroundAlpha:0,powerPreference:'low-power',autoStart:false,sharedTicker:false,antialias:true})
    app=next
    next.stop()
    if ('gl' in next.renderer && isSoftwareChapterRenderer(next.renderer.gl)) {
      releasePixi()
    } else {
      const root=new Container()
      next.stage.addChild(root)
      root.position.set(anchorX,anchorY)
      sprites=decoded.map(({id,image})=>{
        const sprite=new Sprite(new Texture({source:new ImageSource({resource:image})}))
        root.addChild(sprite)
        return {id,sprite}
      })
      next.canvas.addEventListener('webglcontextlost',contextLost)
      next.render()
      layer=root
    }
  } catch {
    releasePixi()
    // Drawing the exact same rig in existing Battle Canvas is a supported path,
    // not identity substitution. Some phones only allow one live GPU context.
  }
  return {
    paint(ctx:Ctx2D,x:number,y:number,motion:ChapterBossMotion) {
      if(disposed)return false
      const pose=rig.sample(motion.clip,motion.progress,motion.phase,motion)
      const face=motion.left?-1:1
      if(app&&layer&&!lost){
        layer.scale.x=face;layer.alpha=pose.alpha
        for(const {id,sprite} of sprites){
          const p=pose.parts[id]!
          sprite.anchor.set(p.pivot[0]!,p.pivot[1]!)
          sprite.position.set(p.x,p.y);sprite.rotation=p.rotation
          sprite.scale.set(p.scale*(p.mirrorX?-1:1),p.scale)
          sprite.alpha=id==='halo'?pose.haloAlpha:1
        }
        try{app.render();if(!lost){ctx.drawImage(app.canvas,x-anchorX,y-anchorY,w,h);return true}}catch{lost=true}
      }
      ctx.save()
      ctx.translate(x,y);ctx.scale(face,1);ctx.globalAlpha*=pose.alpha
      const alpha=ctx.globalAlpha
      for(const {id,image} of decoded){
        const p=pose.parts[id]!
        ctx.save()
        ctx.translate(p.x,p.y);ctx.rotate(p.rotation)
        ctx.scale(p.scale*(p.mirrorX?-1:1),p.scale)
        ctx.globalAlpha=alpha*(id==='halo'?pose.haloAlpha:1)
        ctx.drawImage(image,-p.pivot[0]!*image.naturalWidth,-p.pivot[1]!*image.naturalHeight)
        ctx.restore()
      }
      ctx.restore()
      return true
    },
    dispose(){
      if(disposed)return
      disposed=true
      releasePixi()
    },
  }
}
