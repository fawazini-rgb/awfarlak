// Price-drop notifications (fixed rule 6). Only shows them and opens the product: no caching and no fetch handling,
// so it never changes how any page on this site loads.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* shown with the default words */ }
  e.waitUntil(self.registration.showNotification(m.title || 'نزل سعر منتج تتابعه', {
    body: m.body || '', tag: m.tag, lang: 'ar', dir: 'rtl', icon: '/icons/icon-180.png', data: { url: m.url || '/?dept=favs' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', self.location.origin).href;
  e.waitUntil(self.clients.openWindow(url));
});
