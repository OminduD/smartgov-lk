import { Link, NavLink } from 'react-router-dom';
import { FolderOpen, LayoutGrid, Moon, Sparkles, Sun } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { useAppState } from '@/src/features/store/AppStateContext';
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
      className="hidden size-10 place-items-center sm:grid rounded-full text-ink-soft hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
    >
      {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
    </button>
  );
}

/** The one top bar, used by the guided-helper shell and by the older workspace pages (Civic AI, dashboard…). */
/** `wide`: spans the whole window (pages that use the full width, like Civic AI). */
export function AppHeader({ wide = false }: { wide?: boolean } = {}) {
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-40 bg-paper/90 backdrop-blur-sm no-print">
      <div className={cn('mx-auto flex h-16 w-full items-center justify-between gap-2 px-4 sm:px-6', !wide && 'max-w-6xl')}>
        <Link to="/" aria-label={t('shell.home')} className="inline-flex shrink-0 items-center gap-2 rounded-lg text-lg font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <img src={brandMark} alt="" width={30} height={30} className="size-7.5" />
          <span className="max-[22rem]:sr-only">{t('brand.name')}</span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <LanguageSwitch />
          <NavLink
            to="/services"
            aria-label={t('shell.services')}
            className={({ isActive }) => cn(
              'hidden h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary sm:inline-flex sm:px-3',
              isActive ? 'bg-primary-tint text-primary' : 'text-ink-soft hover:bg-surface-2 hover:text-ink'
            )}
          >
            <LayoutGrid className="size-5" aria-hidden />
            <span className="hidden md:inline">{t('shell.services')}</span>
          </NavLink>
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
          <Link
            to="/assistant"
            aria-label={t('shell.civicAi')}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-3 text-sm font-semibold text-primary-ink shadow-[0_6px_16px_-8px_var(--color-brand-700)] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-4"
          >
            <Sparkles className="size-4" aria-hidden />
            <span className="hidden sm:inline">{t('shell.civicAi')}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
