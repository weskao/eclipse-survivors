// Static checks on the built site (run after `pnpm build`): local-only assets, relative URLs, bundled BGM.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { checkEs5EditionAssets, es5VariantOutputIsAdmitted } from './check-es5-edition-assets.mjs'
import { checkEnemyReleaseArt } from './check-enemy-release-art.mjs'

const isEs5 = process.argv.includes('--es5-edition')
const dist = new URL(isEs5 ? '../dist-es5/' : '../dist/', import.meta.url)
assert.ok(existsSync(new URL('index.html', dist)), 'Built index missing: run the matching build first')
const html = readFileSync(new URL('index.html', dist), 'utf8')
assert.match(html, /<!doctype html>/i, 'index.html must be an HTML document')
assert.match(html, /<div id="app">/, 'Vue mount point is required')
assert.match(html, /<script type="module"[^>]+src="\.\/assets\/[^"]+\.js"/, 'game bundle must be a relative module script')
assert.doesNotMatch(html, /<(?:script|img|audio|source|link)\b[^>]+(?:src|href)\s*=\s*["'](?:https?:)?\/\//i,
  'release must not rely on third-party scripts/images/music')
assert.doesNotMatch(html, /<(?:script|img|audio|source|link)\b[^>]+(?:src|href)\s*=\s*["']\//i,
  'site must work at /eclipse-survivors/, not depend on root-absolute asset paths')

checkEnemyReleaseArt(dist)
checkEs5EditionAssets(dist, isEs5)
const files = readdirSync(new URL('assets/', dist))
// QA evidence stays in Git/DEV; neither root statics nor hashed imports may leak.
const releaseFiles = readdirSync(dist, { recursive: true }).map(file => file.replaceAll('\\', '/'))
// During the explicit hero migration only, allow the exact bytes of registered
// four-frame sources. Never allow an arbitrary review image by filename alone.
const heroRegistry = new URL('../src/game/render/es2/hero-candidate-atlas.ts', import.meta.url)
const registeredHeroClips = [...readFileSync(heroRegistry, 'utf8').matchAll(/^import \w+ from '(\.\.\/\.\.\/\.\.\/assets\/es2\/production\/heroes\/(?:shadowblade|spirit-summoner|crimson-paladin)\/candidates\/[^'\n]+\/[^'\n]+-4frames@3x\.webp)'$/gm)]
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const migrationHashes = new Set(registeredHeroClips.map(([, path]) => digest(new URL(path, heroRegistry))))
// Batch 91 is an exact optional provisional asset, absent before manual import.
const batch91 = new URL('../src/assets/es2/production/heroes/crimson-paladin/candidates/attack-sw-2026-11-30-batch-91/attack-sw-4frames@3x.webp', import.meta.url)
if (existsSync(batch91)) migrationHashes.add(digest(batch91))
const isHeroMigrationClip = file => /^assets\/(?:run|attack|special)-(?:east|south|se|sw|w|ne|nw|n)-4frames@3x(?:-[^/]+)?\.webp$/i.test(file)

for (const file of releaseFiles) {
  assert.ok(!/(?:^|\/)imgs(?:[1-9]|10)(?:-[^/]+)?\.(?:png|webp)$/i.test(file)
    && !/(?:^|\/)candidates(?:\/|$)/i.test(file)
    && !/(?:^|\/)(?:result-preview|art-review|build-lab)(?:\/|$)/i.test(file)
    && !/(?:^|\/)(?:hero-rig-atlas|shadowblade-(?:side|run)-stage)(?:-[^/]+)?\.webp$/i.test(file)
    // No native ES4 atlas is production-approved yet. This stays fail-closed
    // until a separate device-verified release changes the exact allowlist.
    && !/(?:^|\/)approved-native-rig-[^/]+\.webp$/i.test(file)
    && (!/(?:^|\/)(?:run|attack|special)-(?:east|south|se|sw|w|ne|nw|n)-4frames@3x(?:-[^/]+)?\.webp$/i.test(file)
      || (isHeroMigrationClip(file) && migrationHashes.has(digest(new URL(file, dist)))))
    && !/(?:^|\/)(?:shadowblade|spirit-summoner|crimson-paladin)-(?:run|attack|special)-[a-z]+-battle-a\d+[^/]*\.webp$/i.test(file),
    'QA-only asset must not ship: ' + file)
}
// Identity-mismatched ES3 dissolve sheets are gated on approval; native candidates replace them in play.
assert.ok(files.every(file => !/-death-dissolve@3x-.*\.webp$/.test(file)),
  'Blocked ES3 death-dissolve sheets must not ship until approved')
// Hashed imports flatten candidates/ paths, so match the provenance file names directly.
assert.ok(files.every(file => !/-death-candidate@3x-.*\.webp$/.test(file)),
  'Review-only faction death candidates must not ship')
assert.ok(files.every(file => es5VariantOutputIsAdmitted(file, dist, isEs5)),
  'Evolved faction art must match the exact ES5 edition manifest')
assert.ok(files.every(file => !/(?:^(?:dark-archer|necromancer|berserker|crystal-sentinel|phantom|fire-imp|plague-carrier|shield-guardian)-living(?:-candidate)?@3x|^(?:golem-idle-native-v1|bat-flight-native-v1)@3x)-.*\.webp$/.test(file)),
  'Review-only native living enemies must not ship')
assert.ok(files.every(file => !/^frost-wraith-6poses-3x2-master-1536x1024(?:-[^/]+)?\.png$/i.test(file)),
  'The original Frost Wraith PNG is archival; the runtime uses lossless WebP')
assert.ok(files.every(file => !/-(?:preferred-source|generated-original|latest-authored-\d+px-animated)-[^/]*\.(?:png|webp)$/.test(file)),
  'Source-only provenance and review-only art must not ship')
assert.ok(files.every(file => !file.includes('-QA-PENDING')),
  'Unapproved boss QA candidate images must not ship in the production bundle')
assert.ok(files.every(file => !/^(?:infernal-titan-keyframe-candidates-3x2|idle-stance-[a-d]|windup-key-a|stride-key-[a-d]|ground-slam-key-[ab]|ground-slam-retract-key-a|crouch-key-b|core-dimming-key-b|rubble-key-c|forward-punch-key-a|recoil-key-[ab]|overload-key-a|phase-2-awakening-key-a|collapse-key-a|shadow-orb-windup-key-[ab]|shadow-fan-release-key-[ab]|glide-east-key-[ab]|fallen-key-a|ice-fan-windup-key-a|staff-lower-key-[abc]|eclipse-hover-key-a|ice-fan-release-key-a|light-ring-windup-key-a|shadow-fan-recover-key-a|phase-3-awakening-key-a|light-ring-release-key-a|dissolve-key-a|hover-key-a|seraph-hurt-key-a|awakening-key-a|shatter-collapse-key-a|seraph-recover-key-a|seraph-eclipse-idle-key-a|seraph-ascension-key-a|frost-glide-key-a|frost-crystal-awakening-key-a|abyss-phase2-awakening-key-[ab]|titan-slam-recovery-study-a|titan-stride-transition-study-a|abyss-phase2-orb-cast-study-a|abyss-phase2-orb-awakening-study-c|seraph-phase2-cast-study-a|seraph-phase2-awakening-study-a|frost-phase2-glide-study-a|frost-phase2-awakening-study-a|titan-phase2-stride-study-a|titan-phase2-slam-recovery-study-a|frost-phase2-hurt-study-[ab])-.*\.webp$/.test(file)),
  'Native boss keyframe candidates must stay out of the production bundle')
const js = files.filter(f => f.endsWith('.js')).map(f => readFileSync(new URL(`assets/${f}`, dist), 'utf8')).join('\n')
const css = files.filter(f => f.endsWith('.css')).map(f => readFileSync(new URL(`assets/${f}`, dist), 'utf8')).join('\n')
for (const marker of ['data-es2-c104-gallery', 'data-es2-world-enemy', 'data-es2-world-boss',
  'data-es2-world-biome', 'data-es2-world-ui', 'Content pack developer showcase', 'data-result-preview-replay', 'data-es2-ui-art-category', 'data-build-lab-controls', 'data-hero-trial-preview', 'es4HeroRigQa',
  'es4BossFramingQa', 'data-es4-boss-rig-wide', 'es5Variants', 'es4PixiSceneQa', 'sceneFallbacks', 'es4PixiPerfQa', 'readPhoneSceneCounters', 'pixiComparison',
  'es4PhonePerfQa', 'livingArtSubmitted', 'setPhoneArtObserver']) {
  if (isEs5 && ['data-build-lab-controls', 'data-hero-trial-preview'].includes(marker)) continue
  assert.ok(!js.includes(marker), 'QA-only UI must not ship: ' + marker)
}
assert.ok(!css.includes('.es2-c104-source-gallery') && !css.includes('.es2-world-art-grid') && !css.includes('.content-showcase'),
  'QA-only styles must not ship')
const mp3 = files.find(f => /^bgm-.*\.mp3$/.test(f))
assert.ok(mp3, 'background music must ship as a local mp3 file')
assert.ok(js.includes(mp3), 'the game bundle must reference the bundled mp3')
for (const art of ['knight', 'ranger', 'wizard', 'slime', 'bat', 'goblin', 'golem', 'boss', 'ground', 'courtyard']) {
  assert.ok(files.some(f => f.startsWith(`${art}-`) && f.endsWith('.webp')), `${art} art must be bundled locally`)
}
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
// esbuild may emit the define as "x", 'x' or `x`.
assert.ok(['"', "'", '`'].some(q => js.includes(q + version + q)), `game bundle must carry version ${version} (stale dist/ or broken define)`)
assert.doesNotMatch(js, /\bimport\s*\(\s*["']https?:|from\s*["']https?:/, 'no remote module imports')
assert.doesNotMatch(css, /url\(\s*["']?(?:https?:)?\/\//, 'no remote CSS assets (fonts/images)')
assert.ok(existsSync(new URL('manifest.webmanifest', dist)), 'manifest must ship with the site')
assert.ok(existsSync(new URL('assets/icon-192.png', dist)), 'manifest icons must ship with the site')
// Every local <link href> and the linked manifest's icon srcs must resolve inside dist/.
for (const [, href] of html.matchAll(/<link\b[^>]*\bhref="(?!https?:)([^"?#]+)/g)) {
  assert.ok(existsSync(new URL(href, dist)), `linked file ${href} is missing from dist/`)
}
const manifestHref = html.match(/<link\b[^>]*\brel="manifest"[^>]*\bhref="([^"]+)"/)?.[1]
assert.ok(manifestHref, 'index.html must link the web manifest')
// Verify the installed and browser icon variants are opaque PNGs of the expected dimensions,
// and the build copies the exact approved source/derivative assets.
for (const [name, size] of [['favicon-32.png', 32], ['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512]]) {
  const target = new URL(`assets/${name}`, dist)
  assert.ok(existsSync(target), `missing install icon: ${name}`)
  const bytes = readFileSync(target)
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `invalid PNG: ${name}`)
  assert.equal(bytes.readUInt32BE(16), size, `wrong icon width: ${name}`)
  assert.equal(bytes.readUInt32BE(20), size, `wrong icon height: ${name}`)
  assert.equal(bytes[25], 2, `icon must be opaque RGB: ${name}`)
  assert.equal(digest(target), digest(new URL(`../assets/${name}`, import.meta.url)), `stale built icon: ${name}`)
}
const manifestUrl = new URL(manifestHref, dist)
for (const { src } of JSON.parse(readFileSync(manifestUrl, 'utf8')).icons) {
  assert.ok(existsSync(new URL(src, manifestUrl)), `manifest icon ${src} does not resolve next to ${manifestHref}`)
}
// Ensure the emitted cache allowlist really covers the production Hall art.
const hallWorker = readFileSync(new URL('hall-image-cache.js', dist), 'utf8')
const hallCacheFiles = JSON.parse(hallWorker.match(/^const assetFiles = (\[.*\]);$/m)?.[1] ?? '[]')
const hallCatalog = JSON.parse(readFileSync(new URL('../src/game/balance/hall-talents.json', import.meta.url), 'utf8')).talents
assert.equal(new Set(hallCacheFiles).size, hallCacheFiles.length, 'duplicate cache URL')
assert.ok(hallCacheFiles.every(path => /^assets\/[^/]+\.webp$/.test(path) && existsSync(new URL(path, dist))), 'cache must contain only emitted local WebP')
const expectedHall = hallCatalog.map(node => node.id)
const expectedLegacy = ['damage', 'maxhp', 'orb', 'magnet', 'blaze', 'shield', 'multi', 'bolt']
const isHashedIcon = (path, id) => path.startsWith('assets/' + id + '@3x-') && path.endsWith('.webp')
for (const id of expectedLegacy) assert.ok(hallCacheFiles.some(path => isHashedIcon(path, id)), 'missing cached legacy skill: ' + id)
const emittedHall = expectedHall.filter(id => files.some(file => isHashedIcon('assets/' + file, id)))
// A deliberately disabled release may tree-shake the complete ES4 view.
assert.ok(emittedHall.length === 0 || emittedHall.length === 72, 'partial ES4 art bundle')
for (const id of emittedHall) assert.ok(hallCacheFiles.some(path => isHashedIcon(path, id)), 'missing cached Hall skill: ' + id)
console.log('Hall image cache allowlist: ' + hallCacheFiles.length + ' emitted stills')
console.log('Release checks passed: relative module entry, version label, local art + mp3, no remote URLs, manifest + icons.')
