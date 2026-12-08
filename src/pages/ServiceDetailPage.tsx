import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, CheckCircle2, ExternalLink, FileCheck2, MessageSquare } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/src/components/layout/AppShell';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Skeleton } from '@/src/components/ui/primitives';
import { useAppState } from '@/src/features/store/AppStateContext';
import { civicApi } from '@/src/lib/api/civicApi';
import { findService, supportedServices } from '@/src/data/services/registry';
import { getRelatedServices } from '@/src/lib/services/search';
import { useI18n } from '@/src/lib/i18n';
import type { GovernmentService } from '@/src/types';

export default function ServiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t, language } = useI18n();
  const { createOrGetSessionForService, savedServiceIds, toggleSaveService, recordServiceView } = useAppState();
  const [service, setService] = useState<GovernmentService | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    civicApi.service(id || '').then((result) => {
      if (!active) return;
      setService(result);
      recordServiceView(result.id);
      setLoading(false);
    }).catch(() => {
      if (!active) return;
      setService(null);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id]);

  const handleStartCheck = () => {
    if (!service) return;
    const session = createOrGetSessionForService(service.id);
    navigate(`/applications/${session.id}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <PublicHeader />

      <main className="civic-page-container flex-1 space-y-8 py-10">
        <Link
          to="/services"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Services
        </Link>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : !service ? (
          <Card className="p-8 text-center">
            <h1 className="font-display text-xl font-semibold">Service not found</h1>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
              The requested citizen service could not be located.
            </p>
            <div className="mt-4">
              <Link to="/services">
                <Button>Return to Explorer</Button>
              </Link>
            </div>
          </Card>
        ) : (
          <>
            <div className="flex flex-col justify-between gap-6 pb-2 md:flex-row md:items-start">
              <div className="space-y-2">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  {service.department} <span aria-hidden="true">·</span> Last reviewed {service.lastReviewed}
                </p>
                <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl dark:text-white">
                  {language === 'si'
                    ? service.nameSi
                    : language === 'ta'
                    ? service.nameTa
                    : service.name}
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                  {service.description}
                </p>
              </div>

              <div className="flex flex-wrap gap-3 shrink-0">
                {service.readinessAvailable !== false && (
                  <Button onClick={handleStartCheck}>
                    <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                    {t('services.startReadinessCheck')}
                  </Button>
                )}
                <Link to={`/assistant?service=${service.id}`}>
                  <Button variant="outline">
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    {t('services.askAssistant')}
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  onClick={() => toggleSaveService(service.id)}
                  aria-pressed={savedServiceIds.includes(service.id)}
                >
                  <Bookmark
                    className="h-4 w-4"
                    fill={savedServiceIds.includes(service.id) ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  {savedServiceIds.includes(service.id) ? 'Saved' : 'Save'}
                </Button>
              </div>
            </div>

            <UnofficialNotice />

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-8">
                <Card>
                  <CardHeader>
                    <CardTitle>{t('services.eligibility')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2.5 text-sm text-neutral-700 dark:text-neutral-300">
                      {service.eligibilitySummary.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>{t('services.requiredDocs')}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {service.requirements.map((req) => (
                      <div key={req.id} className="rounded-lg bg-white/80 p-3.5 dark:bg-neutral-800/75">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-medium text-neutral-900 dark:text-neutral-100">
                            {req.title}
                          </p>
                          <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                            {req.appliesWhen ? 'Required when applicable' : req.mandatory ? 'Mandatory' : 'Optional'}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                          {req.description}
                        </p>
                        {service.officialSources.filter((source) => req.sourceIds?.includes(source.id)).map((source) =>
                          <a key={source.id} href={source.url} target="_blank" rel="noreferrer" className="mt-1 block text-xs text-brand-700 underline dark:text-brand-300">{source.title}</a>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>{t('services.procedure')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ol className="space-y-3 text-sm text-neutral-700 dark:text-neutral-300">
                      {findService(service.id)?.steps.map((step, idx) => (
                        <li key={step.text} className="flex items-start gap-3">
                          <span className="font-mono text-xs font-semibold text-brand-700 pt-0.5 dark:text-brand-400">
                            0{idx + 1}.
                          </span>
                          <div>{step.text}<br /><a href={step.source.url} target="_blank" rel="noreferrer" className="text-xs text-brand-700 underline dark:text-brand-300">{step.source.title}</a></div>
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>

                {service.faqs.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('services.faqs')}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {service.faqs.map((faq) => (
                        <details key={faq.question} className="group rounded-lg bg-white/80 p-3.5 dark:bg-neutral-800/75">
                          <summary className="cursor-pointer list-none font-medium text-neutral-900 dark:text-neutral-100">
                            {faq.question}
                          </summary>
                          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                            {faq.answer}
                          </p>
                          {service.officialSources.filter(({ id }) => id === faq.sourceId).map((source) => (
                            <a key={source.id} href={source.url} target="_blank" rel="noreferrer" className="mt-1 block text-xs text-brand-700 underline dark:text-brand-300">{source.title}</a>
                          ))}
                        </details>
                      ))}
                    </CardContent>
                  </Card>
                )}
              </div>

              <div className="space-y-6 lg:col-span-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">{t('services.feesAndTime')}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div>
                      <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                        Fees
                      </p>
                      <p className="mt-1 text-neutral-700 dark:text-neutral-300">{service.feesNote}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                        Processing Time
                      </p>
                      <p className="mt-1 text-neutral-700 dark:text-neutral-300">
                        {service.processingTimeNote}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">{t('services.officialSources')}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {service.officialSources.map((src) => (
                      <div
                        key={src.id}
                        className="rounded-lg bg-white/85 p-3 text-xs dark:bg-neutral-800/80"
                      >
                        <p className="font-medium text-neutral-900 dark:text-neutral-100">
                          {src.title}
                        </p>
                        <p className="mt-0.5 text-neutral-500 dark:text-neutral-400">
                          {src.department} · Retrieved {src.retrievedAt}
                        </p>
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 font-medium text-brand-700 hover:underline dark:text-brand-400"
                        >
                          Open official source
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Related &amp; Comparable Guides</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {getRelatedServices(service.id, supportedServices).map((rel) => (
                      <Link key={rel.id} to={`/services/${rel.id}`} className="block rounded-lg bg-white/85 p-2.5 text-xs transition-colors hover:bg-white dark:bg-neutral-800/80 dark:hover:bg-neutral-800">
                        <p className="font-medium text-neutral-900 dark:text-neutral-100">
                          {language === 'si' ? rel.nameSi : language === 'ta' ? rel.nameTa : rel.name}
                        </p>
                        <p className="text-neutral-500 dark:text-neutral-400">{rel.department}</p>
                      </Link>
                    ))}
                    <Link to="/compare" className="block pt-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-400">
                      Compare all services side-by-side →
                    </Link>
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
