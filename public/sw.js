const scope = new URL(self.registration.scope);
const build = self.__TOCAITO_SHELL__ || { version: 'development', assets: [] };
const prefix = 'nfc-tag-manager:' + scope.pathname + ':';
const cacheName = prefix + build.version;
const shell = new Set(['./', './index.html', ...build.assets].map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(cacheName);
        await cache.addAll([...shell]);
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        // Only the old root installation used unscoped names.
        const stale = keys.filter(key =>
            (key.startsWith(prefix) && key !== cacheName) ||
            (scope.pathname === '/' && /^nfc-tag-manager-v[12]$/.test(key)));
        await Promise.all(stale.map(key => caches.delete(key)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (request.mode === 'navigate') url.search = '';
    url.hash = '';
    // Never intercept API requests, other applications or user data.
    if (!shell.has(url.href)) return;
    event.respondWith(fetch(request).catch(async () => {
        const cache = await caches.open(cacheName);
        return (await cache.match(url.href)) || Response.error();
    }));
});
