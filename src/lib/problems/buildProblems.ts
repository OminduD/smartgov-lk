import en from '@/src/locales/en.json';
import si from '@/src/locales/si.json';
import ta from '@/src/locales/ta.json';
import type { FormMap } from '@/src/data/forms/schema';
import { staticContent } from '@/src/lib/i18n-content/static';
import type { Box, GovernmentService, Problem, ReadinessReport, SupportedLanguage, UploadedDocument } from '@/src/types';

/** Marker the evidence service puts in `warnings` when a form breaks its map rules (so it isn't also reported as unreadable). */
export const RULE_WARNING = 'The form breaks one or more of its filling rules.';

type Templates = typeof en.problems;
const dictionaries: Record<SupportedLanguage, Templates> = { en: en.problems, si: si.problems, ta: ta.problems };

function fill(template: string, vars: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}
const capitalise = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

export interface BuildProblemsInput {
  service: GovernmentService;
  report: Pick<ReadinessReport, 'validationResults' | 'consistencyIssues'>;
  /** Analysed documents (values may be masked); boxes and rule violations are read from their analyses. */
  documents: UploadedDocument[];
  formMaps?: Record<string, FormMap | undefined>;
  /** Stale-certificate limits per requirement id (from the evidence profiles). */
  maximumAgeMonths?: Record<string, number | undefined>;
  language: SupportedLanguage;
}

/**
 * Turns the deterministic readiness report into the plain-language problem list (§7.7).
 * Pure: no model calls. Sorted wrong → warn, then by document order in the service.
 */
export function buildProblems({ service, report, documents, formMaps = {}, maximumAgeMonths = {}, language }: BuildProblemsInput): Problem[] {
  const t = dictionaries[language] ?? dictionaries.en;
  const fieldName = (key: string) => (t.fields as Record<string, string>)[key] ?? key;
  const requirementById = new Map(service.requirements.map((r) => [r.id, r]));
  const docById = new Map(documents.map((d) => [d.id, d]));
  const order = new Map(service.requirements.map((r, i) => [r.id, i]));
  const problems: Problem[] = [];
  const push = (p: Omit<Problem, 'id' | 'status'> & { idKey?: string }) => {
    const id = `${p.kind}:${p.idKey ?? p.requirementIds.join('+')}:${p.fieldKey ?? p.formFieldId ?? ''}`;
    if (problems.some((x) => x.id === id)) return;
    const { idKey: _ignored, ...rest } = p;
    problems.push({ ...rest, id, status: 'open' });
  };
  const fieldBox = (doc: UploadedDocument | undefined, key: string): Box | undefined =>
    doc?.analysis?.extractedFields.find((f) => f.key === key)?.box ?? undefined;

  for (const result of report.validationResults) {
    const requirement = requirementById.get(result.requirementId);
    if (!requirement) continue;
    const doc = result.matchedDocumentId ? docById.get(result.matchedDocumentId) : undefined;
    const analysis = doc?.analysis;
    const document = staticContent(requirement.title, language);
    const base = { requirementIds: [requirement.id] };

    if (result.status === 'not_uploaded') {
      if (!result.mandatory) continue;
      push({ ...base, kind: 'missing_document', severity: 'wrong', title: fill(t.missing_document.title, { document }), explanation: t.missing_document.explanation,
        fixSteps: [fill(t.missing_document.step, { howToGet: requirement.howToGet ?? requirement.description })], boxes: [] });
    } else if (result.status === 'requires_correction') {
      if (analysis?.expiryStatus === 'expired') {
        const months = maximumAgeMonths[requirement.id];
        push({ ...base, kind: 'expired', severity: 'wrong', title: fill(t.expired.title, { document }),
          explanation: months ? fill(t.expired.explanation, { months }) : t.expired.explanationGeneric, fixSteps: [t.expired.step],
          boxes: doc && fieldBox(doc, 'issueDate') ? [{ documentId: requirement.id, box: fieldBox(doc, 'issueDate')! }] : [] });
      } else {
        push({ ...base, kind: 'wrong_type', severity: 'wrong', title: fill(t.wrong_type.title, { expected: document }), explanation: fill(t.wrong_type.explanation, { expected: document }),
          fixSteps: [t.wrong_type.step1, fill(t.wrong_type.step2, { expected: document })], boxes: [] });
      }
    } else if (result.status === 'unclear_document') {
      push({ ...base, kind: 'unreadable', severity: 'warn', title: fill(t.unreadable.title, { document }), explanation: t.unreadable.explanation,
        fixSteps: [t.unreadable.step1, t.unreadable.step2, t.unreadable.step3], boxes: [] });
    } else if (result.status === 'missing_information') {
      for (const key of result.missingFields) {
        const field = fieldName(key);
        push({ ...base, kind: 'missing_field', severity: 'wrong', fieldKey: key, title: fill(t.missing_field.title, { field, document }),
          explanation: fill(t.missing_field.explanation, { field }), fixSteps: [fill(t.missing_field.step1, { field }), t.missing_field.step2], boxes: [] });
      }
    } else if (result.status === 'manual_review_required') {
      const onlyRuleWarning = analysis && analysis.ruleViolations?.length && analysis.warnings.every((w) => w === RULE_WARNING) && analysis.imageQuality !== 'unclear';
      if (onlyRuleWarning) continue;
      if (analysis?.detectedType === 'Unidentified document' || analysis?.plausible === 'unsure') {
        push({ ...base, kind: 'wrong_type', severity: 'warn', title: fill(t.wrong_type.title, { expected: document }), explanation: fill(t.wrong_type.explanation, { expected: document }),
          fixSteps: [t.wrong_type.step1, fill(t.wrong_type.step2, { expected: document })], boxes: [] });
      } else {
        push({ ...base, kind: 'unreadable', severity: 'warn', title: fill(t.unreadable.title, { document }), explanation: t.unreadable.explanation,
          fixSteps: [t.unreadable.step1, t.unreadable.step2, t.unreadable.step3], boxes: [] });
      }
    }
  }

  for (const issue of report.consistencyIssues) {
    if (issue.fieldKey === 'expiryDate') continue; // reported per document as `expired`
    if (issue.status !== 'potential_mismatch' && !(issue.status === 'manual_review_required' && issue.fieldKey === 'fullName')) continue;
    const involved = issue.comparedDocuments
      .map((c) => docById.get(c.documentId))
      .filter((d): d is UploadedDocument => Boolean(d?.requirementId));
    const requirementIds = [...new Set(involved.map((d) => d.requirementId!))].sort((a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99));
    if (requirementIds.length < 2) continue;
    const titles = requirementIds.map((id) => requirementById.get(id)?.title ?? id);
    // The certificate (not the form the citizen wrote) is the reference.
    const referenceId = requirementIds.find((id) => !requirementById.get(id)?.formId) ?? requirementIds[0];
    const otherIds = requirementIds.filter((id) => id !== referenceId);
    const field = fieldName(issue.fieldKey);
    push({
      kind: 'mismatch', severity: issue.status === 'potential_mismatch' ? 'wrong' : 'warn', fieldKey: issue.fieldKey, requirementIds,
      title: fill(t.mismatch.title, { Field: capitalise(field), field }),
      explanation: fill(t.mismatch.explanation, { documents: titles.join(` ${t.and} `), field }),
      fixSteps: [fill(t.mismatch.step1, { reference: requirementById.get(referenceId)?.title ?? '' }), fill(t.mismatch.step2, { field, other: otherIds.map((id) => requirementById.get(id)?.title).join(` ${t.and} `) })],
      boxes: involved.flatMap((d) => {
        const box = fieldBox(d, issue.fieldKey);
        return box ? [{ documentId: d.requirementId!, box }] : [];
      }),
    });
  }

  for (const doc of documents) {
    const requirement = doc.requirementId ? requirementById.get(doc.requirementId) : undefined;
    if (!requirement) continue;
    const map = requirement.formId ? formMaps[requirement.formId] : undefined;
    for (const violation of doc.analysis?.ruleViolations ?? []) {
      const field = map?.fields.find((f) => f.id === violation.formFieldId);
      push({
        kind: 'form_rule', severity: /must not touch|only one cage/i.test(violation.rule) ? 'warn' : 'wrong', requirementIds: [requirement.id], formFieldId: violation.formFieldId,
        title: fill(t.form_rule.title, { number: field?.number ?? '?', label: field ? (language === 'si' ? field.labelSi : field.label) : violation.formFieldId }),
        explanation: violation.rule || t.form_rule.fallback,
        fixSteps: field ? [language === 'si' ? field.whatToWriteSi : field.whatToWrite, ...(language === 'si' ? field.rulesSi : field.rules)] : [],
        boxes: violation.box ? [{ documentId: requirement.id, box: violation.box }] : [],
      });
    }
  }

  const rank = (p: Problem) => (p.severity === 'wrong' ? 0 : 1) * 1000 + Math.min(...p.requirementIds.map((id) => order.get(id) ?? 99));
  return problems.sort((a, b) => rank(a) - rank(b));
}
