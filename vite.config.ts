import { cpSync, readFileSync, existsSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import type { Plugin } from 'vite'
import { hallImageCacheFiles, hallImageCacheSource } from './scripts/hall-image-cache'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// Ship root web statics, but keep raw art boards and review-only candidates in Git/DEV.
const copyRootStatics = (): Plugin => {
  let root = ''
  let outDir = ''
  return {
    name: 'copy-root-statics',
    apply: 'build',
    configResolved(config) {
      root = config.root
      outDir = resolve(config.root, config.build.outDir)
    },
    // writeBundle (not closeBundle) only runs after a successful write.
    writeBundle() {
      cpSync(resolve(root, 'manifest.webmanifest'), resolve(outDir, 'manifest.webmanifest'))
      const sourceAssets = resolve(root, 'assets')
      cpSync(sourceAssets, resolve(outDir, 'assets'), {
        recursive: true,
        filter: source => {
          const path = relative(sourceAssets, source).replaceAll('\\', '/')
          return !/^images\/imgs(?:[1-9]|10)\.(?:png|webp)$/i.test(path)
            && !/(?:^|\/)candidates(?:\/|$)/i.test(path)
        },
      })
    },
  }
}

// Keep the candidate package isolated until the measured release gate passes.
// The stub preserves frozen-lockfile installs and production builds without PixiJS.
const knightPixi = (): Plugin => {
  const virtualId = String.fromCharCode(0) + 'virtual:knight-pixi'
  let dev = false
  return {
    name: 'knight-pixi-candidate',
    configResolved(config) { dev = config.command === 'serve' && config.mode !== 'test' },
    resolveId(id) { if (id === 'virtual:knight-pixi') return virtualId },
    load(id) {
      if (id !== virtualId) return
      if (!dev || !existsSync(new URL('./experiments/pixijs-knight/node_modules/pixi.js/package.json', import.meta.url)))
        return 'export async function createKnightPixi() { return null }'
      return 'export { createKnightPixi } from "/experiments/pixijs-knight/live.mjs"'
    },
  }
}

// `make dev embers=N`: rewrite the guest v3 save's wallet before the app boots. Dev server only,
// so no build ever contains it. Unlocked playtests use a memory save (see dev-unlocked.ts) instead.
// Signed-in accounts keep their cloud wallet; this only targets the guest save.
const devEmbers = (): Plugin => {
  const raw = process.env.VITE_ES2_EMBERS
  return {
    name: 'dev-embers',
    apply: (_, { command }) => command === 'serve' && raw !== undefined,
    configResolved() {
      if (!/^\d+$/.test(raw!) || !Number.isSafeInteger(Number(raw)))
        throw new Error(`embers=${raw} must be a non-negative integer up to ${Number.MAX_SAFE_INTEGER}`)
    },
    transformIndexHtml: () => process.env.VITE_ES2_UNLOCKED === '1' ? [] : [{
      tag: 'script', attrs: { type: 'module' }, injectTo: 'head', children: `
import { createMetaProgressionStore, META_V3_HEAD_KEY, META_V3_SLOT_KEYS } from '/src/game/content/meta/store.ts'
import { cloudRuntime } from '/src/cloud/cloud-runtime.ts'
import { accountStorage } from '/src/cloud/account-storage.ts'
const embers = ${Number(raw)}
// Mirrors engine.ts scopedStorage(null): emulator guests are namespaced, otherwise plain localStorage.
const runtime = cloudRuntime()
const storage = runtime.mode === 'emulator'
  ? accountStorage(localStorage, 'guest', 'emulator.' + runtime.projectId + '.guest') : localStorage
const current = createMetaProgressionStore(storage).get()
if (current.status !== 'ready' || !current.state) console.warn('[dev] save is blocked; Twilight Embers unchanged')
else if (current.state.embers !== embers) {
  // Same two-slot commit as store.ts: write the inactive slot, then flip the head.
  const slot = JSON.parse(storage.getItem(META_V3_HEAD_KEY) ?? 'null')?.slot === 'a' ? 'b' : 'a'
  const revision = current.revision + 1
  storage.setItem(META_V3_SLOT_KEYS[slot], JSON.stringify({
    schema: 'eclipse-survivors.meta.v3', revision, state: { ...current.state, embers },
    legacyProfile: current.legacyProfile,
  }))
  storage.setItem(META_V3_HEAD_KEY, JSON.stringify({ version: 3, slot, revision }))
  console.info('[dev] Twilight Embers set to', embers)
}`,
    }],
  }
}

// A narrowly scoped cache worker, emitted only for production builds.
const emitHallImageCache = (): Plugin => ({
  name: 'hall-image-cache',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    this.emitFile({ type: 'asset', fileName: 'hall-image-cache.js', source: hallImageCacheSource(hallImageCacheFiles(bundle)) })
  },
})

export default defineConfig({
  base: './',
  plugins: [vue(), copyRootStatics(), knightPixi(), devEmbers(), emitHallImageCache()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { assetsInlineLimit: 0 },
  test: { environment: 'jsdom', setupFiles: ['./src/test-setup.ts'], include: ['src/**/*.test.ts', 'tests/**/*.test.ts'] },
})
