import * as React from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { FolderOpen, Moon, Sun } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { useAppState } from '@/src/features/store/AppStateContext';
import { AskAnything } from '@/src/components/assistant/AskAnything';
import { cn } from '@/src/lib/utils';
import type { SupportedLanguage } from '@/src/types';

const brandMark = `${import.meta.env.BASE_URL}civicready-mark.svg`;

const languages: Array<{ code: SupportedLanguage; label: string; short: string }> = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'si', label: 'සිංහල', short: 'සිං' },
  { code: 'ta', label: 'தமிழ்', short: 'தமி' },
];

function LanguageSwitch() {
  const { language, setLanguage, t } = useI18n();
  return (
    <div role="radiogroup" aria-label={t('shell.language')} className="flex rounded-full bg-surface-2 p-0.5">
      {languages.map((l) => (
        <button
          key={l.code}
          type="button"
          role="radio"
          aria-checked={language === l.code}
          lang={l.code}
          title={l.label}
          onClick={() => setLanguage(l.code)}
          className={cn(
            'min-h-8 rounded-full px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary cursor-pointer',
            language === l.code ? 'bg-surface text-ink shadow-soft' : 'text-ink-soft hover:text-ink'
          )}
        >
          <span className="lg:hidden">{l.short}</span>
          <span className="hidden lg:inline">{l.label}</span>
        </button>
      ))}
    </div>
  );
}

function ThemeToggle() {
  const { theme, setTheme } = useAppState();
  const { t } = useI18n();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={dark ? t('shell.themeLight') : t('shell.themeDark')}
      className="grid size-10 place-items-center rounded-full text-ink-soft hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
    >
      {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
    </button>
  );
}

/** The single app shell: header, animated content area, footer notice and the floating Ask anything button. */
export function Shell() {
  const { t } = useI18n();
  const location = useLocation();
  const reduce = useReducedMotion();

  React.useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-paper font-sans text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
        {t('shell.skipToContent')}
      </a>
      <header className="sticky top-0 z-40 bg-paper/90 backdrop-blur-sm no-print">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link to="/" aria-label={t('shell.home')} className="inline-flex shrink-0 items-center gap-2 rounded-lg text-lg font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <img src={brandMark} alt="" width={30} height={30} className="size-7.5" />
            <span className="max-[22rem]:sr-only">{t('brand.name')}</span>
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            <LanguageSwitch />
            <NavLink
              to="/my"
              aria-label={t('shell.myDocuments')}
              className={({ isActive }) =>
                cn(
                  'inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary sm:px-3',
                  isActive ? 'bg-primary-tint text-primary' : 'text-ink-soft hover:bg-surface-2 hover:text-ink'
                )
              }
            >
              <FolderOpen className="size-5" aria-hidden />
              <span className="hidden sm:inline">{t('shell.myDocuments')}</span>
            </NavLink>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <motion.main
          id="main"
          tabIndex={-1}
          key={location.pathname}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-28 sm:px-6"
        >
          <Outlet />
      </motion.main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-24 text-xs text-ink-soft sm:px-6 no-print">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{t('shell.notOfficial')}</span>
          <Link to="/browse" className="underline-offset-2 hover:text-ink hover:underline">{t('shell.browse')}</Link>
          <Link to="/settings" className="underline-offset-2 hover:text-ink hover:underline">{t('shell.settings')}</Link>
        </p>
      </footer>

      <AskAnything />
    </div>
  );
}
