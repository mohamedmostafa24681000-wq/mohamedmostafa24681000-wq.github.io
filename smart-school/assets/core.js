/* Smart School — core runtime: theme, language, animated background, header, page registry, Firebase, assistant loader.
   Load this in <head> (synchronously) so theme/lang are applied before first paint. */
(function () {
  'use strict';

  
  /* Built-in pages. The admin dashboard can rename / hide / reorder these, and add new ones. */
  var BUILTIN = [
    { id: 'home',          href: 'index.html',         icon: 'fa-house',          ar: 'الرئيسية',           en: 'Home' },
    { id: 'announcements', href: 'announcements.html', icon: 'fa-bullhorn',       ar: 'الإعلانات',          en: 'Announcements' },
    { id: 'schedule',      href: 'schedule.html',      icon: 'fa-calendar-days',  ar: 'جدول الحصص',         en: 'Timetable' },
    { id: 'exams',         href: 'exam.html',          icon: 'fa-file-pen',       ar: 'الامتحانات',         en: 'Exams' },
    { id: 'lessons',       href: 'lessons.html',       icon: 'fa-circle-play',    ar: 'شرح الدروس',         en: 'Lessons' },
    { id: 'summaries',     href: 'summery.html',       icon: 'fa-book-open',      ar: 'بنك الملخصات',       en: 'Summaries' },
    { id: 'points',        href: 'points.html',        icon: 'fa-medal',          ar: 'نظام النقاط',        en: 'Points' },
    { id: 'star',          href: 'star.html',          icon: 'fa-star',           ar: 'نجوم المدرسة',       en: 'Honor roll' },
    { id: 'league',        href: 'league.html',        icon: 'fa-futbol',         ar: 'الدوري المدرسي',     en: 'School league' },
    { id: 'maintenance',   href: 'maintenance.html',   icon: 'fa-screwdriver-wrench', ar: 'بلاغات الصيانة', en: 'Maintenance' },
    { id: 'reports',       href: 'students.html',      icon: 'fa-user-shield',    ar: 'شكاوى الطلاب',       en: 'Student reports' },
    { id: 'about',         href: 'about.html',         icon: 'fa-circle-info',    ar: 'عن المنصة',          en: 'About' }
  ];

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  var root = document.documentElement;
  var SS = window.SS = window.SS || {};
  SS.BUILTIN = BUILTIN;
  SS.firebaseConfig = {};   // لم يعد مطلوبًا: الموقع يستخدم قاعدة البيانات المحلية (SQLite)
  SS.dict = SS.dict || { ar: {}, en: {} };       // key based strings (filled by i18n.js)
  SS.textEn = SS.textEn || {};                   // "Arabic text" -> "English text" (legacy pages)
  SS.settings = {};
  try { SS.settings = JSON.parse(LS.get('ss.settings', '{}')) || {}; } catch (e) {}

  /* ───────── Theme ───────── */
  function systemTheme() { return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; }
  SS.theme = LS.get('ss.theme', null) || SS.settings.defaultTheme || systemTheme();
  SS.setTheme = function (t) {
    SS.theme = t === 'dark' ? 'dark' : 'light';
    LS.set('ss.theme', SS.theme);
    root.setAttribute('data-theme', SS.theme); root.setAttribute('data-bs-theme', SS.theme);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = SS.theme === 'dark' ? '#0B1220' : '#EAF1FB';
    renderHeaderControls();
  };

  /* ───────── Language ───────── */
  SS.lang = LS.get('ss.lang', null) || SS.settings.defaultLang || 'ar';
  SS.t = function (key, vars) {
    var s = (SS.dict[SS.lang] && SS.dict[SS.lang][key]);
    if (s === undefined) s = (SS.dict.ar && SS.dict.ar[key]);
    if (s === undefined) return key;
    if (vars) for (var k in vars) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  };
  SS.pick = function (obj, base) {      // pick bilingual field: base_ar / base_en
    if (!obj) return '';
    return (SS.lang === 'en' ? (obj[base + '_en'] || obj[base + '_ar']) : (obj[base + '_ar'] || obj[base + '_en'])) || '';
  };
  function applyDir() {
    root.setAttribute('lang', SS.lang);
    root.setAttribute('dir', SS.lang === 'ar' ? 'rtl' : 'ltr');
  }
  SS.setLang = function (l) {
    SS.lang = l === 'en' ? 'en' : 'ar';
    LS.set('ss.lang', SS.lang);
    applyDir();
    translateDOM(document.body);
    renderHeader();
    document.dispatchEvent(new CustomEvent('ss:lang', { detail: SS.lang }));
  };

  /* Apply early (before first paint) */
  root.setAttribute('data-theme', SS.theme); root.setAttribute('data-bs-theme', SS.theme);
  root.setAttribute('data-bg', SS.settings.bg || 'full');
  applyDir();

  /* Shared animated-background engine */
  if (document.readyState === 'loading' && !window.SS_NO_BG) { document.write('<script src="assets/bg-engine.js"><\/script>'); }

  /* Fonts + theme CSS (only if page didn't already link them) */
  (function injectHead() {
    var h = document.head;
    if (!document.querySelector('link[data-ss-fonts]')) {
      var f = document.createElement('link'); f.rel = 'stylesheet'; f.setAttribute('data-ss-fonts', '');
      f.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Tajawal:wght@400;500;700;800&display=swap';
      h.appendChild(f);
    }
    if (!document.querySelector('link[href*="font-awesome"]')) {
      var fa = document.createElement('link'); fa.rel = 'stylesheet';
      fa.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css';
      h.appendChild(fa);
    }
    if (!document.querySelector('link[rel="manifest"]')) {
      var mf = document.createElement('link'); mf.rel = 'manifest'; mf.href = 'manifest.webmanifest'; h.appendChild(mf);
      var ai = document.createElement('link'); ai.rel = 'apple-touch-icon'; ai.href = 'assets/icons/apple-touch-icon.png'; h.appendChild(ai);
      var am = document.createElement('meta'); am.name = 'apple-mobile-web-app-capable'; am.content = 'yes'; h.appendChild(am);
      var at = document.createElement('meta'); at.name = 'apple-mobile-web-app-title'; at.content = 'Smart School'; h.appendChild(at);
    }
    if (!document.querySelector('meta[name="theme-color"]')) {
      var m = document.createElement('meta'); m.name = 'theme-color'; m.content = SS.theme === 'dark' ? '#0B1220' : '#EAF1FB'; h.appendChild(m);
    }
  })();

  /* ───────── Toast ───────── */
  SS.toast = function (msg) {
    var el = document.getElementById('ss-toast');
    if (!el) { el = document.createElement('div'); el.id = 'ss-toast'; el.className = 'ss-toast'; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('show'); }, 2600);
  };

  /* ───────── DOM translation for pages written in Arabic only ───────── */
  var originals = new WeakMap();      // text node -> original
  var attrOrig = new WeakMap();       // element -> {attr: original}
  var ATTRS = ['placeholder', 'title', 'alt', 'aria-label'];
  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  function lookup(s) {
    var n = norm(s); if (!n) return null;
    var v = SS.textEn[n];
    return v === undefined ? null : v;
  }
  function skip(el) {
    if (!el || el.nodeType !== 1) return false;
    var tn = el.tagName;
    return tn === 'SCRIPT' || tn === 'STYLE' || tn === 'TEXTAREA' || tn === 'CODE' || tn === 'PRE' ||
      el.hasAttribute('data-no-i18n') || el.isContentEditable;
  }
  function translateNode(n) {
    if (n.nodeType === 3) {
      if (SS.lang === 'en') {
        var cur = n.nodeValue, base = originals.has(n) ? originals.get(n) : cur;
        var en = lookup(base);
        if (en !== null) {
          if (!originals.has(n)) originals.set(n, cur);
          var lead = (cur.match(/^\s*/) || [''])[0], trail = (cur.match(/\s*$/) || [''])[0];
          var out = lead + en + trail;
          if (n.nodeValue !== out) n.nodeValue = out;
        }
      } else if (originals.has(n)) {
        n.nodeValue = originals.get(n); originals.delete(n);
      }
      return;
    }
    if (n.nodeType !== 1 || skip(n)) return;
    // key based:  data-i18n="key"  data-i18n-ph="key"  data-i18n-title="key"
    var k = n.getAttribute && n.getAttribute('data-i18n');
    if (k) n.textContent = SS.t(k);
    var kp = n.getAttribute && n.getAttribute('data-i18n-ph'); if (kp) n.setAttribute('placeholder', SS.t(kp));
    var kt = n.getAttribute && n.getAttribute('data-i18n-title'); if (kt) n.setAttribute('title', SS.t(kt));
    if (!k) {
      for (var i = 0; i < ATTRS.length; i++) {
        var a = ATTRS[i];
        if (!n.hasAttribute(a) || (a === 'placeholder' && kp) || (a === 'title' && kt)) continue;
        var store = attrOrig.get(n) || {};
        var curv = n.getAttribute(a), basev = store[a] !== undefined ? store[a] : curv;
        if (SS.lang === 'en') {
          var e2 = lookup(basev);
          if (e2 !== null) { store[a] = basev; attrOrig.set(n, store); if (curv !== e2) n.setAttribute(a, e2); }
        } else if (store[a] !== undefined) { n.setAttribute(a, store[a]); delete store[a]; }
      }
      for (var c = n.firstChild; c; c = c.nextSibling) translateNode(c);
    }
  }
  function translateDOM(rootEl) {
    if (!rootEl) return;
    translateNode(rootEl);
    // <title>
    if (SS.lang === 'en') {
      if (!document.documentElement._ot) document.documentElement._ot = document.title;
      var tt = lookup(document.documentElement._ot); if (tt) document.title = tt;
    } else if (document.documentElement._ot) document.title = document.documentElement._ot;
  }
  SS.translate = translateDOM;

  var pending = false, obs;
  function startObserver() {
    if (obs || !window.MutationObserver) return;
    obs = new MutationObserver(function () {
      if (pending || SS.lang !== 'en') return;
      pending = true;
      requestAnimationFrame(function () { pending = false; obs.disconnect(); translateDOM(document.body); obs.observe(document.body, OBS_OPTS); });
    });
  }
  var OBS_OPTS = { childList: true, subtree: true, characterData: true };

  /* alert / confirm in the active language */
  (function wrapDialogs() {
    var a = window.alert.bind(window), c = window.confirm.bind(window);
    function tr(m) { if (SS.lang !== 'en' || typeof m !== 'string') return m; var v = lookup(m); return v === null ? m : v; }
    window.alert = function (m) { return a(tr(m)); };
    window.confirm = function (m) { return c(tr(m)); };
  })();

  /* ───────── Firebase (lazy; legacy pages init their own app first) ───────── */
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }
  var fbPromise;
  SS.firebase = function () {
    fbPromise = fbPromise || Promise.resolve().then(function () {
      if (window.firebase && firebase.__ss) return;
      return loadScript('assets/db-client.js');      // local database client (replaces Firebase)
    }).then(function () {
      if (!firebase.apps.length) firebase.initializeApp({});
      return firebase;
    });
    return fbPromise;
  };
  SS.db = function () { return SS.firebase().then(function (fb) { return fb.database(); }); };

  /* ───────── Page registry (built-in + whatever the admin adds) ───────── */
  SS.pages = BUILTIN.map(function (b, i) { return { id: b.id, type: 'builtin', href: b.href, icon: b.icon, title_ar: b.ar, title_en: b.en, visible: true, order: i * 10 }; });
  try {
    var cached = JSON.parse(LS.get('ss.pages', 'null'));
    if (cached && cached.length) SS.pages = cached;
  } catch (e) {}

  function mergePages(remote) {
    remote = remote || {};
    var out = BUILTIN.map(function (b, i) {
      var r = remote[b.id] || {};
      return {
        id: b.id, type: 'builtin', href: b.href,
        icon: r.icon || b.icon, title_ar: r.title_ar || b.ar, title_en: r.title_en || b.en,
        visible: r.visible !== false, order: typeof r.order === 'number' ? r.order : i * 10
      };
    });
    Object.keys(remote).forEach(function (id) {
      var r = remote[id]; if (!r || BUILTIN.some(function (b) { return b.id === id; })) return;
      r.id = r.id || id;
      r.href = r.type === 'link' ? (r.url || '#') : 'page.html?id=' + encodeURIComponent(id);
      r.visible = r.visible !== false;
      r.order = typeof r.order === 'number' ? r.order : 999;
      out.push(r);
    });
    out.sort(function (a, b) { return a.order - b.order; });
    return out;
  }
  SS.mergePages = mergePages;

  /* ───────── Header ───────── */
  function currentFile() { return (location.pathname.split('/').pop() || 'index.html'); }
  function isActive(p) {
    var f = currentFile();
    if (p.type === 'builtin') return p.href === f || (p.href === 'index.html' && (f === '' || f === '/'));
    return p.href.indexOf('page.html') === 0 && location.search.indexOf('id=' + encodeURIComponent(p.id)) > -1;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  SS.esc = esc;

  function schoolName() { return SS.settings['name_' + SS.lang] || SS.settings.name_ar || SS.t('brand'); }

  function renderHeader() {
    var host = document.getElementById('ss-header'); if (!host) return;
    var pages = SS.pages.filter(function (p) { return p.visible; });
    var main = pages.filter(function (p) { return p.id !== 'home'; }).slice(0, 4);
    var logo = SS.settings.logo || '';
    var mark = /^https?:|^data:|^\//.test(logo) ? '<img src="' + esc(logo) + '" alt="">' : '<span class="ss-logo-mark">' + (logo ? esc(logo) : '<i class="fas fa-graduation-cap"></i>') + '</span>';
    var html = '<div class="ss-header glass-navbar"><div class="ss-header-in">' +
      '<a class="ss-logo" href="index.html" data-no-i18n>' + mark + '<span>' + esc(schoolName()) + '</span></a>' +
      '<div class="ss-spacer"></div>' +
      '<div class="ss-nav" role="navigation" aria-label="main">' +
      main.map(function (p) { return '<a class="ss-link' + (isActive(p) ? ' active' : '') + '" href="' + esc(p.href) + '" data-no-i18n>' + esc(SS.pick(p, 'title')) + '</a>'; }).join('') +
      '<div class="ss-more" id="ss-more"><button class="ss-iconbtn" id="ss-more-btn" aria-haspopup="true" aria-expanded="false"><i class="fas fa-grip"></i><span>' + esc(SS.t('sections')) + '</span></button>' +
      '<div class="ss-more-panel">' +
      pages.map(function (p) { return '<a href="' + esc(p.href) + '" data-no-i18n><i class="fas ' + esc(p.icon || 'fa-file') + '"></i>' + esc(SS.pick(p, 'title')) + '</a>'; }).join('') +
      '<a href="admin.html" data-no-i18n style="grid-column:1/-1;border-top:1px solid var(--line);margin-top:4px;border-radius:0 0 9px 9px"><i class="fas fa-gauge-high"></i>' + esc(SS.t('dashboard')) + '</a>' +
      '</div></div></div>' +
      '<span id="ss-controls" style="display:flex;gap:6px"></span>' +
      '</div></div>';
    host.innerHTML = html;
    var more = document.getElementById('ss-more'), btn = document.getElementById('ss-more-btn');
    btn.addEventListener('click', function (e) { e.stopPropagation(); var o = more.classList.toggle('open'); btn.setAttribute('aria-expanded', o); });
    document.addEventListener('click', function (e) { if (!more.contains(e.target)) more.classList.remove('open'); });
    renderHeaderControls();
  }
  function renderHeaderControls() {
    var c = document.getElementById('ss-controls'); if (!c) return;
    c.innerHTML =
      '<button class="ss-iconbtn" id="ss-lang" aria-label="Language" data-no-i18n>' + (SS.lang === 'ar' ? 'EN' : 'عربي') + '</button>' +
      '<button class="ss-iconbtn" id="ss-theme" aria-label="Theme" title="' + esc(SS.t('toggleTheme')) + '"><i class="fas ' + (SS.theme === 'dark' ? 'fa-sun' : 'fa-moon') + '"></i></button>' +
      (SS._canInstall ? '<button class="ss-iconbtn" id="ss-install" title="' + esc(SS.t('install')) + '"><i class="fas fa-download"></i><span>' + esc(SS.t('install')) + '</span></button>' : '') +
      '<a class="ss-iconbtn" href="admin.html" id="ss-admin-link" title="' + esc(SS.t('dashboard')) + '" aria-label="' + esc(SS.t('dashboard')) + '"><i class="fas fa-lock"></i><span>' + esc(SS.t('dashboard')) + '</span></a>';
    document.getElementById('ss-lang').onclick = function () { SS.setLang(SS.lang === 'ar' ? 'en' : 'ar'); };
    document.getElementById('ss-theme').onclick = function () { SS.setTheme(SS.theme === 'dark' ? 'light' : 'dark'); };
    var ib = document.getElementById('ss-install'); if (ib) ib.onclick = SS.install;
  }
  SS.renderHeader = renderHeader;
  SS.renderControls = renderHeaderControls;


  /* ───────── Install as an app (PWA) ───────── */
  var deferredPrompt = null;
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  if (!standalone && isIOS) SS._canInstall = true;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; SS._canInstall = true; renderHeaderControls(); });
  window.addEventListener('appinstalled', function () { deferredPrompt = null; SS._canInstall = false; renderHeaderControls(); });
  SS.install = function () {
    if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt.userChoice.finally(function () { deferredPrompt = null; SS._canInstall = false; renderHeaderControls(); }); return; }
    var w = document.createElement('div'); w.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(5,10,24,.6);display:grid;place-items:center;padding:16px';
    w.innerHTML = '<div class="ss-card glass-modal" style="width:min(380px,100%)" data-no-i18n><h3 style="margin:0 0 8px">' + esc(SS.t('install')) + '</h3><p style="margin:0 0 12px;color:var(--ink-2)">' + esc(SS.t('install_ios')) + '</p><button class="ss-btn" id="ssi-x">' + esc(SS.t('ok')) + '</button></div>';
    document.body.appendChild(w); w.onclick = function (e) { if (e.target === w || e.target.id === 'ssi-x') w.remove(); };
  };
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    /* static demo: no service worker */
  }

  /* ───────── Admin auth (Firebase Auth + admins/<uid> flag) ───────── */
  SS._admin = false; SS._authReady = false; SS.user = null;
  function checkAdminFlag(user) {
    if (!user) { SS._admin = false; return Promise.resolve(false); }
    return firebase.database().ref('admins/' + user.uid).once('value').then(function (s) { SS._admin = s.val() === true; return SS._admin; })
      .catch(function () { SS._admin = false; return false; });
  }
  SS.initAuth = function () {
    if (SS._authP) return SS._authP;
    SS._authP = SS.firebase(true).then(function (fb) {
      return new Promise(function (resolve) {
        fb.auth().onAuthStateChanged(function (u) {
          SS.user = u;
          checkAdminFlag(u).then(function (ok) {
            SS._authReady = true; LS.set('ss.hasAuth', u ? '1' : '');
            document.documentElement.toggleAttribute('data-admin', ok);
            document.dispatchEvent(new CustomEvent('ss:auth', { detail: { user: u, admin: ok } }));
            resolve(ok);
          });
        });
      });
    });
    return SS._authP;
  };
  SS.isAdminNow = function () { return SS._admin === true; };
  SS.logout = function () { return SS.firebase(true).then(function (fb) { return fb.auth().signOut(); }).then(function () { LS.set('ss.hasAuth', ''); location.reload(); }); };
  SS.promptLogin = function (onDone) {
    if (document.getElementById('ss-login')) return;
    var w = document.createElement('div'); w.id = 'ss-login'; w.setAttribute('data-no-i18n', '');
    w.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(10,16,32,.6);display:grid;place-items:center;padding:16px';
    w.innerHTML = '<form class="ss-card" style="width:min(400px,100%);display:grid;gap:12px" autocomplete="on">' +
      '<h2 style="margin:0;font-size:1.4rem">' + esc(SS.t('login_title')) + '</h2>' +
      '<p style="margin:0;color:var(--ink-2);font-size:.9rem">' + esc(SS.t('login_sub')) + '</p>' +
      '<div><label class="ss-label" for="ssl-e">' + esc(SS.t('email')) + '</label><input class="ss-input" id="ssl-e" type="email" autocomplete="username" required dir="ltr"></div>' +
      '<div><label class="ss-label" for="ssl-p">' + esc(SS.t('password')) + '</label><input class="ss-input" id="ssl-p" type="password" autocomplete="current-password" required dir="ltr"></div>' +
      '<div id="ssl-err" style="color:var(--danger);font-size:.85rem;min-height:1.2em" role="alert"></div>' +
      '<div style="display:flex;gap:8px"><button class="ss-btn" id="ssl-go" type="submit" style="flex:1">' + esc(SS.t('sign_in')) + '</button>' +
      '<button class="ss-btn ghost" id="ssl-x" type="button">' + esc(SS.t('cancel')) + '</button></div></form>';
    document.body.appendChild(w);
    var f = w.querySelector('form'), err = w.querySelector('#ssl-err');
    w.querySelector('#ssl-x').onclick = function () { w.remove(); };
    w.querySelector('#ssl-e').focus();
    f.onsubmit = function (e) {
      e.preventDefault(); err.textContent = ''; var go = w.querySelector('#ssl-go'); go.disabled = true;
      SS.firebase(true).then(function (fb) {
        return fb.auth().signInWithEmailAndPassword(w.querySelector('#ssl-e').value.trim(), w.querySelector('#ssl-p').value)
          .then(function (cred) { return checkAdminFlag(cred.user).then(function (ok) {
            if (!ok) { return fb.auth().signOut().then(function () { throw { code: 'not-admin' }; }); }
            LS.set('ss.hasAuth', '1'); if (onDone) { w.remove(); onDone(); } else location.reload();
          }); });
      }).catch(function (x) {
        go.disabled = false;
        err.textContent = x && x.code === 'not-admin' ? SS.t('not_admin') : SS.t('bad_login');
      });
    };
  };

  /* ───────── Assistant loader ───────── */
  SS.apiBase = window.SS_API_BASE !== undefined ? window.SS_API_BASE : (location.protocol === 'file:' ? 'http://localhost:3001' : '');
  function loadAssistant() {
    if (window.SS_NO_ASSISTANT || SS.settings.assistant === false || document.getElementById('ss-nour-script')) return;
    var s = document.createElement('script'); s.id = 'ss-nour-script'; s.src = 'assets/nour.js'; s.defer = true; document.body.appendChild(s);
  }

  /* ───────── Boot ───────── */
  function boot() {
    renderHeader();
    if (SS.bgInit) SS.bgInit();
    translateDOM(document.body);
    startObserver(); if (obs) obs.observe(document.body, OBS_OPTS);
    loadAssistant();
    if (LS.get('ss.hasAuth', '')) SS.initAuth();

    // Pull live settings + pages from Firebase (public read)
    SS.firebase().then(function (fb) {
      var db = fb.database();
      db.ref('siteSettings').on('value', function (snap) {
        var v = snap.val() || {};
        SS.settings = v; LS.set('ss.settings', JSON.stringify(v));
        if (v.bg && v.bg !== root.getAttribute('data-bg')) SS.setBackground(v.bg);
        renderHeader(); document.dispatchEvent(new CustomEvent('ss:settings', { detail: v }));
      });
      db.ref('sitePages').on('value', function (snap) {
        SS.pages = mergePages(snap.val());
        LS.set('ss.pages', JSON.stringify(SS.pages));
        renderHeader(); translateDOM(document.body);
        document.dispatchEvent(new CustomEvent('ss:pages', { detail: SS.pages }));
      });
    }).catch(function () { /* offline: cached settings/pages are already applied */ });
  }
  SS.ready = function (fn) { if (SS._booted) fn(); else document.addEventListener('ss:ready', fn, { once: true }); };

  function start() { boot(); SS._booted = true; document.dispatchEvent(new CustomEvent('ss:ready')); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
