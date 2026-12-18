/* Smart School — admin dashboard. Everything the site shows is controlled from here. */
(function () {
  'use strict';
  var SS = window.SS, esc = SS.esc;
  var L = function (a, e) { return SS.lang === 'en' ? e : a; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var app = document.getElementById('app');
  var db, auth, view = 'overview', badges = {};
  var DAYS = [['sun', 'الأحد', 'Sunday'], ['mon', 'الإثنين', 'Monday'], ['tue', 'الثلاثاء', 'Tuesday'], ['wed', 'الأربعاء', 'Wednesday'], ['thu', 'الخميس', 'Thursday']];
  var GRADE_OPTS = [[1, 'الصف الأول', 'Grade 1'], [2, 'الصف الثاني', 'Grade 2'], [3, 'الصف الثالث', 'Grade 3']];
  var ICONS = ['fa-house', 'fa-bullhorn', 'fa-calendar-days', 'fa-circle-play', 'fa-book-open', 'fa-medal', 'fa-star', 'fa-futbol', 'fa-screwdriver-wrench', 'fa-user-shield', 'fa-circle-info', 'fa-file', 'fa-flask', 'fa-music', 'fa-palette', 'fa-bus', 'fa-utensils', 'fa-camera', 'fa-trophy', 'fa-users', 'fa-link', 'fa-envelope', 'fa-phone', 'fa-map-location-dot', 'fa-graduation-cap', 'fa-heart'];

  /* ───────────── tiny UI helpers ───────────── */
  function toast(m) { SS.toast(m); }
  function modal(html, cls) {
    var bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = '<div class="ss-card glass-modal modal ' + (cls || '') + '" role="dialog">' + html + '</div>';
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) bg.remove(); });
    document.body.appendChild(bg); SS.translate && 0;
    return { el: bg, box: bg.firstChild, close: function () { bg.remove(); } };
  }
  function confirmDel(msg) { return window.confirm(msg || L('متأكد من الحذف؟ لا يمكن التراجع.', 'Delete this? This cannot be undone.')); }
  function fmtDate(ts) { try { return new Date(ts).toLocaleDateString(SS.lang === 'en' ? 'en-GB' : 'ar-EG'); } catch (e) { return ''; } }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function arr(obj) { return obj ? Object.keys(obj).map(function (k) { var v = obj[k]; if (v && typeof v === 'object' && !v.id) v.id = k; return v; }) : []; }
  function opt(v, a, e, sel) { return '<option value="' + esc(v) + '"' + (String(sel) === String(v) ? ' selected' : '') + '>' + esc(L(a, e)) + '</option>'; }
  function imgToData(file, max) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onerror = rej;
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var s = Math.min(1, (max || 360) / Math.max(im.width, im.height)), c = document.createElement('canvas');
          c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .82));
        };
        im.onerror = rej; im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function csvDownload(name, rows) {
    var csv = rows.map(function (r) { return r.map(function (c) { c = c == null ? '' : String(c).replace(/"/g, '""'); return '"' + c + '"'; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = name + '.csv'; a.click();
  }

  /* shared reference data (kept live so selects always show current names) */
  var REF = {}, refCbs = {};
  function ref(path) {
    if (!REF[path]) { REF[path] = {}; db.ref(path).on('value', function (s) { REF[path] = s.val() || {}; (refCbs[path] || []).forEach(function (f) { f(); }); }); }
    return REF[path];
  }
  function onRef(path, f) { ref(path); (refCbs[path] = refCbs[path] || []).push(f); }
  function refLabel(path, id, key) { var o = ref(path)[id]; return o ? (o[key || 'name'] || id) : (id || ''); }

  /* ───────────── schemas for the generic CRUD pages ───────────── */
  var ST = {
    students: { path: 'students', icon: 'fa-user-graduate', ar: 'الطلاب', en: 'Students', cols: ['photo', 'name', 'classId', 'guardian', 'guardianPhone'], sort: 'name', fields: [
      { k: 'photo', t: 'image', ar: 'الصورة', en: 'Photo', full: 1 },
      { k: 'name', t: 'text', req: 1, ar: 'اسم الطالب', en: 'Student name', full: 1 },
      { k: 'classId', t: 'select', from: 'classes', ar: 'الفصل', en: 'Class' },
      { k: 'gender', t: 'select', opts: [['m', 'ذكر', 'Male'], ['f', 'أنثى', 'Female']], ar: 'النوع', en: 'Gender' },
      { k: 'birth', t: 'date', ar: 'تاريخ الميلاد', en: 'Date of birth' },
      { k: 'guardian', t: 'text', ar: 'ولي الأمر', en: 'Guardian' },
      { k: 'guardianPhone', t: 'tel', ar: 'هاتف ولي الأمر', en: 'Guardian phone' },
      { k: 'code', t: 'text', ar: 'كود دخول الامتحانات (يُولَّد تلقائيًا)', en: 'Exam access code (auto-generated)', full: 1 },
      { k: 'notes', t: 'textarea', ar: 'ملاحظات', en: 'Notes', full: 1 }] },
    teachers: { path: 'teachers', icon: 'fa-chalkboard-user', ar: 'المعلمون', en: 'Teachers', cols: ['name', 'subject', 'phone', 'email'], sort: 'name', fields: [
      { k: 'name', t: 'text', req: 1, ar: 'الاسم', en: 'Name', full: 1 },
      { k: 'subject', t: 'text', ar: 'المادة', en: 'Subject' },
      { k: 'phone', t: 'tel', ar: 'الهاتف', en: 'Phone' },
      { k: 'email', t: 'email', ar: 'البريد', en: 'Email', full: 1 }] },
    classes: { path: 'classes', icon: 'fa-door-open', ar: 'الفصول', en: 'Classes', cols: ['name', 'grade', 'room', 'homeroom'], sort: 'name', fields: [
      { k: 'name', t: 'text', req: 1, ar: 'اسم الفصل (مثال: 1/2)', en: 'Class name (e.g. 1/2)' },
      { k: 'grade', t: 'select', opts: GRADE_OPTS, ar: 'الصف', en: 'Grade' },
      { k: 'room', t: 'text', ar: 'القاعة', en: 'Room' },
      { k: 'homeroom', t: 'select', from: 'teachers', ar: 'مشرف الفصل', en: 'Homeroom teacher' }] },
    grades: { path: 'grades', icon: 'fa-square-poll-vertical', ar: 'الدرجات', en: 'Grades', cols: ['studentId', 'subject', 'exam', 'score', 'date'], sort: '-date', fields: [
      { k: 'studentId', t: 'select', from: 'students', req: 1, ar: 'الطالب', en: 'Student', full: 1 },
      { k: 'subject', t: 'text', req: 1, ar: 'المادة', en: 'Subject' },
      { k: 'exam', t: 'select', opts: [['quiz', 'اختبار قصير', 'Quiz'], ['oral', 'شفوي', 'Oral'], ['homework', 'واجب', 'Homework'], ['mid', 'نصف الفصل', 'Midterm'], ['final', 'نهائي', 'Final']], ar: 'نوع التقييم', en: 'Assessment' },
      { k: 'score', t: 'number', req: 1, ar: 'الدرجة', en: 'Score' },
      { k: 'max', t: 'number', def: 100, ar: 'من', en: 'Out of' },
      { k: 'date', t: 'date', def: 'today', ar: 'التاريخ', en: 'Date' },
      { k: 'note', t: 'text', ar: 'ملاحظة', en: 'Note', full: 1 }] },
    announcements: { path: 'announcements', icon: 'fa-bullhorn', ar: 'الإعلانات', en: 'Announcements', cols: ['title', 'type', 'target', 'time'], sort: '-id', fields: [
      { k: 'title', t: 'text', req: 1, ar: 'العنوان', en: 'Title', full: 1 },
      { k: 'body', t: 'textarea', req: 1, ar: 'التفاصيل', en: 'Details', full: 1 },
      { k: 'type', t: 'select', opts: [['عام', 'عام', 'General'], ['عاجل', 'عاجل', 'Urgent'], ['امتحانات', 'امتحانات', 'Exams'], ['إجازات', 'إجازات', 'Holidays']], ar: 'النوع', en: 'Type' },
      { k: 'target', t: 'text', ar: 'الفئة المستهدفة', en: 'Audience' },
      { k: 'importantDate', t: 'date', ar: 'تاريخ مهم', en: 'Important date' }],
      beforeSave: function (o, isNew) { if (isNew) { o.time = new Date().toLocaleString('ar-EG'); o.timestamp = o.id; } } },
    lessons: { path: 'lessons', icon: 'fa-circle-play', ar: 'الدروس والفيديو', en: 'Lessons & videos', cols: ['title', 'subject', 'grade', 'unit', 'url'], sort: '-id', fields: [
      { k: 'title', t: 'text', req: 1, ar: 'عنوان الدرس', en: 'Lesson title', full: 1 },
      { k: 'grade', t: 'select', opts: GRADE_OPTS, ar: 'الصف', en: 'Grade' },
      { k: 'subject', t: 'text', req: 1, ar: 'المادة', en: 'Subject', list: 'subjects' },
      { k: 'unit', t: 'text', ar: 'الوحدة', en: 'Unit' },
      { k: 'dur', t: 'text', ar: 'المدة (مثال 12:30)', en: 'Duration (e.g. 12:30)' },
      { k: 'url', t: 'video', req: 1, ar: 'الفيديو: رابط يوتيوب أو ارفع من جهازك', en: 'Video: YouTube link or upload from your device', full: 1 },
      { k: 'thumb', t: 'url', ar: 'رابط صورة مصغرة (اختياري)', en: 'Thumbnail link (optional)', full: 1 }] },
    library: { path: 'library', icon: 'fa-book', ar: 'الكتب والمراجع', en: 'Books & references', cols: ['title', 'subject', 'grade', 'url'], sort: '-id', fields: [
      { k: 'title', t: 'text', req: 1, ar: 'العنوان', en: 'Title', full: 1 },
      { k: 'grade', t: 'select', opts: GRADE_OPTS, ar: 'الصف', en: 'Grade' },
      { k: 'subject', t: 'text', ar: 'المادة', en: 'Subject', list: 'subjects' },
      { k: 'url', t: 'url', req: 1, ar: 'رابط الملف (PDF أو غيره)', en: 'File link (PDF or other)', full: 1 }] },
    points: { path: 'points', icon: 'fa-medal', ar: 'نظام النقاط', en: 'Points', cols: ['name', 'grade', 'pts', 'reason'], sort: '-pts', fields: [
      { k: 'name', t: 'text', req: 1, ar: 'اسم الطالب', en: 'Student name', full: 1 },
      { k: 'grade', t: 'text', ar: 'الصف / الفصل', en: 'Grade / class' },
      { k: 'pts', t: 'number', req: 1, ar: 'النقاط', en: 'Points' },
      { k: 'reason', t: 'text', ar: 'السبب', en: 'Reason', full: 1 },
      { k: 'photo', t: 'image', ar: 'صورة', en: 'Photo', full: 1 }] },
    honorRoll: { path: 'honorRoll', icon: 'fa-star', ar: 'نجوم المدرسة', en: 'Honor roll', cols: ['img', 'name', 'achieve'], sort: '-id', fields: [
      { k: 'name', t: 'text', req: 1, ar: 'اسم الطالب', en: 'Student name', full: 1 },
      { k: 'achieve', t: 'text', req: 1, ar: 'الإنجاز', en: 'Achievement', full: 1 },
      { k: 'img', t: 'image', ar: 'الصورة', en: 'Photo', full: 1 }] },
    matches: { path: 'matches', icon: 'fa-futbol', ar: 'الدوري المدرسي', en: 'School league', cols: ['t1', 's1', 's2', 't2', 'sport', 'status'], sort: '-id', fields: [
      { k: 't1', t: 'text', req: 1, ar: 'الفريق الأول', en: 'Team 1' },
      { k: 't2', t: 'text', req: 1, ar: 'الفريق الثاني', en: 'Team 2' },
      { k: 'sport', t: 'select', opts: [['كرة قدم', 'كرة قدم', 'Football'], ['كرة سلة', 'كرة سلة', 'Basketball'], ['كرة طائرة', 'كرة طائرة', 'Volleyball'], ['كرة يد', 'كرة يد', 'Handball'], ['تنس طاولة', 'تنس طاولة', 'Table tennis']], ar: 'اللعبة', en: 'Sport' },
      { k: 'time', t: 'datetime-local', ar: 'الموعد', en: 'Date & time' },
      { k: 's1', t: 'number', def: 0, ar: 'أهداف الأول', en: 'Team 1 score' },
      { k: 's2', t: 'number', def: 0, ar: 'أهداف الثاني', en: 'Team 2 score' },
      { k: 'status', t: 'select', opts: [['قادمة', 'قادمة', 'Upcoming'], ['مباشرة', 'مباشرة', 'Live'], ['انتهت', 'انتهت', 'Finished']], ar: 'الحالة', en: 'Status', full: 1 }] }
  };

  /* ───────────── generic CRUD view ───────────── */
  function cellText(f, v) {
    if (v == null || v === '') return '<span style="color:var(--ink-2)">—</span>';
    if (f.t === 'image') return '<img class="th" src="' + esc(v) + '" alt="">';
    if (f.t === 'url') return '<a href="' + esc(v) + '" target="_blank" rel="noopener"><i class="fas fa-arrow-up-right-from-square"></i></a>';
    if (f.t === 'select') {
      if (f.from) return esc(refLabel(f.from, v, f.label));
      var o = (f.opts || []).filter(function (x) { return String(x[0]) === String(v); })[0]; return esc(o ? L(o[1], o[2]) : v);
    }
    if (f.t === 'bool') return v ? '✔' : '—';
    return esc(String(v).length > 70 ? String(v).slice(0, 70) + '…' : v);
  }
  function fieldInput(f, val) {
    var id = 'f_' + f.k, req = f.req ? ' required' : '', v = val == null ? (f.def === 'today' ? today() : (f.def != null ? f.def : '')) : val;
    var lab = '<label class="ss-label" for="' + id + '">' + esc(L(f.ar, f.en)) + (f.req ? ' *' : '') + '</label>';
    if (f.t === 'textarea') return lab + '<textarea class="ss-textarea" id="' + id + '"' + req + '>' + esc(v) + '</textarea>';
    if (f.t === 'select') {
      var o = f.from ? arr(ref(f.from)).sort(function (a, b) { return String(a[f.label || 'name']).localeCompare(String(b[f.label || 'name']), 'ar'); }).map(function (x) { return [x.id, x[f.label || 'name'], x[f.label || 'name']]; }) : f.opts;
      return lab + '<select class="ss-select" id="' + id + '"' + req + '><option value="">—</option>' + o.map(function (x) { return opt(x[0], x[1], x[2], v); }).join('') + '</select>';
    }
    if (f.t === 'image') return lab + '<div style="display:flex;gap:10px;align-items:center"><img id="' + id + '_p" src="' + esc(v) + '" style="width:64px;height:64px;border-radius:50%;object-fit:cover;background:var(--surface-2);' + (v ? '' : 'visibility:hidden') + '"><input type="file" accept="image/*" id="' + id + '_f" class="ss-input"><input type="hidden" id="' + id + '" value="' + esc(v) + '"></div>';
    if (f.t === 'video') return lab + '<input class="ss-input" id="' + id + '" type="text" dir="ltr" value="' + esc(v) + '"' + req + ' placeholder="https://youtu.be/…"><div style="display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap"><label class="ss-btn ghost sm" style="cursor:pointer"><i class="fas fa-upload"></i> ' + esc(L('رفع فيديو من الجهاز', 'Upload a video file')) + '<input type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v" id="' + id + '_f" hidden></label><span id="' + id + '_s" style="font-size:.82rem;color:var(--ink-2)"></span></div><div id="' + id + '_b" style="display:none;height:8px;border-radius:6px;background:var(--surface-2);margin-top:8px;overflow:hidden"><i style="display:block;height:100%;width:0;background:var(--primary);transition:width .2s"></i></div>';
    if (f.t === 'bool') return '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + '> ' + esc(L(f.ar, f.en)) + '</label>';
    var dl = f.list ? ' list="dl_' + f.list + '"' : '';
    return lab + '<input class="ss-input" id="' + id + '" type="' + (f.t || 'text') + '" value="' + esc(v) + '"' + req + dl + (f.t === 'number' ? ' step="any"' : '') + (['url', 'email', 'tel'].indexOf(f.t) > -1 ? ' dir="ltr"' : '') + '>';
  }
  function readForm(box, fields, base) {
    var o = Object.assign({}, base || {});
    fields.forEach(function (f) {
      var el = $('#f_' + f.k, box); if (!el) return;
      var v = f.t === 'bool' ? el.checked : el.value.trim();
      if (f.t === 'number') v = v === '' ? null : Number(v);
      if (v === '' || v === null) { delete o[f.k]; } else o[f.k] = v;
    });
    return o;
  }
  function subjectsDatalist() {
    var subs = {};
    ['lessons', 'library'].forEach(function (p) { arr(ref(p)).forEach(function (x) { if (x.subject) subs[x.subject] = 1; }); });
    arr(ref('teachers')).forEach(function (x) { if (x.subject) subs[x.subject] = 1; });
    return '<datalist id="dl_subjects">' + Object.keys(subs).map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist>';
  }
  function bindVideoUpload(box, f) {
    var inp = $('#f_' + f.k + '_f', box), st = $('#f_' + f.k + '_s', box), bar = $('#f_' + f.k + '_b', box);
    inp.onchange = function () {
      var file = inp.files[0]; if (!file) return;
      var MSG = { upload_unavailable: L('رفع الفيديو غير مفعّل على السيرفر .', 'Video upload is not enabled on the server .'), too_large: L('الملف أكبر من الحد المسموح على السيرفر.', 'File is larger than the server limit.'), bad_type: L('نوع الملف غير مدعوم (mp4 أو webm أو mov).', 'Unsupported file type (mp4, webm or mov).'), forbidden: L('الحساب ده مش أدمن.', 'This account is not an admin.'), unauthorized: L('سجّل دخول من جديد.', 'Please sign in again.') };
      auth.currentUser.getIdToken().then(function (tok) {
        box._uploading = true; bar.style.display = 'block'; st.textContent = '0%';
        var x = new XMLHttpRequest();
        x.open('POST', SS.apiBase + '/api/upload/video?name=' + encodeURIComponent(file.name));
        x.setRequestHeader('Authorization', 'Bearer ' + tok);
        x.upload.onprogress = function (e) { if (e.lengthComputable) { var p = Math.round(e.loaded / e.total * 100); bar.firstChild.style.width = p + '%'; st.textContent = p + '%  (' + Math.round(e.loaded / 1048576) + ' / ' + Math.round(e.total / 1048576) + ' MB)'; } };
        x.onload = function () {
          box._uploading = false; var j = {}; try { j = JSON.parse(x.responseText); } catch (e) {}
          if (x.status === 200 && j.url) { $('#f_' + f.k, box).value = SS.apiBase + j.url; st.textContent = L('تم الرفع ✔', 'Uploaded ✔'); st.style.color = 'var(--ok)'; }
          else { bar.style.display = 'none'; st.style.color = 'var(--danger)'; st.textContent = MSG[j.error] || (L('فشل الرفع: ', 'Upload failed: ') + (j.error || x.status)); inp.value = ''; }
        };
        x.onerror = function () { box._uploading = false; bar.style.display = 'none'; st.style.color = 'var(--danger)'; st.textContent = L('تعذّر الاتصال بالسيرفر.', 'Could not reach the server.'); };
        x.send(file);
      });
    };
  }
  function openForm(schema, row, done) {
    var isNew = !row, b = modal('<h2>' + esc(isNew ? L('إضافة', 'Add') : L('تعديل', 'Edit')) + ' — ' + esc(L(schema.ar, schema.en)) + '</h2><form><div class="form-grid">' +
      schema.fields.map(function (f) { return '<div class="' + (f.full || f.t === 'textarea' ? 'full' : '') + '">' + fieldInput(f, row ? row[f.k] : null) + '</div>'; }).join('') +
      '</div>' + subjectsDatalist() + '<div style="display:flex;gap:8px;margin-top:16px"><button class="ss-btn" type="submit">' + esc(L('حفظ', 'Save')) + '</button><button class="ss-btn ghost" type="button" id="x">' + esc(L('إلغاء', 'Cancel')) + '</button></div></form>');
    $('#x', b.box).onclick = b.close;
    schema.fields.forEach(function (f) {
      if (f.t !== 'image') return;
      $('#f_' + f.k + '_f', b.box).onchange = function () {
        var file = this.files[0]; if (!file) return;
        imgToData(file, 300).then(function (d) { $('#f_' + f.k, b.box).value = d; var p = $('#f_' + f.k + '_p', b.box); p.src = d; p.style.visibility = 'visible'; });
      };
    });
    schema.fields.forEach(function (f) { if (f.t === 'video') bindVideoUpload(b.box, f); });
    $('form', b.box).onsubmit = function (e) {
      e.preventDefault();
      if (b.box._uploading) return toast(L('انتظر انتهاء رفع الفيديو', 'Wait for the video upload to finish'));
      var o = readForm(b.box, schema.fields, row), id = row ? row.id : Date.now();
      o.id = id; if (schema.beforeSave) schema.beforeSave(o, isNew);
      db.ref(schema.path + '/' + id).set(o).then(function () { toast(L('تم الحفظ ✔', 'Saved ✔')); b.close(); done && done(); })
        .catch(function (err) { toast(L('تعذّر الحفظ: ', 'Save failed: ') + (err.code || err.message)); });
    };
  }
  function crud(host, schema, extra) {
    host.innerHTML = '<div class="toolbar"><input class="ss-input" id="q" placeholder="' + esc(L('بحث…', 'Search…')) + '"><span class="grow"></span>' +
      (extra && extra.toolbar ? extra.toolbar : '') +
      '<button class="ss-btn ghost sm" id="csv"><i class="fas fa-file-csv"></i> CSV</button><button class="ss-btn" id="add"><i class="fas fa-plus"></i> ' + esc(L('إضافة', 'Add')) + '</button></div><div class="tbl-wrap" id="tbl"></div>';
    var rows = [], q = '';
    function sorted(list) {
      var k = schema.sort || '-id', d = k[0] === '-' ? -1 : 1; k = k.replace('-', '');
      return list.sort(function (a, b) { var x = a[k], y = b[k]; if (typeof x === 'number' && typeof y === 'number') return (x - y) * d; return String(x == null ? '' : x).localeCompare(String(y == null ? '' : y), 'ar', { numeric: true }) * d; });
    }
    function draw() {
      var fmap = {}; schema.fields.forEach(function (f) { fmap[f.k] = f; });
      var list = sorted(rows.slice()).filter(function (r) { return !q || JSON.stringify(r).toLowerCase().indexOf(q) > -1; });
      if (!list.length) { $('#tbl', host).innerHTML = '<div class="empty">' + esc(L('لا توجد بيانات بعد. اضغط «إضافة» للبدء.', 'Nothing here yet. Press "Add" to start.')) + '</div>'; return; }
      $('#tbl', host).innerHTML = '<table class="tbl"><thead><tr>' + schema.cols.map(function (c) { return '<th>' + esc(fmap[c] ? L(fmap[c].ar, fmap[c].en) : c) + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
        list.map(function (r) {
          return '<tr>' + schema.cols.map(function (c) { return '<td>' + cellText(fmap[c] || { t: 'text' }, r[c]) + '</td>'; }).join('') +
            '<td style="white-space:nowrap;text-align:end"><button class="ss-btn ghost sm" data-e="' + esc(r.id) + '" aria-label="edit"><i class="fas fa-pen"></i></button> <button class="ss-btn danger sm" data-d="' + esc(r.id) + '" aria-label="delete"><i class="fas fa-trash"></i></button></td></tr>';
        }).join('') + '</tbody></table>';
      $$('[data-e]', host).forEach(function (b) { b.onclick = function () { openForm(schema, rows.filter(function (r) { return String(r.id) === b.dataset.e; })[0]); }; });
      $$('[data-d]', host).forEach(function (b) { b.onclick = function () { if (confirmDel()) db.ref(schema.path + '/' + b.dataset.d).remove().then(function () { toast(L('تم الحذف', 'Deleted')); }); }; });
    }
    $('#q', host).oninput = function () { q = this.value.trim().toLowerCase(); draw(); };
    $('#add', host).onclick = function () { openForm(schema, null); };
    $('#csv', host).onclick = function () {
      csvDownload(schema.path, [schema.fields.map(function (f) { return L(f.ar, f.en); })].concat(rows.map(function (r) { return schema.fields.map(function (f) { return f.t === 'image' ? '' : (f.from ? refLabel(f.from, r[f.k], f.label) : r[f.k]); }); })));
    };
    if (extra && extra.bind) extra.bind(host, rows);
    var h = db.ref(schema.path).on('value', function (s) { rows = arr(s.val()); if (!host.isConnected) { db.ref(schema.path).off('value', h); return; } draw(); });
    ['classes', 'teachers', 'students'].forEach(function (p) { onRef(p, function () { if (host.isConnected) draw(); }); });
  }

  /* ───────────── Overview ───────────── */
  function viewOverview(host) {
    var keys = ['students', 'teachers', 'classes', 'lessons', 'announcements', 'incidents', 'safetyReports'];
    function draw() {
      var n = function (p) { return Object.keys(ref(p)).length; };
      var pend = arr(ref('incidents')).filter(function (i) { return /انتظار|pending/i.test(i.status || ''); }).length;
      var cards = [
        ['students', 'fa-user-graduate', n('students'), L('طالب', 'Students')], ['teachers', 'fa-chalkboard-user', n('teachers'), L('معلم', 'Teachers')],
        ['classes', 'fa-door-open', n('classes'), L('فصل', 'Classes')], ['lessons', 'fa-circle-play', n('lessons'), L('درس مسجّل', 'Lessons')],
        ['announcements', 'fa-bullhorn', n('announcements'), L('إعلان', 'Announcements')], ['incidents', 'fa-screwdriver-wrench', pend, L('بلاغ صيانة معلّق', 'Open maintenance')],
        ['reports', 'fa-user-shield', n('safetyReports'), L('بلاغ طالب', 'Student reports')], ['attendance', 'fa-clipboard-user', '…', L('حضور اليوم', 'Attendance today')]];
      host.innerHTML = '<div class="grid-stats">' + cards.map(function (c) {
        return '<div class="ss-card stat" data-go="' + c[0] + '"><span class="ic"><i class="fas ' + c[1] + '"></i></span><div><b id="st_' + c[0] + '">' + c[2] + '</b><small>' + esc(c[3]) + '</small></div></div>';
      }).join('') + '</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px"><div class="ss-card"><h3 style="margin-top:0">' + esc(L('الطلاب حسب الفصل', 'Students per class')) + '</h3><div class="bars" id="b1"></div></div>' +
        '<div class="ss-card"><h3 style="margin-top:0">' + esc(L('بلاغات الصيانة حسب الحالة', 'Maintenance by status')) + '</h3><div class="bars" id="b2"></div></div></div>';
      $$('[data-go]', host).forEach(function (c) { c.onclick = function () { go(c.dataset.go); }; });
      function bars(el, items) {
        var max = Math.max.apply(null, items.map(function (i) { return i[1]; }).concat([1]));
        el.innerHTML = items.length ? items.map(function (i) { return '<div class="bar"><span>' + esc(i[0]) + '</span><i style="width:' + Math.round(i[1] / max * 100) + '%"></i><b>' + i[1] + '</b></div>'; }).join('') : '<div class="empty" style="padding:14px">' + esc(L('لا بيانات', 'No data')) + '</div>';
      }
      var per = {}; arr(ref('students')).forEach(function (s) { var k = refLabel('classes', s.classId) || L('بدون فصل', 'No class'); per[k] = (per[k] || 0) + 1; });
      bars($('#b1', host), Object.keys(per).sort().map(function (k) { return [k, per[k]]; }));
      var st = {}; arr(ref('incidents')).forEach(function (i) { var k = i.status || '—'; st[k] = (st[k] || 0) + 1; });
      bars($('#b2', host), Object.keys(st).map(function (k) { return [k, st[k]]; }));
      db.ref('attendance/' + today()).once('value').then(function (s) {
        var v = s.val() || {}, p = 0, t = 0;
        Object.keys(v).forEach(function (c) { Object.keys(v[c]).forEach(function (sid) { t++; if (v[c][sid] === 'p' || v[c][sid] === 'l') p++; }); });
        var el = $('#st_attendance', host); if (el) el.textContent = t ? Math.round(p / t * 100) + '%' : '—';
      });
    }
    keys.forEach(function (k) { onRef(k, function () { if (host.isConnected && view === 'overview') draw(); }); });
    draw();
  }

  /* ───────────── Inbox: maintenance + student reports ───────────── */
  var STATUSES = ['⚠️ قيد الانتظار', '🔧 قيد التنفيذ', '✅ تم الحل'];
  var STATUSES_EN = ['⚠️ Pending', '🔧 In progress', '✅ Resolved'];
  function viewIncidents(host) {
    function draw() {
      var list = arr(ref('incidents')).sort(function (a, b) { return b.id - a.id; });
      if (!list.length) { host.innerHTML = '<div class="ss-card empty">' + esc(L('لا توجد بلاغات صيانة 🎉', 'No maintenance reports 🎉')) + '</div>'; return; }
      host.innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + esc(L('الوقت', 'Time')) + '</th><th>' + esc(L('النوع', 'Type')) + '</th><th>' + esc(L('المكان', 'Location')) + '</th><th>' + esc(L('الوصف', 'Description')) + '</th><th>' + esc(L('الحالة', 'Status')) + '</th><th></th></tr></thead><tbody>' +
        list.map(function (i) {
          return '<tr><td style="white-space:nowrap">' + esc(i.time || '') + '</td><td>' + esc(i.type || '') + '</td><td>' + esc(i.location || '') + '</td><td style="white-space:normal;min-width:220px">' + esc(i.desc || '') + '</td>' +
            '<td><select class="ss-select" data-s="' + esc(i.id) + '" style="min-width:150px">' + STATUSES.map(function (s, k) { return opt(s, s, STATUSES_EN[k], i.status); }).join('') + '</select></td>' +
            '<td><button class="ss-btn danger sm" data-d="' + esc(i.id) + '"><i class="fas fa-trash"></i></button></td></tr>';
        }).join('') + '</tbody></table></div>';
      $$('[data-s]', host).forEach(function (s) { s.onchange = function () { db.ref('incidents/' + s.dataset.s + '/status').set(s.value).then(function () { toast(L('تم تحديث الحالة', 'Status updated')); }); }; });
      $$('[data-d]', host).forEach(function (b) { b.onclick = function () { if (confirmDel()) db.ref('incidents/' + b.dataset.d).remove(); }; });
    }
    onRef('incidents', function () { if (host.isConnected) draw(); }); draw();
  }
  function viewReports(host) {
    function draw() {
      var list = arr(ref('safetyReports')).sort(function (a, b) { return b.id - a.id; });
      if (!list.length) { host.innerHTML = '<div class="ss-card empty">' + esc(L('لا توجد بلاغات.', 'No reports.')) + '</div>'; return; }
      host.innerHTML = '<p style="color:var(--ink-2);margin-top:0"><i class="fas fa-lock"></i> ' + esc(L('هذه البلاغات سرية وتظهر لك أنت فقط كمسؤول.', 'These reports are confidential and only visible to admins.')) + '</p><div style="display:grid;gap:12px">' +
        list.map(function (r) {
          return '<div class="ss-card" style="' + (r.handled ? 'opacity:.65' : '') + '"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><span class="ss-badge ' + (r.handled ? 'ok' : 'mark') + '">' + esc(r.type || '') + '</span><b>' + esc(r.name || '') + '</b><span style="color:var(--ink-2);font-size:.82rem">' + esc(r.date || '') + (r.location ? ' · ' + esc(r.location) : '') + '</span><span style="flex:1"></span>' +
            '<button class="ss-btn ghost sm" data-h="' + esc(r.id) + '">' + esc(r.handled ? L('إعادة فتح', 'Reopen') : L('تمت المعالجة', 'Mark handled')) + '</button><button class="ss-btn danger sm" data-d="' + esc(r.id) + '"><i class="fas fa-trash"></i></button></div><div style="white-space:pre-wrap">' + esc(r.details || '') + '</div></div>';
        }).join('') + '</div>';
      $$('[data-h]', host).forEach(function (b) { b.onclick = function () { var r = ref('safetyReports')[b.dataset.h]; db.ref('safetyReports/' + b.dataset.h + '/handled').set(!(r && r.handled)); }; });
      $$('[data-d]', host).forEach(function (b) { b.onclick = function () { if (confirmDel()) db.ref('safetyReports/' + b.dataset.d).remove(); }; });
    }
    onRef('safetyReports', function () { if (host.isConnected) draw(); }); draw();
  }

  /* ───────────── Timetable ───────────── */
  function viewTimetable(host) {
    var cid = localStorage.getItem('ss.ad.tt') || '';
    function draw() {
      var classes = arr(ref('classes')).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar', { numeric: true }); });
      var np = +((SS.settings && SS.settings.periods) || 7);
      host.innerHTML = '<div class="toolbar"><select class="ss-select" id="cls"><option value="">' + esc(L('— اختر الفصل —', '— Choose a class —')) + '</option>' + classes.map(function (c) { return opt(c.id, c.name, c.name, cid); }).join('') + '</select><span class="grow"></span><button class="ss-btn" id="save"><i class="fas fa-floppy-disk"></i> ' + esc(L('حفظ الجدول', 'Save timetable')) + '</button></div><div id="grid"></div>';
      $('#cls', host).onchange = function () { cid = this.value; localStorage.setItem('ss.ad.tt', cid); load(); };
      if (!classes.length) $('#grid', host).innerHTML = '<div class="ss-card empty">' + esc(L('أضف الفصول أولًا من قسم «الفصول».', 'Add classes first from the "Classes" section.')) + '</div>';
      $('#save', host).onclick = function () {
        if (!cid) return toast(L('اختر الفصل أولًا', 'Choose a class first'));
        var out = {};
        DAYS.forEach(function (d) { out[d[0]] = {}; for (var p = 1; p <= np; p++) { var s = $('[data-c="' + d[0] + p + 's"]', host).value.trim(), t = $('[data-c="' + d[0] + p + 't"]', host).value.trim(); if (s || t) out[d[0]][p] = { s: s, t: t }; } });
        db.ref('timetable/' + cid).set(out).then(function () { toast(L('تم حفظ الجدول ✔', 'Timetable saved ✔')); });
      };
      if (cid) load();
    }
    function load() {
      var np = +((SS.settings && SS.settings.periods) || 7), g = $('#grid', host);
      db.ref('timetable/' + cid).once('value').then(function (s) {
        var v = s.val() || {};
        var h = '<div class="tbl-wrap" style="padding:8px"><table class="tt"><thead><tr><th></th>' + DAYS.map(function (d) { return '<th>' + esc(L(d[1], d[2])) + '</th>'; }).join('') + '</tr></thead><tbody>';
        for (var p = 1; p <= np; p++) {
          h += '<tr><th>' + esc(L('الحصة ', 'Period ')) + p + '</th>' + DAYS.map(function (d) {
            var c = (v[d[0]] && v[d[0]][p]) || {};
            return '<td><input data-c="' + d[0] + p + 's" value="' + esc(c.s || '') + '" placeholder="' + esc(L('المادة', 'Subject')) + '" list="dl_subjects"><input class="t" data-c="' + d[0] + p + 't" value="' + esc(c.t || '') + '" placeholder="' + esc(L('المعلم', 'Teacher')) + '"></td>';
          }).join('') + '</tr>';
        }
        g.innerHTML = h + '</tbody></table></div>' + subjectsDatalist();
      });
    }
    onRef('classes', function () { if (host.isConnected && view === 'timetable' && !$('#grid input', host)) draw(); });
    draw();
  }

  /* ───────────── Attendance ───────────── */
  function viewAttendance(host) {
    var cid = localStorage.getItem('ss.ad.att') || '', date = today(), data = {};
    var LAB = { p: ['حاضر', 'Present'], a: ['غائب', 'Absent'], l: ['متأخر', 'Late'], e: ['بعذر', 'Excused'] };
    function students() { return arr(ref('students')).filter(function (s) { return s.classId === cid; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); }); }
    function draw() {
      var classes = arr(ref('classes')).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar', { numeric: true }); });
      host.innerHTML = '<div class="toolbar"><select class="ss-select" id="cls"><option value="">' + esc(L('— اختر الفصل —', '— Choose a class —')) + '</option>' + classes.map(function (c) { return opt(c.id, c.name, c.name, cid); }).join('') + '</select><input class="ss-input" type="date" id="dt" value="' + date + '"><span class="grow"></span>' +
        '<button class="ss-btn ghost" id="month"><i class="fas fa-chart-simple"></i> ' + esc(L('ملخص الشهر', 'Month summary')) + '</button><button class="ss-btn ghost" id="allp">' + esc(L('الكل حاضر', 'All present')) + '</button><button class="ss-btn" id="save"><i class="fas fa-floppy-disk"></i> ' + esc(L('حفظ', 'Save')) + '</button></div><div id="list"></div>';
      $('#cls', host).onchange = function () { cid = this.value; localStorage.setItem('ss.ad.att', cid); load(); };
      $('#dt', host).onchange = function () { date = this.value; load(); };
      $('#allp', host).onclick = function () { students().forEach(function (s) { data[s.id] = 'p'; }); rows(); };
      $('#save', host).onclick = function () {
        if (!cid) return toast(L('اختر الفصل', 'Choose a class'));
        db.ref('attendance/' + date + '/' + cid).set(data).then(function () { toast(L('تم حفظ الحضور ✔', 'Attendance saved ✔')); });
      };
      $('#month', host).onclick = month;
      if (cid) load(); else $('#list', host).innerHTML = '<div class="ss-card empty">' + esc(L('اختر فصلًا لتسجيل الحضور.', 'Choose a class to take attendance.')) + '</div>';
    }
    function load() { data = {}; if (!cid) return draw(); db.ref('attendance/' + date + '/' + cid).once('value').then(function (s) { data = s.val() || {}; rows(); }); }
    function rows() {
      var list = students(), box = $('#list', host);
      if (!list.length) { box.innerHTML = '<div class="ss-card empty">' + esc(L('لا يوجد طلاب في هذا الفصل. أضفهم من قسم «الطلاب».', 'No students in this class. Add them from "Students".')) + '</div>'; return; }
      var cnt = { p: 0, a: 0, l: 0, e: 0 }; list.forEach(function (s) { if (cnt[data[s.id]] != null) cnt[data[s.id]]++; });
      box.innerHTML = '<p style="color:var(--ink-2)">' + Object.keys(LAB).map(function (k) { return esc(L(LAB[k][0], LAB[k][1])) + ': <b>' + cnt[k] + '</b>'; }).join(' · ') + '</p><div class="tbl-wrap"><table class="tbl"><tbody>' +
        list.map(function (s, i) {
          return '<tr><td style="width:40px">' + (i + 1) + '</td><td><b>' + esc(s.name) + '</b></td><td style="text-align:end"><div class="seg">' + Object.keys(LAB).map(function (k) { return '<button data-sid="' + esc(s.id) + '" data-v="' + k + '" class="' + (data[s.id] === k ? 'on' : '') + '">' + esc(L(LAB[k][0], LAB[k][1])) + '</button>'; }).join('') + '</div></td></tr>';
        }).join('') + '</tbody></table></div>';
      $$('[data-sid]', box).forEach(function (b) { b.onclick = function () { data[b.dataset.sid] = b.dataset.v; rows(); }; });
    }
    function month() {
      if (!cid) return toast(L('اختر الفصل', 'Choose a class'));
      var m = date.slice(0, 7);
      db.ref('attendance').orderByKey().startAt(m + '-01').endAt(m + '-31').once('value').then(function (s) {
        var v = s.val() || {}, tot = {};
        Object.keys(v).forEach(function (d) { var c = v[d][cid] || {}; Object.keys(c).forEach(function (sid) { var t = tot[sid] = tot[sid] || { p: 0, a: 0, l: 0, e: 0 }; if (t[c[sid]] != null) t[c[sid]]++; }); });
        var b = modal('<h2>' + esc(L('ملخص الحضور — ', 'Attendance summary — ')) + esc(m) + '</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + esc(L('الطالب', 'Student')) + '</th><th>' + esc(L('حاضر', 'Present')) + '</th><th>' + esc(L('غائب', 'Absent')) + '</th><th>' + esc(L('متأخر', 'Late')) + '</th><th>' + esc(L('بعذر', 'Excused')) + '</th></tr></thead><tbody>' +
          students().map(function (st) { var t = tot[st.id] || { p: 0, a: 0, l: 0, e: 0 }; return '<tr><td>' + esc(st.name) + '</td><td>' + t.p + '</td><td style="' + (t.a >= 3 ? 'color:var(--danger);font-weight:700' : '') + '">' + t.a + '</td><td>' + t.l + '</td><td>' + t.e + '</td></tr>'; }).join('') +
          '</tbody></table></div><div style="margin-top:14px;display:flex;gap:8px"><button class="ss-btn" onclick="window.print()">' + esc(L('طباعة', 'Print')) + '</button><button class="ss-btn ghost" id="x">' + esc(L('إغلاق', 'Close')) + '</button></div>', 'wide');
        $('#x', b.box).onclick = b.close;
      });
    }
    onRef('classes', function () { if (host.isConnected && view === 'attendance' && !$('#list .seg', host)) draw(); });
    onRef('students', function () { if (host.isConnected && view === 'attendance' && cid) rows(); });
    draw();
  }

  /* ───────────── Grades extras: printable report card ───────────── */
  function reportCard() {
    var students = arr(ref('students')).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
    var b = modal('<h2>' + esc(L('كشف درجات طالب', 'Student report card')) + '</h2><select class="ss-select" id="sid"><option value="">—</option>' + students.map(function (s) { return opt(s.id, s.name + ' — ' + refLabel('classes', s.classId), s.name + ' — ' + refLabel('classes', s.classId)); }).join('') + '</select><div id="out" style="margin-top:14px"></div>', 'wide');
    $('#sid', b.box).onchange = function () {
      var sid = this.value, out = $('#out', b.box); if (!sid) { out.innerHTML = ''; return; }
      var st = ref('students')[sid], by = {};
      db.ref('grades').once('value').then(function (snap) {
      var gs = arr(snap.val()).filter(function (g) { return g.studentId === sid; });
      gs.forEach(function (g) { var s = by[g.subject] = by[g.subject] || { sc: 0, mx: 0, n: 0 }; s.sc += +g.score || 0; s.mx += +(g.max || 100); s.n++; });
      var subs = Object.keys(by).sort(), tsc = 0, tmx = 0;
      out.innerHTML = '<div id="rcard"><h3 style="margin:0">' + esc(st.name) + '</h3><p style="color:var(--ink-2);margin-top:2px">' + esc(refLabel('classes', st.classId)) + '</p>' +
        (subs.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + esc(L('المادة', 'Subject')) + '</th><th>' + esc(L('عدد التقييمات', 'Assessments')) + '</th><th>' + esc(L('المجموع', 'Total')) + '</th><th>%</th></tr></thead><tbody>' +
          subs.map(function (s) { var x = by[s]; tsc += x.sc; tmx += x.mx; return '<tr><td>' + esc(s) + '</td><td>' + x.n + '</td><td>' + x.sc + ' / ' + x.mx + '</td><td><b>' + Math.round(x.sc / x.mx * 100) + '%</b></td></tr>'; }).join('') +
          '</tbody></table></div><p style="font-size:1.1rem"><b>' + esc(L('المجموع الكلي: ', 'Overall: ')) + (tmx ? Math.round(tsc / tmx * 100) : 0) + '%</b></p>' : '<div class="empty">' + esc(L('لا توجد درجات لهذا الطالب.', 'No grades for this student.')) + '</div>') +
        '</div><div style="display:flex;gap:8px"><button class="ss-btn" onclick="window.print()">' + esc(L('طباعة', 'Print')) + '</button><button class="ss-btn ghost" id="x">' + esc(L('إغلاق', 'Close')) + '</button></div>';
      $('#x', b.box).onclick = b.close;
      });
    };
  }

  /* ───────────── Pages manager (the site's page registry) ───────────── */
  function viewPages(host) {
    function list() { return SS.mergePages(ref('sitePages')); }
    function move(id, dir) {
      var l = list(), i = l.findIndex(function (p) { return p.id === id; }), j = i + dir; if (j < 0 || j >= l.length) return;
      var t = l[i]; l[i] = l[j]; l[j] = t; var up = {}; l.forEach(function (p, k) { up[p.id + '/order'] = k * 10; });
      db.ref('sitePages').update(up);
    }
    function draw() {
      var l = list(), TY = { builtin: [L('أساسية', 'Built-in'), ''], content: [L('محتوى', 'Content'), 'mark'], list: [L('قائمة بيانات', 'Data list'), 'ok'], link: [L('رابط', 'Link'), ''] };
      host.innerHTML = '<div class="toolbar"><p style="margin:0;color:var(--ink-2);flex:1;min-width:220px">' + esc(L('من هنا تتحكم في كل صفحات الموقع: إظهار وإخفاء وترتيب وتسمية، وإضافة صفحات جديدة تظهر تلقائيًا في القائمة والصفحة الرئيسية.', 'Control every page of the site: show/hide, reorder, rename, and add new pages that automatically appear in the menu and home page.')) + '</p><button class="ss-btn" id="add"><i class="fas fa-plus"></i> ' + esc(L('صفحة جديدة', 'New page')) + '</button></div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th>' + esc(L('الصفحة', 'Page')) + '</th><th>' + esc(L('النوع', 'Type')) + '</th><th>' + esc(L('ظاهرة', 'Visible')) + '</th><th>' + esc(L('الترتيب', 'Order')) + '</th><th></th></tr></thead><tbody>' +
        l.map(function (p, i) {
          var t = TY[p.type] || TY.builtin;
          return '<tr><td><i class="fas ' + esc(p.icon || 'fa-file') + '" style="color:var(--primary)"></i></td><td><b>' + esc(p.title_ar) + '</b><div style="color:var(--ink-2);font-size:.8rem" dir="ltr">' + esc(p.title_en || '') + ' · ' + esc(p.href) + '</div></td><td><span class="ss-badge ' + t[1] + '">' + esc(t[0]) + '</span></td>' +
            '<td><input type="checkbox" data-v="' + esc(p.id) + '"' + (p.visible ? ' checked' : '') + (p.id === 'home' ? ' disabled' : '') + ' aria-label="visible" style="width:20px;height:20px"></td>' +
            '<td style="white-space:nowrap"><button class="ss-btn ghost sm" data-m="' + esc(p.id) + '|-1"' + (i === 0 ? ' disabled' : '') + '><i class="fas fa-arrow-up"></i></button> <button class="ss-btn ghost sm" data-m="' + esc(p.id) + '|1"' + (i === l.length - 1 ? ' disabled' : '') + '><i class="fas fa-arrow-down"></i></button></td>' +
            '<td style="white-space:nowrap;text-align:end">' + (p.type === 'list' ? '<button class="ss-btn mark sm" data-i="' + esc(p.id) + '"><i class="fas fa-table-list"></i> ' + esc(L('البيانات', 'Items')) + '</button> ' : '') +
            '<button class="ss-btn ghost sm" data-e="' + esc(p.id) + '"><i class="fas fa-pen"></i></button>' + (p.type !== 'builtin' ? ' <button class="ss-btn danger sm" data-d="' + esc(p.id) + '"><i class="fas fa-trash"></i></button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      $$('[data-v]', host).forEach(function (c) { c.onchange = function () { db.ref('sitePages/' + c.dataset.v + '/visible').set(c.checked); }; });
      $$('[data-m]', host).forEach(function (b) { b.onclick = function () { var a = b.dataset.m.split('|'); move(a[0], +a[1]); }; });
      $$('[data-e]', host).forEach(function (b) { b.onclick = function () { editPage(list().filter(function (p) { return p.id === b.dataset.e; })[0]); }; });
      $$('[data-i]', host).forEach(function (b) { b.onclick = function () { go('items:' + b.dataset.i); }; });
      $$('[data-d]', host).forEach(function (b) { b.onclick = function () { if (confirmDel(L('حذف الصفحة وكل بياناتها؟', 'Delete this page and all its data?'))) { db.ref('sitePages/' + b.dataset.d).remove(); db.ref('pageData/' + b.dataset.d).remove(); } }; });
      $('#add', host).onclick = pickType;
    }
    function pickType() {
      var b = modal('<h2>' + esc(L('نوع الصفحة الجديدة', 'New page type')) + '</h2><div style="display:grid;gap:10px">' + [
        ['content', 'fa-file-lines', L('صفحة محتوى', 'Content page'), L('عناوين ونصوص وصور وفيديو وأزرار. مناسبة لـ «عن المدرسة» و«الرحلات» وغيرها.', 'Headings, text, images, video and buttons. Good for "About us", "Trips", etc.')],
        ['list', 'fa-table-list', L('قائمة بيانات', 'Data list'), L('تعرّف أنت الحقول (مثل: الاسم، الوصف، الصورة) وتضيف عناصر بينما الطلاب يشوفوها كروت.', 'You define the fields (name, description, photo…) and add items that students see as cards.')],
        ['link', 'fa-link', L('رابط', 'Link'), L('يضيف رابطًا لموقع أو نموذج خارجي في القائمة.', 'Adds a link to an external site or form in the menu.')]].map(function (t) {
        return '<button class="ss-card" data-t="' + t[0] + '" style="text-align:start;cursor:pointer;display:flex;gap:12px;align-items:center;font-family:inherit;color:var(--ink)"><span class="ss-extra-icon" style="margin:0"><i class="fas ' + t[1] + '"></i></span><span><b>' + esc(t[2]) + '</b><div style="color:var(--ink-2);font-size:.85rem">' + esc(t[3]) + '</div></span></button>';
      }).join('') + '</div>');
      $$('[data-t]', b.box).forEach(function (x) { x.onclick = function () { b.close(); editPage(null, x.dataset.t); }; });
    }
    onRef('sitePages', function () { if (host.isConnected && view === 'pages') draw(); });
    draw();
  }

  function editPage(p, newType) {
    var isNew = !p, type = isNew ? newType : p.type;
    p = p || { visible: true, icon: 'fa-file' };
    var blocks = JSON.parse(JSON.stringify(p.blocks || [])), fields = JSON.parse(JSON.stringify(p.fields || [{ k: 'f1', t: 'text', ar: 'الاسم', en: 'Name' }, { k: 'f2', t: 'textarea', ar: 'الوصف', en: 'Description' }]));
    var BT = { h: [L('عنوان', 'Heading'), 'fa-heading'], p: [L('نص', 'Text'), 'fa-align-right'], img: [L('صورة', 'Image'), 'fa-image'], video: [L('فيديو', 'Video'), 'fa-video'], btn: [L('زر', 'Button'), 'fa-link'], hr: [L('فاصل', 'Divider'), 'fa-minus'] };
    var b = modal('<h2>' + esc(isNew ? L('صفحة جديدة', 'New page') : L('تعديل الصفحة', 'Edit page')) + '</h2><form><div class="form-grid">' +
      '<div><label class="ss-label">' + esc(L('العنوان بالعربي', 'Title (Arabic)')) + ' *</label><input class="ss-input" id="ta" required value="' + esc(p.title_ar || '') + '"></div>' +
      '<div><label class="ss-label">' + esc(L('العنوان بالإنجليزي', 'Title (English)')) + '</label><input class="ss-input" id="te" dir="ltr" value="' + esc(p.title_en || '') + '"></div>' +
      (type !== 'builtin' ? '<div><label class="ss-label">' + esc(L('وصف قصير بالعربي', 'Short description (Arabic)')) + '</label><input class="ss-input" id="da" value="' + esc(p.desc_ar || '') + '"></div><div><label class="ss-label">' + esc(L('وصف قصير بالإنجليزي', 'Short description (English)')) + '</label><input class="ss-input" id="de" dir="ltr" value="' + esc(p.desc_en || '') + '"></div>' : '') +
      '<div><label class="ss-label">' + esc(L('الأيقونة', 'Icon')) + '</label><select class="ss-select" id="ic">' + ICONS.map(function (i) { return '<option value="' + i + '"' + (i === p.icon ? ' selected' : '') + '>' + i.replace('fa-', '') + '</option>'; }).join('') + '</select></div>' +
      '<label style="display:flex;gap:8px;align-items:center;align-self:end"><input type="checkbox" id="vis"' + (p.visible !== false ? ' checked' : '') + '> ' + esc(L('ظاهرة للزوار', 'Visible to visitors')) + '</label>' +
      (type === 'link' ? '<div class="full"><label class="ss-label">URL *</label><input class="ss-input" id="url" type="url" dir="ltr" required value="' + esc(p.url || '') + '" placeholder="https://"></div>' : '') +
      '</div>' +
      (type === 'content' ? '<h3 style="margin:18px 0 8px">' + esc(L('محتوى الصفحة', 'Page content')) + '</h3><div id="blocks"></div><div style="display:flex;gap:6px;flex-wrap:wrap" id="addb">' + Object.keys(BT).map(function (k) { return '<button type="button" class="ss-btn ghost sm" data-add="' + k + '"><i class="fas ' + BT[k][1] + '"></i> ' + esc(BT[k][0]) + '</button>'; }).join('') + '</div>' : '') +
      (type === 'list' ? '<h3 style="margin:18px 0 8px">' + esc(L('حقول القائمة', 'List fields')) + '</h3><p style="color:var(--ink-2);margin-top:0;font-size:.85rem">' + esc(L('أول حقل هو العنوان الظاهر في الكرت.', 'The first field is the card title.')) + '</p><div id="fields"></div><button type="button" class="ss-btn ghost sm" id="addf"><i class="fas fa-plus"></i> ' + esc(L('حقل', 'Field')) + '</button>' +
        '<div style="margin-top:12px"><label class="ss-label">' + esc(L('طريقة العرض', 'Layout')) + '</label><select class="ss-select" id="lay" style="max-width:240px">' + opt('cards', 'كروت', 'Cards', p.layout) + opt('table', 'جدول', 'Table', p.layout) + '</select></div>' : '') +
      '<div style="display:flex;gap:8px;margin-top:18px"><button class="ss-btn" type="submit">' + esc(L('حفظ', 'Save')) + '</button><button class="ss-btn ghost" type="button" id="x">' + esc(L('إلغاء', 'Cancel')) + '</button></div></form>', 'wide');
    $('#x', b.box).onclick = b.close;

    function drawBlocks() {
      var box = $('#blocks', b.box); if (!box) return;
      box.innerHTML = blocks.length ? blocks.map(function (k, i) {
        var h = '<div class="blk"><div style="display:flex;gap:6px;align-items:center"><b style="flex:1"><i class="fas ' + BT[k.t][1] + '"></i> ' + esc(BT[k.t][0]) + '</b><button type="button" class="ss-btn ghost sm" data-u="' + i + '"><i class="fas fa-arrow-up"></i></button><button type="button" class="ss-btn ghost sm" data-w="' + i + '"><i class="fas fa-arrow-down"></i></button><button type="button" class="ss-btn danger sm" data-x="' + i + '"><i class="fas fa-trash"></i></button></div>';
        if (k.t === 'h' || k.t === 'p') h += '<' + (k.t === 'h' ? 'input class="ss-input"' : 'textarea class="ss-textarea"') + ' data-b="' + i + '" data-k="ar" placeholder="' + esc(L('بالعربي', 'Arabic')) + '" value="' + esc(k.ar || '') + '">' + (k.t === 'p' ? esc(k.ar || '') + '</textarea>' : '') +
          '<' + (k.t === 'h' ? 'input class="ss-input"' : 'textarea class="ss-textarea"') + ' dir="ltr" data-b="' + i + '" data-k="en" placeholder="English" value="' + esc(k.en || '') + '">' + (k.t === 'p' ? esc(k.en || '') + '</textarea>' : '');
        if (k.t === 'img') h += '<input class="ss-input" dir="ltr" data-b="' + i + '" data-k="url" placeholder="https://… ' + esc(L('أو ارفع صورة', 'or upload')) + '" value="' + esc((k.url || '').indexOf('data:') === 0 ? '' : k.url || '') + '"><input type="file" accept="image/*" data-up="' + i + '" class="ss-input">' + (k.url ? '<img src="' + esc(k.url) + '" style="max-height:90px;border-radius:8px;align-self:start">' : '');
        if (k.t === 'video') h += '<input class="ss-input" dir="ltr" data-b="' + i + '" data-k="url" placeholder="YouTube URL" value="' + esc(k.url || '') + '">';
        if (k.t === 'btn') h += '<input class="ss-input" data-b="' + i + '" data-k="ar" placeholder="' + esc(L('نص الزر بالعربي', 'Button text (Arabic)')) + '" value="' + esc(k.ar || '') + '"><input class="ss-input" dir="ltr" data-b="' + i + '" data-k="en" placeholder="Button text (English)" value="' + esc(k.en || '') + '"><input class="ss-input" dir="ltr" data-b="' + i + '" data-k="url" placeholder="https://" value="' + esc(k.url || '') + '">';
        return h + '</div>';
      }).join('') : '<div class="empty" style="padding:16px">' + esc(L('أضف أول عنصر من الأزرار تحت.', 'Add your first block with the buttons below.')) + '</div>';
      $$('[data-b]', box).forEach(function (el) { el.oninput = function () { blocks[+el.dataset.b][el.dataset.k] = el.value; }; });
      $$('[data-u]', box).forEach(function (x) { x.onclick = function () { var i = +x.dataset.u; if (i > 0) { var t = blocks[i]; blocks[i] = blocks[i - 1]; blocks[i - 1] = t; drawBlocks(); } }; });
      $$('[data-w]', box).forEach(function (x) { x.onclick = function () { var i = +x.dataset.w; if (i < blocks.length - 1) { var t = blocks[i]; blocks[i] = blocks[i + 1]; blocks[i + 1] = t; drawBlocks(); } }; });
      $$('[data-x]', box).forEach(function (x) { x.onclick = function () { blocks.splice(+x.dataset.x, 1); drawBlocks(); }; });
      $$('[data-up]', box).forEach(function (x) { x.onchange = function () { if (x.files[0]) imgToData(x.files[0], 900).then(function (d) { blocks[+x.dataset.up].url = d; drawBlocks(); }); }; });
    }
    $$('[data-add]', b.box).forEach(function (x) { x.onclick = function () { blocks.push({ t: x.dataset.add }); drawBlocks(); }; });
    drawBlocks();

    var FT = [['text', 'نص قصير', 'Short text'], ['textarea', 'نص طويل', 'Long text'], ['url', 'رابط', 'Link'], ['image', 'صورة', 'Image'], ['date', 'تاريخ', 'Date'], ['number', 'رقم', 'Number']];
    function drawFields() {
      var box = $('#fields', b.box); if (!box) return;
      box.innerHTML = fields.map(function (f, i) {
        return '<div style="display:grid;grid-template-columns:1fr 1fr 150px auto;gap:6px;margin-bottom:6px"><input class="ss-input" data-f="' + i + '" data-k="ar" placeholder="' + esc(L('اسم الحقل بالعربي', 'Label (Arabic)')) + '" value="' + esc(f.ar) + '"><input class="ss-input" dir="ltr" data-f="' + i + '" data-k="en" placeholder="Label (English)" value="' + esc(f.en) + '"><select class="ss-select" data-f="' + i + '" data-k="t">' + FT.map(function (t) { return opt(t[0], t[1], t[2], f.t); }).join('') + '</select><button type="button" class="ss-btn danger sm" data-fx="' + i + '"' + (fields.length < 2 ? ' disabled' : '') + '><i class="fas fa-trash"></i></button></div>';
      }).join('');
      $$('[data-f]', box).forEach(function (el) { el.oninput = el.onchange = function () { fields[+el.dataset.f][el.dataset.k] = el.value; }; });
      $$('[data-fx]', box).forEach(function (x) { x.onclick = function () { fields.splice(+x.dataset.fx, 1); drawFields(); }; });
    }
    if ($('#addf', b.box)) $('#addf', b.box).onclick = function () { fields.push({ k: 'f' + (Date.now() % 100000), t: 'text', ar: '', en: '' }); drawFields(); };
    drawFields();

    $('form', b.box).onsubmit = function (e) {
      e.preventDefault();
      var id = p.id || ('p' + Date.now());
      var rec = { id: id, type: type, title_ar: $('#ta', b.box).value.trim(), title_en: $('#te', b.box).value.trim(), icon: $('#ic', b.box).value, visible: $('#vis', b.box).checked };
      if (type !== 'builtin') {
        rec.desc_ar = $('#da', b.box).value.trim(); rec.desc_en = $('#de', b.box).value.trim();
        rec.order = typeof p.order === 'number' ? p.order : (list2().length * 10 + 10);
      }
      if (type === 'link') rec.url = $('#url', b.box).value.trim();
      if (type === 'content') rec.blocks = blocks;
      if (type === 'list') { rec.layout = $('#lay', b.box).value; rec.fields = fields.filter(function (f) { return f.ar || f.en; }).map(function (f) { f.en = f.en || f.ar; f.ar = f.ar || f.en; return f; }); if (!rec.fields.length) return toast(L('أضف حقلًا واحدًا على الأقل', 'Add at least one field')); }
      var w = type === 'builtin' ? db.ref('sitePages/' + id).update({ title_ar: rec.title_ar, title_en: rec.title_en, icon: rec.icon, visible: rec.visible }) : db.ref('sitePages/' + id).set(rec);
      w.then(function () { toast(L('تم الحفظ ✔', 'Saved ✔')); b.close(); if (isNew && type === 'list') go('items:' + id); }).catch(function (er) { toast(er.code || er.message); });
    };
    function list2() { return SS.mergePages(ref('sitePages')); }
  }

  function viewItems(host, pid) {
    var p = ref('sitePages')[pid];
    if (!p) { host.innerHTML = '<div class="ss-card empty">' + esc(L('الصفحة غير موجودة.', 'Page not found.')) + '</div>'; return; }
    host.innerHTML = '<div class="toolbar"><button class="ss-btn ghost sm" id="back"><i class="fas fa-arrow-right" style="' + (SS.lang === 'en' ? 'transform:scaleX(-1)' : '') + '"></i> ' + esc(L('الصفحات', 'Pages')) + '</button><b style="font-size:1.1rem">' + esc(L(p.title_ar, p.title_en || p.title_ar)) + '</b><span class="grow"></span><a class="ss-btn ghost sm" target="_blank" href="page.html?id=' + encodeURIComponent(pid) + '"><i class="fas fa-eye"></i> ' + esc(L('معاينة', 'Preview')) + '</a></div><div id="inner"></div>';
    $('#back', host).onclick = function () { go('pages'); };
    var fs = (p.fields || []).map(function (f, i) { return { k: f.k, t: f.t, ar: f.ar, en: f.en, req: i === 0, full: f.t === 'textarea' || f.t === 'image' }; });
    crud($('#inner', host), { path: 'pageData/' + pid, ar: p.title_ar, en: p.title_en || p.title_ar, fields: fs, cols: fs.filter(function (f) { return f.t !== 'textarea'; }).slice(0, 5).map(function (f) { return f.k; }), sort: '-id' });
  }

  /* ───────────── Settings ───────────── */
  function viewSettings(host) {
    var s = SS.settings || {};
    host.innerHTML = '<form class="ss-card" style="max-width:760px"><div class="form-grid">' +
      '<div><label class="ss-label">' + esc(L('اسم المدرسة بالعربي', 'School name (Arabic)')) + '</label><input class="ss-input" id="na" value="' + esc(s.name_ar || '') + '" placeholder="مدرستي الذكية"></div>' +
      '<div><label class="ss-label">' + esc(L('اسم المدرسة بالإنجليزي', 'School name (English)')) + '</label><input class="ss-input" id="ne" dir="ltr" value="' + esc(s.name_en || '') + '" placeholder="Smart School"></div>' +
      '<div class="full"><label class="ss-label">' + esc(L('الشعار (إيموجي أو رابط صورة أو ارفع صورة)', 'Logo (emoji, image link, or upload)')) + '</label><div style="display:flex;gap:8px"><input class="ss-input" id="lg" value="' + esc((s.logo || '').indexOf('data:') === 0 ? '' : s.logo || '') + '" placeholder="✎"><input type="file" accept="image/*" id="lgf" class="ss-input"></div><input type="hidden" id="lgd" value="' + esc((s.logo || '').indexOf('data:') === 0 ? s.logo : '') + '"></div>' +
      '<div><label class="ss-label">' + esc(L('الخلفية المتحركة', 'Animated background')) + '</label><select class="ss-select" id="bg">' + opt('full', 'مشهد متحرك لكل صفحة', 'Animated scene per page', (s.bg === 'symbols' || !s.bg) ? 'full' : (s.bg === 'aurora' ? 'lights' : s.bg)) + opt('lights', 'إضاءة هادئة فقط', 'Soft lights only', (s.bg === 'aurora') ? 'lights' : s.bg) + opt('none', 'بدون حركة', 'No motion', s.bg) + '</select></div>' +
      '<div><label class="ss-label">' + esc(L('عدد الحصص في اليوم', 'Periods per day')) + '</label><input class="ss-input" id="pr" type="number" min="1" max="12" value="' + esc(s.periods || 7) + '"></div>' +
      '<div><label class="ss-label">' + esc(L('اللغة الافتراضية للزوار', 'Default visitor language')) + '</label><select class="ss-select" id="dl">' + opt('ar', 'العربية', 'Arabic', s.defaultLang || 'ar') + opt('en', 'الإنجليزية', 'English', s.defaultLang) + '</select></div>' +
      '<div><label class="ss-label">' + esc(L('الوضع الافتراضي', 'Default theme')) + '</label><select class="ss-select" id="dt">' + opt('', 'حسب جهاز الزائر', 'Follow visitor device', s.defaultTheme || '') + opt('light', 'فاتح', 'Light', s.defaultTheme) + opt('dark', 'داكن', 'Dark', s.defaultTheme) + '</select></div>' +
      '<label class="full" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="as"' + (s.assistant !== false ? ' checked' : '') + '> ' + esc(L('تفعيل مساعد الطالب «نور» في كل الصفحات', 'Enable the "Nour" student assistant on all pages')) + '</label>' +
      '</div><div style="margin-top:16px;display:flex;gap:8px;align-items:center"><button class="ss-btn" type="submit">' + esc(L('حفظ الإعدادات', 'Save settings')) + '</button><a id="health" class="ss-btn ghost" href="/api/health" target="_blank">' + esc(L('فحص المساعد الذكي', 'Check AI assistant')) + '</a></div></form>';
    $('#lgf', host).onchange = function () { if (this.files[0]) imgToData(this.files[0], 96).then(function (d) { $('#lgd', host).value = d; toast(L('تم تجهيز الشعار', 'Logo ready')); }); };
    $('#bg', host).onchange = function () { SS.setBackground(this.value); };
    $('form', host).onsubmit = function (e) {
      e.preventDefault();
      var logo = $('#lgd', host).value || $('#lg', host).value.trim();
      db.ref('siteSettings').update({ name_ar: $('#na', host).value.trim(), name_en: $('#ne', host).value.trim(), logo: logo, bg: $('#bg', host).value, periods: Math.max(1, Math.min(12, +$('#pr', host).value || 7)), defaultLang: $('#dl', host).value, defaultTheme: $('#dt', host).value, assistant: $('#as', host).checked })
        .then(function () { toast(L('تم حفظ الإعدادات ✔', 'Settings saved ✔')); }).catch(function (er) { toast(er.code || er.message); });
    };
  }

  /* ───────────── Admins ───────────── */
  function viewAdmins(host) {
    function draw() {
      var ad = ref('admins'), info = ref('adminInfo');
      host.innerHTML = '<div class="ss-card" style="margin-bottom:16px"><b>' + esc(L('معرّفك (UID):', 'Your UID:')) + '</b> <code dir="ltr">' + esc(auth.currentUser.uid) + '</code></div>' +
        '<div class="tbl-wrap" style="margin-bottom:16px"><table class="tbl"><thead><tr><th>' + esc(L('المسؤول', 'Admin')) + '</th><th>UID</th><th></th></tr></thead><tbody>' + Object.keys(ad).map(function (u) {
          return '<tr><td>' + esc((info[u] && info[u].email) || '—') + '</td><td dir="ltr"><code>' + esc(u) + '</code></td><td style="text-align:end">' + (u === auth.currentUser.uid ? '<span class="ss-badge ok">' + esc(L('أنت', 'You')) + '</span>' : '<button class="ss-btn danger sm" data-d="' + esc(u) + '"><i class="fas fa-trash"></i></button>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<form class="ss-card" style="max-width:560px;display:grid;gap:10px"><h3 style="margin:0">' + esc(L('إضافة مسؤول', 'Add an admin')) + '</h3><p style="margin:0;color:var(--ink-2);font-size:.88rem">' + esc(L('اكتب بريده وكلمة مرور (8 أحرف على الأقل) وهيتعمله حساب أدمن فورًا.', 'Enter his email and a password (min 8 characters); an admin account is created right away.')) + '</p>' +
        '<input class="ss-input" id="em" type="email" dir="ltr" placeholder="email" required><input class="ss-input" id="ui" dir="ltr" placeholder="UID" required><button class="ss-btn" type="submit">' + esc(L('إضافة', 'Add')) + '</button></form>';
      $$('[data-d]', host).forEach(function (b) { b.onclick = function () { if (confirmDel()) { db.ref('admins/' + b.dataset.d).remove(); db.ref('adminInfo/' + b.dataset.d).remove(); } }; });
      $('form', host).onsubmit = function (e) {
        e.preventDefault(); var em = $('#em', host).value.trim(), err = $('#adderr', host), btn = $('button[type=submit]', host); err.textContent = ''; btn.disabled = true;
        auth.createUserWithEmailAndPassword(em, $('#ui', host).value).then(function () { toast(L('تمت الإضافة', 'Added')); }).catch(function (x) {
          btn.disabled = false;
          var m = { 'auth/email-already-in-use': L('البريد مستخدم بالفعل.', 'Email already in use.'), 'auth/weak-password': L('كلمة المرور لازم 8 أحرف على الأقل.', 'Password must be at least 8 characters.'), 'auth/invalid-email': L('البريد غير صحيح.', 'Invalid email.') };
          err.textContent = m[x.code] || x.code || x.message;
        });
      };
    }
    onRef('admins', function () { if (host.isConnected && view === 'admins') draw(); }); onRef('adminInfo', function () { if (host.isConnected && view === 'admins') draw(); });
    draw();
  }


  /* ───────────── Student affairs ───────────── */
  var CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function makeCode(used) { var c; do { c = ''; var a = new Uint32Array(6); crypto.getRandomValues(a); for (var i = 0; i < 6; i++) c += CODE_CHARS[a[i] % CODE_CHARS.length]; } while (used[c]); used[c] = 1; return c; }
  function usedCodes() { var u = {}; arr(ref('students')).forEach(function (s) { if (s.code) u[String(s.code).toUpperCase()] = 1; }); return u; }
  function printModal(title, html) {
    var b = modal('<div id="pm">' + (title ? '<h2>' + esc(title) + '</h2>' : '') + html + '</div><div style="margin-top:14px;display:flex;gap:8px"><button class="ss-btn" id="pr"><i class="fas fa-print"></i> ' + esc(L('طباعة', 'Print')) + '</button><button class="ss-btn ghost" id="x">' + esc(L('إغلاق', 'Close')) + '</button></div>', 'wide');
    $('#x', b.box).onclick = b.close; $('#pr', b.box).onclick = function () { window.print(); };
  }
  window.addEventListener('beforeprint', function () { if ($('.modal-bg')) document.body.classList.add('pm'); });
  window.addEventListener('afterprint', function () { document.body.classList.remove('pm'); });

  function parseImport(text) {
    var rows = text.replace(/^\ufeff/, '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (rows.length && /^(الاسم|اسم|name)/i.test(rows[0])) rows.shift();
    return rows.map(function (l) {
      var p = l.split(/\t|\||;|,|،/).map(function (x) { return x.trim(); });
      return { name: p[0], cls: p[1] || '', phone: p[2] || '' };
    }).filter(function (r) { return r.name; });
  }
  function viewStudents(host) {
    var sel = {}, q = '', cf = localStorage.getItem('ss.ad.cf') || '*', lastCls = localStorage.getItem('ss.ad.lastcls') || '';
    function classes() { return arr(ref('classes')).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar', { numeric: true }); }); }
    function rows() {
      return arr(ref('students')).filter(function (s) { return cf === '*' || (cf === '' ? !s.classId : s.classId === cf); })
        .filter(function (s) { return !q || (String(s.name) + ' ' + (s.guardianPhone || '') + ' ' + (s.code || '')).toLowerCase().indexOf(q) > -1; })
        .sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
    }
    function shell() {
      var cl = classes();
      host.innerHTML = '<div class="ss-card" style="margin-bottom:14px"><form id="quick" style="display:grid;grid-template-columns:2fr 1fr 1fr auto;gap:8px;align-items:end"><div><label class="ss-label" for="qn">' + esc(L('اسم الطالب', 'Student name')) + '</label><input class="ss-input" id="qn" required autocomplete="off" placeholder="' + esc(L('اكتب الاسم واضغط Enter', 'Type the name and press Enter')) + '"></div><div><label class="ss-label" for="qc">' + esc(L('الفصل', 'Class')) + '</label><select class="ss-select" id="qc"><option value="">—</option>' + cl.map(function (c) { return opt(c.id, c.name, c.name, lastCls); }).join('') + '</select></div><div><label class="ss-label" for="qp">' + esc(L('هاتف ولي الأمر', 'Guardian phone')) + '</label><input class="ss-input" id="qp" dir="ltr" autocomplete="off"></div><button class="ss-btn" type="submit"><i class="fas fa-plus"></i> ' + esc(L('إضافة', 'Add')) + '</button></form></div>' +
        '<div class="toolbar"><select class="ss-select" id="cf"><option value="*">' + esc(L('كل الفصول', 'All classes')) + '</option>' + cl.map(function (c) { return opt(c.id, c.name, c.name, cf); }).join('') + opt('', 'بدون فصل', 'No class', cf) + '</select><input class="ss-input" id="q" placeholder="' + esc(L('بحث بالاسم أو الهاتف أو الكود…', 'Search name, phone or code…')) + '"><span class="grow"></span>' +
        '<button class="ss-btn ghost sm" id="imp"><i class="fas fa-file-import"></i> ' + esc(L('استيراد قائمة', 'Import list')) + '</button><button class="ss-btn ghost sm" id="gen"><i class="fas fa-key"></i> ' + esc(L('توليد الأكواد الناقصة', 'Generate missing codes')) + '</button><button class="ss-btn ghost sm" id="plist"><i class="fas fa-print"></i> ' + esc(L('كشف الفصل', 'Class sheet')) + '</button><button class="ss-btn ghost sm" id="pcards"><i class="fas fa-id-card"></i> ' + esc(L('كروت الأكواد', 'Code cards')) + '</button><button class="ss-btn ghost sm" id="csv"><i class="fas fa-file-csv"></i> CSV</button><button class="ss-btn danger sm" id="delsel" disabled></button></div><div id="tbl"></div>';
      $('#cf', host).onchange = function () { cf = this.value; localStorage.setItem('ss.ad.cf', cf); sel = {}; table(); };
      $('#q', host).oninput = function () { q = this.value.trim().toLowerCase(); table(); };
      $('#quick', host).onsubmit = quickAdd; $('#imp', host).onclick = importDlg; $('#gen', host).onclick = genCodes;
      $('#plist', host).onclick = function () { var r = rows(); printModal(L('كشف الطلاب', 'Student list') + (cf !== '*' ? ' — ' + refLabel('classes', cf) : ''), '<table class="tbl"><thead><tr><th>#</th><th>' + esc(L('الاسم', 'Name')) + '</th><th>' + esc(L('الفصل', 'Class')) + '</th><th>' + esc(L('هاتف ولي الأمر', 'Guardian phone')) + '</th></tr></thead><tbody>' + r.map(function (s, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(s.name) + '</td><td>' + esc(refLabel('classes', s.classId)) + '</td><td dir="ltr">' + esc(s.guardianPhone || '') + '</td></tr>'; }).join('') + '</tbody></table>'); };
      $('#pcards', host).onclick = function () { var r = rows().filter(function (s) { return s.code; }); if (!r.length) return toast(L('مفيش أكواد. اضغط «توليد الأكواد الناقصة».', 'No codes yet. Press "Generate missing codes".')); printModal(L('كروت دخول الامتحانات', 'Exam access cards'), '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">' + r.map(function (s) { return '<div style="border:1.5px dashed #888;border-radius:10px;padding:10px;text-align:center;break-inside:avoid"><b>' + esc(s.name) + '</b><div style="font-size:.8rem;opacity:.7">' + esc(refLabel('classes', s.classId)) + '</div><div style="font:700 1.5rem monospace;letter-spacing:3px;margin-top:6px" dir="ltr">' + esc(s.code) + '</div></div>'; }).join('') + '</div><p style="font-size:.8rem;opacity:.7">' + esc(L('الكود سري: استخدمه للدخول لصفحة الامتحانات.', 'Keep your code private: use it to enter the exams page.')) + '</p>'); };
      $('#csv', host).onclick = function () { csvDownload('students', [[L('الاسم', 'Name'), L('الفصل', 'Class'), L('هاتف ولي الأمر', 'Guardian phone'), L('الكود', 'Code')]].concat(rows().map(function (s) { return [s.name, refLabel('classes', s.classId), s.guardianPhone, s.code]; }))); };
      $('#delsel', host).onclick = function () {
        var ids = Object.keys(sel).filter(function (k) { return sel[k]; }); if (!ids.length) return;
        if (!confirmDel(L('حذف ' + ids.length + ' طالب نهائيًا؟', 'Delete ' + ids.length + ' students permanently?'))) return;
        var up = {}; ids.forEach(function (i) { up[i] = null; });
        db.ref('students').update(up).then(function () { sel = {}; toast(L('تم حذف ' + ids.length + ' طالب', ids.length + ' students deleted')); });
      };
      table();
    }
    function table() {
      var r = rows(), n = Object.keys(sel).filter(function (k) { return sel[k]; }).length, del = $('#delsel', host);
      del.disabled = !n; del.innerHTML = '<i class="fas fa-trash"></i> ' + esc(n ? L('حذف المحدد (' + n + ')', 'Delete selected (' + n + ')') : L('حذف المحدد', 'Delete selected'));
      var box = $('#tbl', host);
      if (!r.length) { box.innerHTML = '<div class="ss-card empty">' + esc(L('لا يوجد طلاب هنا. أضف من الأعلى أو استورد قائمة.', 'No students here. Add above or import a list.')) + '</div>'; return; }
      var all = r.every(function (s) { return sel[s.id]; });
      box.innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th style="width:36px"><input type="checkbox" id="all"' + (all ? ' checked' : '') + ' aria-label="select all" style="width:18px;height:18px"></th><th>#</th><th>' + esc(L('الاسم', 'Name')) + '</th><th>' + esc(L('الفصل', 'Class')) + '</th><th>' + esc(L('هاتف ولي الأمر', 'Guardian phone')) + '</th><th>' + esc(L('كود الامتحانات', 'Exam code')) + '</th><th></th></tr></thead><tbody>' +
        r.map(function (s, i) { return '<tr><td><input type="checkbox" data-s="' + esc(s.id) + '"' + (sel[s.id] ? ' checked' : '') + ' style="width:18px;height:18px" aria-label="select"></td><td>' + (i + 1) + '</td><td><b>' + esc(s.name) + '</b></td><td>' + esc(refLabel('classes', s.classId)) + '</td><td dir="ltr">' + esc(s.guardianPhone || '') + '</td><td><code dir="ltr">' + esc(s.code || '—') + '</code></td><td style="white-space:nowrap;text-align:end"><button class="ss-btn ghost sm" data-e="' + esc(s.id) + '"><i class="fas fa-pen"></i></button> <button class="ss-btn danger sm" data-d="' + esc(s.id) + '"><i class="fas fa-trash"></i></button></td></tr>'; }).join('') + '</tbody></table></div>';
      $('#all', box).onchange = function () { var c = this.checked; r.forEach(function (s) { sel[s.id] = c; }); table(); };
      $$('[data-s]', box).forEach(function (c) { c.onchange = function () { sel[c.dataset.s] = c.checked; var n2 = Object.keys(sel).filter(function (k) { return sel[k]; }).length; del.disabled = !n2; del.innerHTML = '<i class="fas fa-trash"></i> ' + esc(n2 ? L('حذف المحدد (' + n2 + ')', 'Delete selected (' + n2 + ')') : L('حذف المحدد', 'Delete selected')); }; });
      $$('[data-e]', box).forEach(function (b) { b.onclick = function () { openForm(ST.students, ref('students')[b.dataset.e] || r.filter(function (x) { return String(x.id) === b.dataset.e; })[0]); }; });
      $$('[data-d]', box).forEach(function (b) { b.onclick = function () { if (confirmDel(L('حذف هذا الطالب؟', 'Delete this student?'))) db.ref('students/' + b.dataset.d).remove().then(function () { toast(L('تم الحذف', 'Deleted')); }); }; });
    }
    function quickAdd(e) {
      e.preventDefault();
      var name = $('#qn', host).value.trim(); if (!name) return;
      var id = Date.now(), o = { id: id, name: name, code: makeCode(usedCodes()) };
      var c = $('#qc', host).value, p = $('#qp', host).value.trim(); if (c) { o.classId = c; localStorage.setItem('ss.ad.lastcls', c); lastCls = c; } if (p) o.guardianPhone = p;
      db.ref('students/' + id).set(o).then(function () { toast(L('تمت إضافة ', 'Added ') + name); $('#qn', host).value = ''; $('#qp', host).value = ''; $('#qn', host).focus(); }).catch(function (er) { toast(er.code || er.message); });
    }
    function genCodes() {
      var used = usedCodes(), up = {}, n = 0;
      arr(ref('students')).forEach(function (s) { if (!s.code) { up[s.id + '/code'] = makeCode(used); n++; } });
      if (!n) return toast(L('كل الطلاب عندهم أكواد', 'Every student already has a code'));
      db.ref('students').update(up).then(function () { toast(L('تم توليد ' + n + ' كود', n + ' codes generated')); });
    }
    function importDlg() {
      var b = modal('<h2>' + esc(L('استيراد قائمة طلاب', 'Import a student list')) + '</h2><p style="margin:0 0 10px;color:var(--ink-2);font-size:.88rem">' + esc(L('الصق الأسماء (سطر لكل طالب) بالشكل: الاسم، الفصل، هاتف ولي الأمر (الفصل والهاتف اختياريين). تقدر تنسخ مباشرة من Excel، أو ترفع ملف CSV.', 'Paste names (one per line): name, class, guardian phone (class and phone optional). You can copy straight from Excel or upload a CSV file.')) + '</p>' +
        '<textarea class="ss-textarea" id="txt" style="min-height:160px" dir="auto" placeholder="أحمد علي، 1/2، 01012345678&#10;منى حسن، 1/2"></textarea><div style="margin:8px 0"><input type="file" accept=".csv,.txt,text/csv,text/plain" id="fl" class="ss-input"></div><div id="prev" style="margin:10px 0;font-size:.9rem"></div><div style="display:flex;gap:8px"><button class="ss-btn" id="go" disabled>' + esc(L('استيراد', 'Import')) + '</button><button class="ss-btn ghost" id="x">' + esc(L('إلغاء', 'Cancel')) + '</button></div>', 'wide');
      var parsed = [];
      function preview() {
        parsed = parseImport($('#txt', b.box).value);
        var have = {}; classes().forEach(function (c) { have[String(c.name).trim()] = c.id; });
        var exist = {}; arr(ref('students')).forEach(function (s) { exist[String(s.name).trim() + '|' + (s.classId || '')] = 1; });
        var newCls = {}, dup = 0, seen = {};
        parsed.forEach(function (r) { r.dup = false; if (r.cls && !have[r.cls]) newCls[r.cls] = 1; var key = r.name + '|' + (have[r.cls] || r.cls || ''); if (exist[r.name + '|' + (have[r.cls] || '')] || seen[key]) { r.dup = true; dup++; } seen[key] = 1; });
        var add = parsed.length - dup;
        $('#prev', b.box).innerHTML = parsed.length ? '<b>' + add + '</b> ' + esc(L('طالب سيُضاف', 'students will be added')) + (dup ? ' · <span style="color:var(--warn)">' + dup + ' ' + esc(L('مكرر هيتخطى', 'duplicates skipped')) + '</span>' : '') + (Object.keys(newCls).length ? ' · ' + esc(L('فصول جديدة هتتنشأ: ', 'new classes will be created: ')) + '<b>' + esc(Object.keys(newCls).join('، ')) + '</b>' : '') : '';
        $('#go', b.box).disabled = !add;
      }
      $('#txt', b.box).oninput = preview;
      $('#fl', b.box).onchange = function () { var f = this.files[0]; if (!f) return; var fr = new FileReader(); fr.onload = function () { $('#txt', b.box).value = fr.result; preview(); }; fr.readAsText(f, 'utf-8'); };
      $('#x', b.box).onclick = b.close;
      $('#go', b.box).onclick = function () {
        var have = {}; classes().forEach(function (c) { have[String(c.name).trim()] = c.id; });
        var up = {}, cu = {}, used = usedCodes(), t = Date.now(), n = 0;
        parsed.forEach(function (r, i) {
          if (r.dup) return;
          var cid = '';
          if (r.cls) { if (!have[r.cls]) { have[r.cls] = 'c' + (t + i); cu[have[r.cls]] = { id: have[r.cls], name: r.cls }; if (/^[123]/.test(r.cls)) cu[have[r.cls]].grade = +r.cls[0]; } cid = have[r.cls]; }
          var id = t + i + 1000, o = { id: id, name: r.name, code: makeCode(used) }; if (cid) o.classId = cid; if (r.phone) o.guardianPhone = r.phone; up[id] = o; n++;
        });
        var w = Object.keys(cu).length ? db.ref('classes').update(cu) : Promise.resolve();
        w.then(function () { return db.ref('students').update(up); }).then(function () { toast(L('تم استيراد ' + n + ' طالب ✔', n + ' students imported ✔')); b.close(); }).catch(function (er) { toast(er.code || er.message); });
      };
    }
    ['classes', 'students'].forEach(function (p) { onRef(p, function () { if (host.isConnected && view === 'students') { var a = document.activeElement, keep = a && a.id === 'qn' ? $('#qn', host).value : null; if (keep === null && a && a.closest && a.closest('#quick')) return; shell(); if (keep !== null) { $('#qn', host).value = keep; $('#qn', host).focus(); } } }); });
    shell();
  }

  /* ───────────── Online exams (builder + results) ───────────── */
  function toLocalInput(iso) { if (!iso) return ''; var d = new Date(iso); if (isNaN(d)) return ''; var z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 16); }
  function fmtDT(iso) { if (!iso) return '—'; try { return new Date(iso).toLocaleString(SS.lang === 'en' ? 'en-GB' : 'ar-EG', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return iso; } }
  function parseQuestions(text) {
    return text.replace(/\r/g, '').split(/\n\s*\n/).map(function (blk) {
      var ls = blk.split('\n').map(function (l) { return l.trim(); }).filter(Boolean); if (ls.length < 3) return null;
      var textQ = ls.shift().replace(/^(س|سؤال|Q)?\s*\d*\s*[:.\-)]\s*/i, ''), answer = -1;
      var opts = ls.map(function (l, i) { var star = l[0] === '*'; if (star) { answer = i; l = l.slice(1).trim(); } return l.replace(/^[أ-يA-Da-d١-٩\d][\)\.\-:]\s*/, ''); });
      if (answer < 0) answer = 0;
      var tf = opts.length === 2 && /^(صح|true)$/i.test(opts[0]) && /^(خطأ|خطا|false)$/i.test(opts[1]);
      return tf ? { type: 'tf', text: textQ, answer: answer, points: 1 } : { type: 'mcq', text: textQ, options: opts.slice(0, 6), answer: answer, points: 1 };
    }).filter(Boolean);
  }
  function viewExams(host) {
    function draw() {
      var list = arr(ref('exams')).sort(function (a, b) { return String(b.id).localeCompare(String(a.id)); });
      host.innerHTML = '<div class="toolbar"><p style="margin:0;color:var(--ink-2);flex:1;min-width:240px">' + esc(L('الطالب بيدخل بكوده الشخصي، والتصحيح بيتم على السيرفر والإجابات الصحيحة مبتوصلش لمتصفحه.', 'Students enter with their personal code. Grading runs on the server and the answer key never reaches the student\'s browser.')) + '</p><button class="ss-btn" id="add"><i class="fas fa-plus"></i> ' + esc(L('امتحان جديد', 'New exam')) + '</button></div>' +
        (list.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + esc(L('الامتحان', 'Exam')) + '</th><th>' + esc(L('الفصول', 'Classes')) + '</th><th>' + esc(L('الموعد', 'Window')) + '</th><th>' + esc(L('المدة', 'Duration')) + '</th><th>' + esc(L('الأسئلة', 'Questions')) + '</th><th>' + esc(L('منشور', 'Published')) + '</th><th></th></tr></thead><tbody>' + list.map(function (e) {
          var cls = (e.classIds || []).map(function (c) { return refLabel('classes', c); }).join('، ') || L('كل الفصول', 'All classes');
          return '<tr><td><b>' + esc(e.title) + '</b><div style="color:var(--ink-2);font-size:.8rem">' + esc(e.subject || '') + '</div></td><td>' + esc(cls) + '</td><td style="white-space:nowrap;font-size:.82rem">' + esc(fmtDT(e.start)) + '<br>' + esc(fmtDT(e.end)) + '</td><td>' + esc(e.durationMin || 30) + ' ' + esc(L('د', 'min')) + '</td><td>' + (e.questions || []).length + '</td><td><input type="checkbox" data-p="' + esc(e.id) + '"' + (e.published !== false ? ' checked' : '') + ' style="width:20px;height:20px" aria-label="published"></td>' +
            '<td style="white-space:nowrap;text-align:end"><button class="ss-btn mark sm" data-r="' + esc(e.id) + '"><i class="fas fa-chart-column"></i> ' + esc(L('النتائج', 'Results')) + '</button> <button class="ss-btn ghost sm" data-e="' + esc(e.id) + '"><i class="fas fa-pen"></i></button> <button class="ss-btn danger sm" data-d="' + esc(e.id) + '"><i class="fas fa-trash"></i></button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="ss-card empty">' + esc(L('لا توجد امتحانات بعد.', 'No exams yet.')) + '</div>');
      $('#add', host).onclick = function () { editExam(null); };
      $$('[data-e]', host).forEach(function (b) { b.onclick = function () { editExam(ref('exams')[b.dataset.e]); }; });
      $$('[data-r]', host).forEach(function (b) { b.onclick = function () { examResults(ref('exams')[b.dataset.r]); }; });
      $$('[data-p]', host).forEach(function (c) { c.onchange = function () { db.ref('exams/' + c.dataset.p + '/published').set(c.checked); }; });
      $$('[data-d]', host).forEach(function (b) { b.onclick = function () { if (confirmDel(L('حذف الامتحان وكل نتائجه؟', 'Delete this exam and all its results?'))) { db.ref('exams/' + b.dataset.d).remove(); db.ref('attempts/' + b.dataset.d).remove(); } }; });
    }
    onRef('exams', function () { if (host.isConnected && view === 'exams') draw(); }); onRef('classes', function () { if (host.isConnected && view === 'exams') draw(); });
    draw();
  }
  function editExam(ex) {
    var isNew = !ex; ex = ex || { published: true, showResult: true, durationMin: 30, classIds: [], questions: [] };
    var qs = JSON.parse(JSON.stringify(ex.questions || [])), cls = arr(ref('classes')).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar', { numeric: true }); });
    var b = modal('<h2>' + esc(isNew ? L('امتحان جديد', 'New exam') : L('تعديل الامتحان', 'Edit exam')) + '</h2><form><div class="form-grid">' +
      '<div class="full"><label class="ss-label">' + esc(L('عنوان الامتحان', 'Exam title')) + ' *</label><input class="ss-input" id="t" required value="' + esc(ex.title || '') + '"></div>' +
      '<div><label class="ss-label">' + esc(L('المادة', 'Subject')) + '</label><input class="ss-input" id="sj" value="' + esc(ex.subject || '') + '"></div>' +
      '<div><label class="ss-label">' + esc(L('المدة بالدقائق', 'Duration (minutes)')) + '</label><input class="ss-input" id="du" type="number" min="1" max="300" value="' + esc(ex.durationMin || 30) + '"></div>' +
      '<div><label class="ss-label">' + esc(L('يبدأ', 'Opens')) + ' *</label><input class="ss-input" id="st" type="datetime-local" required value="' + esc(toLocalInput(ex.start)) + '"></div>' +
      '<div><label class="ss-label">' + esc(L('ينتهي', 'Closes')) + ' *</label><input class="ss-input" id="en" type="datetime-local" required value="' + esc(toLocalInput(ex.end)) + '"></div>' +
      '<div class="full"><label class="ss-label">' + esc(L('الفصول (سيبها فاضية = كل الفصول)', 'Classes (leave empty = all classes)')) + '</label><div style="display:flex;gap:10px;flex-wrap:wrap">' + (cls.map(function (c) { return '<label class="chip" style="cursor:pointer"><input type="checkbox" data-c="' + esc(c.id) + '"' + ((ex.classIds || []).indexOf(c.id) > -1 ? ' checked' : '') + '> ' + esc(c.name) + '</label>'; }).join('') || '<span style="color:var(--ink-2)">' + esc(L('أضف فصولًا أولًا', 'Add classes first')) + '</span>') + '</div></div>' +
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="sr"' + (ex.showResult !== false ? ' checked' : '') + '> ' + esc(L('إظهار الدرجة للطالب بعد التسليم', 'Show the score to the student after submitting')) + '</label>' +
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="pb"' + (ex.published !== false ? ' checked' : '') + '> ' + esc(L('منشور', 'Published')) + '</label></div>' +
      '<h3 style="margin:18px 0 8px">' + esc(L('الأسئلة', 'Questions')) + ' <span class="chip" id="cnt"></span></h3><div id="qs"></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px"><button type="button" class="ss-btn ghost sm" id="aq"><i class="fas fa-list-ul"></i> ' + esc(L('سؤال اختيار من متعدد', 'Multiple choice')) + '</button><button type="button" class="ss-btn ghost sm" id="at"><i class="fas fa-check"></i> ' + esc(L('صح / خطأ', 'True / False')) + '</button><button type="button" class="ss-btn ghost sm" id="pq"><i class="fas fa-paste"></i> ' + esc(L('لصق أسئلة دفعة واحدة', 'Paste many questions')) + '</button></div>' +
      '<div style="display:flex;gap:8px;margin-top:14px"><button class="ss-btn" type="submit">' + esc(L('حفظ الامتحان', 'Save exam')) + '</button><button class="ss-btn ghost" type="button" id="x">' + esc(L('إلغاء', 'Cancel')) + '</button></div></form>', 'wide');
    $('#x', b.box).onclick = b.close;
    function drawQ() {
      $('#cnt', b.box).textContent = qs.length;
      $('#qs', b.box).innerHTML = qs.length ? qs.map(function (q, i) {
        var h = '<div class="blk"><div style="display:flex;gap:6px;align-items:center"><b style="flex:1">' + (i + 1) + '. ' + esc(q.type === 'tf' ? L('صح / خطأ', 'True / False') : L('اختيار من متعدد', 'Multiple choice')) + '</b><label style="font-size:.8rem">' + esc(L('الدرجة', 'Points')) + ' <input type="number" min="1" max="100" data-pt="' + i + '" value="' + esc(q.points || 1) + '" style="width:56px;padding:4px;border-radius:6px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink)"></label><button type="button" class="ss-btn ghost sm" data-u="' + i + '"><i class="fas fa-arrow-up"></i></button><button type="button" class="ss-btn ghost sm" data-w="' + i + '"><i class="fas fa-arrow-down"></i></button><button type="button" class="ss-btn danger sm" data-x="' + i + '"><i class="fas fa-trash"></i></button></div>' +
          '<textarea class="ss-textarea" data-qt="' + i + '" style="min-height:60px" placeholder="' + esc(L('نص السؤال', 'Question text')) + '">' + esc(q.text || '') + '</textarea>';
        if (q.type === 'tf') h += '<div style="display:flex;gap:16px">' + [[0, 'صح', 'True'], [1, 'خطأ', 'False']].map(function (o) { return '<label><input type="radio" name="a' + i + '" data-ans="' + i + '" value="' + o[0] + '"' + (+q.answer === o[0] ? ' checked' : '') + '> ' + esc(L(o[1], o[2])) + '</label>'; }).join('') + '</div>';
        else { h += (q.options || []).map(function (o, k) { return '<div style="display:flex;gap:8px;align-items:center"><input type="radio" name="a' + i + '" data-ans="' + i + '" value="' + k + '"' + (+q.answer === k ? ' checked' : '') + ' aria-label="correct"><input class="ss-input" data-o="' + i + ',' + k + '" value="' + esc(o) + '" placeholder="' + esc(L('الاختيار ', 'Option ')) + (k + 1) + '"><button type="button" class="ss-btn ghost sm" data-ox="' + i + ',' + k + '"' + ((q.options || []).length <= 2 ? ' disabled' : '') + '><i class="fas fa-xmark"></i></button></div>'; }).join('') + ((q.options || []).length < 6 ? '<button type="button" class="ss-btn ghost sm" data-oa="' + i + '" style="justify-self:start"><i class="fas fa-plus"></i> ' + esc(L('اختيار', 'Option')) + '</button>' : '') + '<small style="color:var(--ink-2)">' + esc(L('الدائرة المعبّأة = الإجابة الصحيحة', 'The filled circle = the correct answer')) + '</small>'; }
        return h + '</div>';
      }).join('') : '<div class="empty" style="padding:16px">' + esc(L('أضف أسئلة من الأزرار تحت.', 'Add questions with the buttons below.')) + '</div>';
      var bx = $('#qs', b.box);
      $$('[data-qt]', bx).forEach(function (e) { e.oninput = function () { qs[+e.dataset.qt].text = e.value; }; });
      $$('[data-pt]', bx).forEach(function (e) { e.oninput = function () { qs[+e.dataset.pt].points = Math.max(1, +e.value || 1); }; });
      $$('[data-ans]', bx).forEach(function (e) { e.onchange = function () { qs[+e.dataset.ans].answer = +e.value; }; });
      $$('[data-o]', bx).forEach(function (e) { e.oninput = function () { var a = e.dataset.o.split(','); qs[+a[0]].options[+a[1]] = e.value; }; });
      $$('[data-ox]', bx).forEach(function (e) { e.onclick = function () { var a = e.dataset.ox.split(',').map(Number), q = qs[a[0]]; q.options.splice(a[1], 1); if (q.answer >= q.options.length) q.answer = 0; else if (q.answer > a[1]) q.answer--; drawQ(); }; });
      $$('[data-oa]', bx).forEach(function (e) { e.onclick = function () { qs[+e.dataset.oa].options.push(''); drawQ(); }; });
      $$('[data-u]', bx).forEach(function (e) { e.onclick = function () { var i = +e.dataset.u; if (i > 0) { var t = qs[i]; qs[i] = qs[i - 1]; qs[i - 1] = t; drawQ(); } }; });
      $$('[data-w]', bx).forEach(function (e) { e.onclick = function () { var i = +e.dataset.w; if (i < qs.length - 1) { var t = qs[i]; qs[i] = qs[i + 1]; qs[i + 1] = t; drawQ(); } }; });
      $$('[data-x]', bx).forEach(function (e) { e.onclick = function () { qs.splice(+e.dataset.x, 1); drawQ(); }; });
    }
    $('#aq', b.box).onclick = function () { qs.push({ type: 'mcq', text: '', options: ['', '', '', ''], answer: 0, points: 1 }); drawQ(); };
    $('#at', b.box).onclick = function () { qs.push({ type: 'tf', text: '', answer: 0, points: 1 }); drawQ(); };
    $('#pq', b.box).onclick = function () {
      var pb = modal('<h2>' + esc(L('لصق أسئلة', 'Paste questions')) + '</h2><p style="margin:0 0 8px;color:var(--ink-2);font-size:.88rem">' + esc(L('سؤال في أول سطر، وبعده الاختيارات كل واحد في سطر، وحط * قبل الإجابة الصحيحة. افصل بين الأسئلة بسطر فاضي.', 'First line is the question, then one option per line; put * before the correct one. Separate questions with a blank line.')) + '</p><textarea class="ss-textarea" id="pt" style="min-height:220px" dir="auto" placeholder="ما عاصمة مصر؟&#10;الإسكندرية&#10;*القاهرة&#10;أسوان&#10;&#10;الشمس نجم؟&#10;*صح&#10;خطأ"></textarea><div style="display:flex;gap:8px;margin-top:12px"><button class="ss-btn" id="ok">' + esc(L('إضافة الأسئلة', 'Add questions')) + '</button><button class="ss-btn ghost" id="no">' + esc(L('إلغاء', 'Cancel')) + '</button></div>');
      $('#no', pb.box).onclick = pb.close;
      $('#ok', pb.box).onclick = function () { var r = parseQuestions($('#pt', pb.box).value); if (!r.length) return toast(L('ما قدرتش أقرأ أسئلة. راجع الشكل.', 'Could not read any questions. Check the format.')); qs = qs.concat(r); pb.close(); drawQ(); toast(L('تمت إضافة ' + r.length + ' سؤال', r.length + ' questions added')); };
    };
    drawQ();
    $('form', b.box).onsubmit = function (e) {
      e.preventDefault();
      if (!qs.length) return toast(L('أضف سؤالًا واحدًا على الأقل', 'Add at least one question'));
      for (var i = 0; i < qs.length; i++) { var q = qs[i]; if (!String(q.text || '').trim()) return toast(L('السؤال رقم ' + (i + 1) + ' فاضي', 'Question ' + (i + 1) + ' is empty')); if (q.type === 'mcq' && q.options.some(function (o) { return !String(o).trim(); })) return toast(L('السؤال رقم ' + (i + 1) + ' فيه اختيار فاضي', 'Question ' + (i + 1) + ' has an empty option')); }
      var st = new Date($('#st', b.box).value), en = new Date($('#en', b.box).value);
      if (isNaN(st) || isNaN(en) || en <= st) return toast(L('وقت الإغلاق لازم يكون بعد وقت البدء', 'Closing time must be after the opening time'));
      var id = ex.id || ('e' + Date.now());
      var rec = { id: id, title: $('#t', b.box).value.trim(), subject: $('#sj', b.box).value.trim(), durationMin: Math.max(1, Math.min(300, +$('#du', b.box).value || 30)), start: st.toISOString(), end: en.toISOString(),
        classIds: $$('[data-c]:checked', b.box).map(function (c) { return c.dataset.c; }), showResult: $('#sr', b.box).checked, published: $('#pb', b.box).checked,
        questions: qs.map(function (q, i) { var o = { id: q.id || ('q' + (i + 1) + '_' + Date.now().toString(36)), type: q.type, text: q.text.trim(), answer: +q.answer || 0, points: q.points || 1 }; if (q.type === 'mcq') o.options = q.options.map(function (x) { return String(x).trim(); }); return o; }) };
      db.ref('exams/' + id).set(rec).then(function () { toast(L('تم حفظ الامتحان ✔', 'Exam saved ✔')); b.close(); }).catch(function (er) { toast(er.code || er.message); });
    };
  }
  function examResults(ex) {
    db.ref('attempts/' + ex.id).once('value').then(function (snap) {
      var at = arr(snap.val()).sort(function (a, b) { return (b.percent || 0) - (a.percent || 0); }), done = at.filter(function (a) { return a.submittedAt; });
      var target = arr(ref('students')).filter(function (s) { return !(ex.classIds || []).length || (ex.classIds || []).indexOf(s.classId) > -1; });
      var taken = {}; at.forEach(function (a) { taken[a.studentId] = 1; });
      var missing = target.filter(function (s) { return !taken[String(s.id)]; });
      var avg = done.length ? Math.round(done.reduce(function (t, a) { return t + (a.percent || 0); }, 0) / done.length * 10) / 10 : 0;
      var b = modal('<div id="pm"><h2>' + esc(ex.title) + '</h2><p style="color:var(--ink-2);margin-top:0">' + esc(L('سلّم: ', 'Submitted: ')) + '<b>' + done.length + '</b> · ' + esc(L('المتوسط: ', 'Average: ')) + '<b>' + avg + '%</b> · ' + esc(L('أعلى: ', 'Highest: ')) + '<b>' + (done[0] ? done[0].percent : 0) + '%</b> · ' + esc(L('لم يدخلوا: ', 'Not taken: ')) + '<b>' + missing.length + '</b></p>' +
        (at.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + esc(L('الطالب', 'Student')) + '</th><th>' + esc(L('الفصل', 'Class')) + '</th><th>' + esc(L('الدرجة', 'Score')) + '</th><th>%</th><th>' + esc(L('الحالة', 'Status')) + '</th><th class="np"></th></tr></thead><tbody>' + at.map(function (a) { return '<tr><td>' + esc(a.name) + '</td><td>' + esc(a.className || '') + '</td><td>' + (a.submittedAt ? a.score + ' / ' + a.total : '—') + '</td><td><b>' + (a.submittedAt ? a.percent + '%' : '—') + '</b></td><td>' + (a.submittedAt ? (a.late ? '<span class="ss-badge bad">' + esc(L('انتهى الوقت', 'Timed out')) + '</span>' : '<span class="ss-badge ok">' + esc(L('سلّم', 'Submitted')) + '</span>') : '<span class="ss-badge">' + esc(L('جارٍ', 'In progress')) + '</span>') + '</td><td class="np"><button class="ss-btn ghost sm" data-re="' + esc(a.studentId) + '" title="' + esc(L('السماح بإعادة الامتحان', 'Allow a retake')) + '"><i class="fas fa-rotate-left"></i></button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">' + esc(L('لم يدخل أحد بعد.', 'Nobody has taken it yet.')) + '</div>') +
        (missing.length ? '<h3 style="margin:16px 0 6px">' + esc(L('لم يدخلوا الامتحان', 'Have not taken it')) + '</h3><div>' + missing.map(function (s) { return '<span class="chip" style="margin:2px">' + esc(s.name) + '</span>'; }).join('') + '</div>' : '') +
        '</div><div style="margin-top:14px;display:flex;gap:8px"><button class="ss-btn" id="pr"><i class="fas fa-print"></i> ' + esc(L('طباعة', 'Print')) + '</button><button class="ss-btn ghost" id="cv">CSV</button><button class="ss-btn ghost" id="x">' + esc(L('إغلاق', 'Close')) + '</button></div>', 'wide');
      $('#x', b.box).onclick = b.close; $('#pr', b.box).onclick = function () { window.print(); };
      $('#cv', b.box).onclick = function () { csvDownload('results-' + ex.id, [[L('الطالب', 'Student'), L('الفصل', 'Class'), L('الدرجة', 'Score'), L('من', 'Out of'), '%']].concat(done.map(function (a) { return [a.name, a.className, a.score, a.total, a.percent]; }))); };
      $$('[data-re]', b.box).forEach(function (r) { r.onclick = function () { if (confirmDel(L('حذف محاولة الطالب والسماح له بإعادة الامتحان؟', 'Delete this attempt and let the student retake?'))) db.ref('attempts/' + ex.id + '/' + r.dataset.re).remove().then(function () { b.close(); examResults(ex); }); }; });
    });
  }

  /* ───────────── Shell, routing, auth gate ───────────── */
  var NAV = [
    ['overview', 'fa-gauge-high', 'نظرة عامة', 'Overview'],
    ['#', 'الموقع', 'Site'], ['pages', 'fa-sitemap', 'صفحات الموقع', 'Site pages'], ['settings', 'fa-sliders', 'الإعدادات والهوية', 'Settings & branding'],
    ['#', 'النظام المدرسي', 'School system'], ['students', 'fa-user-graduate', 'شؤون الطلاب', 'Student affairs'], ['teachers', 'fa-chalkboard-user', 'المعلمون', 'Teachers'], ['classes', 'fa-door-open', 'الفصول', 'Classes'],
    ['timetable', 'fa-calendar-days', 'جدول الحصص', 'Timetable'], ['attendance', 'fa-clipboard-user', 'الحضور والغياب', 'Attendance'], ['grades', 'fa-square-poll-vertical', 'الدرجات', 'Grades'], ['exams', 'fa-file-pen', 'الامتحانات الأونلاين', 'Online exams'],
    ['#', 'المحتوى', 'Content'], ['announcements', 'fa-bullhorn', 'الإعلانات', 'Announcements'], ['lessons', 'fa-circle-play', 'الدروس والفيديو', 'Lessons & videos'], ['library', 'fa-book', 'الكتب والمراجع', 'Books'],
    ['points', 'fa-medal', 'نظام النقاط', 'Points'], ['honorRoll', 'fa-star', 'نجوم المدرسة', 'Honor roll'], ['matches', 'fa-futbol', 'الدوري المدرسي', 'School league'],
    ['#', 'الوارد', 'Inbox'], ['incidents', 'fa-screwdriver-wrench', 'بلاغات الصيانة', 'Maintenance'], ['reports', 'fa-user-shield', 'بلاغات الطلاب (سرية)', 'Student reports'],
    ['#', 'النظام', 'System'], ['admins', 'fa-user-lock', 'المسؤولون', 'Admins']
  ];
  var TITLES = {};
  NAV.forEach(function (n) { if (n[0] !== '#') TITLES[n[0]] = [n[2], n[3]]; });

  function go(v) { if (location.hash === '#' + v) route(); else location.hash = v; }
  function updateBadges() {
    var pend = arr(ref('incidents')).filter(function (i) { return /انتظار|pending/i.test(i.status || ''); }).length;
    var rep = arr(ref('safetyReports')).filter(function (r) { return !r.handled; }).length;
    badges = { incidents: pend, reports: rep };
    $$('.ad-nav', document).forEach(function (a) { var c = $('.cnt', a); if (c) c.remove(); var n = badges[a.dataset.v]; if (n) a.insertAdjacentHTML('beforeend', '<span class="cnt">' + n + '</span>'); });
  }
  function renderShell() {
    var first = SS.settings.name_ar || SS.t('brand');
    app.innerHTML = '<div class="ad"><aside class="ad-side glass-sidebar" id="side"><div class="ad-brand"><span class="ss-logo-mark" style="width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:linear-gradient(135deg,var(--brand-cyan),var(--brand-electric));color:#fff;box-shadow:0 0 18px color-mix(in srgb,var(--accent) 55%,transparent)"><i class="fas fa-graduation-cap"></i></span><span>' + esc(SS.lang === 'en' ? (SS.settings.name_en || 'Smart School') : first) + '</span></div>' +
      NAV.map(function (n) { return n[0] === '#' ? '<div class="ad-group">' + esc(L(n[1], n[2])) + '</div>' : '<button class="ad-nav" data-v="' + n[0] + '"><i class="fas ' + n[1] + '"></i>' + esc(L(n[2], n[3])) + '</button>'; }).join('') +
      '</aside><main class="ad-main"><div class="ad-top"><button class="ss-iconbtn ad-burger" id="burger" aria-label="menu"><i class="fas fa-bars"></i></button><h1 id="ttl"></h1>' +
      '<a class="ss-iconbtn" href="index.html" target="_blank"><i class="fas fa-up-right-from-square"></i> ' + esc(L('الموقع', 'Site')) + '</a>' +
      '<button class="ss-iconbtn" id="lang" data-no-i18n>' + (SS.lang === 'ar' ? 'EN' : 'عربي') + '</button><button class="ss-iconbtn" id="theme"><i class="fas ' + (SS.theme === 'dark' ? 'fa-sun' : 'fa-moon') + '"></i></button>' +
      '<button class="ss-iconbtn" id="out" title="' + esc(L('خروج', 'Sign out')) + '"><i class="fas fa-right-from-bracket"></i></button></div><div id="content"></div></main></div>';
    $$('.ad-nav').forEach(function (b) { b.onclick = function () { $('#side').classList.remove('open'); go(b.dataset.v); }; });
    $('#burger').onclick = function () { $('#side').classList.toggle('open'); };
    $('#lang').onclick = function () { SS.setLang(SS.lang === 'ar' ? 'en' : 'ar'); };
    $('#theme').onclick = function () { SS.setTheme(SS.theme === 'dark' ? 'light' : 'dark'); renderShell(); route(); };
    $('#out').onclick = function () { auth.signOut(); };
    updateBadges();
  }
  function route() {
    view = (location.hash || '#overview').slice(1) || 'overview';
    var host = $('#content'); if (!host) return;
    $$('.ad-nav').forEach(function (b) { b.classList.toggle('on', b.dataset.v === view || (view.indexOf('items:') === 0 && b.dataset.v === 'pages')); });
    var t = TITLES[view] || (view.indexOf('items:') === 0 ? TITLES.pages : TITLES.overview);
    $('#ttl').textContent = L(t[0], t[1]); document.title = L(t[0], t[1]) + ' — Smart School';
    host.innerHTML = '';
    if (view === 'students') return viewStudents(host);
    if (ST[view]) return crud(host, ST[view], view === 'grades' ? { toolbar: '<button class="ss-btn mark" id="rc"><i class="fas fa-print"></i> ' + esc(L('كشف درجات', 'Report card')) + '</button>', bind: function (h) { $('#rc', h).onclick = reportCard; } } : null);
    var V = { overview: viewOverview, pages: viewPages, settings: viewSettings, timetable: viewTimetable, attendance: viewAttendance, incidents: viewIncidents, reports: viewReports, admins: viewAdmins, exams: viewExams };
    if (view.indexOf('items:') === 0) return viewItems(host, view.slice(6));
    (V[view] || viewOverview)(host);
  }

  function gate(html) { app.innerHTML = '<div class="gate"><div class="ss-card" style="width:min(430px,100%);display:grid;gap:12px">' + html + '</div></div>'; }
  function showLogin(msg) {
    gate('<div class="ad-brand" style="padding:0"><span style="width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:linear-gradient(135deg,var(--brand-cyan),var(--brand-electric));color:#fff;box-shadow:0 0 18px color-mix(in srgb,var(--accent) 55%,transparent)"><i class="fas fa-graduation-cap"></i></span>' + esc(L('لوحة تحكم المدرسة', 'School dashboard')) + '</div>' +
      '<form style="display:grid;gap:12px"><div><label class="ss-label" for="e">' + esc(L('البريد الإلكتروني', 'Email')) + '</label><input class="ss-input" id="e" type="email" dir="ltr" autocomplete="username" required></div>' +
      '<div><label class="ss-label" for="p">' + esc(L('كلمة المرور', 'Password')) + '</label><input class="ss-input" id="p" type="password" dir="ltr" autocomplete="current-password" required></div>' +
      '<div id="err" role="alert" style="color:var(--danger);min-height:1.2em;font-size:.88rem">' + esc(msg || '') + '</div><button class="ss-btn" type="submit">' + esc(L('دخول', 'Sign in')) + '</button></form>' +
      '<div id="firstbox"></div><div style="display:flex;justify-content:space-between"><a href="index.html">← ' + esc(L('الموقع', 'Site')) + '</a><button class="ss-iconbtn" id="lang" data-no-i18n>' + (SS.lang === 'ar' ? 'EN' : 'عربي') + '</button></div>');
    db.ref('adminsExist').once('value').then(function (s) { if (s.val() !== true) noManagerHint(); }, function () {});
    $('#lang').onclick = function () { SS.setLang(SS.lang === 'ar' ? 'en' : 'ar'); showLogin(); };
    $('form').onsubmit = function (e) {
      e.preventDefault(); var btn = $('button[type=submit]'); btn.disabled = true;
      auth.signInWithEmailAndPassword($('#e').value.trim(), $('#p').value).catch(function () { btn.disabled = false; $('#err').textContent = L('البريد أو كلمة المرور غلط.', 'Wrong email or password.'); });
    };
  }

  function offerSetup() {
    var box = $('#firstbox'); if (!box) return;
    box.innerHTML = '<div style="border-top:1.5px dashed var(--line);padding-top:12px"><b>' + esc(L('أول مرة؟ أنشئ حساب المدير', 'First time? Create the manager account')) + '</b>' +
      '<p style="margin:4px 0 10px;color:var(--ink-2);font-size:.85rem">' + esc(L('هيتحوّل أدمن تلقائيًا، والخطوة دي بتختفي بعد أول مدير.', 'It becomes an admin automatically, and this step disappears after the first manager.')) + '</p>' +
      '<form id="setup" style="display:grid;gap:8px"><input class="ss-input" id="se" type="email" dir="ltr" placeholder="email" required autocomplete="off"><input class="ss-input" id="sp" type="password" dir="ltr" minlength="8" placeholder="' + esc(L('كلمة مرور (8 أحرف على الأقل)', 'Password (min 8 characters)')) + '" required autocomplete="new-password"><div id="serr" role="alert" style="color:var(--danger);font-size:.85rem;min-height:1.1em"></div><button class="ss-btn mark" type="submit">' + esc(L('إنشاء حساب المدير', 'Create manager account')) + '</button></form></div>';
    $('#setup').onsubmit = function (e) {
      e.preventDefault(); var btn = $('#setup button'); btn.disabled = true; var em = $('#se').value.trim(), err = $('#serr');
      auth.createUserWithEmailAndPassword(em, $('#sp').value).then(function (c) {
        var uid = c.user.uid;
        return db.ref('admins/' + uid).set(true).then(function () { return db.ref('adminsExist').set(true); }).then(function () { return db.ref('adminInfo/' + uid).set({ email: em }); });
      }).catch(function (x) {
        btn.disabled = false;
        var m = { 'auth/email-already-in-use': L('البريد مستخدم بالفعل.', 'Email already in use.'), 'auth/weak-password': L('كلمة المرور ضعيفة.', 'Weak password.'), 'auth/not-allowed': L('فيه مدير موجود بالفعل. سجّل دخول بحسابه.', 'A manager already exists. Sign in with that account.'), 'PERMISSION_DENIED': L('فيه مدير موجود بالفعل. سجّل دخول بحسابه.', 'A manager already exists. Sign in with that account.') };
        err.textContent = m[x.code] || (x.message && x.message.indexOf('PERMISSION_DENIED') > -1 ? m.PERMISSION_DENIED : (x.code || x.message));
      });
    };
  }
  /* Self-registration is disabled on the server: the manager account is created from environment variables. */
  function noManagerHint() {
    var box = $('#firstbox'); if (!box) return;
    box.innerHTML = '<p style="border-top:1.5px dashed var(--line);padding-top:12px;margin:0;color:var(--ink-2);font-size:.85rem">' +
      esc(L('حساب المدير بيتعمل من إعدادات الخادم (متغيرات البيئة)، مش من الصفحة دي.', 'The manager account is created from the server settings (environment variables), not from this page.')) + '</p>';
  }

  function showNotAdmin(u) {
    gate('<h2 style=\"margin:0\">' + esc(L('الحساب ده مش مسؤول', 'This account is not an admin')) + '</h2><p style=\"margin:0;color:var(--ink-2)\">' + esc(L('اطلب من مدير المدرسة يضيف حسابك من صفحة «المسؤولون».', 'Ask the school manager to add your account from the Admins page.')) + '</p>' +
      '<div style=\"display:flex;gap:8px\"><button class=\"ss-btn\" id=\"r\">' + esc(L('تحديث', 'Refresh')) + '</button><button class=\"ss-btn ghost\" id=\"o\">' + esc(L('خروج', 'Sign out')) + '</button></div>');
    $('#r').onclick = function () { location.reload(); }; $('#o').onclick = function () { auth.signOut(); };
  }

  function boot() {
    SS.firebase(true).then(function (fb) {
      db = fb.database(); auth = fb.auth();
      auth.onAuthStateChanged(function (u) {
        if (!u) return showLogin();
        db.ref('admins/' + u.uid).once('value').then(function (s) {
          if (s.val() !== true) return showNotAdmin(u);
          db.ref('adminsExist').set(true).catch(function () {});
          ['classes', 'teachers', 'students', 'sitePages', 'incidents', 'safetyReports', 'lessons', 'library', 'exams'].forEach(function (p) { onRef(p, updateBadges); });
          db.ref('siteSettings').on('value', function (ss) { SS.settings = ss.val() || {}; });
          renderShell(); route();
        }, function () { showNotAdmin(u); });
      });
    });
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('ss:lang', function () { if (db && auth && auth.currentUser && $('#side')) { renderShell(); route(); } });
  SS.ready(boot);
})();
