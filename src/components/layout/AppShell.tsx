import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  FileCheck2,
  FolderOpen,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { useAppState } from '@/src/features/store/AppStateContext';
import { LanguageSelector } from '@/src/components/shared/LanguageSelector';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';

export function PublicHeader() {
  const { t } = useI18n();
  const { user } = useAppState();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { to: '/services', label: t('nav.services') },
    { to: '/assistant', label: t('nav.assistant') },
    { to: '/dashboard', label: t('nav.dashboard') },
    { to: '/documents', label: t('nav.documents') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-950/95 no-print">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <Link
          to="/"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
        >
          {t('brand.name')}
        </Link>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-blue-700 dark:hover:text-blue-400',
                  isActive
                    ? 'text-blue-700 underline underline-offset-8 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-300'
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Language switcher + 1 primary action */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <LanguageSelector />
          <Link to={user.authProvider === 'guest' ? '/login' : '/dashboard'}>
            <Button size="sm" variant="default">
              {user.authProvider === 'guest' ? t('nav.login') : t('nav.dashboard')}
            </Button>
          </Link>
        </div>

        {/* Mobile menu trigger */}
        <div className="flex items-center gap-2 md:hidden">
          <LanguageSelector />
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 dark:border-slate-800 dark:text-slate-200"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-slate-800 dark:bg-slate-950">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="mt-2"
            >
              <Button className="w-full">{t('nav.login')}</Button>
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
    <footer className="border-t border-slate-200 bg-white py-10 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 no-print">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="font-display font-semibold text-slate-900 dark:text-slate-100">
            {t('brand.name')}
          </p>
          <p className="max-w-lg text-xs text-slate-500 dark:text-slate-400">
            {t('brand.disclaimerShort')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
          <Link to="/services" className="hover:text-slate-900 dark:hover:text-slate-200">
            {t('nav.services')}
          </Link>
          <Link to="/assistant" className="hover:text-slate-900 dark:hover:text-slate-200">
            {t('nav.assistant')}
          </Link>
          <Link to="/dashboard" className="hover:text-slate-900 dark:hover:text-slate-200">
            {t('nav.dashboard')}
          </Link>
          <Link to="/settings" className="hover:text-slate-900 dark:hover:text-slate-200">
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
  children,
}: {
  title: string;
  breadcrumbs?: Array<{ label: string; to?: string }>;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const { user } = useAppState();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sidebarItems = [
    { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { to: '/assistant', label: t('nav.assistant'), icon: MessageSquare },
    { to: '/services', label: t('nav.services'), icon: Search },
    { to: '/applications/app-passport-demo', label: 'Passport Check', icon: FileCheck2 },
    { to: '/documents', label: t('nav.documents'), icon: FolderOpen },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
  ];

  const isRouteActive = (to: string) =>
    location.pathname === to || (to !== '/' && location.pathname.startsWith(to + '/'));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white dark:lg:border-slate-800 dark:lg:bg-slate-900 no-print">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap dark:text-white"
          >
            {t('brand.name')}
          </Link>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 space-y-1 p-3">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3 dark:border-slate-800">
          <LanguageSelector className="w-full" />
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950">
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-900 dark:text-slate-100">{user.name}</p>
              <p className="truncate text-slate-500 dark:text-slate-400">
                {user.authProvider === 'guest' ? 'Demo Guest' : user.email}
              </p>
            </div>
            <Link
              to="/login"
              className="shrink-0 font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              {user.authProvider === 'guest' ? t('nav.login') : 'Account'}
            </Link>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900 no-print">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                aria-label="Toggle workspace menu"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden dark:border-slate-800 dark:text-slate-200"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
              <div className="min-w-0">
                {breadcrumbs && breadcrumbs.length > 0 && (
                  <nav aria-label="Breadcrumb" className="mb-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {breadcrumbs.map((crumb, idx) => (
                      <React.Fragment key={crumb.label}>
                        {idx > 0 && <span aria-hidden="true">/</span>}
                        {crumb.to ? (
                          <Link to={crumb.to} className="hover:text-slate-800 dark:hover:text-slate-200">
                            {crumb.label}
                          </Link>
                        ) : (
                          <span className="truncate text-slate-700 dark:text-slate-300">{crumb.label}</span>
                        )}
                      </React.Fragment>
                    ))}
                  </nav>
                )}
                <h1 className="truncate font-display text-lg font-semibold text-slate-900 sm:text-xl dark:text-white">
                  {title}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="lg:hidden">
                <LanguageSelector />
              </div>
              {actions}
            </div>
          </div>

          {mobileMenuOpen && (
            <nav
              aria-label="Mobile workspace navigation"
              className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 lg:hidden dark:border-slate-800"
            >
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
