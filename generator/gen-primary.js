/* ==========================================================================
   Primary stage (grades 4–6) — added after the local exhibition, when the
   judge asked for a primary-school version with simpler missions and
   different kinds of questions (matching, true/false).
   Every generator takes (rng, lang) and writes the question, the options,
   the worked explanation and a note for every wrong option in that language.
   Question families:
     MCQ   — 4 options (as in the rest of the bank)
     tf    — true / false               (raw.qtype = 'tf')
     match — link 4 items to 4 answers  (raw.qtype = 'match', raw.pairs = left column)
   ========================================================================== */
'use strict';
const { Frac, num, mcq, nearInt } = require('./common');

const X = lang => (a, e) => (lang === 'ar' ? a : e);
const FILL = { ar: 'قيمة قريبة لكنها ناتجة عن خطأ في الحساب — راجع خطواتك.', en: 'A near miss caused by a calculation slip — check each step.' };
const opt = (lang, extra) => Object.assign({ filler: FILL[lang] }, extra || {});
const calc = (lang) => X(lang)('احسب:\n', 'Work out:\n');

/* ---------- builders shared with gen-match.js ---------- */
function tf(lang, statement, truth, noteIfWrong, e, d) {
  const L = X(lang);
  const T = L('صح ✔', 'True ✔'), F = L('خطأ ✘', 'False ✘');
  return { qtype: 'tf', d: d || 1, q: L('صح أم خطأ؟\n', 'True or false?\n') + statement,
    m: { options: [T, F], correctOptionIndex: truth ? 0 : 1, optionNotes: truth ? [null, noteIfWrong] : [noteIfWrong, null] }, e };
}
/* pairs: [[left, right], ...] — exactly 4 with unique sides. options = right column in the order of the left column. */
function match(lang, title, pairs, e, d) {
  if (!pairs || pairs.length !== 4) return null;
  const left = pairs.map(p => p[0]), right = pairs.map(p => p[1]);
  if (new Set(left).size !== 4 || new Set(right).size !== 4) return null;
  const L = X(lang);
  return { qtype: 'match', d: d || 2, q: title, pairs: left, m: { options: right, correctOptionIndex: 0, optionNotes: [null, null, null, null] },
    e: e || L('التوصيل الصحيح: ', 'Correct links: ') + pairs.map(p => p[0] + ' ↔ ' + p[1]).join(L(' ، ', ', ')) };
}
function pick4(r, list, key) {
  const out = [], seen = new Set();
  for (const it of r.shuffle(list.slice())) { const k = key ? key(it) : JSON.stringify(it); if (seen.has(k)) continue; seen.add(k); out.push(it); if (out.length === 4) break; }
  return out.length === 4 ? out : null;
}

/* ============================== Math ============================== */
const M = {};
function noCarrySum(a, b) { let out = 0, p = 1; while (a || b) { out += ((a % 10 + b % 10) % 10) * p; a = Math.floor(a / 10); b = Math.floor(b / 10); p *= 10; } return out; }
function digitDiff(a, b) { let out = 0, p = 1; while (a || b) { out += Math.abs(a % 10 - b % 10) * p; a = Math.floor(a / 10); b = Math.floor(b / 10); p *= 10; } return out; }

M.p_add_sub = (r, lang) => {
  const L = X(lang), d = r.pick([1, 2, 2, 3]);
  const lo = [10, 100, 1000][d - 1], hi = [99, 999, 9999][d - 1];
  let a = r.int(lo, hi), b = r.int(lo, hi);
  if (r.chance(0.5)) {
    const c = a + b;
    const m = mcq(r, c, [[noCarrySum(a, b), L('نسيت «الحمل» عندما زاد مجموع منزلة عن 9.', 'You forgot to carry when a column added up to more than 9.')],
      [c + 10, L('حملت رقماً زائداً إلى منزلة العشرات.', 'You carried one too many into the tens.')], [Math.abs(a - b), L('هذا ناتج الطرح، والمطلوب الجمع.', 'That is the difference; the question asks for the sum.')]], null, opt(lang, { near: nearInt(c, 9) }));
    return { tag: 'p_add_sub', d, q: calc(lang) + '`' + a + ' + ' + b + '`', m, e: a + ' + ' + b + ' = ' + c };
  }
  if (a < b) [a, b] = [b, a]; if (a === b) return null;
  const c = a - b, dd = digitDiff(a, b);
  const m = mcq(r, c, [[dd, L('طرحت الرقم الأصغر من الأكبر في كل منزلة بدل أن «تستلف».', 'You subtracted the smaller digit from the bigger one in each column instead of borrowing.')],
    [c + 10, L('استلفت من منزلة العشرات ولم تنقصها.', 'You borrowed from the tens but did not reduce them.')], [a + b, L('هذا ناتج الجمع، والمطلوب الطرح.', 'That is the sum; the question asks for the difference.')]], null, opt(lang, { near: nearInt(c, 9) }));
  return { tag: 'p_add_sub', d, q: calc(lang) + '`' + a + ' − ' + b + '`', m, e: a + ' − ' + b + ' = ' + c };
};

M.p_mul = (r, lang) => {
  const L = X(lang), d = r.pick([1, 1, 2, 3]);
  let a, b;
  if (d === 1) { a = r.int(2, 10); b = r.int(2, 10); } else if (d === 2) { a = r.int(11, 49); b = r.int(2, 9); } else { a = r.int(11, 29); b = r.int(11, 19); }
  const c = a * b;
  const m = mcq(r, c, [[a * (b - 1), L('ضربت في عدد أقل بواحد — راجع جدول الضرب.', 'You multiplied by one less — check your times table.')],
    [a * (b + 1), L('ضربت في عدد أكبر بواحد.', 'You multiplied by one more.')], [a + b, L('هذا ناتج الجمع وليس الضرب.', 'That is the sum, not the product.')]], null, opt(lang, { near: nearInt(c, 6) }));
  return { tag: 'p_mul', d, q: calc(lang) + '`' + a + ' × ' + b + '`', m, e: a + ' × ' + b + ' = ' + c };
};

M.p_div = (r, lang) => {
  const L = X(lang), d = r.pick([1, 2, 2, 3]);
  const b = d === 1 ? r.int(2, 9) : d === 2 ? r.int(3, 12) : r.int(11, 25), q = d === 1 ? r.int(2, 10) : d === 2 ? r.int(6, 20) : r.int(10, 40), a = b * q;
  const m = mcq(r, q, [[q + 1, L('تحقق بالضرب: ' + (q + 1) + ' × ' + b + ' = ' + (q + 1) * b + ' وليس ' + a + '.', 'Check by multiplying: ' + (q + 1) + ' × ' + b + ' = ' + (q + 1) * b + ', not ' + a + '.')],
    [q - 1, L('تحقق بالضرب: ' + (q - 1) + ' × ' + b + ' = ' + (q - 1) * b + ' وليس ' + a + '.', 'Check by multiplying: ' + (q - 1) + ' × ' + b + ' = ' + (q - 1) * b + ', not ' + a + '.')],
    [a - b, L('طرحت المقسوم عليه مرة واحدة فقط بدل القسمة.', 'You subtracted the divisor once instead of dividing.')]], null, opt(lang, { near: nearInt(q, 4) }));
  return { tag: 'p_div', d, q: calc(lang) + '`' + a + ' ÷ ' + b + '`', m, e: a + ' ÷ ' + b + ' = ' + q + L(' لأن ', ' because ') + q + ' × ' + b + ' = ' + a };
};

const PLACES = { ar: ['الآحاد', 'العشرات', 'المئات', 'الألوف', 'عشرات الألوف'], en: ['ones', 'tens', 'hundreds', 'thousands', 'ten thousands'] };
M.p_place_value = (r, lang) => {
  const L = X(lang), len = r.pick([4, 4, 5]), digits = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, len);
  const n = +digits.join(''), pos = r.int(1, len - 1), dig = digits[len - 1 - pos], val = dig * Math.pow(10, pos);
  const fmt = v => v.toLocaleString('en-US');
  if (r.chance(0.3)) {
    const place = r.int(0, len - 1), truth = r.chance(0.5), shown = truth ? place : (place + r.int(1, len - 1)) % len, dg = digits[len - 1 - place];
    return Object.assign(tf(lang, L('في العدد ' + fmt(n) + ' الرقم ' + dg + ' في منزلة ' + PLACES.ar[shown] + '.', 'In ' + fmt(n) + ' the digit ' + dg + ' is in the ' + PLACES.en[shown] + ' place.'), truth,
      L('الرقم ' + dg + ' في منزلة ' + PLACES.ar[place] + '. عدّ المنازل من اليمين: آحاد، عشرات، مئات…', 'The digit ' + dg + ' is in the ' + PLACES.en[place] + ' place. Count places from the right: ones, tens, hundreds…'),
      L('الرقم ' + dg + ' في منزلة ' + PLACES.ar[place] + '.', 'The digit ' + dg + ' is in the ' + PLACES.en[place] + ' place.')), { tag: 'p_place_value' });
  }
  const m = mcq(r, val, [[dig, L('هذا الرقم نفسه وليس قيمته المكانية.', 'That is the digit itself, not its place value.')], [val * 10, L('عددت منزلة زائدة.', 'You counted one place too many.')], [val / 10, L('عددت منزلة أقل.', 'You counted one place too few.')]], fmt);
  return { tag: 'p_place_value', d: pos >= 3 ? 2 : 1, q: L('ما القيمة المكانية للرقم ' + dig + ' في العدد ' + fmt(n) + '؟', 'What is the value of the digit ' + dig + ' in ' + fmt(n) + '?'), m,
    e: L('الرقم ' + dig + ' في منزلة ' + PLACES.ar[pos] + ' فقيمته ' + fmt(val) + '.', 'The ' + dig + ' is in the ' + PLACES.en[pos] + ' place, so it is worth ' + fmt(val) + '.') };
};

M.p_fractions = (r, lang) => {
  const L = X(lang), kind = r.pick(['add', 'add', 'of', 'cmp']);
  if (kind === 'add') {
    const n = r.int(3, 12), a = r.int(1, n - 2), b = r.int(1, n - 1 - a), c = new Frac(a + b, n);
    const m = mcq(r, c, [[new Frac(a + b, 2 * n), L('لا نجمع المقامين؛ المقام يبقى ' + n + '.', 'Do not add the denominators; the denominator stays ' + n + '.')],
      [new Frac(a * b, n), L('ضربت البسطين بدل جمعهما.', 'You multiplied the numerators instead of adding them.')], [new Frac(a + b + 1, n), L('خطأ في جمع البسطين.', 'Slip when adding the numerators.')]], null, opt(lang, { near: () => new Frac(r.int(1, n), n) }));
    return { tag: 'p_fractions', d: 1, q: calc(lang) + '`' + a + '/' + n + ' + ' + b + '/' + n + '`', m, e: a + '/' + n + ' + ' + b + '/' + n + ' = ' + (a + b) + '/' + n + (c.d !== n ? ' = ' + c : '') };
  }
  if (kind === 'of') {
    const den = r.pick([2, 3, 4, 5, 10]), nu = r.int(1, den - 1), k = r.int(2, 12), N = den * k, c = nu * k;
    const m = mcq(r, c, [[k, L('قسمت على المقام فقط ونسيت الضرب في البسط.', 'You divided by the denominator but forgot to multiply by the numerator.')], [N * nu, L('ضربت في البسط ونسيت القسمة على المقام.', 'You multiplied by the numerator but forgot to divide by the denominator.')], [N - nu, L('طرحت البسط من العدد.', 'You subtracted the numerator from the number.')]], null, opt(lang, { near: nearInt(c, 4) }));
    return { tag: 'p_fractions', d: 2, q: L('ما قيمة ' + nu + '/' + den + ' من ' + N + '؟', 'What is ' + nu + '/' + den + ' of ' + N + '?'), m, e: N + ' ÷ ' + den + ' = ' + k + L(' ، ثم ', ', then ') + k + ' × ' + nu + ' = ' + c };
  }
  const n = r.int(5, 12), xs = r.shuffle(Array.from({ length: n - 1 }, (_, i) => i + 1)).slice(0, 4), big = Math.max.apply(null, xs);
  const m = mcq(r, big + '/' + n, xs.filter(x => x !== big).map(x => [x + '/' + n, L('عندما يتساوى المقام، الكسر الأكبر هو صاحب البسط الأكبر.', 'With equal denominators, the bigger fraction has the bigger numerator.')]), x => x);
  return { tag: 'p_fractions', d: 1, q: L('أي الكسور التالية هو الأكبر؟', 'Which fraction is the largest?'), m, e: L('المقامات متساوية، فنقارن البسوط: ', 'The denominators are equal, so compare numerators: ') + big + '/' + n };
};

M.p_decimals = (r, lang) => {
  const L = X(lang), kind = r.pick(['add', 'add', 'sub', 'cmp']), f = x => String(+x.toFixed(2));
  if (kind === 'cmp') {
    const a = r.int(1, 9), b = r.int(1, 9), set = [a / 10, a / 10 + b / 100, a / 100 + b / 1000, b / 100].map(x => +x.toFixed(3));
    if (new Set(set).size < 4) return null;
    const best = Math.max.apply(null, set);
    const m = mcq(r, String(best), set.filter(x => x !== best).map(x => [String(x), L('قارن منزلة الأعشار أولاً، ثم الأجزاء من المئة — طول العدد لا يعني أنه أكبر.', 'Compare the tenths first, then the hundredths — more digits does not mean bigger.')]), x => x);
    return { tag: 'p_decimals', d: 3, q: L('أي الأعداد التالية هو الأكبر؟', 'Which number is the largest?'), m, e: L('الأكبر هو ', 'The largest is ') + best };
  }
  const a = r.int(11, 99) / 10, b = r.int(11, 99) / (r.chance(0.5) ? 10 : 100);
  if (kind === 'sub' && a <= b) return null;
  const c = kind === 'add' ? a + b : a - b;
  const wrongAlign = kind === 'add' ? (Math.round(a * 10) + Math.round(b * 100)) / 100 : null;
  const m = mcq(r, +c.toFixed(2), [[wrongAlign != null && Math.abs(wrongAlign - c) > 1e-9 ? wrongAlign : c + 1, L('لم ترتّب العلامة العشرية تحت بعضها.', 'You did not line up the decimal points.')], [+(c + 0.1).toFixed(2), L('خطأ في منزلة الأعشار.', 'Slip in the tenths.')], [+(c - 0.01).toFixed(2), L('خطأ في منزلة الأجزاء من المئة.', 'Slip in the hundredths.')]], f, opt(lang));
  return { tag: 'p_decimals', d: 2, q: calc(lang) + '`' + f(a) + (kind === 'add' ? ' + ' : ' − ') + f(b) + '`', m, e: f(a) + (kind === 'add' ? ' + ' : ' − ') + f(b) + ' = ' + f(c) };
};

M.p_geometry = (r, lang) => {
  const L = X(lang), sq = r.chance(0.35), l = r.int(3, 20), w = sq ? l : r.int(2, l - 1), ask = r.pick(['p', 'a']), unit = 'cm';
  if (!sq && w === l) return null;
  const P = 2 * (l + w), A = l * w, c = ask === 'p' ? P : A;
  const shape = sq ? L('مربع طول ضلعه ' + l + ' ' + unit, 'A square has side ' + l + ' ' + unit) : L('مستطيل طوله ' + l + ' ' + unit + ' وعرضه ' + w + ' ' + unit, 'A rectangle is ' + l + ' ' + unit + ' long and ' + w + ' ' + unit + ' wide');
  const m = mcq(r, c, [[ask === 'p' ? A : P, ask === 'p' ? L('هذه المساحة، والمطلوب المحيط.', 'That is the area; the question asks for the perimeter.') : L('هذا المحيط، والمطلوب المساحة.', 'That is the perimeter; the question asks for the area.')],
    [l + w, L('جمعت ضلعين فقط؛ المحيط مجموع الأضلاع الأربعة.', 'You added only two sides; the perimeter is all four sides.')], [ask === 'p' ? 4 * l + (sq ? 1 : 0) : 2 * l * w, L('راجع القانون: ', 'Check the formula: ') + (ask === 'p' ? L('المحيط = 2 × (الطول + العرض).', 'P = 2 × (length + width).') : L('المساحة = الطول × العرض.', 'A = length × width.'))]], null, opt(lang, { near: nearInt(c, 5) }));
  return { tag: 'p_geometry', d: ask === 'a' ? 2 : 1, q: shape + L('. ما ' + (ask === 'p' ? 'محيطه' : 'مساحته') + '؟', '. What is its ' + (ask === 'p' ? 'perimeter' : 'area') + '?'), m,
    e: ask === 'p' ? '2 × (' + l + ' + ' + w + ') = ' + P + ' cm' : l + ' × ' + w + ' = ' + A + ' cm²' };
};

M.p_time = (r, lang) => {
  const L = X(lang), kind = r.pick(['h2m', 'm2s', 'end', 'end']);
  if (kind === 'h2m') {
    const h = r.int(2, 9), c = h * 60;
    const m = mcq(r, c, [[h * 100, L('الساعة 60 دقيقة وليست 100.', 'An hour has 60 minutes, not 100.')], [h * 24, L('24 هو عدد ساعات اليوم.', '24 is the number of hours in a day.')], [h + 60, L('نضرب في 60 ولا نجمع.', 'Multiply by 60, don\'t add.')]], null, opt(lang));
    return { tag: 'p_time', d: 1, q: L('كم دقيقة في ' + h + ' ساعات؟', 'How many minutes are there in ' + h + ' hours?'), m, e: h + ' × 60 = ' + c };
  }
  if (kind === 'm2s') {
    const mn = r.int(2, 9), c = mn * 60;
    const m = mcq(r, c, [[mn * 100, L('الدقيقة 60 ثانية وليست 100.', 'A minute has 60 seconds, not 100.')], [mn * 10, L('نضرب في 60 وليس 10.', 'Multiply by 60, not 10.')], [mn + 60, L('نضرب في 60 ولا نجمع.', 'Multiply by 60, don\'t add.')]], null, opt(lang));
    return { tag: 'p_time', d: 1, q: L('كم ثانية في ' + mn + ' دقائق؟', 'How many seconds are there in ' + mn + ' minutes?'), m, e: mn + ' × 60 = ' + c };
  }
  const h = r.int(1, 10), mi = r.pick([0, 10, 15, 20, 30, 40, 45]), dur = r.pick([25, 35, 40, 45, 50, 55]);
  const tot = h * 60 + mi + dur, eh = Math.floor(tot / 60), em = tot % 60, fmt = (H, Mn) => H + ':' + (Mn < 10 ? '0' : '') + Mn;
  const raw = mi + dur;   // "minutes over 60" mistake
  const m = mcq(r, fmt(eh, em), [[fmt(h, raw), L('الدقائق لا تتجاوز 59؛ كل 60 دقيقة = ساعة.', 'Minutes never pass 59; every 60 minutes make an hour.')], [fmt(eh + 1, em), L('أضفت ساعة زائدة.', 'You added an extra hour.')], [fmt(eh, (em + 10) % 60), L('خطأ في جمع الدقائق.', 'Slip when adding the minutes.')]], x => x);
  if (!m) return null;
  return { tag: 'p_time', d: 2, q: L('انطلق الصاروخ الساعة ' + fmt(h, mi) + ' واستغرقت الرحلة ' + dur + ' دقيقة. متى وصل؟', 'The rocket left at ' + fmt(h, mi) + ' and the trip took ' + dur + ' minutes. When did it arrive?'), m,
    e: fmt(h, mi) + ' + ' + dur + L(' دقيقة = ', ' min = ') + fmt(eh, em) };
};

M.p_order_ops = (r, lang) => {
  const L = X(lang), a = r.int(2, 20), b = r.int(2, 9), c = r.int(2, 9), kind = r.pick(['a+bc', '(a+b)c', 'ab-c']);
  let ex, val, ltr;
  if (kind === 'a+bc') { ex = a + ' + ' + b + ' × ' + c; val = a + b * c; ltr = (a + b) * c; }
  else if (kind === '(a+b)c') { ex = '(' + a + ' + ' + b + ') × ' + c; val = (a + b) * c; ltr = a + b * c; }
  else { ex = a + ' × ' + b + ' − ' + c; val = a * b - c; ltr = a * (b - c); }
  const m = mcq(r, val, [[ltr, kind === '(a+b)c' ? L('الأقواس أولاً!', 'Brackets first!') : L('الضرب قبل الجمع والطرح.', 'Multiply before adding or subtracting.')], [val + c, FILL[lang]], [a + b + c, L('جمعت كل الأعداد وتجاهلت الضرب.', 'You added everything and ignored the multiplication.')]], null, opt(lang, { near: nearInt(val, 5) }));
  return { tag: 'p_order_ops', d: kind === 'ab-c' ? 2 : 2, q: calc(lang) + '`' + ex + '`', m, e: ex + ' = ' + val };
};

function gcd(a, b) { while (b) [a, b] = [b, a % b]; return a; }
M.p_factors = (r, lang) => {
  const L = X(lang), a = r.int(4, 18), b = r.int(4, 18); if (a === b) return null;
  const g = gcd(a, b), l = a * b / g;
  if (r.chance(0.5)) {
    if (l === a * b) return null;
    const m = mcq(r, l, [[a * b, L('حاصل الضرب مضاعف مشترك لكنه ليس الأصغر.', 'The product is a common multiple, but not the smallest.')], [g, L('هذا العامل المشترك الأكبر وليس المضاعف.', 'That is the greatest common factor, not the multiple.')], [a + b, L('المضاعف لا يُحسب بالجمع.', 'A multiple is not found by adding.')]], null, opt(lang, { near: nearInt(l, 6) }));
    return { tag: 'p_factors', d: 2, q: L('ما المضاعف المشترك الأصغر للعددين ' + a + ' و ' + b + '؟', 'What is the lowest common multiple of ' + a + ' and ' + b + '?'), m, e: L('مضاعفات مشتركة: ', 'Common multiples: ') + l + ', ' + 2 * l + '… → ' + l };
  }
  if (g === 1) return null;
  const m = mcq(r, g, [[l, L('هذا المضاعف المشترك الأصغر وليس العامل.', 'That is the lowest common multiple, not the factor.')], [1, L('1 عامل مشترك لكنه ليس الأكبر.', '1 is a common factor, but not the greatest.')], [Math.abs(a - b) === g ? g * 2 : Math.abs(a - b), L('الفرق بين العددين ليس عاملهما المشترك.', 'The difference between the numbers is not their common factor.')]], null, opt(lang, { near: nearInt(g, 3) }));
  return { tag: 'p_factors', d: 2, q: L('ما العامل المشترك الأكبر للعددين ' + a + ' و ' + b + '؟', 'What is the greatest common factor of ' + a + ' and ' + b + '?'), m, e: L('أكبر عدد يقسم ', 'The largest number dividing ') + a + L(' و ', ' and ') + b + L(' هو ', ' is ') + g };
};

/* matching: times tables (primary 4–5) */
M.p_mul_match = (r, lang) => {
  const L = X(lang), set = pick4(r, Array.from({ length: 60 }, () => [r.int(2, 10), r.int(2, 10)]), p => p[0] * p[1]);
  if (!set) return null;
  return Object.assign(match(lang, L('صِل كل عملية بناتجها:', 'Match each multiplication to its answer:'), set.map(([a, b]) => ['`' + a + ' × ' + b + '`', String(a * b)]), null, 1), { tag: 'p_mul' });
};

/* ============================== Science (curated, true facts) ============================== */
/* [tag, d, qAr, qEn, [ansAr, ansEn], [[wAr, wEn, noteAr, noteEn] ×3], explanationAr, explanationEn] */
const SCI = [
  ['p_living', 1, 'أي مما يلي كائن حي؟', 'Which of these is a living thing?', ['الشجرة', 'A tree'], [['الحجر', 'A stone', 'الحجر لا يتنفس ولا ينمو.', 'A stone does not breathe or grow.'], ['السحابة', 'A cloud', 'السحابة بخار ماء وليست كائناً حياً.', 'A cloud is water vapour, not alive.'], ['الكرسي', 'A chair', 'الكرسي مصنوع ولا ينمو.', 'A chair is made by people and does not grow.']], 'الشجرة تتنفس وتتغذى وتنمو وتتكاثر.', 'A tree breathes, feeds, grows and reproduces.'],
  ['p_living', 1, 'إلى أي مجموعة ينتمي الحوت؟', 'Which group does the whale belong to?', ['الثدييات', 'Mammals'], [['الأسماك', 'Fish', 'الحوت يتنفس الهواء برئتين ويُرضع صغاره، فهو ليس سمكة.', 'Whales breathe air with lungs and feed their young milk, so they are not fish.'], ['الزواحف', 'Reptiles', 'الزواحف لها حراشف وتضع بيضاً غالباً.', 'Reptiles have scales and mostly lay eggs.'], ['الطيور', 'Birds', 'الطيور لها ريش.', 'Birds have feathers.']], 'الحوت من الثدييات: يتنفس بالرئتين ويرضع صغاره.', 'The whale is a mammal: it breathes with lungs and feeds its young milk.'],
  ['p_living', 1, 'أي حيوان يغطي جسمه الريش؟', 'Which animal has feathers?', ['الحمامة', 'A pigeon'], [['القطة', 'A cat', 'القطة يغطيها الفرو.', 'A cat has fur.'], ['السمكة', 'A fish', 'السمكة لها قشور.', 'A fish has scales.'], ['الضفدع', 'A frog', 'جلد الضفدع رطب وأملس.', 'A frog has smooth, moist skin.']], 'الطيور هي الحيوانات الوحيدة التي لها ريش.', 'Birds are the only animals with feathers.'],
  ['p_living', 2, 'الحيوان الذي يعيش في الماء وهو صغير ثم على اليابسة عندما يكبر هو:', 'An animal that lives in water when young and on land when grown is:', ['الضفدع', 'A frog'], [['التمساح', 'A crocodile', 'التمساح من الزواحف.', 'A crocodile is a reptile.'], ['البطة', 'A duck', 'البطة طائر.', 'A duck is a bird.'], ['الدلفين', 'A dolphin', 'الدلفين ثديي يعيش في الماء دائماً.', 'A dolphin is a mammal that always lives in water.']], 'الضفدع من البرمائيات: يبدأ شرغوفاً في الماء.', 'The frog is an amphibian: it starts life as a tadpole in water.'],
  ['p_living', 2, 'كم عدد أرجل الحشرة؟', 'How many legs does an insect have?', ['6', '6'], [['8', '8', 'العنكبوت له 8 أرجل وهو ليس حشرة.', 'Spiders have 8 legs and are not insects.'], ['4', '4', 'الحشرات لها 3 أزواج من الأرجل.', 'Insects have 3 pairs of legs.'], ['10', '10', 'هذا عدد أرجل السلطعون.', 'That is how many legs a crab has.']], 'للحشرة 6 أرجل وجسم من 3 أجزاء.', 'An insect has 6 legs and a body in 3 parts.'],
  ['p_plants', 1, 'ما الجزء الذي يمتص الماء من التربة؟', 'Which part of a plant takes in water from the soil?', ['الجذر', 'The root'], [['الورقة', 'The leaf', 'الورقة تصنع الغذاء.', 'The leaf makes food.'], ['الزهرة', 'The flower', 'الزهرة تكوّن البذور.', 'The flower makes seeds.'], ['الثمرة', 'The fruit', 'الثمرة تحمي البذور.', 'The fruit protects the seeds.']], 'الجذر يثبت النبات ويمتص الماء والأملاح.', 'The root holds the plant and takes in water and minerals.'],
  ['p_plants', 1, 'أين يصنع النبات غذاءه؟', 'Where does a plant make its food?', ['في الأوراق', 'In the leaves'], [['في الجذور', 'In the roots', 'الجذور تمتص الماء.', 'Roots take in water.'], ['في التربة', 'In the soil', 'النبات لا يأخذ غذاءه جاهزاً من التربة.', 'Plants do not take ready food from the soil.'], ['في البذور', 'In the seeds', 'البذرة تخزن الغذاء ولا تصنعه.', 'Seeds store food; they do not make it.']], 'الورقة الخضراء تصنع الغذاء بضوء الشمس.', 'Green leaves make food using sunlight.'],
  ['p_plants', 2, 'ماذا يحتاج النبات ليصنع غذاءه؟', 'What does a plant need to make its food?', ['ضوء الشمس والماء وثاني أكسيد الكربون', 'Sunlight, water and carbon dioxide'], [['الظلام والملح', 'Darkness and salt', 'النبات يحتاج الضوء لا الظلام.', 'Plants need light, not darkness.'], ['اللحم والماء', 'Meat and water', 'النبات لا يأكل اللحم.', 'Plants do not eat meat.'], ['الأكسجين فقط', 'Only oxygen', 'الأكسجين يخرج من النبات أثناء صنع الغذاء.', 'Oxygen is given out while making food.']], 'البناء الضوئي يحتاج الضوء والماء وثاني أكسيد الكربون.', 'Photosynthesis needs light, water and carbon dioxide.'],
  ['p_matter', 1, 'الثلج عندما يسخن يتحول إلى:', 'When ice is heated it turns into:', ['ماء سائل', 'Liquid water'], [['حجر', 'Stone', 'الثلج ماء متجمد.', 'Ice is frozen water.'], ['رمل', 'Sand', 'الرمل مادة مختلفة.', 'Sand is a different material.'], ['ملح', 'Salt', 'الملح مادة مختلفة.', 'Salt is a different material.']], 'التسخين يحوّل الصلب إلى سائل (انصهار).', 'Heating turns a solid into a liquid (melting).'],
  ['p_matter', 1, 'أي مما يلي غاز؟', 'Which of these is a gas?', ['بخار الماء', 'Water vapour'], [['الحليب', 'Milk', 'الحليب سائل.', 'Milk is a liquid.'], ['الخشب', 'Wood', 'الخشب صلب.', 'Wood is a solid.'], ['الزيت', 'Oil', 'الزيت سائل.', 'Oil is a liquid.']], 'بخار الماء هو الماء في حالته الغازية.', 'Water vapour is water as a gas.'],
  ['p_matter', 2, 'تحوّل الماء إلى بخار يسمى:', 'Water turning into vapour is called:', ['التبخر', 'Evaporation'], [['التجمد', 'Freezing', 'التجمد تحول السائل إلى صلب.', 'Freezing is liquid to solid.'], ['الانصهار', 'Melting', 'الانصهار تحول الصلب إلى سائل.', 'Melting is solid to liquid.'], ['التكثف', 'Condensation', 'التكثف تحول البخار إلى سائل.', 'Condensation is vapour to liquid.']], 'السائل يتحول لغاز بالتسخين: تبخر.', 'A liquid turns into a gas when heated: evaporation.'],
  ['p_matter', 2, 'المادة التي لها شكل ثابت وحجم ثابت هي المادة:', 'Matter with a fixed shape and a fixed volume is a:', ['الصلبة', 'Solid'], [['السائلة', 'Liquid', 'السائل يأخذ شكل الإناء.', 'A liquid takes the shape of its container.'], ['الغازية', 'Gas', 'الغاز ينتشر ليملأ المكان.', 'A gas spreads to fill the space.'], ['كل المواد', 'All matter', 'السوائل والغازات ليس لها شكل ثابت.', 'Liquids and gases have no fixed shape.']], 'الصلب له شكل وحجم ثابتان.', 'A solid keeps its shape and volume.'],
  ['p_body', 1, 'ما العضو الذي يضخ الدم في الجسم؟', 'Which organ pumps blood around the body?', ['القلب', 'The heart'], [['الرئتان', 'The lungs', 'الرئتان للتنفس.', 'The lungs are for breathing.'], ['المعدة', 'The stomach', 'المعدة لهضم الطعام.', 'The stomach digests food.'], ['المخ', 'The brain', 'المخ يتحكم في الجسم.', 'The brain controls the body.']], 'القلب عضلة تضخ الدم.', 'The heart is a muscle that pumps blood.'],
  ['p_body', 1, 'بأي حاسة نتذوق الطعام؟', 'Which sense do we use to taste food?', ['اللسان (التذوق)', 'The tongue (taste)'], [['الأذن (السمع)', 'The ear (hearing)', 'الأذن للسمع.', 'The ear is for hearing.'], ['العين (البصر)', 'The eye (sight)', 'العين للرؤية.', 'The eye is for seeing.'], ['الجلد (اللمس)', 'The skin (touch)', 'الجلد للإحساس باللمس.', 'The skin senses touch.']], 'اللسان عضو التذوق.', 'The tongue is the organ of taste.'],
  ['p_body', 2, 'أي غاز نأخذه من الهواء عند التنفس؟', 'Which gas do we take from the air when we breathe in?', ['الأكسجين', 'Oxygen'], [['ثاني أكسيد الكربون', 'Carbon dioxide', 'هذا الغاز نخرجه في الزفير.', 'We breathe this gas out.'], ['الهيليوم', 'Helium', 'الهيليوم لا يحتاجه الجسم.', 'The body does not need helium.'], ['بخار الماء', 'Water vapour', 'الجسم يحتاج الأكسجين للتنفس.', 'The body needs oxygen for breathing.']], 'نأخذ الأكسجين في الشهيق ونخرج ثاني أكسيد الكربون في الزفير.', 'We breathe in oxygen and breathe out carbon dioxide.'],
  ['p_solar', 1, 'ما أقرب كوكب إلى الشمس؟', 'Which planet is closest to the Sun?', ['عطارد', 'Mercury'], [['الأرض', 'Earth', 'الأرض الكوكب الثالث.', 'Earth is the third planet.'], ['المريخ', 'Mars', 'المريخ الرابع.', 'Mars is the fourth.'], ['نبتون', 'Neptune', 'نبتون الأبعد.', 'Neptune is the farthest.']], 'الترتيب يبدأ بعطارد ثم الزهرة ثم الأرض.', 'The order starts Mercury, Venus, Earth.'],
  ['p_solar', 1, 'ما أكبر كوكب في المجموعة الشمسية؟', 'Which is the largest planet in the Solar System?', ['المشتري', 'Jupiter'], [['الأرض', 'Earth', 'الأرض أصغر من المشتري بكثير.', 'Earth is much smaller than Jupiter.'], ['المريخ', 'Mars', 'المريخ كوكب صغير.', 'Mars is a small planet.'], ['عطارد', 'Mercury', 'عطارد أصغر الكواكب.', 'Mercury is the smallest planet.']], 'المشتري عملاق غازي هو الأكبر.', 'Jupiter, a gas giant, is the largest.'],
  ['p_solar', 1, 'الشمس هي:', 'The Sun is:', ['نجم', 'A star'], [['كوكب', 'A planet', 'الشمس تشع ضوءها بنفسها فهي نجم.', 'The Sun makes its own light, so it is a star.'], ['قمر', 'A moon', 'القمر يدور حول كوكب.', 'A moon orbits a planet.'], ['مذنب', 'A comet', 'المذنب كتلة جليد وغبار.', 'A comet is a lump of ice and dust.']], 'الشمس نجم قريب منا.', 'The Sun is our nearest star.'],
  ['p_solar', 2, 'أي كوكب يُعرف بالكوكب الأحمر؟', 'Which planet is called the Red Planet?', ['المريخ', 'Mars'], [['المشتري', 'Jupiter', 'المشتري برتقالي مخطط.', 'Jupiter is striped orange.'], ['الزهرة', 'Venus', 'الزهرة مغطاة بسحب صفراء.', 'Venus is covered in yellowish clouds.'], ['زحل', 'Saturn', 'زحل مشهور بحلقاته.', 'Saturn is famous for its rings.']], 'تربة المريخ فيها أكسيد الحديد (صدأ) فتبدو حمراء.', 'Mars soil contains iron oxide (rust), so it looks red.'],
  ['p_solar', 2, 'كم عدد كواكب المجموعة الشمسية؟', 'How many planets are in the Solar System?', ['8', '8'], [['9', '9', 'بلوتو صُنّف كوكباً قزماً منذ 2006.', 'Pluto has been a dwarf planet since 2006.'], ['7', '7', 'عُدّ مرة أخرى: عطارد حتى نبتون.', 'Count again: Mercury to Neptune.'], ['10', '10', 'العدد أقل من ذلك.', 'There are fewer than that.']], 'ثمانية كواكب من عطارد إلى نبتون.', 'Eight planets, from Mercury to Neptune.'],
  ['p_solar', 3, 'أي كوكب مشهور بحلقاته الجميلة؟', 'Which planet is famous for its beautiful rings?', ['زحل', 'Saturn'], [['المريخ', 'Mars', 'المريخ ليس له حلقات.', 'Mars has no rings.'], ['عطارد', 'Mercury', 'عطارد ليس له حلقات.', 'Mercury has no rings.'], ['الأرض', 'Earth', 'الأرض ليس لها حلقات.', 'Earth has no rings.']], 'حلقات زحل من الجليد والصخور.', 'Saturn\'s rings are made of ice and rock.'],
  ['p_earth_moon', 1, 'ما سبب حدوث الليل والنهار؟', 'What causes day and night?', ['دوران الأرض حول نفسها', 'Earth spinning on its axis'], [['دوران الأرض حول الشمس', 'Earth going around the Sun', 'هذا يسبب السنة والفصول.', 'That causes the year and seasons.'], ['دوران الشمس حول الأرض', 'The Sun going around Earth', 'الأرض هي التي تدور حول الشمس.', 'Earth goes around the Sun, not the reverse.'], ['حركة السحب', 'Clouds moving', 'السحب لا تسبب الليل.', 'Clouds do not cause night.']], 'الأرض تدور حول نفسها كل 24 ساعة.', 'Earth spins once every 24 hours.'],
  ['p_earth_moon', 2, 'كم يومًا تحتاج الأرض تقريباً لتدور حول الشمس دورة كاملة؟', 'About how many days does Earth take to go once around the Sun?', ['365 يوماً', '365 days'], [['30 يوماً', '30 days', 'هذه تقريباً دورة القمر حول الأرض.', 'That is roughly the Moon\'s trip around Earth.'], ['24 يوماً', '24 days', '24 عدد ساعات اليوم.', '24 is the number of hours in a day.'], ['7 أيام', '7 days', 'هذا أسبوع.', 'That is one week.']], 'السنة ≈ 365 يوماً.', 'A year ≈ 365 days.'],
  ['p_earth_moon', 2, 'لماذا نرى القمر مضيئاً؟', 'Why does the Moon look bright?', ['لأنه يعكس ضوء الشمس', 'It reflects sunlight'], [['لأنه نجم يشع الضوء', 'It is a star that shines', 'القمر ليس نجماً.', 'The Moon is not a star.'], ['لأن عليه مصابيح', 'It has lamps on it', 'لا توجد مصابيح على القمر.', 'There are no lamps on the Moon.'], ['لأنه مصنوع من النار', 'It is made of fire', 'القمر صخري بارد.', 'The Moon is cold rock.']], 'القمر يعكس ضوء الشمس.', 'The Moon reflects the Sun\'s light.'],
  ['p_earth_moon', 3, 'أول إنسان مشى على القمر كان عام:', 'The first person walked on the Moon in:', ['1969', '1969'], [['1957', '1957', 'عام 1957 أُطلق أول قمر صناعي (سبوتنيك).', 'In 1957 the first satellite (Sputnik) was launched.'], ['1990', '1990', 'هذا عام إطلاق تلسكوب هابل.', 'That is when the Hubble telescope was launched.'], ['2001', '2001', 'الهبوط على القمر كان قبل ذلك بكثير.', 'The Moon landing was much earlier.']], 'نيل أرمسترونج مشى على القمر في مهمة أبولو 11 عام 1969.', 'Neil Armstrong walked on the Moon on Apollo 11 in 1969.'],
  ['p_energy', 1, 'أي مصدر للطاقة متجدد؟', 'Which energy source is renewable?', ['الشمس', 'The Sun'], [['الفحم', 'Coal', 'الفحم ينفد ولا يتجدد.', 'Coal runs out; it is not renewable.'], ['البترول', 'Oil', 'البترول ينفد.', 'Oil runs out.'], ['الغاز الطبيعي', 'Natural gas', 'الغاز الطبيعي ينفد.', 'Natural gas runs out.']], 'الشمس والرياح والماء مصادر متجددة.', 'Sun, wind and water are renewable.'],
  ['p_energy', 2, 'المصباح الكهربي يحوّل الطاقة الكهربية إلى طاقة:', 'A light bulb changes electrical energy into:', ['ضوئية وحرارية', 'Light and heat'], [['صوتية فقط', 'Sound only', 'المصباح لا يصدر صوتاً مفيداً.', 'A bulb does not make useful sound.'], ['حركية', 'Movement', 'المصباح لا يتحرك.', 'A bulb does not move.'], ['كيميائية', 'Chemical', 'هذا يحدث في شحن البطارية.', 'That happens when charging a battery.']], 'المصباح يعطي ضوءاً وبعض الحرارة.', 'A bulb gives light and some heat.'],
  ['p_energy', 2, 'الألواح الشمسية في المركبة الفضائية تحوّل ضوء الشمس إلى:', 'Solar panels on a spacecraft turn sunlight into:', ['كهرباء', 'Electricity'], [['ماء', 'Water', 'الألواح لا تصنع الماء.', 'Panels do not make water.'], ['أكسجين', 'Oxygen', 'الأكسجين يُصنع بطرق أخرى.', 'Oxygen is made in other ways.'], ['وقود صاروخ', 'Rocket fuel', 'الألواح تعطي كهرباء فقط.', 'Panels only give electricity.']], 'الخلايا الشمسية تولد الكهرباء.', 'Solar cells make electricity.'],
  ['p_food_chain', 1, 'في السلسلة الغذائية، الكائن المنتج هو:', 'In a food chain, the producer is:', ['النبات', 'The plant'], [['الأسد', 'The lion', 'الأسد مستهلك يأكل اللحم.', 'The lion is a meat-eating consumer.'], ['الأرنب', 'The rabbit', 'الأرنب مستهلك يأكل النبات.', 'The rabbit is a plant-eating consumer.'], ['النسر', 'The eagle', 'النسر مستهلك.', 'The eagle is a consumer.']], 'النبات يصنع غذاءه بنفسه فهو المنتج.', 'Plants make their own food, so they are producers.'],
  ['p_food_chain', 2, 'أكمل السلسلة: عشب ← جراد ← ضفدع ← ؟', 'Complete the chain: grass → grasshopper → frog → ?', ['ثعبان', 'Snake'], [['عشب', 'Grass', 'العشب في بداية السلسلة.', 'Grass is at the start of the chain.'], ['جراد', 'Grasshopper', 'الجراد يأكله الضفدع.', 'The frog eats the grasshopper.'], ['شمس', 'The Sun', 'الشمس مصدر الطاقة وليست كائناً.', 'The Sun is the energy source, not a living thing.']], 'الثعبان يأكل الضفدع.', 'The snake eats the frog.'],
  ['p_food_chain', 2, 'من أين تأتي الطاقة في كل سلسلة غذائية؟', 'Where does the energy in every food chain come from?', ['الشمس', 'The Sun'], [['الماء', 'Water', 'الماء مهم لكنه ليس مصدر الطاقة.', 'Water matters, but it is not the energy source.'], ['التربة', 'Soil', 'التربة تعطي أملاحاً لا طاقة.', 'Soil gives minerals, not energy.'], ['الحيوانات', 'Animals', 'الحيوانات تأخذ الطاقة من غذائها.', 'Animals get energy from their food.']], 'النبات يأخذ الطاقة من الشمس ثم تنتقل للحيوانات.', 'Plants capture the Sun\'s energy, then it passes to animals.']
];
/* true/false: [tag, d, ar, en, truth, explanationAr, explanationEn] */
const SCI_TF = [
  ['p_solar', 1, 'الشمس كوكب.', 'The Sun is a planet.', false, 'الشمس نجم وليست كوكباً.', 'The Sun is a star, not a planet.'],
  ['p_solar', 1, 'المريخ يسمى الكوكب الأحمر.', 'Mars is called the Red Planet.', true, 'لون تربته أحمر بسبب الصدأ.', 'Its soil is red because of rust.'],
  ['p_solar', 2, 'الأرض هي الكوكب الثالث من الشمس.', 'Earth is the third planet from the Sun.', true, 'عطارد ثم الزهرة ثم الأرض.', 'Mercury, Venus, then Earth.'],
  ['p_solar', 2, 'زحل هو أقرب كوكب إلى الشمس.', 'Saturn is the closest planet to the Sun.', false, 'أقرب كوكب هو عطارد.', 'The closest planet is Mercury.'],
  ['p_earth_moon', 1, 'القمر يدور حول الأرض.', 'The Moon goes around Earth.', true, 'القمر تابع للأرض.', 'The Moon is Earth\'s satellite.'],
  ['p_earth_moon', 1, 'القمر مصدر ضوء مثل الشمس.', 'The Moon makes its own light like the Sun.', false, 'القمر يعكس ضوء الشمس.', 'The Moon reflects sunlight.'],
  ['p_earth_moon', 2, 'لا يوجد هواء نتنفسه على سطح القمر.', 'There is no air to breathe on the Moon.', true, 'لذلك يرتدي رواد الفضاء بدلات خاصة.', 'That is why astronauts wear spacesuits.'],
  ['p_living', 1, 'الخفاش طائر لأنه يطير.', 'A bat is a bird because it flies.', false, 'الخفاش ثديي يرضع صغاره.', 'A bat is a mammal that feeds its young milk.'],
  ['p_living', 1, 'السمكة تتنفس بالخياشيم.', 'A fish breathes with gills.', true, 'الخياشيم تأخذ الأكسجين من الماء.', 'Gills take oxygen from water.'],
  ['p_plants', 1, 'النبات يحتاج ضوء الشمس لينمو.', 'Plants need sunlight to grow.', true, 'الضوء ضروري لصنع الغذاء.', 'Light is needed to make food.'],
  ['p_plants', 2, 'الجذر هو الجزء الذي يصنع الغذاء في النبات.', 'The root is the part that makes food for the plant.', false, 'الورقة هي التي تصنع الغذاء.', 'The leaf makes the food.'],
  ['p_matter', 1, 'الماء يتجمد ويصبح ثلجاً عندما يبرد جداً.', 'Water freezes into ice when it gets very cold.', true, 'التبريد يحول السائل إلى صلب.', 'Cooling turns a liquid into a solid.'],
  ['p_matter', 2, 'الغاز له شكل ثابت.', 'A gas has a fixed shape.', false, 'الغاز ينتشر ويملأ أي إناء.', 'A gas spreads to fill any container.'],
  ['p_body', 1, 'الرئتان مسؤولتان عن التنفس.', 'The lungs are for breathing.', true, 'الرئتان تأخذان الأكسجين.', 'The lungs take in oxygen.'],
  ['p_body', 2, 'للإنسان سبع حواس.', 'Humans have seven senses.', false, 'الحواس خمس: البصر والسمع والشم والتذوق واللمس.', 'There are five: sight, hearing, smell, taste and touch.'],
  ['p_energy', 1, 'الرياح مصدر طاقة متجدد.', 'Wind is a renewable energy source.', true, 'الرياح لا تنفد.', 'Wind does not run out.'],
  ['p_energy', 2, 'الفحم مصدر طاقة لا ينفد أبداً.', 'Coal is an energy source that never runs out.', false, 'الفحم وقود أحفوري ينفد.', 'Coal is a fossil fuel that runs out.'],
  ['p_food_chain', 1, 'الأسد من آكلات العشب.', 'The lion is a plant-eater.', false, 'الأسد يأكل اللحم.', 'The lion eats meat.'],
  ['p_food_chain', 2, 'كل سلسلة غذائية تبدأ بنبات.', 'Every food chain starts with a plant.', true, 'النبات هو المنتج.', 'The plant is the producer.']
];
/* matching sets: [tag, d, titleAr, titleEn, [[leftAr, leftEn, rightAr, rightEn], ...], explanation optional] — any 4 rows make one question */
const SCI_MATCH = [
  ['p_living', 1, 'صِل كل حيوان بمجموعته:', 'Match each animal to its group:', [['🐬 الدلفين', '🐬 Dolphin', 'ثدييات', 'Mammal'], ['🦅 النسر', '🦅 Eagle', 'طيور', 'Bird'], ['🐊 التمساح', '🐊 Crocodile', 'زواحف', 'Reptile'], ['🐸 الضفدع', '🐸 Frog', 'برمائيات', 'Amphibian'], ['🦈 القرش', '🦈 Shark', 'أسماك', 'Fish'], ['🐝 النحلة', '🐝 Bee', 'حشرات', 'Insect']]],
  ['p_plants', 1, 'صِل كل جزء من النبات بوظيفته:', 'Match each plant part to its job:', [['الجذر', 'Root', 'يمتص الماء', 'Takes in water'], ['الساق', 'Stem', 'ينقل الماء للأوراق', 'Carries water up'], ['الورقة', 'Leaf', 'تصنع الغذاء', 'Makes food'], ['الزهرة', 'Flower', 'تكوّن البذور', 'Makes seeds']]],
  ['p_body', 1, 'صِل كل عضو بوظيفته:', 'Match each organ to its job:', [['القلب', 'Heart', 'يضخ الدم', 'Pumps blood'], ['الرئتان', 'Lungs', 'التنفس', 'Breathing'], ['المعدة', 'Stomach', 'هضم الطعام', 'Digests food'], ['المخ', 'Brain', 'يتحكم في الجسم', 'Controls the body'], ['العين', 'Eye', 'الرؤية', 'Seeing'], ['الأذن', 'Ear', 'السمع', 'Hearing']]],
  ['p_matter', 2, 'صِل كل تغير بالاسم الصحيح:', 'Match each change to its name:', [['ثلج ← ماء', 'ice → water', 'انصهار', 'Melting'], ['ماء ← بخار', 'water → vapour', 'تبخر', 'Evaporation'], ['ماء ← ثلج', 'water → ice', 'تجمد', 'Freezing'], ['بخار ← ماء', 'vapour → water', 'تكثف', 'Condensation']]],
  ['p_solar', 2, 'صِل كل جرم سماوي بوصفه:', 'Match each object to its description:', [['☀️ الشمس', '☀️ The Sun', 'نجم', 'A star'], ['🔴 المريخ', '🔴 Mars', 'الكوكب الأحمر', 'The Red Planet'], ['🪐 زحل', '🪐 Saturn', 'كوكب له حلقات واضحة', 'Planet with bright rings'], ['🌕 القمر', '🌕 The Moon', 'تابع يدور حول الأرض', 'Orbits Earth'], ['🟠 المشتري', '🟠 Jupiter', 'أكبر الكواكب', 'Largest planet'], ['🌍 الأرض', '🌍 Earth', 'الكوكب الذي نعيش عليه', 'The planet we live on']]],
  ['p_energy', 2, 'صِل كل جهاز بالطاقة التي ينتجها:', 'Match each device to the energy it gives out:', [['💡 المصباح', '💡 Lamp', 'ضوء', 'Light'], ['🔊 السماعة', '🔊 Speaker', 'صوت', 'Sound'], ['🔥 المدفأة', '🔥 Heater', 'حرارة', 'Heat'], ['🌀 المروحة', '🌀 Fan', 'حركة', 'Movement']]],
  ['p_food_chain', 2, 'صِل كل كائن بدوره في السلسلة الغذائية:', 'Match each living thing to its role:', [['🌿 العشب', '🌿 Grass', 'منتج', 'Producer'], ['🐇 الأرنب', '🐇 Rabbit', 'آكل عشب', 'Plant-eater'], ['🦊 الثعلب', '🦊 Fox', 'آكل لحوم', 'Meat-eater'], ['🍄 الفطر', '🍄 Mushroom', 'محلّل', 'Decomposer']]]
];

const S = {};
S.facts = (r, lang) => {
  const it = r.pick(SCI), L = X(lang), i = lang === 'ar' ? 0 : 1;
  const [tag, d, qa, qe, ans, wr, ea, ee] = it;
  const m = mcq(r, ans[i], wr.map(w => [w[i], w[2 + i]]), x => x);
  return { tag, d, q: L(qa, qe), m, e: L(ea, ee), multi: true };
};
S.tf = (r, lang) => {
  const [tag, d, a, e, truth, xa, xe] = r.pick(SCI_TF), L = X(lang);
  return Object.assign(tf(lang, L(a, e), truth, L(xa, xe), L(xa, xe), d), { tag });
};
S.match = (r, lang) => {
  const [tag, d, ta, te, rows] = r.pick(SCI_MATCH), L = X(lang), i = lang === 'ar' ? 0 : 1, set = pick4(r, rows);
  if (!set) return null;
  return Object.assign(match(lang, L(ta, te), set.map(x => [x[i], x[2 + i]]), null, d), { tag });
};


/* generated science families (many combinations, all facts checked) */
const GROUPS = { mammal: ['ثدييات', 'Mammals', 'تُرضع صغارها ولها شعر أو فرو.', 'They feed their young milk and have hair or fur.'], bird: ['طيور', 'Birds', 'لها ريش ومنقار وتضع بيضاً.', 'They have feathers and beaks and lay eggs.'],
  reptile: ['زواحف', 'Reptiles', 'جلدها حراشف جافة وتتنفس بالرئتين.', 'They have dry scaly skin and breathe with lungs.'], fish: ['أسماك', 'Fish', 'تعيش في الماء وتتنفس بالخياشيم.', 'They live in water and breathe with gills.'],
  amphibian: ['برمائيات', 'Amphibians', 'تبدأ حياتها في الماء ثم تعيش على اليابسة.', 'They start life in water, then live on land.'], insect: ['حشرات', 'Insects', 'لها 6 أرجل وجسم من 3 أجزاء.', 'They have 6 legs and a body in 3 parts.'] };
const ANIMALS = [['🐪', 'الجمل', 'Camel', 'mammal'], ['🐄', 'البقرة', 'Cow', 'mammal'], ['🐬', 'الدلفين', 'Dolphin', 'mammal'], ['🦇', 'الخفاش', 'Bat', 'mammal'], ['🐋', 'الحوت', 'Whale', 'mammal'], ['🐒', 'القرد', 'Monkey', 'mammal'],
  ['🦅', 'النسر', 'Eagle', 'bird'], ['🐧', 'البطريق', 'Penguin', 'bird'], ['🦉', 'البومة', 'Owl', 'bird'], ['🦆', 'البطة', 'Duck', 'bird'], ['🦜', 'الببغاء', 'Parrot', 'bird'], ['🐓', 'الديك', 'Rooster', 'bird'],
  ['🐊', 'التمساح', 'Crocodile', 'reptile'], ['🐢', 'السلحفاة', 'Turtle', 'reptile'], ['🐍', 'الثعبان', 'Snake', 'reptile'], ['🦎', 'السحلية', 'Lizard', 'reptile'],
  ['🦈', 'القرش', 'Shark', 'fish'], ['🐠', 'السمكة الملونة', 'Clownfish', 'fish'], ['🐡', 'السمكة المنتفخة', 'Pufferfish', 'fish'],
  ['🐸', 'الضفدع', 'Frog', 'amphibian'], ['🦎', 'السلمندر', 'Salamander', 'amphibian'],
  ['🐝', 'النحلة', 'Bee', 'insect'], ['🐜', 'النملة', 'Ant', 'insect'], ['🦋', 'الفراشة', 'Butterfly', 'insect'], ['🐞', 'الدعسوقة', 'Ladybird', 'insect'], ['🦗', 'الجرادة', 'Grasshopper', 'insect']];
S.animals = (r, lang) => {
  const L = X(lang), i = lang === 'ar' ? 1 : 2, gi = lang === 'ar' ? 0 : 1, ni = lang === 'ar' ? 2 : 3;
  if (r.chance(0.4)) {
    const set = pick4(r, ANIMALS, a => a[3]);
    return Object.assign(match(lang, L('صِل كل حيوان بمجموعته:', 'Match each animal to its group:'), set.map(a => [a[0] + ' ' + a[i], GROUPS[a[3]][gi]]), null, 1), { tag: 'p_living' });
  }
  const a = r.pick(ANIMALS), wrong = r.shuffle(Object.keys(GROUPS).filter(g => g !== a[3])).slice(0, 3);
  const m = mcq(r, GROUPS[a[3]][gi], wrong.map(g => [GROUPS[g][gi], L('الـ' + GROUPS[g][0] + ' ' + GROUPS[g][2], GROUPS[g][1] + ': ' + GROUPS[g][3])]), x => x);
  return { tag: 'p_living', d: ['bat', 'whale', 'dolphin', 'penguin', 'salamander'].indexOf(a[2].toLowerCase()) >= 0 ? 2 : 1, q: L('إلى أي مجموعة ينتمي ' + a[0] + ' ' + a[1] + '؟', 'Which group does the ' + a[0] + ' ' + a[2].toLowerCase() + ' belong to?'), m,
    e: L(a[1] + ' من ال' + GROUPS[a[3]][0] + ': ' + GROUPS[a[3]][2], 'The ' + a[2].toLowerCase() + ' is in the ' + GROUPS[a[3]][1].toLowerCase() + ' group: ' + GROUPS[a[3]][3]) };
};
const PLANETS = [['عطارد', 'Mercury'], ['الزهرة', 'Venus'], ['الأرض', 'Earth'], ['المريخ', 'Mars'], ['المشتري', 'Jupiter'], ['زحل', 'Saturn'], ['أورانوس', 'Uranus'], ['نبتون', 'Neptune']];
const ORD = { ar: ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن'], en: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'] };
S.planets = (r, lang) => {
  const L = X(lang), i = lang === 'ar' ? 0 : 1, k = r.int(0, 6), kind = r.pick(['nth', 'after']);
  const order = L('الترتيب: ', 'Order: ') + PLANETS.map(p => p[i]).join(L('، ', ', '));
  if (kind === 'nth') {
    const ans = PLANETS[k][i], ds = [k - 1, k + 1, 7 - k].filter(j => j >= 0 && j < 8 && j !== k).map(j => [PLANETS[j][i], L(PLANETS[j][i] + ' هو الكوكب ' + ORD.ar[j] + '.', PLANETS[j][i] + ' is the ' + ORD.en[j] + ' planet.')]);
    const m = mcq(r, ans, ds, x => x, opt(lang, { near: () => PLANETS[r.int(0, 7)][i] }));
    return { tag: 'p_solar', d: k > 3 ? 2 : 1, q: L('ما الكوكب ' + ORD.ar[k] + ' من الشمس؟', 'Which is the ' + ORD.en[k] + ' planet from the Sun?'), m, e: order };
  }
  const ans = PLANETS[k + 1][i], ds = [k, k + 2, k - 1].filter(j => j >= 0 && j < 8).map(j => [PLANETS[j][i], L('ليس الكوكب الذي يلي ' + PLANETS[k][i] + ' مباشرة.', 'Not the planet right after ' + PLANETS[k][i] + '.')]);
  const m = mcq(r, ans, ds, x => x, opt(lang, { near: () => PLANETS[r.int(0, 7)][i] }));
  return { tag: 'p_solar', d: 2, q: L('أي كوكب يأتي بعد ' + PLANETS[k][i] + ' مباشرة في البعد عن الشمس؟', 'Which planet comes right after ' + PLANETS[k][i] + ' going out from the Sun?'), m, e: order };
};
S.water = (r, lang) => {
  const L = X(lang), T = r.pick([-30, -20, -15, -10, -5, -2, 5, 10, 20, 25, 37, 50, 60, 80, 90, 110, 120, 150]);
  const st = T < 0 ? 0 : T < 100 ? 1 : 2, names = [[L('صلب (ثلج)', 'Solid (ice)')], [L('سائل', 'Liquid')], [L('غاز (بخار)', 'Gas (vapour)')]].map(x => x[0]);
  const why = L('الماء يتجمد عند 0°C ويغلي عند 100°C (عند سطح البحر).', 'Water freezes at 0°C and boils at 100°C (at sea level).');
  const m = mcq(r, names[st], names.filter((_, j) => j !== st).map(n => [n, why]).concat([[L('بلازما', 'Plasma'), L('البلازما تحتاج حرارة هائلة مثل الشمس.', 'Plasma needs enormous heat, like inside the Sun.')]]), x => x);
  return { tag: 'p_matter', d: 2, q: L('في أي حالة يكون الماء النقي عند درجة ' + T + '°C (عند سطح البحر)؟', 'At ' + T + '°C (at sea level), pure water is a:'), m, e: why };
};

/* ============================== English ============================== */
const WORDS = [['🐱', 'cat', 'قطة'], ['🐶', 'dog', 'كلب'], ['🐘', 'elephant', 'فيل'], ['🦁', 'lion', 'أسد'], ['🐟', 'fish', 'سمكة'], ['🐦', 'bird', 'طائر'], ['🐴', 'horse', 'حصان'], ['🐄', 'cow', 'بقرة'],
  ['🍎', 'apple', 'تفاحة'], ['🍌', 'banana', 'موزة'], ['🍊', 'orange', 'برتقالة'], ['🥕', 'carrot', 'جزرة'], ['🍞', 'bread', 'خبز'], ['🥛', 'milk', 'لبن'], ['🍉', 'watermelon', 'بطيخة'], ['🍇', 'grapes', 'عنب'],
  ['☀️', 'sun', 'شمس'], ['🌙', 'moon', 'قمر'], ['⭐', 'star', 'نجمة'], ['🚀', 'rocket', 'صاروخ'], ['🌍', 'Earth', 'الأرض'], ['☁️', 'cloud', 'سحابة'], ['🌧️', 'rain', 'مطر'], ['🌳', 'tree', 'شجرة'],
  ['📚', 'book', 'كتاب'], ['✏️', 'pencil', 'قلم رصاص'], ['🎒', 'bag', 'حقيبة'], ['🏠', 'house', 'بيت'], ['🚗', 'car', 'سيارة'], ['🚲', 'bike', 'دراجة'], ['⚽', 'ball', 'كرة'], ['🕐', 'clock', 'ساعة'],
  ['👁️', 'eye', 'عين'], ['👂', 'ear', 'أذن'], ['👃', 'nose', 'أنف'], ['✋', 'hand', 'يد'], ['🦶', 'foot', 'قدم'], ['🔴', 'red', 'أحمر'], ['🔵', 'blue', 'أزرق'], ['🟢', 'green', 'أخضر'], ['🟡', 'yellow', 'أصفر']];
const E = {};
E.p_en_words = (r, lang) => {
  const L = X(lang);
  if (r.chance(0.35)) {
    const set = pick4(r, WORDS, w => w[1]);
    return Object.assign(match(lang, L('صِل كل صورة بالكلمة الإنجليزية:', 'Match each picture to its word:'), set.map(w => [w[0], w[1]]), null, 1), { tag: 'p_en_words', lang: 'en' });
  }
  const w = r.pick(WORDS), others = r.shuffle(WORDS.filter(x => x[1] !== w[1])).slice(0, 3);
  const m = mcq(r, w[1], others.map(o => [o[1], L('«' + o[1] + '» تعني ' + o[2] + ' ' + o[0] + '.', '"' + o[1] + '" means ' + o[0] + '.')]), x => x);
  return { tag: 'p_en_words', d: 1, q: 'What is this? ' + w[0], m, e: w[0] + ' = ' + w[1] + (lang === 'ar' ? ' (' + w[2] + ')' : ''), lang: 'en', multi: true };
};
const AAN = ['apple', 'egg', 'orange', 'elephant', 'umbrella', 'ice cream', 'owl', 'ant', 'astronaut', 'island', 'onion', 'eagle', 'octopus', 'igloo', 'book', 'cat', 'dog', 'rocket', 'planet', 'banana', 'pencil', 'house', 'car', 'star', 'ball', 'moon', 'tree', 'bag'];
E.p_en_a_an = (r, lang) => {
  const L = X(lang), w = r.pick(AAN), an = /^[aeiou]/.test(w), c = an ? 'an' : 'a';
  const m = mcq(r, c, [[an ? 'a' : 'an', an ? L('الكلمة تبدأ بصوت متحرك فنستخدم an.', 'The word starts with a vowel sound, so use "an".') : L('الكلمة تبدأ بصوت ساكن فنستخدم a.', 'The word starts with a consonant sound, so use "a".')],
    ['the', L('السؤال عن أداة النكرة a / an.', 'The question asks for "a" or "an".')], ['some', L('some للجمع أو غير المعدود، والكلمة مفردة.', '"some" is for plurals or uncountables; this word is singular.')]], x => x);
  return { tag: 'p_en_a_an', d: 1, q: 'Choose: I have ___ ' + w + '.', m, e: c + ' ' + w + ' — ' + (an ? L('تبدأ بصوت متحرك', 'starts with a vowel sound') : L('تبدأ بصوت ساكن', 'starts with a consonant sound')), lang: 'en' };
};
const BE = [['I', 'am'], ['You', 'are'], ['He', 'is'], ['She', 'is'], ['It', 'is'], ['We', 'are'], ['They', 'are'], ['My sister', 'is'], ['The cats', 'are'], ['Ali', 'is'], ['The rocket', 'is'], ['The stars', 'are'], ['Mona and Sara', 'are']];
const BE_END = ['happy', 'at school', 'in the garden', 'very tall', 'my friends', 'ready for the trip', 'hungry', 'in space'];
E.p_en_be = (r, lang) => {
  const L = X(lang), [s, v] = r.pick(BE), end = r.pick(BE_END);
  if (end === 'my friends' && v !== 'are') return null;
  const why = { am: L('مع I نستخدم am.', 'With "I" use "am".'), is: L('مع المفرد (he / she / it) نستخدم is.', 'With one person or thing (he / she / it) use "is".'), are: L('مع you / we / they والجمع نستخدم are.', 'With you / we / they and plurals use "are".') };
  const m = mcq(r, v, ['am', 'is', 'are'].filter(x => x !== v).map(x => [x, why[v]]).concat([['be', L('نصرّف الفعل be مع الفاعل: am / is / are.', 'Change "be" to match the subject: am / is / are.')]]), x => x);
  return { tag: 'p_en_be', d: s.includes(' ') ? 2 : 1, q: 'Choose: ' + s + ' ___ ' + end + '.', m, e: s + ' ' + v + ' ' + end + '. ' + why[v], lang: 'en' };
};
const THERE = [['a cat', 'is'], ['two dogs', 'are'], ['a book', 'is'], ['three apples', 'are'], ['a rocket', 'is'], ['many stars', 'are'], ['an orange', 'is'], ['five pencils', 'are'], ['a big tree', 'is'], ['some birds', 'are']];
const PLACE = ['in the garden', 'on the table', 'in the sky', 'in my bag', 'near the door', 'in the classroom'];
E.p_en_there = (r, lang) => {
  const L = X(lang), [n, v] = r.pick(THERE), pl = r.pick(PLACE);
  const m = mcq(r, 'There ' + v, [['There ' + (v === 'is' ? 'are' : 'is'), v === 'is' ? L('الاسم مفرد فنستخدم there is.', 'The noun is singular, so use "there is".') : L('الاسم جمع فنستخدم there are.', 'The noun is plural, so use "there are".')],
    ['There am', L('am تُستخدم مع I فقط.', '"am" is only used with "I".')], ['They are', L('they are تعني «هم»، والمطلوب «يوجد».', '"they are" means the people/things themselves; we need "there is/are" for "there exists".')]], x => x);
  return { tag: 'p_en_there', d: 1, q: 'Choose: ___ ' + n + ' ' + pl + '.', m, e: 'There ' + v + ' ' + n + ' ' + pl + '.', lang: 'en' };
};
const PREP = [['in', 'inside', '📦'], ['on', 'on top of', '🪑'], ['under', 'below', '🛏️']];
const THINGS = ['cat', 'ball', 'book', 'toy rocket', 'pencil', 'shoe'], PLACES_E = [['box', '📦'], ['table', '🪑'], ['bed', '🛏️'], ['chair', '🪑'], ['bag', '🎒']];
E.p_en_prep = (r, lang) => {
  const L = X(lang), [p, hint] = r.pick(PREP), th = r.pick(THINGS), [pl] = r.pick(PLACES_E);
  if (p === 'in' && (pl === 'table' || pl === 'chair')) return null;
  const m = mcq(r, p, ['in', 'on', 'under'].filter(x => x !== p).map(x => [x, L('in = داخل ، on = فوق ، under = تحت.', 'in = inside, on = on top of, under = below.')]).concat([['at', L('at للأماكن المحددة والوقت، والمطلوب مكان الشيء بالنسبة لـ ' + pl + '.', '"at" is for points and times; here we need where the thing is compared with the ' + pl + '.')]]), x => x);
  return { tag: 'p_en_prep', d: 1, q: 'The ' + th + ' is ___ the ' + pl + '. (' + hint + ')', m, e: p + ' = ' + hint, lang: 'en' };
};

/* ============================== Arabic (Arabic UI only) ============================== */
/* [singular, dual, plural, kind] kind: m = sound masc., f = sound fem., b = broken */
const AR_N = [['معلم', 'معلمان', 'معلمون', 'm'], ['مهندس', 'مهندسان', 'مهندسون', 'm'], ['لاعب', 'لاعبان', 'لاعبون', 'm'], ['فلاح', 'فلاحان', 'فلاحون', 'm'], ['مسافر', 'مسافران', 'مسافرون', 'm'],
  ['طالبة', 'طالبتان', 'طالبات', 'f'], ['معلمة', 'معلمتان', 'معلمات', 'f'], ['شجرة', 'شجرتان', 'شجرات', 'f'], ['سيارة', 'سيارتان', 'سيارات', 'f'], ['طائرة', 'طائرتان', 'طائرات', 'f'],
  ['كتاب', 'كتابان', 'كتب', 'b'], ['قلم', 'قلمان', 'أقلام', 'b'], ['نجم', 'نجمان', 'نجوم', 'b'], ['كوكب', 'كوكبان', 'كواكب', 'b'], ['بيت', 'بيتان', 'بيوت', 'b'], ['ولد', 'ولدان', 'أولاد', 'b'], ['صاروخ', 'صاروخان', 'صواريخ', 'b']];
const A = {};
A.p_ar_number = (r) => {
  const [s, du, pl, k] = r.pick(AR_N), ask = r.pick(['dual', 'plural', 'plural', 'match']);
  if (ask === 'match') {
    const set = pick4(r, AR_N, x => x[0]);
    return Object.assign(match('ar', 'صِل كل مفرد بجمعه:', set.map(x => [x[0], x[2]]), null, 2), { tag: 'p_ar_number' });
  }
  if (ask === 'dual') {
    const m = mcq(r, du, [[pl, 'هذا جمع (أكثر من اثنين)، والمثنى لاثنين فقط.'], [s + 'ين' === du ? s + 'ون' : s + 'ين', 'المثنى في حالة الرفع ينتهي بألف ونون (ان).'], [s + 'ات', 'ات علامة جمع المؤنث السالم وليست للمثنى.']], x => x);
    return { tag: 'p_ar_number', d: 1, q: 'ما مثنى كلمة «' + s + '»؟', m, e: 'المثنى = المفرد + ان: ' + du };
  }
  const wrong = k === 'm' ? [[s + 'ات', 'ات لجمع المؤنث، و«' + s + '» مذكر.'], [du, 'هذا مثنى (اثنان) وليس جمعاً.'], [s + 'ين', 'في حالة الرفع يُجمع المذكر بالواو والنون.']]
    : k === 'f' ? [[s.replace(/ة$/, '') + 'ون', 'ون لجمع المذكر، و«' + s + '» مؤنث.'], [du, 'هذا مثنى (اثنان) وليس جمعاً.'], [s + 'ات', 'نحذف التاء المربوطة قبل إضافة ات.']]
      : [[s + 'ون', '«' + s + '» يُجمع جمع تكسير، فتتغير صورة الكلمة.'], [s + 'ات', '«' + s + '» يُجمع جمع تكسير وليس بالألف والتاء.'], [du, 'هذا مثنى (اثنان) وليس جمعاً.']];
  const m = mcq(r, pl, wrong, x => x);
  return { tag: 'p_ar_number', d: k === 'b' ? 2 : 1, q: 'ما جمع كلمة «' + s + '»؟', m, e: 'جمع «' + s + '» هو «' + pl + '»' + (k === 'm' ? ' (جمع مذكر سالم).' : k === 'f' ? ' (جمع مؤنث سالم).' : ' (جمع تكسير).') };
};
const OPP = [['كبير', 'صغير'], ['طويل', 'قصير'], ['ساخن', 'بارد'], ['سريع', 'بطيء'], ['نهار', 'ليل'], ['فوق', 'تحت'], ['قريب', 'بعيد'], ['جديد', 'قديم'], ['سعيد', 'حزين'], ['مفتوح', 'مغلق'], ['ثقيل', 'خفيف'], ['قوي', 'ضعيف'], ['يدخل', 'يخرج'], ['أبيض', 'أسود']];
A.p_ar_opposites = (r) => {
  if (r.chance(0.35)) { const set = pick4(r, OPP, x => x[0]); return Object.assign(match('ar', 'صِل كل كلمة بضدها:', set.map(x => [x[0], x[1]]), null, 1), { tag: 'p_ar_opposites' }); }
  const [w, o] = r.pick(OPP), flip = r.chance(0.5), word = flip ? o : w, ans = flip ? w : o;
  const others = r.shuffle(OPP.filter(x => x[0] !== w)).slice(0, 3).map(x => [x[r.int(0, 1)], 'هذه الكلمة ليست عكس «' + word + '».']);
  const m = mcq(r, ans, others, x => x);
  return { tag: 'p_ar_opposites', d: 1, q: 'ما ضد كلمة «' + word + '»؟', m, e: 'ضد «' + word + '» هو «' + ans + '».' };
};
const NOUNS = ['قلم', 'شجرة', 'محمد', 'مدرسة', 'قمر', 'كتاب', 'صاروخ'], VERBS = ['يكتب', 'لعبَ', 'اقرأ', 'تطير', 'سافرَ', 'يرسم', 'نجحَ'], HARF = ['في', 'من', 'على', 'إلى', 'عن'];
A.p_ar_word_type = (r) => {
  const ask = r.pick(['فعل', 'اسم', 'حرف']);
  const pool = { 'اسم': NOUNS, 'فعل': VERBS, 'حرف': HARF }, why = { 'اسم': 'هذه الكلمة اسم (شيء أو شخص أو مكان).', 'فعل': 'هذه الكلمة فعل (حدث مرتبط بزمن).', 'حرف': 'هذه الكلمة حرف لا يظهر معناه إلا مع غيره.' };
  const ans = r.pick(pool[ask]), others = Object.keys(pool).filter(k => k !== ask);
  const ds = [[r.pick(pool[others[0]]), why[others[0]]], [r.pick(pool[others[1]]), why[others[1]]], [r.pick(pool[others[r.int(0, 1)]]), 'المطلوب ' + ask + '.']];
  const m = mcq(r, ans, ds, x => x);
  return { tag: 'p_ar_word_type', d: ask === 'حرف' ? 2 : 1, q: 'أي الكلمات التالية ' + ask + '؟', m, e: '«' + ans + '» ' + ask + '. ' + why[ask] };
};
const ISH = [['هذا', 'الكوكبُ بعيدٌ', 'مفرد مذكر'], ['هذه', 'النجمةُ لامعةٌ', 'مفردة مؤنثة'], ['هذان', 'الصاروخانِ سريعانِ', 'مثنى مذكر'], ['هاتان', 'الطالبتانِ مجتهدتانِ', 'مثنى مؤنث'], ['هؤلاء', 'الروادُ شجعانٌ', 'جمع'],
  ['هذا', 'القمرُ مضيءٌ', 'مفرد مذكر'], ['هذه', 'المركبةُ كبيرةٌ', 'مفردة مؤنثة'], ['هؤلاء', 'الطلابُ متفوقون', 'جمع'], ['هذان', 'الكتابانِ مفيدانِ', 'مثنى مذكر']];
A.p_ar_ishara = (r) => {
  const [a, rest, kind] = r.pick(ISH), all = ['هذا', 'هذه', 'هذان', 'هاتان', 'هؤلاء'];
  const m = mcq(r, a, all.filter(x => x !== a).map(x => [x, 'المشار إليه ' + kind + ' فنستخدم «' + a + '».']), x => x);
  return { tag: 'p_ar_ishara', d: /ان/.test(a) ? 2 : 1, q: 'اختر اسم الإشارة المناسب:\n( ____ ' + rest + ' )', m, e: '«' + a + '» لل' + kind + '.' };
};
const DAM = [['أنا', 'أكتبُ الدرسَ', 'المتكلم المفرد (الفعل يبدأ بالهمزة)'], ['نحن', 'نكتبُ الدرسَ', 'المتكلمين (الفعل يبدأ بالنون)'], ['هو', 'يكتبُ الدرسَ', 'الغائب المفرد'], ['أنتِ', 'تكتبين الدرسَ', 'المخاطبة (الفعل ينتهي بـ ين)'], ['أنتم', 'تكتبون الدرسَ', 'المخاطبين (الفعل يبدأ بالتاء وينتهي بـ ون)'], ['هم', 'يكتبون الدرسَ', 'الغائبين (الفعل يبدأ بالياء وينتهي بـ ون)']];
A.p_ar_damir = (r) => {
  const [p, rest, why] = r.pick(DAM), others = r.shuffle(DAM.filter(x => x[0] !== p)).slice(0, 3);
  const m = mcq(r, p, others.map(o => [o[0], 'الضمير «' + o[0] + '» لا يناسب الفعل؛ الفعل هنا يدل على ' + why + '.']), x => x);
  return { tag: 'p_ar_damir', d: 2, q: 'اختر الضمير المناسب:\n( ____ ' + rest + ' )', m, e: 'الضمير «' + p + '» لـ' + why + '.' };
};
const MUB = [['الشمسُ', 'ساطعةٌ', 'ساطعةً', 'ساطعٌ', 'ساطعاتٌ', 'f'], ['القمرُ', 'مضيءٌ', 'مضيئاً', 'مضيئةٌ', 'مضيئون', 'm'], ['السماءُ', 'صافيةٌ', 'صافيةً', 'صافٍ', 'صافياتٌ', 'f'], ['الفضاءُ', 'واسعٌ', 'واسعاً', 'واسعةٌ', 'واسعون', 'm'], ['الصاروخُ', 'سريعٌ', 'سريعاً', 'سريعةٌ', 'سريعون', 'm'], ['المركبةُ', 'كبيرةٌ', 'كبيرةً', 'كبيرٌ', 'كبيراتٌ', 'f']];
A.p_ar_mubtada = (r) => {
  const [mb, kh, acc, gen, pl] = r.pick(MUB);
  if (r.chance(0.5)) {
    const m = mcq(r, kh, [[acc, 'الخبر مرفوع وليس منصوباً.'], [gen, 'الخبر يطابق المبتدأ في التذكير والتأنيث.'], [pl, 'المبتدأ مفرد فيكون الخبر مفرداً.']], x => x);
    return { tag: 'p_ar_mubtada', d: 2, q: 'اختر الخبر المناسب:\n( ' + mb + ' ____ )', m, e: 'الخبر «' + kh + '» مرفوع ويطابق المبتدأ «' + mb + '».' };
  }
  const m = mcq(r, kh, [[mb, '«' + mb + '» هو المبتدأ (الكلمة التي بدأنا بها ونتحدث عنها).'], ['الجملة كلها', 'الخبر كلمة تُكمل المعنى، وليس الجملة كلها.'], ['لا يوجد خبر', 'كل جملة اسمية لها خبر يتمم معناها.']], x => x);
  return { tag: 'p_ar_mubtada', d: 1, q: 'ما الخبر في جملة: ( ' + mb + ' ' + kh + ' )؟', m, e: 'المبتدأ «' + mb + '» والخبر «' + kh + '»، وكلاهما مرفوع.' };
};

module.exports = {
  tf, match, pick4,
  /* [subject, tag, fn, target per language, arabicOnly] */
  plan: [
    ['math', 'p_add_sub', M.p_add_sub, 500], ['math', 'p_mul', M.p_mul, 420], ['math', 'p_mul_match', M.p_mul_match, 150], ['math', 'p_div', M.p_div, 350], ['math', 'p_place_value', M.p_place_value, 260],
    ['math', 'p_fractions', M.p_fractions, 320], ['math', 'p_decimals', M.p_decimals, 300], ['math', 'p_geometry', M.p_geometry, 300], ['math', 'p_time', M.p_time, 240],
    ['math', 'p_order_ops', M.p_order_ops, 260], ['math', 'p_factors', M.p_factors, 200],
    ['science', 'facts', S.facts, SCI.length], ['science', 'tf', S.tf, SCI_TF.length], ['science', 'match', S.match, 160], ['science', 'animals', S.animals, 160], ['science', 'planets', S.planets, 28], ['science', 'water', S.water, 18],
    ['english', 'p_en_words', E.p_en_words, 260], ['english', 'p_en_a_an', E.p_en_a_an, AAN.length], ['english', 'p_en_be', E.p_en_be, 90], ['english', 'p_en_there', E.p_en_there, 60], ['english', 'p_en_prep', E.p_en_prep, 80],
    ['arabic', 'p_ar_number', A.p_ar_number, 200, true], ['arabic', 'p_ar_opposites', A.p_ar_opposites, 160, true], ['arabic', 'p_ar_word_type', A.p_ar_word_type, 200, true],
    ['arabic', 'p_ar_ishara', A.p_ar_ishara, ISH.length, true], ['arabic', 'p_ar_damir', A.p_ar_damir, 40, true], ['arabic', 'p_ar_mubtada', A.p_ar_mubtada, 30, true]
  ],
  SCI, SCI_TF, SCI_MATCH
};
