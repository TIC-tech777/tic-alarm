// TIC 알림 서비스워커: 휴대폰 알림 받기 · 앱 아이콘 숫자 · 알림 누르면 MES 열기
importScripts('store.js');
var VER = 'tic-alarm-v1';
var FILES = ['./', 'index.html', 'store.js', 'config.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VER).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VER; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {   // 먼저 인터넷, 안 되면 저장본
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    var cp = r.clone(); caches.open(VER).then(function (c) { c.put(e.request, cp); }); return r;
  }).catch(function () { return caches.match(e.request, {ignoreSearch: true}); }));
});

function tellPages() {
  return self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(function (cs) {
    cs.forEach(function (c) { c.postMessage({type: 'refresh'}); });
  });
}

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = {title: 'TIC 알림', body: e.data ? e.data.text() : ''}; }
  d.id = d.id || ('msg-' + Date.now()); d.type = d.type || 'test';
  e.waitUntil(Store.receive(d).then(function () {
    var done = d.type === 'done';
    return Promise.all([
      Store.badge(self.navigator),
      tellPages(),
      // 처리됐으면 남아 있던 '승인 대기' 알림을 치우고 짧게 알려 줌
      (done ? self.registration.getNotifications({tag: d.id}).then(function (ns) { ns.forEach(function (n) { n.close(); }); }) : Promise.resolve())
        .then(function () {
          return self.registration.showNotification(d.title || 'TIC 알림', {
            body: d.body || '', tag: d.id + (done ? '-done' : ''), renotify: !done,
            requireInteraction: !done,                 // 안드로이드: 누를 때까지 화면에 남음
            vibrate: done ? [100] : [400, 150, 400, 150, 400],
            silent: !!d.quiet,
            icon: 'icon-192.png', badge: 'icon-192.png',
            data: {id: d.id, url: d.url}
          });
        })
    ]);
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var id = (e.notification.data || {}).id || '';
  e.waitUntil(Store.markRead(id).then(function () { return Store.badge(self.navigator); }).then(function () {
    return self.clients.openWindow('./?open=' + encodeURIComponent(id));
  }));
});
