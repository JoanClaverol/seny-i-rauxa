import { defineConfig, type Plugin } from 'vite';

const STATIC = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'apple-touch-icon.png'];

/** Genera sw.js amb la llista exacta de fitxers del build, perquè el joc funcioni sense connexió. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = [...STATIC, ...Object.keys(bundle).filter((f) => f !== 'index.html')];
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const CACHE = 'seny-i-rauxa-${Date.now().toString(36)}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('seny-i-rauxa-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // La pàgina, de la xarxa si n'hi ha (així arriben les versions noves); la resta, de la memòria.
  if (e.request.mode === 'navigate') {
    // Amb cobertura molt dolenta no s'espera la xarxa: als 3 segons s'obre la versió desada.
    const saved = () => caches.match('./', { ignoreVary: true });
    const slow = new Promise((r) => setTimeout(r, 3000)).then(saved);
    const net = fetch(e.request);
    e.respondWith(Promise.race([net, slow.then((r) => r || net)]).catch(() => saved().then((r) => r || Response.error())));
  }
  else e.respondWith(caches.match(e.request, { ignoreVary: true }).then((r) => r || fetch(e.request)));
});
`,
      });
    },
  };
}

// Rutes relatives: el joc es pot penjar a l'arrel d'un domini o dins d'una carpeta.
export default defineConfig({ base: './', plugins: [serviceWorker()] });
