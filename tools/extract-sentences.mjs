import { PARTS } from '../src/course.js';
import { sentencesFromHtml, sentenceKey } from '../public/sentences.js';
import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.env.BASE || 'http://127.0.0.1:8811';
const wrangler = new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
let server, persist, config;
if (!process.env.BASE) {
  persist = await mkdtemp(join(tmpdir(), 'pl300-extract-'));
  execFileSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'pl300-db', '--local', '--persist-to', persist], { stdio: 'inherit' });
  config = new URL('../wrangler.extract.jsonc', import.meta.url);
  await writeFile(config, (await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8')).replace(/    "GOOGLE_CLIENT_ID": [^\n]+\n/, '').replace(/("ADMIN_EMAILS": [^\n]+),/, '$1'));
  server = spawn(process.execPath, [wrangler, 'dev', '--config', 'wrangler.extract.jsonc', '--port', '8811', '--local', '--persist-to', persist], { stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', () => {});
  server.stderr.on('data', chunk => process.stderr.write(chunk));
}
try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try { const response = await fetch(base + '/api/me'); if (response.ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  if (!ready) throw new Error('Local Wrangler did not start');
  const stamp = Date.now();
  const email = process.env.EXTRACT_EMAIL || 'omarmagdy99860@gmail.com';
  const password = process.env.EXTRACT_PASSWORD || `Extract-${stamp}!`;
  const auth = await fetch(base + '/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Arabic extractor', email, password }) });
  let login = auth;
  if (auth.status === 409) login = await fetch(base + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  if (!login.ok) throw new Error(`Extractor admin login failed: ${login.status}. Set EXTRACT_EMAIL and EXTRACT_PASSWORD for this local database.`);
  const cookie = login.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw new Error('No auth cookie');
  await mkdir(new URL('../content/ar/', import.meta.url), { recursive: true });
  let totalPages = 0, totalSentences = 0, totalChars = 0, disappeared = 0;
  for (const module of PARTS) {
    const pages = [];
    const oldPath = new URL(`../content/ar/${module.g}.json`, import.meta.url);
    let old; try { old = JSON.parse(await readFile(oldPath, 'utf8')); } catch {}
    for (const kind of ['unit', 'extra']) {
      const entries = kind === 'unit' ? module.units : module.extras;
      for (let index = 0; index < entries.length; index++) {
        const entry = entries[index];
        const response = await fetch(`${base}/api/${kind === 'unit' ? 'learn' : 'extra'}/${module.g}/${index}`, { headers: { cookie } });
        if (!response.ok) throw new Error(`${module.g} ${kind} ${index}: HTTP ${response.status} ${await response.text()}`);
        const data = await response.json();
        const oldPage = old?.pages.find(page => page.kind === kind && page.index === index);
        const keys = [sentenceKey(module.title), sentenceKey(entry.title), sentenceKey(data.title), ...sentencesFromHtml(data.html)].filter(Boolean);
        const sentences = Object.fromEntries([...new Set(keys)].map(key => [key, oldPage?.sentences?.[key] || '']));
        for (const key of Object.keys(oldPage?.sentences || {})) if (!(key in sentences)) { console.log(`DISAPPEARED ${module.g} ${kind} ${index}: ${key}`); disappeared++; }
        pages.push({ kind, index, title: entry.title, url: entry.url, sentences });
      }
    }
    const moduleData = { module: module.g, title: module.title, pages };
    await writeFile(oldPath, JSON.stringify(moduleData, null, 2) + '\n');
    const count = pages.reduce((n, page) => n + Object.keys(page.sentences).length, 0);
    const chars = pages.reduce((n, page) => n + Object.keys(page.sentences).reduce((m, key) => m + key.length, 0), 0);
    totalPages += pages.length; totalSentences += count; totalChars += chars;
    console.log(`${module.g}\t${pages.length}\t${count}\t${chars}`);
  }
  console.log(`TOTAL\t${totalPages}\t${totalSentences}\t${totalChars}\nDisappeared: ${disappeared}`);
} finally { server?.kill(); if (config) await unlink(config).catch(() => {}); }
