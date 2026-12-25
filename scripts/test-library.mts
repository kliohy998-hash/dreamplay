import { seedApps, CATEGORIES } from '../src/seed.ts';
import { localBuild, normalizeSpec } from '../src/ai.ts';
import { ALL_TEMPLATES } from '../src/types.ts';

let fail = 0;
function check(cond: boolean, msg: string) { if (!cond) { console.log('FAIL', msg); fail++; } else console.log('OK', msg); }

const apps = seedApps();
check(apps.length >= 36, `biblioteca com ${apps.length} miniapps (minimo 36)`);
for (const c of CATEGORIES) {
  const n = apps.filter(a => a.category === c).length;
  check(n >= 3, `categoria ${c}: ${n} miniapps (minimo 3)`);
}
for (const t of ALL_TEMPLATES) {
  const n = apps.filter(a => a.spec.template === t).length;
  check(n >= 1, `motor ${t}: ${n} miniapps na biblioteca`);
}
const ids = new Set(apps.map(a => a.id));
check(ids.size === apps.length, 'ids unicos na biblioteca');
for (const a of apps) {
  const sp = a.spec;
  const bad: string[] = [];
  if (!ALL_TEMPLATES.includes(sp.template)) bad.push('template');
  if (!sp.items || sp.items.length < 4) bad.push('items<4');
  if (!sp.questions || sp.questions.length < 2) bad.push('questions<2');
  if (sp.questions && sp.questions.some(q => q.answer < 0 || q.answer >= q.options.length || q.options.length < 2)) bad.push('question invalida');
  if (!sp.story || !sp.story.some(n => n.id === 'start')) bad.push('story sem start');
  if (!sp.wheel || sp.wheel.length < 4) bad.push('wheel<4');
  if (!sp.votes || sp.votes.length < 2 || sp.votes.some(v => typeof v.votes !== 'number' || !v.label)) bad.push('votes invalidos');
  if (!sp.giftMessage || !sp.giftMessage.trim()) bad.push('giftMessage vazio');
  if (!sp.giftEmoji || !sp.giftEmoji.trim()) bad.push('giftEmoji vazio');
  if (!sp.scenarios || sp.scenarios.length < 2 || sp.scenarios.some(sc => !sc.text || sc.options.length < 2 || sc.options.some(o => typeof o.mood !== 'number'))) bad.push('scenarios invalidos');
  if (bad.length) { console.log('FAIL', a.id, a.title, bad.join(',')); fail++; }
}
console.log('OK todos os specs da biblioteca validados');
for (const t of ALL_TEMPLATES) {
  const b = localBuild({ prompt: 'teste festa roleta', category: 'Jogos', template: t, character: '🚀', color1: '#111111', color2: '#222222', speed: 1, targetScore: 10, levels: 3, seed: 5 });
  const sp = b.spec;
  const ok = sp.wheel.length >= 4 && sp.votes.length >= 2 && !!sp.giftMessage.trim() && sp.scenarios.length >= 2
    && sp.questions.every(q => q.answer >= 0 && q.answer < q.options.length)
    && sp.story.some(n => n.id === 'start');
  check(ok, `localBuild ${t} gera spec completo`);
}
const old = localBuild({ prompt: 'x', category: 'Jogos', template: 'catch', character: '🚀', color1: '#111111', color2: '#222222', speed: 1, targetScore: 10, levels: 3, seed: 1 }).spec;
const legacy = { template: old.template, color1: old.color1, color2: old.color2, character: old.character, speed: old.speed, targetScore: old.targetScore, levels: old.levels, items: old.items, questions: old.questions, story: old.story } as typeof old;
const migrated = normalizeSpec(legacy);
check(migrated.wheel.length >= 4 && migrated.votes.length >= 2 && migrated.scenarios.length >= 2 && !!migrated.giftMessage.trim(), 'normalizeSpec migra spec da 1.0.0 para a 2.0.0');
if (fail) { console.error('LIBRARY TEST FAILED', fail); process.exit(1); }
console.log('LIBRARY TEST PASSED');
