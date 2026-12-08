import en from '@/src/locales/en.json';
import si from '@/src/locales/si.json';
import ta from '@/src/locales/ta.json';
import type { FormMap } from '@/src/data/forms/schema';
import type { DocumentCheck, GovernmentService, ReadinessReport, SupportedLanguage, UploadedDocument } from '@/src/types';
import { formRuleChecks } from './formRules';
import { staticContent } from '@/src/lib/i18n-content/static';

type Templates = typeof en.checks;
const dictionaries: Record<SupportedLanguage, Templates> = { en: en.checks, si: si.checks, ta: ta.checks };
const fill = (template: string, vars: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

export interface BuildChecksInput {
  service: GovernmentService;
  report: Pick<ReadinessReport, 'validationResults' | 'consistencyIssues'>;
  documents: UploadedDocument[];
  formMaps?: Record<string, FormMap | undefined>;
  language: SupportedLanguage;
}

/**
 * Everything that was checked on each document, line by line (ok / warn / wrong), so a person can see
 * what passed as well as what failed. Pure: derived from the deterministic report, no model calls.
 */
export function buildChecks({ service, report, documents, formMaps = {}, language }: BuildChecksInput): DocumentCheck[] {
  const t = dictionaries[language] ?? dictionaries.en;
  const fieldName = (key: string) => ((language === 'en' ? en : language === 'si' ? si : ta).problems.fields as Record<string, string>)[key] ?? key;
  const docById = new Map(documents.map((d) => [d.id, d]));
  const titleOfDoc = (documentId: string) => {
    const doc = docById.get(documentId);
    const title = service.requirements.find((r) => r.id === doc?.requirementId)?.title;
    return title ? staticContent(title, language) : '';
  };
  const out: DocumentCheck[] = [];

  for (const result of report.validationResults) {
    const requirement = service.requirements.find((r) => r.id === result.requirementId);
    const doc = result.matchedDocumentId ? docById.get(result.matchedDocumentId) : undefined;
    const analysis = doc?.analysis;
    if (!requirement || !doc || !analysis) continue;
    const add = (key: string, status: DocumentCheck['status'], label: string) =>
      out.push({ id: `${requirement.id}:${key}`, requirementId: requirement.id, status, label });

    // 1. Is it the right document?
    const different = analysis.detectedType === 'Different document type';
    const unsure = analysis.detectedType === 'Unidentified document';
    add('type', different ? 'wrong' : unsure ? 'warn' : 'ok', fill(different ? t.typeWrong : unsure ? t.typeUnsure : t.typeOk, { document: staticContent(requirement.title, language) }));
    if (different) continue;

    // 2. Can it be read?
    add('readable', analysis.imageQuality === 'unclear' ? 'warn' : 'ok', analysis.imageQuality === 'unclear' ? t.readableWarn : t.readableOk);

    // 3. Each detail we need from it.
    for (const key of requirement.requiredFields) {
      const found = analysis.extractedFields.some((f) => f.key === key);
      add(`field:${key}`, found ? 'ok' : 'wrong', fill(found ? t.fieldFound : t.fieldMissing, { field: fieldName(key) }));
    }

    // 4. Not too old.
    if (analysis.expiryStatus === 'valid') add('age', 'ok', t.recentOk);
    if (analysis.expiryStatus === 'expired') add('age', 'wrong', t.recentWrong);

    // 5. Matches the other documents.
    for (const issue of report.consistencyIssues) {
      if (!issue.comparedDocuments.some((c) => c.documentId === doc.id)) continue;
      const others = [...new Set(issue.comparedDocuments.filter((c) => c.documentId !== doc.id).map((c) => titleOfDoc(c.documentId)).filter(Boolean))].join(', ');
      if (!others) continue;
      const vars = { field: fieldName(issue.fieldKey), others };
      if (issue.status === 'confirmed_match') add(`match:${issue.fieldKey}`, 'ok', fill(t.matchOk, vars));
      else if (issue.status === 'potential_mismatch') add(`match:${issue.fieldKey}`, 'wrong', fill(t.matchWrong, vars));
      else add(`match:${issue.fieldKey}`, 'warn', fill(t.matchWarn, vars));
    }

    // 6. The form's own filling rules, grouped by rule.
    const map = requirement.formId ? formMaps[requirement.formId] : undefined;
    if (map) {
      const { text, visual } = formRuleChecks(map);
      const byRule = new Map<string, string[]>();
      for (const f of text) for (const rule of f.rules) byRule.set(rule, [...(byRule.get(rule) ?? []), f.formFieldId]);
      for (const v of visual) byRule.set(v.rule, [...(byRule.get(v.rule) ?? []), v.formFieldId]);
      for (const [rule, fieldIds] of byRule) {
        const broken = (analysis.ruleViolations ?? []).filter((v) => v.rule === rule && fieldIds.includes(v.formFieldId));
        const boxes = (ids: string[]) => [...new Set(ids.map((id) => map.fields.find((f) => f.id === id)?.number).filter(Boolean))].join(', ');
        const visualRule = /must not touch|only one cage/i.test(rule);
        add(`rule:${rule}`, broken.length ? (visualRule ? 'warn' : 'wrong') : 'ok',
          fill(broken.length ? t.ruleBroken : t.ruleOk, { rule: staticContent(rule, language), boxes: boxes(broken.length ? broken.map((b) => b.formFieldId) : fieldIds) }));
      }
    }
  }
  return out;
}
