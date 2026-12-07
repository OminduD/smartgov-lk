import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Bookmark, GitCompare, Search } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/src/components/layout/AppShell';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { Button } from '@/src/components/ui/button';
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, Skeleton } from '@/src/components/ui/primitives';
import { useAppState } from '@/src/features/store/AppStateContext';
import { civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { detectOutOfScopeCitizenIntent, filterServices } from '@/src/lib/services/search';
import { cn } from '@/src/lib/utils';
import type { GovernmentService, ServiceCategory } from '@/src/types';

const SEARCH_SUGGESTIONS = ['Passport', 'TIN Tax IRD', 'Police clearance', 'First-time NIC', 'Birth certificate B63', 'Driving licence DMT'];

const VALID_CATEGORIES = new Set<'all' | ServiceCategory>([
  'all',
  'travel_passport',
  'identity_civil',
  'transport_licensing',
  'police_clearance',
  'other_certificates',
]);

const CATEGORIES: Array<{ id: 'all' | ServiceCategory; labelKey: string }> = [
  { id: 'all', labelKey: 'services.catAll' },
  { id: 'travel_passport', labelKey: 'services.catPassports' },
  { id: 'identity_civil', labelKey: 'services.catCivil' },
  { id: 'transport_licensing', labelKey: 'services.catDriving' },
  { id: 'police_clearance', labelKey: 'services.catPolice' },
  { id: 'other_certificates', labelKey: 'services.catTax' },
];

function readCategoryParam(value: string | null): 'all' | ServiceCategory {
  return value && VALID_CATEGORIES.has(value as 'all' | ServiceCategory)
    ? (value as 'all' | ServiceCategory)
    : 'all';
}

export default function ServicesPage() {
  const { t, language } = useI18n();
  const { savedServiceIds, recentServiceIds, toggleSaveService } = useAppState();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const category = readCategoryParam(searchParams.get('category'));
  const savedOnly = searchParams.get('saved') === '1';
  const [catalogue, setCatalogue] = useState<GovernmentService[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);
  const filtered = filterServices(catalogue, query, category);
  const services = savedOnly ? filtered.filter((s) => savedServiceIds.includes(s.id)) : filtered;
  const outOfScope = detectOutOfScopeCitizenIntent(query);
  const recentServices = recentServiceIds
    .map((id) => catalogue.find((s) => s.id === id))
    .filter((s): s is GovernmentService => Boolean(s));

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    civicApi.services().then((result) => {
      if (!active) return;
      setCatalogue(result);
      setLoading(false);
    }).catch((cause: unknown) => {
      if (!active) return;
      setError(cause instanceof Error ? cause.message : 'Services could not be loaded.');
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [reloadNonce]);

  const updateFilters = (nextQuery: string, nextCategory: 'all' | ServiceCategory, nextSavedOnly = savedOnly) => {
    const params: Record<string, string> = {};
    if (nextQuery.trim()) params.q = nextQuery;
    if (nextCategory !== 'all') params.category = nextCategory;
    if (nextSavedOnly) params.saved = '1';
    setSearchParams(params, { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => setReloadNonce((n) => n + 1)}>
              {t('common.retry')}
            </Button>
          </div>
        )}
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t('services.title')}
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            {t('services.subtitle')}
          </p>
        </div>

        <UnofficialNotice />

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-xl">
              <Search
                className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <Input
                aria-label={t('services.searchPlaceholder')}
                value={query}
                onChange={(e) => updateFilters(e.target.value, category)}
                placeholder={t('services.searchPlaceholder')}
                className="pl-10"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={savedOnly ? 'default' : 'outline'}
                onClick={() => updateFilters(query, category, !savedOnly)}
              >
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                Saved ({savedServiceIds.length})
              </Button>
              <Link to="/compare">
                <Button size="sm" variant="outline">
                  <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                  Compare
                </Button>
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Suggestions:</span>
            {SEARCH_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => updateFilters(suggestion, category)}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:border-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
              >
                {suggestion}
              </button>
            ))}
          </div>

          {outOfScope.matched && (
            <Card className="border-amber-200 bg-amber-50/70 p-4 text-sm dark:border-amber-900/60 dark:bg-amber-950/30">
              <p className="font-semibold text-amber-950 dark:text-amber-200">
                Guidance for your query ({outOfScope.officialDepartment})
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-900 dark:text-amber-100">
                {outOfScope.message}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {outOfScope.officialUrl && (
                  <a href={outOfScope.officialUrl} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="outline">Open official department guidance</Button>
                  </a>
                )}
                {outOfScope.relatedServiceIds.map((relId) => (
                  <Link key={relId} to={`/services/${relId}`}>
                    <Button size="sm">Open related guide</Button>
                  </Link>
                ))}
              </div>
            </Card>
          )}

          <div
            role="tablist"
            aria-label="Service categories"
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={category === cat.id}
                onClick={() => updateFilters(query, cat.id)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                  category === cat.id
                    ? 'bg-blue-700 text-white dark:bg-blue-600'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                )}
              >
                {t(cat.labelKey)}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Card key={n} className="p-6 space-y-3">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-12 w-full" />
              </Card>
            ))}
          </div>
        ) : services.length === 0 ? (
          <Card className="p-10 text-center">
            <p className="text-base font-medium text-slate-900 dark:text-white">
              {t('services.emptyTitle')}
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t('services.emptyDesc')}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <Button variant="outline" onClick={() => setSearchParams({}, { replace: true })}>
                {t('services.resetFilters')}
              </Button>
              <Link to="/assistant">
                <Button>{t('services.askAssistant')}</Button>
              </Link>
            </div>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => {
              const title =
                language === 'si'
                  ? service.nameSi
                  : language === 'ta'
                  ? service.nameTa
                  : service.name;
              const isSaved = savedServiceIds.includes(service.id);
              return (
                <Card key={service.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {service.department} <span aria-hidden="true">·</span> {t('common.demoBadge')}
                      </p>
                      <button
                        type="button"
                        aria-label={isSaved ? `Remove ${service.name} from saved` : `Save ${service.name}`}
                        aria-pressed={isSaved}
                        onClick={() => toggleSaveService(service.id)}
                        className={cn(
                          'rounded-md p-1 transition-colors cursor-pointer',
                          isSaved ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                        )}
                      >
                        <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
                      </button>
                    </div>
                    <CardTitle className="text-base">{title}</CardTitle>
                    <CardDescription className="pt-1">{service.shortDescription}</CardDescription>
                  </CardHeader>
                  <CardFooter>
                    <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {service.requirements.length} required items
                    </span>
                    <Link to={`/services/${service.id}`}>
                      <Button size="sm" variant="outline">
                        {t('common.viewDetails')}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </Link>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}

        {recentServices.length > 0 && (
          <div className="space-y-3 border-t border-slate-200 pt-6 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recently viewed services</h2>
            <div className="flex flex-wrap gap-2">
              {recentServices.map((s) => (
                <Link key={s.id} to={`/services/${s.id}`}>
                  <Button size="sm" variant="outline">
                    {language === 'si' ? s.nameSi : language === 'ta' ? s.nameTa : s.name}
                  </Button>
                </Link>
              ))}
            </div>
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
