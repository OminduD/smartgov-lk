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
  const underlineId = useId();
  const [query, setQuery] = useState('');

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const search = query.trim();
    navigate(search ? `/services?q=${encodeURIComponent(search)}` : '/services');
  };

  return (
    <section aria-labelledby={titleId} className="civic-hero relative isolate flex flex-col overflow-clip border-b border-blue-100/80 dark:border-slate-800">
      <div aria-hidden="true" className="civic-hero-glow pointer-events-none absolute inset-x-0 -top-56 -z-10 mx-auto h-[34rem] max-w-5xl" />
      <div className="civic-hero-content relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 text-center sm:px-8">
        <div className="civic-hero-intro flex min-w-0 flex-col items-center">
          <p className="civic-hero-reveal inline-flex items-center gap-2 rounded-full border border-blue-200/70 bg-white/70 px-3.5 py-1.5 text-xs leading-snug font-semibold text-blue-800 sm:text-sm dark:border-blue-900 dark:bg-slate-900/75 dark:text-blue-200">
            <Landmark className="size-4 shrink-0" aria-hidden="true" />
            {landing.heroKicker}
          </p>

          <h1 id={titleId} className="civic-hero-reveal w-full text-balance font-display leading-[1.1] font-bold text-slate-950 dark:text-white">
            {landing.heroTitle}{' '}
            <span className="relative block text-blue-700 dark:text-blue-400">
              <span className="relative inline-block">
                {landing.heroTitleEmphasis}
                <svg aria-hidden="true" viewBox="0 0 520 22" preserveAspectRatio="none" className="pointer-events-none absolute -bottom-2.5 left-[3%] h-3 w-[94%] overflow-visible sm:-bottom-3 sm:h-4">
                  <defs>
                    <linearGradient id={underlineId}>
                      <stop stopColor="#60a5fa" />
                      <stop offset="1" stopColor="#6366f1" />
                    </linearGradient>
                  </defs>
                  <path className="civic-hero-underline" d="M6 15C138 1 342 2 514 12" pathLength="1" fill="none" stroke={`url(#${underlineId})`} strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>
            </span>
          </h1>

          <p className="civic-hero-subtitle civic-hero-reveal max-w-[35rem] text-balance text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
            {landing.heroSubtitle}
          </p>
        </div>

        <div className="civic-hero-actions flex w-full min-w-0 flex-col items-center">
          <div className="civic-hero-links civic-hero-reveal flex w-full max-w-lg flex-wrap justify-center gap-2.5 sm:gap-3.5">
            <Link
              to="/assistant"
              className={cn(buttonVariants({ size: 'lg' }), 'civic-hero-cta group relative min-h-12 max-w-full overflow-hidden rounded-xl border border-blue-700 bg-linear-to-b from-blue-600 to-blue-800 px-3.5 text-sm font-semibold whitespace-normal shadow-[0_8px_20px_-9px_#2563eb] hover:from-blue-700 hover:to-blue-900 sm:px-5 sm:text-base dark:border-blue-500 dark:from-blue-600 dark:to-blue-700')}
            >
              {landing.ctaAssistant}
              <ArrowRight className="size-4 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              to="/services"
              className={cn(buttonVariants({ size: 'lg', variant: 'outline' }), 'min-h-12 max-w-full rounded-xl border-blue-200/80 bg-white/90 px-3.5 text-sm font-semibold whitespace-normal shadow-sm hover:border-blue-300 hover:bg-blue-50 sm:px-5 sm:text-base dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800')}
            >
              <LayoutGrid className="size-4 shrink-0 text-blue-700 dark:text-blue-300" aria-hidden="true" />
              {landing.ctaExplore}
            </Link>
          </div>

          <form role="search" onSubmit={handleSearch} className="civic-hero-reveal w-full max-w-[34rem]">
            <label htmlFor={searchId} className="font-display text-sm font-semibold text-slate-800 sm:text-base dark:text-slate-100">
              {landing.searchLabel}
            </label>
            <div className="civic-hero-search mt-2.5 flex items-center gap-1.5 rounded-2xl border p-1.5 sm:gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-500 sm:left-3.5 dark:text-slate-400" aria-hidden="true" />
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
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2 left-8 flex items-center text-sm text-slate-500 sm:left-10 sm:text-base dark:text-slate-400">
                    <span className="civic-hero-search-example truncate">{landing.searchPlaceholder}</span>
                    <span className="civic-hero-caret ml-0.5 hidden h-4 w-px shrink-0 bg-blue-600 opacity-0 motion-safe:block" />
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

      <HeroCrowd pauseLabel={landing.pauseCrowdAnimation} resumeLabel={landing.resumeCrowdAnimation} />
    </section>
  );
}
