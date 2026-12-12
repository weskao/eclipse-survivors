import { afterEach, expect, it, vi } from 'vitest'
import { createState, resetRun } from '../../state'
import { FACTION_VARIANT_RULES, cleanupFactionEnemies, createFactionRuntime, damageFactionEnemy, spawnFactionEnemy, type FactionVariant } from '../../content/enemies/runtime'
import { createFakeCtx } from '../fakes'
import { drawLiveFactionArt, FACTION_VISUAL_SIZE, type FactionArtwork } from './production-factions'

const loaded = (w: number, h: number): HTMLImageElement => ({ complete: true, naturalWidth: w, naturalHeight: h }) as HTMLImageElement
afterEach(() => vi.unstubAllEnvs())
it.each(Object.keys(FACTION_VARIANT_RULES) as FactionVariant[])('keeps %s independent of approved ordinary art in the merged release', id => {
  vi.stubEnv('DEV', false); vi.stubEnv('PROD', true)
  const state = createState(); resetRun(state); state.W = 960; state.H = 640; state.mode = 'play'
  const runtime = createFactionRuntime(), kind = FACTION_VARIANT_RULES[id].base
  const evolved = spawnFactionEnemy(runtime, kind, 200, 350, { variant: id })!
  const cell = FACTION_VISUAL_SIZE[kind] * 3
  const body = loaded(cell * 6, cell), actions = loaded(cell * 2, cell)
  const original = loaded(1296, 216), native = loaded(704 * 4, 704 * 2), defeat = loaded(1254, 1254)
  const requestLivingReview = vi.fn(), requestApprovedDefeat = vi.fn()
  const art = { [kind]: { body: original, telegraph: loaded(0, 0), variantBody: body, variantActions: actions,
    livingReview: { image: native, cell: 704, columns: 4, frames: 7 }, death: defeat,
    requestLivingReview, requestApprovedDefeat } } as Partial<FactionArtwork>
  const { ctx, drawn } = createFakeCtx()
  drawLiveFactionArt(ctx, state, runtime, art, 0, 0)
  expect(drawn).toEqual([body])
  expect(requestLivingReview).not.toHaveBeenCalled()
  expect(requestApprovedDefeat).not.toHaveBeenCalled()
  spawnFactionEnemy(runtime, kind, 600, 350)
  drawn.length = 0
  drawLiveFactionArt(ctx, state, runtime, art, 0, 0)
  expect(drawn).toEqual([body, native])
  expect(requestLivingReview).toHaveBeenCalledOnce()
  expect(requestApprovedDefeat).toHaveBeenCalledOnce()
  damageFactionEnemy(runtime, evolved, 100000, 100, 350)
  cleanupFactionEnemies(runtime)
  evolved.deathVisual = evolved.deathVisualTotal! * .3
  drawn.length = 0
  drawLiveFactionArt(ctx, state, runtime, art, 0, 0)
  expect(drawn).toEqual([native, actions])
  expect(drawn).not.toContain(defeat)
})
it('never substitutes an approved ordinary death atlas when evolved art is unavailable', () => {
  vi.stubEnv('DEV', false); vi.stubEnv('PROD', true)
  const state = createState(); resetRun(state); state.W = 960; state.H = 640; state.mode = 'play'
  const runtime = createFactionRuntime()
  const enemy = spawnFactionEnemy(runtime, 'fire-imp', 200, 350, { variant: 'molten-bomber' })!
  const original = loaded(1296, 216), defeat = loaded(1254, 1254)
  const art = { 'fire-imp': { body: original, telegraph: loaded(0, 0), death: defeat } }
  damageFactionEnemy(runtime, enemy, 100000, 100, 350)
  const { ctx, drawn } = createFakeCtx()
  drawLiveFactionArt(ctx, state, runtime, art, 0, 0)
  expect(drawn).toEqual([original])
})
