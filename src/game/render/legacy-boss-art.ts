import type { Mob } from '../types'
import legacyManifest from '../../assets/es5/boss-native/abyssal-demon-lord/manifest.json'
import type { Ctx2D } from './ctx'
import {
  chooseLegacyBossPose, createLegacyBossStride, LEGACY_BOSS_POSES, LEGACY_BOSS_WORLD_HEIGHT, LEGACY_BOSS_WORLD_WIDTH,
  measureLegacyBossStride, nativeLegacyBossRect, type LegacyBossMotion, type LegacyBossStride,
} from './legacy-boss-motion'

const urls = import.meta.env.VITE_ES5_EDITION === '1'
  ? import.meta.glob<string>('../../assets/es5/boss-native/abyssal-demon-lord/*.webp', { query: '?url', import: 'default' })
  : {}
const path = (pose: LegacyBossMotion) => '../../assets/es5/boss-native/abyssal-demon-lord/abyssal-demon-lord-' + pose + '@3x.webp'
type LegacyBossImage = HTMLImageElement | HTMLCanvasElement | ImageBitmap
type Frame = { pose: LegacyBossMotion; image: LegacyBossImage; rect: ReturnType<typeof nativeLegacyBossRect> }
const releaseBitmap = (image: LegacyBossImage) => { if ('close' in image) image.close(); else if (image instanceof HTMLCanvasElement) image.width = image.height = 0 }
type Cache = {
  disposed: boolean
  frames: Partial<Record<LegacyBossMotion, Frame>>
  stride: WeakMap<Mob, LegacyBossStride>
  defeat: WeakMap<Mob, { fall: Frame | null; settled: Frame | null }>
}
const byArt = new WeakMap<HTMLImageElement, Cache>()

/** One owner per loaded game artwork, two in-flight decodes at most. No frame-loop decode or requests. */
export function prepareLegacyBossArtwork(canonical: HTMLImageElement): void {
  if (byArt.has(canonical) || !urls[path('idle')]) return
  const cache: Cache = { disposed: false, frames: {}, stride: new WeakMap(), defeat: new WeakMap() }
  byArt.set(canonical, cache)
  let next = 0
  const run = async () => {
    while (!cache.disposed && next < LEGACY_BOSS_POSES.length) {
      const pose = LEGACY_BOSS_POSES[next++]!
      const load = urls[path(pose)]
      if (!load) continue
      try {
        const url = await load()
        const row = legacyManifest.frames[pose]
        const [w, h] = row.size
        const rect = nativeLegacyBossRect(w!, h!, LEGACY_BOSS_WORLD_WIDTH, LEGACY_BOSS_WORLD_HEIGHT, pose, row.groundAnchor)
        const width = Math.min(w!, Math.ceil(rect.width * 3.1))
        const height = Math.min(h!, Math.ceil(rect.height * 3.1))
        let image: LegacyBossImage | undefined
        if (typeof createImageBitmap === 'function') {
          try {
            const response = await fetch(url)
            if (response.ok) image = await createImageBitmap(await response.blob(), {
              // Authored source remains untouched. Decode retained textures once
              // just above 3× game size instead of keeping all full masters.
              resizeWidth: width,
              resizeHeight: height,
              resizeQuality: 'high',
            })
          } catch { /* Use the same unaltered local WebP on older decoders. */ }
        }
        if (!image) {
          const original = new Image()
          original.src = url
          await original.decode()
          if (!original.complete || original.naturalWidth !== w || original.naturalHeight !== h) continue
          const retained = document.createElement('canvas')
          retained.width = width; retained.height = height
          const ctx = retained.getContext('2d')
          if (ctx) {
            ctx.imageSmoothingQuality = 'high'
            ctx.drawImage(original, 0, 0, width, height)
            image = retained
          } else image = original
        }
        if (cache.disposed) { releaseBitmap(image); continue }
        cache.frames[pose] = { pose, image, rect }
      } catch { /* Same-species idle or historical fallback stays visible. */ }
    }
  }
  void run(); void run()
}

export function resolveLegacyBossPortraitUrl(): Promise<string | undefined> {
  return urls[path('idle')]?.().catch(() => undefined) ?? Promise.resolve(undefined)
}

export function isLegacyBossArtworkReady(canonical: HTMLImageElement): boolean {
  const cache = byArt.get(canonical)
  return !!cache && LEGACY_BOSS_POSES.every(pose => !!cache.frames[pose])
}

export function disposeLegacyBossArtwork(canonical: HTMLImageElement): void {
  const cache = byArt.get(canonical)
  if (cache) {
    cache.disposed = true
    for (const frame of Object.values(cache.frames)) releaseBitmap(frame.image)
  }
  byArt.delete(canonical)
}

export function sampleLegacyBossArtwork(canonical: HTMLImageElement, mob: Mob, clock: number, reduced: boolean): Frame | undefined {
  const cache = byArt.get(canonical)
  if (!cache || mob.type !== 'boss' || mob.bossArtId || mob.chapterBossId) return
  let stride = cache.stride.get(mob)
  if (!stride) { stride = createLegacyBossStride(mob, clock); cache.stride.set(mob, stride) }
  const pose = chooseLegacyBossPose(mob, measureLegacyBossStride(stride, mob, clock), reduced)
  if (!pose) return
  if (pose === 'fall' || pose === 'defeat') {
    // Freeze the set of decoded cels at the start. It may progress between
    // authored fall and settle, but never jumps to a later-decoded texture.
    let held = cache.defeat.get(mob)
    if (!held) {
      const fallback = cache.frames.idle ?? null
      held = { fall: cache.frames.fall ?? cache.frames.defeat ?? fallback,
        settled: cache.frames.defeat ?? cache.frames.fall ?? fallback }
      cache.defeat.set(mob, held)
    }
    return (pose === 'fall' ? held.fall : held.settled) ?? undefined
  }
  return cache.frames[pose] ?? cache.frames.idle
}

export function paintLegacyBossArtwork(ctx: Ctx2D, frame: Frame, mob: Mob): void {
  const r = frame.rect
  if (frame.pose === 'defeat' && mob.hp <= 0) {
    // Keep the grounded authored pose, then fade through the existing defeat window.
    ctx.globalAlpha *= Math.min(1, (mob.deathVisual ?? 0) / ((mob.deathVisualTotal ?? .7) * .45))
  }
  ctx.drawImage(frame.image, r.x, r.y, r.width, r.height)
}
