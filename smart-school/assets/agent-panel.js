/* Admin AI agent panel (floating, admin.html only). Talks to /api/agent/*. Every change is shown as a card and waits for the admin's click. */
(function () {
  'use strict';
  if (window.__agentPanel) return; window.__agentPanel = true;
  var LSK = 'ss.token', sid = null, busy = false;
  var tok = function () { try { return localStorage.getItem(LSK) || ''; } catch (e) { return ''; } };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var css = document.createElement('style');
  css.textContent = [
    '#ag-fab{position:fixed;inset-block-end:22px;inset-inline-start:22px;z-index:950;height:54px;padding:0 18px 0 14px;border-radius:16px;border:1px solid var(--glass-border);background:linear-gradient(135deg,var(--brand-electric,#6366f1),var(--brand-blue,#2563eb));color:#fff;font:700 .92rem var(--font-body,inherit);display:none;align-items:center;gap:9px;cursor:pointer;box-shadow:0 8px 26px rgba(0,0,0,.35)}',
    '#ag-fab.show{display:flex}',
    '#ag-win{position:fixed;inset-block-end:88px;inset-inline-start:22px;z-index:951;width:min(440px,calc(100vw - 24px));height:min(680px,calc(100vh - 110px));background:var(--glass-bg-strong,#12182b);color:var(--ink,#eee);border:1px solid var(--glass-border,#334);border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.5);display:none;flex-direction:column;overflow:hidden}',
    '#ag-win.open{display:flex}',
    '.ag-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--glass-border,#334);background:var(--surface-2,#1a2138)}',
    '.ag-head b{flex:1}.ag-head small{display:block;font-weight:400;opacity:.7;font-size:.72rem}',
    '.ag-head button{background:none;border:0;color:inherit;cursor:pointer;font-size:1rem;opacity:.8}',
    '#ag-log{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}',
    '.ag-m{max-width:92%;padding:9px 12px;border-radius:14px;line-height:1.65;font-size:.92rem;white-space:pre-wrap;word-break:break-word}',
    '.ag-m.u{align-self:flex-start;background:color-mix(in srgb,var(--accent,#38bdf8) 25%,transparent)}',
    '.ag-m.a{align-self:flex-end;background:var(--surface-2,#1a2138);border:1px solid var(--glass-border,#334)}',
    '.ag-m.e{align-self:stretch;background:rgba(239,68,68,.15);border:1px solid rgba(239,68,68,.5)}',
    '.ag-act{align-self:stretch;font-size:.82rem;padding:6px 10px;border-radius:10px;background:rgba(34,197,94,.12);border:1px solid rgba(34,197,94,.4)}',
    '.ag-act.bad{background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.5)}',
    '.ag-pend{align-self:stretch;padding:10px 12px;border-radius:12px;border:1px solid var(--accent,#38bdf8);background:var(--surface-2,#1a2138)}',
    '.ag-pend h4{margin:0 0 6px;font-size:.85rem}.ag-pend li{font-size:.85rem;margin:4px 0}.ag-pend li.d{color:#f87171;font-weight:700}',
    '.ag-pend .r{display:flex;gap:8px;margin-top:10px}',
    '.ag-pend button{flex:1;padding:8px;border-radius:10px;border:0;font:700 .85rem inherit;cursor:pointer}',
    '.ag-ok{background:#16a34a;color:#fff}.ag-no{background:var(--surface,#2a324d);color:inherit}',
    '.ag-in{display:flex;gap:8px;padding:10px;border-top:1px solid var(--glass-border,#334)}',
    '.ag-in textarea{flex:1;resize:none;height:44px;border-radius:12px;padding:10px;background:var(--surface-2,#1a2138);color:inherit;border:1px solid var(--glass-border,#334);font:inherit}',
    '.ag-in button{width:46px;border-radius:12px;border:0;background:var(--accent,#38bdf8);color:#000;cursor:pointer;font-size:1rem}',
    '.ag-chips{display:flex;gap:6px;flex-wrap:wrap}.ag-chips button{font-size:.78rem;padding:5px 10px;border-radius:999px;border:1px solid var(--glass-border,#334);background:none;color:inherit;cursor:pointer}'
  ].join('');
  document.head.appendChild(css);

  var fab = document.createElement('button'); fab.id = 'ag-fab'; fab.innerHTML = '<i class="fas fa-robot"></i><span>المساعد الإداري</span>';
  var win = document.createElement('div'); win.id = 'ag-win';
  win.innerHTML = '<div class="ag-head"><i class="fas fa-robot"></i><b>المساعد الإداري<small>بيتحكم في المدرسة ومهارة، وبيستأذنك قبل أي تغيير</small></b><button id="ag-new" title="محادثة جديدة"><i class="fas fa-rotate"></i></button><button id="ag-x"><i class="fas fa-xmark"></i></button></div><div id="ag-log"></div><div class="ag-in"><textarea id="ag-t" placeholder="اكتب طلبك… مثلًا: ضيف إعلان إجازة يوم الخميس"></textarea><button id="ag-s"><i class="fas fa-paper-plane"></i></button></div>';
  document.body.appendChild(fab); document.body.appendChild(win);
  var log = win.querySelector('#ag-log'), ta = win.querySelector('#ag-t');

  function add(cls, text) { var d = document.createElement('div'); d.className = cls; d.textContent = text; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
  function welcome() {
    log.innerHTML = ''; add('ag-m a', 'أهلًا 👋 أنا بنفّذ طلباتك على الموقع: إعلانات، دروس، طلاب، جداول، نقاط، صيانة، وكمان شركات وكورسات وفرص مهارة. أي تغيير هعرضه عليك الأول.');
    var c = document.createElement('div'); c.className = 'ag-chips';
    ['ملخص حالة الموقع', 'بلاغات الصيانة المعلّقة', 'آخر الإعلانات', 'فرص التدريب المفتوحة في مهارة'].forEach(function (t) { var b = document.createElement('button'); b.textContent = t; b.onclick = function () { ta.value = t; send(); }; c.appendChild(b); });
    log.appendChild(c);
  }
  function show() {
    var admin = false; try { admin = !!(window.firebase && firebase.auth && firebase.auth().currentUser); } catch (e) {}
    fab.classList.toggle('show', !!tok());
  }
  setInterval(show, 1500); show();
  fab.onclick = function () { win.classList.toggle('open'); if (win.classList.contains('open') && !log.children.length) welcome(); };
  win.querySelector('#ag-x').onclick = function () { win.classList.remove('open'); };
  win.querySelector('#ag-new').onclick = function () { if (sid) fetch('api/agent/session/' + sid, { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok() } }); sid = null; welcome(); };

  function api(path, body) {
    return fetch('api/agent/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok() }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.message || 'خطأ'); e.code = j.error; throw e; } return j; }); });
  }
  function render(j) {
    if (j.sid) sid = j.sid;
    (j.actions || []).forEach(function (a) { if (a.read) return; var d = add('ag-act' + (a.ok ? '' : ' bad'), (a.ok ? '✅ اتنفّذ: ' : a.rejected ? '🚫 اتلغى: ' : '❌ فشل: ') + (a.summary || a.tool)); });
    if (j.reply) add('ag-m a', j.reply);
    if (j.pending && j.pending.length) {
      var box = document.createElement('div'); box.className = 'ag-pend';
      box.innerHTML = '<h4>محتاج موافقتك على ' + j.pending.length + ' عملية:</h4><ul>' + j.pending.map(function (p) { return '<li class="' + (p.dangerous ? 'd' : '') + '">' + esc(p.summary) + '</li>'; }).join('') + '</ul><div class="r"><button class="ag-ok">نفّذ</button><button class="ag-no">إلغاء</button></div>';
      box.querySelector('.ag-ok').onclick = function () { decide(box, true); }; box.querySelector('.ag-no').onclick = function () { decide(box, false); };
      log.appendChild(box); log.scrollTop = log.scrollHeight;
    }
  }
  function lock(v) { busy = v; win.querySelector('#ag-s').disabled = v; }
  function decide(box, approve) {
    if (busy) return; box.remove(); lock(true); var w = add('ag-m a', '…');
    api('confirm', { sid: sid, approve: approve }).then(function (j) { w.remove(); render(j); }).catch(function (e) { w.remove(); add('ag-m e', e.message); }).then(function () { lock(false); });
  }
  function send() {
    var t = ta.value.trim(); if (!t || busy) return; ta.value = ''; var ch = log.querySelector('.ag-chips'); if (ch) ch.remove();
    log.querySelectorAll('.ag-pend').forEach(function (p) { p.remove(); });
    add('ag-m u', t); lock(true); var w = add('ag-m a', '…');
    api('chat', { sid: sid, message: t }).then(function (j) { w.remove(); render(j); }).catch(function (e) { w.remove(); add('ag-m e', e.message); if (e.code === 'no_session') sid = null; }).then(function () { lock(false); });
  }
  win.querySelector('#ag-s').onclick = send;
  ta.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
})();
