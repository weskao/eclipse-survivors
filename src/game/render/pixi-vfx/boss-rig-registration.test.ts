import { Container, Sprite, Texture } from 'pixi.js'
import { describe, expect, it, vi } from 'vitest'
import { createBossRig } from './boss-rig-pixi'
import {
  ABYSS_RIG_PARTS, FROST_RIG_PARTS, SERAPH_RIG_PARTS, TITAN_RIG_PARTS,
  type BossRigId, type BossRigPart,
} from './boss-rig'

function fixture(id: BossRigId, keys: readonly BossRigPart[]) {
  const textures = Object.fromEntries(keys.map(key => [key, new Texture({ source: Texture.WHITE.source })]))
  const { root, pose } = createBossRig(id, textures)
  function find(key: BossRigPart, parent: Container = root): Sprite | undefined {
    for (const child of parent.children) {
      if (child instanceof Sprite && child.texture === textures[key]) return child
      const found = find(key, child)
      if (found) return found
    }
  }
  const part = (key: BossRigPart) => {
    const found = find(key)
    if (!found) throw new Error('Missing rig part: ' + key)
    return found
  }
  return { part, pose }
}

function attached(node: Container): Container {
  if (!node.parent) throw new Error('Rig node is not attached')
  return node.parent
}

describe('original Phase 2 rig registration', () => {
  it('puts Titan arm sockets on the opaque torso plates and keeps each forearm parented', () => {
    vi.stubEnv('DEV', false)
    const rig = (() => {
      try { return fixture('infernal-titan/phase-2', TITAN_RIG_PARTS) }
      finally { vi.unstubAllEnvs() }
    })()
    const forearms: Sprite[] = []
    for (const [side, x, elbowX] of [['left', -.15, -.09], ['right', .19, .09]] as const) {
      const upper = rig.part(`upper-${side}`), fore = rig.part(`fore-${side}`)
      const shoulder = attached(upper), elbow = attached(fore)
      expect([shoulder.x, shoulder.y]).toEqual([x, -.66])
      expect(elbow.parent).toBe(shoulder)
      expect(shoulder.parent).toBe(rig.part('torso').parent)
      expect([elbow.x, elbow.y]).toEqual([elbowX, .24])
      expect(upper.anchor.y).toBe(.12)
      expect(fore.anchor.y).toBe(.08)
      forearms.push(fore)
    }
    const atRest = forearms.map(fore => fore.toGlobal({ x: 0, y: 0 }))
    rig.pose({ phase: 2, pose: 'attack', progress: .5, x: 0, y: 0 }, 1, 0, 0, 1)
    for (const [index, fore] of forearms.entries()) {
      expect(fore.toGlobal({ x: 0, y: 0 })).not.toEqual(atRest[index])
    }
    expect(rig.part('head').y).toBe(-.93)
  })

  it.each([
    ['abyss-monarch/phase-2', ABYSS_RIG_PARTS],
    ['frost-sovereign/phase-2', FROST_RIG_PARTS],
    ['eclipse-seraph/phase-2', SERAPH_RIG_PARTS],
  ] as const)('retains the existing %s arm and neck registration', (id, keys) => {
    const rig = fixture(id, keys)
    const left = attached(rig.part('upper-left')), right = attached(rig.part('upper-right'))
    expect([left.x, left.y]).toEqual([-.19, -.66])
    expect([right.x, right.y]).toEqual([.19, -.66])
    expect(rig.part('head').y).toBe(-.96)
  })
})
