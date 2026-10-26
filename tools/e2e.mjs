// End-to-end API check against a running `wrangler dev` (local D1). Needs the real src/questions.js.
// Never run this against production: it registers the admin email.
import { QUESTIONS } from '../src/questions.js';
import { EXAMS, PARTS, SECTIONS, finalId, sectionOfPart } from '../src/course.js';

const BASE = process.env.BASE || 'http://localhost:8787';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

function client() {
  let cookie = '';
  return async (path, method = 'GET', body, extra = {}) => {
    const r = await fetch(BASE + '/api' + path, {
      method, headers: { ...(method !== 'GET' ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...extra },
      body: method !== 'GET' ? JSON.stringify(body || {}) : undefined,
    });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    let data = null; try { data = await r.json(); } catch {}
    return { s: r.status, d: data };
  };
}
const correctFor = (q) => q.type === 'dropdown' ? q.dd.map((d) => d.ans) : q.ans;
const deck = (id) => id === 200 ? QUESTIONS.filter(q => sectionOfPart(q.part) >= 2) : id >= 100 ? QUESTIONS.filter((q) => sectionOfPart(q.part) === id - 100) : QUESTIONS.filter((q) => q.part === id && !q.finalOnly);

// start + submit an exam with all-correct (or all-empty) answers
async function take(c, id, perfect = true) {
  const st = await c(`/exams/${id}/start`, 'POST');
  if (st.s !== 200) return { start: st };
  ok(st.d.questions.every((q) => !JSON.stringify(q).includes('"ans"')), `exam ${id} exposes no answers`);
  const answers = {};
  if (perfect) st.d.questions.forEach((shown) => { const q = QUESTIONS.find(x => x.id === shown.id); const original = correctFor(q); if (['single','multi'].includes(q.type)) { const indices = q.opts.map((o,i) => shown.opts.indexOf(o)); answers[q.id] = q.type === 'single' ? indices[original] : original.map(i => indices[i]); } else answers[q.id] = original; });
  const sub = await c(`/attempts/${st.d.attemptId}/submit`, 'POST', { answers });
  return { start: st, sub };
}

const stamp = Date.now();
const admin = client(), u1 = client(), anon = client(), other = client();

/* ---------- structure ---------- */
ok(EXAMS.length === 28 && PARTS.length === 22 && SECTIONS.length === 5, `course has ${PARTS.length} modules and ${SECTIONS.length} finals`);
ok(EXAMS.every((e) => deck(e.id).length > 0), 'every exam has questions');

/* ---------- accounts ---------- */
let r = await anon('/progress'); ok(r.s === 401, 'anon cannot read progress');
r = await anon('/translate', 'POST', { part: 1, kind: 'unit', index: 0, sentences: ['Power BI is useful.'] }); ok(r.s === 401, 'translation requires login');
r = await anon('/register', 'POST', { name: 'X', email: 'bad', password: 'short' }); ok(r.s === 400, 'validation rejects bad input');
r = await admin('/register', 'POST', { name: 'Omar Admin', email: 'omarmagdy99860@gmail.com', password: 'AdminPass123' });
ok(r.s === 201 && r.d.user.role === 'admin', 'admin email becomes admin on register (Google not configured locally)');
const email = `student${stamp}@example.com`;
r = await u1('/register', 'POST', { name: 'Test Student', email, password: 'StudentPass1' }); ok(r.s === 201 && r.d.user.role === 'user', 'student registers as user');
r = await u1('/register', 'POST', { name: 'Dup', email, password: 'StudentPass1' }); ok(r.s === 409, 'duplicate email rejected');

/* ---------- gating chain, section 1 ---------- */
r = await u1('/progress');
ok(r.d.exams.length === EXAMS.length && r.d.sections.length === SECTIONS.length, `progress lists ${EXAMS.length} exams`);
ok(r.d.exams.filter((x) => x.unlocked).map((x) => x.exam).join() === '1', 'only Part 1.1 unlocked initially');
r = await u1('/extra/5/0'); ok(r.s === 403, 'locked extra blocked');
r = await u1('/content/2'); ok(r.s === 403, 'Part 1.2 content blocked');
r = await u1('/content/1'); ok(r.s === 200 && r.d.units.length > 0 && r.d.minutes > 0, 'Module 1.1 content served');
r = await u1('/learn/1/0'); ok(r.s === 200 && r.d.title?.length > 0 && r.d.html?.length > 0, 'Part 1.1 Microsoft Learn page served');
r = await u1('/extra/5/999'); ok(r.s === 404, 'bad extra index blocked');
r = await u1('/learn/1/999'); ok(r.s === 404, 'unknown Learn page index → 404');
r = await u1('/learn/2/0'); ok(r.s === 403, 'locked part Microsoft Learn page blocked');
r = await u1('/translate', 'POST', { part: 2, kind: 'unit', index: 0, sentences: ['Power BI is useful.'] }); ok(r.s === 403, 'locked translation blocked');
r = await u1('/translate', 'POST', { part: 1, kind: 'unit', index: 0, sentences: Array(61).fill('Power BI is useful.') }); ok(r.s === 400, 'translation rejects more than 60 sentences');
r = await u1('/translate', 'POST', { part: 1, kind: 'unit', index: 0, sentences: ['Power BI is useful.'] }); ok(r.s === 200 || r.s === 503, 'unlocked translation works or reports missing AI binding');
const secondPathFirst = PARTS.find(x=>x.section===2).g;
r = await u1('/content/'+secondPathFirst); ok(r.s === 403, 'Section 2 content blocked');
r = await u1('/exams/2/start', 'POST'); ok(r.s === 403, 'Part 1.2 exam blocked');
r = await u1('/exams/999/start', 'POST'); ok(r.s === 404, 'unknown exam id → 404');

let t = await take(u1, 1, false);
ok(t.sub.d.pct === 0 && !t.sub.d.passed && t.sub.d.nextExam == null, 'empty submit scores 0, nothing unlocks');
ok(t.sub.d.questions.some((q) => q.ans !== undefined && q.exp), 'results reveal answers after submit');
r = await u1(`/attempts/${t.start.d.attemptId}/submit`, 'POST', { answers: {} }); ok(r.s === 409, 'double submit rejected');
const leak = JSON.stringify(t.start.d); ok(!leak.includes('"ans"') && !leak.includes('"exp"'), 'start payload leaks no answers/explanations');
{ const fin = await u1('/exams/101/start', 'POST'); ok(fin.s === 403, 'final still locked (sanity)'); }

t = await take(u1, 1); ok(t.sub.d.pct === 100 && t.sub.d.passed && t.sub.d.nextExam === 2, 'perfect Part 1.1 unlocks Part 1.2');
r = await u1('/content/3'); ok(r.s === 403, 'Part 1.3 still locked');
r = await u1('/exams/200/start', 'POST'); ok(r.s === 403, 'mock locked before all five finals pass');
const firstPathLast = PARTS.filter(x=>x.section===1).at(-1).g;
for (let g = 2; g < firstPathLast; g++) { t = await take(u1, g); ok(t.sub.d.passed && t.sub.d.nextExam === g + 1, `passing part ${g} unlocks part ${g + 1}`); }
r = await u1('/exams/101/start', 'POST'); ok(r.s === 403, 'Section 1 final locked until all modules passed');
t = await take(u1, firstPathLast); ok(t.sub.d.passed && t.sub.d.nextExam === 101, 'passing final module unlocks the Section 1 final');
r = await u1('/content/'+secondPathFirst); ok(r.s === 403, 'Section 2 still locked after final module');
t = await take(u1, 101, false); ok(!t.sub.d.passed && t.start.d.limitSeconds === Math.max(45, Math.ceil(Math.min(20, deck(101).length) * 1.25)) * 60, 'final is timed (>= 45 min) and can fail');
r = await u1('/content/'+secondPathFirst); ok(r.s === 403, 'Section 2 locked after failing the final');
t = await take(u1, 101); ok(t.sub.d.passed && t.sub.d.nextExam === secondPathFirst && t.sub.d.total === Math.min(20, deck(101).length), 'passing the final unlocks Section 2');

/* ---------- later sections: each needs the previous section's final ---------- */
// walk sections in order: section 1's final already passed above, so section 2 is open
for (const sec of SECTIONS.slice(1)) {
  const parts = PARTS.filter((p) => p.section === sec.id);
  r = await u1('/content/' + parts[0].g); ok(r.s === 200, `Section ${sec.id} opens after the previous final`);
  r = await u1('/exams/' + finalId(sec.id) + '/start', 'POST'); ok(r.s === 403, `Section ${sec.id} final locked until its parts are passed`);
  for (const p of parts) { t = await take(u1, p.g); ok(t.sub.d.passed, `Part ${sec.id}.${p.local} passed (${t.sub.d.total} questions)`); }
  const after = PARTS.find((p) => p.section === sec.id + 1);
  if (after) { r = await u1('/content/' + after.g); ok(r.s === 403, `Section ${sec.id + 1} still locked before the Section ${sec.id} final`); }
  t = await take(u1, finalId(sec.id));
  const last = SECTIONS[SECTIONS.length - 1].id === sec.id;
  ok(t.sub.d.passed && t.sub.d.total === Math.min(20, deck(finalId(sec.id)).length), `Section ${sec.id} final passed (${t.sub.d.total} questions)`);
  ok(last ? t.sub.d.nextExam === 200 : t.sub.d.nextExam === PARTS.find((p) => p.section === sec.id + 1).g, last ? 'last final ends the programme' : `Section ${sec.id + 1} unlocked by the final`);
}
for (const p of PARTS) { r = await u1('/content/' + p.g); if (r.s !== 200 || r.d.units.length !== p.units.length) ok(false, 'content ' + p.g); }
ok(true, 'all parts are served once unlocked');
for (const p of PARTS) for (let i=0; i<p.extras.length; i++) { const ex=await admin(`/extra/${p.g}/${i}`); ok(ex.s===200 && ex.d.html?.length>100 && !/<img[^>]+src=["'](?!https?:)/i.test(ex.d.html), `extra ${p.g}/${i} has text and absolute images`); }
r = await u1('/progress'); ok(r.d.exams.every((x) => x.kind === 'mock' ? x.unlocked : x.passed && x.unlocked), 'dashboard shows finals passed and mock unlocked');
t = await take(u1, 200); ok(t.start.d.questions.length === 50 && t.start.d.limitSeconds === 6000 && t.sub.d.scaledScore === 1000 && t.sub.d.breakdown.length === 4, 'mock has 50 questions, 100 minutes, scaled score and area breakdown');
const seen = new Set(); for (let i=0;i<5;i++) { const attempt=await take(u1,5); seen.add(attempt.start.d.questions.map(q=>q.id).sort().join(',')); } ok(seen.size>1,'module retakes draw different sets from larger pool');

/* ---------- tampering / isolation ---------- */
await other('/register', 'POST', { name: 'Other', email: `o${stamp}@example.com`, password: 'OtherPass12' });
r = await other('/exams/1/start', 'POST'); const a3 = r.d;
r = await other(`/attempts/${a3.attemptId}/submit`, 'POST', { answers: Object.fromEntries(a3.questions.map(q => [q.id, 'x'])) });
ok(r.s === 200 && r.d.pct === 0, 'garbage answers just score 0');
r = await u1(`/attempts/${a3.attemptId}`); ok(r.s === 404, "user cannot read another user's attempt");
r = await u1('/logout', 'POST', {}, { Origin: 'https://evil.example' }); ok(r.s === 403, 'cross-origin POST blocked');

/* ---------- admin ---------- */
r = await u1('/admin/overview'); ok(r.s === 403, 'student blocked from admin API');
r = await admin('/admin/overview'); ok(r.s === 200 && r.d.funnel.length === EXAMS.length && r.d.totals.users >= 3, 'admin overview lists every exam');
ok(r.d.hardest.length > 0, 'hardest questions computed');
r = await admin('/admin/users'); const stu = r.d.users.find((x) => x.email === email);
ok(stu && stu.parts_passed === PARTS.length && stu.finals_passed === SECTIONS.length, 'admin list shows all parts and finals passed');
const o = r.d.users.find((x) => x.email === `o${stamp}@example.com`);
r = await admin(`/admin/users/${o.id}/unlock`, 'POST', { exam: secondPathFirst, unlock: true }); ok(r.s === 200, 'admin unlocks Part 2.1 for another user');
r = await other('/content/'+secondPathFirst); ok(r.s === 200, 'override opens Part 2.1');
r = await other('/content/'+(secondPathFirst+1)); ok(r.s === 403, 'override opens only that part');
r = await admin(`/admin/users/${o.id}/unlock`, 'POST', { exam: secondPathFirst, unlock: false }); r = await other('/content/'+secondPathFirst); ok(r.s === 403, 'override removal locks again');
r = await admin(`/admin/users/${o.id}/unlock`, 'POST', { exam: 999, unlock: true }); ok(r.s === 400, 'invalid unlock id rejected');
r = await admin(`/admin/users/${stu.id}`); ok(r.s === 200 && r.d.exams.length === EXAMS.length, 'admin user detail lists every exam');
r = await admin('/admin/users/1/delete', 'POST'); ok(r.s === 400, 'admin cannot delete self');
r = await admin(`/admin/users/${stu.id}/reset-progress`, 'POST'); r = await u1('/progress'); ok(r.d.exams.filter((x) => x.unlocked).length === 1, 'reset progress re-locks everything');
r = await admin(`/admin/users/${stu.id}/delete`, 'POST'); ok(r.s === 200, 'admin deletes user');

console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
