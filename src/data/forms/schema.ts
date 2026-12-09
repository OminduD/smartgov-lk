import { z } from 'zod';

/** [ymin, xmin, ymax, xmax] on 0–1000, relative to the page. */
export const boxSchema = z.tuple([z.number().min(0).max(1000), z.number().min(0).max(1000), z.number().min(0).max(1000), z.number().min(0).max(1000)])
  .refine(([ymin, xmin, ymax, xmax]) => ymax > ymin && xmax > xmin, 'box must have positive size');

export const fieldKinds = [
  'text', 'full_name', 'surname', 'other_names', 'nic', 'passport_number', 'date', 'signature', 'checkbox',
  'phone', 'email', 'address', 'district', 'place', 'postal_code', 'number', 'country', 'occupation',
] as const;
export type FieldKind = (typeof fieldKinds)[number];

export const formFieldSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  number: z.string().optional(),
  sectionId: z.string(),
  page: z.number().int().min(0),
  box: boxSchema,
  officialLabel: z.string().min(1),
  label: z.string().min(1),
  labelSi: z.string().min(1),
  kind: z.enum(fieldKinds),
  required: z.enum(['always', 'conditional', 'optional']),
  condition: z.string().optional(),
  whatToWrite: z.string().min(1),
  whatToWriteSi: z.string().min(1),
  /** Fictional example value, drawn in a handwriting font. */
  example: z.string(),
  /** Where to draw the example when it isn't one run across the whole box (✓ cages, day/month/year groups). */
  exampleParts: z.array(z.object({ box: boxSchema, text: z.string() })).optional(),
  /** Rows of letter cells in the box (surname and address have 2). Default 1. */
  rows: z.number().int().min(1).max(4).optional(),
  /** Written on a dotted line or inside a cage rather than one letter per cell. */
  freeText: z.boolean().optional(),
  rules: z.array(z.string()),
  rulesSi: z.array(z.string()),
  commonMistakes: z.array(z.string()),
  officialInstruction: z.string().optional(),
  mustMatch: z.array(z.object({ requirementId: z.string(), fieldKey: z.string() })).optional(),
  /** Tick options on the form, each explained on hover/tap. */
  options: z.array(z.object({ label: z.string(), box: boxSchema, explain: z.string() })).optional(),
  /** A question whose answer changes what to write (answers are shared by `id` across fields). */
  ask: z.object({
    id: z.string(),
    question: z.string(),
    options: z.array(z.object({ value: z.string(), label: z.string(), whatToWrite: z.string(), skip: z.boolean().optional() })).min(2),
  }).optional(),
});

export const formMapSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  titleSi: z.string(),
  titleTa: z.string(),
  /** false for maps Civic AI drafted from the official PDF and a developer checked against overlays, but no domain expert reviewed. */
  reviewed: z.boolean().optional(),
  serviceIds: z.array(z.string()).min(1),
  file: z.string().startsWith('/forms/'),
  instructionsFile: z.string().startsWith('/forms/').optional(),
  source: z.object({ url: z.string().url(), retrievedAt: z.string(), instructionsUrl: z.string().url().optional() }),
  /** Width of one letter cell in page x units (0–1000), when the form uses one-letter-per-box rows. */
  cellPitch: z.number().positive().optional(),
  pages: z.array(z.object({ index: z.number().int().min(0), widthPt: z.number().positive(), heightPt: z.number().positive() })).min(1),
  sections: z.array(z.object({ id: z.string(), title: z.string(), titleSi: z.string(), page: z.number().int().min(0), box: boxSchema })),
  fields: z.array(formFieldSchema).min(1),
}).superRefine((map, ctx) => {
  const sections = new Set(map.sections.map((s) => s.id));
  const ids = new Set<string>();
  for (const [i, field] of map.fields.entries()) {
    if (ids.has(field.id)) ctx.addIssue({ code: 'custom', path: ['fields', i, 'id'], message: `duplicate field id ${field.id}` });
    ids.add(field.id);
    if (!sections.has(field.sectionId)) ctx.addIssue({ code: 'custom', path: ['fields', i, 'sectionId'], message: `unknown section ${field.sectionId}` });
    if (!map.pages.some((p) => p.index === field.page)) ctx.addIssue({ code: 'custom', path: ['fields', i, 'page'], message: 'unknown page' });
    if (field.required === 'conditional' && !field.condition) ctx.addIssue({ code: 'custom', path: ['fields', i, 'condition'], message: 'conditional fields need a condition' });
  }
});

export type FormMap = z.infer<typeof formMapSchema>;
export type FormField = FormMap['fields'][number];
export type FormSection = FormMap['sections'][number];
