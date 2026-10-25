# PL-300 Prep

Study Microsoft’s official PL-300 training course inside the app, then take gated practice exams. The course follows the Microsoft Learn catalog: 5 learning paths, 22 modules, and 190 units in official order. Microsoft’s durations appear at each level. Unit content loads from Microsoft Learn when opened.

**Live:** https://pl300-prep.omarmagdy99860.workers.dev

## Features
- Email/password and Google sign-in with saved progress
- One practice exam per module (70% passing score); the next module unlocks after a pass
- One timed final per learning path; passing it opens the next path
- User dashboard with progress, scores, attempt history, and study durations
- Admin dashboard with users, funnel, hardest questions, unlock overrides, and password reset

## Stack
Cloudflare Workers (static assets + API) · D1 (SQLite) · vanilla JavaScript SPA · no build step for the app.

## Layout
| Path | What |
|---|---|
| `tools/build-learnpath.mjs` | Builds the course data from the public Microsoft Learn catalog |
| `src/learnpath.js` | Generated official paths, modules, units, URLs, and durations |
| `src/course.js` | Module and learning path exam IDs |
| `src/worker.js` | API, auth, Learn unit rendering, grading, and gating |
| `src/questions.example.js` | Template for the private question bank |
| `src/questions.js` | Private, git-ignored questions with answers |
| `public/index.html` | SPA front end |
| `migrations/` | D1 schema and progress reset for the new exam IDs |
| `tools/e2e.mjs` | API end-to-end test, requiring the real question bank |

The correct answers live only on the server. Copy `src/questions.example.js` to `src/questions.js` for a new installation. Module exams use questions with the matching `part` and without `finalOnly`; a path final uses questions from that path's modules.

Question types are `single` (`opts`, index `ans`), `multi` (`opts`, array `ans`), `yesno` (`st`, Boolean array `ans`), `dropdown` (`tpl` with `{0}` placeholders and `dd` entries), `match` (`values`, `targets`, value-index array `ans`), and `order` (`items`, ordered item-index array `ans`). An `order` item can be a distractor absent from `ans`. A drop-down template can contain `<pre class="code">` for DAX or M. Case questions use `caseId` and may be `finalOnly`; `CASES` entries have a `tabs` array with at least Overview, Existing environment, and Requirements. Keep all answers and explanations in `src/questions.js` and end each explanation with its supporting `(Learn: <module title> - <unit title>)` citation.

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
