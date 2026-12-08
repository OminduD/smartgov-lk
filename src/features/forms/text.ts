import type { FormField, FormMap, FormSection } from '@/src/data/forms/schema';
import type { SupportedLanguage } from '@/src/types';
import { tc } from '@/src/lib/i18n-content/store';

// Form maps carry English and Sinhala; Tamil (and any missing Sinhala) comes from the content translations.
export const fieldLabel = (f: FormField, l: SupportedLanguage) => (l === 'si' && f.labelSi ? f.labelSi : tc(f.label, l));
export const fieldWhat = (f: FormField, l: SupportedLanguage) => (l === 'si' && f.whatToWriteSi ? f.whatToWriteSi : tc(f.whatToWrite, l));
export const fieldRules = (f: FormField, l: SupportedLanguage) => (l === 'si' && f.rulesSi.length ? f.rulesSi : f.rules.map((r) => tc(r, l)));
export const fieldMistakes = (f: FormField, l: SupportedLanguage) => f.commonMistakes.map((m) => tc(m, l));
export const sectionTitle = (s: FormSection, l: SupportedLanguage) => (l === 'si' && s.titleSi ? s.titleSi : tc(s.title, l));
export const formTitle = (m: FormMap, l: SupportedLanguage) => (l === 'si' ? m.titleSi : l === 'ta' ? m.titleTa : m.title);

/** What to write for this person, after their answer to the box's "Do you…?" question (if any). */
export function resolvedWhat(field: FormField, language: SupportedLanguage, formAnswers: Record<string, string> = {}) {
  const chosen = field.ask?.options.find((o) => o.value === formAnswers[field.ask!.id]);
  return { text: chosen ? tc(chosen.whatToWrite, language) : fieldWhat(field, language), skip: Boolean(chosen?.skip), chosen };
}
