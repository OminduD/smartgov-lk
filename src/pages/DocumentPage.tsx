import * as React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Download, ExternalLink, Globe, Loader2, PenLine, RefreshCcw, ShieldCheck, Upload } from 'lucide-react';
import { alternativeFormIds, findService } from '@/src/data/services/registry';
import { getFormMap } from '@/src/data/forms';
import type { FormMap } from '@/src/data/forms/schema';
import { applyUserPages } from '@/src/data/forms/transform';
import { useUserPages } from '@/src/features/forms/useUserPages';
import { civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { serviceName } from '@/src/lib/services/display';
import { FormGuide } from '@/src/features/forms/FormGuide';
import { DraftFormGuide } from '@/src/features/forms/DraftFormGuide';
import { isFormLike, officialFormPdf } from '@/src/lib/services/forms';
import { PrepareGuide } from '@/src/features/forms/PrepareGuide';
import { onlineGuideFor } from '@/src/data/online';
import { formTitle } from '@/src/features/forms/text';
import { RequirementIcon } from '@/src/features/packs/requirementIcon';
import { AddDocument } from '@/src/features/packs/AddDocument';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';

type Tab = 'where' | 'fill' | 'add';

export default function DocumentPage() {
  const { serviceId, requirementId } = useParams();
  const [params, setParams] = useSearchParams();
  const { t, tf, language, tc } = useI18n();
  const definition = findService(serviceId);
  const service = definition?.service;
  const requirement = service?.requirements.find((r) => r.id === requirementId);
  const [map, setMap] = React.useState<FormMap | undefined | null>(null);
  // Some items have more than one official form (B121 or E41): the person picks which one they are filling.
  const formChoices = requirement?.formId ? [requirement.formId, ...(alternativeFormIds[requirement.id] ?? [])] : [];
  const [formChoice, setFormChoice] = React.useState<string>();
  const formId = formChoice && formChoices.includes(formChoice) ? formChoice : requirement?.formId;
  const [choiceTitles, setChoiceTitles] = React.useState<Record<string, string>>({});
  const [showExample, setShowExample] = React.useState(false);
  const [official, setOfficial] = React.useState<Awaited<ReturnType<typeof civicApi.formStatus>>>();
  const userPages = useUserPages(serviceId ?? '', formId);
  const pageInput = React.useRef<HTMLInputElement>(null);
  const [pickPage, setPickPage] = React.useState(0);
  const [pendingFiles, setPendingFiles] = React.useState<File[]>();
  const copyInput = React.useRef<HTMLInputElement>(null);

  // The current official form is fetched live by the server; the guide uses it when it is the one we mapped.
  React.useEffect(() => {
    if (!formId) return;
    let live = true;
    setOfficial(undefined);
    civicApi.formStatus(formId).then((s) => live && setOfficial(s), () => undefined);
    return () => { live = false; };
  }, [formId]);

  React.useEffect(() => {
    let live = true;
    setMap(null);
    getFormMap(formId).then((m) => live && setMap(m));
    return () => { live = false; };
  }, [formId]);

  const choiceKey = formChoices.join(',');
  React.useEffect(() => {
    if (formChoices.length < 2) return;
    let live = true;
    Promise.all(formChoices.map((id) => getFormMap(id).then((m) => [id, m ? formTitle(m, language).split(/[:：]/)[0] : id.toUpperCase()] as const)))
      .then((pairs) => live && setChoiceTitles(Object.fromEntries(pairs)));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choiceKey, language]);

  if (!service || !requirement) {
    return (
      <div className="py-16 text-center">
        <p className="text-lg font-semibold">{t('doc.notFound')}</p>
        <Link to={service ? `/helper/${service.id}` : '/'} className="mt-4 inline-block font-semibold text-primary hover:underline">{t('doc.backToHelper')}</Link>
      </div>
    );
  }

  const isForm = Boolean(requirement.formId);
  // Forms we haven't mapped still get the box-by-box guide, built by Civic AI from the official PDF or the person's copy.
  const formLike = isFormLike(requirement);
  // Printouts of an online application (UGC, Mahapola): the online step-by-step guide is the "how to fill".
  const online = onlineGuideFor(service.id);
  const onlinePart = Boolean(online) && /print(out|ed)|online|on the printout/i.test(requirement.title);
  const officialPdf = !map ? officialFormPdf(service, requirement) : undefined;
  const tab: Tab = (params.get('tab') as Tab | null) ?? 'where';
  const setTab = (next: Tab) => setParams((p) => { p.set('tab', next); return p; }, { replace: true });
  const sources = service.officialSources.filter((s) => requirement.sourceIds?.includes(s.id));
  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'where', label: t('doc.tabs.where') },
    { id: 'fill', label: formLike ? t('doc.tabs.fill') : t('doc.tabs.prepare') },
    { id: 'add', label: t('doc.tabs.addCheck') },
  ];
  const liveFile = map && official && official.status !== 'changed' ? `/api/forms/${map.id}/official.pdf` : map?.file;
  const guideMap = map ? applyUserPages({ ...map, file: liveFile ?? map.file }, userPages.pages) : map;
  const checkedOn = official?.lastModified ? new Date(official.lastModified).toLocaleDateString(language === 'en' ? 'en-GB' : language, { day: 'numeric', month: 'short', year: 'numeric' }) : undefined;

  return (
    <div className={cn('mx-auto', tab === 'fill' ? 'max-w-6xl' : 'max-w-3xl')}>
      <div className="screen-only">
        <Link to={`/helper/${service.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-ink-soft hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden />{serviceName(service, language)}
        </Link>
        <h1 className="mt-2 flex items-center gap-3 text-2xl font-bold leading-tight">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-tint text-primary"><RequirementIcon requirement={requirement} /></span>
          {map ? formTitle(map, language) : tc(requirement.title)}
        </h1>

        <div role="tablist" aria-label={requirement.title} className="mt-5 flex gap-1 rounded-(--radius-control) bg-surface-2 p-1">
          {tabs.map((item) => (
            <button
              key={item.id}
              role="tab"
              type="button"
              id={`tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls={`panel-${item.id}`}
              onClick={() => setTab(item.id)}
              className={cn(
                'min-h-10 flex-1 rounded-[10px] px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary cursor-pointer',
                tab === item.id ? 'bg-surface text-ink shadow-soft' : 'text-ink-soft hover:text-ink'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-5">
        {tab === 'where' && (
          <div className="space-y-4">
            <div className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
              <p>{tc(requirement.howToGet ?? requirement.description)}</p>
              {requirement.notes && <p className="mt-2 text-sm text-ink-soft">{tc(requirement.notes)}</p>}
              <p className="mt-3 text-sm"><span className="text-ink-soft">{t('doc.issuedBy')}:</span> <span className="font-medium">{tc(service.department)}</span></p>
            </div>
            {isForm && map && (
              <>
                <div className="flex flex-wrap gap-2">
                  <a href={`/api/forms/${map.id}/official.pdf?download=1`} className="inline-flex h-11 items-center gap-2 rounded-(--radius-control) bg-surface px-5 text-sm font-semibold shadow-soft hover:bg-surface-2">
                    <Download className="size-4" aria-hidden />{t('doc.downloadBlank')}
                  </a>
                  <Button variant="soft" onClick={() => { setShowExample(true); setTab('fill'); }}>
                    <PenLine className="size-4" aria-hidden />{t('doc.seeExample')}
                  </Button>
                </div>
                <p className="flex items-start gap-2 text-xs text-ink-soft">
                  {official?.status === 'changed' ? <RefreshCcw className="mt-0.5 size-3.5 shrink-0 text-warn" aria-hidden /> : <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-ok" aria-hidden />}
                  <span>
                    {!official ? t('doc.formChecking')
                      : official.status === 'same' ? tf('doc.formLive', { date: checkedOn ?? '' })
                      : official.status === 'changed' ? t('doc.formChanged')
                      : t('doc.formFallback')}
                  </span>
                </p>
              </>
            )}
            <Button size="lg" className="w-full sm:w-auto" onClick={() => setTab('fill')}>
              {formLike ? t('doc.letsFill') : t('doc.letsPrepare')}<ArrowRight className="size-4" aria-hidden />
            </Button>
            {formLike && !map && (
              <div className="flex flex-wrap items-center gap-3 rounded-(--radius-card) bg-surface p-4 shadow-soft">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{t('doc.haveCopy')}</p>
                  <p className="text-sm text-ink-soft">{t('doc.haveCopyHint')}</p>
                </div>
                <Button variant="outline" onClick={() => copyInput.current?.click()}>
                  <Upload className="size-4" aria-hidden />{t('doc.uploadCopy')}
                </Button>
                {officialPdf && (
                  <a href={officialPdf.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                    <Download className="size-4" aria-hidden />{t('doc.officialForm')}
                  </a>
                )}
                <input
                  ref={copyInput}
                  type="file"
                  accept="image/*,application/pdf"
                  multiple
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) { setPendingFiles(f); setTab('fill'); } }}
                />
              </div>
            )}
            {sources.length > 0 && (
              <ul className="space-y-2">
                {sources.map((s) => (
                  <li key={s.id}>
                    <a href={s.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 rounded-xl bg-surface px-4 py-3 text-sm shadow-soft hover:bg-surface-2">
                      <span><span className="block text-xs text-ink-soft">{t('doc.officialSource')}</span><span className="font-medium">{s.title}</span></span>
                      <ExternalLink className="size-4 shrink-0 text-ink-soft" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === 'fill' && onlinePart && online && (
          <Link to={`/helper/${service.id}/online?step=${/grama niladhari|certif/i.test(requirement.title) ? online.steps.length : 1}`} className="mb-6 flex items-center gap-4 rounded-(--radius-card) bg-primary p-4 text-primary-ink shadow-soft hover:brightness-110">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-ink/15"><Globe className="size-6" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t('online.docCardTitle')}</span>
              <span className="block text-sm opacity-90">{tf('online.docCardBody', { portal: new URL(online.portal.url).host })}</span>
            </span>
            <ArrowRight className="size-5 shrink-0" aria-hidden />
          </Link>
        )}

        {tab === 'fill' && !formLike && (
          <PrepareGuide service={service} requirement={requirement} onReady={() => { setTab('add'); window.scrollTo({ top: 0 }); }} />
        )}

        {tab === 'fill' && formLike && !isForm && (
          <DraftFormGuide
            service={service}
            requirement={requirement}
            officialPdf={officialPdf}
            pendingFiles={pendingFiles}
            onPendingUsed={() => setPendingFiles(undefined)}
            onCheck={() => { setTab('add'); window.scrollTo({ top: 0 }); }}
          />
        )}

        {tab === 'fill' && isForm && formChoices.length > 1 && (
          <div className="mb-4 flex flex-wrap items-center gap-2" role="radiogroup" aria-label={t('doc.whichForm')}>
            <span className="text-sm font-semibold">{t('doc.whichForm')}</span>
            {formChoices.map((id) => (
              <button key={id} type="button" role="radio" aria-checked={formId === id} onClick={() => setFormChoice(id)}
                className={cn('rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 cursor-pointer', formId === id ? 'bg-primary text-primary-ink ring-primary' : 'bg-surface ring-line hover:bg-surface-2')}>
                {choiceTitles[id] ?? id.toUpperCase()}
              </button>
            ))}
          </div>
        )}

        {tab === 'fill' && isForm && (
          map === null ? (
            <p role="status" className="text-ink-soft">{t('formGuide.loading')}</p>
          ) : map ? (
            <>
              {userPages.busyPage !== null && (
                <p role="status" className="mb-3 flex items-center gap-2 rounded-xl bg-primary-tint px-3 py-2 text-sm text-primary">
                  <Loader2 className="size-4 animate-spin" aria-hidden />{tf('formGuide.pageAligning', { number: userPages.busyPage + 1 })}
                </p>
              )}
              {userPages.error && <p role="alert" className="mb-3 rounded-xl bg-wrong-tint px-3 py-2 text-sm text-wrong">{userPages.error}</p>}
              {official?.status === 'changed' && <p className="mb-3 rounded-xl bg-warn-tint px-3 py-2 text-sm text-warn">{t('doc.formChangedGuide')}</p>}
              <FormGuide
                map={guideMap!}
                serviceId={service.id}
                showExample={showExample}
                onShowExample={setShowExample}
                onCheck={() => { setTab('add'); window.scrollTo({ top: 0 }); }}
                onPageDifferent={(page) => { setPickPage(page); pageInput.current?.click(); }}
                pageImages={userPages.images}
              />
              <input
                ref={pageInput}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void userPages.replace(pickPage, f); }}
              />
            </>
          ) : (
            <DraftFormGuide
              service={service}
              requirement={requirement}
              officialPdf={officialPdf}
              pendingFiles={pendingFiles}
              onPendingUsed={() => setPendingFiles(undefined)}
              onCheck={() => { setTab('add'); window.scrollTo({ top: 0 }); }}
            />
          )
        )}

        {tab === 'add' && <AddDocument service={service} requirement={requirement} />}
      </div>
    </div>
  );
}
