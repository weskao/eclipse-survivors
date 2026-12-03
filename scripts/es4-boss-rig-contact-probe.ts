// Offline QA: test decoded alpha contact around each articulated arm joint.
import { ImageSource, Matrix, Sprite, Texture, type Container } from 'pixi.js'
import { BOSS_DEFINITIONS, type BossId } from '../src/game/content/bosses/definitions'
import type { BossBodyMotion, BossBodyPose } from '../src/game/content/bosses/controller'
import { BOSS_BASE_DRAW_PX, bossPhaseVisualScale } from '../src/game/render/es2/boss-phase-layout'
import { bossRigPhaseIdFor, isBossRigCandidate, supportsBossP2ArtQa, type BossRigPart } from '../src/game/render/pixi-vfx/boss-rig'
import { loadBossP2ArtQa, loadBossRigCandidateImages } from '../src/game/render/pixi-vfx/boss-rig-candidate-assets'
import { createBossRig, loadBossRigImages } from '../src/game/render/pixi-vfx/boss-rig-pixi'

function readAlpha(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  const w = canvas.width = image.naturalWidth
  const h = canvas.height = image.naturalHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  const rgba = ctx.getImageData(0, 0, w, h).data
  const alpha = new Uint8Array(w * h)
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3]!
  canvas.width = canvas.height = 1
  return { w, h, alpha }
}
type Alpha = ReturnType<typeof readAlpha>
function alphaAt(sprite: Sprite, im: Alpha, inverse: Matrix, x: number, y: number): number {
  const u = Math.floor(inverse.a * x + inverse.c * y + inverse.tx + sprite.anchor.x * im.w)
  const v = Math.floor(inverse.b * x + inverse.d * y + inverse.ty + sprite.anchor.y * im.h)
  return u < 0 || v < 0 || u >= im.w || v >= im.h ? 0 : im.alpha[v * im.w + u]!
}
export async function probeBossContact(boss: BossId, phase: 1 | 2 | 3, battleMotion = false) {
  const id = bossRigPhaseIdFor(boss, phase)!
  const material = phase === 2 && supportsBossP2ArtQa(boss)
  const images = isBossRigCandidate(id) ? await loadBossRigCandidateImages(id)
    : material ? await loadBossP2ArtQa(id, await loadBossRigImages(id)) : await loadBossRigImages(id)
  if (!images) throw new Error('Missing source: ' + id)
  const textures: Partial<Record<BossRigPart, Texture>> = {}
  const alpha = new Map<Texture, Alpha>()
  const partName = new Map<Texture, string>()
  for (const [key, image] of Object.entries(images)) {
    const part = key as BossRigPart
    const t = new Texture({ source: new ImageSource({ resource: image }) })
    textures[part] = t
    partName.set(t, part)
  }
  const rig = createBossRig(id, textures, material)
  rig.root.visible = true
  const sprites = new Map<string, Sprite>()
  const traverse = (c: Container) => {
    if (c instanceof Sprite) sprites.set(partName.get(c.texture)!, c)
    for (const child of c.children) traverse(child)
  }
  traverse(rig.root)
  const pairs: Record<string, [string, string]> = {}
  for (const side of ['left', 'right']) {
    pairs['shoulder-' + side] = ['torso', 'upper-' + side]
    pairs['elbow-' + side] = ['upper-' + side, 'fore-' + side]
    if (sprites.has('wing-root-' + side) && sprites.has('wing-outer-' + side))
      pairs['wing-fold-' + side] = ['wing-root-' + side, 'wing-outer-' + side]
    if (sprites.has('thigh-' + side) && sprites.has('shin-foot-' + side)) {
      pairs['hip-' + side] = ['torso', 'thigh-' + side]
      pairs['knee-' + side] = ['thigh-' + side, 'shin-foot-' + side]
    }
  }
  if (sprites.has('staff')) pairs['staff-socket'] = ['fore-left', 'staff']
  const joints = Object.entries(pairs).map(([key, [parent, child]]) => {
    const a = sprites.get(parent)!, b = sprites.get(child)!
    for (const spr of [a, b]) {
      if (!alpha.has(spr.texture)) {
        const im = images[partName.get(spr.texture)! as BossRigPart]!
        alpha.set(spr.texture, readAlpha(im))
      }
    }
    return { key, a, b, am: new Matrix(), bm: new Matrix(), samples: 0, zero: 0, nearZero: 0, min: Infinity, examples: [] as string[] }
  })
  const series: { label: string; motion: BossBodyMotion }[][] = []
  const defs: { pose: BossBodyPose; attackId?: BossBodyMotion['attackId']; facingX?: -1 | 1 }[] = [
    { pose: 'idle' }, { pose: 'hurt' }, { pose: 'transform' }, { pose: 'death' },
    { pose: 'move', facingX: -1 }, { pose: 'move', facingX: 1 },
  ]
  for (const attackId of BOSS_DEFINITIONS[boss].phases[phase - 1]!) {
    defs.push({ pose: 'windup', attackId }, { pose: 'attack', attackId }, { pose: 'recover', attackId })
  }
  for (const def of defs) series.push(Array.from({ length: 25 }, (_, i) => ({
    label: [def.pose, def.attackId, i].filter(x => x !== undefined).join('/'),
    motion: { ...def, phase, progress: i / 24, x: 0, y: 0 },
  })))
  const size = BOSS_BASE_DRAW_PX * bossPhaseVisualScale(phase)
  try {
    let t = 0
    for (const states of series) {
      t += .3
      const actor = {}
      for (const [i, { label, motion }] of states.entries()) {
        t += .033
        const pursuing = motion.pose === 'move' || motion.pose === 'recover'
        const dx = pursuing ? i * 3.2 * (motion.facingX ?? 1) : 0
        rig.pose({ ...motion, x: dx }, t, 0, 0, size, battleMotion ? { actor, pursuing } : undefined)
        for (const j of joints) {
          const bm = j.b.getGlobalTransform(j.bm)
          const x = bm.tx, y = bm.ty
          bm.invert()
          const am = j.a.getGlobalTransform(j.am).invert()
          const ai = alpha.get(j.a.texture)!, bi = alpha.get(j.b.texture)!
          let count = 0
          for (let dx = -7; dx <= 7; dx++) for (let dy = -7; dy <= 7; dy++) {
            if (dx * dx + dy * dy > 49) continue
            if (alphaAt(j.a, ai, am, x + dx, y + dy) >= 128 && alphaAt(j.b, bi, bm, x + dx, y + dy) >= 128)
              count++
          }
          j.samples++
          if (count < j.min) j.min = count
          if (count === 0) {
            j.zero++
            let overlaps = false
            // A visual seam can bridge through a nearby edge even when the
            // intended pivot is transparent. Keep those two findings separate.
            search: for (let dx = -28; dx <= 28; dx += 2) for (let dy = -28; dy <= 28; dy += 2) {
              if (dx * dx + dy * dy > 28 * 28) continue
              if (alphaAt(j.a, ai, am, x + dx, y + dy) >= 128 && alphaAt(j.b, bi, bm, x + dx, y + dy) >= 128) {
                overlaps = true
                break search
              }
            }
            if (!overlaps) j.nearZero++
            if (j.examples.length < 10) j.examples.push(label)
          }
        }
      }
    }
    return { id, material, joints: joints.map(({ key, min, zero, nearZero, samples, examples }) => ({ key, min, zero, nearZero, samples, examples })) }
  } finally {
    rig.root.destroy({ children: true })
    for (const texture of Object.values(textures)) texture?.destroy(true)
  }
}
