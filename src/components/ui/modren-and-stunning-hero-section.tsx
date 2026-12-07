import { useId, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Landmark, LayoutGrid, Search } from 'lucide-react';
import { Button, buttonVariants } from '@/src/components/ui/button';
import { HeroCrowd } from '@/src/components/ui/hero-crowd';
import { Input } from '@/src/components/ui/primitives';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';

export function CitizenServicesHero() {
  const { dict: { landing } } = useI18n();
  const navigate = useNavigate();
  const searchId = useId();
  const titleId = useId();
  const [query, setQuery] = useState('');

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const search = query.trim();
    navigate(search ? `/services?q=${encodeURIComponent(search)}` : '/services');
  };

  return (
    <section aria-labelledby={titleId} className="civic-hero relative isolate flex flex-col overflow-clip">
      <div aria-hidden="true" className="civic-hero-glow pointer-events-none absolute inset-x-0 -top-56 -z-10 h-[34rem]" />
      <div className="civic-hero-content civic-container relative z-10 flex flex-1 flex-col items-center justify-center text-center">
        <div className="civic-hero-intro flex min-w-0 flex-col items-center">
          <p className="civic-hero-reveal inline-flex items-center gap-2 rounded-full bg-white/80 px-3.5 py-1.5 text-xs leading-snug font-semibold text-brand-800 sm:text-sm dark:bg-neutral-900/80 dark:text-brand-200">
            <Landmark className="size-4 shrink-0" aria-hidden="true" />
            {landing.heroKicker}
          </p>

          <h1 id={titleId} className="civic-hero-reveal w-full text-balance font-display leading-[1.1] font-bold text-neutral-900 dark:text-white">
            {landing.heroTitle}{' '}
            <span className="relative block text-brand-700 dark:text-brand-400">
              <span className="relative inline-block">
                {landing.heroTitleEmphasis}
                <svg aria-hidden="true" viewBox="0 0 520 22" preserveAspectRatio="none" className="pointer-events-none absolute -bottom-2.5 left-[3%] h-3 w-[94%] overflow-visible sm:-bottom-3 sm:h-4">
                  <path className="civic-hero-underline" d="M6 15C138 1 342 2 514 12" pathLength="1" fill="none" stroke="var(--color-gold)" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>
            </span>
          </h1>

          <p className="civic-hero-subtitle civic-hero-reveal max-w-[35rem] text-balance text-base leading-relaxed text-neutral-600 sm:text-lg dark:text-neutral-300">
            {landing.heroSubtitle}
          </p>
        </div>

        <div className="civic-hero-actions flex w-full min-w-0 flex-col items-center">
          <div className="civic-hero-links civic-hero-reveal flex w-full max-w-lg flex-wrap justify-center gap-2.5 sm:gap-3.5">
            <Link
              to="/assistant"
              className={cn(buttonVariants({ size: 'lg' }), 'civic-hero-cta group relative min-h-12 max-w-full overflow-hidden rounded-xl px-3.5 text-sm font-semibold whitespace-normal shadow-[0_8px_20px_-9px_var(--color-brand-700)] sm:px-5 sm:text-base')}
            >
              {landing.ctaAssistant}
              <ArrowRight className="size-4 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              to="/services"
              className={cn(buttonVariants({ size: 'lg', variant: 'outline' }), 'min-h-12 max-w-full rounded-xl bg-white/90 px-3.5 text-sm font-semibold whitespace-normal hover:bg-white hover:text-neutral-900 sm:px-5 sm:text-base dark:bg-neutral-900/90 dark:hover:bg-neutral-800 dark:hover:text-neutral-100')}
            >
              <LayoutGrid className="size-4 shrink-0 text-brand-700 dark:text-brand-300" aria-hidden="true" />
              {landing.ctaExplore}
            </Link>
          </div>

          <form role="search" onSubmit={handleSearch} className="civic-hero-reveal w-full max-w-[34rem]">
            <label htmlFor={searchId} className="font-display text-sm font-semibold text-neutral-800 sm:text-base dark:text-neutral-100">
              {landing.searchLabel}
            </label>
            <div className="civic-hero-search mt-2.5 flex items-center gap-1.5 rounded-2xl p-1.5 sm:gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-neutral-500 sm:left-3.5 dark:text-neutral-400" aria-hidden="true" />
                <Input
                  id={searchId}
                  type="search"
                  name="q"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  autoComplete="off"
                  className="h-11 rounded-xl border-0 bg-transparent pl-8 text-base sm:pl-10 dark:bg-transparent"
                />
                {!query && (
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2 left-8 flex items-center text-sm text-neutral-500 sm:left-10 sm:text-base dark:text-neutral-400">
                    <span className="civic-hero-search-example truncate">{landing.searchPlaceholder}</span>
                    <span className="civic-hero-caret ml-0.5 hidden h-4 w-px shrink-0 bg-brand-600 opacity-0 motion-safe:block" />
                  </span>
                )}
              </div>
              <Button type="submit" variant="secondary" className="h-auto min-h-11 max-w-[50%] shrink-0 rounded-xl px-3 py-1 text-sm font-semibold whitespace-normal sm:px-5">
                {landing.searchButton}
                <ArrowRight className="hidden size-4 shrink-0 sm:block" aria-hidden="true" />
              </Button>
            </div>
          </form>
        </div>
      </div>

      <HeroCrowd />
    </section>
  );
}
