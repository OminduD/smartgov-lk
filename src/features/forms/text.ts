import type { FormField, FormMap, FormSection } from '@/src/data/forms/schema';
import type { SupportedLanguage } from '@/src/types';

// Form maps carry English and Sinhala; Tamil falls back to English until Phase 9.
export const fieldLabel = (f: FormField, l: SupportedLanguage) => (l === 'si' ? f.labelSi : f.label);
export const fieldWhat = (f: FormField, l: SupportedLanguage) => (l === 'si' ? f.whatToWriteSi : f.whatToWrite);
export const fieldRules = (f: FormField, l: SupportedLanguage) => (l === 'si' && f.rulesSi.length ? f.rulesSi : f.rules);
export const sectionTitle = (s: FormSection, l: SupportedLanguage) => (l === 'si' ? s.titleSi : s.title);
export const formTitle = (m: FormMap, l: SupportedLanguage) => (l === 'si' ? m.titleSi : l === 'ta' ? m.titleTa : m.title);

/** What to write for this person, after their answer to the box's "Do you…?" question (if any). */
export function resolvedWhat(field: FormField, language: SupportedLanguage, formAnswers: Record<string, string> = {}) {
  const chosen = field.ask?.options.find((o) => o.value === formAnswers[field.ask!.id]);
  return { text: chosen ? chosen.whatToWrite : fieldWhat(field, language), skip: Boolean(chosen?.skip), chosen };
}
