/* Validates every question in data/questions.json.
   1) structure: 4 unique non-empty options, valid answer index, notes for
      every wrong option, known concept, grade inside the concept's range.
   2) independent re-computation: for many numeric templates the answer is
      re-derived from the question TEXT with a separate parser, so a bug in
      a generator's arithmetic would be caught here. */
'use strict';
const path = require('path');
const Concepts = require('../js/shared/concepts.js');
const bank = require(path.join(__dirname, '..', 'data', 'questions.json'));

let fail = 0, checked = 0, typed = 0;
const errors = [];
function bad(q, msg) { fail++; if (errors.length < 25) errors.push(q.questionId + ' [' + q.conceptTag + '] ' + msg + '\n   ' + q.questionText + '\n   ' + q.options.join(' | ')); }
const toNum = s => parseFloat(String(s).replace(/−/g, '-').replace(/[^\d.\-/]/g, ''));
function frac(s) { s = String(s).replace(/−/g, '-').trim(); if (s.includes('/')) { const [a, b] = s.split('/').map(Number); return a / b; } return Number(s); }
const nums = t => (t.match(/`[^`]*`/g) || []).map(x => x.slice(1, -1));
const close = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));

const ids = new Set();
for (const q of bank) {
  if (ids.has(q.questionId)) bad(q, 'duplicate id'); ids.add(q.questionId);
  // question families (v9): plain MCQ (4 options), 'tf' true/false (2 options), 'match' (4 left items ↔ 4 right items)
  if (q.qtype && !['tf', 'match'].includes(q.qtype)) { bad(q, 'unknown question type ' + q.qtype); continue; }
  const nOpt = q.qtype === 'tf' ? 2 : 4;
  if (!Array.isArray(q.options) || q.options.length !== nOpt) { bad(q, 'needs ' + nOpt + ' options'); continue; }
  if (new Set(q.options).size !== nOpt) bad(q, 'duplicate options');
  if (q.qtype === 'match') {
    typed++;
    if (!Array.isArray(q.pairs) || q.pairs.length !== 4 || new Set(q.pairs).size !== 4 || q.pairs.some(x => !String(x).trim())) bad(q, 'matching question needs 4 unique left items');
    if (q.correctOptionIndex !== 0) bad(q, 'matching question: correctOptionIndex must be 0');
    if (!q.questionText || !q.explanation) bad(q, 'missing text/explanation');
    // every pair must be spelled out in the worked solution
    // independent re-computation of numeric matching pairs (times tables, powers, logarithms)
    const SUPN = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9 }, SUBN = { '₀': 0, '₁': 1, '₂': 2, '₃': 3, '₄': 4, '₅': 5, '₆': 6, '₇': 7, '₈': 8, '₉': 9 };
    q.pairs.forEach((l, i) => {
      let v = null, mm;
      if ((mm = l.match(/^`(\d+) × (\d+)`$/))) v = +mm[1] * +mm[2];
      else if (q.conceptTag === 'exponents' && (mm = l.match(/^(\d+)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/))) v = Math.pow(+mm[1], +mm[2].split('').map(c => SUPN[c]).join(''));
      else if (q.conceptTag === 'logs' && (mm = l.match(/^log([₀-₉]+) (\d+)$/))) v = Math.round(Math.log(+mm[2]) / Math.log(+mm[1].split('').map(c => SUBN[c]).join('')));
      if (v !== null) { checked++; if (String(v) !== q.options[i]) bad(q, 'matching pair ' + l + ' ↔ ' + q.options[i] + ' (expected ' + v + ')'); }
    });
    q.pairs.forEach((l, i) => { if (!q.explanation.includes(l + ' ↔ ' + q.options[i])) bad(q, 'solution does not list pair ' + i); });
    const c = Concepts.ALL[q.conceptTag]; if (!c) bad(q, 'unknown concept'); else if (q.gradeLevel < c.grades[0] || q.gradeLevel > c.grades[1]) bad(q, 'grade outside concept range');
    if (q.ui === 'en' && /[\u0600-\u06FF]/.test([q.questionText, q.explanation].concat(q.options, q.pairs).join(' '))) bad(q, 'Arabic text in an English-UI question');
    continue;
  }
  if (q.qtype === 'tf') { typed++; if (!/^(صح ✔|True ✔)$/.test(q.options[0]) || !/^(خطأ ✘|False ✘)$/.test(q.options[1])) bad(q, 'true/false options must be [True, False]'); }
  if (q.options.some(o => !String(o).trim())) bad(q, 'empty option');
  if (!(q.correctOptionIndex >= 0 && q.correctOptionIndex < nOpt)) bad(q, 'bad answer index');
  if (!q.questionText || !q.explanation) bad(q, 'missing text/explanation');
  q.optionNotes.forEach((n, i) => { if (i !== q.correctOptionIndex && !n) bad(q, 'wrong option without misconception note'); });
  const c = Concepts.ALL[q.conceptTag];
  if (!c) bad(q, 'unknown concept'); else if (q.gradeLevel < c.grades[0] || q.gradeLevel > c.grades[1]) bad(q, 'grade outside concept range');
  if (c && c.subject !== q.subject) bad(q, 'subject mismatch');
  if (/\{[A-Za-z]+\}/.test(q.questionText + q.options.join(''))) bad(q, 'unfilled template placeholder');
  if (/NaN|undefined|Infinity|null/.test(q.questionText + q.options.join(''))) bad(q, 'NaN/undefined in text');

  // ---------- independent answer checks ----------
  // track rules: learning questions (grade 0) carry a pool language and use learning subjects only
  const subj = Concepts.SUBJECTS[q.subject];
  if (!subj) bad(q, 'unknown subject');
  else if (q.gradeLevel === 0) { if (subj.track !== 'learning') bad(q, 'grade 0 but curriculum subject'); if (!['ar', 'en'].includes(q.ui)) bad(q, 'learning question without ui language'); }
  else if (subj.track !== 'curriculum') bad(q, 'learning subject inside a school grade');
  if (q.gradeLevel === 0 && q.subject !== 'lenglish' && q.ui === 'en' && /[\u0600-\u06FF]/.test(q.questionText + q.options.join(''))) bad(q, 'Arabic text in an English learning question');
  if (q.gradeLevel === 0 && q.ui === 'ar' && q.optionNotes.some((n, i) => i !== q.correctOptionIndex && n && !/[\u0600-\u06FF]/.test(n))) bad(q, 'English note in an Arabic learning question');
  const A = q.options[q.correctOptionIndex], n = nums(q.questionText), t = q.questionText;
  const has = (ar, en) => t.includes(q.ui === 'en' ? en : ar);
  // English-UI questions must contain no Arabic at all (text, options, solution, misconception notes) — except nothing.
  if (q.ui === 'en' && /[\u0600-\u06FF]/.test([q.questionText, q.explanation].concat(q.options, q.optionNotes.filter(Boolean)).join(' '))) bad(q, 'Arabic text in an English-UI question');
  if (!['ar', 'en'].includes(q.ui)) bad(q, 'question without ui language');
  let expect = null;
  try {
    switch (q.conceptTag) {
      case 'int_ops': { const m = n[0].match(/\((−?\d+)\) (.) \((−?\d+)\)/); const a = toNum(m[1]), b = toNum(m[3]);
        expect = m[2] === '×' ? a * b : m[2] === '+' ? a + b : m[2] === '−' ? a - b : a / b; break; }
      case 'frac_add': case 'frac_mul': { const m = n[0].match(/(\d+)\/(\d+) (.) (\d+)\/(\d+)/); const x = m[1] / m[2], y = m[4] / m[5];
        expect = m[3] === '+' ? x + y : m[3] === '×' ? x * y : x / y; if (!close(frac(A), expect)) bad(q, 'fraction answer ' + A + ' ≠ ' + expect); expect = null; break; }
      case 'lin_eq': { const m = n[0].replace(/−/g, '-').replace(/ /g, '').match(/^(-?\d*)x([+-]\d+)?=(-?\d+)$/);
        const a = m[1] === '' ? 1 : m[1] === '-' ? -1 : +m[1], b = m[2] ? +m[2] : 0; expect = (+m[3] - b) / a; if (!close(toNum(A.replace('x =', '')), expect)) bad(q, 'lin_eq ' + A + ' ≠ ' + expect); expect = null; break; }
      case 'pythagoras': { const v = n.map(toNum); expect = has('طول وتره', 'has hypotenuse') ? Math.sqrt(v[0] ** 2 - v[1] ** 2) : Math.sqrt(v[0] ** 2 + v[1] ** 2); break; }
      case 'speed': if (t.includes('km/h')) expect = toNum(n[0]) * 5 / 18; else expect = toNum(n[0]) / toNum(n[1]); break;
      case 'newton2': if (has('عجلة المركبة', "ship's acceleration")) expect = toNum(n[0]) / toNum(n[1]); else expect = toNum(n[0]) * toNum(n[1]); break;
      case 'kinetic': expect = 0.5 * toNum(n[0]) * toNum(n[1]) ** 2; break;
      case 'momentum': expect = toNum(n[0]) * toNum(n[1]); break;
      case 'weight': expect = toNum(n[0]) * toNum(n[1].split('=')[1]); break;
      case 'potential': expect = toNum(n[0]) * toNum(n[1]) * toNum(n[2].split('=')[1]); break;
      case 'heat': expect = toNum(n[0]) * 4200 * (toNum(n[3]) - toNum(n[2])); break;
      case 'pressure': expect = toNum(n[0]) / toNum(n[1]); break;
      case 'hooke': expect = toNum(n[0]) * toNum(n[1]); break;
      case 'ohm': if (has('فرق الجهد بين', 'potential difference')) expect = toNum(n[0]) * toNum(n[1]); else if (has('شدة التيار', 'The current:')) expect = toNum(n[0]) / toNum(n[1]); else expect = toNum(n[1]) / toNum(n[0]); break;
      case 'resistors': if (has('التوالي', 'series')) { expect = n[0].split(/ و | and /).map(toNum).reduce((a, b) => a + b, 0); } else { const a = toNum(n[0]), b = toNum(n[1]); expect = a * b / (a + b); } break;
      case 'distance': { const p = n.map(s => s.replace(/[()−]/g, m => m === '−' ? '-' : '').split(',').map(Number)); expect = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]); break; }
      case 'vectors': { const p = n[0].replace(/−/g, '-').match(/\((-?\d+), (-?\d+)\)/); expect = Math.hypot(+p[1], +p[2]); break; }
      case 'percent': if (has('زاد بنسبة', 'rises by')) expect = toNum(n[0]) * (1 + toNum(n[1]) / 100); else { const v = n.map(toNum); expect = t.startsWith('ما قيمة') ? v[0] * v[1] / 100 : v[0] * v[1] / 100; } break;
      case 'geo_seq': { const v = n.map(toNum); expect = v[0] * Math.pow(v[1], v[2] - 1); break; }
      case 'arith_seq': { const v = n.map(toNum); expect = has('مجموع', 'The sum') ? v[0] / 2 * (2 * v[1] + (v[0] - 1) * v[2]) : v[0] + (v[2] - 1) * v[1]; break; }
      case 'magnetic_force': expect = toNum(n[0]) * toNum(n[1]) * toNum(n[2]); break;   // L, I, B in text order
      case 'faraday': expect = toNum(n[0]) * toNum(n[1]) / toNum(n[2]); break;
      case 'capacitor': { const C = toNum(n[0]), V = toNum(n[1]); expect = has('الطاقة', 'energy') ? C * V * V / 2 : C * V; break; }
      case 'coulomb': expect = 9e9 * toNum(n[0]) * 1e-6 * toNum(n[1]) * 1e-6 / (toNum(n[2]) ** 2); break;
      case 'lm_mental': case 'lm_order': {   // evaluate the expression with JS precedence (same as maths)
        const ex = n[0].replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
        if (!/^[\d\s+\-*/().]+$/.test(ex)) throw new Error('unexpected expression ' + ex);
        expect = Function('return (' + ex + ')')(); break; }
      case 'lm_equation': { const e2 = n[0].replace(/−/g, '-'); let m;
        if ((m = e2.match(/^x \+ (\d+) = (\d+)$/))) expect = +m[2] - +m[1]; else if ((m = e2.match(/^(\d+)x = (\d+)$/))) expect = +m[2] / +m[1];
        else if ((m = e2.match(/^x ÷ (\d+) = (\d+)$/))) expect = +m[2] * +m[1]; else if ((m = e2.match(/^(\d+)x \+ (\d+) = (\d+)$/))) expect = (+m[3] - +m[2]) / +m[1];
        if (expect !== null && !close(toNum(A.replace('x =', '')), expect)) bad(q, 'equation ' + A + ' ≠ ' + expect); expect = null; break; }
      case 'p_add_sub': case 'p_mul': case 'p_div': case 'p_order_ops': {   // primary arithmetic: evaluate the expression independently
        if (q.qtype) break;
        const ex = n[0].replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
        if (!/^[\d\s+\-*/().]+$/.test(ex)) throw new Error('unexpected expression ' + ex);
        expect = Function('return (' + ex + ')')(); break; }
      case 'mean_median': { const v = n[0].split(/،|,/).map(toNum); if (has('الوسط الحسابي', 'mean')) expect = v.reduce((a, b) => a + b, 0) / v.length; else expect = v.slice().sort((a, b) => a - b)[(v.length - 1) / 2]; break; }
    }
  } catch (e) { bad(q, 'checker could not parse: ' + e.message); }
  if (expect !== null) { checked++; if (!close(toNum(A), +expect.toPrecision(5))) bad(q, 'answer ' + A + ' ≠ recomputed ' + expect); }
}
console.log('Validated ' + bank.length + ' questions (' + typed + ' matching / true-false); independently re-computed ' + checked + ' answers.');
if (fail) { console.log('FAILURES: ' + fail); errors.forEach(e => console.log(' - ' + e)); process.exit(1); }
console.log('All bank checks passed ✔');
