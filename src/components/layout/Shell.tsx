import * as React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { useI18n } from '@/src/lib/i18n';
import { AskAnything } from '@/src/components/assistant/AskAnything';
import { AppHeader } from './AppHeader';
import { cn } from '@/src/lib/utils';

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
      <AppHeader />

      <motion.main
          id="main"
          tabIndex={-1}
          key={location.pathname}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className={cn('w-full flex-1', location.pathname === '/' ? '' : 'mx-auto max-w-6xl px-4 pt-4 pb-28 sm:px-6')}
        >
          <Outlet />
      </motion.main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-24 text-xs text-ink-soft sm:px-6 no-print">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{t('shell.notOfficial')}</span>
          <Link to="/services" className="underline-offset-2 hover:text-ink hover:underline">{t('shell.services')}</Link>
          <Link to="/extension" className="underline-offset-2 hover:text-ink hover:underline">{t('shell.extension')}</Link>
          <Link to="/settings" className="underline-offset-2 hover:text-ink hover:underline">{t('shell.settings')}</Link>
        </p>
      </footer>

      <AskAnything />
    </div>
  );
}
