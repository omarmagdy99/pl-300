import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PARTS } from '../src/course.js';

const out = process.argv[2] || join(tmpdir(), 'pl300-units');
await mkdir(out, { recursive: true });
const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&(?:nbsp|amp|lt|gt|quot|apos);/g, (m) => ({ '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" })[m]);
function content(html) {
  const start = html.search(/<div\b[^>]*\bid=["']module-unit-content["'][^>]*>/i);
  if (start < 0) throw new Error('module-unit-content missing');
  const opening = html.slice(start).match(/^<div\b[^>]*>/i)[0];
  let depth = 1, end = start + opening.length;
  const tags = /<\/?div\b[^>]*>/gi; tags.lastIndex = end;
  while (depth && (end = tags.exec(html)?.index) != null) {
    const tag = html.slice(end).match(/^<\/?div\b[^>]*>/i)[0];
    depth += tag.startsWith('</') ? -1 : 1;
    if (!depth) break;
  }
  const body = html.slice(start + opening.length, end)
    .replace(/<(script|style|form)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(?:p|h[1-6]|li|tr|td|th|pre|br|ul|ol|table|blockquote)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '');
  return decode(body).replace(/\r/g, '').split('\n').map((s) => s.trim()).filter(Boolean).join('\n');
}
for (const part of PARTS) {
  const lines = [`Module ${part.g}: ${part.title}`, part.url];
  for (const unit of part.units.filter((u) => u.kind !== 'check')) {
    const response = await fetch(unit.url);
    if (!response.ok) throw new Error(`${response.status} ${unit.url}`);
    lines.push(`\n## ${unit.title}\n${unit.url}\n${content(await response.text())}`);
  }
  await writeFile(join(out, `${String(part.g).padStart(2, '0')}.txt`), lines.join('\n') + '\n');
  console.log(`${part.g}: ${part.title}`);
}
