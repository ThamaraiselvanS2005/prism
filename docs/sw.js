// Generated cache ID. Run node scripts/sync-pwa.mjs after changing the shell.
const version = '621702a95c6be710'
const scope = self.registration.scope
const prefix = 'prism-checkout:' + scope + ':'
const cacheName = prefix + version
const files = [
  'index.html', 'manifest.webmanifest', 'icons/prism-180.png',
  'icons/prism-192.png', 'icons/prism-512.png',
].map(path => new URL(path, scope).href)

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(files.map(url => new Request(url, { cache: 'reload' })))
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName)
      .map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  url.hash = ''
  const page = request.mode === 'navigate' &&
    (url.href === scope || url.href === files[0])
  if (!page && !files.slice(1).includes(url.href)) return
  event.respondWith((async () => {
    const cached = await caches.match(page ? files[0] : url.href, { cacheName })
    return cached || fetch(request)
  })())
})
