import { entities } from './entities.js';

export const normalizeSentence = text => text.trim().replace(/\s+/g, ' ');

export function sentencePieces(text) {
  const pieces = []; let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (!'.?!'.includes(text[i]) || (i + 1 < text.length && !/\s/.test(text[i + 1]))) continue;
    const before = text.slice(start, i + 1);
    if (text[i] === '.' && (/(?:\b(?:e\.g|i\.e|vs)\.)$/i.test(before) || /\d\.\d$/.test(text.slice(Math.max(0, i - 1), i + 2)))) continue;
    pieces.push(text.slice(start, i + 1)); start = i + 1;
  }
  if (start < text.length) pieces.push(text.slice(start));
  return pieces;
}

export const sentenceKey = piece => {
  const key = normalizeSentence(piece);
  return key && /[A-Za-z]/.test(key) && key.length <= 600 ? key : null;
};

function decode(text) {
  return text.replace(/&(#(?:x[\da-f]+|\d+)|[a-z][\da-z]+);/gi, (all, name) => {
    if (name[0] === '#') {
      const code = name[1]?.toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '\ufffd';
    }
    return entities[name] ?? all;
  });
}

export function sentencesFromHtml(html) {
  const result = []; const stack = [];
  const selected = /^(p|li|td|th|h[234]|figcaption|blockquote)$/;
  const skipped = /^(pre|code|script|style|svg|button)$/;
  const voids = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/;
  const tokens = html.match(/<!--[\s\S]*?-->|<![^>]*>|<[^>]*>|[^<]+/g) || [];
  for (const token of tokens) {
    if (token.startsWith('<!--') || token.startsWith('<!')) continue;
    if (token.startsWith('</')) { stack.pop(); continue; }
    if (token.startsWith('<')) {
      const match = /^<\s*([\w:-]+)/.exec(token);
      if (!match) continue;
      const tag = match[1].toLowerCase();
      const classes = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(token);
      const note = classes && /(?:^|\s)note(?:\s|$)/i.test(classes[1] ?? classes[2] ?? classes[3]);
      if (!voids.test(tag) && !/\/\s*>$/.test(token)) stack.push({ selected: selected.test(tag) || note, skipped: skipped.test(tag) });
      continue;
    }
    if (!stack.some(item => item.selected) || stack.some(item => item.skipped)) continue;
    for (const piece of sentencePieces(decode(token))) {
      const key = sentenceKey(piece);
      if (key) result.push(key);
    }
  }
  return result;
}
