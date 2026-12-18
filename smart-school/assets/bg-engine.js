/* Smart School — shared animated background engine.
   ONE canvas + ONE loop for the whole site. Each page picks a theme (accent colours + scene).
   Decorative only: pointer-events none, paused when the tab is hidden, honours prefers-reduced-motion. */
(function () {
  'use strict';
  var SS = window.SS = window.SS || {};
  var root = document.documentElement;

  var THEMES = {
    horizon:   { accent: '#0EA5E9', accent2: '#F59E0B', scene: 'horizon',   density: 1,   motion: 1 },
    network:   { accent: '#06B6D4', accent2: '#8B5CF6', scene: 'network',   density: 1,   motion: 1 },
    comm:      { accent: '#0EA5E9', accent2: '#F59E0B', scene: 'network',   density: .8,  motion: .9 },
    library:   { accent: '#06B6D4', accent2: '#8B5CF6', scene: 'library',   density: 1,   motion: 1 },
    timeline:  { accent: '#3B82F6', accent2: '#F59E0B', scene: 'timeline',  density: 1,   motion: .9 },
    focus:     { accent: '#38BDF8', accent2: '#F59E0B', scene: 'rings',     density: .8,  motion: .8 },
    arena:     { accent: '#F59E0B', accent2: '#0EA5E9', scene: 'beams',     density: 1,   motion: 1.2 },
    blueprint: { accent: '#14B8A6', accent2: '#F59E0B', scene: 'blueprint', density: 1,   motion: .9 },
    calm:      { accent: '#38BDF8', accent2: '#14B8A6', scene: 'circles',   density: .8,  motion: .7 },
    command:   { accent: '#2563EB', accent2: '#06B6D4', scene: 'grid',      density: .6,  motion: .6 }
  };
  var FILES = { 'index.html': 'horizon', '': 'horizon', 'about.html': 'horizon', 'announcements.html': 'comm', 'schedule.html': 'timeline', 'lessons.html': 'library', 'summery.html': 'library',
    'exam.html': 'focus', 'points.html': 'focus', 'star.html': 'focus', 'league.html': 'arena', 'maintenance.html': 'blueprint', 'students.html': 'calm', 'admin.html': 'command', 'page.html': 'network' };
  SS.PAGE_THEMES = THEMES;
  SS.pageThemeKey = function () {
    var f = (location.pathname.split('/').pop() || '').toLowerCase();
    return window.SS_PAGE_THEME || root.getAttribute('data-page-theme') || FILES[f] || 'network';
  };

  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')'; }
  var R = Math.random, TAU = Math.PI * 2;
  var E = { cv: null, ctx: null, w: 0, h: 0, raf: 0, last: 0, acc: 0, t: 0, theme: null, key: '', c1: [14, 165, 233], c2: [245, 158, 11], S: null, rtl: true };

  var SCENES = {
    network: {
      init: function () {
        var n = Math.round((E.w < 700 ? 22 : 42) * E.theme.density), s = { nodes: [], pulses: [], next: 1 };
        for (var i = 0; i < n; i++) s.nodes.push({ x: R() * E.w, y: R() * E.h, vx: (R() - .5) * 14, vy: (R() - .5) * 14, r: 1.2 + R() * 1.8 });
        return s;
      },
      draw: function (dt) {
        var c = E.ctx, s = E.S, D = E.w < 700 ? 110 : 150, N = s.nodes, i, j;
        for (i = 0; i < N.length; i++) { var a = N[i]; a.x += a.vx * dt * E.theme.motion; a.y += a.vy * dt * E.theme.motion; if (a.x < -20) a.x = E.w + 20; if (a.x > E.w + 20) a.x = -20; if (a.y < -20) a.y = E.h + 20; if (a.y > E.h + 20) a.y = -20; }
        c.lineWidth = 1;
        for (i = 0; i < N.length; i++) for (j = i + 1; j < N.length; j++) {
          var dx = N[i].x - N[j].x, dy = N[i].y - N[j].y, d = dx * dx + dy * dy;
          if (d < D * D) { c.strokeStyle = rgba(E.c1, (1 - Math.sqrt(d) / D) * .22); c.beginPath(); c.moveTo(N[i].x, N[i].y); c.lineTo(N[j].x, N[j].y); c.stroke(); }
        }
        for (i = 0; i < N.length; i++) { c.fillStyle = rgba(i % 7 === 0 ? E.c2 : E.c1, .5); c.beginPath(); c.arc(N[i].x, N[i].y, N[i].r, 0, TAU); c.fill(); }
        s.next -= dt;
        if (s.next <= 0 && N.length > 3) { s.next = 1.2 + R() * 2; var p = N[(R() * N.length) | 0], q = N[(R() * N.length) | 0]; if (p !== q) s.pulses.push({ a: p, b: q, t: 0 }); }
        for (i = s.pulses.length - 1; i >= 0; i--) { var u = s.pulses[i]; u.t += dt * .7; if (u.t >= 1) { s.pulses.splice(i, 1); continue; } var x = u.a.x + (u.b.x - u.a.x) * u.t, y = u.a.y + (u.b.y - u.a.y) * u.t; var g = c.createRadialGradient(x, y, 0, x, y, 12); g.addColorStop(0, rgba(E.c1, .85)); g.addColorStop(1, rgba(E.c1, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, 12, 0, TAU); c.fill(); }
      }
    },
    horizon: {
      init: function () { var n = Math.round((E.w < 700 ? 18 : 36) * E.theme.density), p = []; for (var i = 0; i < n; i++) p.push({ x: R() * E.w, y: R() * E.h, v: 6 + R() * 12, r: .8 + R() * 1.6, ph: R() * TAU }); return { p: p }; },
      draw: function (dt) {
        var c = E.ctx, w = E.w, h = E.h, t = E.t;
        var g = c.createRadialGradient(w / 2, h * 1.02, 0, w / 2, h * 1.02, Math.max(w, h) * .7); g.addColorStop(0, rgba(E.c1, .28)); g.addColorStop(.5, rgba(E.c1, .08)); g.addColorStop(1, rgba(E.c1, 0)); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (var k = 0; k < 3; k++) {
          var ang = Math.sin(t * .07 * E.theme.motion + k * 2.1) * .35 + (k - 1) * .5, bx = w * (.25 + k * .25), len = h * 1.2, wd = w * .09;
          c.save(); c.translate(bx, h * 1.05); c.rotate(ang); var bg = c.createLinearGradient(0, 0, 0, -len); bg.addColorStop(0, rgba(k === 1 ? E.c2 : E.c1, .10)); bg.addColorStop(1, rgba(E.c1, 0));
          c.fillStyle = bg; c.beginPath(); c.moveTo(-wd * .2, 0); c.lineTo(wd * .2, 0); c.lineTo(wd, -len); c.lineTo(-wd, -len); c.closePath(); c.fill(); c.restore();
        }
        c.fillStyle = rgba(E.c1, .55);
        E.S.p.forEach(function (p) { p.y -= p.v * dt * E.theme.motion; p.ph += dt; if (p.y < -10) { p.y = h + 10; p.x = R() * w; } c.globalAlpha = .35 + .35 * Math.sin(p.ph); c.beginPath(); c.arc(p.x + Math.sin(p.ph * .6) * 10, p.y, p.r, 0, TAU); c.fill(); });
        c.globalAlpha = 1;
      }
    },
    library: {
      init: function () { var n = Math.round((E.w < 700 ? 6 : 11) * E.theme.density), d = []; for (var i = 0; i < n; i++) d.push({ x: R() * E.w, y: R() * E.h, w: 50 + R() * 50, v: 5 + R() * 9, r: (R() - .5) * .5, rv: (R() - .5) * .04, c: R() < .3 ? 2 : 1 }); return { d: d }; },
      draw: function (dt) {
        var c = E.ctx; c.lineWidth = 1.2;
        E.S.d.forEach(function (d) {
          d.y -= d.v * dt * E.theme.motion; d.r += d.rv * dt; if (d.y < -d.w * 1.5) { d.y = E.h + d.w; d.x = R() * E.w; }
          var col = d.c === 2 ? E.c2 : E.c1, h = d.w * 1.3; c.save(); c.translate(d.x, d.y); c.rotate(d.r);
          c.strokeStyle = rgba(col, .26); c.fillStyle = rgba(col, .035); c.beginPath(); if (c.roundRect) c.roundRect(-d.w / 2, -h / 2, d.w, h, 6); else c.rect(-d.w / 2, -h / 2, d.w, h); c.fill(); c.stroke();
          c.strokeStyle = rgba(col, .16); for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-d.w / 2 + 8, -h / 2 + 14 + i * 11); c.lineTo(d.w / 2 - 8 - (i === 3 ? 14 : 0), -h / 2 + 14 + i * 11); c.stroke(); } c.restore();
        });
      }
    },
    timeline: {
      init: function () { var dots = [], n = Math.round(14 * E.theme.density); for (var i = 0; i < n; i++) dots.push({ row: (R() * 12) | 0, x: R() * E.w, v: 30 + R() * 50 }); return { dots: dots }; },
      draw: function (dt) {
        var c = E.ctx, w = E.w, h = E.h, gap = 84, t = E.t; c.lineWidth = 1;
        c.strokeStyle = rgba(E.c1, .08); for (var y = gap; y < h; y += gap) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } for (var x = gap * 2; x < w; x += gap * 2) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
        E.S.dots.forEach(function (d) { d.x += d.v * dt * E.theme.motion; if (d.x > w + 40) { d.x = -40; d.row = (R() * 12) | 0; } var y = gap * (d.row + 1); if (y > h) return; var g = c.createLinearGradient(d.x - 60, 0, d.x, 0); g.addColorStop(0, rgba(E.c1, 0)); g.addColorStop(1, rgba(E.c1, .55)); c.strokeStyle = g; c.lineWidth = 1.5; c.beginPath(); c.moveTo(d.x - 60, y); c.lineTo(d.x, y); c.stroke(); c.fillStyle = rgba(E.c1, .85); c.beginPath(); c.arc(d.x, y, 2.2, 0, TAU); c.fill(); });
        var cx = w * (E.rtl ? .14 : .86), cy = h * .2, r = Math.min(70, w * .1);
        c.lineWidth = 1.5; c.strokeStyle = rgba(E.c2, .22 + .08 * Math.sin(t * 1.2)); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
        c.strokeStyle = rgba(E.c2, .3); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(t * .3) * r * .8, cy + Math.sin(t * .3) * r * .8); c.stroke();
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(t * .025) * r * .5, cy + Math.sin(t * .025) * r * .5); c.stroke();
      }
    },
    rings: {
      init: function () { return {}; },
      draw: function () {
        var c = E.ctx, cx = E.w * .5, cy = E.h * .42, max = Math.max(E.w, E.h) * .65, t = E.t * .05 * E.theme.motion; c.lineWidth = 1.3;
        for (var i = 0; i < 6; i++) { var f = (t + i / 6) % 1, r = f * max; c.strokeStyle = rgba(i % 3 === 0 ? E.c2 : E.c1, (1 - f) * .2); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); }
        var g = c.createRadialGradient(cx, cy, 0, cx, cy, max * .5); g.addColorStop(0, rgba(E.c1, .10)); g.addColorStop(1, rgba(E.c1, 0)); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, max * .5, 0, TAU); c.fill();
      }
    },
    beams: {
      init: function () { return {}; },
      draw: function () {
        var c = E.ctx, w = E.w, h = E.h, t = E.t * E.theme.motion;
        [[.08, 0], [.92, 1], [.5, 2]].forEach(function (b) {
          var ang = Math.sin(t * .08 + b[1] * 2) * .28 + (b[0] < .5 ? .5 : b[0] > .5 ? -.5 : 0), len = h * 1.5, wd = w * .14;
          c.save(); c.translate(w * b[0], -10); c.rotate(ang); var g = c.createLinearGradient(0, 0, 0, len); g.addColorStop(0, rgba(b[1] === 2 ? E.c2 : E.c1, .14)); g.addColorStop(1, rgba(E.c1, 0));
          c.fillStyle = g; c.beginPath(); c.moveTo(-wd * .15, 0); c.lineTo(wd * .15, 0); c.lineTo(wd, len); c.lineTo(-wd, len); c.closePath(); c.fill(); c.restore();
        });
        c.lineWidth = 1.5; c.strokeStyle = rgba(E.c1, .10);
        c.beginPath(); c.arc(w / 2, h * 1.05, Math.min(w, h) * .55, Math.PI, TAU); c.stroke(); c.beginPath(); c.moveTo(0, h * .84); c.lineTo(w, h * .84); c.stroke();
        c.beginPath(); c.arc(w / 2, h * .84, 40, 0, TAU); c.stroke();
      }
    },
    blueprint: {
      init: function () { var n = []; for (var i = 0; i < 9; i++) n.push({ x: ((R() * (E.w / 48)) | 0) * 48, y: ((R() * (E.h / 48)) | 0) * 48, ph: R() * TAU }); return { n: n, shapes: [[.1, .18, 160, 100], [.7, .55, 220, 130], [.3, .72, 120, 80]] }; },
      draw: function () {
        var c = E.ctx, w = E.w, h = E.h, t = E.t * E.theme.motion; c.lineWidth = 1;
        c.strokeStyle = rgba(E.c1, .06); for (var x = 0; x < w; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (var y = 0; y < h; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        c.strokeStyle = rgba(E.c1, .16); E.S.shapes.forEach(function (s) { var x = s[0] * w, y = s[1] * h; c.strokeRect(x, y, s[2], s[3]); c.beginPath(); c.moveTo(x, y); c.lineTo(x + s[2], y + s[3]); c.moveTo(x + s[2], y); c.lineTo(x, y + s[3]); c.stroke(); });
        var sx = ((t * 40) % (w + 300)) - 150, g = c.createLinearGradient(sx - 120, 0, sx, 0); g.addColorStop(0, rgba(E.c1, 0)); g.addColorStop(1, rgba(E.c1, .16)); c.fillStyle = g; c.fillRect(sx - 120, 0, 120, h); c.fillStyle = rgba(E.c1, .35); c.fillRect(sx, 0, 1.5, h);
        E.S.n.forEach(function (n) { c.strokeStyle = rgba(E.c2, .22 + .18 * Math.sin(t * 1.4 + n.ph)); c.beginPath(); c.arc(n.x, n.y, 7 + 2 * Math.sin(t + n.ph), 0, TAU); c.stroke(); });
      }
    },
    circles: {
      init: function () { var a = []; for (var i = 0; i < 6; i++) a.push({ x: R() * E.w, y: R() * E.h, r: 90 + R() * 170, vx: (R() - .5) * 9, vy: (R() - .5) * 9, k: i % 3 === 0 ? 2 : 1 }); return { a: a }; },
      draw: function (dt) {
        var c = E.ctx; E.S.a.forEach(function (o) {
          o.x += o.vx * dt * E.theme.motion; o.y += o.vy * dt * E.theme.motion; if (o.x < -o.r) o.x = E.w + o.r; if (o.x > E.w + o.r) o.x = -o.r; if (o.y < -o.r) o.y = E.h + o.r; if (o.y > E.h + o.r) o.y = -o.r;
          var col = o.k === 2 ? E.c2 : E.c1, g = c.createRadialGradient(o.x, o.y, o.r * .2, o.x, o.y, o.r); g.addColorStop(0, rgba(col, .10)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(o.x, o.y, o.r, 0, TAU); c.fill();
          c.strokeStyle = rgba(col, .10); c.lineWidth = 1; c.beginPath(); c.arc(o.x, o.y, o.r * .7, 0, TAU); c.stroke();
        });
      }
    },
    grid: {
      init: function () { var p = []; for (var i = 0; i < 14; i++) p.push({ x: R() * E.w, y: E.h * (.45 + R() * .55), ph: R() * TAU }); return { p: p }; },
      draw: function () {
        var c = E.ctx, w = E.w, h = E.h, hy = h * .42, t = E.t * E.theme.motion * .25; c.lineWidth = 1;
        for (var i = 0; i < 14; i++) { var f = ((i / 14) + (t % (1 / 14))) % 1, y = hy + (h - hy) * f * f; c.strokeStyle = rgba(E.c1, .03 + .13 * f); c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        for (var k = -14; k <= 14; k++) { c.strokeStyle = rgba(E.c1, .07); c.beginPath(); c.moveTo(w / 2 + k * w * .02, hy); c.lineTo(w / 2 + k * w * .16, h); c.stroke(); }
        var sx = ((E.t * 22 * E.theme.motion) % (w + 400)) - 200, g = c.createLinearGradient(sx - 160, 0, sx + 160, 0); g.addColorStop(0, rgba(E.c2, 0)); g.addColorStop(.5, rgba(E.c2, .07)); g.addColorStop(1, rgba(E.c2, 0)); c.fillStyle = g; c.fillRect(sx - 160, 0, 320, h);
        E.S.p.forEach(function (p) { var a = .25 + .25 * Math.sin(E.t * 1.2 + p.ph); c.fillStyle = rgba(E.c1, a); c.beginPath(); c.arc(p.x, p.y, 2, 0, TAU); c.fill(); });
      }
    }
  };

  function applyTheme(key) {
    E.key = THEMES[key] ? key : 'network'; E.theme = THEMES[E.key];
    E.c1 = rgb(E.theme.accent); E.c2 = rgb(E.theme.accent2);
    root.style.setProperty('--accent', E.theme.accent); root.style.setProperty('--accent-2', E.theme.accent2);
    root.setAttribute('data-page-scene', E.theme.scene);
  }
  function size() {
    if (!E.cv) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    E.w = innerWidth; E.h = innerHeight; E.cv.width = Math.round(E.w * dpr); E.cv.height = Math.round(E.h * dpr);
    E.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); E.rtl = root.dir === 'rtl';
    E.S = SCENES[E.theme.scene].init(); frame(0);
  }
  function frame(dt) {
    if (!E.ctx) return;
    E.t += dt; E.ctx.clearRect(0, 0, E.w, E.h);
    E.ctx.globalAlpha = 1; E.ctx.lineWidth = 1; SCENES[E.theme.scene].draw(dt || 0);
  }
  function loop(ts) {
    E.raf = requestAnimationFrame(loop);
    var dt = E.last ? (ts - E.last) / 1000 : 0; E.last = ts; E.acc += dt;
    if (E.acc < 1 / 30) return;                         // ~30fps is plenty for ambient motion and halves the CPU cost
    var step = Math.min(E.acc, .06); E.acc = 0; frame(step);
  }
  function start() {
    if (E.raf || !E.cv) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { frame(0); return; }
    E.last = 0; E.acc = 0; E.raf = requestAnimationFrame(loop);
  }
  function stop() { if (E.raf) cancelAnimationFrame(E.raf); E.raf = 0; }
  function mode() { var m = root.getAttribute('data-bg') || 'full'; return m === 'symbols' ? 'full' : m === 'aurora' ? 'lights' : m; }
  function debounce(f, ms) { var t; return function () { clearTimeout(t); t = setTimeout(f, ms); }; }
  function build() {
    var m = mode();
    if (!document.querySelector('.ss-lights')) {
      var l = document.createElement('div'); l.className = 'ss-lights'; l.setAttribute('aria-hidden', 'true'); l.innerHTML = '<i></i><i></i><i></i>';
      var v = document.createElement('div'); v.className = 'ss-vignette'; v.setAttribute('aria-hidden', 'true'); document.body.prepend(v); document.body.prepend(l);
    }
    if (!E.cv) {
      var c = document.createElement('canvas'); c.id = 'ss-bg-canvas'; c.setAttribute('aria-hidden', 'true'); document.body.prepend(c);
      E.cv = c; E.ctx = c.getContext('2d'); window.addEventListener('resize', debounce(size, 150));
      document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (mode() === 'full') start(); });
    }
    if (m === 'full') { size(); start(); } else { stop(); if (E.ctx) E.ctx.clearRect(0, 0, E.w, E.h); }
  }

  SS.bg = { set: function (key) { applyTheme(key); if (E.cv) size(); }, refresh: build, key: function () { return E.key; } };
  SS.setBackground = function (style) { SS.settings = SS.settings || {}; SS.settings.bg = style; root.setAttribute('data-bg', style); build(); };
  SS.bgInit = build;
  applyTheme(SS.pageThemeKey());
})();
