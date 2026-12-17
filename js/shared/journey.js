/* The space journey: 10 checkpoints from Earth orbit to interstellar space.
   A checkpoint is a place the ship reaches BEFORE it breaks down. Once reached it is
   saved, and the student can (a) be sent back to it when the ship fails and (b) start
   a later mission from it. Every stop carries one fact for young students, one for
   older students, and the source of both facts, so the content is traceable.
   Used by the browser and by the Node server. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.OA = root.OA || {}).Journey = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var NASA = 'NASA Science';
  var STOPS = [
    { id: 'leo', icon: '🛰️', color: '#2E90FA', ar: 'مدار الأرض', en: 'Earth orbit',
      kidAr: 'محطة الفضاء الدولية تدور حول الأرض مرة كل 90 دقيقة تقريباً، فيرى روّادها نحو 16 شروقاً للشمس كل يوم!',
      kidEn: 'The International Space Station circles Earth about every 90 minutes, so its crew sees about 16 sunrises every day!',
      proAr: 'تدور المحطة الدولية على ارتفاع نحو 400 km بسرعة تقارب 28,000 km/h؛ هذه السرعة المماسية هي ما يوازن جاذبية الأرض فيبقيها في مدارها.',
      proEn: 'The ISS orbits about 400 km up at roughly 28,000 km/h; that sideways speed balances Earth\'s gravity and keeps it in orbit.',
      src: 'NASA — International Space Station facts and figures', url: 'https://www.nasa.gov/international-space-station/space-station-facts-and-figures/' },
    { id: 'moon', icon: '🌕', color: '#98A2B3', ar: 'القمر', en: 'The Moon',
      kidAr: 'لا يوجد هواء ولا رياح على القمر، لذلك تبقى آثار أقدام رواد أبولو كما هي لسنوات طويلة جداً.',
      kidEn: 'The Moon has no air or wind, so the Apollo astronauts\' footprints can stay there for a very long time.',
      proAr: 'متوسط بعد القمر عن الأرض نحو 384,400 km، وجاذبيته نحو 1.62 m/s² أي قرابة سدس جاذبية الأرض.',
      proEn: 'The Moon is on average about 384,400 km from Earth, and its surface gravity is about 1.62 m/s² — roughly one sixth of Earth\'s.',
      src: NASA + ' — Moon', url: 'https://science.nasa.gov/moon/' },
    { id: 'mars', icon: '🔴', color: '#F04438', ar: 'المريخ', en: 'Mars',
      kidAr: 'المريخ أحمر لأن تربته فيها صدأ (أكسيد الحديد)، وفيه أكبر بركان في المجموعة الشمسية: أوليمبوس مونس.',
      kidEn: 'Mars looks red because its soil contains rust (iron oxide), and it has the biggest volcano in the Solar System: Olympus Mons.',
      proAr: 'جاذبية المريخ نحو 3.71 m/s² (قرابة 38% من جاذبية الأرض)، ويومه نحو 24.6 ساعة.',
      proEn: 'Gravity on Mars is about 3.71 m/s² (about 38% of Earth\'s), and a Martian day lasts about 24.6 hours.',
      src: NASA + ' — Mars facts', url: 'https://science.nasa.gov/mars/facts/' },
    { id: 'belt', icon: '🪨', color: '#B54708', ar: 'حزام الكويكبات', en: 'Asteroid belt',
      kidAr: 'بين المريخ والمشتري ملايين الصخور الفضائية، وأكبرها «سيريس» وهو كوكب قزم.',
      kidEn: 'Between Mars and Jupiter float millions of space rocks; the biggest, Ceres, is a dwarf planet.',
      proAr: 'رغم كثرة الكويكبات فإن المسافات بينها كبيرة جداً، لذلك عبرته مركبات فضائية كثيرة دون أن تصطدم بشيء.',
      proEn: 'Although there are so many asteroids, they are very far apart, so many spacecraft have crossed the belt without hitting anything.',
      src: NASA + ' — Asteroids', url: 'https://science.nasa.gov/solar-system/asteroids/' },
    { id: 'jupiter', icon: '🟠', color: '#F79009', ar: 'المشتري', en: 'Jupiter',
      kidAr: 'المشتري أكبر كواكب المجموعة الشمسية، وفيه عاصفة عملاقة اسمها «البقعة الحمراء العظيمة» أكبر من الأرض.',
      kidEn: 'Jupiter is the largest planet, and its Great Red Spot is a giant storm bigger than Earth.',
      proAr: 'المشتري يدور حول نفسه في نحو 10 ساعات فقط، فهو صاحب أقصر يوم بين الكواكب.',
      proEn: 'Jupiter spins once in only about 10 hours — the shortest day of any planet.',
      src: NASA + ' — Jupiter facts', url: 'https://science.nasa.gov/jupiter/jupiter-facts/' },
    { id: 'saturn', icon: '🪐', color: '#FDB022', ar: 'زحل', en: 'Saturn',
      kidAr: 'حلقات زحل مصنوعة من قطع ثلج وصخور، بعضها صغير كحبة رمل وبعضها كبير كبيت.',
      kidEn: 'Saturn\'s rings are made of chunks of ice and rock — some as small as sand grains, some as big as houses.',
      proAr: 'متوسط كثافة زحل أقل من كثافة الماء (نحو 0.69 g/cm³).',
      proEn: 'Saturn\'s average density is lower than water\'s (about 0.69 g/cm³).',
      src: NASA + ' — Saturn', url: 'https://science.nasa.gov/saturn/' },
    { id: 'uranus', icon: '🔵', color: '#36BFFA', ar: 'أورانوس', en: 'Uranus',
      kidAr: 'أورانوس يدور وهو «نائم على جنبه»، كأنه كرة تتدحرج حول الشمس.',
      kidEn: 'Uranus spins lying on its side, like a ball rolling around the Sun.',
      proAr: 'محور دوران أورانوس مائل بنحو 98 درجة، ولونه الأزرق المخضر سببه غاز الميثان.',
      proEn: 'Uranus\'s axis is tilted about 98 degrees, and methane gas gives it its blue-green colour.',
      src: NASA + ' — Uranus', url: 'https://science.nasa.gov/uranus/' },
    { id: 'neptune', icon: '🌀', color: '#444CE7', ar: 'نبتون', en: 'Neptune',
      kidAr: 'نبتون أبعد الكواكب عن الشمس، ورياحه أسرع رياح في المجموعة الشمسية.',
      kidEn: 'Neptune is the farthest planet from the Sun and has the fastest winds in the Solar System.',
      proAr: 'تحتاج سنة نبتون (دورة واحدة حول الشمس) نحو 165 سنة أرضية، وتتجاوز رياحه 2,000 km/h.',
      proEn: 'One Neptune year (one orbit of the Sun) takes about 165 Earth years, and its winds exceed 2,000 km/h.',
      src: NASA + ' — Neptune', url: 'https://science.nasa.gov/neptune/' },
    { id: 'pluto', icon: '🤍', color: '#D0D5DD', ar: 'بلوتو وحزام كايبر', en: 'Pluto & the Kuiper Belt',
      kidAr: 'على بلوتو منطقة ثلجية كبيرة على شكل قلب صوّرتها مركبة «نيو هورايزنز».',
      kidEn: 'Pluto has a big icy region shaped like a heart, photographed by the New Horizons spacecraft.',
      proAr: 'صُنّف بلوتو كوكباً قزماً عام 2006، وزارته مركبة نيو هورايزنز في يوليو 2015.',
      proEn: 'Pluto was reclassified as a dwarf planet in 2006, and New Horizons flew past it in July 2015.',
      src: NASA + ' — Pluto', url: 'https://science.nasa.gov/dwarf-planets/pluto/' },
    { id: 'interstellar', icon: '✨', color: '#7A5AF8', ar: 'الفضاء بين النجوم', en: 'Interstellar space',
      kidAr: 'مركبة «فوييجر 1» انطلقت عام 1977 وما زالت تسافر، وهي أبعد شيء صنعه الإنسان!',
      kidEn: 'Voyager 1 launched in 1977 and is still travelling — it is the farthest human-made object!',
      proAr: 'عبرت فوييجر 1 حدود الغلاف الشمسي (الهليوبوز) إلى الفضاء بين النجوم عام 2012.',
      proEn: 'Voyager 1 crossed the heliopause into interstellar space in 2012.',
      src: NASA + ' — Voyager fact sheet', url: 'https://science.nasa.gov/mission/voyager/fact-sheet/' }
  ];
  function stop(i) { return STOPS[Math.max(0, Math.min(STOPS.length - 1, i | 0))]; }
  function name(i, lang) { var s = stop(i); return lang === 'en' ? s.en : s.ar; }
  /* young students (primary) get the simple fact, everyone else the precise one */
  function fact(i, lang, stage) { var s = stop(i), kid = stage === 'primary'; return lang === 'en' ? (kid ? s.kidEn : s.proEn) : (kid ? s.kidAr : s.proAr); }
  return { STOPS: STOPS, LAST: STOPS.length - 1, stop: stop, name: name, fact: fact };
});
