import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileSearch, Lock, MessageSquare, Search, Shield } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/src/components/layout/AppShell';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input } from '@/src/components/ui/primitives';
import { UnofficialNotice } from '@/src/components/shared/UnofficialNotice';
import { supportedServices } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';

export default function LandingPage() {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [heroImgError, setHeroImgError] = useState(false);
  const [prepImgError, setPrepImgError] = useState(false);

  const popularServices = supportedServices;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/services?q=${encodeURIComponent(q)}` : '/services');
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-white py-12 sm:py-16 lg:py-20 dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-12">
            <div className="flex flex-col justify-center space-y-6 lg:col-span-7">
              <p className="text-xs font-medium tracking-wide text-blue-700 dark:text-blue-400">
                {t('landing.heroKicker')}
              </p>

              <h1 className="text-balance font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.12] tracking-tight text-slate-900 dark:text-white">
                {t('landing.heroTitle')}
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
                {t('landing.heroSubtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/assistant">
                  <Button size="lg" variant="default">
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    {t('landing.ctaAssistant')}
                  </Button>
                </Link>
                <Link to="/services">
                  <Button size="lg" variant="outline">
                    {t('landing.ctaExplore')}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              </div>

              <form onSubmit={handleSearch} className="pt-2">
                <label htmlFor="landing-service-search" className="sr-only">
                  {t('landing.searchPlaceholder')}
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                    <Input
                      id="landing-service-search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t('landing.searchPlaceholder')}
                      className="h-11 pl-10"
                    />
                  </div>
                  <Button type="submit" variant="secondary" className="h-11 px-5">
                    {t('landing.searchButton')}
                  </Button>
                </div>
              </form>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-64 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 sm:h-80 lg:h-full dark:border-slate-800 dark:bg-slate-800">
                {!heroImgError ? (
                  <img
                    src={heroImage}
                    alt="Sri Lankan citizen organizing government service application folders at a sunlit desk"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-slate-100 p-8 text-center dark:from-slate-900 dark:to-slate-800">
                    <FileSearch className="mb-3 h-10 w-10 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                    <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      Document Preparation Workspace
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Checklist, extraction & consistency guidance
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="mx-auto mt-10 max-w-6xl px-4 sm:px-6">
            <UnofficialNotice />
          </div>
        </section>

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
import heroImage from '@/src/assets/images/hero_civic_service_1796442607466.jpg';
import preparationImage from '@/src/assets/images/civic_document_prep_1796442608176.jpg';
