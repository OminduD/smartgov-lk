import * as React from 'react';
import { Download, Eye, ShieldCheck, Languages, Puzzle } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';

/** The CivicReady browser extension: what it does, how to install it, and a live demo on a practice form. */
export default function ExtensionPage() {
  const { t, language } = useI18n();
  const [demoLang, setDemoLang] = React.useState(language);
  const steps = ['s1', 's2', 's3', 's4', 's5'] as const;
  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-sm font-semibold uppercase tracking-wide text-primary">{t('ext.kicker')}</p>
      <h1 className="mt-1 text-3xl font-bold leading-tight sm:text-4xl">{t('ext.title')}</h1>
      <p className="mt-2 max-w-2xl text-lg text-ink-soft">{t('ext.subtitle')}</p>

      <ul className="mt-6 grid gap-3 sm:grid-cols-3">
        {[[Eye, 'f1'], [Languages, 'f2'], [ShieldCheck, 'f3']].map(([Icon, k]) => {
          const I = Icon as typeof Eye;
          return (
            <li key={k as string} className="rounded-(--radius-card) bg-surface p-4 shadow-soft">
              <I className="size-6 text-primary" aria-hidden />
              <p className="mt-2 font-semibold">{t(`ext.${k}Title`)}</p>
              <p className="mt-1 text-sm text-ink-soft">{t(`ext.${k}Body`)}</p>
            </li>
          );
        })}
      </ul>

      <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]" aria-labelledby="install">
        <div className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
          <h2 id="install" className="flex items-center gap-2 text-lg font-semibold"><Puzzle className="size-5 text-primary" aria-hidden />{t('ext.installTitle')}</h2>
          <a href="/downloads/civicready-extension.zip" download className="mt-4 inline-flex h-12 items-center gap-2 rounded-(--radius-control) bg-primary px-5 font-semibold text-primary-ink shadow-soft hover:brightness-110">
            <Download className="size-5" aria-hidden />{t('ext.download')}
          </a>
          <ol className="mt-5 space-y-3">
            {steps.map((s, i) => (
              <li key={s} className="flex gap-3 text-sm">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-ink">{i + 1}</span>
                <span>{t(`ext.${s}`)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 rounded-xl bg-surface-2 p-3 text-xs text-ink-soft">{t('ext.browsers')}</p>
          <p className="mt-2 text-xs text-ink-soft">{t('ext.privacy')}</p>
        </div>

        <div className="rounded-(--radius-card) bg-surface p-3 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-1">
            <h2 className="text-lg font-semibold">{t('ext.demoTitle')}</h2>
            <div className="flex rounded-full bg-surface-2 p-0.5 text-xs font-semibold" role="tablist" aria-label={t('ext.demoLang')}>
              {(['en', 'si', 'ta'] as const).map((l) => (
                <button key={l} type="button" role="tab" aria-selected={demoLang === l} onClick={() => setDemoLang(l)} className={cn('rounded-full px-3 py-1 cursor-pointer', demoLang === l ? 'bg-surface shadow-soft' : 'text-ink-soft')}>
                  {l === 'en' ? 'English' : l === 'si' ? 'සිංහල' : 'தமிழ்'}
                </button>
              ))}
            </div>
          </div>
          <p className="px-2 pt-1 text-sm text-ink-soft">{t('ext.demoHint')}</p>
          <iframe
            key={demoLang}
            title={t('ext.demoTitle')}
            src={`/demo/online-form.html?demo=1&lang=${demoLang}`}
            className="mt-3 h-[640px] w-full rounded-xl border border-line bg-white"
          />
          <a href={`/demo/online-form.html?demo=1&lang=${demoLang}`} target="_blank" rel="noreferrer" className="mt-2 inline-block px-2 text-sm font-semibold text-primary hover:underline">{t('ext.demoOpen')}</a>
        </div>
      </section>
    </div>
  );
}
