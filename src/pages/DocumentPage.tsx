import * as React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, ExternalLink, FileDown, PenLine } from 'lucide-react';
import { findService } from '@/src/data/services/registry';
import { getFormMap } from '@/src/data/forms';
import type { FormMap } from '@/src/data/forms/schema';
import { useI18n } from '@/src/lib/i18n';
import { serviceName } from '@/src/lib/services/display';
import { FormGuide } from '@/src/features/forms/FormGuide';
import { formTitle } from '@/src/features/forms/text';
import { RequirementIcon } from '@/src/features/packs/requirementIcon';
import { AddDocument } from '@/src/features/packs/AddDocument';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';

type Tab = 'where' | 'fill' | 'add';

export default function DocumentPage() {
  const { serviceId, requirementId } = useParams();
  const [params, setParams] = useSearchParams();
  const { t, language } = useI18n();
  const definition = findService(serviceId);
  const service = definition?.service;
  const requirement = service?.requirements.find((r) => r.id === requirementId);
  const [map, setMap] = React.useState<FormMap | undefined | null>(null);
  const [showExample, setShowExample] = React.useState(false);

  React.useEffect(() => {
    let live = true;
    setMap(null);
    getFormMap(requirement?.formId).then((m) => live && setMap(m));
    return () => { live = false; };
  }, [requirement?.formId]);

  if (!service || !requirement) {
    return (
      <div className="py-16 text-center">
        <p className="text-lg font-semibold">{t('doc.notFound')}</p>
        <Link to={service ? `/helper/${service.id}` : '/'} className="mt-4 inline-block font-semibold text-primary hover:underline">{t('doc.backToHelper')}</Link>
      </div>
    );
  }

  const isForm = Boolean(requirement.formId);
  const tab: Tab = (params.get('tab') as Tab | null) ?? (isForm ? 'fill' : 'add');
  const setTab = (next: Tab) => setParams((p) => { p.set('tab', next); return p; }, { replace: true });
  const sources = service.officialSources.filter((s) => requirement.sourceIds?.includes(s.id));
  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'where', label: t('doc.tabs.where') },
    ...(isForm ? [{ id: 'fill' as const, label: t('doc.tabs.fill') }] : []),
    { id: 'add', label: t('doc.tabs.add') },
  ];

  return (
    <div className={cn('mx-auto', tab === 'fill' ? 'max-w-6xl' : 'max-w-3xl')}>
      <div className="screen-only">
        <Link to={`/helper/${service.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-ink-soft hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden />{serviceName(service, language)}
        </Link>
        <h1 className="mt-2 flex items-center gap-3 text-2xl font-bold leading-tight">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-tint text-primary"><RequirementIcon requirement={requirement} /></span>
          {map ? formTitle(map, language) : requirement.title}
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
              <p>{requirement.howToGet ?? requirement.description}</p>
              {requirement.notes && <p className="mt-2 text-sm text-ink-soft">{requirement.notes}</p>}
              <p className="mt-3 text-sm"><span className="text-ink-soft">{t('doc.issuedBy')}:</span> <span className="font-medium">{service.department}</span></p>
            </div>
            {isForm && map && (
              <div className="flex flex-wrap gap-2">
                <a href={map.source.url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-(--radius-control) bg-primary px-5 text-sm font-semibold text-primary-ink shadow-soft hover:brightness-110">
                  <Download className="size-4" aria-hidden />{t('doc.downloadBlank')}
                </a>
                <a href={map.file} download className="inline-flex h-11 items-center gap-2 rounded-(--radius-control) bg-surface px-5 text-sm font-semibold shadow-soft hover:bg-surface-2">
                  <FileDown className="size-4" aria-hidden />{t('doc.ourCopy')}
                </a>
                <Button variant="soft" onClick={() => { setShowExample(true); setTab('fill'); }}>
                  <PenLine className="size-4" aria-hidden />{t('doc.seeExample')}
                </Button>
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

        {tab === 'fill' && (
          map === null ? (
            <p role="status" className="text-ink-soft">{t('formGuide.loading')}</p>
          ) : map ? (
            <FormGuide map={map} serviceId={service.id} showExample={showExample} onShowExample={setShowExample} />
          ) : (
            <div className="rounded-(--radius-card) bg-surface p-5 shadow-soft">
              <h2 className="font-semibold">{t('formGuide.noMapTitle')}</h2>
              <p className="mt-1 text-sm text-ink-soft">{t('formGuide.noMapBody')}</p>
            </div>
          )
        )}

        {tab === 'add' && <AddDocument service={service} requirement={requirement} />}
      </div>
    </div>
  );
}
