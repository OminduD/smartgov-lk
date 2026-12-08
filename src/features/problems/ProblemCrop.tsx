import * as React from 'react';
import { cropBox } from '@/src/lib/media/crop';
import { usePacks } from '@/src/features/packs/PacksContext';
import { currentVersion, type Pack } from '@/src/features/packs/types';
import { useBlobUrl } from '@/src/features/packs/useCheck';
import type { Box } from '@/src/types';
import { cn } from '@/src/lib/utils';

/**
 * A crop of the user's OWN stored document around a problem box, made in the browser.
 * Without a box, the whole document is shown small. The red outline marks the exact spot.
 */
export function ProblemCrop({ pack, requirementId, box, label, tone = 'wrong', className }: {
  pack: Pack | undefined;
  requirementId: string;
  box?: Box;
  label: string;
  tone?: 'wrong' | 'ok' | 'ghost';
  className?: string;
}) {
  const { getBlob } = usePacks();
  const version = currentVersion(pack?.documents.find((d) => d.requirementId === requirementId));
  const whole = useBlobUrl(box ? undefined : version?.blobKey);
  const [crop, setCrop] = React.useState<{ url: string; inner: Box }>();

  React.useEffect(() => {
    if (!box || !version) { setCrop(undefined); return; }
    let live = true;
    void getBlob(version.blobKey).then(async (blob) => {
      if (!blob || !live) return;
      const result = await cropBox(blob, box, 3);
      if (live) setCrop(result);
    });
    return () => { live = false; };
  }, [box, version, getBlob]);

  if (!version) return null;
  const src = box ? crop?.url : whole;
  return (
    <figure className={cn('min-w-0', className)}>
      <div className={cn('relative overflow-hidden rounded-lg bg-surface-2 ring-1 ring-line', !box && 'max-h-48', tone === 'ghost' && 'opacity-45')}>
        {src ? <img src={src} alt={label} className={cn('block w-full', !box && 'object-cover object-top')} /> : <div className="aspect-[3/1] animate-pulse" />}
        {box && crop && tone !== 'ghost' && (
          <span
            aria-hidden
            className={cn('absolute rounded-sm ring-2', tone === 'ok' ? 'ring-ok' : 'ring-wrong')}
            style={{ top: `${crop.inner[0] / 10}%`, left: `${crop.inner[1] / 10}%`, height: `${(crop.inner[2] - crop.inner[0]) / 10}%`, width: `${(crop.inner[3] - crop.inner[1]) / 10}%` }}
          />
        )}
      </div>
      <figcaption className="mt-1 truncate text-xs text-ink-soft">{label}</figcaption>
    </figure>
  );
}
