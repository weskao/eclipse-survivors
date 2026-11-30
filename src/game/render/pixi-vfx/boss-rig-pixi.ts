import { Container, Sprite, type Texture } from 'pixi.js'
import { ABYSS_RIG_PARTS, sampleBossRig, type BossRigPart } from './boss-rig'
import type { BossBodyMotion } from '../../content/bosses/controller'

// Optional imported review assets. Missing pieces never enter the render path.
const loaders = import.meta.glob<string>('../../../assets/es2/production/bosses/candidates/rigs/batch-39/abyss-monarch/phase-2/*.webp', { query: '?url', import: 'default' })
const base = '../../../assets/es2/production/bosses/candidates/rigs/batch-39/abyss-monarch/phase-2/'

export async function loadAbyssRigImages(): Promise<Record<BossRigPart, HTMLImageElement> | null> {
  if (!ABYSS_RIG_PARTS.every(part => !!loaders[base + part + '.webp'])) return null
  const entries = await Promise.all(ABYSS_RIG_PARTS.map(async part => {
    const image = new Image()
    image.src = await loaders[base + part + '.webp']!()
    await image.decode()
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('Invalid Boss rig part')
    return [part, image] as const
  }))
  return Object.fromEntries(entries) as Record<BossRigPart, HTMLImageElement>
}

/** Prototype rigid hierarchy. Cloth skinning and hand sockets still require authored QA. */
export function createAbyssRig(textures: Record<BossRigPart, Texture>) {
  const root = new Container(), body = new Container()
  root.addChild(body); root.visible = false
  function part(parent: Container, key: BossRigPart, x: number, y: number, height: number, ax = .5, ay = 0): Sprite {
    const texture = textures[key], sprite = new Sprite(texture)
    sprite.anchor.set(ax, ay)
    sprite.position.set(x, y)
    sprite.height = height
    sprite.width = height * texture.width / texture.height
    parent.addChild(sprite)
    return sprite
  }
  const cloak = part(body, 'cloak', 0, -.79, .82)
  const moonLeft = part(body, 'crescent', -.31, -.59, .47, .5, .5)
  const moonRight = part(body, 'crescent', .31, -.59, .47, .5, .5)
  moonRight.scale.x *= -1 // Symmetric floating ornament only; no mirrored limbs.
  const orbLeft = part(body, 'orb', -.30, -.59, .16, .5, .5)
  const orbRight = part(body, 'orb', .30, -.59, .16, .5, .5)
  part(body, 'torso', 0, -.68, .69)
  part(body, 'head', 0, -.96, .35)
  const arms = (side: -1 | 1, upper: BossRigPart, fore: BossRigPart) => {
    const shoulder = new Container(), elbow = new Container()
    shoulder.position.set(side * .19, -.66)
    body.addChild(shoulder)
    elbow.position.set(side * .07, .17)
    shoulder.addChild(elbow)
    part(elbow, fore, 0, 0, .25, side < 0 ? .75 : .25, .08)
    part(shoulder, upper, 0, 0, .29, side < 0 ? .75 : .25, .12)
    return { shoulder, elbow }
  }
  const left = arms(-1, 'upper-left', 'fore-left')
  const right = arms(1, 'upper-right', 'fore-right')
  return {
    root,
    pose(motion: BossBodyMotion, clock: number, x: number, y: number, size: number) {
      const p = sampleBossRig(motion, clock)
      root.position.set(x, y); root.scale.set(size)
      body.position.y = p.bob; body.rotation = p.lean
      cloak.rotation = p.cloth - p.lean * .3
      moonLeft.rotation = p.orbit; moonRight.rotation = -p.orbit
      orbLeft.position.y = -.59 + p.orbit * .24; orbRight.position.y = -.59 - p.orbit * .24
      left.shoulder.rotation = p.cast * 1.05; right.shoulder.rotation = -p.cast * 1.05
      left.elbow.rotation = p.cast * .48; right.elbow.rotation = -p.cast * .48
    },
  }
}
