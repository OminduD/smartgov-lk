import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/src/components/layout/AppShell';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { Button } from '@/src/components/ui/button';
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input, Skeleton } from '@/src/components/ui/primitives';
import { civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';
import type { GovernmentService, ServiceCategory } from '@/src/types';

const CATEGORIES: Array<{ id: 'all' | ServiceCategory; label: string }> = [
  { id: 'all', label: 'All Services' },
  { id: 'travel_passport', label: 'Passports' },
  { id: 'identity_civil', label: 'Civil records' },
  { id: 'transport_licensing', label: 'Driving licences' },
];

export default function ServicesPage() {
  const { t, language } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState<'all' | ServiceCategory>('all');
  const [catalogue, setCatalogue] = useState<GovernmentService[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const services = catalogue.filter((service) =>
    (category === 'all' || service.category === category) &&
    [service.name, service.nameSi, service.nameTa, service.department, service.description, ...service.requirements.map((item) => item.title)]
      .some((text) => text.toLowerCase().includes(query.trim().toLowerCase()))
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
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
  }, []);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (value.trim()) {
      setSearchParams({ q: value });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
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
          <div className="relative max-w-xl">
            <Search
              className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <Input
              aria-label={t('services.searchPlaceholder')}
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder={t('services.searchPlaceholder')}
              className="pl-10"
            />
          </div>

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
                onClick={() => setCategory(cat.id)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                  category === cat.id
                    ? 'bg-blue-700 text-white dark:bg-blue-600'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                )}
              >
                {cat.label}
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
              No matching government services found
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Try clearing your search filter or ask the AI Assistant directly.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <Button variant="outline" onClick={() => { setQuery(''); setCategory('all'); }}>
                Reset filters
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
              return (
                <Card key={service.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {service.department} <span aria-hidden="true">·</span> {t('common.demoBadge')}
                    </p>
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
      </main>

      <PublicFooter />
    </div>
  );
}
