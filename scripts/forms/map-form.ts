/**
 * Offline form-map authoring (§5.2). One Gemini call per form page; the result is a DRAFT that a
 * human reviews in the How-to-fill tab (`?debug=boxes`) before it is renamed to `<id>.json`.
 *
 * usage:
 *   npx tsx scripts/forms/map-form.ts public/forms/k35a.pdf --id k35a --service passport-new \
 *     [--instructions public/forms/k35a-instructions.pdf] [--source-url https://…]
 *     [--pages 1-5]               only map these pages (1-based; the map lists pages 1..last so the app renders them)
 *     [--instructions-pages 6-8]  pages of the instructions PDF to send (defaults to all; may be the form PDF itself)
 *     [--language si]             the form is printed in Sinhala only: keep officialLabel as printed and translate
 */
import { existsSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { findService } from '../../src/data/services/registry';
import { boxSchema, fieldKinds, type FormMap } from '../../src/data/forms/schema';
import { createGenerator } from '../../server/ai/gemini';
import { getConfig } from '../../server/config';
import { renderPdfPages } from './render-pdf.mjs';

type RenderedPage = { index: number; widthPt: number; heightPt: number; jpeg: Buffer };

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

/** "2-4" or "1,3" (1-based) to a set of 0-based page indexes; undefined means every page. */
function pageRange(spec: string | undefined): Set<number> | undefined {
  if (!spec) return undefined;
  const out = new Set<number>();
  for (const part of spec.split(',')) {
    const [a, b = a] = part.split('-').map(Number);
    for (let n = a; n <= b; n++) out.add(n - 1);
  }
  return out;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Gemini is often busy (429/503): wait and try again a few times before giving up. */
async function withRetry<T>(run: () => Promise<T>, attempts = 5): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await run();
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (i >= attempts || (status !== 429 && status !== 503)) throw error;
      console.log(`  Gemini busy (${status}); retrying in ${20 * i}s…`);
      await wait(20_000 * i);
    }
  }
}

const file = process.argv[2];
const id = arg('id');
const serviceId = arg('service');
if (!file || !id || !serviceId) throw new Error('usage: map-form.ts <file.pdf> --id <formId> --service <serviceId>');
const definition = findService(serviceId);
if (!definition) throw new Error(`Unknown service ${serviceId}`);
const requirement = definition.service.requirements.find((r) => r.formId === id);
if (existsSync('.env')) process.loadEnvFile('.env');

const pageSchema = z.object({
  sections: z.array(z.object({ id: z.string(), title: z.string(), titleSi: z.string(), box: boxSchema })),
  fields: z.array(z.object({
    id: z.string(),
    number: z.string().optional(),
    sectionId: z.string(),
    box: boxSchema,
    officialLabel: z.string(),
    label: z.string(),
    labelSi: z.string(),
    kind: z.enum(fieldKinds),
    required: z.enum(['always', 'conditional', 'optional']),
    condition: z.string().optional(),
    whatToWrite: z.string(),
    whatToWriteSi: z.string(),
    example: z.string(),
    rules: z.array(z.string()),
    rulesSi: z.array(z.string()),
    commonMistakes: z.array(z.string()),
    officialInstruction: z.string().optional(),
  })),
});

const generate = createGenerator(getConfig());
const wanted = pageRange(arg('pages'));
const allPages: RenderedPage[] = await renderPdfPages(file, 1400);
const pages = allPages.filter((p) => !wanted || wanted.has(p.index));
const lastPage = Math.max(...pages.map((p) => p.index));
const wantedInstructions = pageRange(arg('instructions-pages'));
const instructionPages: RenderedPage[] = arg('instructions')
  ? (await renderPdfPages(arg('instructions')!, 1100)).filter((p: RenderedPage) => !wantedInstructions || wantedInstructions.has(p.index))
  : [];
const sinhalaOnly = arg('language') === 'si';
const separateInstructions = arg('instructions') && arg('instructions') !== file;

const map: FormMap = {
  id,
  title: requirement?.title ?? id,
  titleSi: requirement?.title ?? id,
  titleTa: requirement?.title ?? id,
  serviceIds: [serviceId],
  file: `/forms/${id}.pdf`,
  ...(separateInstructions ? { instructionsFile: `/forms/${id}-instructions.pdf` } : {}),
  source: { url: arg('source-url') ?? definition.service.officialSources[0]?.url ?? 'https://www.gov.lk', retrievedAt: new Date().toISOString().slice(0, 10) },
  // The app renders pages 1..n of the PDF, so list every page up to the last mapped one.
  pages: allPages.filter((p) => p.index <= lastPage).map(({ index, widthPt, heightPt }) => ({ index, widthPt, heightPt })),
  sections: [],
  fields: [],
};

for (const page of pages) {
  console.log(`Mapping page ${page.index + 1}/${allPages.length}…`);
  const result = pageSchema.parse(await withRetry(() => generate({
    task: 'formMap',
    maxOutputTokens: 16000,
    instructions: [
      'You map a blank official Sri Lankan government form for a citizen helper app.',
      'For every box the applicant fills in on THIS page, return one field with a tight bounding box [ymin, xmin, ymax, xmax] on a 0–1000 scale of this page image, covering only the writing area (the cells or cage), not the printed label.',
      'Skip "For official use only" areas. Group fields into sections that a person would fill together.',
      'Write plain-language guidance in English (label, whatToWrite, rules, commonMistakes) and Sinhala (labelSi, whatToWriteSi, rulesSi, titleSi).',
      'rules must be checkable on a filled form (e.g. "One letter per box", "Signature must not touch the border", "Use BLOCK CAPITALS").',
      'example is a short FICTIONAL value for an invented applicant "A.B. Perera" (NIC 199610312345, 12 Temple Road, Maharagama) born 1996-04-12; for checkboxes use "✓"; for signatures use "A.B.Perera".',
      'Never copy handwritten or filled-in values; describe the field only.',
      'officialInstruction is the matching number from the official instruction sheet, e.g. "(6)".',
      requirement ? `The app extracts these evidence fields from this form: ${requirement.requiredFields.join(', ')}.` : '',
      'Use lowercase-hyphen ids like "surname" or "date-of-birth".',
      sinhalaOnly ? 'This form is printed in Sinhala only. officialLabel is the Sinhala text as printed; label, whatToWrite, rules and commonMistakes are plain English translations.' : '',
    ].filter(Boolean).join('\n'),
    parts: [
      { text: `Form page ${page.index + 1} of ${allPages.length}:` },
      { inlineData: { mimeType: 'image/jpeg', data: page.jpeg.toString('base64') } },
      ...instructionPages.flatMap((p) => [
        { text: `Official instruction sheet page ${p.index + 1}:` },
        { inlineData: { mimeType: 'image/jpeg', data: p.jpeg.toString('base64') } },
      ]),
    ],
    schema: pageSchema,
  })));
  map.sections.push(...result.sections.map((s) => ({ ...s, id: `p${page.index + 1}-${s.id}`, page: page.index })));
  map.fields.push(...result.fields.map((f) => ({ ...f, sectionId: `p${page.index + 1}-${f.sectionId}`, page: page.index })));
}

const out = `src/data/forms/${id}.draft.json`;
writeFileSync(out, `${JSON.stringify(map, null, 2)}\n`);
console.log(`Wrote ${out}: ${map.sections.length} sections, ${map.fields.length} fields. Review it with ?debug=boxes before renaming to ${id}.json.`);
