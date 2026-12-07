import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, Shield } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/src/components/layout/AppShell';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/src/components/ui/card';
import { CitizenServicesHero } from '@/src/components/ui/modren-and-stunning-hero-section';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { supportedServices } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import preparationImage from '@/src/assets/images/civic-document-preparation.webp';

export default function LandingPage() {
  const { t, language } = useI18n();
  const [prepImgError, setPrepImgError] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const main = mainRef.current;
    if (!main || !('IntersectionObserver' in window)) return;

    const items = main.querySelectorAll<HTMLElement>('[data-landing-reveal]');
    const headerHeight = main.previousElementSibling?.getBoundingClientRect().height ?? 0;
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting, boundingClientRect, rootBounds } of entries) {
        if (!(target instanceof HTMLElement)) continue;

        const reveal = target.dataset.landingReveal;
        if (!isIntersecting) {
          const top = rootBounds?.top ?? headerHeight;
          target.dataset.landingReveal = boundingClientRect.bottom <= top ? 'above' : 'below';
        } else if (reveal === 'above' || reveal === 'below') {
          target.dataset.landingReveal = reveal === 'above' ? 'from-top' : 'from-bottom';
        }
      }
    }, { rootMargin: `-${headerHeight}px 0px 16px` });

    for (const item of items) observer.observe(item);

    return () => {
      observer.disconnect();
      for (const item of items) item.dataset.landingReveal = '';
    };
  }, []);

  const popularServices = supportedServices;

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <PublicHeader />

      <main ref={mainRef} className="flex-1">
        <CitizenServicesHero />

        <div className="civic-container mt-6">
          <UnofficialNotice />
        </div>

        {/* Popular Citizen Services */}
        <section className="py-14 sm:py-16">
          <div className="civic-container">
            <div data-landing-reveal="" className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-900 sm:text-3xl dark:text-white">
                  {t('landing.popularTitle')}
                </h2>
                <p className="max-w-2xl text-sm text-neutral-600 dark:text-neutral-400">
                  {t('landing.popularSubtitle')}
                </p>
              </div>
              <Link
                to="/services"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline whitespace-nowrap shrink-0 dark:text-brand-400"
              >
                {t('landing.ctaExplore')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="civic-landing-reveal-grid grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {popularServices.map((service) => {
                const displayName =
                  language === 'si'
                    ? service.nameSi
                    : language === 'ta'
                    ? service.nameTa
                    : service.name;
                return (
                  <Card key={service.id} data-landing-reveal="" className="flex flex-col justify-between transition-colors hover:bg-sand dark:hover:bg-neutral-800">
                    <CardHeader className="pb-3">
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {service.department}
                      </p>
                      <CardTitle className="text-base">{displayName}</CardTitle>
                      <CardDescription className="line-clamp-2 pt-1">
                        {service.shortDescription}
                      </CardDescription>
                    </CardHeader>
                    <CardFooter className="pt-3">
                      <span className="text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
                        {service.requirements.length} checklist items
                      </span>
                      <Link
                        to={`/services/${service.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
                      >
                        {t('common.viewDetails')}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="bg-neutral-100 py-14 sm:py-16 dark:bg-neutral-900/60">
          <div className="civic-container grid items-center gap-10 lg:grid-cols-12">
            <div data-landing-reveal="" className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl bg-sand/70 aspect-[4/3] dark:bg-neutral-800">
                {!prepImgError ? (
                  <img
                    src={preparationImage}
                    alt="Application checklist with a gold clip and a maroon binder"
                    referrerPolicy="no-referrer"
                    onError={() => setPrepImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-neutral-600 dark:text-neutral-400">
                    Checklist & Consistency Verification
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-6 lg:col-span-7">
              <div data-landing-reveal="" className="space-y-2">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-900 sm:text-3xl dark:text-white">
                  {t('landing.howItWorksTitle')}
                </h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  {t('landing.howItWorksSubtitle')}
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  { num: '01.', title: t('landing.step1Title'), desc: t('landing.step1Desc') },
                  { num: '02.', title: t('landing.step2Title'), desc: t('landing.step2Desc') },
                  { num: '03.', title: t('landing.step3Title'), desc: t('landing.step3Desc') },
                ].map((step) => (
                  <div key={step.num} data-landing-reveal="" className="grid gap-2 rounded-xl bg-white/80 px-4 py-4 sm:grid-cols-12 sm:gap-4 dark:bg-neutral-900/90">
                    <span className="font-mono text-sm font-medium text-brand-700 sm:col-span-1 dark:text-brand-400">
                      {step.num}
                    </span>
                    <div className="space-y-1 sm:col-span-11">
                      <h3 className="font-display text-base font-semibold text-neutral-900 dark:text-white">
                        {step.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div data-landing-reveal="" className="pt-1">
                <Link to="/services/passport-new">
                  <Button variant="default">
                    Try Passport Readiness Demo
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Privacy & Trust */}
        <section className="py-14 sm:py-16">
          <div className="civic-container">
            <div data-landing-reveal="" className="mb-8 max-w-2xl space-y-1.5">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-900 sm:text-3xl dark:text-white">
                {t('landing.trustTitle')}
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                {t('landing.trustSubtitle')}
              </p>
            </div>

            <div className="civic-landing-reveal-grid grid gap-5 md:grid-cols-3">
              {[
                {
                  icon: Shield,
                  title: t('landing.trustPoint1Title'),
                  desc: t('landing.trustPoint1Desc'),
                },
                {
                  icon: Lock,
                  title: t('landing.trustPoint2Title'),
                  desc: t('landing.trustPoint2Desc'),
                },
                {
                  icon: CheckCircle2,
                  title: t('landing.trustPoint3Title'),
                  desc: t('landing.trustPoint3Desc'),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.title} data-landing-reveal="">
                    <CardHeader>
                      <Icon className="mb-2 h-5 w-5 text-brand-700 dark:text-brand-400" aria-hidden="true" />
                      <CardTitle className="text-base">{item.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                        {item.desc}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
