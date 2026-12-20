const CACHE_NAME = 'ginnas-cache-v8';
const PRE_CACHE = [
  '/',
  '/index.html',
  '/caixa/index.html',
  '/gestao/index.html',
  '/manifest.json',
  '/manifest-caixa.json',
  '/manifest-gestao.json',
  '/favicon.svg',
  '/images/pwa-icon-192.png',
  '/images/pwa-icon-512.png',
  '/apple-touch-icon.png',
];

// Instalação: pré-cache tolerante a falhas individuais (forçando busca fresca)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        PRE_CACHE.map((url) =>
          fetch(url, { cache: 'reload' }).then((res) => {
            if (res && res.ok) {
              return cache.put(url, res);
            }
            return undefined;
          })
        )
      );
    })
  );
  self.skipWaiting();
});

// Ativação: limpa caches antigos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return undefined;
        })
      );
    })
  );
  self.clients.claim();
});

// Interceptação de requisições (Network-First com Fallback de Cache)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Evita cachear hot-reload do Vite em ambiente de desenvolvimento
  if (
    url.pathname.includes('/@vite/') ||
    url.pathname.includes('/@react-refresh') ||
    url.pathname.includes('socket.io') ||
    url.pathname.includes('hot-update')
  ) {
    return;
  }

  // Apenas requisições da própria origem
  if (url.origin !== self.location.origin) {
    return;
  }

  const acceptHeader = event.request.headers.get('accept') || '';
  const isHtmlNavigation =
    event.request.mode === 'navigate' || acceptHeader.includes('text/html');
  const networkRequest = isHtmlNavigation
    ? fetch(event.request, { cache: 'no-cache' })
    : fetch(event.request);

  event.respondWith(
    networkRequest
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const cacheCopy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, cacheCopy);
          });
        }
        return networkResponse;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(event.request);
        if (cachedResponse) {
          return cachedResponse;
        }

        if (acceptHeader.includes('text/html')) {
          const fallbackUrl = url.pathname.startsWith('/gestao')
            ? '/gestao/index.html'
            : url.pathname.startsWith('/caixa')
              ? '/caixa/index.html'
              : '/index.html';
          const fallbackPage = await caches.match(fallbackUrl);
          if (fallbackPage) {
            return fallbackPage;
          }
        }

        return new Response('Sem conexão no momento.', {
          status: 503,
          statusText: 'Offline',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      })
  );
});
