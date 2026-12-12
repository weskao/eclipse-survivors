import { describe, expect, it, vi } from 'vitest'
import { createState, resetRun } from '../../state'
import { FACTION_VARIANT_RULES, type FactionVariant, cleanupFactionEnemies, createFactionRuntime, damageFactionEnemy, spawnFactionEnemy, tickFactionEnemies } from '../../content/enemies/runtime'
import { ENEMY_DEFINITIONS, type FactionKind } from '../../content/enemies/definitions'
import { createFakeCtx } from '../fakes'
import type { EnemyRigReview } from '../enemy-skeleton-review'
import { armApprovedFactionDefeats, drawLiveFactionArt, loadFactionDeathReviewArt, loadProductionFactionArt, FACTION_VISUAL_SIZE, type FactionArtwork } from './production-factions'

const loaded = (w:number,h:number):HTMLImageElement => ({complete:true,naturalWidth:w,naturalHeight:h}) as HTMLImageElement

describe('ten live faction sprites use exact six-cell art on the world Canvas', () => {
  it('draws a real active enemy and its warning texture from an isolated cell', () => {
    const state=createState(); resetRun(state)
    state.W=900;state.H=600;state.worldClock=10
    const runtime=createFactionRuntime()
    const enemy=spawnFactionEnemy(runtime,'shadow-assassin',120,110)!
    enemy.state='windup'
    const image=loaded(576,96), warning=loaded(96,96)
    const images={ 'shadow-assassin':{body:image,telegraph:warning} } as FactionArtwork
    const args:unknown[][]=[]
    const {ctx}=createFakeCtx()
    const draw=ctx.drawImage.bind(ctx)
    ctx.drawImage=((...items:unknown[])=>{args.push(items);Reflect.apply(draw,ctx,items)}) as typeof ctx.drawImage
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(1)
    expect(args.some(a=>a[0]===image && a.slice(1,5).join() === '192,0,96,96')).toBe(true)
    expect(args.some(a=>a[0]===warning && a.slice(1,5).join() === '0,0,96,96')).toBe(true)
    const bodyDraw = args.find(a => a[0] === image)!
    // A square authored atlas cell must not be stretched vertically at game size.
    expect(bodyDraw[7]).toBe(bodyDraw[8])
    expect(Number(bodyDraw[6]) + Number(bodyDraw[8])).toBe(5)
  })

  it('uses the 288-pixel source cells of a true 3x enemy atlas', () => {
    const state=createState(); resetRun(state)
    state.W=900;state.H=600
    const runtime=createFactionRuntime()
    const enemy=spawnFactionEnemy(runtime,'shadow-assassin',120,110)!
    enemy.state='windup'
    const image=loaded(1728,288), warning=loaded(144,144)
    const images={ 'shadow-assassin':{body:image,telegraph:warning} } as FactionArtwork
    const args:unknown[][]=[]
    const {ctx}=createFakeCtx()
    const draw=ctx.drawImage.bind(ctx)
    ctx.drawImage=((...items:unknown[])=>{args.push(items);Reflect.apply(draw,ctx,items)}) as typeof ctx.drawImage
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(1)
    expect(args.some(a=>a[0]===image && a.slice(1,5).join() === '576,0,288,288')).toBe(true)
    expect(args.some(a=>a[0]===warning && a.slice(1,5).join() === '0,0,144,144')).toBe(true)
  })

  it('prefers the committed 512px authored assassin master frames, keeping size and foot anchor', () => {
    const state=createState(); resetRun(state); state.W=900; state.H=600
    const runtime=createFactionRuntime()
    const enemy=spawnFactionEnemy(runtime,'shadow-assassin',120,110)!
    enemy.state='attack'
    const body=loaded(1296,216), master=loaded(1536,1024)
    const images={ 'shadow-assassin':{body,telegraph:loaded(150,150),highResBody:master} } as FactionArtwork
    const args:unknown[][]=[]
    const {ctx}=createFakeCtx()
    const draw=ctx.drawImage.bind(ctx)
    ctx.drawImage=((...items:unknown[])=>{args.push(items);Reflect.apply(draw,ctx,items)}) as typeof ctx.drawImage
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(1)
    const art=args.find(a=>a[0] === master)
    expect(art?.slice(1,5)).toEqual([0,512,512,512]) // frame 3 is row 2 col 1
    const size = FACTION_VISUAL_SIZE['shadow-assassin']
    expect(art?.slice(5)).toEqual([-size / 2, -size + 5, size, size])
    expect(args.some(a=>a[0]===body)).toBe(false)
  })

  it('preloads one full-detail Frost Wraith source per renderer, not per actor or frame', () => {
    const assigned: string[] = []
    const made = (): HTMLImageElement => ({
      complete: false,
      set src(url: string) { assigned.push(url) },
    }) as unknown as HTMLImageElement
    const sources = loadProductionFactionArt(made)
    expect(sources['frost-wraith'].highResBody).toBeDefined()
    expect(assigned.filter(url => url.includes('frost-wraith-6poses-3x2-master'))).toEqual([
      expect.stringMatching(/frost-wraith-6poses-3x2-master-1536x1024(?:-[^/]+)?\.webp$/),
    ])
    expect(assigned).toHaveLength(22) // 10 body + 10 cues + 2 genuine masters
  })

  it('draws actual Frost Wraith authored 512px master cells at live 166px size with consistent foot anchor', () => {
    const state=createState(); resetRun(state);state.W=900;state.H=600
    const runtime=createFactionRuntime()
    const actor=spawnFactionEnemy(runtime,'frost-wraith',120,110)!
    actor.state='recover'
    const body=loaded(1368,228), master=loaded(1536,1024)
    const images={ 'frost-wraith':{body,telegraph:loaded(150,150),highResBody:master} } as FactionArtwork
    const calls:unknown[][]=[]
    const {ctx}=createFakeCtx()
    const original=ctx.drawImage.bind(ctx)
    ctx.drawImage=((...args:unknown[])=>{ calls.push(args);Reflect.apply(original,ctx,args) }) as typeof ctx.drawImage
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(1)
    const art=calls.find(a=>a[0]===master)
    expect(art?.slice(1,5)).toEqual([512,512,512,512]) // frame 4, row 2 col 2
    const size=FACTION_VISUAL_SIZE['frost-wraith']
    expect(art?.slice(5)).toEqual([-size/2,-size+5,size,size])
    expect(calls.some(a=>a[0]===body)).toBe(false)
  })

  it('uses existing approved geometry when the high-detail source is not decoded or malformed', () => {
    const state=createState(); resetRun(state);state.W=900;state.H=600
    const runtime=createFactionRuntime()
    const enemy=spawnFactionEnemy(runtime,'shadow-assassin',120,110)!
    enemy.state='attack'
    const body=loaded(1296,216)
    const images={ 'shadow-assassin':{body,telegraph:loaded(150,150),highResBody:loaded(1535,1024)} } as FactionArtwork
    const args:unknown[][]=[]
    const {ctx}=createFakeCtx()
    const draw=ctx.drawImage.bind(ctx)
    ctx.drawImage=((...items:unknown[])=>{args.push(items);Reflect.apply(draw,ctx,items)}) as typeof ctx.drawImage
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(1)
    expect(args.some(a=>a[0]===body && a.slice(1,5).join() === '648,0,216,216')).toBe(true)
  })

  it('keeps a large enemy visible when its upper body enters from below the viewport', () => {
    const state=createState(); resetRun(state)
    state.W=300; state.H=200
    const runtime=createFactionRuntime()
    const size=FACTION_VISUAL_SIZE['shield-guardian']
    const enemy=spawnFactionEnemy(runtime,'shield-guardian',150,state.H+size-24)!
    enemy.state='windup'
    const image=loaded(2016,336)
    const images={ 'shield-guardian':{body:image,telegraph:loaded(150,150)} } as FactionArtwork
    const {ctx,drawn}=createFakeCtx()
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(1)
    expect(drawn).toContain(image)
    // The safety margin protects nearby warning art; only the fully offscreen actor is culled.
    enemy.y=state.H+size+35
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(0)
  })

  it('does not waste draw calls on small enemies fully below the viewport', () => {
    const state=createState(); resetRun(state)
    state.W=300; state.H=200
    const runtime=createFactionRuntime()
    const size=FACTION_VISUAL_SIZE['fire-imp']
    const enemy=spawnFactionEnemy(runtime,'fire-imp',150,state.H+size+35)!
    expect(runtime.enemies).toContain(enemy)
    const image=loaded(1260,210)
    const images={ 'fire-imp':{body:image,telegraph:loaded(150,150)} } as FactionArtwork
    const {ctx,drawn}=createFakeCtx()
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(0)
    expect(drawn).not.toContain(image)
  })

  it('never paints offscreen, dead or malformed source sheets', () => {
    const state=createState(); resetRun(state);state.W=200;state.H=200
    const runtime=createFactionRuntime()
    const enemy=spawnFactionEnemy(runtime,'phantom',5000,5000)!
    const images={phantom:{body:loaded(576,96),telegraph:loaded(96,96)}} as FactionArtwork
    const {ctx,drawn}=createFakeCtx()
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(0)
    enemy.x=100;enemy.y=100
    images.phantom.body=loaded(580,96)
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(0)
    expect(drawn).not.toContain(images.phantom.body)
    images.phantom.body=loaded(576,96);enemy.hp=0
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(0)
  })
})

it('renders a cosmetic faction death from the original body art, without retaining an active actor or warning', () => {
  const state=createState(); resetRun(state);state.W=900;state.H=600
  const runtime=createFactionRuntime()
  const enemy=spawnFactionEnemy(runtime,'shadow-assassin',120,110)!
  enemy.hp=0
  enemy.deathVisual=.28
  const image=loaded(576,96)
  const images={ 'shadow-assassin':{body:image,telegraph:loaded(96,96)} } as FactionArtwork
  const {ctx,drawn}=createFakeCtx()
  expect(drawLiveFactionArt(ctx,state,runtime,images,0,0)).toBe(1)
  expect(drawn).toHaveLength(1)
})

it.each(Object.keys(ENEMY_DEFINITIONS) as FactionKind[])('keeps %s idle art still under Reduced Motion without removing attack cues', kind => {
  const s = createState(); resetRun(s); s.W = 900; s.H = 600
  const runtime = createFactionRuntime()
  const enemy = spawnFactionEnemy(runtime, kind, 120, 110)!
  const body = loaded(576, 96), warning = loaded(96, 96)
  const art = { [kind]: { body, telegraph: warning } } as FactionArtwork
  const sample = (clock: number, reduced: boolean) => {
    s.worldClock = clock
    const { ctx } = createFakeCtx()
    const calls: unknown[][] = []
    ctx.drawImage = (...args: unknown[]) => { calls.push(args) }
    expect(drawLiveFactionArt(ctx, s, runtime, art, 0, 0, undefined, reduced)).toBe(1)
    return calls
  }
  const cell = (calls: unknown[][]) => calls.find(args => args[0] === body)?.slice(1, 5)
  expect(cell(sample(0, false))).not.toEqual(cell(sample(.2, false)))
  expect(cell(sample(0, true))).toEqual(cell(sample(.2, true)))
  enemy.state = 'windup'
  const windup = sample(.2, true)
  expect(cell(windup)).toEqual([192, 0, 96, 96])
  expect(windup.some(args => args[0] === warning)).toBe(true)
  enemy.state = 'attack'
  expect(cell(sample(.2, true))).toEqual([288, 0, 96, 96])
})

it.each(Object.keys(ENEMY_DEFINITIONS) as FactionKind[])('renders real %s hit, windup, release, fallen pose and expiry', kind => {
  const state = createState(); resetRun(state); state.W = 900; state.H = 600
  const runtime = createFactionRuntime()
  const enemy = spawnFactionEnemy(runtime, kind, 200, 220)!
  const body = loaded(576, 96), warning = loaded(96, 96)
  const art = { [kind]: { body, telegraph: warning } } as FactionArtwork
  const arena = { runtime, hero: { x: 250, y: 220 }, width: 900, height: 600, onHeroDamage: () => true }
  const sample = (reduced = false) => {
    const fake = createFakeCtx()
    const frames: unknown[][] = []
    const original = fake.ctx.drawImage.bind(fake.ctx)
    fake.ctx.drawImage = (...args: unknown[]) => { frames.push(args); Reflect.apply(original, fake.ctx, args) }
    drawLiveFactionArt(fake.ctx, state, runtime, art, 0, 0, undefined, reduced)
    return { ...fake, frames }
  }
  const slot = (sampled: ReturnType<typeof sample>) => sampled.frames.find(args => args[0] === body)?.slice(1, 5)
  expect(damageFactionEnemy(runtime, enemy, 1, 150, 220)).toBeGreaterThan(0)
  expect(enemy.hitTime).toBeCloseTo(.24)
  // Sample after the recoil has advanced but before starting the actual attack.
  enemy.state = 'recover'; enemy.timer = .1
  tickFactionEnemies(arena, .05)
  expect(sample().calls).toContain('rotate')
  expect(sample(true).calls).not.toContain('rotate')
  tickFactionEnemies(arena, .06)
  enemy.phaseCooldown = 10 // Do not replace Phantom's attack with its separate phase ability.
  tickFactionEnemies(arena, .01)
  expect(enemy.state).toBe('windup')
  expect(slot(sample(true))).toEqual([192, 0, 96, 96])
  expect(sample(true).drawn).toContain(warning)
  tickFactionEnemies(arena, enemy.timer + .001)
  expect(enemy.releaseFx).toBeGreaterThan(.16)
  expect(slot(sample(true))).toEqual([288, 0, 96, 96])
  expect(damageFactionEnemy(runtime, enemy, enemy.hp * 10, 150, 220)).toBeGreaterThan(0)
  cleanupFactionEnemies(runtime)
  expect(runtime.enemies).not.toContain(enemy)
  expect(runtime.fallen).toContain(enemy)
  expect(slot(sample())).toEqual([384, 0, 96, 96])
  expect(sample().drawn).not.toContain(warning)
  expect(sample(true).drawn).not.toContain(body)
  tickFactionEnemies(arena, (enemy.deathVisualTotal ?? .46) + .01)
  expect(runtime.fallen).not.toContain(enemy)
  expect(sample().drawn).not.toContain(body)
})

it('suppresses decorative faction motes under Reduced Flashing but preserves the warning geometry and live art', () => {
  const s = createState(); resetRun(s); s.W = 900; s.H = 600
  const runtime = createFactionRuntime()
  const enemy = spawnFactionEnemy(runtime, 'fire-imp', 200, 220)!
  enemy.state = 'windup'; enemy.timer = .2; enemy.aimX = 250; enemy.aimY = 220
  const body = loaded(1260, 210), warning = loaded(150, 150)
  const art = { 'fire-imp': { body, telegraph: warning } }
  const before = JSON.stringify(runtime)
  const sample = (flashing: boolean) => {
    const f = createFakeCtx()
    drawLiveFactionArt(f.ctx, s, runtime, art, 0, 0, undefined, false, false, flashing)
    return f
  }
  const normal = sample(false), quiet = sample(true)
  expect(normal.calls).toContain('fill')
  expect(quiet.calls).not.toContain('fill')
  expect(quiet.calls).toContain('arc')
  expect(quiet.calls).toContain('stroke')
  expect(quiet.drawn).toEqual([body, warning])
  expect(JSON.stringify(runtime)).toBe(before)
})

it.each(Object.keys(ENEMY_DEFINITIONS) as FactionKind[])('draws four authored death cells for %s at the existing game size without affecting live poses', kind => {
  const s = createState(); resetRun(s); s.W = 900; s.H = 600
  const runtime = createFactionRuntime()
  const enemy = spawnFactionEnemy(runtime, kind, 250, 260)!
  const body = loaded(576, 96), warning = loaded(96, 96), death = loaded(1254, 1254)
  const images = { [kind]: { body, telegraph: warning, death } }
  const rig: EnemyRigReview = { draw: vi.fn(() => false), startFrame() {}, painted: {} }
  const sample = (motion = false, flashing = false, activeRig?: EnemyRigReview) => {
    const f = createFakeCtx()
    const crops: unknown[][] = []
    let alpha = 0
    f.ctx.drawImage = (...args: unknown[]) => { crops.push(args); alpha = f.ctx.globalAlpha }
    const count = drawLiveFactionArt(f.ctx, s, runtime, images, 0, 0, undefined, motion, false, flashing, activeRig)
    return { crops, alpha, count }
  }
  expect(sample().crops[0]?.[0]).toBe(body)
  damageFactionEnemy(runtime, enemy, enemy.hp * 10, 150, 260)
  cleanupFactionEnemies(runtime)
  expect(runtime.enemies).not.toContain(enemy)
  expect(runtime.fallen).toContain(enemy)
  const total = enemy.deathVisualTotal!
  for (let frame = 0; frame < 4; frame++) {
    enemy.deathVisual = total * (1 - (frame + .1) / 4)
    const rendered = sample(false, false, rig)
    const size = FACTION_VISUAL_SIZE[kind]
    expect(rendered.count).toBe(1)
    expect(rendered.crops).toEqual([[death, frame % 2 * 627, Math.floor(frame / 2) * 627, 627, 627, -size / 2, -size + 5, size, size]])
  }
  expect(rig.draw).not.toHaveBeenCalled()
  expect(sample(false, true, rig).alpha).toBeLessThanOrEqual(.55)
  expect(sample(true, false, rig).count).toBe(0)
  // Replacing a registry entry cannot alter a source already shown. A new
  // defeat with a malformed first candidate still uses the original body.
  images[kind]!.death = loaded(1253, 1254)
  expect(sample(false, false, rig).crops[0]?.[0]).toBe(death)
  enemy.deathVisual = 0
  expect(sample().count).toBe(0)
  const next = spawnFactionEnemy(runtime, kind, 250, 260)!
  damageFactionEnemy(runtime, next, next.hp * 10, 150, 260)
  cleanupFactionEnemies(runtime)
  expect(sample(false, false, rig).crops[0]?.[0]).toBe(body)
  expect(rig.draw).toHaveBeenCalledTimes(1)
})

it('keeps the first visible defeat source when its atlas finishes loading mid-fall', () => {
  const state = createState(); resetRun(state); state.W = 900; state.H = 600
  const runtime = createFactionRuntime(), kind = 'dark-archer'
  const body = loaded(576, 96), death = loaded(1254, 1254)
  const images: Partial<FactionArtwork> = { [kind]: { body, telegraph: loaded(96, 96) } }
  const fall = () => {
    const enemy = spawnFactionEnemy(runtime, kind, 250, 260)!
    damageFactionEnemy(runtime, enemy, enemy.hp * 10, 150, 260)
    cleanupFactionEnemies(runtime)
    return enemy
  }
  const sample = () => {
    const f = createFakeCtx(), crops: unknown[][] = []
    f.ctx.drawImage = (...args: unknown[]) => { crops.push(args) }
    drawLiveFactionArt(f.ctx, state, runtime, images, 0, 0)
    return crops.map(args => args.slice(0, 5))
  }
  const first = fall()
  expect(sample()).toEqual([[body, 384, 0, 96, 96]])
  images[kind]!.death = death
  first.deathVisual = first.deathVisualTotal! * .6
  fall()
  expect(sample()).toEqual([[body, 384, 0, 96, 96], [death, 0, 0, 627, 627]])
})

it('does not preload review textures on the default path', () => {
  const assigned: string[] = []
  const make = () => ({ set src(url: string) { assigned.push(url) } }) as HTMLImageElement
  const art = loadProductionFactionArt(make)
  expect(Object.values(art).every(pair => !pair.death)).toBe(true)
  expect(assigned).toHaveLength(22)
})

it('keeps the first drawn original faction death when a candidate sheet decodes late', () => {
  const s = createState(); resetRun(s); s.W = 900; s.H = 600
  const runtime = createFactionRuntime()
  const assets: FactionArtwork['fire-imp'] = { body: loaded(576, 96), telegraph: loaded(96, 96) }
  const images: Partial<FactionArtwork> = { 'fire-imp': assets }
  const { ctx, drawn } = createFakeCtx()
  const defeat = (x: number) => {
    const actor = spawnFactionEnemy(runtime, 'fire-imp', x, 225)!
    damageFactionEnemy(runtime, actor, actor.hp * 10, x - 20, 225)
    cleanupFactionEnemies(runtime)
    return actor
  }
  const original = defeat(150)
  expect(runtime.fallen).toContain(original)
  expect(drawLiveFactionArt(ctx, s, runtime, images, 0, 0)).toBe(1)
  expect(drawn).toEqual([assets.body])

  assets.death = loaded(1254, 1254)
  original.deathVisual = original.deathVisualTotal! * .45
  drawn.length = 0
  expect(drawLiveFactionArt(ctx, s, runtime, images, 0, 0)).toBe(1)
  expect(drawn).toEqual([assets.body])

  defeat(290)
  drawn.length = 0
  expect(drawLiveFactionArt(ctx, s, runtime, images, 0, 0)).toBe(2)
  expect(drawn).toEqual([assets.body, assets.death])
})

it('does not lock a corpse to fallback before the first visible draw', () => {
  const s = createState(); resetRun(s); s.W = 900; s.H = 600
  const runtime = createFactionRuntime()
  const assets: FactionArtwork['fire-imp'] = { body: loaded(576, 96), telegraph: loaded(96, 96) }
  const images: Partial<FactionArtwork> = { 'fire-imp': assets }
  const { ctx, drawn } = createFakeCtx()
  const actor = spawnFactionEnemy(runtime, 'fire-imp', -300, 225)!
  damageFactionEnemy(runtime, actor, actor.hp * 10, -320, 225)
  cleanupFactionEnemies(runtime)
  expect(drawLiveFactionArt(ctx, s, runtime, images, 0, 0)).toBe(0)
  assets.death = loaded(1254, 1254)
  actor.x = 150
  expect(drawLiveFactionArt(ctx, s, runtime, images, 0, 0)).toBe(1)
  expect(drawn).toEqual([assets.death])
})

it('draws the evolved strip for a D2 variant and its base master for an ordinary actor', () => {
  const state = createState()
  resetRun(state)
  const runtime = createFactionRuntime()
  state.W = 900
  state.H = 600
  const kind = 'shadow-assassin'
  spawnFactionEnemy(runtime, kind, 100, 100, { variant: 'phantom-hunter' })
  spawnFactionEnemy(runtime, kind, 150, 100)
  const variant = loaded(2628, 438)
  const master = loaded(1536, 1024)
  const art = { [kind]: { body: loaded(576, 96), telegraph: loaded(96, 96), variantBody: variant, highResBody: master } }
  const { ctx } = createFakeCtx()
  const drawn: unknown[] = []
  ctx.drawImage = image => { drawn.push(image) }
  expect(drawLiveFactionArt(ctx, state, runtime, art, 0, 0)).toBe(2)
  expect(drawn).toEqual([variant, master])
})


it('keeps the Batch 05 base art when a loaded variant strip is undersized', () => {
  const state = createState(); resetRun(state); state.W = 900; state.H = 600
  const runtime = createFactionRuntime()
  const kind = 'shadow-assassin'
  spawnFactionEnemy(runtime, kind, 100, 100, { variant: 'phantom-hunter' })
  const master = loaded(1536, 1024)
  const art = { [kind]: { body: loaded(576, 96), telegraph: loaded(96, 96),
    highResBody: master, variantBody: loaded(2622, 437) } }
  const { ctx, drawn } = createFakeCtx()
  expect(drawLiveFactionArt(ctx, state, runtime, art, 0, 0)).toBe(1)
  expect(drawn).toEqual([master])
})

it('retains a variant actor’s first drawn visual source when its strip decodes late', () => {
  const s = createState(); resetRun(s); s.W = 900; s.H = 600
  const runtime = createFactionRuntime()
  const kind = 'shadow-assassin'
  const pair: FactionArtwork[typeof kind] = { body: loaded(576, 96), telegraph: loaded(96, 96) }
  const images = { [kind]: pair }
  const { ctx, drawn } = createFakeCtx()
  const first = spawnFactionEnemy(runtime, kind, 100, 150, { variant: 'phantom-hunter' })!
  expect(drawLiveFactionArt(ctx, s, runtime, images, 0, 0)).toBe(1)
  const variant = pair.variantBody = loaded(2628, 438)
  spawnFactionEnemy(runtime, kind, 185, 150, { variant: 'phantom-hunter' })
  drawn.length = 0
  expect(drawLiveFactionArt(ctx, s, runtime, images, 0, 0)).toBe(2)
  expect(drawn).toEqual([pair.body, variant])
  damageFactionEnemy(runtime, first, first.hp * 10, 80, 150)
  cleanupFactionEnemies(runtime)
  drawn.length = 0
  expect(drawLiveFactionArt(ctx, s, runtime, images, 0, 0)).toBe(2)
  expect(drawn).toEqual([variant, pair.body])
})

it('draws candidate Frost Weaver with exact 3× battle cells and leaves the ordinary Frost Wraith on its master', () => {
  const state = createState()
  resetRun(state)
  state.W = 900; state.H = 600
  const runtime = createFactionRuntime()
  const kind = 'frost-wraith'
  const evolved = spawnFactionEnemy(runtime, kind, 100, 100, { variant: 'frost-weaver' })!
  evolved.state = 'attack'
  const base = spawnFactionEnemy(runtime, kind, 150, 100)!
  const variant = loaded(2988, 498), master = loaded(1536, 1024), death = loaded(1254, 1254)
  const art = { [kind]: { body: loaded(1368, 228), telegraph: loaded(0, 0), variantBody: variant, highResBody: master, death } }
  const { ctx } = createFakeCtx()
  const drawn: unknown[][] = []
  ctx.drawImage = (...args: unknown[]) => { drawn.push(args) }
  expect(drawLiveFactionArt(ctx, state, runtime, art, 0, 0)).toBe(2)
  expect(drawn.map(args => args[0])).toEqual([variant, master])
  expect(drawn[0]?.slice(1)).toEqual([1494, 0, 498, 498, -83, -161, 166, 166])

  damageFactionEnemy(runtime, evolved, evolved.hp * 10, 80, 100)
  damageFactionEnemy(runtime, base, base.hp * 10, 130, 100)
  cleanupFactionEnemies(runtime)
  drawn.length = 0
  expect(drawLiveFactionArt(ctx, state, runtime, art, 0, 0)).toBe(2)
  expect(drawn.map(args => args[0])).toEqual([variant, death])
})

it('keeps the base master during variant decode failure or when native source dimensions are too small', () => {
  const state = createState()
  resetRun(state)
  state.W = 900; state.H = 600
  const runtime = createFactionRuntime()
  const kind = 'frost-wraith'
  spawnFactionEnemy(runtime, kind, 100, 100, { variant: 'frost-weaver' })
  const master = loaded(1536, 1024)
  const { ctx } = createFakeCtx()
  for (const variantBody of [loaded(2976, 496), loaded(0, 0)]) {
    const art = { [kind]: { body: loaded(1368, 228), telegraph: loaded(0, 0), variantBody, highResBody: master } }
    const drawn: unknown[] = []
    ctx.drawImage = image => { drawn.push(image) }
    expect(drawLiveFactionArt(ctx, state, runtime, art, 0, 0)).toBe(1)
    expect(drawn).toEqual([master])
  }
})

it('shares one in-flight review texture load across concurrent requests for the same renderer', async () => {
  const makeBase = () => ({ src: '' }) as HTMLImageElement
  const art = loadProductionFactionArt(makeBase)
  const makeDeath = vi.fn(() => ({ ...loaded(1254, 1254), src: '', decode: vi.fn(async () => {}) }) as HTMLImageElement)
  await Promise.all([loadFactionDeathReviewArt(art, makeDeath), loadFactionDeathReviewArt(art, makeDeath)])
  await loadFactionDeathReviewArt(art, makeDeath)
  expect(makeDeath).toHaveBeenCalledTimes(10)
  for (const [kind, pair] of Object.entries(art)) {
    const repair = ['crystal-sentinel','phantom','frost-wraith','shadow-assassin','necromancer'].includes(kind)
    expect(pair.death?.src).toContain('/' + kind + (repair ? '-face-repair' : '') + '-death-candidate@3x.webp')
  }
})

it('limits concurrent faction defeat atlas decodes to two while preloading all candidates', async () => {
  const art = loadProductionFactionArt(() => ({ src: '' }) as HTMLImageElement)
  let active = 0, peak = 0
  const release: Array<() => void> = []
  const makeDeath = vi.fn(() => ({
    ...loaded(1254, 1254),
    src: '',
    async decode() {
      active++
      peak = Math.max(active, peak)
      await new Promise<void>(resolve => { release.push(resolve) })
      active--
    },
  }) as HTMLImageElement)
  const loading = loadFactionDeathReviewArt(art, makeDeath)
  try {
    await vi.waitFor(() => expect(release.length).toBeGreaterThanOrEqual(2))
    for (let completed = 0; completed < 10; completed++) {
      await vi.waitFor(() => expect(release.length).toBeGreaterThan(0))
      release.shift()!()
    }
    await loading
    expect(peak).toBe(2)
    expect(makeDeath).toHaveBeenCalledTimes(10)
    expect(Object.values(art).every(pair => pair.death)).toBe(true)
  } finally {
    for (const finish of release.splice(0)) finish()
  }
})

it('keeps all healthy death textures if one fails decoding or returns an invalid atlas', async () => {
  const art = loadProductionFactionArt(() => ({ src: '' }) as HTMLImageElement)
  let recovered = false
  const makeDeath = vi.fn(() => {
    const image = {
      complete: true,
      src: '',
      get naturalWidth() { return !recovered && this.src.includes('/frost-wraith-') ? 1253 : 1254 },
      naturalHeight: 1254,
      async decode() {
        if (!recovered && this.src.includes('/dark-archer-')) throw new Error('decode failed')
      },
    }
    return image as HTMLImageElement
  })
  await loadFactionDeathReviewArt(art, makeDeath)
  expect(Object.values(art).filter(pair => pair.death)).toHaveLength(8)
  expect(art['dark-archer'].death).toBeUndefined()
  expect(art['frost-wraith'].death).toBeUndefined()
  recovered = true
  await loadFactionDeathReviewArt(art, makeDeath)
  expect(makeDeath).toHaveBeenCalledTimes(13) // Invalid Frost tries repair and original before the next request.
  expect(Object.values(art).filter(pair => pair.death)).toHaveLength(10)
})


it.each(['crystal-sentinel','phantom','frost-wraith','shadow-assassin','necromancer'] as const)('falls back to original Batch 02 %s if its DEV face repair does not decode', async kind => {
  const art = loadProductionFactionArt(() => ({ src: '' }) as HTMLImageElement)
  const makeDeath = vi.fn(() => ({
    ...loaded(1254, 1254),
    src: '',
    async decode() {
      if (this.src.includes('/' + kind + '-face-repair-')) throw new Error('repair unavailable')
    },
  }) as HTMLImageElement)
  await loadFactionDeathReviewArt(art, makeDeath)
  expect(makeDeath).toHaveBeenCalledTimes(11)
  expect(art[kind].death?.src).toContain('/faction-death-batch-02/' + kind + '-death-candidate@3x.webp')
})

it.each([
  ['windup', 0, 2],
  ['attack', 0, 3],
  ['recover', 0, 4],
  ['phase', 0, 5],
  ['recover', .12, 6],
] as const)('selects one validated native review cell for %s (%f hit)', (pose, hit, frame) => {
  const state=createState(); resetRun(state); state.W=900; state.H=600
  const runtime=createFactionRuntime(), kind='necromancer'
  const enemy=spawnFactionEnemy(runtime,kind,120,150)!
  enemy.state=pose; enemy.hitTime=hit
  const old=loaded(1296,216), native=loaded(2560,1280)
  const images={ [kind]:{body:old,telegraph:loaded(96,96),livingReview:{image:native,cell:640,columns:4,frames:7}} } satisfies Partial<FactionArtwork>
  const calls: unknown[][]=[]
  const {ctx}=createFakeCtx()
  ctx.drawImage=(...args: unknown[])=>{calls.push(args)}
  const rig={draw:()=>false,startFrame(){},painted:{}} satisfies EnemyRigReview
  expect(drawLiveFactionArt(ctx,state,runtime,images,0,0,undefined,false,false,false,rig)).toBe(1)
  expect(calls.filter(args=>args[0]===native).map(args=>args.slice(1,5))).toEqual([[frame%4*640,Math.floor(frame/4)*640,640,640]])
  expect(calls.some(args=>args[0]===old)).toBe(false)
  for (const [enabled,reduced,malformed] of [[false,false,false],[true,true,false],[true,false,true]] as const) {
    if(malformed) images[kind].livingReview!.image=loaded(2559,1280)
    calls.length=0
    expect(drawLiveFactionArt(ctx,state,runtime,images,0,0,undefined,reduced,false,false,enabled?rig:undefined)).toBe(1)
    expect(calls.some(args=>args[0]===old)).toBe(true)
    expect(calls.some(args=>args[0]===native)).toBe(false)
  }
})

it('draws the evolved warning instead of the base warning without changing the base actor', () => {
  const state = createState(); resetRun(state); state.W = 900; state.H = 600
  const runtime = createFactionRuntime()
  const evolved = spawnFactionEnemy(runtime, 'fire-imp', 110, 150, { variant: 'molten-bomber' })!
  const base = spawnFactionEnemy(runtime, 'fire-imp', 350, 150)!
  evolved.state = base.state = 'windup'
  const original = loaded(96, 96), unique = loaded(240, 240)
  const pair = { body: loaded(576, 96), telegraph: original, variantTelegraph: unique }
  const { ctx, drawn } = createFakeCtx()
  expect(drawLiveFactionArt(ctx, state, runtime, { 'fire-imp': pair }, 0, 0)).toBe(2)
  expect(drawn).toEqual([pair.body, unique, pair.body, original])
  drawn.length = 0
  const fallback = { ...pair, variantTelegraph: loaded(0, 0) }
  drawLiveFactionArt(ctx, state, runtime, { 'fire-imp': fallback }, 0, 0)
  expect(drawn).toEqual([pair.body, pair.body, original])
})

it.each(Object.keys(FACTION_VARIANT_RULES) as FactionVariant[])(
'keeps %s on its own movement, attack, recoil and landing art', id => {
  const state = createState(); resetRun(state); state.W = 900; state.H = 600
  const runtime = createFactionRuntime()
  const kind = FACTION_VARIANT_RULES[id].base
  const evolved = spawnFactionEnemy(runtime, kind, 110, 150, { variant: id })!
  const cell = FACTION_VISUAL_SIZE[kind] * 3, body = loaded(cell * 6, cell), actions = loaded(cell * 2, cell)
  const images = { [kind]: { body: loaded(576, 96), telegraph: loaded(96, 96),
    variantBody: body, variantActions: actions } }
  const { ctx } = createFakeCtx()
  const calls: unknown[][] = []
  ctx.drawImage = (...args: unknown[]) => { calls.push(args) }
  evolved.state = 'approach'
  drawLiveFactionArt(ctx, state, runtime, images, 0, 0)
  const movement = calls.pop()
  expect(movement?.[0]).toBe(body)
  expect([0, cell]).toContain(movement?.[1])
  evolved.state = 'attack'; evolved.hitTime = .15
  drawLiveFactionArt(ctx, state, runtime, images, 0, 0)
  expect(calls.pop()?.slice(0, 5)).toEqual([body, cell * 3, 0, cell, cell])
  evolved.state = 'recover'
  drawLiveFactionArt(ctx, state, runtime, images, 0, 0)
  expect(calls.pop()?.slice(0, 5)).toEqual([actions, 0, 0, cell, cell])
  drawLiveFactionArt(ctx, state, runtime, images, 0, 0, undefined, true)
  expect(calls.pop()?.[0]).toBe(body)

  damageFactionEnemy(runtime, evolved, evolved.hp * 10, 80, 150)
  cleanupFactionEnemies(runtime)
  evolved.deathVisual = (evolved.deathVisualTotal ?? .28) * .30
  drawLiveFactionArt(ctx, state, runtime, images, 0, 0)
  expect(calls.pop()?.slice(0, 5)).toEqual([actions, cell, 0, cell, cell])
})

it.each(['native', 'reduced', 'fallback'] as const)('routes an evolved ability follow-through safely for %s art', mode => {
  const state=createState(); resetRun(state); state.W=900; state.H=600
  const runtime=createFactionRuntime()
  const enemy=spawnFactionEnemy(runtime,'fire-imp',110,150,{variant:'molten-bomber'})!
  const arena={runtime,hero:{x:0,y:150},width:900,height:600,onHeroDamage:()=>true}
  for(let i=0;i<300;i++) {
    tickFactionEnemies(arena,1/60)
    if(enemy.state==='recover'&&(enemy.releaseFx??0)>0&&(enemy.releaseFx??0)<=.16)break
  }
  expect(enemy.state).toBe('recover'); expect(enemy.releaseFx).toBeGreaterThan(0)
  enemy.visualHold=.05;enemy.visualFrame=5
  const cell=FACTION_VISUAL_SIZE['fire-imp']*3
  const base=loaded(cell*6,cell),body=loaded(cell*6,cell)
  const images={'fire-imp':{body:base,telegraph:loaded(0,0),variantBody:mode==='fallback'?loaded(0,0):body}}
  const {ctx}=createFakeCtx();const calls:unknown[][]=[]
  ctx.drawImage=(...args:unknown[])=>{calls.push(args)}
  drawLiveFactionArt(ctx,state,runtime,images,0,0,undefined,mode==='reduced')
  const image=mode==='fallback'?base:body
  expect(calls.find(args=>args[0]===image)?.slice(1,5)).toEqual([cell*(mode==='native'?5:4),0,cell,cell])
})

it.each(['crystal-sentinel', 'frost-wraith', 'necromancer', 'phantom', 'shadow-assassin'] as const)(
  'keeps the same %s canonical fall when the approved repair fails, with no old atlas request',
  async kind => {
    const requested: string[] = []
    const art = loadProductionFactionArt(() => loaded(1536, 1024))
    const pair = art[kind]
    // A master is preferred when that species has one. For other species
    // install a genuine six-column fallback geometry.
    pair.body = loaded(1296, 216)
    const original = pair.highResBody ?? pair.body
    const dispose = armApprovedFactionDefeats(art, () => ({
      set src(url: string) { requested.push(url) },
      decode: () => Promise.reject(new Error('blocked request')),
    } as HTMLImageElement))
    try {
      expect(requested).toEqual([])
      const start = pair.requestApprovedDefeat!
      start(); start()
      await vi.waitFor(() => expect(requested).toHaveLength(1))
      expect(requested[0]).toContain('/' + kind + '-face-repair-death-candidate@3x.webp')
      const state = createState(); resetRun(state); state.W = 960; state.H = 640
      const runtime = createFactionRuntime()
      const enemy = spawnFactionEnemy(runtime, kind, 200, 350)!
      expect(damageFactionEnemy(runtime, enemy, 100000, 100, 350)).toBeGreaterThan(0)
      for (const fraction of [1, .7, .4, .1]) {
        enemy.deathVisual = enemy.deathVisualTotal! * fraction
        const { ctx, drawn } = createFakeCtx()
        expect(drawLiveFactionArt(ctx, state, runtime, art, 0, 0)).toBe(1)
        expect(drawn).toEqual([original])
      }
      expect(pair.death).toBeUndefined()
      expect(requested).toHaveLength(1)
    } finally { dispose() }
  },
)

it('requests and paints approved living art without a DEV rig, but not with Reduced Motion', () => {
  const state = createState(); resetRun(state); state.W = 960; state.H = 640; state.mode = 'play'
  const runtime = createFactionRuntime()
  spawnFactionEnemy(runtime, 'dark-archer', 200, 350)
  const original = loaded(1296, 216)
  const native = loaded(704 * 4, 704 * 2)
  const requestLivingReview = vi.fn()
  const requestApprovedDefeat = vi.fn()
  const art: Partial<FactionArtwork> = { 'dark-archer': {
    body: original, telegraph: loaded(144, 144), requestLivingReview, requestApprovedDefeat,
    livingReview: { image: native, cell: 704, columns: 4, frames: 7 },
  }}
  vi.stubEnv('DEV', false); vi.stubEnv('PROD', true)
  try {
    const still = createFakeCtx()
    drawLiveFactionArt(still.ctx, state, runtime, art, 0, 0, undefined, true)
    expect(still.drawn).toEqual([original])
    expect(requestLivingReview).not.toHaveBeenCalled()
    expect(requestApprovedDefeat).not.toHaveBeenCalled()

    const animated = createFakeCtx()
    drawLiveFactionArt(animated.ctx, state, runtime, art, 0, 0)
    expect(animated.drawn).toEqual([native])
    expect(requestLivingReview).toHaveBeenCalledOnce()
    expect(requestApprovedDefeat).toHaveBeenCalledOnce()
  } finally { vi.unstubAllEnvs() }
})
