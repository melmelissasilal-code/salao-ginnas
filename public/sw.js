const CACHE_NAME = 'ginnas-cache-v4';
const PRE_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/manifest-caixa.json',
  '/favicon.svg',
  '/icons.svg',
  '/images/pwa-icon-192.png',
  '/images/pwa-icon-512.png',
  '/apple-touch-icon.png'
];

// Instalação: Cacheia os arquivos estáticos iniciais
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Pre-caching App Shell');
      return cache.addAll(PRE_CACHE);
    })
  );
  self.skipWaiting();
});

// Ativação: Limpa caches antigos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[Service Worker] Removing old cache:', key);
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Interceptação de requisições (Network-First com Fallback de Cache)
self.addEventListener('fetch', (event) => {
  // Apenas cacheia requisições do tipo GET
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

  // Evita cachear requisições externas críticas (como mapas do Google ou APIs do WhatsApp)
  if (!url.origin.includes(self.location.origin)) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        // Se a resposta for válida, coloca uma cópia no cache
        if (networkResponse && networkResponse.status === 200) {
          const cacheCopy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, cacheCopy);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        // Se a rede falhar, busca do cache
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          // Se for uma requisição de página HTML, retorna o fallback apropriado
          if (event.request.headers.get('accept') && event.request.headers.get('accept').includes('text/html')) {
            if (url.pathname.startsWith('/caixa')) {
              return caches.match('/caixa/index.html');
            }
            return caches.match('/index.html');
          }
        });
      })
  );
});
