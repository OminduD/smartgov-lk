import type { FormField, FormMap, FormSection } from '@/src/data/forms/schema';
import type { SupportedLanguage } from '@/src/types';

// Form maps carry English and Sinhala; Tamil falls back to English until Phase 9.
export const fieldLabel = (f: FormField, l: SupportedLanguage) => (l === 'si' ? f.labelSi : f.label);
export const fieldWhat = (f: FormField, l: SupportedLanguage) => (l === 'si' ? f.whatToWriteSi : f.whatToWrite);
export const fieldRules = (f: FormField, l: SupportedLanguage) => (l === 'si' && f.rulesSi.length ? f.rulesSi : f.rules);
export const sectionTitle = (s: FormSection, l: SupportedLanguage) => (l === 'si' ? s.titleSi : s.title);
export const formTitle = (m: FormMap, l: SupportedLanguage) => (l === 'si' ? m.titleSi : l === 'ta' ? m.titleTa : m.title);
