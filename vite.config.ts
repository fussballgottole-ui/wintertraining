import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';

/**
 * Erzeugt beim Build einen kleinen Service Worker (sw.js), der alle
 * gebauten Dateien vorab speichert. So läuft die App auch offline.
 */
function serviceWorker(): Plugin {
  const publicFiles = [
    'manifest.webmanifest',
    'icon.svg',
    'icon-192.png',
    'icon-512.png',
    'apple-touch-icon.png',
  ];
  return {
    name: 'wintertraining-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = ['./', 'index.html', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...publicFiles];
      const version = createHash('sha256').update(files.join('|')).digest('hex').slice(0, 10);
      const source = `// Automatisch erzeugt (vite.config.ts)
const CACHE = 'wintertraining-${version}';
const ASSETS = ${JSON.stringify(files)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('wintertraining-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./')));
    return;
  }
  event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  // Relative Pfade: funktioniert lokal und unter https://<name>.github.io/<repo>/
  base: './',
  plugins: [react(), serviceWorker()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
  },
});
