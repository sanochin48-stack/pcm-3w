/* PCMアプリ 通知の受け口（全員共通） */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  const title = d.title || "PCMアプリ";
  const body = d.body || "今日の一文が出ています。";
  e.waitUntil(Promise.all([
    self.registration.showNotification(title, { body, icon: "icon-192.png", badge: "icon-192.png", tag: "pcm-daily", renotify: true, data: { url: d.url || "" } }),
    (self.navigator && self.navigator.setAppBadge) ? self.navigator.setAppBadge(1).catch(() => {}) : Promise.resolve()
  ]));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of list) { if ("focus" in c) return c.focus(); }
    /* 開いているページがないときは、その人のページを開く */
    const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
    if (self.clients.openWindow) return self.clients.openWindow(url);
  })());
});
