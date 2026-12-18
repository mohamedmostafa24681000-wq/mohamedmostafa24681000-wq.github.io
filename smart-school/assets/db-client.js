/* Smart School — local database client.
   Exposes the small slice of the Firebase compat API the pages already use
   (firebase.database().ref(...).on/once/set/update/push/remove + queries, firebase.auth()),
   but talks to this server's SQLite database instead of Google. Live updates use cheap polling. */
(function () {
  'use strict';
  window.SS_DEMO = true;
  if (window.firebase && window.firebase.__ss) return;

  var POLL_MS = 2000;
  var LS = (function () { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; } catch (e) { var m = {}; return { getItem: function (k) { return m[k] || null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } }; } })();

  function base() {
    if (window.SS && SS.apiBase !== undefined) return SS.apiBase;
    if (window.SS_API_BASE !== undefined) return window.SS_API_BASE;
    return location.protocol === 'file:' ? 'http://localhost:3001' : '';
  }
  var isObj = function (v) { return v !== null && typeof v === 'object'; };
  var clone = function (v) { return v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)); };
  var segs = function (p) { return String(p || '').split('/').filter(Boolean); };

  /* ───────── Static demo (GitHub Pages) ─────────
     The real app talks to a Node server. This copy is served as plain files, so
     reads come from demo-data.json and writes stay in this browser only. */
  var DEMO = { ready: null, data: null, version: 1 };
  function demoLoad() {
    if (DEMO.ready) return DEMO.ready;
    DEMO.ready = fetch('demo-data.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      DEMO.data = j || {};
      try { var saved = LS.getItem('ss.demo.data'); if (saved) DEMO.data = JSON.parse(saved) || DEMO.data; } catch (e) {}
      return DEMO.data;
    }, function () { DEMO.data = {}; return DEMO.data; });
    return DEMO.ready;
  }
  function demoWalk(path, val) {
    var parts = segs(path), cur = val, i;
    for (i = 0; i < parts.length; i++) { if (!isObj(cur)) return null; cur = cur[parts[i]]; }
    return cur === undefined ? null : cur;
  }
  function demoAssign(path, value) {
    var parts = segs(path); if (!parts.length) { DEMO.data = isObj(value) ? value : {}; return; }
    var cur = DEMO.data, i;
    for (i = 0; i < parts.length - 1; i++) { if (!isObj(cur[parts[i]])) cur[parts[i]] = {}; cur = cur[parts[i]]; }
    if (value === null || value === undefined) delete cur[parts[parts.length - 1]]; else cur[parts[parts.length - 1]] = value;
    try { LS.setItem('ss.demo.data', JSON.stringify(DEMO.data)); } catch (e) {}
  }
  var demoNoticed = false;
  function demoNotice() {
    if (demoNoticed || !document.body) return;
    demoNoticed = true;
    var d = document.createElement('div');
    d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;inset-inline:auto;left:50%;transform:translateX(-50%);bottom:16px;z-index:99999;background:#0f172a;color:#e2e8f0;border:1px solid rgba(255,255,255,.16);border-radius:12px;padding:10px 16px;font:600 13px/1.5 "Cairo",sans-serif;box-shadow:0 18px 40px -20px rgba(0,0,0,.6);max-width:92vw;text-align:center';
    d.textContent = 'نسخة تجريبية — التعديلات بتتحفظ في المتصفح بس ومش بتوصل للسيرفر. / Demo copy — changes stay in your browser only.';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); demoNoticed = false; }, 6000);
  }
  function demoErr(code, status) {
    var e = new Error(code); e.code = code; e.status = status || 400; return e;
  }
  function demoApi(method, path, body) {
    return demoLoad().then(function () {
      var raw = String(path || ''), qi = raw.indexOf('?'), u = qi < 0 ? raw : raw.slice(0, qi), params = {};
      if (qi >= 0) raw.slice(qi + 1).split('&').forEach(function (kv) {
        if (!kv) return; var i = kv.indexOf('=');
        params[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
      });
      if (u === '/api/db/v') return { v: DEMO.version };
      if (u === '/api/db/get') return { value: demoWalk(params.path, DEMO.data) };
      if (u === '/api/db/set' || u === '/api/db/remove') { demoAssign(body && body.path, u === '/api/db/remove' ? null : (body ? body.value : null)); demoNotice(); return {}; }
      if (u === '/api/db/update') {
        var target = body && body.path, patch = (body && body.value) || {};
        var cur = demoWalk(target, DEMO.data);
        var next = isObj(cur) ? JSON.parse(JSON.stringify(cur)) : {};
        Object.keys(patch).forEach(function (k) { next[k] = patch[k]; });
        demoAssign(target, next); demoNotice(); return {};
      }
      if (u === '/api/auth/me') return Promise.reject(demoErr('auth/no-user', 401));
      if (u === '/api/auth/login' || u === '/api/auth/register') return Promise.reject(demoErr('auth/demo-readonly', 403));
      if (u === '/api/health') return { ok: true, demo: true };
      if (u.indexOf('/api/') === 0) return Promise.reject(demoErr('demo_only', 503));
      return {};
    });
  }

  /* ───────── HTTP ───────── */
  var tokenKey = 'ss.token';
  var getToken = function () { return LS.getItem(tokenKey) || ''; };
  function api(method, path, body) {
    if (window.SS_DEMO) return demoApi(method, path, body);
    var h = { 'Content-Type': 'application/json' }, t = getToken();
    if (t) h.Authorization = 'Bearer ' + t;
    return fetch(base() + path, { method: method, headers: h, body: body === undefined ? undefined : JSON.stringify(body, function (k, v) { return v && v['.sv'] === 'timestamp' ? Date.now() : v; }) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) {
            var code = j.code || j.error || ('http_' + r.status);
            var e = new Error(code === 'permission_denied' ? 'PERMISSION_DENIED: Permission denied' : code);
            e.code = code === 'permission_denied' ? 'PERMISSION_DENIED' : code; e.status = r.status; throw e;
          }
          return j;
        });
      }, function () { var e = new Error('network'); e.code = 'auth/network-request-failed'; e.network = true; throw e; });
  }

  /* ───────── Snapshots ───────── */
  function cmp(a, b) {
    var ra = a === null || a === undefined ? 0 : typeof a === 'boolean' ? 1 : typeof a === 'number' ? 2 : 3;
    var rb = b === null || b === undefined ? 0 : typeof b === 'boolean' ? 1 : typeof b === 'number' ? 2 : 3;
    if (ra !== rb) return ra - rb;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function pick(o, path) { var p = segs(path); for (var i = 0; i < p.length; i++) { if (!isObj(o)) return null; o = o[p[i]]; } return o === undefined ? null : o; }

  function Snap(key, val, keys) { this.key = key; this._v = val === undefined ? null : val; this._k = keys; }
  Snap.prototype.val = function () { return clone(this._v); };
  Snap.prototype.exportVal = Snap.prototype.val;
  Snap.prototype.exists = function () { return this._v !== null && this._v !== undefined; };
  Snap.prototype.hasChildren = function () { return isObj(this._v) && Object.keys(this._v).length > 0; };
  Snap.prototype.numChildren = function () { return isObj(this._v) ? Object.keys(this._v).length : 0; };
  Snap.prototype.hasChild = function (p) { return pick(this._v, p) !== null; };
  Snap.prototype.child = function (p) { var s = segs(p); return new Snap(s[s.length - 1] || null, pick(this._v, p)); };
  Snap.prototype.forEach = function (fn) {
    if (!isObj(this._v)) return false;
    var keys = this._k || Object.keys(this._v);
    for (var i = 0; i < keys.length; i++) { if (fn(new Snap(keys[i], this._v[keys[i]])) === true) return true; }
    return false;
  };

  function runQuery(val, q, key) {
    if (!isObj(val) || !q) return new Snap(key || null, val);
    var keys = Object.keys(val);
    var kf = q.order === 'child' ? function (k) { return pick(val[k], q.child); } : q.order === 'value' ? function (k) { return val[k]; } : function (k) { return k; };
    if (q.order) keys.sort(function (a, b) { return cmp(kf(a), kf(b)) || cmp(a, b); });
    keys = keys.filter(function (k) {
      var x = kf(k);
      if (q.has('start') && cmp(x, q.start) < 0) return false;
      if (q.has('end') && cmp(x, q.end) > 0) return false;
      if (q.has('equal') && cmp(x, q.equal) !== 0) return false;
      return true;
    });
    if (q.limitFirst) keys = keys.slice(0, q.limitFirst);
    if (q.limitLast) keys = keys.slice(-q.limitLast);
    var out = {}; keys.forEach(function (k) { out[k] = val[k]; });
    return new Snap(key || null, keys.length ? out : null, keys);
  }

  /* ───────── Live listeners (one tiny poll for everyone) ───────── */
  var listeners = [], lastV = null, pollTimer = null, polling = false, refreshQueued = false;
  function refreshAll() {
    var byPath = {};
    listeners.slice().forEach(function (l) { (byPath[l.path] = byPath[l.path] || []).push(l); });
    return Promise.all(Object.keys(byPath).map(function (path) {
      return api('GET', '/api/db/get?path=' + encodeURIComponent(path)).then(function (r) {
        byPath[path].forEach(function (l) { deliver(l, r.value); });
      }, function (e) {
        if (e.network) return;                                      // offline: try again next tick
        byPath[path].forEach(function (l) { drop(l); if (l.err) { try { l.err(e); } catch (x) { console.error(x); } } });
      });
    }));
  }
  function deliver(l, value) {
    if (listeners.indexOf(l) < 0) return;
    var sig = JSON.stringify(value === undefined ? null : value);
    if (l.sig === sig) return;
    l.sig = sig;
    try { l.cb(runQuery(clone(value), l.q, l.owner.key), null); } catch (x) { console.error(x); }
  }
  function drop(l) { var i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1); if (!listeners.length) stopPoll(); }
  function tick() {
    if (polling || document.hidden || !listeners.length) return;
    polling = true;
    api('GET', '/api/db/v').then(function (r) { if (r.v !== lastV) { lastV = r.v; return refreshAll(); } }).catch(function () {}).then(function () { polling = false; });
  }
  function startPoll() { if (!pollTimer) pollTimer = setInterval(tick, POLL_MS); }
  function stopPoll() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  function refreshSoon() { if (refreshQueued) return; refreshQueued = true; setTimeout(function () { refreshQueued = false; if (listeners.length) refreshAll(); }, 60); }

  /* ───────── Ref ───────── */
  function Query(o) { this.o = o || {}; }
  function mkQ(prev, patch) { var o = {}; for (var k in (prev || {})) o[k] = prev[k]; for (var j in patch) o[j] = patch[j]; o.has = function (n) { return Object.prototype.hasOwnProperty.call(o, n); }; return o; }

  var lastPushMs = 0, pushRand = [];
  var PUSH = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
  function pushId() {
    var now = Date.now(), dup = now === lastPushMs; lastPushMs = now;
    var ts = new Array(8), i;
    for (i = 7; i >= 0; i--) { ts[i] = PUSH.charAt(now % 64); now = Math.floor(now / 64); }
    var id = ts.join('');
    if (!dup) { for (i = 0; i < 12; i++) pushRand[i] = Math.floor(Math.random() * 64); }
    else { for (i = 11; i >= 0 && pushRand[i] === 63; i--) pushRand[i] = 0; if (i >= 0) pushRand[i]++; }
    for (i = 0; i < 12; i++) id += PUSH.charAt(pushRand[i]);
    return id;
  }

  function Ref(path, q) { this._p = segs(path).join('/'); this._q = q || null; var s = segs(path); this.key = s.length ? s[s.length - 1] : null; }
  var R = Ref.prototype;
  R.toString = function () { return '/' + this._p; };
  R.child = function (p) { return new Ref(this._p + '/' + segs(p).join('/')); };
  Object.defineProperty(R, 'parent', { get: function () { var s = segs(this._p); s.pop(); return s.length ? new Ref(s.join('/')) : null; } });
  Object.defineProperty(R, 'root', { get: function () { return new Ref(''); } });
  R.orderByKey = function () { return new Ref(this._p, mkQ(this._q, { order: 'key' })); };
  R.orderByValue = function () { return new Ref(this._p, mkQ(this._q, { order: 'value' })); };
  R.orderByChild = function (c) { return new Ref(this._p, mkQ(this._q, { order: 'child', child: c })); };
  R.startAt = function (v) { return new Ref(this._p, mkQ(this._q, { start: v })); };
  R.endAt = function (v) { return new Ref(this._p, mkQ(this._q, { end: v })); };
  R.equalTo = function (v) { return new Ref(this._p, mkQ(this._q, { equal: v })); };
  R.limitToFirst = function (n) { return new Ref(this._p, mkQ(this._q, { limitFirst: n })); };
  R.limitToLast = function (n) { return new Ref(this._p, mkQ(this._q, { limitLast: n })); };

  R.once = function (ev, cb) {
    var self = this;
    var p = api('GET', '/api/db/get?path=' + encodeURIComponent(this._p)).then(function (r) { return runQuery(r.value, self._q && self._q.has ? self._q : null, self.key); });
    if (cb) p.then(cb);
    return p;
  };
  R.on = function (ev, cb, errCb) {
    var self = this;
    if (ev !== 'value') { console.warn('[db] only the "value" event is supported'); return cb; }
    var l = { path: this._p, q: this._q && this._q.has ? this._q : null, cb: cb, err: typeof errCb === 'function' ? errCb : null, sig: undefined, owner: this };
    listeners.push(l); startPoll();
    api('GET', '/api/db/get?path=' + encodeURIComponent(this._p)).then(function (r) { deliver(l, r.value); },
      function (e) { if (e.network) return; drop(l); if (l.err) { try { l.err(e); } catch (x) { console.error(x); } } });
    cb.__l = (cb.__l || []).concat([l]);
    return cb;
  };
  R.off = function (ev, cb) {
    var p = this._p;
    listeners.slice().forEach(function (l) { if (l.path === p && (!cb || l.cb === cb)) drop(l); });
  };
  var written = function (p) { refreshSoon(); return p; };
  R.set = function (v) { return api('POST', '/api/db/set', { path: this._p, value: v === undefined ? null : v }).then(written); };
  R.remove = function () { return api('POST', '/api/db/remove', { path: this._p }).then(written); };
  R.update = function (o) { return api('POST', '/api/db/update', { path: this._p, values: o }).then(written); };
  R.push = function (v) {
    var r = this.child(pushId());
    var p = v === undefined ? Promise.resolve() : r.set(v);
    if (v !== undefined) { r.then = p.then.bind(p); r.catch = p.catch.bind(p); }   // thenable ref, like Firebase
    return r;
  };

  /* ───────── Auth ───────── */
  var authCbs = [], curUser = null, restored = null;
  function mkUser(p) { return p ? { uid: p.uid, email: p.email, getIdToken: function () { return Promise.resolve(getToken()); } } : null; }
  function decode(tok) { try { return JSON.parse(atob(tok.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { return null; } }
  function setUser(u) { curUser = u; authObj.currentUser = u; authCbs.slice().forEach(function (f) { try { f(u); } catch (x) { console.error(x); } }); }
  function restore() {
    if (restored) return restored;
    restored = Promise.resolve().then(function () {
      var t = getToken(); if (!t) return null;
      return api('GET', '/api/auth/me').then(function (r) { return mkUser(r); }, function (e) {
        if (e.network) { var d = decode(t); return d && d.exp > Date.now() ? mkUser(d) : null; }
        LS.removeItem(tokenKey); return null;
      });
    }).then(function (u) { curUser = u; authObj.currentUser = u; return u; });
    return restored;
  }
  var authObj = {
    currentUser: null,
    onAuthStateChanged: function (cb) {
      authCbs.push(cb);
      restore().then(function () { if (authCbs.indexOf(cb) >= 0) cb(curUser); });
      return function () { var i = authCbs.indexOf(cb); if (i >= 0) authCbs.splice(i, 1); };
    },
    signInWithEmailAndPassword: function (email, pw) {
      return api('POST', '/api/auth/login', { email: email, password: pw }).then(function (r) {
        LS.setItem(tokenKey, r.token); restored = Promise.resolve(); var u = mkUser(r); setUser(u); refreshSoon(); return { user: u };
      });
    },
    createUserWithEmailAndPassword: function (email, pw) {
      return api('POST', '/api/auth/register', { email: email, password: pw }).then(function (r) {
        if (r.token) { LS.setItem(tokenKey, r.token); restored = Promise.resolve(); var u = mkUser(r); setUser(u); refreshSoon(); return { user: u }; }
        return { user: { uid: r.uid, email: r.email } };          // an admin added someone else: keep this session
      });
    },
    signOut: function () { LS.removeItem(tokenKey); restored = Promise.resolve(); setUser(null); refreshSoon(); return Promise.resolve(); },
  };

  /* ───────── firebase global ───────── */
  var dbObj = { ref: function (p) { return new Ref(p); }, goOnline: function () {}, goOffline: function () {} };
  var apps = [];
  function initializeApp(cfg, name) { var a = { name: name || '[DEFAULT]', options: cfg || {} }; apps.push(a); return a; }
  var fb = {
    __ss: true,
    apps: apps,
    initializeApp: initializeApp,
    app: function () { return apps[0] || initializeApp({}); },
    database: function () { return dbObj; },
    auth: function () { return authObj; },
  };
  fb.database.ServerValue = { TIMESTAMP: { '.sv': 'timestamp' } };
  window.firebase = fb;
})();
