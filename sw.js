// Guarda la app en el teléfono para que abra sin internet. Versión ac6908b5d56c.
const CACHE = 'territorio-ac6908b5d56c'
const FUENTES = 'territorio-fuentes'
const ARCHIVOS = ['./', './mapa-cerro-navia.html', './manifest.webmanifest', './icono-180.png', './icono-192.png', './icono-512.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((claves) => Promise.all(claves.filter((k) => k.startsWith('territorio-') && k !== CACHE && k !== FUENTES).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()))
})

function app(e) {
  // Pregunta siempre al servidor (GitHub Pages deja la página 10 minutos en la caché normal): un arreglo
  // publicado llega en la siguiente apertura con internet.
  const red = fetch(e.request.url, { cache: 'no-cache' }).then(async (r) => {
    if (!r.ok || r.redirected) throw new Error('respuesta ' + r.status)
    await (await caches.open(CACHE)).put('./', r.clone())
    return r
  })
  e.waitUntil(red.catch(() => {}))
  return caches.open(CACHE).then((c) => c.match('./')).then((copia) => {
    if (!copia) return red
    return Promise.race([red.catch(() => copia), new Promise((listo) => setTimeout(() => listo(copia), 3000))])
  })
}

function archivo(req) {
  return caches.match(req, { ignoreSearch: true }).then((copia) => copia || fetch(req))
}

function fuente(e) {
  const red = fetch(e.request).then(async (r) => {
    if (r.ok || r.type === 'opaque') await (await caches.open(FUENTES)).put(e.request, r.clone())
    return r
  })
  e.waitUntil(red.catch(() => {}))
  return caches.open(FUENTES).then((c) => c.match(e.request)).then((copia) => copia || red)
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin === location.origin) {
    if (url.origin + url.pathname === self.registration.scope || url.pathname.endsWith('/index.html')) e.respondWith(app(e))
    else e.respondWith(archivo(req))
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(fuente(e))
  }
})
