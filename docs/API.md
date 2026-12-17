# REST API

All endpoints are JSON. Authenticated endpoints need `Authorization: Bearer <token>` (returned by signup/login/google).

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | – | version, question count, AI provider, Google client id, ML model AUCs |
| GET | `/api/bank/stats` | – | counts per subject/grade/concept/difficulty |
| POST | `/api/auth/signup` | – | `{username, password, gradeLevel (4–12, or 0 = learning track), role?: 'student'|'teacher', classCode?, displayName?, avatar?}` → `{token, user}` |
| POST | `/api/auth/login` | – | `{username, password, gradeLevel?}` → `{token, user}` |
| POST | `/api/auth/google` | – | `{credential (Google ID token), gradeLevel?}` → `{token, user}` (501 if `GOOGLE_CLIENT_ID` not set) |
| GET / PATCH | `/api/me` | ✓ | read / update `gradeLevel, avatar, displayName, classCode` |
| GET | `/api/questions?subject&grade&limit&difficulty&lang` | ✓ | `fetchQuestions` — random sample; students never receive `correctOptionIndex` |
| POST | `/api/missions` | ✓ | `{subject, mode: 'time'|'count', durationSec (time) or target (count, 5–50)}` → mission. School grades: `math|science|english|arabic`; learning track (grade 0): `iq|lenglish|lscience|lmath`. The subject is fixed for the whole mission. |
| POST | `/api/missions/:id/next` | ✓ | `{focus, tabSwitches, sinceBreakMin, lang: 'ar'|'en'}` (lang picks the question pool — every subject has an Arabic and an English pool; Arabic grammar only exists in `ar`; 409 `mission_complete` when a count mission is done) → adaptive question + `predicted`, `risk`, `riskThreshold`, `mastery` |
| POST | `/api/missions/:id/answer` | ✓ | `{questionId, selected (-1 = timeout), ms, hidden, usedHint}` → `{correct, correctOptionIndex, explanation, note, xp, combo, focus, mastery, rapid, badges...}` |
| POST | `/api/missions/:id/fifty` | ✓ | `{questionId}` → `{remove:[i,j]}` (server picks two wrong options, ½ XP) |
| POST | `/api/missions/:id/end` | ✓ | `{survived}` → bonus, level, rank, new badges, summary |
| POST | `/api/tutor` | ✓ | `{questionId, selected, lang}` → `{text, provider}` (LLM, cached; falls back to the curriculum explainer) |
| POST | `/api/tutor/ask` | ✓ | `{questionId, message, missionId, lang}` → follow-up answer (LLM only) |
| GET | `/api/leaderboard/public` | – | top 5 (login screen) |
| GET | `/api/leaderboard?scope=global|grade|class|weekly` | ✓ | top 10 + my rank |
| GET | `/api/progress` | ✓ | Elo per subject, BKT mastery per concept, reviews due, badges, recent missions, daily activity |
| GET | `/api/me/answers.csv` | ✓ | my answer log |
| POST / GET | `/api/classes` | teacher | create a class (`{name}` → `{code}`) / list mine |
| GET | `/api/classes/:code` | teacher | students (XP, accuracy, focus, rapid-guess rate, weakest concepts) + class concept mastery |
| GET | `/api/classes/:code/answers.csv` | teacher | full answer log for research |

Anti-cheat rules (in `js/shared/service.js`): an answer is accepted only for the question the server last served in that mission, once; client response time is capped by the server-measured time; rapid guesses earn 0 XP; "survived" requires ≥90% of the mission time and ≥3 answers; the completion bonus scales with the fraction of the mission actually flown.

## v9.0 — checkpoints and Space Trip Day (school exams)

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/missions` | student | also accepts `startCp` (start from a reached checkpoint) and `examCode` (start a class exam: one attempt, per-student order) |
| POST | `/api/missions/:id/checkpoint` | student | `{idx}` — saves a reached journey stop; the server checks enough questions were answered |
| POST | `/api/missions/:id/breakdown` | student | ship broke: return to the last checkpoint (limited returns per stage) |
| POST | `/api/missions/:id/answer` | student | for matching questions `selected` is an array of 4 display indices; reply has `matchKey` and `matched`. During an exam the key is hidden |
| POST / GET | `/api/exams` | teacher / student | teacher: create `{title, classCode, subject, grade, count, minutes, lang}` or list with taken counts; student: open trips for my class and grade |
| GET | `/api/exams/:code` | teacher | results: scores, time, farthest stop, breakdowns, rapid guesses, per-question success rate |
| POST | `/api/exams/:code/close` | teacher | close the trip |
| GET | `/api/exams/:code/results.csv` | teacher | CSV export |

During an active exam the tutor (`/api/tutor/ask`) returns 403 `exam_no_tutor`, 50/50 is unavailable, and the full review is returned by `/end`.
