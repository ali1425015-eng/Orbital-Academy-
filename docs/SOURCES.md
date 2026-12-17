# Data & sources (v9.0)

The local-exhibition judges asked for richer data and clearer sources. This file lists where every part of the content comes from. The same information is shown in the app on the **Sources** page.

## Question bank in numbers

| | Count |
|---|---|
| Total questions | 48,891 |
| Multiple choice | 44,651 |
| Matching (connect 4 pairs) | 3,846 |
| True / false | 394 |
| Primary stage (grades 4–6) | 8,548 (G4 3,467 · G5 2,921 · G6 2,160) |
| Prep + secondary (grades 7–12) + learning track | the rest |

Run `node -e "console.log(require('./data/bank/index.js'))"` or `GET /api/bank/stats` for the live breakdown by subject, grade, concept and type.

## How the questions are made and checked
- Every question comes from a deterministic generator (`generator/*.js`, seed `orbital-academy-bank-v1`), so the bank can be rebuilt exactly with `npm run build`.
- The v9 generators (`gen-primary.js`, `gen-match.js`) were added **after** the old ones, so the IDs and content of all 37,483 v8 questions did not change.
- `tests/test-bank.js` re-computes 16,100 answers independently (arithmetic, times tables, powers, logs, order of operations, matching pairs) and checks every matching / true-false question for structure.

## Curriculum content
- Egyptian Ministry of Education curriculum (grades 4–12) for the concepts and their order: `docs/CURRICULUM_MAP.md`.
- Egyptian Knowledge Bank (EKB) for the science and math lesson coverage.
- SI units and constants: BIPM, *The International System of Units (SI Brochure)*, 9th ed.
- Space-science facts: NASA Science, NASA Space Place (kid level), ESA Kids.

## The 10 journey checkpoints
Each checkpoint shows one fact at the student's age level (simple for primary, precise for prep/secondary) with its source link.

| Stop | Source |
|---|---|
| 🛰️ Earth orbit / مدار الأرض | [NASA — International Space Station facts and figures](https://www.nasa.gov/international-space-station/space-station-facts-and-figures/) |
| 🌕 The Moon / القمر | [NASA Science — Moon](https://science.nasa.gov/moon/) |
| 🔴 Mars / المريخ | [NASA Science — Mars facts](https://science.nasa.gov/mars/facts/) |
| 🪨 Asteroid belt / حزام الكويكبات | [NASA Science — Asteroids](https://science.nasa.gov/solar-system/asteroids/) |
| 🟠 Jupiter / المشتري | [NASA Science — Jupiter facts](https://science.nasa.gov/jupiter/jupiter-facts/) |
| 🪐 Saturn / زحل | [NASA Science — Saturn](https://science.nasa.gov/saturn/) |
| 🔵 Uranus / أورانوس | [NASA Science — Uranus](https://science.nasa.gov/uranus/) |
| 🌀 Neptune / نبتون | [NASA Science — Neptune](https://science.nasa.gov/neptune/) |
| 🤍 Pluto & the Kuiper Belt / بلوتو وحزام كايبر | [NASA Science — Pluto](https://science.nasa.gov/dwarf-planets/pluto/) |
| ✨ Interstellar space / الفضاء بين النجوم | [NASA Science — Voyager fact sheet](https://science.nasa.gov/mission/voyager/fact-sheet/) |

## Research behind the engine
- Pelánek, R. (2016). Applications of the Elo rating system in adaptive educational systems. *Computers & Education*, 98, 169–179.
- Corbett, A. T., & Anderson, J. R. (1994). Knowledge tracing: Modeling the acquisition of procedural knowledge. *User Modeling and User-Adapted Interaction*, 4, 253–278.
- Wise, S. L., & Kong, X. (2005). Response time effort: A new measure of examinee motivation in computer-based tests. *Applied Measurement in Education*, 18(2), 163–183.
- Cepeda, N. J., et al. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. *Psychological Bulletin*, 132(3), 354–380.
- Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. *Psychological Science*, 17(3), 249–255.
- Sailer, M., & Homner, L. (2020). The gamification of learning: A meta-analysis. *Educational Psychology Review*, 32, 77–112.
