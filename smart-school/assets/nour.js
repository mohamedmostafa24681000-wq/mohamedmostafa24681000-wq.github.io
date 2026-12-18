/* Nour — the student assistant (modes, not just a chat box). Mounted automatically by core.js */
(function () {
  'use strict';
  if (window.__nourLoaded) return; window.__nourLoaded = true;
  var SS = window.SS, t = function (k) { return SS.t(k); }, esc = SS.esc;
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    sget: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    sset: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  };

  var MODES = [
    ['coach', 'fa-user-clock'], ['explain', 'fa-lightbulb'], ['homework', 'fa-pen-to-square'], ['quiz', 'fa-circle-question'],
    ['summary', 'fa-list-check'], ['plan', 'fa-calendar-check'], ['general', 'fa-comments']
  ];
  var GRADES_AR = ['الأول الابتدائي','الثاني الابتدائي','الثالث الابتدائي','الرابع الابتدائي','الخامس الابتدائي','السادس الابتدائي','الأول الإعدادي','الثاني الإعدادي','الثالث الإعدادي','الأول الثانوي','الثاني الثانوي','الثالث الثانوي'];
  var GRADES_EN = ['Primary 1','Primary 2','Primary 3','Primary 4','Primary 5','Primary 6','Prep 1','Prep 2','Prep 3','Secondary 1','Secondary 2','Secondary 3'];

  var st = {
    open: false, busy: false, mode: store.get('ss.nour.mode', 'coach'),
    grade: store.get('ss.nour.grade', ''),
    sid: store.sget('ss.nour.sid') || ('s' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)),
    ctrl: null
  };
  store.sset('ss.nour.sid', st.sid);

  var css = document.createElement('style');
  css.textContent = [
    '#nour-fab{position:fixed;inset-block-end:22px;inset-inline-start:22px;z-index:900;height:56px;padding:0 20px 0 14px;border-radius:18px;border:1px solid color-mix(in srgb,var(--brand-cyan) 55%,transparent);background:linear-gradient(135deg,var(--brand-electric),var(--brand-blue));color:#fff;font:700 .95rem var(--font-body);display:flex;align-items:center;gap:10px;cursor:pointer;box-shadow:0 8px 28px color-mix(in srgb,var(--brand-blue) 45%,transparent);transition:transform .15s,box-shadow .15s}',
    '#nour-fab:hover{transform:translateY(-2px);box-shadow:0 12px 34px color-mix(in srgb,var(--brand-blue) 60%,transparent)}',
    '#nour-fab .dot{width:34px;height:34px;border-radius:11px;background:rgba(255,255,255,.18);color:#fff;display:grid;place-items:center;font-size:1rem;animation:nourPulse 3.2s ease-in-out infinite}',
    '@keyframes nourPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,255,255,.35)}50%{box-shadow:0 0 0 8px rgba(255,255,255,0)}}',
    '@media(prefers-reduced-motion:reduce){#nour-fab .dot{animation:none}}',
    '#nour-win{position:fixed;inset-block-end:90px;inset-inline-start:22px;z-index:901;width:min(420px,calc(100vw - 24px));height:min(640px,calc(100vh - 110px));background:var(--glass-bg-strong);color:var(--ink);border:1px solid var(--glass-border);border-radius:20px;box-shadow:var(--shadow-lg),0 0 40px color-mix(in srgb,var(--accent) 14%,transparent);display:none;flex-direction:column;overflow:hidden;-webkit-backdrop-filter:blur(22px);backdrop-filter:blur(22px)}',
    '#nour-win.open{display:flex;animation:nourIn .22s ease-out}',
    '@keyframes nourIn{from{opacity:0;transform:translateY(12px) scale(.98)}to{opacity:1;transform:none}}',
    '@media(prefers-reduced-motion:reduce){#nour-win.open{animation:none}}',
    '.nour-head{display:flex;align-items:center;gap:10px;padding:13px 15px;border-bottom:1px solid var(--glass-border);background:var(--surface-2)}',
    '.nour-head .av{width:38px;height:38px;border-radius:12px;background:linear-gradient(135deg,var(--brand-cyan),var(--brand-electric));color:#fff;display:grid;place-items:center;box-shadow:0 0 18px color-mix(in srgb,var(--accent) 50%,transparent)}',
    '.nour-head b{font-size:1.1rem;display:block;line-height:1.2}',
    '.nour-head small{color:var(--muted)}',
    '.nour-head .sp{flex:1}',
    '.nour-modes{display:flex;gap:6px;padding:10px 12px;overflow-x:auto;border-bottom:1px solid var(--glass-border);scrollbar-width:thin}',
    '.nour-modes button{flex:none;display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:999px;border:1px solid var(--glass-border);background:var(--surface);color:var(--ink);font:600 .8rem var(--font-body);cursor:pointer;transition:border-color .15s,background .15s}',
    '.nour-modes button:hover{border-color:var(--accent)}',
    '.nour-modes button.on{background:color-mix(in srgb,var(--accent) 22%,transparent);border-color:var(--accent);color:var(--ink)}',
    '.nour-sub{display:flex;gap:8px;align-items:center;padding:8px 12px;font-size:.8rem;color:var(--muted);border-bottom:1px solid var(--glass-border)}',
    '.nour-sub select{margin-inline-start:auto;max-width:48%;padding:5px 9px;border-radius:9px;border:1px solid var(--glass-border);background:var(--field);color:var(--ink);font:500 .78rem var(--font-body)}',
    '.nour-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}',
    '.nour-m{max-width:88%;padding:10px 14px;border-radius:16px;font-size:.92rem;line-height:1.75;word-wrap:break-word;overflow-wrap:anywhere}',
    '.nour-m.bot{align-self:flex-start;background:var(--surface-2);border:1px solid var(--glass-border);border-end-start-radius:5px}',
    '.nour-m.me{align-self:flex-end;background:linear-gradient(135deg,var(--brand-electric),var(--brand-blue));color:#fff;border-end-end-radius:5px}',
    '.nour-m.err{background:color-mix(in srgb,var(--danger) 14%,var(--surface));border-color:var(--danger)}',
    '.nour-m p{margin:0 0 .5em}.nour-m p:last-child{margin:0}',
    '.nour-m ul,.nour-m ol{margin:.3em 0;padding-inline-start:1.3em}',
    '.nour-m code{background:var(--field);border:1px solid var(--glass-border);padding:0 5px;border-radius:5px;font-size:.85em;direction:ltr;unicode-bidi:embed}',
    '.nour-m a{color:inherit;font-weight:700;text-decoration:underline}',
    '.nour-dots i{display:inline-block;width:6px;height:6px;margin:0 2px;border-radius:50%;background:var(--muted);animation:nourDot 1s infinite}',
    '.nour-dots i:nth-child(2){animation-delay:.15s}.nour-dots i:nth-child(3){animation-delay:.3s}',
    '@keyframes nourDot{0%,80%,100%{opacity:.25}40%{opacity:1}}',
    '.nour-start{padding:2px 0}',
    '.nour-start .hint{color:var(--muted);font-size:.85rem;margin:6px 0 10px}',
    '.nour-start button{display:block;width:100%;text-align:start;padding:10px 13px;border-radius:12px;border:1px dashed var(--glass-border);background:transparent;color:var(--ink);font:500 .88rem var(--font-body);cursor:pointer}',
    '.nour-start button:hover{border-style:solid;border-color:var(--accent)}',
    '.nour-in{display:flex;gap:8px;padding:10px 12px;border-top:1px solid var(--glass-border);background:var(--surface-2);align-items:flex-end}',
    '.nour-in textarea{flex:1;resize:none;max-height:120px;min-height:42px;padding:10px 12px;border-radius:12px;border:1px solid var(--glass-border);background:var(--field);color:var(--ink);font:500 .92rem var(--font-body)}',
    '.nour-in textarea:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 25%,transparent)}',
    '.nour-in button{height:42px;width:46px;border-radius:12px;border:0;background:linear-gradient(135deg,var(--brand-electric),var(--brand-blue));color:#fff;cursor:pointer;font-size:1rem}',
    'html[dir="rtl"] .nour-in button i{transform:scaleX(-1)}',
    '.nour-in button[disabled]{opacity:.5}',
    '.nour-chips{display:flex;gap:6px;padding:8px 12px 0;overflow-x:auto;background:var(--surface-2);scrollbar-width:thin}',
    '.nour-chips:empty{display:none}',
    '.nour-chips button{flex:none;padding:6px 12px;border-radius:999px;border:1px solid var(--glass-border);background:var(--surface);color:var(--ink);font:600 .78rem var(--font-body);cursor:pointer}',
    '.nour-chips button:hover{border-color:var(--accent)}',
    '.nour-x{background:none;border:0;color:var(--muted);cursor:pointer;font-size:1rem;padding:6px;border-radius:8px}.nour-x:hover{background:var(--surface);color:var(--ink)}'
  ].join('\n');
  document.head.appendChild(css);

  var fab = document.createElement('button'); fab.id = 'nour-fab'; fab.setAttribute('data-no-i18n', '');
  var win = document.createElement('section'); win.id = 'nour-win'; win.setAttribute('data-no-i18n', ''); win.setAttribute('role', 'dialog');
  document.body.appendChild(fab); document.body.appendChild(win);

  function renderShell() {
    fab.setAttribute('aria-label', t('nour_open'));
    fab.innerHTML = '<span class="dot"><i class="fas fa-graduation-cap"></i></span><span>' + esc(t('nour_name')) + '</span>';
    win.setAttribute('aria-label', t('nour_name'));
    var grades = SS.lang === 'en' ? GRADES_EN : GRADES_AR;
    win.innerHTML =
      '<div class="nour-head"><div class="av"><i class="fas fa-graduation-cap"></i></div>' +
      '<div><b>' + esc(t('nour_name')) + '</b><small>' + esc(t('nour_sub')) + '</small></div><span class="sp"></span>' +
      '<button class="nour-x" id="nour-clear" title="' + esc(t('nour_clear')) + '" aria-label="' + esc(t('nour_clear')) + '"><i class="fas fa-rotate-right"></i></button>' +
      '<button class="nour-x" id="nour-close" title="' + esc(t('nour_close')) + '" aria-label="' + esc(t('nour_close')) + '"><i class="fas fa-xmark"></i></button></div>' +
      '<div class="nour-modes" role="tablist">' + MODES.map(function (m) {
        return '<button role="tab" data-mode="' + m[0] + '" class="' + (st.mode === m[0] ? 'on' : '') + '"><i class="fas ' + m[1] + '"></i>' + esc(t('mode_' + m[0])) + '</button>';
      }).join('') + '</div>' +
      '<div class="nour-sub"><i class="fas fa-user-graduate"></i><span>' + esc(t('nour_grade')) + '</span>' +
      '<select id="nour-grade"><option value="">' + esc(t('nour_grade_any')) + '</option>' +
      grades.map(function (g, i) { return '<option value="' + esc(GRADES_AR[i]) + '"' + (st.grade === GRADES_AR[i] ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select></div>' +
      '<div class="nour-msgs" id="nour-msgs" aria-live="polite"></div>' +
      '<div class="nour-in"><textarea id="nour-input" rows="1" placeholder="' + esc(t('nour_ph')) + '" maxlength="2000"></textarea>' +
      '<button id="nour-send" aria-label="' + esc(t('nour_send')) + '"><i class="fas fa-paper-plane"></i></button></div>';

    win.querySelector('#nour-close').onclick = toggle;
    win.querySelector('#nour-clear').onclick = clearChat;
    win.querySelector('#nour-send').onclick = function () { send(); };
    var inp = win.querySelector('#nour-input');
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    inp.addEventListener('input', function () { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 120) + 'px'; });
    win.querySelector('#nour-grade').onchange = function (e) { st.grade = e.target.value; store.set('ss.nour.grade', st.grade); };
    win.querySelectorAll('[data-mode]').forEach(function (b) {
      b.onclick = function () {
        st.mode = b.dataset.mode; store.set('ss.nour.mode', st.mode);
        win.querySelectorAll('[data-mode]').forEach(function (x) { x.classList.toggle('on', x === b); });
        if (!win.querySelector('.nour-m.me')) renderStart();
        renderChips();
        inp.placeholder = t('nour_ph'); inp.focus();
      };
    });
    renderStart();
  }

  /* quick replies for the study-coach flow */
  function renderChips() {
    var box = win.querySelector('#nour-chips'); if (!box) return;
    var started = !!win.querySelector('.nour-m.me');
    if (st.mode !== 'coach' || !started) { box.innerHTML = ''; return; }
    box.innerHTML = ['done', 'again', 'break', 'plan'].map(function (k) {
      return '<button type="button" data-chip="' + k + '">' + esc(t('chip_' + k)) + '</button>';
    }).join('');
    box.querySelectorAll('[data-chip]').forEach(function (b) { b.onclick = function () { send(t('chip_' + b.dataset.chip + '_msg')); }; });
  }
  function msgsEl() { return win.querySelector('#nour-msgs'); }
  function renderStart() {
    var box = msgsEl(); if (!box) return;
    box.innerHTML = '<div class="nour-m bot">' + esc(t('nour_hello')) + '</div>' +
      '<div class="nour-start"><div class="hint">' + esc(t('hint_' + st.mode)) + '</div>' +
      '<button type="button" id="nour-sample">' + esc(t('q_' + st.mode)) + '</button></div>';
    box.querySelector('#nour-sample').onclick = function () { send(t('q_' + st.mode)); };
  }

  /* minimal, safe markdown: escape first, then format */
  function fmt(text) {
    var s = esc(text);
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>')
         .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
         .replace(/\[([^\]]+)\]\(((?:[\w\-./]+\.html(?:\?[\w=&%-]*)?))\)/g, '<a href="$2">$1</a>')
         .replace(/(^|[\s(])((?:[\w-]+\/)?[\w-]+\.html(?:\?[\w=&%-]*)?)/g, '$1<a href="$2">$2</a>');
    var lines = s.split('\n'), out = [], list = null;
    function close() { if (list) { out.push('</' + list + '>'); list = null; } }
    lines.forEach(function (ln) {
      var ul = ln.match(/^\s*[-•*]\s+(.*)/), ol = ln.match(/^\s*\d+[.)]\s+(.*)/);
      if (ul) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push('<li>' + ul[1] + '</li>'); }
      else if (ol) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push('<li>' + ol[1] + '</li>'); }
      else { close(); if (ln.trim()) out.push('<p>' + ln + '</p>'); }
    });
    close();
    return out.join('');
  }

  function addMsg(cls, html) {
    var d = document.createElement('div'); d.className = 'nour-m ' + cls; d.innerHTML = html;
    var box = msgsEl(); box.appendChild(d); box.scrollTop = box.scrollHeight; return d;
  }

  function send(text) {
    var inp = win.querySelector('#nour-input');
    var msg = (text || inp.value).trim();
    if (!msg || st.busy) return;
    var start = win.querySelector('.nour-start'); if (start) start.remove();
    addMsg('me', '<p>' + esc(msg).replace(/\n/g, '<br>') + '</p>');
    inp.value = ''; inp.style.height = 'auto';
    st.busy = true; win.querySelector('#nour-send').disabled = true;
    if (window.SS_DEMO) {
      setTimeout(function () {
        addMsg('bot', '<p>' + esc(SS.lang === 'en' ? 'This is a static demo of the site. Nour (the AI assistant) runs on the server, so it is switched off here.' : 'دي نسخة تجريبية من الموقع. المساعد «نور» بيشتغل على السيرفر، فمش شغال هنا.') + '</p>');
        st.busy = false; var b = win.querySelector('#nour-send'); if (b) b.disabled = false;
      }, 400);
      return;
    }

    var bot = addMsg('bot', '<span class="nour-dots" aria-label="' + esc(t('nour_thinking')) + '"><i></i><i></i><i></i></span>');
    var full = '', gotAny = false;
    st.ctrl = new AbortController();

    fetch(SS.apiBase + '/api/chat/stream', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: st.ctrl.signal,
      body: JSON.stringify({ message: msg, sessionId: st.sid, mode: st.mode, lang: SS.lang, grade: st.grade })
    }).then(function (res) {
      if (!res.ok) return res.json().catch(function () { return {}; }).then(function (j) { throw { code: j.error || 'generic' }; });
      var reader = res.body.getReader(), dec = new TextDecoder(), buf = '';
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) return;
          buf += dec.decode(r.value, { stream: true });
          var parts = buf.split('\n\n'); buf = parts.pop();
          for (var i = 0; i < parts.length; i++) {
            var line = parts[i].trim(); if (line.indexOf('data:') !== 0) continue;
            var j; try { j = JSON.parse(line.slice(5)); } catch (e) { continue; }
            if (j.error) throw { code: j.error };
            if (j.chunk) { gotAny = true; full += j.chunk; bot.innerHTML = fmt(full); msgsEl().scrollTop = msgsEl().scrollHeight; }
          }
          return pump();
        });
      }
      return pump();
    }).then(function () {
      if (!gotAny) throw { code: 'ai_unavailable' };
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return;
      var code = e && e.code ? e.code : 'network';
      var key = 'err_' + code; var m = t(key); if (m === key) m = t('err_generic');
      if (gotAny) { bot.insertAdjacentHTML('beforeend', '<p><em>' + esc(m) + '</em></p>'); }
      else { bot.classList.add('err'); bot.innerHTML = '<p>' + esc(m) + '</p>'; }
    }).then(function () {
      st.busy = false; var b = win.querySelector('#nour-send'); if (b) b.disabled = false; renderChips(); inp.focus();
    });
  }

  function clearChat() {
    if (st.ctrl) st.ctrl.abort();
    fetch(SS.apiBase + '/api/chat/' + encodeURIComponent(st.sid), { method: 'DELETE' }).catch(function () {});
    st.sid = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    store.sset('ss.nour.sid', st.sid);
    st.busy = false; win.querySelector('#nour-send').disabled = false; renderStart(); renderChips();
  }

  function toggle() {
    st.open = !st.open; win.classList.toggle('open', st.open);
    fab.style.display = st.open && innerWidth < 520 ? 'none' : '';
    if (st.open) setTimeout(function () { var i = win.querySelector('#nour-input'); if (i) i.focus(); }, 50);
  }
  /* Public API: SS.nour.ask('اشرح لي درس X', 'explain') opens the assistant with a prefilled question */
  SS.nour = {
    ask: function (text, mode) {
      if (mode && MODES.some(function (m) { return m[0] === mode; })) { st.mode = mode; store.set('ss.nour.mode', mode); }
      if (!st.open) toggle();
      renderShell(); win.classList.add('open');
      var i = win.querySelector('#nour-input'); if (i) { i.value = text || ''; i.focus(); }
    }
  };
  fab.onclick = toggle;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st.open) toggle(); });
  document.addEventListener('ss:lang', function () { var o = st.open; renderShell(); win.classList.toggle('open', o); });
  renderShell();
})();
