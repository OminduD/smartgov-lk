import { AppHeader } from './AppHeader';
import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, Settings, X } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { LanguageSelector } from '@/src/components/shared/LanguageSelector';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';

const brandMark = `${import.meta.env.BASE_URL}civicready-mark.svg`;

export function PublicHeader() {
  const { t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { to: '/services', label: t('nav.services') },
    { to: '/assistant', label: t('nav.assistant') },
    { to: '/dashboard', label: t('nav.dashboard') },
    { to: '/documents', label: t('nav.documents') },
  ];

  return (
    <header className="sticky top-0 z-40 bg-neutral-50/95 backdrop-blur-xs dark:bg-neutral-950/95 no-print">
      <div className="civic-container flex h-(--public-header-bar-height) items-center justify-between gap-4 max-[26rem]:gap-2 max-[20rem]:px-3 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-4 xl:gap-8">
        {/* Zone 1: Brand */}
        <Link
          to="/"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg font-display text-lg font-bold tracking-tight text-brand-700 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 lg:justify-self-start dark:text-brand-300"
        >
          <img src={brandMark} alt="" width={32} height={32} className="size-8 shrink-0" />
          <span className="max-[23rem]:sr-only">{t('brand.name')}</span>
        </Link>

        {/* Zone 2: Single unified system navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center justify-center gap-5 lg:flex lg:justify-self-center xl:gap-7">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center justify-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-brand-700 dark:hover:text-brand-400',
                  isActive
                    ? 'text-brand-700 underline underline-offset-8 dark:text-brand-400'
                    : 'text-neutral-600 dark:text-neutral-300'
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Language switcher + primary action + corner settings icon */}
        <div className="hidden shrink-0 items-center gap-2.5 lg:flex lg:justify-self-end">
          <LanguageSelector />
          <Link to="/services/passport-new">
            <Button size="sm" variant="default">
              {t('nav.startCheck')}
            </Button>
          </Link>
          <NavLink
            to="/settings"
            aria-label={t('nav.settings')}
            title={t('nav.settings')}
            className={({ isActive }) =>
              cn(
                'inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 dark:text-neutral-300 dark:hover:text-brand-400',
                isActive && 'text-brand-700 dark:text-brand-400'
              )
            }
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </NavLink>
        </div>

        {/* Mobile menu trigger + corner settings icon */}
        <div className="flex items-center gap-2 lg:hidden">
          <LanguageSelector className="max-[26rem]:[&_select]:w-24 max-[26rem]:[&_select]:pr-4" />
          <NavLink
            to="/settings"
            aria-label={t('nav.settings')}
            title={t('nav.settings')}
            className={({ isActive }) =>
              cn(
                'inline-flex h-10 w-10 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 dark:text-neutral-300 dark:hover:text-brand-400',
                isActive && 'text-brand-700 dark:text-brand-400'
              )
            }
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </NavLink>
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700 hover:bg-neutral-200/80 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="bg-neutral-100 px-4 py-4 lg:hidden dark:bg-neutral-900">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-900"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/services/passport-new"
              onClick={() => setMobileOpen(false)}
              className="mt-2"
            >
              <Button className="w-full">{t('nav.startCheck')}</Button>
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  const { t } = useI18n();
  return (
    <footer className="bg-neutral-100 py-10 text-sm text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400 no-print">
      <div className="civic-container flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="flex items-center gap-2 font-display font-semibold text-brand-700 dark:text-brand-300">
            <img src={brandMark} alt="" width={28} height={28} className="size-7 shrink-0" />
            {t('brand.name')}
          </p>
          <p className="max-w-lg text-xs text-neutral-500 dark:text-neutral-400">
            {t('brand.disclaimerShort')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
          <Link to="/services" className="hover:text-neutral-900 dark:hover:text-neutral-200">
            {t('nav.services')}
          </Link>
          <Link to="/assistant" className="hover:text-neutral-900 dark:hover:text-neutral-200">
            {t('nav.assistant')}
          </Link>
          <Link to="/dashboard" className="hover:text-neutral-900 dark:hover:text-neutral-200">
            {t('nav.dashboard')}
          </Link>
          <Link to="/settings" className="hover:text-neutral-900 dark:hover:text-neutral-200">
            {t('nav.settings')}
          </Link>
        </div>
      </div>
    </footer>
  );
}

export function WorkspaceShell({
  title,
  breadcrumbs,
  actions,
  flush = false,
  contentWidthClass,
  children,
}: {
  title: string;
  breadcrumbs?: Array<{ label: string; to?: string }>;
  actions?: React.ReactNode;
  flush?: boolean;
  contentWidthClass?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex min-h-screen flex-col bg-paper font-sans text-ink',
        flush && 'lg:h-dvh lg:overflow-hidden'
      )}
    >
      <AppHeader />

      {/* Main Content */}
      <main
        className={cn(
          'flex-1',
          flush ? 'mx-auto flex min-h-0 w-full max-w-6xl flex-col p-0' : 'civic-page-container py-6 sm:py-8'
        )}
      >
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-x-4 gap-y-2',
            flush
              ? 'px-4 py-3 sm:px-6'
              : cn('mb-6 w-full', contentWidthClass)
          )}
        >
          <div className="min-w-0">
            {breadcrumbs && breadcrumbs.length > 0 && (
              <nav aria-label="Breadcrumb" className="mb-0.5 flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={crumb.label}>
                    {idx > 0 && <span aria-hidden="true">/</span>}
                    {crumb.to ? (
                      <Link to={crumb.to} className="hover:text-neutral-800 dark:hover:text-neutral-200">
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="truncate text-neutral-700 dark:text-neutral-300">{crumb.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            )}
            <h1 className="truncate font-display text-lg font-semibold text-neutral-900 sm:text-xl dark:text-white">
              {title}
            </h1>
          </div>

          {actions && <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>

        <div className={cn('w-full', flush ? 'flex min-h-0 flex-1 flex-col' : contentWidthClass)}>{children}</div>
      </main>
    </div>
  );
}
