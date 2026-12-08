import type { FormMap } from '@/src/data/forms/schema';
import type { Box, RuleViolation } from '@/src/types';

/** Accepts a Gemini box only if it is a sane [ymin, xmin, ymax, xmax] on 0–1000. */
export function readBox(value: unknown): Box | null {
  if (!Array.isArray(value) || value.length !== 4 || !value.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  const [ymin, xmin, ymax, xmax] = value.map((n) => Math.max(0, Math.min(1000, n)));
  return ymax > ymin && xmax > xmin ? [ymin, xmin, ymax, xmax] : null;
}

/**
 * Splits a form map's rules by who decides them. Gemini only *reads*: it transcribes text fields verbatim
 * (case kept) and judges purely visual rules; code decides text rules such as BLOCK CAPITALS.
 * "Must match…" belongs to the cross-document check; intent, date order and cell spacing are not checked.
 */
export function formRuleChecks(formMap: FormMap | undefined) {
  const fields = formMap?.fields ?? [];
  const visual = fields.flatMap((f) => f.rules
    .map((rule, i) => ({ rule, i }))
    .filter(({ rule }) => /must not touch|only one cage/i.test(rule))
    .map(({ rule, i }) => ({ ruleId: `${f.id}#${i}`, formFieldId: f.id, number: f.number, label: f.officialLabel, rule })));
  const text = fields
    .map((f) => ({ formFieldId: f.id, number: f.number, label: f.officialLabel, rules: f.rules.filter((r) => /block capitals|10 digits/i.test(r)) }))
    .filter((f) => f.rules.length > 0);
  // Split date boxes (Date | Month | Year) are transcribed part by part; code builds the date in printed order.
  const dates = fields
    .filter((f) => f.kind === 'date' && (f.exampleParts?.length ?? 0) >= 3)
    .flatMap((f) => (f.mustMatch ?? []).map((m) => ({ formFieldId: f.id, number: f.number, label: f.officialLabel, fieldKey: m.fieldKey, parts: f.exampleParts!.length })))
    .filter((d, i, all) => all.findIndex((x) => x.formFieldId === d.formFieldId) === i);
  return { visual, text, dates };
}

/** "04 / 12 / 1996" (day / month / year, as printed on the form) → "1996-12-04". Pure (tested). */
export function dateFromParts(text: string | null | undefined): string | undefined {
  const parts = text?.split(/[^0-9]+/).filter(Boolean) ?? [];
  if (parts.length !== 3) return undefined;
  const [d, m, y] = parts.map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return undefined;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Deterministic text rules on Gemini's verbatim transcriptions. Pure (tested). */
export function evaluateFormText(
  text: ReturnType<typeof formRuleChecks>['text'],
  transcripts: Array<{ formFieldId: string; text: string | null; box?: number[] | null }>,
): RuleViolation[] {
  const out: RuleViolation[] = [];
  for (const field of text) {
    const value = transcripts.find((t) => t.formFieldId === field.formFieldId)?.text?.trim();
    if (!value) continue;
    for (const rule of field.rules) {
      const broken = /block capitals/i.test(rule)
        ? /\p{Ll}/u.test(value)
        : /10 digits/i.test(rule) ? !/^0\d{9}$/.test(value.replace(/[\s-]/g, '')) : false;
      if (broken) out.push({ formFieldId: field.formFieldId, rule, box: readBox(transcripts.find((t) => t.formFieldId === field.formFieldId)?.box) });
    }
  }
  return out;
}
