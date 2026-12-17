/* ==========================================================================
   Mission — the core loop. The SUBJECT is chosen once (on Home). The mission
   lasts either a fixed TIME (3/5/10 min) or a fixed NUMBER OF QUESTIONS.
   Ship systems break; every crisis is repaired with questions of that subject:
     correct → system repaired, XP × combo      wrong → system damaged + AI tutor
   Focus: tab-away auto-pause, rapid-guess detection, ML-triggered breathing break.

   v9 (judge's feedback after the local exhibition):
   - The ship, the mission texts and the difficulty curve change with the age
     stage: primary = a friendly rocket (slow drain, more time per question),
     preparatory = the shuttle, secondary = an orbital station (faster drain).
   - Checkpoints: every few questions the ship reaches the next stop of the
     journey (Moon, Mars, …). The stop is saved. If the ship breaks down, the
     student goes back to the last checkpoint instead of losing everything,
     and a later mission can start from any checkpoint already reached.
   - New question types: true / false and matching (link 4 pairs).
   - School exam ("Space Trip Day"): fixed questions, one global timer, no
     tutor / hints, answers revealed in a review at the end.
   ========================================================================== */
(function (OA) {
  var U = OA.U, R = OA.Rules, C = OA.Concepts, J = OA.Journey, t = function (k, v) { return OA.t(k, v); };
  var SYS = { oxygen: ['🫁', '#2E90FA'], power: ['⚡', '#F79009'], shield: ['🛡️', '#7A5AF8'], comms: ['📡', '#12B76A'] };
  var SYS_P = { oxygen: '🎈', power: '⛽', shield: '🛡️', comms: '📻' };
  var M = null, lastTick = 0;
  function now() { return Date.now(); }
  function full() { return { oxygen: 100, power: 100, shield: 100, comms: 100 }; }
  function sysIcon(k) { return M && M.stage === 'primary' ? SYS_P[k] : SYS[k][0]; }
  function sysName(k) { return OA.I18N.sys(k, M ? M.stage : 'prep'); }

  function start(subject, opts) {
    OA.Sound.click(); opts = opts || { mode: 'time', durationSec: 300 };
    OA.api.startMission(subject, opts).then(function (mission) {
      var stage = mission.stage || C.stageOf(OA.app.user.gradeLevel), ST = C.STAGES[stage] || C.STAGES.prep, exam = !!mission.examCode;
      M = { mission: mission, subject: mission.subject || subject, opts: opts, count: mission.mode === 'count', target: mission.target, durationSec: mission.durationSec,
        endAt: now() + mission.durationSec * 1000, paused: false, res: full(), crisis: null, q: null, meta: null,
        servedAt: 0, pauseAcc: 0, busy: false, combo: 0, xp: 0, answered: 0, correct: 0, rapid: 0, focus: 1, tabs: 0, hiddenNow: false,
        lastBreakAt: now(), answersSinceBreak: 0, usedHint: false, log: [], level0: OA.app.user.currentLevel,
        stage: stage, ST: ST, exam: exam, examEnd: now() + mission.durationSec * 1000,
        cp: mission.cp || 0, startCp: mission.startCp || 0, cpEvery: mission.cpEvery || ST.cpEvery, returns: mission.returns == null ? ST.returns : mission.returns, bdUsed: 0, cpRes: full() };
      shell(); U.show('mission');
      M.timer = setInterval(tick, 200);
      if (exam) log('🏫 ' + U.esc(mission.examTitle || t('tripTitle')));
      log(J.stop(M.cp).icon + ' ' + U.esc(J.name(M.cp, OA.I18N.get())));
      newCrisis();
    }).catch(function (e) { U.toast(U.err(e), 'bad'); });
  }

  /* ---------- the ship changes with the age stage ---------- */
  function mod(id, x, y, w, h, rx) { return '<rect class="mod" id="mod-' + id + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx || 10) + '" fill="rgba(255,255,255,.16)" stroke="' + SYS[id][1] + '" stroke-width="2"/><text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 6) + '" text-anchor="middle" font-size="17">' + sysIcon(id) + '</text>'; }
  function shipSVG() {
    if (M.stage === 'primary') {   // friendly cartoon rocket for young students
      return '<svg class="shipview kid" viewBox="0 0 240 300" aria-hidden="true"><defs><linearGradient id="rk" x1="0" x2="1"><stop offset="0" stop-color="#FF8FB1"/><stop offset=".5" stop-color="#FFE3EC"/><stop offset="1" stop-color="#FF8FB1"/></linearGradient></defs>' +
        '<path d="M120 8 C160 40 172 90 170 150 L170 230 L70 230 L70 150 C68 90 80 40 120 8 Z" fill="url(#rk)"/>' +
        '<path d="M70 170 L28 238 L72 226 Z M170 170 L212 238 L168 226 Z" fill="#7A5AF8"/><path d="M92 230 L120 290 L148 230 Z" fill="#FDB022" class="flame"/>' +
        '<circle cx="120" cy="62" r="20" fill="#9FEFFF" stroke="#fff" stroke-width="5"/><circle cx="113" cy="57" r="5" fill="#fff" opacity=".8"/>' +
        mod('comms', 92, 92, 56, 34, 17) + mod('power', 86, 132, 68, 40, 20) + mod('oxygen', 82, 178, 36, 40, 18) + mod('shield', 122, 178, 36, 40, 18) + '</svg>';
    }
    if (M.stage === 'secondary') {   // orbital station for older students
      return '<svg class="shipview" viewBox="0 0 240 300" aria-hidden="true"><defs><linearGradient id="st" x1="0" x2="1"><stop offset="0" stop-color="#5B6799"/><stop offset=".5" stop-color="#D9DEF2"/><stop offset="1" stop-color="#5B6799"/></linearGradient></defs>' +
        '<rect x="6" y="40" width="62" height="34" fill="#1E3A8A" stroke="#93C5FD"/><rect x="172" y="40" width="62" height="34" fill="#1E3A8A" stroke="#93C5FD"/><rect x="6" y="226" width="62" height="34" fill="#1E3A8A" stroke="#93C5FD"/><rect x="172" y="226" width="62" height="34" fill="#1E3A8A" stroke="#93C5FD"/>' +
        '<path d="M37 57 H203 M37 243 H203" stroke="#AAB2D6" stroke-width="4"/><rect x="104" y="20" width="32" height="260" rx="8" fill="url(#st)"/><ellipse cx="120" cy="150" rx="78" ry="16" fill="none" stroke="#AAB2D6" stroke-width="5"/>' +
        mod('comms', 92, 74, 56, 36) + mod('power', 80, 120, 80, 40) + mod('oxygen', 80, 172, 38, 44) + mod('shield', 122, 172, 38, 44) + '</svg>';
    }
    return '<svg class="shipview" viewBox="0 0 240 300" aria-hidden="true"><defs><linearGradient id="hl" x1="0" x2="1"><stop offset="0" stop-color="#6F7BB0"/><stop offset=".5" stop-color="#E6E9F7"/><stop offset="1" stop-color="#6F7BB0"/></linearGradient></defs>' +
      '<path d="M120 10 L170 80 L178 230 L150 290 L90 290 L62 230 L70 80 Z" fill="url(#hl)" opacity=".95"/><path d="M62 150 L10 220 L10 250 L66 236 Z M178 150 L230 220 L230 250 L174 236 Z" fill="#8C95C4"/>' +
      '<ellipse cx="120" cy="58" rx="16" ry="22" fill="#2D1C8F" stroke="#C9BCFF" stroke-width="2"/>' + mod('comms', 92, 88, 56, 40) + mod('power', 80, 136, 80, 46) + mod('oxygen', 80, 190, 38, 44) + mod('shield', 122, 190, 38, 44) + '</svg>';
  }

  function shell() {
    var subj = M.subject, lang = OA.I18N.get(), shipName = lang === 'en' ? M.ST.shipEn : M.ST.shipAr;
    U.$('#mission').innerHTML =
      '<header class="m-top">' +
        '<button class="btn sm" id="m-exit">' + U.icon('x', 16) + '<span class="hide-sm">' + t('exit') + '</span></button>' +
        '<span class="chip" style="background:color-mix(in srgb,' + U.SUBJ_COLOR[subj] + ' 16%,var(--surface))">' + (C.SUBJECTS[subj] || {}).icon + ' ' + U.esc(U.subjectName(subj)) + '</span>' +
        (M.exam ? '<span class="chip amber">🏫 ' + t('examMode') + '</span>' : '') +
        '<div class="m-prog">' + U.icon(M.count ? 'list' : 'clock', 18) + '<div class="bar"><i id="m-pbar" style="width:0%"></i></div><b id="m-ptxt" class="num">--</b></div>' +
        (M.exam ? '<span class="stat-pill" title="' + t('timeLeft') + '">' + U.icon('clock', 16) + '<b id="m-exclock" class="num">--</b></span>' : '') +
        '<span class="stat-pill">' + U.icon('star', 16) + '<span id="m-xp">0</span></span>' +
        '<span class="stat-pill combo" title="' + t('combo') + '">' + U.icon('flame', 16) + '×<span id="m-combo">0</span></span>' +
        '<span class="focusbox hide-sm" title="' + t('focus') + '">' + U.icon('target', 16) + '<div class="bar"><i id="m-fbar" style="width:100%"></i></div></span>' +
        (M.exam ? '' : '<button class="btn sm icon-btn" id="m-pause" title="' + t('pause') + '" aria-label="' + t('pause') + '">' + U.icon('pause', 16) + '</button>') +
      '</header>' +
      '<div class="journey-strip" id="m-journey"></div>' +
      '<div class="m-grid stage-' + M.stage + '">' +
        '<div class="shipcol"><section class="card shipcard"><div class="card-h"><h3>' + U.icon('rocket') + t('ship') + '</h3><span class="tiny mut">' + U.esc(shipName) + '</span></div><div class="card-b"><div id="m-res"></div>' + shipSVG() + '</div></section></div>' +
        '<div class="qcol">' + (M.count ? '<div class="route" id="m-route"></div>' : '') + '<div id="m-banner"></div><section class="card qcard" id="m-q"><div class="empty">…</div></section></div>' +
        '<div class="stack-lg"><section class="card copilot"><div class="card-h"><h3>' + U.icon('sparkle') + t('copilot') + '</h3></div><div class="card-b" id="m-ai"></div></section>' +
          '<section class="card"><div class="card-h"><h3>' + U.icon('list') + t('log') + '</h3></div><div class="card-b log" id="m-log"></div></section></div>' +
      '</div>';
    if (U.$('#m-pause')) U.$('#m-pause').onclick = function () { pause('manual'); };
    U.$('#m-exit').onclick = function () { if (confirm(t('confirmExit'))) finish(false, 'abort'); };
    renderRes(); hud(); journey();
  }

  /* the journey strip: stops reached, the ship between the current stop and the next */
  function journey() {
    var el = U.$('#m-journey'); if (!el) return;
    var lang = OA.I18N.get(), into = M.answered - (M.cp - M.startCp) * M.cpEvery, frac = M.cp >= J.LAST ? 1 : Math.max(0, Math.min(1, into / M.cpEvery));
    el.innerHTML = J.STOPS.map(function (s, i) {
      var cls = i < M.cp ? 'done' : i === M.cp ? 'now' : '';
      return '<span class="js ' + cls + '" style="--c:' + s.color + '" title="' + U.esc(lang === 'en' ? s.en : s.ar) + '"><i>' + s.icon + '</i>' + (i === M.cp ? '<b>' + U.esc(lang === 'en' ? s.en : s.ar) + '</b>' : '') + '</span>' +
        (i < J.LAST ? '<span class="jtrack ' + (i < M.cp ? 'done' : '') + '">' + (i === M.cp ? '<s style="width:' + Math.round(frac * 100) + '%"></s><em style="inset-inline-start:' + Math.round(frac * 100) + '%">🚀</em>' : '') + '</span>' : '');
    }).join('') + (M.cp < J.LAST ? '<span class="jnext tiny mut">' + t('nextStop', { p: U.esc(J.name(M.cp + 1, lang)) }) + ' · ' + t('cpIn', { n: Math.max(0, M.cpEvery - into) }) + '</span>' : '');
  }

  function renderRes() {
    var box = U.$('#m-res'); if (!box) return;
    var active = M.crisis && M.crisis.system;
    box.innerHTML = Object.keys(SYS).map(function (k) {
      var v = Math.max(0, M.res[k]), col = v < 25 ? '#F04438' : v < 50 ? '#F79009' : SYS[k][1];
      return '<div class="res' + (v < 25 ? ' crit' : '') + (active === k ? ' active' : '') + '"><div class="row"><span>' + sysIcon(k) + ' ' + sysName(k) + '</span><span class="num">' + Math.round(v) + '%</span></div><div class="bar"><i style="width:' + v + '%;background:' + col + '"></i></div></div>';
    }).join('');
    Object.keys(SYS).forEach(function (k) { var m = U.$('#mod-' + k); if (m) m.classList.toggle('alert', active === k); });
  }
  function hud() {
    if (!U.$('#m-xp')) return;
    U.$('#m-xp').textContent = U.fmt(M.xp); U.$('#m-combo').textContent = M.combo;
    var fb = U.$('#m-fbar'); fb.style.width = (M.focus * 100) + '%'; fb.style.background = M.focus > 0.7 ? 'var(--green)' : M.focus > 0.45 ? 'var(--amber)' : 'var(--red)';
    if (M.count) {
      U.$('#m-pbar').style.width = (M.answered / M.target * 100) + '%'; U.$('#m-ptxt').textContent = M.answered + '/' + M.target;
      var rt = U.$('#m-route'); if (rt) { var h = ''; for (var i = 0; i < M.target; i++) h += '<i class="' + (i < M.answered ? 'done' : i === M.answered ? 'now' : '') + '"></i>'; rt.innerHTML = h; }
    }
  }
  function log(s) { M.log.unshift(s); var el = U.$('#m-log'); if (el) el.innerHTML = M.log.slice(0, 30).map(function (x) { return '<div>' + x + '</div>'; }).join(''); }

  function tick() {
    if (!M) return;
    var tm = now(), dt = lastTick ? Math.min(1, (tm - lastTick) / 1000) : 0; lastTick = tm;
    if (M.exam) {   // one exam clock that never pauses (the server measures the same time)
      var el = Math.max(0, M.examEnd - tm), c = U.$('#m-exclock');
      if (c) { c.textContent = Math.floor(el / 60000) + ':' + ('0' + Math.floor(el / 1000) % 60).slice(-2); c.classList.toggle('low', el < 60000); }
      if (el <= 0) return finish(true, 'time');
    }
    if (M.paused) return;
    if (!M.count) {
      var left = Math.max(0, M.endAt - tm), mm = Math.floor(left / 60000), ss = Math.floor(left / 1000) % 60, txt = U.$('#m-ptxt');
      if (txt) { txt.textContent = mm + ':' + (ss < 10 ? '0' : '') + ss; txt.classList.toggle('low', left < 30000); U.$('#m-pbar').style.width = (100 - left / (M.durationSec * 1000) * 100) + '%'; }
      if (left <= 0 && !(M.q && M.busy)) return finish(true);
    }
    var drain = M.ST.drain;
    Object.keys(M.res).forEach(function (k) { M.res[k] -= R.EFFECT.base * drain * dt; });
    if (M.crisis && M.q && !M.busy) M.res[M.crisis.system] -= R.EFFECT.drain * drain * dt;
    renderRes();
    if (M.q && !M.busy && U.settings.timer && M.qLimit) {
      var rem = Math.max(0, M.qLimit - (tm - M.servedAt - M.pauseAcc) / 1000), arc = U.$('#qt-arc'), tt = U.$('#qt-t');
      if (arc) { arc.style.strokeDashoffset = 132 * (1 - rem / M.qLimit); arc.style.stroke = rem < 8 ? '#F04438' : '#6A4CFF'; }
      if (tt) tt.textContent = Math.ceil(rem);
      if (rem <= 0) choose(-1);
    }
    var dead = Object.keys(M.res).filter(function (k) { return M.res[k] <= 0; })[0];
    if (dead && !M.breaking) breakdown(dead);
  }

  /* ---------- the ship broke down: back to the last checkpoint ---------- */
  function restore() {
    Object.keys(M.res).forEach(function (k) { M.res[k] = Math.max(60, M.cpRes[k] || 0); });
    M.combo = 0; hud(); renderRes(); journey();
  }
  function breakdown(sys) {
    M.breaking = true;
    var lang = OA.I18N.get(), stopName = J.name(M.cp, lang);
    OA.Sound.alarm(); log('🚨 ' + sysName(sys));
    if (M.exam) {   // the exam goes on; the breakdown is recorded for the teacher
      OA.api.breakdown(M.mission.missionId).catch(function () { });
      restore(); M.breaking = false;
      U.toast('🚨 ' + t('examBreakdown', { p: U.esc(stopName) }), 'gold', 4200);
      return;
    }
    pause('breakdown');
    OA.api.breakdown(M.mission.missionId).then(function (r) {
      if (!M) return;
      if (!r.allowed) { M.breaking = false; return finish(false, sys); }
      var s = J.stop(M.cp);
      var o = U.modal('<div class="modal-b" style="text-align:center;padding:28px 24px"><div style="font-size:2.6rem">🚨</div><h2 style="margin-top:6px">' + t('breakdownTitle') + '</h2>' +
        '<p class="mut" style="margin-top:8px">' + t('breakdownSub', { s: sysName(sys), p: U.esc(stopName) }) + '</p>' +
        '<div class="jline" style="margin-top:14px;text-align:start"><span class="jl-ic" style="--c:' + s.color + '">' + s.icon + '</span><div><b>' + U.esc(stopName) + '</b><div class="small mut">' + t('returnsLeft', { n: Math.max(0, r.limit - r.used) }) + '</div></div></div>' +
        '<div class="row end wrap" style="margin-top:18px;justify-content:center"><button class="btn" id="bd-end">' + t('endTrip') + '</button><button class="btn primary" id="bd-back">' + s.icon + ' ' + t('backToCp', { p: U.esc(stopName) }) + '</button></div></div>', { dismissable: false, size: 'narrow' });
      U.$('#bd-back').onclick = function () { o.close(); restore(); M.breaking = false; log(s.icon + ' ' + U.esc(stopName)); resume(); };
      U.$('#bd-end').onclick = function () { o.close(); M.breaking = false; finish(false, sys); };
    }).catch(function () { M.breaking = false; finish(false, sys); });
  }

  /* ---------- reaching a checkpoint ---------- */
  function maybeCheckpoint(next) {
    if (!M || M.cp >= J.LAST || M.answered < (M.cp + 1 - M.startCp) * M.cpEvery) return next();
    var idx = M.cp + 1;
    OA.api.checkpoint(M.mission.missionId, idx).then(function (r) {
      if (!M) return;
      M.cp = idx;
      Object.keys(M.res).forEach(function (k) { M.res[k] = Math.min(100, M.res[k] + 10); });   // a small repair at every stop
      M.cpRes = Object.assign({}, M.res);
      if (OA.app.user) { OA.app.user.journey = OA.app.user.journey || {}; OA.app.user.journey[M.subject] = r.journey; }
      renderRes(); journey(); OA.Sound.level();
      var lang = OA.I18N.get(), s = J.stop(idx), nm = J.name(idx, lang);
      log(s.icon + ' ' + U.esc(nm));
      (r.badges || []).forEach(function (b) { var B = OA.Service.BADGES[b]; if (B) U.toast(B.icon + ' ' + t('newBadge', { b: lang === 'en' ? B.en : B.ar }), 'gold', 4200); });
      if (M.exam) { U.toast(s.icon + ' ' + t('cpReached', { p: U.esc(nm) }), 'good', 3500); return next(); }
      pause('checkpoint');
      U.modal('<div class="modal-b cp-modal" style="--c:' + s.color + '"><div class="cp-planet">' + s.icon + '</div><span class="chip brand">' + idx + ' / ' + J.LAST + '</span>' +
        '<h2 style="margin-top:8px">' + t('cpReached', { p: U.esc(nm) }) + '</h2><p class="small mut">' + t('cpSaved') + (r.best ? ' ' + t('cpNewRecord') : '') + '</p>' +
        '<div class="factbox"><p dir="auto">' + U.esc(J.fact(idx, lang, M.stage)) + '</p><a class="tiny" href="' + s.url + '" target="_blank" rel="noopener">' + t('source') + ': ' + U.esc(s.src) + '</a></div>' +
        '<button class="btn primary lg" data-close style="margin-top:14px">' + U.icon('rocket', 18) + t('continueTrip') + '</button></div>', { size: 'narrow', dismissable: false, onClose: function () { resume(); next(); } });
    }).catch(function () { next(); });
  }

  function pause(reason) {
    if (!M || M.paused) return;
    M.paused = true; M.pausedAt = now(); M.pauseReason = reason;
    if (reason === 'manual') OA.Tutor.notice('⏸️', t('paused'), t('pausedSub'), t('resume'), resume);
  }
  function resume() { if (!M || !M.paused) return; var d = now() - M.pausedAt; M.endAt += d; M.pauseAcc += d; M.paused = false; lastTick = now(); }

  function newCrisis() {
    if (!M) return;
    var ks = Object.keys(M.res).sort(function (a, b) { return M.res[a] - M.res[b]; });
    var system = Math.random() < 0.4 ? ks[0] : ks[Math.floor(Math.random() * 4)];
    var need = Math.random() < (M.stage === 'primary' ? 0.2 : M.stage === 'secondary' ? 0.5 : 0.35) ? 2 : 1;
    if (M.count) need = Math.min(need, M.target - M.answered);
    var list = OA.I18N.crises(system, M.stage), title = list[Math.floor(Math.random() * list.length)];
    M.crisis = { system: system, title: title, need: need, done: 0, good: 0 };
    OA.Sound.alarm();
    U.$('#m-banner').innerHTML = '<div class="crisis"><span class="ci">⚠️</span><div class="grow"><b>' + t('crisisTitle', { c: U.esc(title) }) + '</b><div class="small">' + t('crisisSub', { s: sysName(system), n: need > 1 ? t('twoQ') : t('oneQ') }) + '</div></div><span class="ci">' + sysIcon(system) + '</span></div>';
    log('⚠️ ' + U.esc(title)); renderRes(); nextQ();
  }

  function nextQ() {
    if (!M) return;
    M.busy = true;
    OA.api.next(M.mission.missionId, { focus: M.focus, tabSwitches: M.tabs, sinceBreakMin: (now() - M.lastBreakAt) / 60000, lang: OA.I18N.get() }).then(function (r) {
      if (!M) return;
      var risky = (r.risk >= r.riskThreshold && M.focus < 0.8) || M.focus < 0.5;
      if (!M.exam && risky && M.answersSinceBreak >= 4 && now() - M.lastBreakAt > 90000) {
        pause('focus'); log('🧘 Focus');
        return OA.Tutor.focusBreak(r.risk, function () { M.lastBreakAt = now(); M.answersSinceBreak = 0; M.focus = Math.min(1, M.focus + 0.25); hud(); resume(); showQ(r); });
      }
      showQ(r);
    }).catch(function (e) { if (e && e.code === 'mission_complete') return finish(true); U.toast(U.err(e), 'bad'); M.busy = false; });
  }

  function showQ(r) {
    var q = r.question; M.q = q; M.meta = r; M.servedAt = now(); M.pauseAcc = 0; M.hiddenNow = false; M.usedHint = false; M.busy = false; M.links = [null, null, null, null]; M.pickL = null;
    M.qLimit = M.exam ? 0 : Math.round(Math.max(25, Math.min(120, (r.expectedSec || 15) * 3 * M.ST.qTime)));   // exams use one global clock
    var ltr = q.lang === 'en' || (q.ui === 'en'), diff = ['', 'easy', 'medium', 'hard'][q.difficulty], dc = ['', 'green', 'amber', 'red'][q.difficulty];
    var typeChip = q.qtype === 'tf' ? '<span class="chip">✔✘ ' + t('tfLabel') + '</span>' : q.qtype === 'match' ? '<span class="chip">🔗 ' + t('matchLabel') + '</span>' : '';
    var body;
    if (q.qtype === 'match') {
      var colors = ['#7A5AF8', '#2E90FA', '#F79009', '#EE46BC'];
      body = '<p class="tiny mut" style="margin-bottom:10px">' + t('matchHint') + '</p><div class="matchboard" dir="' + (ltr ? 'ltr' : 'rtl') + '">' +
        '<div class="mcol">' + q.pairs.map(function (p, i) { return '<button class="mitem L" data-l="' + i + '" style="--mc:' + colors[i] + '"><span class="k">' + (i + 1) + '</span><span class="t" dir="auto">' + U.qhtml(p) + '</span><span class="lnk"></span></button>'; }).join('') + '</div>' +
        '<div class="mcol">' + q.options.map(function (o, i) { return '<button class="mitem R" data-r="' + i + '"><span class="lnk"></span><span class="t" dir="auto">' + U.esc(o) + '</span></button>'; }).join('') + '</div></div>' +
        '<div class="row end" style="margin-top:12px"><button class="btn sm ghost" id="m-clear">' + t('clearMatch') + '</button><button class="btn primary" id="m-check" disabled>' + U.icon('check', 16) + t('checkMatch') + '</button></div>';
    } else {
      body = '<div class="options' + (q.qtype === 'tf' ? ' tf' : '') + '" dir="' + (ltr ? 'ltr' : 'rtl') + '">' + q.options.map(function (o, i) { return '<button class="opt" data-i="' + i + '"><span class="k">' + (q.qtype === 'tf' ? (i ? '✘' : '✔') : (ltr ? 'ABCD' : 'أبجد')[i]) + '</span><span class="t" dir="auto">' + U.esc(o.replace(/ [✔✘]$/, '')) + '</span></button>'; }).join('') + '</div>';
    }
    var tools = M.exam ? '<div class="tools"><span class="tiny mut">🏫 ' + t('examMode') + '</span></div>'
      : '<div class="tools">' + (q.qtype ? '' : '<button class="btn sm" id="pu-fifty"' + (M.res.power < 20 ? ' disabled' : '') + '>' + U.icon('scissors', 16) + t('fifty') + ' <span class="tiny mut">' + t('costPower') + '</span></button>') +
        '<button class="btn sm" id="pu-hint">' + U.icon('bulb', 16) + t('hint') + ' <span class="tiny mut">' + t('halfXp') + '</span></button>' +
        '<button class="btn sm soft" id="pu-ask">' + U.icon('chat', 16) + t('askTutor') + '</button><span class="grow"></span><span class="tiny mut hide-sm">' + t('keys') + '</span></div><div id="m-hint"></div>';
    U.$('#m-q').innerHTML =
      '<div class="qmeta"><span class="qsig"><i></i>' + t('signal') + '</span><span class="chip brand">' + U.esc(U.conceptName(q.conceptTag)) + '</span>' + typeChip + '<span class="stars ' + dc + '" title="' + t(diff) + '" aria-label="' + t(diff) + '">' + '★★★'.slice(0, q.difficulty) + '<s>' + '★★★'.slice(0, 3 - q.difficulty) + '</s></span>' +
        (M.count ? '<span class="chip">' + t('questionOf', { a: M.answered + 1, b: M.target }) + '</span>' : '') +
        (U.settings.timer && !M.exam ? '<span class="qtimer"><svg width="46" height="46"><circle cx="23" cy="23" r="21" stroke="var(--line)" stroke-width="4" fill="none"/><circle id="qt-arc" cx="23" cy="23" r="21" stroke="#6A4CFF" stroke-width="4" fill="none" stroke-linecap="round" stroke-dasharray="132" stroke-dashoffset="0"/></svg><b id="qt-t">' + M.qLimit + '</b></span>' : '') + '</div>' +
      '<div class="qscreen"><div class="qtext" dir="' + (ltr ? 'ltr' : 'rtl') + '">' + U.qhtml(q.questionText) + '</div></div>' + body + tools;
    if (q.qtype === 'match') wireMatch(); else U.$$('.opt').forEach(function (b) { b.onclick = function () { choose(+b.dataset.i); }; });
    if (U.$('#pu-fifty')) U.$('#pu-fifty').onclick = fifty;
    if (U.$('#pu-hint')) U.$('#pu-hint').onclick = hint;
    if (U.$('#pu-ask')) U.$('#pu-ask').onclick = askTutor;
    copilot(r, null); hud(); journey();
  }

  /* ---------- matching board: tap a left item, then a right item ---------- */
  function wireMatch() {
    var colors = ['#7A5AF8', '#2E90FA', '#F79009', '#EE46BC'];
    function paint() {
      U.$$('.mitem.L').forEach(function (b) { var i = +b.dataset.l; b.classList.toggle('pick', M.pickL === i); b.classList.toggle('linked', M.links[i] != null); b.querySelector('.lnk').textContent = M.links[i] != null ? '🔗' : ''; });
      U.$$('.mitem.R').forEach(function (b) {
        var j = +b.dataset.r, owner = M.links.indexOf(j);
        b.classList.toggle('linked', owner >= 0); b.style.setProperty('--mc', owner >= 0 ? colors[owner] : 'transparent');
        b.querySelector('.lnk').textContent = owner >= 0 ? owner + 1 : '';
      });
      U.$('#m-check').disabled = M.links.some(function (x) { return x == null; });
    }
    U.$$('.mitem.L').forEach(function (b) { b.onclick = function () { if (M.busy) return; OA.Sound.click(); M.pickL = +b.dataset.l; paint(); }; });
    U.$$('.mitem.R').forEach(function (b) {
      b.onclick = function () {
        if (M.busy) return; var j = +b.dataset.r;
        if (M.pickL == null) { var o = M.links.indexOf(j); if (o >= 0) { M.links[o] = null; paint(); } return; }   // tapping a linked right item unlinks it
        var prev = M.links.indexOf(j); if (prev >= 0) M.links[prev] = null;
        M.links[M.pickL] = j; OA.Sound.click();
        var nextFree = M.links.indexOf(null); M.pickL = nextFree >= 0 ? nextFree : null; paint();
      };
    });
    U.$('#m-clear').onclick = function () { M.links = [null, null, null, null]; M.pickL = 0; paint(); };
    U.$('#m-check').onclick = function () { if (!M.links.some(function (x) { return x == null; })) choose(M.links.slice()); };
    M.pickL = 0; paint();
  }

  function copilot(r, res) {
    if (M.exam) {
      U.$('#m-ai').innerHTML = '<div class="small"><b>🏫 ' + U.esc(M.mission.examTitle || t('tripTitle')) + '</b></div><p class="small mut" style="margin-top:6px">' + t('tripSub') + '</p>' +
        '<div class="row between" style="margin-top:12px"><span class="small">' + t('accuracy') + '</span><span class="chip">' + M.correct + ' / ' + M.answered + '</span></div>';
      return;
    }
    var p = r.predicted, zone = p > 0.82 ? t('zoneEasy') : p > 0.6 ? t('zoneFlow') : p > 0.4 ? t('zoneOk') : t('zoneHard');
    var m0 = res ? res.masteryBefore : r.mastery, m1 = res ? res.mastery : r.mastery, risky = r.risk >= r.riskThreshold;
    U.$('#m-ai').innerHTML = '<div class="small mut">' + t('predicted') + '</div><div class="row between"><span class="big">' + Math.round(p * 100) + '%</span><span class="chip brand">' + zone + '</span></div>' +
      '<div class="small" style="margin-top:12px">' + t('conceptMastery', { c: U.esc(U.conceptName(r.question.conceptTag)) }) + '</div><div class="bar" style="margin-top:6px"><i style="width:' + Math.round(m1 * 100) + '%"></i></div>' +
      '<div class="row between tiny mut" style="margin-top:4px"><span class="num">' + Math.round(m1 * 100) + '%</span>' + (res ? '<span class="chip ' + (m1 >= m0 ? 'green' : 'red') + '">' + (m1 >= m0 ? '▲ ' : '▼ ') + Math.abs(Math.round((m1 - m0) * 100)) + '%</span>' : '') + '</div>' +
      '<div class="row between" style="margin-top:12px"><span class="small">' + t('focusState') + '</span><span class="chip ' + (risky ? 'red' : 'green') + '">' + (risky ? t('focusRisk') : t('focusGood')) + '</span></div>' +
      '<p class="tiny mut" style="margin-top:10px">' + (OA.Model ? t('modelNote', { a: OA.Model.correct.auc.toFixed(2) }) : 'Elo') + '</p>';
  }

  function fifty() {
    if (!M || !M.q || M.busy || M.res.power < 20 || M.q.qtype || M.exam) return;
    OA.api.fifty(M.mission.missionId, M.q.questionId).then(function (r) {
      M.res.power -= 15; M.usedHint = true; renderRes();
      r.remove.forEach(function (i) { var b = U.$('.opt[data-i="' + i + '"]'); if (b) b.classList.add('gone'); });
      U.$('#pu-fifty').disabled = true; log('✂️ ' + t('fifty'));
    }).catch(function (e) { U.toast(U.err(e), 'bad'); });
  }
  function hint() {
    if (!M || !M.q || M.busy || M.exam) return;
    M.usedHint = true; U.$('#pu-hint').disabled = true;
    U.$('#m-hint').innerHTML = '<div class="hintbox">📌 <b>' + t('rule') + ':</b> ' + U.bidi(C.lesson(M.q.conceptTag, OA.I18N.get())) + '</div>';
  }
  function askTutor() { if (!M || !M.q || M.busy || M.paused || M.exam) return; pause('tutor'); OA.Tutor.chat(M.q, function () { resume(); }); }

  /* i: option index (MCQ / true-false), -1 = time ran out, or an array of 4 right-column indices (matching) */
  function choose(i) {
    if (!M || !M.q || M.busy || M.paused) return;
    M.busy = true;
    var q = M.q, ms = now() - M.servedAt - M.pauseAcc, isMatch = q.qtype === 'match';
    U.$$('.opt, .mitem, #m-check, #m-clear').forEach(function (b) { b.disabled = true; });
    OA.api.answer(M.mission.missionId, { questionId: q.questionId, selected: isMatch && i === -1 ? -1 : i, ms: ms, hidden: M.hiddenNow, usedHint: M.usedHint }).then(function (r) {
      if (!M) return;
      M.answered++; M.answersSinceBreak++; if (r.correct) M.correct++; if (r.rapid) M.rapid++;
      M.combo = r.combo; M.xp += r.xp; M.focus = r.focus; M.crisis.done++;
      var btn = null;
      if (isMatch) {
        U.$$('.mitem.L').forEach(function (b) {
          var li = +b.dataset.l, mine = Array.isArray(i) ? i[li] : null, ok = r.matchKey ? mine === r.matchKey[li] : null;
          if (ok === true) b.classList.add('right'); else if (ok === false) b.classList.add('wrong');
          if (r.matchKey && ok === false) b.querySelector('.lnk').innerHTML = '→ ' + U.esc(q.options[r.matchKey[li]]);
        });
        if (M.exam) U.toast(r.correct ? t('examRight') : t('matchedN', { n: r.matched || 0 }), r.correct ? 'good' : 'bad', 1600);
        btn = U.$('#m-check');
      } else if (r.correctOptionIndex != null) {
        btn = U.$('.opt[data-i="' + r.correctOptionIndex + '"]'); if (btn) btn.classList.add('right');
        if (!r.correct && i >= 0) { var w = U.$('.opt[data-i="' + i + '"]'); if (w) w.classList.add('wrong'); }
      } else {   // exam: only right / wrong for the chosen option
        btn = i >= 0 ? U.$('.opt[data-i="' + i + '"]') : null; if (btn) btn.classList.add(r.correct ? 'right' : 'wrong');
        U.toast(r.correct ? t('examRight') : t('examWrong'), r.correct ? 'good' : 'bad', 1600);
      }
      var cname = U.esc(U.conceptName(q.conceptTag));
      if (r.correct) {
        M.crisis.good++; M.res[M.crisis.system] = Math.min(100, M.res[M.crisis.system] + M.ST.repair);
        OA.Sound.good(); if (r.xp) floatXP('+' + r.xp, btn); log('✅ ' + cname + (r.xp ? ' +' + r.xp + ' XP' : ''));
      } else {
        M.res[M.crisis.system] += r.timeout ? M.ST.penalty - 3 : M.ST.penalty;
        OA.Sound.bad(); log((r.timeout ? '⏱️ ' : '❌ ') + cname + (isMatch && !r.timeout ? ' (' + (r.matched || 0) + '/4)' : ''));
      }
      if (r.rapid) { U.toast('⏳ ' + t('rapid'), 'gold', 3800); }
      var lang = OA.I18N.get();
      (r.badges || []).forEach(function (b) { var B = OA.Service.BADGES[b]; if (B) { U.toast(B.icon + ' ' + t('newBadge', { b: lang === 'en' ? B.en : B.ar }), 'gold', 4200); OA.Sound.level(); } });
      if (r.level > M.level0) { M.level0 = r.level; U.toast('🎉 ' + t('levelUp', { n: r.level }), 'good', 4200); OA.Sound.level(); }
      hud(); renderRes(); copilot(M.meta, r); journey();
      if (!r.correct && !M.exam) { pause('tutor'); OA.Tutor.open(q, isMatch ? (i === -1 ? -1 : -2) : i, r, function () { resume(); afterAnswer(); }); }
      else setTimeout(afterAnswer, M.exam ? 700 : 1000);
    }).catch(function (e) {
      if (e && (e.code === 'mission_complete' || e.code === 'exam_time_up')) return finish(true, 'time');
      U.toast(U.err(e), 'bad'); M.busy = false; U.$$('.opt, .mitem, #m-clear').forEach(function (b) { b.disabled = false; });
    });
  }

  function afterAnswer() {
    if (!M) return;
    M.q = null;
    maybeCheckpoint(function () {
      if (!M) return;
      if (M.count && M.answered >= M.target) return finish(true);
      if (!M.count && M.endAt - now() <= 0) return finish(true);
      if (M.crisis.done >= M.crisis.need) {
        var ok = M.crisis.good >= Math.ceil(M.crisis.need / 2);
        U.$('#m-banner').innerHTML = '<div class="crisis ok"><span class="ci">' + (ok ? '✅' : '🛠️') + '</span><div class="grow"><b>' + (ok ? t('fixed') : t('partial')) + '</b><div class="small">' + (ok ? t('fixedSub') : t('partialSub')) + '</div></div></div>';
        U.$('#m-q').innerHTML = '<div class="empty" style="padding:90px 20px"><div style="font-size:2.6rem">' + J.stop(M.cp).icon + '</div>' + (ok ? t('fixedSub') : t('partialSub')) + '</div>';
        M.crisis = null; renderRes();
        setTimeout(function () { if (!M) return; if (!M.paused) newCrisis(); else waitResume(newCrisis); }, M.exam ? 700 : 1800);
      } else nextQ();
    });
  }
  function waitResume(fn) { var iv = setInterval(function () { if (!M) return clearInterval(iv); if (!M.paused) { clearInterval(iv); fn(); } }, 300); }
  function floatXP(txt, anchor) {
    var r = anchor ? anchor.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0 };
    var f = document.createElement('div'); f.className = 'floatxp'; f.textContent = txt; f.style.left = (r.left + r.width / 2 - 24) + 'px'; f.style.top = (r.top - 8) + 'px';
    document.body.appendChild(f); setTimeout(function () { f.remove(); }, 1150);
  }

  document.addEventListener('visibilitychange', function () {
    if (!M) return;
    if (document.hidden) { M.tabs++; if (M.q) M.hiddenNow = true; log('👀'); if (!M.exam && !M.paused) pause('hidden'); }
    else if (!M.exam && M.paused && M.pauseReason === 'hidden') OA.Tutor.notice('👀', t('welcomeBackShip'), t('awaySub'), t('backToMission'), resume);
  });
  document.addEventListener('keydown', function (e) {
    if (!M || U.$('.modal-wrap') || U.$('#mission').classList.contains('hidden')) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (M.q && M.q.qtype === 'match') return;
    var k = e.key.toLowerCase(), map = { '1': 0, '2': 1, '3': 2, '4': 3, 'a': 0, 'b': 1, 'c': 2, 'd': 3 };
    if (map[k] != null) { var b = U.$('.opt[data-i="' + map[k] + '"]'); if (b && !b.disabled && !b.classList.contains('gone')) choose(map[k]); }
    else if (k === 'h') hint(); else if (k === 't') askTutor(); else if (k === 'escape' && !M.exam) pause('manual');
  });

  function finish(survived, cause) {
    if (!M || M.finishing) return;
    M.finishing = true; clearInterval(M.timer);
    var snap = { subject: M.subject, opts: M.exam ? null : M.opts }, mid = M.mission.missionId;
    OA.api.end(mid, survived).then(function (r) { OA.app.user = r.user; M = null; OA.Shell.go('home'); OA.Tutor.debrief(r, snap, cause); })
      .catch(function (e) { M = null; U.toast(U.err(e), 'bad'); OA.Shell.go('home'); });
  }

  OA.Mission = { id: function () { return M ? M.mission.missionId : null; }, start: start, active: function () { return !!M; } };
})(window.OA = window.OA || {});
