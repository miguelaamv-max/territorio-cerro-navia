// Guarda la app en el teléfono para que abra sin internet. Versión f58fb0e0f012.
const CACHE = 'territorio-f58fb0e0f012'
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

// Las letras: la copia si hay; si no, la red, pero sin esperar más de 3 segundos. Con la red colgada (wifi sin
// internet) y sin letras guardadas, la hoja de letras frenaba el arranque: así la app abre con la letra del sistema.
// La hoja de letras ya guardada no se reemplaza: así siempre apunta a archivos de letra que se guardaron junto con ella
// (Google puede cambiar sus direcciones, y sin red la hoja nueva apuntaría a una letra que no está).
function fuente(e) {
  const red = fetch(e.request).then(async (r) => {
    const c = await caches.open(FUENTES)
    const hoja = new URL(e.request.url).hostname === 'fonts.googleapis.com'
    if ((r.ok || r.type === 'opaque') && !(hoja && (await c.match(e.request)))) await c.put(e.request, r.clone())
    return r
  })
  e.waitUntil(red.catch(() => {}))
  const plazo = new Promise((listo) => setTimeout(() => listo(new Response('', { status: 504, statusText: 'Sin red' })), 3000))
  return caches.open(FUENTES).then((c) => c.match(e.request)).then((copia) => copia || Promise.race([red, plazo]))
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
