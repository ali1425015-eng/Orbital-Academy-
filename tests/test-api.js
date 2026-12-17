/* End-to-end API test: real server, temporary database, and a mock
   OpenAI-compatible LLM so the AI-tutor integration is exercised without a key. */
'use strict';
const http = require('http');
const os = require('os');
const path = require('path');
const fs = require('fs');
const assert = require('assert');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-test-'));
process.env.DB_FILE = path.join(tmp, 'test.db');
process.env.AUTH_SECRET = 'test-secret-' + Math.random();

let lastPrompt = '';
const mock = http.createServer((req, res) => {
  let b = ''; req.on('data', c => b += c); req.on('end', () => {
    const j = JSON.parse(b); lastPrompt = j.messages[0].content;
    assert.strictEqual(req.headers.authorization, 'Bearer test-key');
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: 'يا قائد، شرح تجريبي من النموذج.' } }] }));
  });
});

let pass = 0;
function ok(name) { pass++; console.log('  ✔ ' + name); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await new Promise(r => mock.listen(0, '127.0.0.1', r));
  // mock of Google's tokeninfo endpoint
  const GCLIENT = 'test-client.apps.googleusercontent.com';
  const gmock = http.createServer((req, res) => {
    const tok = new URL(req.url, 'http://x').searchParams.get('id_token');
    const base = { iss: 'https://accounts.google.com', sub: 'sub-' + tok, email: 'real.name@example.com', email_verified: 'true', given_name: 'Ahmed', exp: String(Math.floor(Date.now() / 1000) + 3600) };
    if (tok === 'good' || tok === 'good2') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(Object.assign(base, { aud: GCLIENT, sub: tok === 'good' ? 'sub-fixed' : 'sub-two' }))); }
    if (tok === 'wrongaud') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(Object.assign(base, { aud: 'someone-else.apps.googleusercontent.com' }))); }
    if (tok === 'expired') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(Object.assign(base, { aud: GCLIENT, exp: '1000' }))); }
    res.writeHead(400, { 'content-type': 'application/json' }); res.end('{"error":"invalid_token"}');
  });
  await new Promise(r => gmock.listen(0, '127.0.0.1', r));
  process.env.GOOGLE_CLIENT_ID = GCLIENT;
  process.env.GOOGLE_TOKENINFO_URL = 'http://127.0.0.1:' + gmock.address().port + '/tokeninfo';
  process.env.OPENAI_API_KEY = 'test-key';
  process.env.OPENAI_BASE_URL = 'http://127.0.0.1:' + mock.address().port;
  const { server, db } = require('../server/server.js');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = async (method, p, body, token) => {
    const r = await fetch(base + p, { method, headers: Object.assign({ 'content-type': 'application/json' }, token ? { authorization: 'Bearer ' + token } : {}), body: body ? JSON.stringify(body) : undefined });
    const ct = r.headers.get('content-type') || '';
    return { status: r.status, body: ct.includes('json') ? await r.json() : await r.text() };
  };
  try {
    let r = await call('GET', '/api/health');
    assert.strictEqual(r.status, 200); assert.ok(r.body.questions > 10000); assert.ok(r.body.ai.startsWith('openai')); ok('health: ' + r.body.questions + ' questions, AI ' + r.body.ai);

    r = await call('POST', '/api/auth/signup', { username: 'nour_7', password: 'secret12', gradeLevel: 10 });
    assert.strictEqual(r.status, 200); const tok = r.body.token; ok('signup');
    r = await call('POST', '/api/auth/signup', { username: 'NOUR_7', password: 'secret12', gradeLevel: 10 });
    assert.strictEqual(r.status, 409); ok('duplicate username rejected (case-insensitive)');
    r = await call('POST', '/api/auth/login', { username: 'nour_7', password: 'wrong' }); assert.strictEqual(r.status, 401); ok('wrong password rejected');
    r = await call('POST', '/api/auth/login', { username: 'nour_7', password: 'secret12' }); assert.strictEqual(r.status, 200); ok('login');
    for (let i = 0; i < 12; i++) r = await call('POST', '/api/auth/login', { username: 'guess_me', password: 'x' + i });
    assert.strictEqual(r.status, 429); r = await call('POST', '/api/auth/login', { username: 'nour_7', password: 'secret12' }); assert.strictEqual(r.status, 200);
    ok('password guessing on one account is rate-limited (429) without affecting other accounts on the same IP');
    for (let i = 0; i < 25; i++) { r = await call('POST', '/api/auth/signup', { username: 'class_kid' + i, password: 'secret12', gradeLevel: 9 }); assert.strictEqual(r.status, 200, 'signup ' + i + ' -> ' + r.status); }
    ok('25 students can sign up from the same IP within a minute (school network)');
    r = await call('GET', '/api/me', null, 'forged.token'); assert.strictEqual(r.status, 401); ok('forged token rejected');
    r = await call('GET', '/api/health'); assert.strictEqual(r.body.google, GCLIENT); ok('health exposes the Google client id (the login screen then shows the Google button)');
    r = await call('POST', '/api/auth/google', { credential: 'garbage' }); assert.strictEqual(r.status, 401); ok('Google: invalid token rejected');
    r = await call('POST', '/api/auth/google', { credential: 'wrongaud' }); assert.strictEqual(r.status, 401); ok('Google: token issued for a different app rejected');
    r = await call('POST', '/api/auth/google', { credential: 'expired' }); assert.strictEqual(r.status, 401); ok('Google: expired token rejected');
    r = await call('POST', '/api/auth/google', { credential: 'good', gradeLevel: 8 }); assert.strictEqual(r.status, 200); const gUser = r.body.user;
    assert.ok(/^pilot\d{4}$/.test(gUser.username), 'random pilot username, got ' + gUser.username); assert.ok(!JSON.stringify(gUser).includes('Ahmed') && !JSON.stringify(gUser).includes('real.name'), 'real name/email never exposed'); assert.strictEqual(gUser.gradeLevel, 8);
    ok('Google: new account created with a random pilot name (' + gUser.username + ') — real name & email not exposed');
    r = await call('POST', '/api/auth/google', { credential: 'good' }); assert.strictEqual(r.body.user.uid, gUser.uid); ok('Google: same Google account → same user (no duplicates)');
    r = await call('POST', '/api/auth/google', { credential: 'good2', gradeLevel: 9, username: 'sara_9' }); assert.strictEqual(r.body.user.username, 'sara_9'); ok('Google: chosen username used for a second account');
    r = await call('GET', '/api/leaderboard/public'); assert.ok(!JSON.stringify(r.body).includes('Ahmed')); ok('public leaderboard never shows the Google real name');

    r = await call('GET', '/api/questions?subject=math&grade=10&limit=5', null, tok);
    assert.strictEqual(r.body.questions.length, 5); assert.strictEqual(r.body.questions[0].correctOptionIndex, undefined); ok('fetchQuestions hides the answer key from students');

    r = await call('POST', '/api/missions', { subject: 'math', durationSec: 120 }, tok); const mid = r.body.mission.missionId; ok('mission started');
    // one subject per mission, own grade only: 4 missions × 30 draws
    for (const sub of ['math', 'science', 'english', 'arabic']) {
      r = await call('POST', '/api/missions', { subject: sub, durationSec: 120 }, tok); const gm = r.body.mission.missionId;
      for (let i = 0; i < 30; i++) { r = await call('POST', '/api/missions/' + gm + '/next', { subject: 'iq' }, tok); assert.strictEqual(r.body.question.gradeLevel, 10, 'served grade ' + r.body.question.gradeLevel); assert.strictEqual(r.body.question.subject, sub, 'subject switched mid-mission'); }
    }
    ok('120 questions in 4 single-subject missions — all from grade 10, subject never changes mid-mission');
    // English interface: the WHOLE question (text, options, solution, notes) is English, grade 10 only; Arabic UI never gets English-UI rows
    for (const sub of ['math', 'science', 'english']) {
      r = await call('POST', '/api/missions', { subject: sub, durationSec: 120 }, tok); const em = r.body.mission.missionId;
      for (let i = 0; i < 25; i++) {
        r = await call('POST', '/api/missions/' + em + '/next', { lang: 'en' }, tok); const q = r.body.question; assert.strictEqual(q.gradeLevel, 10); assert.strictEqual(q.ui, 'en');
        assert.ok(!/[\u0600-\u06FF]/.test(q.questionText + q.options.join(' ')), 'Arabic inside an English-UI question: ' + q.questionId);
        const row = db.prepare('SELECT explanation, optionNotes FROM questions WHERE questionId=?').get(q.questionId); assert.ok(!/[\u0600-\u06FF]/.test(row.explanation + row.optionNotes), 'Arabic in the English solution/notes');
      }
      r = await call('POST', '/api/missions/' + em + '/next', { lang: 'ar' }, tok); assert.strictEqual(r.body.question.ui, 'ar');
    }
    ok('English interface: 75 curriculum questions (math/science/english) are English end-to-end (text, options, solution, notes); Arabic interface gets Arabic rows');
    r = await call('POST', '/api/missions', { subject: 'arabic', durationSec: 120 }, tok); const am = r.body.mission.missionId;
    r = await call('POST', '/api/missions/' + am + '/next', { lang: 'en' }, tok); assert.strictEqual(r.status, 404); ok('Arabic grammar has no English-interface questions (hidden in the UI, refused by the API)');
    r = await call('POST', '/api/missions', { subject: 'iq' }, tok); assert.strictEqual(r.status, 400); ok('school-grade student cannot open a learning-track subject (IQ)');
    r = await call('POST', '/api/missions', { subject: 'mixed' }, tok); assert.strictEqual(r.status, 400); ok('unknown subject rejected');

    // learning track (grade 0): IQ/English/Science/Math only, questions in the interface language only
    r = await call('POST', '/api/auth/signup', { username: 'learner_1', password: 'secret12', gradeLevel: 0 }); assert.strictEqual(r.status, 200); assert.strictEqual(r.body.user.gradeLevel, 0); const lt = r.body.token;
    r = await call('POST', '/api/missions', { subject: 'math' }, lt); assert.strictEqual(r.status, 400); ok('learning-track student cannot open school subjects');
    for (const [sub, lang] of [['iq', 'en'], ['iq', 'ar'], ['lmath', 'en'], ['lscience', 'ar'], ['lenglish', 'en']]) {
      r = await call('POST', '/api/missions', { subject: sub, durationSec: 120 }, lt); const lm = r.body.mission.missionId;
      for (let i = 0; i < 15; i++) { r = await call('POST', '/api/missions/' + lm + '/next', { lang }, lt); const qq = r.body.question; assert.strictEqual(qq.gradeLevel, 0); assert.strictEqual(qq.subject, sub); assert.strictEqual(qq.ui, lang, sub + ' served ui ' + qq.ui + ' for lang ' + lang); }
    }
    ok('learning track: 75 questions across IQ/Math/Science/English — every one in the chosen language (ar/en)');

    // mission by NUMBER of questions: exactly 5, then complete
    r = await call('POST', '/api/missions', { subject: 'iq', mode: 'count', target: 5 }, lt); assert.strictEqual(r.body.mission.mode, 'count'); const cm = r.body.mission.missionId;
    for (let i = 0; i < 5; i++) { r = await call('POST', '/api/missions/' + cm + '/next', { lang: 'en' }, lt); const qid = r.body.question.questionId; r = await call('POST', '/api/missions/' + cm + '/answer', { questionId: qid, selected: 0, ms: 9000 }, lt); assert.strictEqual(r.status, 200); }
    r = await call('POST', '/api/missions/' + cm + '/next', { lang: 'en' }, lt); assert.strictEqual(r.status, 409); assert.strictEqual(r.body.error, 'mission_complete');
    r = await call('POST', '/api/missions/' + cm + '/end', { survived: true }, lt); assert.strictEqual(r.body.survived, true); assert.strictEqual(r.body.summary.answered, 5);
    ok('question-count mission: exactly 5 questions, then "complete" and counted as finished');

    r = await call('POST', '/api/missions/' + mid + '/next', { focus: 1, tabSwitches: 0 }, tok);
    let q = r.body.question; assert.ok(q && q.options.length === 4 && q.correctOptionIndex === undefined); assert.ok(r.body.predicted > 0 && r.body.predicted < 1);
    ok('adaptive next question (predicted P=' + r.body.predicted.toFixed(2) + ', concept ' + r.body.conceptAr + ')');
    const correctIdx = db.prepare('SELECT correctOptionIndex FROM questions WHERE questionId=?').get(q.questionId).correctOptionIndex;
    // AI chat BEFORE answering: the prompt must forbid revealing the answer and must not contain it
    r = await call('POST', '/api/tutor/ask', { questionId: q.questionId, message: 'ممكن تشرح لي الفكرة؟', missionId: mid }, tok);
    assert.strictEqual(r.body.before, true); assert.ok(r.body.text.includes('شرح')); assert.ok(/NEVER reveal/.test(lastPrompt)); assert.ok(!lastPrompt.includes('correct answer is'));
    ok('AI chat before answering: server marks it "before", prompt forbids revealing the answer');
    // rapid guess: instant answer → correct but no XP
    r = await call('POST', '/api/missions/' + mid + '/answer', { questionId: q.questionId, selected: correctIdx, ms: 400 }, tok);
    assert.strictEqual(r.body.correct, true); assert.strictEqual(r.body.rapid, true); assert.strictEqual(r.body.xp, 0); ok('rapid guess detected → 0 XP');
    r = await call('POST', '/api/missions/' + mid + '/answer', { questionId: q.questionId, selected: correctIdx, ms: 9000 }, tok);
    assert.strictEqual(r.status, 409); ok('cannot answer the same served question twice');
    r = await call('POST', '/api/missions/' + mid + '/next', { focus: 0.9 }, tok); q = r.body.question;
    await sleep(2600);
    const ci = db.prepare('SELECT correctOptionIndex FROM questions WHERE questionId=?').get(q.questionId).correctOptionIndex;
    r = await call('POST', '/api/missions/' + mid + '/answer', { questionId: q.questionId, selected: ci, ms: 60000 }, tok);
    assert.strictEqual(r.body.correct, true); assert.ok(r.body.ms <= 2600 + 1600, 'client time clamped to server time'); assert.ok(r.body.xp > 0 || r.body.rapid);
    ok('correct answer: +' + r.body.xp + ' XP, mastery ' + r.body.mastery.toFixed(2) + ' (client time clamped to ' + r.body.ms + ' ms)');
    r = await call('POST', '/api/missions/' + mid + '/next', {}, tok); q = r.body.question;
    const wrong = (db.prepare('SELECT correctOptionIndex FROM questions WHERE questionId=?').get(q.questionId).correctOptionIndex + 1) % 4;
    await sleep(1700);
    r = await call('POST', '/api/missions/' + mid + '/answer', { questionId: q.questionId, selected: wrong, ms: 5000 }, tok);
    assert.strictEqual(r.body.correct, false); assert.ok(r.body.note); ok('wrong answer returns the misconception note');
    r = await call('POST', '/api/tutor', { questionId: q.questionId, selected: wrong }, tok);
    assert.ok(r.body.provider.startsWith('openai')); assert.ok(r.body.text.includes('شرح تجريبي')); assert.ok(lastPrompt.includes('grade 10') && lastPrompt.includes('The student answered'));
    ok('AI tutor called the LLM with the curriculum prompt');
    r = await call('POST', '/api/tutor', { questionId: q.questionId, selected: wrong }, tok); assert.strictEqual(r.body.cached, true); ok('tutor answer cached');
    r = await call('POST', '/api/tutor', { questionId: q.questionId, selected: wrong, lang: 'en' }, tok); assert.ok(/in English/.test(lastPrompt)); assert.ok(!r.body.cached); ok('tutor explains in English when the interface is English (separate cache entry)');
    // provider failover: the first (free) provider is down, the next configured one answers
    process.env.GROQ_API_KEY = 'test-key'; process.env.GROQ_BASE_URL = 'http://127.0.0.1:1/openai/v1';
    const sel2 = [0, 1, 2, 3].find(x => x !== ci && x !== wrong);
    r = await call('POST', '/api/tutor', { questionId: q.questionId, selected: sel2 }, tok);
    assert.ok(r.body.provider.startsWith('openai'), 'fell through to the next provider'); ok('AI provider failover: Groq down → OpenAI-compatible fallback answered');
    delete process.env.GROQ_API_KEY; delete process.env.GROQ_BASE_URL;
    mock.close(); process.env.OPENAI_BASE_URL = 'http://127.0.0.1:1';
    r = await call('POST', '/api/tutor', { questionId: q.questionId, selected: [0, 1, 2, 3].find(x => x !== ci && x !== wrong && x !== sel2) }, tok);
    assert.strictEqual(r.body.provider, 'local'); assert.ok(r.body.text.includes('الإجابة الصحيحة')); ok('LLM down → offline curriculum explanation');

    r = await call('POST', '/api/missions/' + mid + '/end', { survived: true }, tok);
    assert.strictEqual(r.body.survived, false, 'instant finish is not "survived"'); assert.ok(r.body.badges.includes('first_mission')); ok('mission end: anti-farming survived check, badge first_mission');

    r = await call('GET', '/api/leaderboard?scope=global', null, tok); const gi = r.body.top.findIndex(x => x.username === 'nour_7');
    assert.ok(gi >= 0); assert.strictEqual(r.body.me.rank, gi + 1); for (let i = 1; i < r.body.top.length; i++) assert.ok(r.body.top[i - 1].totalXP >= r.body.top[i].totalXP);
    r = await call('GET', '/api/leaderboard?scope=grade', null, tok); assert.ok(r.body.top.every(x => x.gradeLevel === 10)); ok('leaderboard sorted by XP + my rank; grade board only shows my grade');
    r = await call('GET', '/api/progress', null, tok); assert.ok(r.body.concepts.length >= 1); ok('progress: ' + r.body.concepts.length + ' concepts tracked');

    r = await call('POST', '/api/auth/signup', { username: 'ms_hoda', password: 'teacher1', role: 'teacher', gradeLevel: 10 }); const tt = r.body.token;
    r = await call('POST', '/api/classes', { name: '1/3 ثانوي' }, tt); const code = r.body.code; assert.ok(/^[A-Z0-9]{6}$/.test(code)); ok('teacher created class ' + code);
    r = await call('POST', '/api/classes', { name: 'x' }, tok); assert.strictEqual(r.status, 403); ok('students cannot create classes');
    r = await call('PATCH', '/api/me', { classCode: code }, tok); assert.strictEqual(r.body.user.classCode, code); ok('student joined class');
    r = await call('GET', '/api/classes/' + code, null, tt); assert.strictEqual(r.body.students.length, 1); ok('teacher dashboard: ' + r.body.students.length + ' student, ' + r.body.concepts.length + ' concepts');
    r = await call('GET', '/api/classes/' + code + '/answers.csv', null, tt); assert.ok(r.body.includes('username') && r.body.includes('nour_7')); ok('class CSV export');

    // ---------------- v9: judge's feedback ----------------
    // primary stage (grade 5): own grade only, stage reported to the client
    r = await call('POST', '/api/auth/signup', { username: 'kid_5', password: 'secret12', gradeLevel: 5 }); assert.strictEqual(r.status, 200); assert.strictEqual(r.body.user.stage, 'primary'); const kt = r.body.token;
    r = await call('POST', '/api/missions', { subject: 'science', mode: 'count', target: 20 }, kt); const km = r.body.mission; assert.strictEqual(km.stage, 'primary'); assert.strictEqual(km.cpEvery, 4);
    let matchSeen = 0, tfSeen = 0;
    for (let i = 0; i < 12; i++) {
      r = await call('POST', '/api/missions/' + km.missionId + '/next', { lang: 'ar' }, kt); const q = r.body.question; assert.strictEqual(q.gradeLevel, 5);
      const row = db.prepare('SELECT options, pairs, correctOptionIndex FROM questions WHERE questionId = ?').get(q.questionId);
      let sel;
      if (q.qtype === 'match') {
        matchSeen++; assert.deepStrictEqual(q.pairs, JSON.parse(row.pairs)); assert.deepStrictEqual(q.options.slice().sort(), JSON.parse(row.options).slice().sort());
        sel = [0, 1, 2, 3];
      } else { if (q.qtype === 'tf') { tfSeen++; assert.strictEqual(q.options.length, 2); } sel = row.correctOptionIndex; }
      await sleep(5);
      r = await call('POST', '/api/missions/' + km.missionId + '/answer', { questionId: q.questionId, selected: sel, ms: 9000 }, kt); assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      if (q.qtype === 'match') {
        const opts = JSON.parse(row.options); assert.strictEqual(r.body.matched, sel.filter((x, j) => x === r.body.matchKey[j]).length); assert.strictEqual(r.body.correct, r.body.matched === 4);
        r.body.matchKey.forEach((d, j) => assert.strictEqual(q.options[d], opts[j]));   // the key points at the right item for every left item
      } else assert.strictEqual(r.body.correct, true);
    }
    ok('primary (grade 5) science: 12 questions from grade 5 only, ' + matchSeen + ' matching / ' + tfSeen + ' true-false, matching key verified against the bank');
    // checkpoints
    r = await call('POST', '/api/missions/' + km.missionId + '/checkpoint', { index: 2 }, kt); assert.strictEqual(r.status, 409); ok('cannot skip a checkpoint');
    r = await call('POST', '/api/missions/' + km.missionId + '/checkpoint', { index: 1 }, kt); assert.strictEqual(r.status, 200); assert.strictEqual(r.body.journey, 1); assert.ok(r.body.badges.includes('moonwalker'));
    r = await call('POST', '/api/missions/' + km.missionId + '/checkpoint', { index: 2 }, kt); assert.strictEqual(r.status, 200);
    r = await call('POST', '/api/missions/' + km.missionId + '/checkpoint', { index: 3 }, kt); assert.strictEqual(r.status, 200);
    r = await call('POST', '/api/missions/' + km.missionId + '/checkpoint', { index: 4 }, kt); assert.strictEqual(r.status, 409); assert.strictEqual(r.body.error, 'checkpoint_too_early');
    ok('checkpoints: reached 1→3 after 12 answers (every 4), the 4th is refused until more questions are answered');
    r = await call('POST', '/api/missions/' + km.missionId + '/breakdown', {}, kt); assert.strictEqual(r.body.allowed, true); assert.strictEqual(r.body.checkpoint, 3); assert.strictEqual(r.body.limit, 3);
    ok('ship breakdown → sent back to the last checkpoint (3 returns allowed in primary)');
    r = await call('POST', '/api/missions/' + km.missionId + '/end', { survived: false }, kt); assert.strictEqual(r.body.summary.checkpoint, 3);
    r = await call('GET', '/api/me', null, kt); assert.strictEqual(r.body.user.journey.science, 3);
    r = await call('POST', '/api/missions', { subject: 'science', startCp: 9 }, kt); assert.strictEqual(r.body.mission.startCp, 3);
    r = await call('POST', '/api/missions', { subject: 'math', startCp: 2 }, kt); assert.strictEqual(r.body.mission.startCp, 0);
    ok('journey saved per subject; a new mission can start from a reached checkpoint, never beyond it');

    // school mode: Space Trip Day exam
    r = await call('POST', '/api/exams', { title: 'Monthly math trip', classCode: code, subject: 'math', grade: 10, count: 6, minutes: 10, lang: 'ar' }, tt); assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const ex = r.body.exam; assert.strictEqual(ex.count, 6); assert.strictEqual(ex.durationSec, 600);
    r = await call('POST', '/api/exams', { subject: 'math', grade: 10, count: 6 }, tok); assert.strictEqual(r.status, 403); ok('teacher created a Space Trip exam (6 questions, 10 min); students cannot');
    r = await call('GET', '/api/exams', null, tok); assert.strictEqual(r.body.exams.length, 1); assert.strictEqual(r.body.exams[0].code, ex.code);
    r = await call('GET', '/api/exams', null, kt); assert.strictEqual(r.body.exams.length, 0); ok('the class sees its open trip; a student outside the class does not');
    r = await call('POST', '/api/missions', { examCode: ex.code }, kt); assert.strictEqual(r.status, 403);
    r = await call('POST', '/api/missions', { examCode: ex.code }, tok); assert.strictEqual(r.status, 200); const xm = r.body.mission; assert.strictEqual(xm.examCode, ex.code); assert.strictEqual(xm.target, 6);
    r = await call('POST', '/api/missions', { examCode: ex.code }, tok); assert.strictEqual(r.status, 409); assert.strictEqual(r.body.error, 'exam_already_taken'); ok('one attempt per student; other classes are refused');
    const frozen = JSON.parse(db.prepare('SELECT state FROM exams WHERE code = ?').get(ex.code).state).questionIds, served = [];
    for (let i = 0; i < 6; i++) {
      r = await call('POST', '/api/missions/' + xm.missionId + '/next', { lang: 'ar' }, tok); const q = r.body.question; served.push(q.questionId); assert.strictEqual(r.body.exam, true);
      if (i === 0) { const a = await call('POST', '/api/tutor/ask', { questionId: q.questionId, message: 'help', missionId: xm.missionId }, tok); assert.strictEqual(a.status, 403); }
      if (i === 0 && !q.qtype) { const f = await call('POST', '/api/missions/' + xm.missionId + '/fifty', { questionId: q.questionId }, tok); assert.strictEqual(f.status, 409); }
      r = await call('POST', '/api/missions/' + xm.missionId + '/answer', { questionId: q.questionId, selected: q.qtype === 'match' ? [0, 1, 2, 3] : 0, ms: 8000 }, tok);
      assert.strictEqual(r.status, 200); assert.strictEqual(r.body.correctOptionIndex, null); assert.strictEqual(r.body.explanation, null);
    }
    assert.deepStrictEqual(served.slice().sort(), frozen.slice().sort());
    ok('the exam serves exactly the frozen question set; no tutor, no 50/50 and no answer key during the exam');
    r = await call('POST', '/api/missions/' + xm.missionId + '/end', { survived: true }, tok); assert.strictEqual(r.body.review.length, 6); assert.ok(r.body.review.every(x => x.correctOptionIndex != null && x.explanation)); assert.ok(r.body.badges.includes('trip_day'));
    ok('after the exam the student gets a full review (key + solution for every question)');
    r = await call('GET', '/api/exams/' + ex.code, null, tt); assert.strictEqual(r.body.results.length, 1); assert.strictEqual(r.body.results[0].username, 'nour_7'); assert.strictEqual(r.body.questions.length, 6);
    r = await call('GET', '/api/exams/' + ex.code + '/results.csv', null, tt); assert.ok(r.body.includes('scorePct') && r.body.includes('nour_7'));
    r = await call('POST', '/api/exams/' + ex.code + '/close', null, tt); r = await call('GET', '/api/exams', null, tok); assert.strictEqual(r.body.exams.length, 0);
    ok('teacher results: scores, per-question success rate, CSV export, and closing the trip');
    console.log('\nAll ' + pass + ' API checks passed ✔');
  } catch (e) { console.error('FAILED after ' + pass + ' checks:', e); process.exitCode = 1; }
  finally { server.close(); try { mock.close(); gmock.close(); } catch (e) {} db.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
})();
