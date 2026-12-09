import * as React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, Globe, ListChecks, ListOrdered } from 'lucide-react';
import { findService } from '@/src/data/services/registry';
import { onlineGuideFor } from '@/src/data/online';
import { serviceName } from '@/src/lib/services/display';
import { civicApi } from '@/src/lib/api/civicApi';
import { drawFilledSample, screenshotToJpeg, type ScreenshotGuide } from '@/src/lib/media/filledSample';
import { useI18n } from '@/src/lib/i18n';
import { openImage } from '@/src/components/ui/image-viewer';

export type ScreenshotResult = { guide: ScreenshotGuide; sampleUrl: string };

/**
 * Sends a pasted or uploaded screenshot to Civic AI and draws the filled sample on the device.
 * Returns the guide and an object URL of the filled PNG (the caller revokes it when the chat is cleared).
 */
export async function askAboutScreenshot(file: Blob, input: { language: 'en' | 'si' | 'ta'; serviceId?: string; question?: string }, signal?: AbortSignal): Promise<ScreenshotResult> {
  const jpeg = await screenshotToJpeg(file);
  const guide = await civicApi.screenshotGuide(jpeg, input, signal);
  const sample = await drawFilledSample(jpeg, guide.fields);
  return { guide, sampleUrl: URL.createObjectURL(sample) };
}

/** Civic AI's answer to a screenshot: steps, the filled sample of the person's own screenshot, then each box. */
export function ScreenshotAnswer({ result, compact = false, serviceId }: { result: ScreenshotResult; compact?: boolean; serviceId?: string }) {
  const { t, tf, language } = useI18n();
  const service = serviceId ? findService(serviceId)?.service : undefined;
  const online = service ? onlineGuideFor(service.id) : undefined;
  const { guide, sampleUrl } = result;
  const [boxesOpen, setBoxesOpen] = React.useState(!compact);
  return (
    <div className="space-y-3 text-sm">
      {guide.title && <p className="font-semibold">{guide.title}</p>}
      {guide.summary && <p>{guide.summary}</p>}
      {guide.steps.length > 0 && (
        <ol className="list-decimal space-y-1 pl-5">{guide.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      )}
      <figure className="overflow-hidden rounded-xl bg-surface ring-1 ring-line">
        <button type="button" onClick={() => openImage(sampleUrl, t('shot.sampleAlt'), 'civicready-filled-sample.png')} className="block w-full cursor-zoom-in" aria-label={t('viewer.open')}>
          <img src={sampleUrl} alt={t('shot.sampleAlt')} className="w-full" />
        </button>
        <figcaption className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-ink-soft">
          <span>{t('shot.sampleCaption')}</span>
          <a href={sampleUrl} download="civicready-filled-sample.png" className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary hover:underline">
            <Download className="size-3.5" aria-hidden />{t('shot.download')}
          </a>
        </figcaption>
      </figure>
      <button type="button" onClick={() => setBoxesOpen((v) => !v)} aria-expanded={boxesOpen} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline cursor-pointer">
        <ListOrdered className="size-4" aria-hidden />{boxesOpen ? t('shot.hideBoxes') : tf('shot.showBoxes', { n: guide.fields.length })}
      </button>
      {boxesOpen && (
        <ol className="space-y-2">
          {guide.fields.map((f) => (
            <li key={f.n} className="flex gap-2.5 rounded-xl bg-surface p-2.5 ring-1 ring-line">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-ink">{f.n}</span>
              <span className="min-w-0">
                <span className="block font-semibold">{f.label}{f.required && <span className="ml-1.5 text-xs font-medium text-wrong">{t('online.required')}</span>}</span>
                {f.whatToWrite && <span className="block">{f.whatToWrite}</span>}
                {f.example && <span className="mt-0.5 block text-xs text-ink-soft">{t('online.example')}: <span className="font-medium text-[#1d3f8f]">{f.example}</span></span>}
              </span>
            </li>
          ))}
        </ol>
      )}
      {service && (
        <div className="rounded-xl bg-primary-tint p-3">
          <p className="flex items-center gap-2 font-semibold text-primary"><ListChecks className="size-4" aria-hidden />{serviceName(service, language)}</p>
          <p className="mt-0.5 text-xs text-ink-soft">{t('shot.helperBody')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link to={`/helper/${service.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-ink hover:brightness-110">
              {t('shot.openHelper')}<ArrowRight className="size-3.5" aria-hidden />
            </Link>
            {online && (
              <Link to={`/helper/${service.id}/online`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface px-3.5 text-xs font-semibold text-primary ring-1 ring-primary/20 hover:bg-surface-2">
                <Globe className="size-3.5" aria-hidden />{t('shot.openLive')}
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
