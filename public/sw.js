// Кешує лише файли застосунку. Дані користувача сюди не потрапляють:
// запити до Supabase йдуть на інший домен і не перехоплюються.
const CACHE = 'app-v1'
// Сервер може додати "Vary: Origin", і тоді збережений файл не знайшовся б офлайн
const ANY_VARY = { ignoreVary: true }

async function cachePage(response) {
  const cache = await caches.open(CACHE)
  const html = await response.clone().text()
  const files = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1])
  // Спершу файли, потім сторінка: збережена сторінка завжди має все потрібне
  await cache.addAll(files)
  await cache.put('./', response)
  // Файли зі старих версій більше не потрібні
  const keep = new Set(['./', ...files].map((f) => new URL(f, self.registration.scope).href))
  for (const request of await cache.keys()) if (!keep.has(request.url)) await cache.delete(request)
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    fetch('./', { cache: 'no-cache' })
      .then((response) => {
        if (!response.ok) throw new Error('page unavailable')
        return cachePage(response)
      })
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  const { title, body, tag } = event.data.json()
  event.waitUntil(
    self.registration.showNotification(title, { body, tag, renotify: true, icon: 'icon-192.png', lang: 'uk' }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((windows) => {
      const open = windows.find((w) => w.url.startsWith(self.registration.scope))
      return open ? open.focus() : self.clients.openWindow('./')
    }),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    // Інші сторінки (privacy.html) не мають замінити збережений застосунок
    if (url.pathname !== new URL(self.registration.scope).pathname) return
    // Спершу мережа, щоб оновлення приходили одразу; без інтернету - збережена копія
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) event.waitUntil(cachePage(response.clone()).catch(() => {}))
          return response
        })
        .catch(async () => (await caches.match('./', ANY_VARY)) ?? Response.error()),
    )
    return
  }

  event.respondWith(caches.match(request, ANY_VARY).then((hit) => hit ?? fetch(request)))
})
