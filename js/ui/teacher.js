/* Teacher dashboard (a page inside the app shell). */
(function (OA) {
  var U = OA.U, C = OA.Concepts, t = function (k, v) { return OA.t(k, v); };
  var current = null;

  OA.Pages.teacher = function (el) {
    var u = OA.app.user;
    if (u.role !== 'teacher') { el.innerHTML = '<div class="empty">' + OA.I18N.err('teachers_only') + '</div>'; return; }
    el.innerHTML = '<div class="page-head row between wrap"><div><h1>' + t('teacherTitle') + '</h1><p>' + t('teacherSub') + '</p></div><button class="btn" id="t-try">' + U.icon('play', 16) + t('tryGame') + '</button></div>' +
      '<div class="grid-2"><section class="card"><div class="card-b">' +
        '<form class="row" id="t-new"><input class="input" id="t-name" placeholder="' + t('classNamePh') + '" maxlength="40"><button class="btn primary">+ ' + t('newClass') + '</button></form>' +
        '<div id="t-classes" style="margin-top:14px"></div><div id="t-view" style="margin-top:18px"></div></div></section>' +
      '<aside class="stack-lg"><section class="card"><div class="card-h"><h3>' + U.icon('book') + t('bankPreview') + '</h3></div><div class="card-b stack">' +
        '<select class="input" id="t-grade">' + C.GRADES.map(function (g) { return '<option value="' + g + '">' + U.gradeName(g) + '</option>'; }).join('') + '<option value="0">' + U.gradeName(0) + '</option></select>' +
        '<select class="input" id="t-subj"></select><button class="btn" id="t-fetch">' + U.icon('refresh', 16) + t('random5') + '</button><div id="t-qs" class="stack"></div></div></section>' +
        '<div class="tipcard"><span style="font-size:1.3rem">👩‍🏫</span><p class="small ink2">' + t('teacherHint') + '</p></div></aside></div>' +
      /* school mode: Space Trip Day (judge's feedback) */
      '<section class="card tripcard" style="margin-top:20px"><div class="card-h"><h3>🏫 ' + t('tripsTeacher') + '</h3></div><div class="card-b">' +
        '<p class="small mut">' + t('tripsTeacherSub') + '</p>' +
        '<form class="tripform" id="x-new">' +
          '<label class="field"><span>' + t('tripName') + '</span><input class="input" id="x-title" maxlength="60" placeholder="' + t('tripNamePh') + '"></label>' +
          '<label class="field"><span>' + t('forClass') + '</span><select class="input" id="x-class"></select></label>' +
          '<label class="field"><span>' + t('grade') + '</span><select class="input" id="x-grade">' + C.GRADES.map(function (g) { return '<option value="' + g + '">' + U.gradeName(g) + '</option>'; }).join('') + '</select></label>' +
          '<label class="field"><span>' + t('subject') + '</span><select class="input" id="x-subj"></select></label>' +
          '<label class="field"><span>' + t('qCount') + '</span><select class="input" id="x-count">' + [10, 15, 20, 30].map(function (n) { return '<option' + (n === 15 ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
          '<label class="field"><span>' + t('duration') + '</span><select class="input" id="x-min">' + [10, 15, 20, 30, 45, 60].map(function (n) { return '<option' + (n === 20 ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
          '<label class="field"><span>' + t('examLang') + '</span><select class="input" id="x-lang"><option value="ar">عربي</option><option value="en"' + (OA.I18N.get() === 'en' ? ' selected' : '') + '>English</option></select></label>' +
          '<button class="btn primary" style="align-self:end">🚀 ' + t('createTrip') + '</button></form>' +
        '<div id="x-list" style="margin-top:16px"></div><div id="x-view" style="margin-top:16px"></div></div></section>';
    function xSubj() { var g = +U.$('#x-grade').value, l = U.$('#x-lang').value; U.$('#x-subj').innerHTML = C.subjectsFor(g, l).map(function (s) { return '<option value="' + s + '">' + U.esc(U.subjectName(s)) + '</option>'; }).join(''); }
    U.$('#x-grade').onchange = xSubj; U.$('#x-lang').onchange = xSubj; xSubj();
    U.$('#x-new').onsubmit = function (e) {
      e.preventDefault();
      if (!U.$('#x-class').value) return U.toast(t('needClass'), 'bad');
      OA.api.createExam({ title: U.$('#x-title').value, classCode: U.$('#x-class').value, grade: +U.$('#x-grade').value, subject: U.$('#x-subj').value, count: +U.$('#x-count').value, minutes: +U.$('#x-min').value, lang: U.$('#x-lang').value })
        .then(function (ex) { U.toast(t('tripCreated', { c: ex.code }), 'good', 7000); loadExams(ex.code); }).catch(function (er) { U.toast(U.err(er), 'bad'); });
    };
    loadExams();
    function subjOpts() { var g = +U.$('#t-grade').value; U.$('#t-subj').innerHTML = C.subjectsFor(g, OA.I18N.get()).map(function (s) { return '<option value="' + s + '">' + U.esc(U.subjectName(s)) + '</option>'; }).join(''); }
    U.$('#t-grade').onchange = subjOpts; subjOpts();
    U.$('#t-try').onclick = function () { U.toast('🚀', 'good'); OA.Shell.go('home'); };
    U.$('#t-new').onsubmit = function (e) { e.preventDefault(); OA.api.createClass(U.$('#t-name').value.trim()).then(function (r) { U.toast(t('classCreated', { c: r.code }), 'good', 6000); current = r.code; loadClasses(); }).catch(function (er) { U.toast(U.err(er), 'bad'); }); };
    U.$('#t-fetch').onclick = preview;
    loadClasses();
  };

  function loadExams(open) {
    OA.api.exams().then(function (list) {
      var box = U.$('#x-list'); if (!box) return;
      box.innerHTML = list.length ? '<div style="overflow:auto"><table class="tbl"><thead><tr><th>' + t('tripName') + '</th><th>' + t('joinCode') + '</th><th>' + t('subject') + '</th><th>' + t('grade') + '</th><th>' + t('qCount') + '</th><th>' + t('duration') + '</th><th>' + t('results') + '</th><th></th></tr></thead><tbody>' +
        list.map(function (e) {
          return '<tr><td><b>' + U.esc(e.title) + '</b> <span class="chip ' + (e.closed ? '' : 'green') + '">' + (e.closed ? t('closed') : t('openS')) + '</span></td><td class="num" style="color:var(--brand);font-weight:800">' + e.code + '</td><td>' + U.esc(U.subjectName(e.subject)) + '</td><td class="small">' + U.esc(U.gradeName(e.grade)) + '</td><td class="num">' + e.count + '</td><td class="num">' + Math.round(e.durationSec / 60) + '</td><td class="num">' + t('takenN', { n: e.taken || 0 }) + '</td>' +
            '<td><button class="btn sm" data-x="' + e.code + '">' + t('view') + '</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '';
      U.$$('[data-x]', box).forEach(function (b) { b.onclick = function () { examView(b.dataset.x); }; });
      if (open) examView(open);
    }).catch(function () { });
  }
  function examView(code) {
    var box = U.$('#x-view'); box.innerHTML = '<div class="empty">…</div>';
    OA.api.examView(code).then(function (r) {
      var e = r.exam, avg = r.results.length ? r.results.reduce(function (a, x) { return a + x.score; }, 0) / r.results.length : null;
      var rows = r.results.map(function (x, i) {
        return '<tr><td>' + U.medal(i) + '</td><td><span class="row" style="gap:8px"><span class="avatar" style="width:30px;height:30px;font-size:1rem">' + U.esc(x.avatar) + '</span>' + U.esc(x.displayName) + '</span></td><td class="num"><b>' + x.correct + '/' + x.total + '</b> (' + Math.round(x.score * 100) + '%)</td>' +
          '<td class="num">' + Math.floor(x.durationSec / 60) + ':' + ('0' + x.durationSec % 60).slice(-2) + '</td><td>' + OA.Journey.stop(x.checkpoint).icon + ' ' + U.esc(OA.Journey.name(x.checkpoint, OA.I18N.get())) + '</td><td class="num">' + x.breakdowns + '</td><td class="num">' + x.rapid + '</td><td class="num">' + x.tabSwitches + '</td></tr>';
      }).join('');
      var qs = r.questions.map(function (q, i) {
        var p = q.n ? q.correct / q.n : null, col = p == null ? 'var(--line)' : p < .4 ? 'var(--red)' : p < .7 ? 'var(--amber)' : 'var(--green)';
        return '<div class="crow"><span class="small" dir="auto" title="' + U.esc(U.plain(q.questionText)) + '">' + (i + 1) + '. ' + (q.qtype === 'match' ? '🔗 ' : q.qtype === 'tf' ? '✔✘ ' : '') + U.esc(U.conceptName(q.conceptTag)) + '</span><div class="bar"><i style="width:' + Math.round((p || 0) * 100) + '%;background:' + col + '"></i></div><span class="num">' + (p == null ? '—' : Math.round(p * 100) + '%') + '</span></div>';
      }).join('');
      box.innerHTML = '<div class="row between wrap"><h3>' + U.esc(e.title) + ' — <span class="num" style="color:var(--brand)">' + e.code + '</span></h3><span class="row wrap">' +
          (avg != null ? '<span class="chip brand">' + t('classAvg') + ': ' + Math.round(avg * 100) + '%</span>' : '') +
          '<button class="btn sm" id="x-csv">' + U.icon('download', 16) + 'CSV</button>' + (e.closed ? '' : '<button class="btn sm danger" id="x-close">' + t('closeTrip') + '</button>') + '</span></div>' +
        (rows ? '<div style="overflow:auto;margin-top:10px"><table class="tbl"><thead><tr><th>#</th><th>' + t('studentCol') + '</th><th>' + t('scoreCol') + '</th><th>' + t('timeCol') + '</th><th>' + t('cpCol') + '</th><th>' + t('bdCol') + '</th><th>' + t('rapidCol') + '</th><th>' + t('tabsCol') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
          : '<div class="empty">' + t('noResults', { c: e.code }) + '</div>') +
        '<h3 style="margin-top:18px">' + t('qSuccess') + '</h3>' + qs;
      U.$('#x-csv').onclick = function () { OA.api.exportExam(code); };
      if (U.$('#x-close')) U.$('#x-close').onclick = function () { OA.api.closeExam(code).then(function () { loadExams(code); }); };
    }).catch(function (er) { box.innerHTML = '<div class="empty">' + U.err(er) + '</div>'; });
  }

  function loadClasses() {
    OA.api.classes().then(function (cls) {
      var xc = U.$('#x-class'); if (xc) xc.innerHTML = cls.map(function (c) { return '<option value="' + c.code + '">' + U.esc(c.name) + ' (' + c.code + ')</option>'; }).join('');
      var box = U.$('#t-classes'); if (!box) return;
      box.innerHTML = cls.length ? '<div class="opt-chips">' + cls.map(function (c) { return '<button data-c="' + c.code + '" class="' + (c.code === current ? 'on' : '') + '">' + U.esc(c.name) + ' · <span class="num">' + c.code + '</span> (' + c.students + ')</button>'; }).join('') + '</div>' : '<div class="empty">' + t('firstClass') + '</div>';
      U.$$('[data-c]', box).forEach(function (b) { b.onclick = function () { current = b.dataset.c; loadClasses(); }; });
      if (!current && cls.length) current = cls[0].code;
      if (current) view(current);
    });
  }

  function view(code) {
    var box = U.$('#t-view'); box.innerHTML = '<div class="empty">…</div>';
    OA.api.classView(code).then(function (r) {
      var rows = r.students.map(function (s) {
        var warn = (s.focusAvg != null && s.focusAvg < 0.6) || (s.rapidRate != null && s.rapidRate > 0.15);
        return '<tr><td><span class="row" style="gap:8px"><span class="avatar" style="width:30px;height:30px;font-size:1rem">' + U.esc(s.avatar) + '</span>' + U.esc(s.displayName) + '</span></td><td class="num">' + U.fmt(s.totalXP) + '</td><td class="num">' + s.missions + '</td><td class="num">' + U.pct(s.accuracy) + '</td>' +
          '<td class="num" style="color:' + (warn ? 'var(--red)' : 'inherit') + '">' + U.pct(s.focusAvg) + (warn ? ' ⚠️' : '') + '</td><td class="num">' + U.pct(s.rapidRate) + '</td><td class="small">' + (s.weakest.map(U.esc).join('، ') || '—') + '</td><td class="tiny">' + U.esc(s.lastActive || '—') + '</td></tr>';
      }).join('');
      var cons = r.concepts.slice(0, 10).map(function (c) { var col = c.avgMastery < .4 ? 'var(--red)' : c.avgMastery < .7 ? 'var(--amber)' : 'var(--green)'; return '<div class="crow"><span>' + U.esc(U.conceptName(c.tag)) + ' <span class="tiny mut">(' + c.students + ')</span></span><div class="bar"><i style="width:' + Math.round(c.avgMastery * 100) + '%;background:' + col + '"></i></div><span class="num">' + Math.round(c.avgMastery * 100) + '%</span></div>'; }).join('');
      box.innerHTML = '<div class="row between wrap"><h3>' + U.esc(r.class.name) + ' — ' + t('joinCode') + ': <span class="num" style="color:var(--brand)">' + r.class.code + '</span></h3><button class="btn sm" id="t-csv">' + U.icon('download', 16) + t('exportCsv') + '</button></div>' +
        (rows ? '<div style="overflow:auto;margin-top:10px"><table class="tbl"><thead><tr><th>' + t('studentCol') + '</th><th>XP</th><th>' + t('missionsCol') + '</th><th>' + t('accuracy') + '</th><th>' + t('focusCol') + '</th><th>' + t('rapidCol') + '</th><th>' + t('weakestCol') + '</th><th>' + t('lastActive') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
          : '<div class="empty">' + t('noStudents', { c: r.class.code }) + '</div>') +
        (cons ? '<h3 style="margin-top:18px">' + t('weakConcepts') + '</h3>' + cons : '');
      U.$('#t-csv').onclick = function () { OA.api.exportClass(code); };
    }).catch(function (e) { box.innerHTML = '<div class="empty">' + U.err(e) + '</div>'; });
  }

  function preview() {
    OA.api.questions(U.$('#t-subj').value, +U.$('#t-grade').value, 5, OA.I18N.get()).then(function (qs) {
      U.$('#t-qs').innerHTML = qs.map(function (q) {
        return '<div class="card" style="padding:14px" dir="' + (q.lang === 'en' ? 'ltr' : 'rtl') + '"><div class="tiny mut">' + U.esc(U.conceptName(q.conceptTag)) + ' · ' + q.difficultyLabel + ' · ' + q.questionId + '</div><div style="font-weight:700;margin:6px 0;white-space:pre-line">' + U.qhtml(q.questionText) + '</div>' +
          (q.qtype === 'match' && q.pairs ? q.pairs.map(function (l, i) { return '<div class="small" style="color:var(--green);font-weight:700">' + U.qhtml(l) + ' ↔ ' + U.esc(q.options[i]) + '</div>'; }).join('')
            : q.options.map(function (o, i) { return '<div class="small" style="' + (i === q.correctOptionIndex ? 'color:var(--green);font-weight:800' : '') + '">' + (i + 1) + ') ' + U.esc(o) + (i === q.correctOptionIndex ? ' ✓' : '') + '</div>'; }).join('')) + '</div>';
      }).join('');
    }).catch(function (e) { U.toast(U.err(e), 'bad'); });
  }
})(window.OA = window.OA || {});
