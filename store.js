// 받은 알림 목록 (휴대폰 안에만 저장). 페이지와 서비스워커가 같이 씀
var Store = (function () {
  function open() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open('tic-alarm', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('items', {keyPath: 'id'}); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
  }
  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (ok, no) {
        var t = db.transaction('items', mode), s = t.objectStore('items'), out = fn(s);
        t.oncomplete = function () { ok(out instanceof IDBRequest ? out.result : undefined); };
        t.onerror = function () { no(t.error); };
      });
    });
  }
  var api = {
    all: function () { return tx('readonly', function (s) { return s.getAll(); }); },
    get: function (id) { return tx('readonly', function (s) { return s.get(id); }); },
    put: function (it) { return tx('readwrite', function (s) { s.put(it); }); },
    // 받은 알림 반영: new/remind/test → 안 읽음, done → 처리됨(읽음)
    receive: function (d) {
      return api.get(d.id).then(function (old) {
        var it = old || {id: d.id, first: d.at, count: 0};
        it.url = d.url || it.url; it.at = d.at || new Date().toISOString();
        if (d.type === 'done') {
          it.status = 'done'; it.unread = false; it.doneTitle = d.title; it.doneBody = d.body;
          if (!old) { it.title = d.title; it.body = d.body; }
        } else {
          it.title = d.title; it.body = d.body; it.unread = true;
          it.status = d.type === 'test' ? 'info' : 'pending'; it.count = (it.count || 0) + 1;
        }
        return api.put(it).then(function () { return it; });
      });
    },
    markRead: function (id) {
      return api.get(id).then(function (it) { if (it && it.unread) { it.unread = false; return api.put(it); } });
    },
    markAllRead: function () {
      return api.all().then(function (xs) { return Promise.all(xs.filter(function (x) { return x.unread; }).map(function (x) { x.unread = false; return api.put(x); })); });
    },
    clearDone: function () {
      return tx('readwrite', function (s) {
        var r = s.openCursor();
        r.onsuccess = function () { var c = r.result; if (!c) return; if (c.value.status !== 'pending') c.delete(); c.continue(); };
      });
    },
    unreadCount: function () { return api.all().then(function (xs) { return xs.filter(function (x) { return x.unread; }).length; }); },
    badge: function (nav) {
      return api.unreadCount().then(function (n) {
        try { if (n && nav.setAppBadge) return nav.setAppBadge(n); if (nav.clearAppBadge) return nav.clearAppBadge(); } catch (e) {}
      });
    }
  };
  return api;
})();
