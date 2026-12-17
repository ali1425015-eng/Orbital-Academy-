/* Game service — the authoritative rules for a mission, used by the Node
   server AND by the offline LocalApi in the browser (one implementation).
   Storage is the caller's job; these functions only mutate the objects. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./adaptive.js'), require('./rules.js'), require('./concepts.js'), require('./journey.js'));
  else (root.OA = root.OA || {}).Service = factory(root.OA.Adaptive, root.OA.Rules, root.OA.Concepts, root.OA.Journey);
})(typeof self !== 'undefined' ? self : this, function (A, R, C, J) {
  var BADGES = {
    first_mission: { ar: 'أول مهمة', en: 'First mission', icon: '🚀', desc: 'أنهيت أول مهمة', descEn: 'Finished your first mission' },
    combo_5: { ar: 'سلسلة ×5', en: 'Streak ×5', icon: '🔥', desc: '5 إجابات صحيحة متتالية', descEn: '5 correct answers in a row' },
    combo_10: { ar: 'سلسلة ×10', en: 'Streak ×10', icon: '☄️', desc: '10 إجابات صحيحة متتالية', descEn: '10 correct answers in a row' },
    focus_master: { ar: 'سيد التركيز', en: 'Focus master', icon: '🎯', desc: 'مهمة كاملة (10+ أسئلة) بلا تخمين سريع', descEn: 'A full mission (10+ questions) with no rapid guessing' },
    concept_master: { ar: 'متقن مفهوم', en: 'Concept master', icon: '🧠', desc: 'وصلت إتقان 95% في مفهوم', descEn: 'Reached 95% mastery in a concept' },
    survivor: { ar: 'الناجي', en: 'Survivor', icon: '🛡️', desc: 'أعدت المركبة سالمة 5 مرات', descEn: 'Brought the ship home safely 5 times' },
    xp_1000: { ar: 'ألف نقطة', en: '1,000 XP', icon: '💎', desc: 'جمعت 1000 XP', descEn: 'Earned 1,000 XP' },
    streak_3: { ar: '3 أيام متتالية', en: '3-day streak', icon: '📅', desc: 'لعبت 3 أيام متتالية', descEn: 'Played 3 days in a row' },
    polyglot: { ar: 'متعدد المهارات', en: 'All-rounder', icon: '🌐', desc: 'أنهيت مهام في 4 مواد', descEn: 'Finished missions in 4 subjects' },
    moonwalker: { ar: 'وصلت القمر', en: 'Moonwalker', icon: '🌕', desc: 'وصلت أول نقطة تفتيش (القمر)', descEn: 'Reached your first checkpoint (the Moon)' },
    explorer: { ar: 'مستكشف النجوم', en: 'Star explorer', icon: '✨', desc: 'وصلت الفضاء بين النجوم (آخر نقطة تفتيش)', descEn: 'Reached interstellar space (the last checkpoint)' },
    trip_day: { ar: 'يوم الرحلة الفضائية', en: 'Space Trip Day', icon: '🏫', desc: 'أكملت امتحان المدرسة الفضائي', descEn: 'Completed a school Space Trip exam' }
  };

  function dayKey(ms) { var d = new Date(ms); return d.getUTCFullYear() + '-' + (d.getUTCMonth() + 1) + '-' + d.getUTCDate(); }
  function weekKey(ms) {
    var d = new Date(ms); var t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    var day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
    var y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + '-W' + Math.ceil(((t - y0) / 86400000 + 1) / 7);
  }

  function newUser(fields) {
    var u = {
      uid: fields.uid, username: fields.username, displayName: fields.displayName || fields.username, role: fields.role || 'student',
      gradeLevel: fields.gradeLevel != null ? +fields.gradeLevel : 9, avatar: fields.avatar || '🧑‍🚀', classCode: fields.classCode || '', totalXP: 0, currentLevel: 1,
      weeklyXP: 0, weekKey: '', streakDays: 0, lastActiveDay: '', badges: [], stats: { missions: 0, survived: 0, subjects: {}, answered: 0, correct: 0, rapid: 0, focusSum: 0, focusN: 0 },
      resources: { oxygen: 100, power: 100, shield: 100, comms: 100 }, journey: {}, learner: A.newLearner(fields.gradeLevel != null ? +fields.gradeLevel : 9), createdAt: fields.now || Date.now()
    };
    return u;
  }

  function touchActivity(u, now) {
    var dk = dayKey(now), wk = weekKey(now);
    if (u.weekKey !== wk) { u.weekKey = wk; u.weeklyXP = 0; }
    if (u.lastActiveDay !== dk) {
      var y = dayKey(now - 86400000);
      u.streakDays = u.lastActiveDay === y ? (u.streakDays || 0) + 1 : 1;
      u.lastActiveDay = dk;
    }
  }
  function addXP(u, xp, now) { touchActivity(u, now); u.totalXP += xp; u.weeklyXP += xp; u.currentLevel = R.level(u.totalXP); }
  function award(u, id, list) { if (u.badges.indexOf(id) < 0) { u.badges.push(id); list.push(id); } }

  /* the farthest checkpoint the student has reached in this subject (0 = Earth orbit) */
  function journeyOf(u, subject) { return (u.journey && u.journey[subject]) || 0; }

  function startMission(u, opts, now) {
    u.learner.grade = u.gradeLevel;
    var stage = C.STAGES[C.stageOf(u.gradeLevel)] || C.STAGES.prep, ex = opts.exam;
    if (ex) {   // school "Space Trip Day": fixed question set, fixed duration, every student starts on Earth orbit
      return { missionId: opts.missionId, uid: u.uid, subject: ex.subject, mode: 'count', target: ex.questionIds.length, durationSec: ex.durationSec, startedAt: now, endedAt: null,
        answered: 0, correct: 0, rapid: 0, xp: 0, combo: 0, bestCombo: 0, tabSwitches: 0, focus: 1, served: null, servedIds: {}, survived: null, concepts: {}, subs: {},
        examCode: ex.code, queue: opts.order || ex.questionIds.slice(), answers: [], stage: C.stageOf(u.gradeLevel), cpEvery: stage.cpEvery, returns: 99, startCp: 0, cp: 0, breakdowns: 0 };
    }
    var startCp = Math.max(0, Math.min(journeyOf(u, opts.subject), parseInt(opts.startCp, 10) || 0));
    return {
      missionId: opts.missionId, uid: u.uid, subject: opts.subject, mode: opts.mode === 'count' ? 'count' : 'time',
      target: opts.mode === 'count' ? Math.max(5, Math.min(50, parseInt(opts.target, 10) || 10)) : null,
      durationSec: opts.mode === 'count' ? 1800 : Math.max(120, Math.min(1800, opts.durationSec || 300)),
      startedAt: now, endedAt: null, answered: 0, correct: 0, rapid: 0, xp: 0, combo: 0, bestCombo: 0, tabSwitches: 0, focus: 1,
      served: null, servedIds: {}, survived: null, concepts: {}, subs: {},
      stage: C.stageOf(u.gradeLevel), cpEvery: stage.cpEvery, returns: stage.returns, startCp: startCp, cp: startCp, breakdowns: 0
    };
  }

  /* ---------- checkpoints (judge's feedback): places the ship reaches before it breaks ---------- */
  function checkpoint(u, m, idx, now) {
    idx = parseInt(idx, 10);
    if (m.endedAt) return { error: 'ended' };
    if (!(idx === (m.cp || 0) + 1) || idx > J.LAST) return { error: 'bad_checkpoint' };
    if (m.answered < (idx - (m.startCp || 0)) * (m.cpEvery || 5)) return { error: 'checkpoint_too_early' };
    m.cp = idx;
    u.journey = u.journey || {};
    var best = false;
    if ((u.journey[m.subject] || 0) < idx) { u.journey[m.subject] = idx; best = true; }
    var nb = [];
    if (idx >= 1) award(u, 'moonwalker', nb);
    if (idx >= J.LAST) award(u, 'explorer', nb);
    touchActivity(u, now || Date.now());
    return { checkpoint: idx, best: best, journey: u.journey[m.subject], badges: nb };
  }
  /* the ship broke down: may the student go back to the last checkpoint? (schools: always — the exam goes on) */
  function breakdown(m) {
    if (m.endedAt) return { error: 'ended' };
    m.breakdowns = (m.breakdowns || 0) + 1;
    var lim = m.returns == null ? 2 : m.returns;
    return { allowed: m.breakdowns <= lim, checkpoint: m.cp || 0, used: m.breakdowns, limit: lim };
  }

  /* ---------- school exams ("Space Trip Day") ---------- */
  /* picks a balanced, fixed question set: ~40% easy, ~40% medium, ~20% hard, with matching / true-false mixed in */
  function pickExam(pool, count, rng) {
    rng = rng || Math.random;
    var shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    var want = { 1: Math.round(count * 0.4), 3: Math.round(count * 0.2) }; want[2] = count - want[1] - want[3];
    var typed = shuffle(pool.filter(function (q) { return q.qtype; })).slice(0, Math.round(count * 0.2)), out = typed.slice(), used = {};
    typed.forEach(function (q) { used[q.questionId] = 1; want[q.difficulty] = Math.max(0, (want[q.difficulty] || 0) - 1); });
    var concepts = {};
    [1, 2, 3].forEach(function (d) {
      // spread over concepts: take at most one question per concept per pass
      var cand = shuffle(pool.filter(function (q) { return q.difficulty === d && !used[q.questionId] && !q.qtype; }));
      for (var pass = 0; pass < 6 && want[d] > 0; pass++) cand.forEach(function (q) {
        if (want[d] <= 0 || used[q.questionId] || (concepts[q.conceptTag] || 0) > pass) return;
        used[q.questionId] = 1; concepts[q.conceptTag] = (concepts[q.conceptTag] || 0) + 1; out.push(q); want[d]--;
      });
    });
    if (out.length < count) shuffle(pool).forEach(function (q) { if (out.length < count && !used[q.questionId]) { used[q.questionId] = 1; out.push(q); } });
    return out.sort(function (a, b) { return a.difficulty - b.difficulty; }).map(function (q) { return q.questionId; });
  }
  /* one row of the teacher's results table */
  function examRow(m, u) {
    return { username: u.username, displayName: u.displayName, avatar: u.avatar, answered: m.answered, correct: m.correct, total: m.target, score: m.target ? m.correct / m.target : 0,
      durationSec: Math.round(((m.endedAt || Date.now()) - m.startedAt) / 1000), checkpoint: m.cp || 0, breakdowns: m.breakdowns || 0, rapid: m.rapid, tabSwitches: m.tabSwitches,
      finished: !!m.endedAt, startedAt: m.startedAt };
  }

  /* Picks the next question. pool: candidate questions (full objects).
     ctx comes from the client (focus / tab switches) — used only for selection. */
  function nextQuestion(u, m, pool, ctx, model, now, rng) {
    var sessionMin = (now - m.startedAt) / 60000;
    var num = function (v, d) { v = Number(v); return (v === v && isFinite(v) && v !== null) ? v : d; };
    ctx = ctx || {};
    var c = { focus: Math.max(0, Math.min(1, num(ctx.focus, m.focus))), sessionMin: sessionMin, tabSwitches: num(ctx.tabSwitches, m.tabSwitches), sinceBreakMin: num(ctx.sinceBreakMin, sessionMin) };
    var q;
    if (m.queue) {   // school exam: the fixed list, in this student's own order
      var want = m.queue[m.answered];
      q = want && pool.filter(function (x) { return (x.questionId || x.id) === want; })[0];
    } else q = A.select(u.learner, pool, { exclude: m.servedIds, nowMin: now / 60000, rng: rng || Math.random, model: model, ctx: c, policy: 'full' });
    if (!q) return null;
    m.served = { id: q.questionId || q.id, at: now };
    if (q.qtype === 'match') {   // the right column is shown in a random order; the server remembers it
      var rr = rng || Math.random, perm = [0, 1, 2, 3];
      for (var i = 3; i > 0; i--) { var j = Math.floor(rr() * (i + 1)), t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
      m.served.perm = perm;
    }
    m.servedIds[m.served.id] = true;
    var qa = adaptQ(q);
    return { q: q, perm: m.served.perm || null, predicted: A.predict(u.learner, qa, c, model), risk: A.disengageRisk(u.learner, qa, c, model), mastery: A.mastery(u.learner, qa.conceptTag), elo: u.learner.elo[qa.subject] || 0 };
  }

  /* the adaptive module expects id/grade/subject fields */
  function adaptQ(q) {
    if (q.id && q.grade) return q;
    return { id: q.questionId, grade: q.gradeLevel, subject: q.subject, difficulty: q.difficulty, conceptTag: q.conceptTag, questionText: q.questionText, options: q.options, rating: q.rating, ratingN: q.ratingN };
  }

  /* input: { selected (-1 = timeout), ms, hidden, idleMs, usedHint }
     Returns the result + the new question rating to persist. */
  function answer(u, m, q, input, now) {
    if (!m.served || m.served.id !== q.questionId) return { error: 'not_served' };
    if (m.mode === 'count' && m.answered >= m.target) return { error: 'mission_complete' };
    if (m.examCode && now - m.startedAt > m.durationSec * 1000 + 5000) return { error: 'exam_time_up' };
    var serverMs = now - m.served.at, hinted = !!m.served.hint, perm = m.served.perm;
    var ms = Math.max(0, Math.min(input.ms || serverMs, serverMs + 1500)); // client time, but never longer than the server saw
    var timeout = input.selected === -1 || input.selected == null, correct, matchKey = null, matched = null;
    if (q.qtype === 'match') {
      if (!timeout && !(Array.isArray(input.selected) && input.selected.length === 4 && input.selected.every(function (x) { return x >= 0 && x < 4; }))) return { error: 'bad_selection' };
      perm = perm || [0, 1, 2, 3];
      matchKey = [0, 1, 2, 3].map(function (i) { return perm.indexOf(i); });          // display index of the right answer for each left item
      matched = timeout ? 0 : input.selected.filter(function (x, i) { return perm[x] === i; }).length;
      correct = matched === 4;
    } else {
      if (!timeout && !(input.selected >= 0 && input.selected < q.options.length)) return { error: 'bad_selection' };
      correct = !timeout && input.selected === q.correctOptionIndex;
    }
    m.served = null;
    var rapid = !timeout && R.isRapid(q, ms);
    if (m.answers) m.answers.push({ id: q.questionId, sel: input.selected, correct: correct, matched: matched });
    var qa = adaptQ(q);
    var rec = A.record(u.learner, qa, { correct: correct, rapid: rapid, nowMin: now / 60000 });
    m.answered++; if (correct) m.correct++; if (rapid) m.rapid++;
    if (input.hidden) m.tabSwitches++;
    m.focus = R.updateFocus(m.focus, { rapid: rapid, hidden: !!input.hidden, timeout: timeout, idleMs: input.idleMs || 0 });
    m.combo = correct && !rapid ? m.combo + 1 : 0;
    if (m.combo > m.bestCombo) m.bestCombo = m.combo;
    var xp = R.xpFor(q, correct, rapid, m.combo - 1);
    if ((input.usedHint || hinted) && xp) xp = Math.round(xp / 2);
    m.xp += xp; addXP(u, xp, now);
    m.concepts[q.conceptTag] = rec.mastery; m.subs = m.subs || {}; m.subs[q.subject] = (m.subs[q.subject] || 0) + 1;
    var st = u.stats; st.answered++; if (correct) st.correct++; if (rapid) st.rapid++;
    var newBadges = [];
    if (m.combo >= 5) award(u, 'combo_5', newBadges);
    if (m.combo >= 10) award(u, 'combo_10', newBadges);
    if (rec.mastery >= 0.95) award(u, 'concept_master', newBadges);
    if (u.totalXP >= 1000) award(u, 'xp_1000', newBadges);
    return {
      correct: correct, timeout: timeout, rapid: rapid, ms: Math.round(ms), correctOptionIndex: q.correctOptionIndex, explanation: q.explanation,
      note: (!correct && !timeout && q.optionNotes && q.qtype !== 'match') ? q.optionNotes[input.selected] : null, xp: xp, qtype: q.qtype || null, matchKey: matchKey, matched: matched, totalXP: u.totalXP, level: u.currentLevel,
      combo: m.combo, focus: m.focus, mastery: rec.mastery, masteryBefore: rec.masteryBefore, elo: rec.elo, pBefore: rec.pBefore,
      newQRating: rec.newQRating, badges: newBadges, conceptAr: (C.ALL[q.conceptTag] || {}).ar || q.conceptTag
    };
  }
  /* during a school exam the student only learns right / wrong; the key and the solutions come in the review at the end */
  function examSafe(r) {
    var o = {}; Object.keys(r).forEach(function (k) { o[k] = r[k]; });
    o.correctOptionIndex = null; o.explanation = null; o.note = null; o.matchKey = null; o.exam = true;
    return o;
  }

  /* 50/50 power-up: the server (not the client) knows the answer, so it picks
     two wrong options to remove and marks the question as hinted (½ XP). */
  function fifty(m, q, rnd) {
    if (!m.served || m.served.id !== q.questionId) return { error: 'not_served' };
    if (q.qtype || m.examCode) return { error: 'not_available' };
    m.served.hint = true;
    var wrong = [0, 1, 2, 3].filter(function (i) { return i !== q.correctOptionIndex; });
    rnd = rnd || Math.random;
    wrong.splice(Math.floor(rnd() * wrong.length), 1);
    return { remove: wrong };
  }

  function endMission(u, m, input, now) {
    if (m.endedAt) return { error: 'ended' };
    m.endedAt = now;
    var elapsed = (now - m.startedAt) / 1000;
    // "survived" only counts if the mission actually lasted (no instant-finish farming)
    var done = m.mode === 'count' ? m.answered >= m.target : elapsed >= m.durationSec * 0.9;
    if (m.examCode && elapsed >= m.durationSec - 2) done = done || m.answered >= 3;   // the exam clock ran out: the trip still counts
    m.survived = !!(input && input.survived) && done && m.answered >= 3;
    // completion bonus scales with how much of the mission was actually done (no start-and-quit farming)
    var flown = m.mode === 'count' ? Math.min(1, m.answered / m.target) : Math.min(1, elapsed / m.durationSec);
    var bonus = m.answered >= 3 ? Math.round(flown * R.missionBonus({ answered: m.answered, correct: m.correct, rapid: m.rapid, survived: m.survived })) : 0;
    m.xp += bonus; addXP(u, bonus, now);
    var st = u.stats; st.missions++; if (m.survived) st.survived++;
    // a mission counts for every subject the student actually answered in (the subject is chosen per crisis)
    var played = Object.keys(m.subs || {}); if (!played.length && m.subject) played = [m.subject];
    played.forEach(function (sb) { st.subjects[sb] = (st.subjects[sb] || 0) + 1; });
    st.focusSum += m.focus; st.focusN++;
    var nb = [];
    award(u, 'first_mission', nb);
    if (m.answered >= 10 && m.rapid === 0) award(u, 'focus_master', nb);
    if (st.survived >= 5) award(u, 'survivor', nb);
    if (u.streakDays >= 3) award(u, 'streak_3', nb);
    if (Object.keys(st.subjects).length >= 4) award(u, 'polyglot', nb);
    if (u.totalXP >= 1000) award(u, 'xp_1000', nb);
    if (m.examCode && m.answered >= 1) award(u, 'trip_day', nb);
    return { bonus: bonus, totalXP: u.totalXP, level: u.currentLevel, rank: R.rank(u.currentLevel), badges: nb, survived: m.survived,
      summary: { mode: m.mode, target: m.target, subject: m.subject, answered: m.answered, correct: m.correct, rapid: m.rapid, xp: m.xp, bestCombo: m.bestCombo, focus: m.focus, concepts: m.concepts, durationSec: Math.round(elapsed),
        checkpoint: m.cp || 0, startCp: m.startCp || 0, breakdowns: m.breakdowns || 0, examCode: m.examCode || null, journey: journeyOf(u, m.subject) } };
  }

  function progress(u) {
    var L = u.learner, conceptsOut = [];
    Object.keys(L.bkt).forEach(function (t) { var c = C.ALL[t]; conceptsOut.push({ tag: t, ar: c ? c.ar : t, subject: c ? c.subject : '', mastery: L.bkt[t], attempts: L.attempts[t] || 0 }); });
    conceptsOut.sort(function (a, b) { return a.mastery - b.mastery; });
    return { elo: L.elo, answeredBySubject: L.n, concepts: conceptsOut, reviewsDue: A.dueReviews(L, Date.now() / 60000).length, reviewsTotal: Object.keys(L.sr).length,
      stats: u.stats, focusAvg: u.stats.focusN ? u.stats.focusSum / u.stats.focusN : null, badges: u.badges, streakDays: u.streakDays };
  }

  function publicUser(u) {
    return { uid: u.uid, username: u.username, displayName: u.displayName, role: u.role, gradeLevel: u.gradeLevel, avatar: u.avatar, classCode: u.classCode,
      totalXP: u.totalXP, currentLevel: u.currentLevel, weeklyXP: u.weeklyXP, streakDays: u.streakDays, badges: u.badges, resources: u.resources, rank: R.rank(u.currentLevel),
      nextLevelXP: R.levelFloor(u.currentLevel + 1), levelXP: R.levelFloor(u.currentLevel), journey: u.journey || {}, stage: C.stageOf(u.gradeLevel) };
  }
  /* strips the answer before sending a question to the client (server mode) */
  function publicQuestion(q, perm) {
    var o = { questionId: q.questionId, gradeLevel: q.gradeLevel, subject: q.subject, difficulty: q.difficulty, difficultyLabel: q.difficultyLabel,
      questionText: q.questionText, options: q.options, conceptTag: q.conceptTag, lang: q.lang, ui: q.ui || null, qtype: q.qtype || null };
    if (q.qtype === 'match') { perm = perm || [0, 1, 2, 3]; o.pairs = q.pairs; o.options = perm.map(function (i) { return q.options[i]; }); }
    return o;
  }
  /* after a school exam: every question with the student's answer, the key and the solution */
  function examReview(m, getQ) {
    return (m.answers || []).map(function (a) {
      var q = getQ(a.id); if (!q) return null;
      return { questionId: q.questionId, qtype: q.qtype || null, questionText: q.questionText, options: q.options, pairs: q.pairs || null, correctOptionIndex: q.correctOptionIndex,
        selected: q.qtype === 'match' ? null : a.sel, matched: a.matched, correct: a.correct, explanation: q.explanation, conceptTag: q.conceptTag, lang: q.lang };
    }).filter(Boolean);
  }

  return { BADGES: BADGES, dayKey: dayKey, weekKey: weekKey, newUser: newUser, touchActivity: touchActivity, startMission: startMission, nextQuestion: nextQuestion,
    answer: answer, fifty: fifty, endMission: endMission, progress: progress, publicUser: publicUser, publicQuestion: publicQuestion, adaptQ: adaptQ,
    checkpoint: checkpoint, breakdown: breakdown, pickExam: pickExam, examRow: examRow, examSafe: examSafe, examReview: examReview, journeyOf: journeyOf };
});
