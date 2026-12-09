import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronRight, Search } from 'lucide-react';
import GlassLogoButton from '@/src/components/ui/glass-logo-button';
import { supportedServices } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import { rankLocalIntent } from '@/src/lib/services/intent';
import { formCodeOf, serviceName } from '@/src/lib/services/display';
import { assistantUrl } from '@/src/lib/assistant';
import { usePacks } from '@/src/features/packs/PacksContext';
import { packProgress } from '@/src/features/packs/status';
import { cn } from '@/src/lib/utils';
import type { ServiceCategory } from '@/src/types';

const CATEGORIES: Array<{ id: 'all' | ServiceCategory; labelKey: string }> = [
  { id: 'all', labelKey: 'services.catAll' },
  { id: 'travel_passport', labelKey: 'services.catPassports' },
  { id: 'identity_civil', labelKey: 'services.catCivil' },
  { id: 'transport_licensing', labelKey: 'services.catDriving' },
  { id: 'police_clearance', labelKey: 'services.catPolice' },
  { id: 'other_certificates', labelKey: 'services.catTax' },
  { id: 'welfare', labelKey: 'services.catWelfare' },
  { id: 'education', labelKey: 'services.catEducation' },
];

/** Every service, searchable and grouped by category; each opens its guided helper. */
export default function BrowsePage() {
  const { t, tf, language, tc } = useI18n();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [params, setParams] = useSearchParams();
  const { packForService } = usePacks();
  const query = params.get('q') ?? '';
  const category = (CATEGORIES.some((c) => c.id === params.get('category')) ? params.get('category') : 'all') as 'all' | ServiceCategory;

  const set = (key: string, value: string) => setParams((p) => { if (value && value !== 'all') p.set(key, value); else p.delete(key); return p; }, { replace: true });

  const matches = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return supportedServices;
    const ranked = rankLocalIntent(q, 20).suggestions.map((s) => s.id);
    return supportedServices
      .filter((s) => ranked.includes(s.id) || `${serviceName(s, language)} ${s.name} ${s.shortDescription} ${formCodeOf(s) ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => (ranked.indexOf(a.id) + 99) % 99 - (ranked.indexOf(b.id) + 99) % 99);
  }, [query, language]);
  const shown = matches.filter((s) => category === 'all' || s.category === category);
  const groups = CATEGORIES.filter((c) => c.id !== 'all')
    .map((c) => ({ ...c, services: shown.filter((s) => s.category === c.id) }))
    .filter((g) => g.services.length);

  return (
    <div>
      <h1 className="text-2xl font-bold sm:text-[32px]">{t('browse.title')}</h1>
      <p className="mt-1 text-ink-soft">{t('browse.subtitle')}</p>

      <div className="mt-5 flex items-center gap-2 rounded-(--radius-card) bg-surface p-1.5 pl-4 shadow-soft focus-within:ring-2 focus-within:ring-primary">
        <Search className="size-5 shrink-0 text-ink-soft" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => set('q', e.target.value)}
          placeholder={t('browse.searchPlaceholder')}
          aria-label={t('browse.searchPlaceholder')}
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none"
        />
      </div>

      <div role="radiogroup" aria-label={t('browse.category')} className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={category === c.id}
            onClick={() => set('category', c.id)}
            className={cn('shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition-colors',
              category === c.id ? 'bg-primary text-primary-ink ring-primary' : 'bg-surface text-ink-soft ring-line hover:text-ink')}
          >
            {t(c.labelKey)}
          </button>
        ))}
      </div>

      {(groups.length === 0 || query.trim().length >= 3) && (
        <div className={cn('rounded-(--radius-card) bg-surface p-6 shadow-soft', groups.length === 0 ? 'mt-8 text-center' : 'mt-6 flex flex-wrap items-center gap-3')}>
          <p className={cn(groups.length === 0 ? 'font-semibold' : 'min-w-0 flex-1 text-sm text-ink-soft')}>
            {groups.length === 0 ? t('browse.none') : t('build.ctaHint')}
          </p>
          {groups.length === 0 && <p className="mt-1 text-sm text-ink-soft">{t('build.ctaHint')}</p>}
          <div className={cn('flex flex-wrap items-center gap-3', groups.length === 0 && 'mt-4 justify-center')}>
            {query.trim().length >= 3 && (
              <GlassLogoButton
                width={44}
                height={44}
                logoHeight={22}
                radius={14}
                label={t('build.cta')}
                onClick={() => navigate(`/helper/new?${new URLSearchParams({ q: query.trim() })}`)}
              >
                {t('build.cta')}
              </GlassLogoButton>
            )}
            <Link to={assistantUrl({ question: query })} className="inline-flex items-center gap-2 font-semibold text-primary hover:underline">
              {t('browse.askAi')}
            </Link>
          </div>
        </div>
      )}

      {groups.map((group) => (
        <section key={group.id} className="mt-8" aria-labelledby={`cat-${group.id}`}>
          <h2 id={`cat-${group.id}`} className="text-lg font-semibold">{t(group.labelKey)} <span className="text-sm font-normal text-ink-soft">· {group.services.length}</span></h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {group.services.map((service, i) => {
              const pack = packForService(service.id);
              const progress = pack ? packProgress(pack, service) : undefined;
              return (
                <motion.li key={service.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : Math.min(i, 8) * 0.03 }}>
                  <Link
                    to={`/helper/${service.id}`}
                    className="flex h-full items-start justify-between gap-3 rounded-(--radius-card) bg-surface p-4 shadow-soft transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="min-w-0">
                      <span className="block font-semibold">{serviceName(service, language)}</span>
                      <span className="mt-1 block text-sm text-ink-soft line-clamp-2">{tc(service.shortDescription)}</span>
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        {formCodeOf(service) && <span className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-soft">{formCodeOf(service)}</span>}
                        {progress && progress.done > 0 && <span className="rounded-md bg-primary-tint px-2 py-0.5 text-xs font-semibold text-primary">{tf('browse.progress', { done: progress.done, total: progress.total })}</span>}
                      </span>
                    </span>
                    <ChevronRight className="mt-0.5 size-5 shrink-0 text-ink-soft" aria-hidden />
                  </Link>
                </motion.li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
