# PL-300 Prep

Study Microsoft’s official PL-300 training course inside the app, then take gated practice exams. The course follows the Microsoft Learn catalog: 5 learning paths, 22 modules, and 190 units in official order. Microsoft’s durations appear at each level. Unit content loads from Microsoft Learn when opened.

**Live:** https://pl300-prep.omarmagdy99860.workers.dev

## Features
- Email/password and Google sign-in with saved progress
- One practice exam per module (six randomly drawn questions, 70% passing score); the next module unlocks after a pass
- One timed final per learning path (20 randomly drawn questions); passing it opens the next path
- A 50-question, 100-minute full mock exam after all five finals, scored out of 1000 with four skill-area breakdowns
- Official Microsoft Learn documentation as clearly badged EXTRA reading for exam skills outside the training path
- Optional Arabic hover or tap translations for Learn units and EXTRA study pages; off by default and absent from exams and dashboards
- User dashboard with progress, scores, attempt history, and study durations
- Admin dashboard with users, funnel, hardest questions, unlock overrides, and password reset

## Stack
Cloudflare Workers (static assets + API) · D1 (SQLite) · vanilla JavaScript SPA · no build step for the app.

## Layout
| Path | What |
|---|---|
| `tools/build-learnpath.mjs` | Builds the course data from the public Microsoft Learn catalog |
| `src/learnpath.js` | Generated official paths, modules, units, URLs, and durations |
| `src/course.js` | Module, learning path, and mock exam IDs |
| `src/extras.js` | Curated EXTRA documentation pages and estimated reading times |
| `src/worker.js` | API, auth, Learn unit rendering, grading, and gating |
| `src/questions.example.js` | Template for the private question bank |
| `src/questions.js` | Private, git-ignored questions with answers |
| `public/index.html` | SPA front end |
| `migrations/` | D1 schema and progress reset for the new exam IDs |
| `tools/e2e.mjs` | API end-to-end test, requiring the real question bank |

The correct answers live only on the server. Copy `src/questions.example.js` to `src/questions.js` for a new installation. Module exams draw up to six questions from the matching `part` without `finalOnly`; path finals draw up to 20 from that path. Retakes draw again, and single/multi options are shuffled per attempt. Drawn IDs are stored with each attempt. The full mock draws 14 Prepare, 14 Model, 14 Visualize, and 8 Manage questions, including one case study, from paths 2?5.

Question types are `single` (`opts`, index `ans`), `multi` (`opts`, array `ans`), `yesno` (`st`, Boolean array `ans`), `dropdown` (`tpl` with `{0}` placeholders and `dd` entries), `match` (`values`, `targets`, value-index array `ans`), and `order` (`items`, ordered item-index array `ans`). An `order` item can be a distractor absent from `ans`. A drop-down template can contain `<pre class="code">` for DAX or M. Set optional `extra: true` for a question based on an EXTRA documentation page; it adds a visible tag in the exam and review. Case questions use `caseId` and may be `finalOnly`; `CASES` entries have a `tabs` array with at least Overview, Existing environment, and Requirements. Keep all answers and explanations in `src/questions.js` and end each explanation with its supporting `(Learn: <module title> - <unit title>)` citation.

## Run locally
```bash
npm install
npm run build:learnpath
npm run db:local
npm run dev
node tools/e2e.mjs
```

## Deploy
```bash
npx wrangler d1 create pl300-db
npm run db:remote
npm run deploy
```
Set `ADMIN_EMAILS` in `wrangler.jsonc`. An email on that list becomes admin when it registers.

Unofficial practice exams, not affiliated with or endorsed by Microsoft. Study units are attributed to Microsoft Learn.

EXTRA pages are official Microsoft Learn documentation, separate from the Microsoft training path and its duration totals. Reading times are approximate, based on article length at roughly 200 words per minute.

The study page's **عربي** switch saves its setting in the browser. Translations use Workers AI `@cf/google/gemma-4-26b-a4b-it` with `@cf/meta/llama-3.3-70b-instruct-fp8-fast` as fallback. Successful sentence translations are shared permanently in D1's `translations` table (migration 0005). Requests require an unlocked study page and accept 1–60 sentences of at most 600 characters each, with a limit of 300 calls per user per hour. Local dev without an AI binding returns HTTP 503 for translation requests.
