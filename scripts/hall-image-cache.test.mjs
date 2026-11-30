import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { hallImageCacheFiles, hallImageCacheSource } from './hall-image-cache.ts'

const scope = 'https://example.test/eclipse-survivors/'
const oldIcon = 'assets/offense-edge@3x-old.webp'
const current = 'assets/offense-edge@3x-new.webp'
const legacy = 'assets/damage@3x-stable.webp'
const url = path => new URL(path, scope).href

function worker(files, stored = new Map(), unavailable = false) {
  const listeners = new Map(), requests = []
  const cache = {
    async match(request) { return stored.get(request.url)?.clone() },
    async put(request, response) { stored.set(request.url, response) },
    async keys() { return [...stored.keys()].map(path => new Request(path)) },
    async delete(request) { return stored.delete(request.url) },
  }
  let claimed = false
  runInNewContext(hallImageCacheSource(files), {
    URL, self: { registration: { scope }, addEventListener: (type, fn) => listeners.set(type, fn),
      skipWaiting: async () => {}, clients: { claim: async () => { claimed = true } } },
    caches: { open: async () => { if (unavailable) throw Error('disabled'); return cache } },
    fetch: async request => {
      requests.push(request.url)
      return new Response(request.url, { status: request.url.includes('missing') ? 404 : 200, headers: { 'Content-Type': 'image/webp' } })
    },
  })
  return {
    requests, stored,
    async activate() { let result; listeners.get('activate')?.({ waitUntil: p => { result = p } }); await result; return claimed },
    request(path, method = 'GET') { let result; listeners.get('fetch')?.({ request: new Request(url(path), { method }), respondWith: p => { result = p } }); return result },
  }
}

test('selects only emitted WebP skill icons, excluding unrelated and animated assets', () => {
  const asset = (fileName, originalFileNames) => ({ type: 'asset', fileName, originalFileNames })
  assert.deepEqual(hallImageCacheFiles({
    hall: asset(current, ['src/assets/es4/hall/offense-edge@3x.webp']),
    legacy: asset(legacy, ['assets/skill-icons/damage@3x.webp']),
    animated: asset('assets/animated.webp', ['assets/skill-icons/damage@3x-animated.webp']),
    unrelated: asset('assets/hero.webp', ['src/assets/es2/production/heroes/knight@3x.webp']),
    chunk: { type: 'chunk', fileName: 'assets/app.js' },
  }), [legacy, current].sort())
})

test('cache-first survives reopening and invalidates only a changed image URL', async () => {
  const first = worker([oldIcon, legacy])
  assert.equal(await first.activate(), true)
  assert.equal(await (await first.request(oldIcon)).text(), url(oldIcon))
  await (await first.request(legacy)).text()
  await (await first.request(oldIcon)).text()
  assert.deepEqual(first.requests, [url(oldIcon), url(legacy)])
  const reopened = worker([oldIcon, legacy], first.stored)
  await (await reopened.request(oldIcon)).text()
  assert.deepEqual(reopened.requests, [])
  const updated = worker([current, legacy], first.stored)
  assert.equal(await updated.activate(), true)
  assert.equal(updated.stored.has(url(oldIcon)), false)
  await (await updated.request(legacy)).text()
  await (await updated.request(current)).text()
  assert.deepEqual(updated.requests, [url(current)])
})

test('does not intercept non-icon, cross-origin, non-GET or changed-query requests; never caches a failed response', async () => {
  const missing = 'assets/missing@3x-hash.webp'
  const w = worker([current, missing])
  for (const [path, method] of [['index.html', 'GET'], ['assets/app.js', 'GET'], ['https://other.test/assets/offense-edge@3x-new.webp', 'GET'], [current, 'POST'], [current + '?other=1', 'GET']]) assert.equal(w.request(path, method), undefined)
  assert.equal((await w.request(missing)).status, 404)
  assert.equal(w.stored.size, 0)
  await w.request(missing)
  assert.equal(w.requests.length, 2)
})

test('falls back to native network when Cache Storage is unavailable', async () => {
  const w = worker([current], new Map(), true)
  assert.equal(await w.activate(), true)
  assert.equal(await (await w.request(current)).text(), url(current))
  assert.deepEqual(w.requests, [url(current)])
})
