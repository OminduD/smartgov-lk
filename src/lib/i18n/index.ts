import React, { createContext, useContext, useEffect, useState } from 'react';
import en from '@/src/locales/en.json';
import si from '@/src/locales/si.json';
import ta from '@/src/locales/ta.json';
import type { SupportedLanguage } from '@/src/types';
import { contentVersion, subscribeContent, tc as translateContent } from '@/src/lib/i18n-content/store';

type TranslationDictionary = typeof en;

const dictionaries: Record<SupportedLanguage, TranslationDictionary> = {
  en,
  si,
  ta,
};

interface I18nContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (path: string) => string;
  /** `t` with `{name}`-style variables filled in. */
  tf: (path: string, vars: Record<string, string | number>) => string;
  dict: TranslationDictionary;
  /** Content text (services, forms, AI answers written in English) in the current language. */
  tc: (text: string) => string;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

const STORAGE_KEY = 'civicready_language';

function getNestedValue(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

export function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === 'en' || saved === 'si' || saved === 'ta') return saved;
      } catch { /* Preferences still work for this session. */ }
    }
    return 'en';
  });

  const setLanguage = (lang: SupportedLanguage) => {
    setLanguageState(lang);
    if (typeof window !== 'undefined') {
      try { window.localStorage.setItem(STORAGE_KEY, lang); } catch { /* Preferences still work for this session. */ }
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  // Re-render when background content translations arrive.
  const version = React.useSyncExternalStore(subscribeContent, contentVersion, contentVersion);
  void version;

  const dict = dictionaries[language] ?? dictionaries.en;
  const tc = (text: string) => translateContent(text, language);

  const t = (path: string): string => {
    return (
      getNestedValue(dict as unknown as Record<string, unknown>, path) ??
      getNestedValue(dictionaries.en as unknown as Record<string, unknown>, path) ??
      path
    );
  };

  const tf = (path: string, vars: Record<string, string | number>) => fillTemplate(t(path), vars);

  return React.createElement(
    I18nContext.Provider,
    { value: { language, setLanguage, t, tf, dict, tc } },
    children
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
