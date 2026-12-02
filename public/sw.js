const CACHE_NAME = 'hadir-static-v1';
const OFFLINE_PAGE = '/offline.html';
const STATIC_ASSETS = [
    OFFLINE_PAGE,
    '/manifest.webmanifest',
    '/favicon.svg',
    '/hadir-icon-192.png',
    '/hadir-icon-512.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)));
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => Promise.all(
            keys.filter((key) => key.startsWith('hadir-static-') && key !== CACHE_NAME)
                .map((key) => caches.delete(key)),
        )).then(() => self.clients.claim()),
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);

    if (request.method !== 'GET' || url.origin !== self.location.origin) return;
    if (url.pathname.includes('/api/') || request.headers.has('X-Inertia')) return;

    if (request.mode === 'navigate') {
        event.respondWith(fetch(request).catch(async () => (
            await caches.match(OFFLINE_PAGE)
                || new Response('Kamu sedang offline.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
        )));
        return;
    }

    if (!/\.(?:css|js|png|svg|ico|woff2?)$/i.test(url.pathname)) return;

    event.respondWith((async () => {
        const cached = await caches.match(request);
        const update = fetch(request).then((response) => {
            if (response.ok && response.type === 'basic') {
                void caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
            }

            return response;
        });

        return cached || update;
    })());
});

self.addEventListener('push', (event) => {
    let payload = {};

    try {
        payload = event.data ? event.data.json() : {};
    } catch {
        payload = { body: event.data?.text() || 'Ada pembaruan di HADIR.' };
    }

    const title = typeof payload.title === 'string' ? payload.title : 'HADIR';
    const options = {
        body: typeof payload.body === 'string' ? payload.body : 'Ada pembaruan di HADIR.',
        icon: '/hadir-icon-192.png',
        badge: '/hadir-icon-192.png',
        data: { url: typeof payload.url === 'string' ? payload.url : '/' },
        renotify: false,
        tag: 'hadir-update',
    };

    event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const target = new URL(event.notification.data?.url || '/', self.location.origin);
    if (target.origin !== self.location.origin) return;

    event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        const openClient = clients.find((client) => new URL(client.url).origin === self.location.origin);
        if (openClient) {
            void openClient.navigate(target.href);
            return openClient.focus();
        }

        return self.clients.openWindow(target.href);
    }));
});
