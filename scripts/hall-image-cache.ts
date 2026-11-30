// Build the allowlist from emitted, content-hashed stills only. Runtime URLs
// are relative to this deployment, including GitHub Pages project subpaths.
export function hallImageCacheFiles(bundle: Record<string, { type: string; fileName: string; originalFileNames?: readonly string[] }>): string[] {
  return [...new Set(Object.values(bundle).filter(asset => asset.type === 'asset' &&
    asset.fileName.endsWith('.webp') && asset.originalFileNames?.some(name =>
      /(?:^|\/)(?:src\/assets\/es4\/hall|assets\/skill-icons)\/[^/]+@3x\.webp$/.test(name.replaceAll('\\', '/'))))
    .map(asset => asset.fileName))].sort()
}

export function hallImageCacheSource(files: readonly string[]): string {
  return `const assetFiles = ${JSON.stringify(files)};
const scope = self.registration.scope;
const urls = new Set(assetFiles.map(path => new URL(path, scope).href));
const cacheName = 'eclipse-survivors-hall-images-v1:' + scope;
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  try {
    const cache = await caches.open(cacheName);
    for (const request of await cache.keys()) {
      if (!urls.has(request.url)) await cache.delete(request);
    }
  } catch { /* Storage is optional; native loading still works. */ }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !urls.has(request.url)) return;
  event.respondWith((async () => {
    let cache;
    try {
      cache = await caches.open(cacheName);
      const cached = await cache.match(request);
      if (cached) return cached;
    } catch { /* Use the network when storage is unavailable. */ }
    const response = await fetch(request);
    if (cache && response.ok && response.headers.get('Content-Type')?.split(';')[0].trim() === 'image/webp') {
      try { await cache.put(request, response.clone()); } catch { /* Quota or storage denied. */ }
    }
    return response;
  })());
});\n`
}
