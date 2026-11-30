import { Container, Sprite, type Texture } from 'pixi.js'
import { ABYSS_RIG_PARTS, FROST_RIG_PARTS, TITAN_RIG_PARTS, SERAPH_RIG_PARTS, SERAPH_SEGMENTED_WINGS, hasSegmentedSeraphWings, sampleBossRig, type BossRigPart, type BossRigId } from './boss-rig'
import type { BossBodyMotion } from '../../content/bosses/controller'

// Optional imported review assets. Missing pieces never enter the render path.
const loaders = import.meta.glob<string>('../../../assets/es2/production/bosses/candidates/rigs/batch-{39,40,41,42,43}/*/phase-2/*.webp', { query: '?url', import: 'default' })
const registry = {
  'abyss-monarch/phase-2': { batch: 39, parts: ABYSS_RIG_PARTS },
  'frost-sovereign/phase-2': { batch: 40, parts: FROST_RIG_PARTS },
  'infernal-titan/phase-2': { batch: 41, parts: TITAN_RIG_PARTS },
  'eclipse-seraph/phase-2': { batch: 42, parts: SERAPH_RIG_PARTS },
} as const

export async function loadBossRigImages(id: BossRigId): Promise<Partial<Record<BossRigPart, HTMLImageElement>> | null> {
  const { batch, parts } = registry[id]
  const base = '../../../assets/es2/production/bosses/candidates/rigs/batch-' + batch + '/' + id + '/'
  if (!parts.every(part => !!loaders[base + part + '.webp'])) return null
  const load = async (dir: string, part: BossRigPart) => {
    const image = new Image()
    image.src = await loaders[dir + part + '.webp']!()
    await image.decode()
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('Invalid Boss rig part')
    return [part, image] as const
  }
  const entries = await Promise.all(parts.map(part => load(base, part)))
  if (id === 'eclipse-seraph/phase-2') {
    const segmented = '../../../assets/es2/production/bosses/candidates/rigs/batch-43/' + id + '/'
    if (hasSegmentedSeraphWings(part => !!loaders[segmented + part + '.webp'])) {
      // Keep both original wings if any optional segment fails to decode.
      const optional = await Promise.all(SERAPH_SEGMENTED_WINGS.map(part => load(segmented, part))).catch(() => [])
      entries.push(...optional)
    }
  }
  return Object.fromEntries(entries) as Partial<Record<BossRigPart, HTMLImageElement>>
}

/** Prototype rigid hierarchy. Cloth skinning and hand sockets still require authored QA. */
export function createBossRig(id: BossRigId, textures: Partial<Record<BossRigPart, Texture>>) {
  const frost = id === 'frost-sovereign/phase-2'
  const titan = id === 'infernal-titan/phase-2'
  const seraph = id === 'eclipse-seraph/phase-2'
  const abyss = id === 'abyss-monarch/phase-2'
  const root = new Container(), body = new Container()
  root.addChild(body); root.visible = false
  function part(parent: Container, key: BossRigPart, x: number, y: number, height: number, ax = .5, ay = 0): Sprite {
    const texture = textures[key]!
    const sprite = new Sprite(texture)
    sprite.anchor.set(ax, ay)
    sprite.position.set(x, y)
    sprite.height = height
    sprite.width = height * texture.width / texture.height
    parent.addChild(sprite)
    return sprite
  }
  // The current crown already includes a halo. Use only the four wing parts from Batch 43.
  const segmented = seraph && hasSegmentedSeraphWings(key => !!textures[key])
  const wing = (side: -1 | 1) => {
    const left = side === -1
    const joint = new Container()
    joint.position.set(side * .17, -.73)
    body.addChild(joint)
    if (!segmented) {
      part(joint, left ? 'wing-left' : 'wing-right', 0, 0, .65, left ? .86 : .14, .14)
      return { joint, outer: undefined }
    }
    const outer = new Container()
    outer.position.set(side * .26, .09)
    joint.addChild(outer)
    part(outer, left ? 'wing-outer-left' : 'wing-outer-right', 0, 0, .49, left ? .86 : .14, .12)
    part(joint, left ? 'wing-root-left' : 'wing-root-right', 0, 0, .30, left ? .88 : .12, .20)
    return { joint, outer }
  }
  const wingLeft = seraph ? wing(-1) : undefined
  const wingRight = seraph ? wing(1) : undefined
  const cloak = titan ? undefined : part(body, 'cloak', 0, -.79, .82)
  const legLeft = titan ? part(body, 'leg-left', -.15, -.39, .40, .5, .08) : undefined
  const legRight = titan ? part(body, 'leg-right', .15, -.39, .40, .5, .08) : undefined
  const moonLeft = abyss ? part(body, 'crescent', -.31, -.59, .47, .5, .5) : undefined
  const moonRight = abyss ? part(body, 'crescent', .31, -.59, .47, .5, .5) : undefined
  if (moonRight) moonRight.scale.x *= -1 // Symmetric floating ornament only.
  const orbLeft = abyss ? part(body, 'orb', -.30, -.59, .16, .5, .5) : undefined
  const orbRight = abyss ? part(body, 'orb', .30, -.59, .16, .5, .5) : undefined
  const crystal = frost ? part(body, 'crystal', .29, -.76, .19, .5, .5) : undefined
  if (titan) part(body, 'waist', 0, -.43, .23)
  part(body, 'torso', 0, titan ? -.76 : -.68, titan ? .48 : .69)
  part(body, 'head', 0, -.96, titan ? .28 : .35)
  const arms = (side: -1 | 1, upper: BossRigPart, fore: BossRigPart) => {
    const shoulder = new Container(), elbow = new Container()
    shoulder.position.set(side * (titan ? .25 : .19), titan ? -.73 : -.66)
    body.addChild(shoulder)
    elbow.position.set(side * (titan ? .09 : .07), titan ? .24 : .17)
    shoulder.addChild(elbow)
    part(elbow, fore, 0, 0, titan ? .34 : .25, side < 0 ? .75 : .25, .08)
    part(shoulder, upper, 0, 0, titan ? .37 : .29, side < 0 ? .75 : .25, .12)
    return { shoulder, elbow }
  }
  const left = arms(-1, 'upper-left', 'fore-left')
  const right = arms(1, 'upper-right', 'fore-right')
  // The authored diagonal staff is attached to the screen-left hand. Grip pivot is provisional.
  const staff = frost ? part(left.elbow, 'staff', -.05, .19, .77, .35, .70) : undefined
  if (staff) staff.rotation = -.48
  return {
    root,
    pose(motion: BossBodyMotion, clock: number, x: number, y: number, size: number) {
      const p = sampleBossRig(motion, clock)
      root.position.set(x, y); root.scale.set(size)
      body.position.y = titan ? p.bob * .3 : p.bob; body.rotation = p.lean
      if (cloak) cloak.rotation = p.cloth - p.lean * .3
      if (wingLeft && wingRight) {
        wingLeft.joint.rotation = -p.wing
        wingRight.joint.rotation = p.wing
        if (wingLeft.outer && wingRight.outer) {
          wingLeft.outer.rotation = -p.outerWing
          wingRight.outer.rotation = p.outerWing
        }
      }
      if (legLeft && legRight) {
        legLeft.rotation = p.stride
        legRight.rotation = -p.stride
      }
      if (moonLeft && moonRight && orbLeft && orbRight) {
        moonLeft.rotation = p.orbit; moonRight.rotation = -p.orbit
        orbLeft.position.y = -.59 + p.orbit * .24; orbRight.position.y = -.59 - p.orbit * .24
      }
      if (crystal) crystal.rotation = p.orbit
      left.shoulder.rotation = p.cast * 1.05; right.shoulder.rotation = -p.cast * 1.05
      left.elbow.rotation = p.cast * .48; right.elbow.rotation = -p.cast * .48
    },
  }
}
