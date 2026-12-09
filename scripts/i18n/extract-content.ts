/**
 * Collects every English content string shown to citizens (services, requirements, steps, FAQs, facts,
 * form maps, sample notes) into i18n-work/content.en.json as { key: text }, for translation.
 * usage: npx tsx scripts/i18n/extract-content.ts
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { serviceRegistry } from '../../src/data/services/registry';
import { contentKey } from '../../src/lib/i18n-content/key';
import { allSamples } from '../../src/data/samples';

const out: Record<string, string> = {};
const add = (text: string | undefined | null) => {
  const t = text?.trim();
  if (!t || t.length < 2 || /^https?:\/\//.test(t)) return;
  out[contentKey(t)] = t.replace(/\s+/g, ' ');
};

for (const { service, steps, facts } of serviceRegistry) {
  [service.name, service.department, service.shortDescription, service.description, service.feesNote, service.processingTimeNote].forEach(add);
  service.eligibilitySummary.forEach(add);
  service.procedureSteps.forEach(add);
  for (const r of service.requirements) [r.title, r.description, r.howToGet, r.notes].forEach(add);
  for (const f of service.faqs) { add(f.question); add(f.answer); }
  for (const q of service.eligibilityQuestions) { add(q.prompt); q.options?.forEach((o) => add(o.label)); }
  steps.forEach((s) => add(s.text));
  facts?.forEach((f) => add(f.text));
}

const formsDir = 'src/data/forms';
for (const file of readdirSync(formsDir).filter((f) => /^[a-z0-9-]+\.json$/.test(f))) {
  const map = JSON.parse(readFileSync(`${formsDir}/${file}`, 'utf8'));
  add(map.title);
  for (const s of map.sections ?? []) add(s.title);
  for (const f of map.fields ?? []) {
    [f.officialLabel, f.label, f.whatToWrite, f.condition].forEach(add);
    (f.rules ?? []).forEach(add);
    (f.commonMistakes ?? []).forEach(add);
    for (const o of f.options ?? []) { add(o.label); add(o.explain); }
    if (f.ask) { add(f.ask.question); for (const o of f.ask.options) { add(o.label); add(o.whatToWrite); } }
  }
}

for (const sample of allSamples()) { add(sample.alt); sample.notes.forEach(add); }

// Online application guides: titles, intros, guidance (field labels stay as the portal prints them).
for (const file of readdirSync('src/data/online').filter((f) => f.endsWith('.json'))) {
  const g = JSON.parse(readFileSync(`src/data/online/${file}`, 'utf8'));
  add(g.title); g.before.forEach(add); g.after.forEach(add);
  for (const step of g.steps) {
    add(step.title); add(step.intro); step.actions?.forEach(add); step.tips?.forEach(add);
    for (const f of step.fields) { add(f.whatToEnter); f.rules?.forEach(add); f.mistakes?.forEach(add); }
  }
}

mkdirSync('i18n-work', { recursive: true });
writeFileSync('i18n-work/content.en.json', JSON.stringify(out, null, 1));
console.log(Object.keys(out).length, 'strings,', Object.values(out).reduce((n, s) => n + s.length, 0), 'chars');
