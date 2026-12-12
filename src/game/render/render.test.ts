import type { BossRigFrame } from './pixi-vfx/bridge'
import { describe, expect, it, vi } from 'vitest'
import { createState, resetRun } from '../state'
import type { GameHooks, GameState, Mob, MobType } from '../types'
import { createBossEncounterController } from '../content/bosses/controller'
import { dash, hit } from '../combat'
import { impact } from '../fx'
import { createFakeCtx, fakeArtwork, fakeCanvasFactory, fakeImage } from './fakes'
import { createRenderAssets, drawFrame, drawMiniMap } from './index'
import { drawCharacter, drawHeroDamageCue } from './characters'
import { createContentRegistry } from '../content/registry'
import { recordHeroImpact, sampleHeroImpact } from '../health-impact'
import { createFactionBridge } from '../content/enemies/integration'
import { ENEMY_DEFINITIONS, type FactionKind } from '../content/enemies/definitions'
import { spawnFactionEnemy } from '../content/enemies/runtime'
import { FACTION_VISUAL_SIZE, type FactionArtwork } from './es2/production-factions'
import { DEFAULT_ACCESSIBILITY_PREFERENCES } from '../content/accessibility/preferences'
import { resolvePresentationPolicy } from '../content/accessibility/presentation'

const mob = (type: MobType, x: number, y: number, over: Partial<Mob> = {}): Mob => ({
  x, y, type, hp: 5, max: 10, r: 20, speed: 50, dmg: 1, phase: 1.3, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0, ...over,
})

function menuState(): GameState {
  const s = createState()
  s.W = 800
  s.H = 600
  return s
}

function busyState(): GameState {
  const s = menuState()
  resetRun(s)
  const hero = s.hero!
  hero.skills = { blaze: 2, shield: 3, orb: 2 }
  hero.levelAnim = 0.5
  hero.dash = 0.2
  hero.inv = 1
  hero.face = -1
  hero.strike = 0.1
  hero.moveAmount = 0.8
  s.worldClock = 2.5
  s.cameraKick = 4
  s.mobs = [
    mob('slime', 60, 40), mob('bat', -80, 90, { hit: 1 }), mob('goblin', 100, -60, { stagger: 1 }),
    mob('golem', -120, -50), mob('boss', 0, 150),
  ]
  s.shots = [
    { x: 30, y: 10, vx: 100, vy: 0, life: 1, d: 1, kind: 'arrow', r: 4 },
    { x: -30, y: 20, vx: 0, vy: 100, life: 1, d: 1, kind: 'magic', r: 6 },
  ]
  s.stars = [{ x: 50, y: 50, value: 5, t: 1 }, { x: -50, y: 50, value: 20, t: 2 }]
  s.swipes = [{ x: 10, y: 10, a: 0.5, life: 0.1, max: 0.2, r: 40 }]
  s.motionEchoes = [{ x: 5, y: 5, kind: 'knight', frame: 0, angle: 0, life: 0.1, max: 0.23 }]
  s.impactWaves = [{ x: 20, y: 20, size: 60, color: '#ffd59a', life: 0.2, max: 0.38 }]
  s.lightningFx = [{ pts: [{ x: 0, y: 0 }, { x: 40, y: 30 }, { x: 80, y: 20 }], life: 0.1, max: 0.23 }]
  s.numberFx = [{ x: 30, y: -30, life: 0.3, value: 42, boss: false }, { x: 0, y: 120, life: 0.3, value: 99, boss: true }]
  s.fx = (['spark', 'footstep', 'ice', 'meteor', 'ember', 'vortex'] as const).map((type) => (
    { x: 10, y: -20, life: 0.4, max: 0.8, color: '#ffffff', r: 4, type }
  ))
  return s
}

it('paints a real dash takeoff ring behind the actor without moving combat impacts', () => {
  const s = menuState()
  resetRun(s)
  const hero = s.hero!
  s.mode = 'play'
  s.choice = s.heroId = 'knight'
  const play = vi.fn()
  dash(s, { sfx: play } as unknown as GameHooks)
  impact(s, hero.x, hero.y - 15, 24, '#f09b70')
  expect(s.fx.filter(effect => effect.behindBodies)).toHaveLength(15)
  const art = fakeArtwork(true)
  const assets = createRenderAssets(art, fakeCanvasFactory().make)
  assets.prefersReducedMotion = () => false
  const { ctx } = createFakeCtx()
  const order: string[] = []
  vi.spyOn(ctx, 'drawImage').mockImplementation(image => {
    if (image === art.knight) order.push('body')
  })
  vi.spyOn(ctx, 'stroke').mockImplementation(() => {
    if (ctx.strokeStyle === '#c6f7ff') order.push('launch')
    if (ctx.strokeStyle === '#f09b70') order.push('impact')
  })
  drawFrame(ctx, s, 1, assets)
  expect(order).toEqual(['launch', 'body', 'impact'])
  expect(play).toHaveBeenCalledExactlyOnceWith('dash')
})

describe('smooth Canvas enemy and boss health bars', () => {
  it('hides full-health overhead bars by default and shows every live enemy kind when enabled', () => {
    const s = busyState()
    s.cameraKick = 0
    const kinds: MobType[] = ['slime', 'bat', 'goblin', 'golem', 'warlock']
    s.mobs = kinds.map((type, i) => mob(type, i * 30, 50, { hp: 10, max: 10, summonedByBoss: i === 0 }))
    s.mobs.push(mob('goblin', 0, 80, { hp: 20, max: 20, elite: true }),
      mob('boss', 100, 100, { hp: 100, max: 100 }),
      mob('slime', 0, 50, { hp: 0 }), mob('slime', 5000, 5000))
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    const factions = createFactionBridge({ random: () => 0 })
    assets.factions = factions
    const body = { complete: true, naturalWidth: 576, naturalHeight: 96 } as HTMLImageElement
    const warning = { complete: true, naturalWidth: 96, naturalHeight: 96 } as HTMLImageElement
    const factionKinds = Object.keys(ENEMY_DEFINITIONS) as FactionKind[]
    assets.factionArtwork = Object.fromEntries(factionKinds.map(kind => [kind, { body, telegraph: warning }])) as FactionArtwork
    for (const [i, kind] of factionKinds.entries())
      spawnFactionEnemy(factions.runtime, kind, i * 20 - 100, 100, i === 0 ? { affix: 'armored' } : {})
    spawnFactionEnemy(factions.runtime, 'phantom', 0, 100, { summonedBy: 1 })
    spawnFactionEnemy(factions.runtime, 'fire-imp', 0, 100)!.hp = 0
    spawnFactionEnemy(factions.runtime, 'fire-imp', 5000, 5000)
    const { ctx } = createFakeCtx()
    const fills: { color: string; width: number }[] = []
    ctx.fillRect = (_x, _y, width) => { fills.push({ color: String(ctx.fillStyle), width }) }
    const borders: string[] = []
    ctx.strokeRect = () => { borders.push(String(ctx.strokeStyle)) }
    drawFrame(ctx, s, 1, assets)
    expect(fills.filter(f => f.color === '#78d8a0')).toHaveLength(0)
    expect(borders.filter(color => color === '#d6a4f3')).toHaveLength(0)
    let showFullEnemyHealthBars = true
    assets.presentation = () => resolvePresentationPolicy({ ...DEFAULT_ACCESSIBILITY_PREFERENCES, showFullEnemyHealthBars })
    fills.length = 0
    borders.length = 0
    drawFrame(ctx, s, 1, assets)
    expect(fills.filter(f => f.color === '#78d8a0')).toHaveLength(kinds.length + factionKinds.length)
    expect(fills.filter(f => f.color === '#b697fa')).toHaveLength(2)
    expect(borders.filter(color => color === '#d6a4f3')).toHaveLength(2)
    expect(fills.filter(f => f.color === '#a94463' && f.width === 202)).toHaveLength(1)
    showFullEnemyHealthBars = false
    fills.length = 0
    s.mobs[0]!.hp = 5
    factions.runtime.enemies[0]!.hp /= 2
    s.worldClock += .05
    drawFrame(ctx, s, 1, assets)
    expect(fills.filter(f => f.color === '#78d8a0')).toHaveLength(0)
    expect(fills.filter(f => f.color === '#eac95f')).toHaveLength(1)
    expect(fills.filter(f => f.color === '#d78ee9')).toHaveLength(1)
  })

  it('shares faction damage trails, healing and reduced motion with legacy bars', () => {
    const s = busyState()
    s.mobs = []
    s.cameraKick = 0
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    const factions = createFactionBridge({ random: () => 0 })
    assets.factions = factions
    const kind = 'shadow-assassin'
    const body = { complete: true, naturalWidth: 576, naturalHeight: 96 } as HTMLImageElement
    assets.factionArtwork = { [kind]: { body, telegraph: body } } as FactionArtwork
    const enemy = spawnFactionEnemy(factions.runtime, kind, 0, 100)!
    const { ctx } = createFakeCtx()
    const fills: { color: string; width: number }[] = []
    ctx.fillRect = (_x, _y, width) => { fills.push({ color: String(ctx.fillStyle), width }) }
    const frame = () => { fills.length = 0; drawFrame(ctx, s, 1, assets) }
    const width = FACTION_VISUAL_SIZE[kind] * 0.58 - 2
    frame()
    expect(fills.some(f => f.color === '#78d8a0')).toBe(false)
    enemy.hp = enemy.max / 4
    s.worldClock += 0.05
    frame()
    const front = fills.find(f => f.color === '#ed9851')!.width
    expect(front).toBeGreaterThan(width / 4)
    expect(front).toBeLessThan(width)
    expect(fills.find(f => f.color === '#f2c37e')!.width).toBeGreaterThan(front)
    enemy.hp = enemy.max
    s.worldClock += 0.05
    frame()
    expect(fills.find(f => f.color === '#78d8a0')!.width).toBeLessThan(width)
    expect(fills.some(f => f.color === '#f2c37e')).toBe(false)
    assets.prefersReducedMotion = () => true
    enemy.hp = enemy.max / 2
    frame()
    expect(fills.find(f => f.color === '#eac95f')?.width).toBeCloseTo(width / 2)
    expect(fills.some(f => f.color === '#f2c37e')).toBe(false)
    expect(enemy.hp).toBe(enemy.max / 2)
    enemy.hp = enemy.max
    frame()
    expect(fills.some(f => f.color === '#78d8a0')).toBe(false)
  })

  it('retains a short damage trail and eases the front fill without changing actual HP', () => {
    const s = busyState()
    const enemy = mob('goblin', 0, 50, { hp: 10, max: 10 })
    const boss = mob('boss', 100, 50, { hp: 100, max: 100 })
    s.mobs = [enemy, boss]
    const { ctx } = createFakeCtx()
    const fills: { color: string; width: number }[] = []
    const originalFill = ctx.fillRect
    ctx.fillRect = (x, y, w, h) => {
      fills.push({ color: String(ctx.fillStyle), width: w })
      originalFill(x, y, w, h)
    }
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    drawFrame(ctx, s, 1, assets)
    fills.length = 0
    enemy.hp = 4
    boss.hp = 25
    s.worldClock += 0.05
    drawFrame(ctx, s, 1, assets)
    const enemyFill = fills.find(item => item.color === '#ed9851' && item.width < 100)
    const bossFill = fills.find(item => item.color === '#d35048' && item.width > 100)
    expect(enemyFill).toBeDefined()
    expect(bossFill).toBeDefined()
    expect(fills.some(item => item.color === '#f2c37e')).toBe(true)
    expect(enemyFill!.width).toBeGreaterThan(30 * 0.4)
    expect(bossFill!.width).toBeGreaterThan(202 * 0.25)
    expect(enemy.hp).toBe(4)
    expect(boss.hp).toBe(25)
    // A fully restored normal enemy keeps its bar until the visual fill reaches 100%.
    enemy.hp = 10
    s.worldClock += 0.05
    fills.length = 0
    drawFrame(ctx, s, 1, assets)
    expect(fills.some(item => item.color === '#78d8a0')).toBe(true)
  })
})

describe('createRenderAssets', () => {
  it('paints fallback sprites and the three props via the injected canvas factory', () => {
    const { make, made } = fakeCanvasFactory()
    const assets = createRenderAssets(fakeArtwork(false), make)
    for (const k of ['knight', 'ranger', 'wizard', 'slime', 'bat', 'goblin', 'boss', 'tree', 'rock']) {
      expect(assets.sprites[k], k).toBeDefined()
    }
    expect(assets.props.tree.width).toBe(230)
    expect(assets.props.ruin.width).toBe(148)
    expect(assets.props.crystal.width).toBe(120)
    expect(made).toHaveLength(9 + 3 + 8 + 6 + 1 + 2)
    expect(made.every((m) => m.fake.calls.includes('fill') || m.fake.calls.includes('stroke'))).toBe(true)
  })
})

describe('drawFrame', () => {
  it('menu (no hero): draws background and ambient, then returns before any character', () => {
    const { ctx, calls, drawn } = createFakeCtx()
    const { make } = fakeCanvasFactory()
    const assets = createRenderAssets(fakeArtwork(true), make)
    drawFrame(ctx, menuState(), 1, assets)
    expect(calls[0]).toBe('setTransform')
    expect(calls).toContain('fillText')
    expect(calls).not.toContain('strokeText')
    const biomeTiles = assets.biomes.map(b => b.tile)
    const landmarks = assets.biomes.map(b => b.landmark)
    const props = [...Object.values(assets.props), ...assets.obstacleBases]
    expect(drawn.every(d => d === assets.art.courtyard || biomeTiles.includes(d as HTMLCanvasElement) || landmarks.includes(d as HTMLCanvasElement) || props.includes(d as HTMLCanvasElement))).toBe(true)
    expect(calls.at(-1)).toBe('fillRect')
  })

  it('keeps the battlefield fixed while choosing a skill despite a pending camera impact', () => {
    const s = busyState()
    s.mode = 'level'
    s.cameraKick = 9
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    const firstTile = (): [number, number] => {
      const { ctx } = createFakeCtx()
      let position: [number, number] | null = null
      const original = ctx.drawImage
      ctx.drawImage = ((...args: unknown[]) => {
        if (!position && args[0] === assets.biomes[0]!.tile) {
          position = [args[1] as number, args[2] as number]
        }
        return (original as (...args: unknown[]) => void)(...args)
      }) as typeof ctx.drawImage
      drawFrame(ctx, s, 1, assets)
      if (!position) throw new Error('Expected background tile to render')
      return position
    }
    const before = firstTile()
    s.worldClock += 0.25
    expect(firstTile()).toEqual(before)
    // Actual combat must keep its hit feedback; only the selection overlay is still.
    s.mode = 'play'
    expect(firstTile()).not.toEqual(before)
  })

  it('with art ready, characters use the artwork', () => {
    const { ctx, drawn } = createFakeCtx()
    const { make } = fakeCanvasFactory()
    const assets = createRenderAssets(fakeArtwork(true), make)
    drawFrame(ctx, busyState(), 2, assets)
    for (const k of ['knight', 'slime', 'goblin', 'golem', 'boss'] as const) expect(drawn, k).toContain(assets.art[k])
    expect(drawn).not.toContain(assets.sprites.knight)
  })

  it('with art not ready, characters fall back to painted sprites (golem reuses goblin)', () => {
    const { ctx, drawn } = createFakeCtx()
    const { make } = fakeCanvasFactory()
    const assets = createRenderAssets(fakeArtwork(false), make)
    drawFrame(ctx, busyState(), 1, assets)
    // The hit-tinted bat now draws from its cached filtered bitmap, not the raw sprite.
    for (const k of ['knight', 'slime', 'goblin', 'boss']) expect(drawn, k).toContain(assets.sprites[k])
    expect(drawn).not.toContain(assets.art.knight)
  })

  it('draws every effect kind (numbers, lightning, fx) without throwing', () => {
    const f = createFakeCtx()
    const { make } = fakeCanvasFactory()
    drawFrame(f.ctx, busyState(), 1, createRenderAssets(fakeArtwork(true), make))
    expect(f.calls).toContain('strokeText')
    expect(f.calls.filter((c) => c === 'lineTo').length).toBeGreaterThan(0)
  })

  it('disables combat recoil when the camera-shake preference is off', () => {
    const state = busyState()
    state.cameraKick = 9
    state.mode = 'play'
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    const firstTile = (): [number, number] => {
      const { ctx } = createFakeCtx()
      let position: [number, number] | null = null
      const original = ctx.drawImage
      ctx.drawImage = ((...args: unknown[]) => {
        if (!position && args[0] === assets.biomes[0]!.tile) {
          position = [args[1] as number, args[2] as number]
        }
        return (original as (...args: unknown[]) => void)(...args)
      }) as typeof ctx.drawImage
      drawFrame(ctx, state, 1, assets)
      if (!position) throw new Error('Missing background tile')
      return position
    }
    assets.cameraShakeEnabled = () => false
    const still = firstTile()
    state.worldClock += 0.3
    expect(firstTile()).toEqual(still)
    assets.cameraShakeEnabled = () => true
    expect(firstTile()).not.toEqual(still)
  })

  it('applies a live reduced-motion preference change on the next frame', () => {
    const s = busyState()
    const { make } = fakeCanvasFactory()
    const assets = createRenderAssets(fakeArtwork(true), make)
    let reducedMotion = false
    assets.prefersReducedMotion = () => reducedMotion
    const normal = createFakeCtx()
    drawFrame(normal.ctx, s, 1, assets)
    reducedMotion = true
    const reduced = createFakeCtx()
    drawFrame(reduced.ctx, s, 1, assets)
    // Reduced motion skips ambient, echoes and swipes, which are path draws (not drawImage).
    expect(normal.calls.length).toBeGreaterThan(reduced.calls.length)
  })


  it('paints the settled hero once in front of lower combat actors without changing live depth', () => {
    const s = menuState()
    resetRun(s)
    s.mobs = [mob('slime', s.hero!.x + 8, s.hero!.y + 36)]
    const art = fakeArtwork(true)
    const assets = createRenderAssets(art, fakeCanvasFactory().make)
    const paints = () => {
      const frame = createFakeCtx()
      drawFrame(frame.ctx, s, 1, assets)
      return frame.drawn.flatMap(source => source === art.knight ? ['hero'] : source === art.slime ? ['enemy'] : [])
    }
    s.mode = 'play'
    expect(paints()).toEqual(['hero', 'enemy'])
    s.mode = 'result'
    expect(paints()).toEqual(['enemy', 'hero'])
  })

  it('keeps frozen effects below the only terminal hero without changing live layering', () => {
    const s = menuState()
    resetRun(s)
    s.mobs = [mob('slime', s.hero!.x + 8, s.hero!.y + 36)]
    const art = fakeArtwork(true)
    const effect = fakeImage(true)
    const assets = createRenderAssets(art, fakeCanvasFactory().make)
    assets.content = { ...createContentRegistry(), render: ctx => { ctx.drawImage(effect, 4, 6) } }
    const paints = () => {
      const frame = createFakeCtx()
      drawFrame(frame.ctx, s, 1, assets)
      return frame.drawn.flatMap(source => source === art.knight ? ['hero'] :
        source === art.slime ? ['enemy'] : source === effect ? ['effect'] : [])
    }
    s.mode = 'play'
    expect(paints()).toEqual(['hero', 'enemy', 'effect'])
    s.mode = 'result'
    expect(paints()).toEqual(['enemy', 'effect', 'hero'])
  })

  it.each([0, 35])('leaves the settled hero readable at %i HP without clearing combat state', (settledHp) => {
    const s = busyState()
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    const drawnLabels = (): string[] => {
      const frame = createFakeCtx()
      const labels: string[] = []
      frame.ctx.strokeText = label => { labels.push(label) }
      drawFrame(frame.ctx, s, 1, assets)
      expect(frame.drawn).toContain(assets.art.knight)
      return labels
    }
    s.mode = 'play'
    const active = drawnLabels()
    expect(active).toContain('42')
    const levelCaption = active.find(label => /LEVEL UP|升級/.test(label))
    expect(levelCaption).toBeDefined()

    s.mode = 'result'
    s.hero!.hp = settledHp
    const combat = { hp: s.hero!.hp, levelAnim: s.hero!.levelAnim, numbers: structuredClone(s.numberFx), time: s.time }
    const result = drawnLabels()
    expect(result).not.toContain('42')
    expect(result).not.toContain(levelCaption)
    expect({ hp: s.hero!.hp, levelAnim: s.hero!.levelAnim, numbers: s.numberFx, time: s.time }).toEqual(combat)
  })

  it('hides floating damage numbers under the visual policy without suppressing the battlefield', () => {
    const s = busyState()
    s.hero!.levelAnim = 0
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    assets.presentation = () => ({
      quality: 'low', pixelRatioCap: 1, ambientDensity: 0.35, vfxOpacity: 0.3,
      reduceMotion: false, reduceFlashing: true, statusSymbols: true, showDamageNumbers: false,
    })
    const f = createFakeCtx()
    drawFrame(f.ctx, s, 1, assets)
    expect(f.calls).not.toContain('strokeText')
    expect(f.drawn).toContain(assets.art.knight)
  })

  it.each([0, 1, 2, 3])('scene %i draws', (scene) => {
    const s = busyState()
    s.currentScene = scene
    s.worldClock = 100
    const { make } = fakeCanvasFactory()
    expect(() => drawFrame(createFakeCtx().ctx, s, 1, createRenderAssets(fakeArtwork(true), make))).not.toThrow()
  })
})

describe('drawMiniMap', () => {
  const assets = () => createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)

  it('draws a dot per on-map mob and skips off-map ones', () => {
    const s = busyState()
    s.mobs = [mob('slime', 100, 0), mob('boss', -200, 100), mob('bat', 0, -300), mob('goblin', 9000, 9000)]
    const { ctx, calls } = createFakeCtx()
    drawMiniMap(ctx, s, assets())
    expect(calls.filter((c) => c === 'arc')).toHaveLength(3)
    expect(calls).toContain('strokeRect')
  })

  it('does nothing without a hero', () => {
    const { ctx, calls } = createFakeCtx()
    drawMiniMap(ctx, menuState(), assets())
    expect(calls).toHaveLength(0)
  })
})

describe('biome renderer contracts', () => {
  it('draws the scene title at the original height except during compact phone combat', () => {
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    const titlePositions = (s: GameState, width: number, height: number): number[] => {
      s.W = width
      s.H = height
      const { ctx } = createFakeCtx()
      const baselines: number[] = []
      ctx.fillText = (text, _x, y) => {
        if (text === '黎明遺庭 · 晨光薄霧' || text === 'Dawnfall Courtyard · Dawn Mist') baselines.push(y)
      }
      drawFrame(ctx, s, 1, assets)
      return baselines
    }
    const run = busyState()
    expect(titlePositions(run, 320, 640)).toEqual([])
    expect(titlePositions(run, 700, 700)).toEqual([])
    expect(titlePositions(run, 640, 320)).toEqual([])
    expect(titlePositions(run, 812, 375)).toEqual([])
    expect(titlePositions(run, 701, 900)).toEqual([34])
    expect(titlePositions(run, 901, 520)).toEqual([])
    expect(titlePositions(run, 924, 412)).toEqual([])
    expect(titlePositions(run, 1100, 520)).toEqual([])
    expect(titlePositions(run, 1101, 520)).toEqual([34])
    expect(titlePositions(menuState(), 375, 812)).toEqual([34])
  })

  it('uses different cached world tiles and landmarks across scenes', () => {
    const { make } = fakeCanvasFactory()
    const assets = createRenderAssets(fakeArtwork(true), make)
    const drawn = [0, 1, 2, 3].map(scene => {
      const s = busyState()
      s.currentScene = scene
      const f = createFakeCtx()
      drawFrame(f.ctx, s, 1, assets)
      return f.drawn
    })
    for (let i = 0; i < 4; i++) expect(drawn[i]).toContain(assets.biomes[i]!.tile)
    expect(drawn[0]).toContain(assets.art.courtyard)
    for (let i = 1; i < 4; i++) expect(drawn[i]).not.toContain(assets.art.courtyard)
  })
  it('shows spawned event symbols on minimap and in world without affecting combat', () => {
    const s = busyState()
    s.events.push({ id: 1, kind: 'chest', x: 50, y: 20, expiresAt: 50 })
    const { make } = fakeCanvasFactory()
    const assets = createRenderAssets(fakeArtwork(true), make)
    const mini = createFakeCtx()
    drawMiniMap(mini.ctx, s, assets)
    expect(mini.calls).toContain('fillText')
    const world = createFakeCtx()
    drawFrame(world.ctx, s, 1, assets)
    expect(world.calls.filter(x => x === 'fillText').length).toBeGreaterThan(1)
  })
})


describe('ES3 authored legacy enemy dissolution in the live renderer', () => {
  it('keeps a Golem on the fallback for one defeat when the native atlas loads mid-fall', () => {
    const s = busyState()
    s.cameraKick = 0
    s.mobs = []
    const first = mob('golem', 0, 50, { hp: 0, deathVisual: 1, deathVisualTotal: 1 })
    s.fallenMobs = [first]
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    const atlasState = { complete: false, naturalWidth: 872, naturalHeight: 872 }
    const atlas = atlasState as HTMLImageElement
    assets.productionWorld = { ground: {}, decor: {}, bosses: {}, enemyDeaths: { golem: atlas } } as unknown as NonNullable<typeof assets.productionWorld>
    const { ctx } = createFakeCtx()
    const crops: unknown[][] = []
    const fallback = assets.art.golem
    expect(fallback).toBeDefined()
    let fallbackDraws = 0
    ctx.drawImage = (...args: unknown[]) => {
      if (args[0] === atlas) crops.push(args.slice(1, 5))
      if (args[0] === fallback) fallbackDraws++
    }
    drawFrame(ctx, s, 1, assets)
    expect(fallbackDraws).toBe(1)
    atlasState.complete = true
    first.deathVisual = .6
    s.fallenMobs.push(mob('golem', 50, 50, { hp: 0, deathVisual: 1, deathVisualTotal: 1 }))
    drawFrame(ctx, s, 1, assets)
    expect(crops).toEqual([[8, 8, 420, 420]])
    expect(fallbackDraws).toBe(2)
  })

  it('samples each of the four isolated atlas cells, once per fallen actor, at the existing visual scale', () => {
    const s = busyState()
    s.cameraKick = 0
    s.mobs = []
    const corpse = mob('golem', 0, 50, { hp: 0, deathVisual: 1, deathVisualTotal: 1 })
    s.fallenMobs = [corpse]
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    const atlas = { complete: true, naturalWidth: 872, naturalHeight: 872 } as HTMLImageElement
    assets.productionWorld = { ground: {}, decor: {}, bosses: {}, enemyDeaths: { golem: atlas } } as unknown as NonNullable<typeof assets.productionWorld>
    const { ctx } = createFakeCtx()
    const crops: unknown[][] = []
    ctx.drawImage = (...args: unknown[]) => { if (args[0] === atlas) crops.push(args.slice(1)) }
    for (const remaining of [1, .7, .4, .1]) {
      corpse.deathVisual = remaining
      drawFrame(ctx, s, 1, assets)
    }
    expect(crops.map(a => a.slice(0, 4))).toEqual([[8,8,420,420],[444,8,420,420],[8,444,420,420],[444,444,420,420]])
    for (const crop of crops) {
      const [, , , , x, y, w, h] = crop as number[]
      expect(w).toBe(h)
      expect(w).toBeLessThanOrEqual(139)
      expect(x).toBe(-w! / 2)
      expect(y! + h!).toBe(4)
    }
    const before = crops.length
    corpse.hp = 1
    s.fallenMobs = []
    s.mobs = [corpse]
    drawFrame(ctx, s, 1, assets)
    expect(crops).toHaveLength(before)
  })
})

describe('hero foot health bar uses the live renderer cache', () => {
  it.each([[375,812,3],[812,375,2],[1440,900,1]])('paints readable vitals after combat VFX at %sx%s DPR %s', (width,height,dpr)=>{
    const s=busyState();s.W=width;s.H=height;s.mode='play';s.cameraKick=0
    const hero=s.hero!;hero.hp=hero.max*.5;hero.xp=hero.need*.5;hero.dashCd=-5
    s.cam.x=hero.x;s.cam.y=hero.y
    const assets=createRenderAssets(fakeArtwork(true),fakeCanvasFactory().make)
    const {ctx}=createFakeCtx()
    const fills:{x:number;y:number;width:number;height:number;color:string}[]=[]
    ctx.fillRect=(x,y,width,height)=>fills.push({x,y,width,height,color:String(ctx.fillStyle)})
    const afterEffects='#test-late-effect'
    assets.content={render:()=>{ctx.fillStyle=afterEffects;ctx.fillRect(0,0,s.W,s.H)}} as unknown as NonNullable<typeof assets.content>
    drawFrame(ctx,s,dpr,assets)
    const effect=fills.findIndex(f=>f.color===afterEffects)
    const hp=fills.findIndex(f=>f.color==='#d65854'&&f.height===6)
    const xp=fills.findIndex(f=>f.color==='#83e4ef'&&f.height===3)
    expect(effect).toBeGreaterThanOrEqual(0)
    expect(hp).toBeGreaterThan(effect)
    expect(xp).toBeGreaterThan(hp)
    expect(fills[hp]).toMatchObject({x:width/2-28,y:height*.53+22,width:28})
    expect(fills[xp]).toMatchObject({x:width/2-28,y:height*.53+29,width:28})
    expect(fills.filter(f=>f.color==='#83e4ef'&&f.height===3)).toHaveLength(1)
  })

  it('animates damage, clears the trail on healing and hides HP once fully restored', () => {
    const s = busyState(); s.mode = 'play'; s.mobs = []; s.cameraKick = 0
    const hero = s.hero!; hero.dash = 0; hero.inv = 0; hero.dashCd = -1
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    const { ctx } = createFakeCtx()
    const fills: { color: string; width: number; height: number }[] = []
    ctx.fillRect = (_x, _y, width, height) => { fills.push({ color: String(ctx.fillStyle), width, height }) }
    const paint = () => { fills.length = 0; drawFrame(ctx, s, 1, assets) }
    paint()
    expect(fills.some(f => f.color === '#d65854' && f.height === 6)).toBe(false)
    expect(fills.some(f => f.color === '#070c11d9' && f.height === 3 && f.width === 56)).toBe(true)
    hero.hp = hero.max * .5; s.worldClock += .04; paint()
    const fill = fills.find(f => f.color === '#d65854' && f.height === 6)!
    expect(fill.width).toBeGreaterThan(28)
    expect(fill.width).toBeLessThan(56)
    expect(fills.some(f => f.color === '#f2c37e' && f.width > fill.width)).toBe(true)
    hero.hp = hero.max; s.worldClock += .04; paint()
    expect(fills.some(f => f.color === '#d65854' && f.height === 6)).toBe(true)
    expect(fills.some(f => f.color === '#f2c37e')).toBe(false)
    for (let j = 0; j < 100; j++) { s.worldClock += .02; paint() }
    expect(fills.some(f => f.color === '#d65854' && f.height === 6)).toBe(false)
    hero.hp = hero.max * .5; s.worldClock += .04; paint()
    expect(fills.some(f => f.color === '#d65854' && f.height === 6)).toBe(true)
    assets.heroHpBarEnabled = () => false
    paint()
    expect(fills.some(f => f.color === '#d65854' && f.height === 6)).toBe(false)
    expect(fills.some(f => f.color === '#83e4ef' && f.height === 3)).toBe(true)
    assets.heroXpBarEnabled = () => false
    paint()
    expect(fills.some(f => f.color === '#83e4ef' && f.height === 3)).toBe(false)
  })
})



describe('ES3 canonical enemy death presentation', () => {
  it('uses the original bitmap and a stable, actor-specific death pose instead of continued idle motion', () => {
    const s = busyState()
    const art = fakeArtwork(true)
    const sprites = {}
    const kinds = ['slime', 'bat', 'goblin', 'golem', 'warlock'] as const
    const poses = kinds.map(type => {
      const e = mob(type, 80, 80, { hp: 0, phase: 0, kx: 1, ky: 0, deathVisual: .14, deathVisualTotal: .28 })
      const sample = (clock: number) => {
        s.worldClock = clock
        const f = createFakeCtx()
        const transforms: number[][] = []
        f.ctx.translate = (x, y) => { transforms.push([x, y]) }
        f.ctx.scale = (x, y) => { transforms.push([x, y]) }
        f.ctx.rotate = angle => { transforms.push([angle]) }
        drawCharacter(f.ctx, s, art, sprites, e, 0, 0)
        expect(f.drawn).toEqual([art[type === 'warlock' ? 'wizard' : type]])
        expect([e.x, e.y, e.hp, e.deathVisual]).toEqual([80, 80, 0, .14])
        return transforms
      }
      const first = sample(1)
      expect(sample(8)).toEqual(first)
      return JSON.stringify(first)
    })
    expect(new Set(poses).size).toBe(kinds.length)
  })
})


describe('ES3 production boss body motion', () => {
  it('moves the original phase atlas with the live warning pose, holds only the body on hit, and honors reduced motion', () => {
    const s = busyState(); s.mode = 'play'; s.mobs = []; s.cameraKick = 0
    s.hero!.x = 0; s.hero!.y = 0; s.hero!.inv = 100
    const controller = createBossEncounterController()
    const hooks: GameHooks = { sfx() {}, message() {}, end() {}, offerUpgrades() {},
      content: (state, event) => controller.onContentEvent(state, event, hooks) }
    const boss = controller.spawn(s, 'infernal-titan', { x: 150, y: 0 }, hooks)!
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    const atlas = { complete: true, naturalWidth: 576, naturalHeight: 192 } as HTMLImageElement
    assets.productionWorld = { ground: {}, decor: {}, bosses: { 'infernal-titan': atlas } } as unknown as NonNullable<typeof assets.productionWorld>
    assets.bosses = controller; assets.cameraShakeEnabled = () => false
    const sample = () => {
      const { ctx } = createFakeCtx()
      const transforms: number[][] = []
      const stack: number[] = []
      let pose: number[][] | undefined
      ctx.save = () => { stack.push(transforms.length) }
      ctx.restore = () => { transforms.length = stack.pop() ?? 0 }
      ctx.scale = (x, y) => { transforms.push([x, y]) }
      ctx.rotate = angle => { transforms.push([angle]) }
      ctx.drawImage = (...args: unknown[]) => { if (args[0] === atlas) pose = transforms.slice() }
      drawFrame(ctx, s, 1, assets)
      expect(pose).toBeDefined()
      return pose
    }
    controller.tick(s, .01, hooks)
    const first = sample()
    controller.tick(s, .25, hooks)
    const windup = sample()
    expect(windup).not.toEqual(first)
    hit(s, boss, 1, hooks)
    const held = sample()
    const warningProgress = controller.snapshot(s).telegraphs[0]!.progress ?? 0
    s.time += .02; s.worldClock += .02
    controller.tick(s, .02, hooks)
    expect(sample()).toEqual(held)
    expect(controller.snapshot(s).telegraphs[0]!.progress).toBeGreaterThan(warningProgress)
    s.time += .08; s.worldClock += .08
    controller.tick(s, .08, hooks)
    expect(sample()).not.toEqual(held)
    assets.prefersReducedMotion = () => true
    expect(sample()).toEqual(first)
    expect(boss.x).toBe(150)
    expect(boss.hp).toBe(boss.max - 1)
  })
})

it('keeps living enemy art readable without a bright hit flash when Reduced Flashing is enabled', () => {
  const s = busyState(), art = fakeArtwork(true)
  const enemy = mob('slime', 80, 80, { hit: .12 })
  const sample = (reducedFlashing: boolean) => {
    const f = createFakeCtx()
    const filters: string[] = []
    f.ctx.drawImage = (...args: unknown[]) => {
      if (args[0] === art.slime) filters.push(f.ctx.filter)
    }
    drawCharacter(f.ctx, s, art, {}, enemy, 0, 0, false, undefined, undefined, undefined, undefined, undefined, false, reducedFlashing)
    return filters
  }
  expect(sample(false)).toEqual(['brightness(1.3) sepia(.25)'])
  expect(sample(true)).toEqual(['none'])
  expect(enemy.hit).toBe(.12)
})

it('draws one high-contrast local hero marker in normal and reduced-flashing modes', () => {
  const hero={}
  recordHeroImpact(hero,0,0,'normal')
  const impact=sampleHeroImpact(hero,0)!
  for(const quiet of [false,true]){
    const {ctx,calls}=createFakeCtx()
    drawHeroDamageCue(ctx,100,100,impact,quiet)
    expect(calls.filter(c=>c==='stroke')).toHaveLength(2)
    expect(calls.filter(c=>c==='moveTo')).toHaveLength(4)
  }
})

describe.each(['abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph'] as const)('%s P2 defeat presentation', bossId => {
  function setup() {
    const s = busyState()
    s.mode = 'play'; s.mobs = []; s.fallenMobs = []; s.cameraKick = 0
    const controller = createBossEncounterController()
    const hooks: GameHooks = { sfx() {}, message() {}, end() {}, offerUpgrades() {},
      content: (state, event) => controller.onContentEvent(state, event, hooks) }
    const boss = controller.spawn(s, bossId, { x: 130, y: 0 }, hooks)!
    boss.hp = boss.max / 2
    controller.tick(s, .01, hooks)
    controller.tick(s, .9, hooks)
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    const atlas = { complete: true, naturalWidth: 576, naturalHeight: 192 } as HTMLImageElement
    assets.productionWorld = { ground: {}, decor: {}, bosses: { [bossId]: atlas } } as unknown as NonNullable<typeof assets.productionWorld>
    assets.bosses = controller; assets.cameraShakeEnabled = () => false
    const flags = { rig: true, motion: false, gpu: true }
    assets.presentation = () => resolvePresentationPolicy({ ...DEFAULT_ACCESSIBILITY_PREFERENCES,
      reducedMotion: flags.motion ? 'on' : 'off', bossSkeletalAnimation: flags.rig })
    const paint: Array<{ clock: number; alpha: number; pose: string | undefined }> = []
    assets.pixiVfx = {
      bossRig(frame: BossRigFrame) {
        paint.push({ clock: frame.clock, alpha: frame.ctx.globalAlpha, pose: frame.snapshot.bodyMotion?.pose })
        return flags.gpu && frame.snapshot.phase === 2
      },
      impacts: () => false, projectiles: () => false, heroSpecial: () => false, warm() {}, dispose() {},
      stats: () => ({ status: 'ready', projectilePasses: 0, releasePasses: 0, fallbackPasses: 0, heroPasses: 0, attackIds: [] }),
    }
    const sample = () => {
      paint.length = 0
      const { ctx } = createFakeCtx()
      let atlasPaints = 0
      ctx.drawImage = (...args: unknown[]) => { if (args[0] === atlas) atlasPaints++ }
      drawFrame(ctx, s, 1, assets)
      return { rig: paint.slice(), atlasPaints }
    }
    const defeat = () => { hit(s, boss, boss.max * 2, hooks); s.mobs = [] }
    const decay = (dt: number) => {
      s.time += dt; s.worldClock += dt
      boss.deathVisual = Math.max(0, boss.deathVisual! - dt)
      if (boss.deathVisual === 0) s.fallenMobs = []
    }
    return { s, boss, flags, sample, defeat, decay, controller, hooks }
  }

  it('fades the last successfully painted pose for the same actor only once and then removes it', () => {
    const { s, sample, defeat, decay } = setup()
    const live = sample()
    expect(live.rig).toHaveLength(1)
    expect(live.rig[0]!.pose).toBe('windup')
    expect(live.atlasPaints).toBe(0)
    defeat()
    decay(.035)
    let body = sample()
    expect(body.atlasPaints).toBe(0)
    expect(body.rig).toHaveLength(1)
    expect(body.rig[0]).toMatchObject({ clock: live.rig[0]!.clock, pose: 'windup' })
    expect(body.rig[0]!.alpha).toBeCloseTo(.95)
    decay(.315)
    body = sample()
    expect(body.atlasPaints).toBe(0)
    expect(body.rig[0]).toMatchObject({ clock: live.rig[0]!.clock, pose: 'windup' })
    expect(body.rig[0]!.alpha).toBeCloseTo(.5)
    decay(.36)
    expect(sample()).toEqual({ rig: [], atlasPaints: 0 })
    expect(s.kill).toBe(1)
  })

  it('keeps the same corpse pose if an XP choice freezes gameplay but advances ambient time', () => {
    const { s, sample, defeat, decay } = setup()
    const live = sample().rig[0]!
    defeat(); decay(.03)
    expect(sample().atlasPaints).toBe(0)
    s.mode = 'level'
    s.worldClock += 1.5
    const paused = sample()
    expect(paused.rig).toHaveLength(1)
    expect(paused.rig[0]!.clock).toBe(live.clock)
    expect(paused.atlasPaints).toBe(0)
  })

  it.each(['stale', 'scene', 'not composited', 'replacement actor', 'P3', 'disabled'] as const)('uses canonical fallback instead of a captured pose after %s', reason => {
    const { s, boss, flags, sample, defeat, decay, controller, hooks } = setup()
    if (reason === 'not composited') flags.gpu = false
    sample()
    if (reason === 'stale') { s.worldClock += .2; s.time += .2 }
    if (reason === 'scene') s.currentScene = 1
    if (reason === 'disabled') flags.rig = false
    if (reason === 'P3') { boss.hp = boss.max * .25; controller.tick(s, .01, hooks) }
    flags.gpu = true
    defeat(); decay(.03)
    if (reason === 'replacement actor') s.fallenMobs = [{ ...boss }]
    expect(sample()).toEqual({ rig: [], atlasPaints: 1 })
  })

  it('does not revive an old pose after a compositor failure or a motion preference change', () => {
    for (const trouble of ['gpu', 'motion'] as const) {
      const { flags, sample, defeat, decay } = setup()
      sample()
      defeat(); decay(.03)
      flags[trouble] = trouble === 'motion'
      sample()
      flags[trouble] = trouble === 'gpu'
      decay(.03)
      expect(sample()).toEqual({ rig: [], atlasPaints: 1 })
    }
  })
})
