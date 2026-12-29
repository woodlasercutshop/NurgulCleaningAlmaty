// Старый адрес. Этот файл убирает старое приложение: его кэш и его фоновую программу. Чужие кэши остаются.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('nurgul-cleaning-almaty-')) await caches.delete(k);
  await self.clients.claim(); const l = await self.clients.matchAll({ type: 'window' });
  await self.registration.unregister(); for (const c of l) c.navigate(c.url).catch(() => {});
})()));
