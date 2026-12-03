// Browser-only audit of decoded source pixels against the unzoomed Pixi joint tree.
import { ImageSource, Matrix, Sprite, Texture, type Container } from 'pixi.js'
import { BOSS_DEFINITIONS, type BossId } from '../src/game/content/bosses/definitions'
import type { BossBodyMotion, BossBodyPose } from '../src/game/content/bosses/controller'
import { BOSS_BASE_DRAW_PX, bossPhaseVisualScale } from '../src/game/render/es2/boss-phase-layout'
import { bossRigPhaseIdFor, isBossRigCandidate, supportsBossP2ArtQa, type BossRigPart } from '../src/game/render/pixi-vfx/boss-rig'
import { loadBossP2ArtQa, loadBossRigCandidateImages } from '../src/game/render/pixi-vfx/boss-rig-candidate-assets'
import { createBossRig, loadBossRigImages } from '../src/game/render/pixi-vfx/boss-rig-pixi'

function visibleSize(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  const w = canvas.width = image.naturalWidth, h = canvas.height = image.naturalHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  const rgba = ctx.getImageData(0, 0, w, h).data
  let x0 = w, x1 = -1, y0 = h, y1 = -1
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3]! >= 16) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y)
    x1 = Math.max(x1, x); y1 = Math.max(y1, y)
  }
  if (x1 < x0) throw new Error('Empty body part: ' + image.src)
  return { width: x1 - x0 + 1, height: y1 - y0 + 1 }
}

export async function probeBossDensity(boss: BossId, phase: 1 | 2 | 3) {
  const id = bossRigPhaseIdFor(boss, phase)
  if (!id) throw new Error('Missing rig: ' + boss + '/' + phase)
  const material = phase === 2 && supportsBossP2ArtQa(boss)
  const images = isBossRigCandidate(id) ? await loadBossRigCandidateImages(id)
    : material ? await loadBossP2ArtQa(id, await loadBossRigImages(id)) : await loadBossRigImages(id)
  if (!images) throw new Error('Missing source recipe: ' + id)
  const textures: Partial<Record<BossRigPart, Texture>> = {}
  const entries = new Map<Texture, { id: BossRigPart; source: string; alpha: ReturnType<typeof visibleSize>; max: [number, number] }>()
  for (const [key, image] of Object.entries(images)) {
    const part = key as BossRigPart
    const texture = new Texture({ source: new ImageSource({ resource: image }) })
    textures[part] = texture
    entries.set(texture, { id: part, source: new URL(image.src).pathname, alpha: visibleSize(image), max: [0, 0] })
  }
  const rig = createBossRig(id, textures, material)
  rig.root.visible = true
  const sprites: Sprite[] = []
  const traverse = (c: Container) => {
    if (c instanceof Sprite) sprites.push(c)
    for (const child of c.children) traverse(child)
  }
  traverse(rig.root)
  const moves: BossBodyMotion[] = []
  const poses: BossBodyPose[] = ['idle', 'hurt', 'transform', 'death']
  for (let i = 0; i <= 40; i++) {
    const progress = i / 40
    for (const pose of poses) moves.push({ pose, progress, phase, x: 0, y: 0 })
    for (const facingX of [-1, 1] as const)
      moves.push({ pose: 'move', facingX, progress, phase, x: 0, y: 0 })
    for (const attackId of BOSS_DEFINITIONS[boss].phases[phase - 1]!) {
      for (const pose of ['windup', 'attack', 'recover'] as const)
        moves.push({ pose, progress, phase, attackId, x: 0, y: 0 })
    }
  }
  const transform = new Matrix()
  const drawSizePx = BOSS_BASE_DRAW_PX * bossPhaseVisualScale(phase)
  try {
    for (const motion of moves) {
      rig.pose(motion, motion.progress * 2.8, 0, 0, drawSizePx)
      for (const sprite of sprites) {
        const item = entries.get(sprite.texture)!
        const m = sprite.getGlobalTransform(transform)
        // Use transformed source axes. An AABB of a rotated narrow panel
        // would mix distinct axes and falsely demand extra source pixels.
        item.max[0] = Math.max(item.max[0], Math.hypot(m.a, m.b) * item.alpha.width)
        item.max[1] = Math.max(item.max[1], Math.hypot(m.c, m.d) * item.alpha.height)
      }
    }
    return {
      id, material, drawSizePx, sampledPoses: moves.length, sprites: sprites.length,
      parts: [...entries.values()].filter(part => part.max[0] > 0).map(({ max, ...part }) => {
        const density = Math.min(part.alpha.width / max[0], part.alpha.height / max[1])
        return { ...part, maxDisplayAxesPx: max, density, passes3x: density >= 3 - 1e-8 }
      }),
    }
  } finally {
    rig.root.destroy({ children: true })
    for (const texture of entries.keys()) texture.destroy(true)
  }
}
