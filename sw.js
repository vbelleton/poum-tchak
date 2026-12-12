/* Poum Tchak : cache hors ligne.
   Les fichiers de l'appli sont gardés dès la première visite ; les polices et
   le reste sont gardés au fil des chargements. Une nouvelle version remplace
   l'ancienne au lancement suivant. */
const V = 'poum-tchak-v49';
/* Les chants libres (8 Mo) ont leur propre cache : une mise à jour de l'appli ne les fait pas retélécharger. */
const CH = 'poum-tchak-chants';
const CORE = ['./', './index.html', './app.css', './app.js', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(V)
      .then(c => Promise.allSettled(CORE.map(u => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== V && k !== CH).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* La page demande de garder à l'avance les chants libres et le mode VR, quand le réseau est bon. */
self.addEventListener('message', e => {
  const d = e.data;
  if (!d || d.type !== 'precache' || !Array.isArray(d.urls)) return;
  e.waitUntil((async () => {
    for (const u of d.urls) {
      try {
        const url = new URL(u, self.registration.scope);
        if (url.origin !== location.origin) continue;
        const cache = await caches.open(/\/chants\//.test(url.pathname) ? CH : V);
        if (await cache.match(url.href)) continue;
        const r = await fetch(url.href);
        if (r && r.ok) await cache.put(url.href, r);
      } catch (err) { /* réseau perdu : on réessaiera au prochain lancement */ }
    }
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // La page elle-même : le réseau d'abord, pour voir les mises à jour tout de suite.
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(V);
      try {
        const net = await fetch(req);
        // seule la page principale est gardée hors ligne (pas la version de comparaison stable/)
        const scope = new URL(self.registration.scope).pathname;
        const path = url.pathname.replace(/index\.html$/, '');
        if (net && net.ok && path === scope) cache.put('./index.html', net.clone());
        return net;
      } catch (err) {
        return (await cache.match('./index.html')) || (await cache.match('./')) ||
          new Response('Hors ligne.', { status: 504, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  // Les scripts et la feuille de style de l'appli (le mode VR et three.js) vont avec la page : le réseau d'abord, comme elle,
  // sinon une nouvelle page tournerait avec l'ancien script gardé en cache. Hors ligne : la copie gardée.
  if (url.origin === location.origin && /\.(m?js|css)$/.test(url.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(V);
      try {
        const net = await fetch(req, { cache: 'no-cache' });
        if (net && net.ok) cache.put(req, net.clone());
        return net;
      } catch (err) {
        return (await cache.match(req)) || new Response('', { status: 504 });
      }
    })());
    return;
  }

  // Les chants libres : le cache d'abord, sans rien retélécharger (le réseau du train est trop instable).
  if (url.origin === location.origin && /\/chants\/[^/]+\.poumtchak$/.test(url.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(CH);
      const hit = await cache.match(url.href);
      if (hit) return hit;
      const resp = await fetch(req);
      if (resp && resp.ok) cache.put(url.href, resp.clone());
      return resp;
    })());
    return;
  }

  // Le reste (polices, icônes) : le cache d'abord, rafraîchi en arrière-plan.
  e.respondWith((async () => {
    const cache = await caches.open(V);
    const hit = await cache.match(req, { ignoreSearch: false });
    const net = fetch(req).then(resp => {
      if (resp && (resp.ok || resp.type === 'opaque')) cache.put(req, resp.clone());
      return resp;
    }).catch(() => null);
    if (hit) return hit;
    const resp = await net;
    return resp || new Response('', { status: 504 });
  })());
});
