import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, Shield } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/src/components/layout/AppShell';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/src/components/ui/card';
import { CitizenServicesHero } from '@/src/components/ui/modren-and-stunning-hero-section';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { supportedServices } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import preparationImage from '@/src/assets/images/civic_document_prep_1796442608176.jpg';

export default function LandingPage() {
  const { t, language } = useI18n();
  const [prepImgError, setPrepImgError] = useState(false);

  const popularServices = supportedServices;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicHeader />

      <main className="flex-1">
        <CitizenServicesHero />

        <div className="mx-auto mt-6 max-w-6xl px-4 sm:px-6">
          <UnofficialNotice />
        </div>

        {/* Popular Citizen Services */}
        <section className="py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                  {t('landing.popularTitle')}
                </h2>
                <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                  {t('landing.popularSubtitle')}
                </p>
              </div>
              <Link
                to="/services"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 dark:text-blue-400"
              >
                {t('landing.ctaExplore')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {popularServices.map((service) => {
                const displayName =
                  language === 'si'
                    ? service.nameSi
                    : language === 'ta'
                    ? service.nameTa
                    : service.name;
                return (
                  <Card key={service.id} className="flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700">
                    <CardHeader className="pb-3">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {service.department}
                      </p>
                      <CardTitle className="text-base">{displayName}</CardTitle>
                      <CardDescription className="line-clamp-2 pt-1">
                        {service.shortDescription}
                      </CardDescription>
                    </CardHeader>
                    <CardFooter className="pt-3">
                      <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {service.requirements.length} checklist items
                      </span>
                      <Link
                        to={`/services/${service.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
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
        <section className="border-y border-slate-200 bg-white py-14 sm:py-16 dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 aspect-[4/3] dark:border-slate-800 dark:bg-slate-800">
                {!prepImgError ? (
                  <img
                    src={preparationImage}
                    alt="Minimalist document checklist folder and binder ready for citizen submission"
                    referrerPolicy="no-referrer"
                    onError={() => setPrepImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-slate-600 dark:text-slate-400">
                    Checklist & Consistency Verification
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-6 lg:col-span-7">
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                  {t('landing.howItWorksTitle')}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {t('landing.howItWorksSubtitle')}
                </p>
              </div>

              <div className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {[
                  { num: '01.', title: t('landing.step1Title'), desc: t('landing.step1Desc') },
                  { num: '02.', title: t('landing.step2Title'), desc: t('landing.step2Desc') },
                  { num: '03.', title: t('landing.step3Title'), desc: t('landing.step3Desc') },
                ].map((step) => (
                  <div key={step.num} className="grid gap-2 py-4 sm:grid-cols-12 sm:gap-4">
                    <span className="font-mono text-sm font-medium text-blue-700 sm:col-span-1 dark:text-blue-400">
                      {step.num}
                    </span>
                    <div className="space-y-1 sm:col-span-11">
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {step.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-1">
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
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 max-w-2xl space-y-1.5">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                {t('landing.trustTitle')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {t('landing.trustSubtitle')}
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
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
                  <Card key={item.title}>
                    <CardHeader>
                      <Icon className="mb-2 h-5 w-5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                      <CardTitle className="text-base">{item.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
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
