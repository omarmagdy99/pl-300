import { LEARNPATH } from './learnpath.js';
import { EXTRAS } from './extras.js';

export const finalId = (section) => 100 + section;
const WEIGHTS = ['—', '25–30%', '25–30%', '25–30%', '15–20%'];
export const SECTIONS = LEARNPATH.map((path, i) => ({
  id: i + 1, uid: path.uid, title: path.title, minutes: path.minutes, url: path.url,
  weight: WEIGHTS[i], parts: path.modules.map((module) => module.title),
}));
export const PARTS = [];
LEARNPATH.forEach((path, section) => path.modules.forEach((module, i) => PARTS.push({
  g: PARTS.length + 1, extras: EXTRAS[PARTS.length + 1] || [], section: section + 1, local: i + 1, ...module,
})));
export const EXAMS = [];
for (const s of SECTIONS) {
  PARTS.filter((p) => p.section === s.id).forEach((p) => EXAMS.push({
    id: p.g, kind: 'part', section: s.id, local: p.local, title: p.title, minutes: p.minutes,
  }));
  EXAMS.push({ id: finalId(s.id), kind: 'final', section: s.id, local: null,
    title: `${s.title} – final exam`, minutes: s.minutes });
}
EXAMS.push({ id: 200, kind: 'mock', section: null, local: null, title: 'PL-300 full mock exam', minutes: 100 });
export const sectionOfPart = (g) => PARTS[g - 1].section;
