/* ==========================================================================
   Matching (توصيل) and true/false questions for grades 7–12.
   The judge asked for more kinds of questions than multiple choice; these
   families sit next to the MCQ bank and use the same concepts, so the
   adaptive engine, the tutor and the teacher dashboard treat them the same.
   Every generator takes (rng, lang).
   ========================================================================== */
'use strict';
const { tf, match, pick4 } = require('./gen-primary');
const X = lang => (a, e) => (lang === 'ar' ? a : e);
const SUPD = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const sup = n => String(n).split('').map(c => SUPD[c]).join('');
const SUB = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
const sub = n => String(n).split('').map(c => SUB[c]).join('');
const G = {};

/* ---------- math ---------- */
G.exponents = (r, lang) => {
  const L = X(lang), all = [];
  [[2, [3, 4, 5, 6, 7, 8]], [3, [2, 3, 4]], [4, [2, 3]], [5, [2, 3]], [10, [2, 3, 4]], [6, [2]], [7, [2]]].forEach(([b, es]) => es.forEach(e => all.push([b + sup(e), String(Math.pow(b, e))])));
  const set = pick4(r, all, x => x[1]);
  return Object.assign(match(lang, L('صِل كل قوة بقيمتها:', 'Match each power to its value:'), set, null, 1), { tag: 'exponents' });
};
G.percent = (r, lang) => {
  const L = X(lang), rows = [];
  for (let i = 0; i < 40; i++) { const p = r.pick([10, 20, 25, 50, 75, 5, 30, 40]), n = r.pick([20, 40, 60, 80, 120, 200, 300, 400]); rows.push([p + '% ' + L('من', 'of') + ' ' + n, String(p * n / 100)]); }
  const set = pick4(r, rows, x => x[1]);
  if (!set || new Set(set.map(x => x[0])).size < 4) return null;
  return Object.assign(match(lang, L('صِل كل عملية بناتجها:', 'Match each calculation to its result:'), set, null, 2), { tag: 'percent' });
};
G.trig_special = (r, lang) => {
  const L = X(lang), all = [['sin 30°', '1/2'], ['sin 45°', '√2/2'], ['sin 60°', '√3/2'], ['cos 0°', '1'], ['cos 90°', '0'], ['tan 60°', '√3'], ['tan 30°', '1/√3'], ['tan 45°', '1'], ['cos 60°', '1/2'], ['sin 90°', '1'], ['cos 30°', '√3/2'], ['sin 0°', '0']];
  const set = pick4(r, all, x => x[1]);
  return Object.assign(match(lang, L('صِل كل نسبة مثلثية بقيمتها:', 'Match each ratio to its exact value:'), set, null, 2), { tag: 'trig_special' });
};
G.logs = (r, lang) => {
  const L = X(lang), all = [];
  [[2, [1, 2, 3, 4, 5, 6]], [3, [1, 2, 3, 4]], [5, [1, 2, 3]], [10, [1, 2, 3, 4]]].forEach(([b, es]) => es.forEach(e => all.push(['log' + sub(b) + ' ' + Math.pow(b, e), String(e)])));
  const set = pick4(r, all, x => x[1]);
  return Object.assign(match(lang, L('صِل كل لوغاريتم بقيمته:', 'Match each logarithm to its value:'), set, null, 2), { tag: 'logs' });
};
G.derivative = (r, lang) => {
  const L = X(lang), rows = [];
  for (let i = 0; i < 30; i++) {
    const a = r.int(1, 6), n = r.int(2, 5), c = a * n, e = n - 1;
    rows.push([(a === 1 ? '' : a) + 'x' + sup(n), c + 'x' + (e === 1 ? '' : sup(e))]);
  }
  const set = pick4(r, rows, x => x[1]);
  if (!set || new Set(set.map(x => x[0])).size < 4) return null;
  return Object.assign(match(lang, L('صِل كل دالة f(x) بمشتقتها f′(x):', 'Match each f(x) to its derivative f′(x):'), set, null, 2), { tag: 'derivative' });
};

/* ---------- science ---------- */
const UNITS = [['القوة', 'Force', 'N (نيوتن)', 'N (newton)'], ['الطاقة', 'Energy', 'J (جول)', 'J (joule)'], ['القدرة', 'Power', 'W (وات)', 'W (watt)'], ['الضغط', 'Pressure', 'Pa (باسكال)', 'Pa (pascal)'],
  ['شدة التيار', 'Current', 'A (أمبير)', 'A (ampere)'], ['فرق الجهد', 'Voltage', 'V (فولت)', 'V (volt)'], ['المقاومة', 'Resistance', 'Ω (أوم)', 'Ω (ohm)'], ['التردد', 'Frequency', 'Hz (هرتز)', 'Hz (hertz)'],
  ['الكتلة', 'Mass', 'kg (كيلوجرام)', 'kg (kilogram)'], ['الشحنة', 'Charge', 'C (كولوم)', 'C (coulomb)'], ['كثافة الفيض المغناطيسي', 'Magnetic flux density', 'T (تسلا)', 'T (tesla)'], ['السعة الكهربية', 'Capacitance', 'F (فاراد)', 'F (farad)']];
G.sci_units = (r, lang) => {
  const L = X(lang), i = lang === 'ar' ? 0 : 1, rows = UNITS.slice(0, r.chance(0.5) ? 9 : 12);
  if (r.chance(0.3)) {
    const a = r.pick(UNITS), truth = r.chance(0.5), b = truth ? a : r.pick(UNITS.filter(x => x !== a));
    return Object.assign(tf(lang, L('وحدة قياس ' + a[0] + ' هي ' + b[2] + '.', 'The unit of ' + a[1].toLowerCase() + ' is the ' + b[3] + '.'), truth, L('وحدة ' + a[0] + ' هي ' + a[2] + '.', 'The unit of ' + a[1].toLowerCase() + ' is the ' + a[3] + '.'), L('وحدة ' + a[0] + ' هي ' + a[2] + '.', 'The unit of ' + a[1].toLowerCase() + ' is the ' + a[3] + '.'), 1), { tag: 'sci_units' });
  }
  const set = pick4(r, rows);
  return Object.assign(match(lang, L('صِل كل كمية فيزيائية بوحدة قياسها:', 'Match each quantity to its SI unit:'), set.map(x => [x[i], x[2 + i]]), null, rows.length > 9 ? 2 : 1), { tag: 'sci_units' });
};
const LAWS = [['قانون نيوتن الثاني', "Newton's second law", 'F = m a'], ['قانون أوم', "Ohm's law", 'V = I R'], ['طاقة الحركة', 'Kinetic energy', 'KE = ½ m v²'], ['طاقة الوضع', 'Potential energy', 'PE = m g h'],
  ['كمية الحركة', 'Momentum', 'p = m v'], ['سرعة الموجة', 'Wave speed', 'v = f λ'], ['قانون هوك', "Hooke's law", 'F = k x'], ['الكثافة', 'Density', 'ρ = m / V'], ['الضغط', 'Pressure', 'P = F / A'], ['القدرة الكهربية', 'Electric power', 'P = V I']];
G.sci_laws = (r, lang) => {
  const L = X(lang), i = lang === 'ar' ? 0 : 1, set = pick4(r, LAWS, x => x[2]);
  return Object.assign(match(lang, L('صِل كل قانون بصيغته:', 'Match each law to its formula:'), set.map(x => [x[i], x[2]]), null, 2), { tag: 'sci_laws' });
};
const SPACE = [['عطارد', 'Mercury', 'أقرب كوكب إلى الشمس', 'Closest planet to the Sun'], ['الزهرة', 'Venus', 'أسخن كوكب بسبب غلافه الكثيف', 'Hottest planet (thick atmosphere)'], ['المريخ', 'Mars', 'به أكبر بركان (أوليمبوس مونس)', 'Has the largest volcano (Olympus Mons)'],
  ['المشتري', 'Jupiter', 'أكبر الكواكب', 'Largest planet'], ['زحل', 'Saturn', 'كثافته أقل من الماء', 'Less dense than water'], ['أورانوس', 'Uranus', 'يدور مائلاً على جنبه', 'Spins tilted on its side'], ['نبتون', 'Neptune', 'أبعد الكواكب وأسرعها رياحاً', 'Farthest planet, fastest winds']];
const SPACE_TF = [['الضوء يستغرق نحو 8 دقائق ليصل من الشمس إلى الأرض.', 'Sunlight takes about 8 minutes to reach Earth.', true, 'المسافة نحو 150 مليون km وسرعة الضوء 300,000 km/s.', 'The distance is about 150 million km and light travels 300,000 km/s.'],
  ['جاذبية القمر أكبر من جاذبية الأرض.', 'The Moon\'s gravity is stronger than Earth\'s.', false, 'جاذبية القمر نحو سدس جاذبية الأرض.', 'The Moon\'s gravity is about one sixth of Earth\'s.'],
  ['كتلة رائد الفضاء على المريخ أقل من كتلته على الأرض.', 'An astronaut\'s mass on Mars is less than on Earth.', false, 'الكتلة ثابتة؛ الذي يتغير هو الوزن.', 'Mass does not change; only weight does.'],
  ['محطة الفضاء الدولية تدور حول الأرض مرة كل 90 دقيقة تقريباً.', 'The ISS orbits Earth about once every 90 minutes.', true, 'سرعتها نحو 28,000 km/h.', 'It moves at about 28,000 km/h.'],
  ['الصوت ينتقل في الفضاء الخارجي أسرع من الهواء.', 'Sound travels faster in outer space than in air.', false, 'الصوت لا ينتقل في الفراغ لأنه يحتاج وسطاً مادياً.', 'Sound cannot travel through a vacuum; it needs a medium.'],
  ['قوة الجاذبية بين جسمين تقل كلما زادت المسافة بينهما.', 'The gravitational force between two bodies gets weaker as they move apart.', true, 'تتناسب عكسياً مع مربع المسافة.', 'It is inversely proportional to the square of the distance.'],
  ['بلوتو هو الكوكب التاسع في المجموعة الشمسية حالياً.', 'Pluto is currently the ninth planet of the Solar System.', false, 'صُنّف بلوتو كوكباً قزماً عام 2006.', 'Pluto was reclassified as a dwarf planet in 2006.'],
  ['فوييجر 1 وصلت إلى الفضاء بين النجوم.', 'Voyager 1 has reached interstellar space.', true, 'عبرت الهليوبوز عام 2012.', 'It crossed the heliopause in 2012.']];
G.space_science = (r, lang) => {
  const L = X(lang);
  if (r.chance(0.45)) { const [a, e, truth, xa, xe] = r.pick(SPACE_TF); return Object.assign(tf(lang, L(a, e), truth, L(xa, xe), L(xa, xe), 2), { tag: 'space_science' }); }
  const i = lang === 'ar' ? 0 : 1, set = pick4(r, SPACE);
  return Object.assign(match(lang, L('صِل كل كوكب بما يميزه:', 'Match each planet to its feature:'), set.map(x => [x[i], x[2 + i]]), null, 2), { tag: 'space_science' });
};

/* ---------- English ---------- */
const IRR = [['go', 'went'], ['see', 'saw'], ['eat', 'ate'], ['write', 'wrote'], ['take', 'took'], ['buy', 'bought'], ['fly', 'flew'], ['swim', 'swam'], ['begin', 'began'], ['break', 'broke'], ['catch', 'caught'], ['teach', 'taught'], ['drink', 'drank'], ['give', 'gave'], ['make', 'made'], ['find', 'found']];
G.irregular_verbs = (r, lang) => {
  const L = X(lang), set = pick4(r, IRR, x => x[1]);
  return Object.assign(match(lang, L('صِل كل فعل بتصريفه في الماضي:', 'Match each verb to its past simple form:'), set, null, 1), { tag: 'irregular_verbs', lang: 'en' });
};
const PLU = [['child', 'children'], ['man', 'men'], ['woman', 'women'], ['tooth', 'teeth'], ['foot', 'feet'], ['mouse', 'mice'], ['box', 'boxes'], ['baby', 'babies'], ['knife', 'knives'], ['city', 'cities'], ['person', 'people'], ['leaf', 'leaves']];
G.plurals = (r, lang) => {
  const L = X(lang), set = pick4(r, PLU, x => x[1]);
  return Object.assign(match(lang, L('صِل كل اسم بجمعه:', 'Match each noun to its plural:'), set, null, 1), { tag: 'plurals', lang: 'en' });
};
const ANT = [['huge', 'tiny'], ['rapid', 'slow'], ['begin', 'finish'], ['difficult', 'easy'], ['ancient', 'modern'], ['brave', 'cowardly'], ['generous', 'mean'], ['accept', 'refuse'], ['increase', 'decrease'], ['arrive', 'depart'], ['wealthy', 'poor'], ['noisy', 'quiet']];
const SYN = [['huge', 'enormous'], ['rapid', 'quick'], ['begin', 'start'], ['difficult', 'hard'], ['ancient', 'very old'], ['brave', 'courageous'], ['happy', 'glad'], ['finish', 'complete'], ['big', 'large'], ['smart', 'clever'], ['answer', 'reply'], ['shut', 'close']];
G.vocab_ant = (r, lang) => { const L = X(lang), set = pick4(r, ANT, x => x[1]); return Object.assign(match(lang, L('صِل كل كلمة بعكسها:', 'Match each word to its opposite:'), set, null, 2), { tag: 'vocab_ant', lang: 'en' }); };
G.vocab_syn = (r, lang) => { const L = X(lang), set = pick4(r, SYN, x => x[1]); return Object.assign(match(lang, L('صِل كل كلمة بمرادفها:', 'Match each word to its synonym:'), set, null, 2), { tag: 'vocab_syn', lang: 'en' }); };

/* ---------- Arabic (Arabic UI only) ---------- */
const TOOLS = [['كان', 'ترفع المبتدأ وتنصب الخبر'], ['إنّ', 'تنصب المبتدأ وترفع الخبر'], ['لم', 'تجزم الفعل المضارع'], ['لن', 'تنصب الفعل المضارع'], ['في', 'تجر الاسم بعدها'], ['لا الناهية', 'تجزم الفعل المضارع للنهي'], ['كي', 'تنصب الفعل المضارع للتعليل'], ['ليس', 'ترفع المبتدأ وتنصب الخبر للنفي']];
G.ar_tools = (r) => {
  if (r.chance(0.3)) {
    const a = r.pick(TOOLS), truth = r.chance(0.5), b = truth ? a : r.pick(TOOLS.filter(x => x[1] !== a[1]));
    return Object.assign(tf('ar', '«' + a[0] + '» ' + b[1] + '.', truth, '«' + a[0] + '» ' + a[1] + '.', '«' + a[0] + '» ' + a[1] + '.', 2), { tag: 'ar_tools' });
  }
  const set = pick4(r, TOOLS, x => x[1]);
  return Object.assign(match('ar', 'صِل كل أداة بعملها:', set, null, 2), { tag: 'ar_tools' });
};

module.exports = {
  /* [subject, tag, fn, target per language, arabicOnly] */
  plan: [
    ['math', 'exponents', G.exponents, 120], ['math', 'percent', G.percent, 120], ['math', 'trig_special', G.trig_special, 120], ['math', 'logs', G.logs, 120], ['math', 'derivative', G.derivative, 120],
    ['science', 'sci_units', G.sci_units, 160], ['science', 'sci_laws', G.sci_laws, 140], ['science', 'space_science', G.space_science, 140],
    ['english', 'irregular_verbs', G.irregular_verbs, 120], ['english', 'plurals', G.plurals, 100], ['english', 'vocab_ant', G.vocab_ant, 100], ['english', 'vocab_syn', G.vocab_syn, 100],
    ['arabic', 'ar_tools', G.ar_tools, 140, true]
  ]
};
