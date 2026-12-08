import * as React from 'react';
import { CivicApiError, civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import type { GovernmentService, Problem } from '@/src/types';
import { usePacks } from './PacksContext';
import { effectiveAnswers, splitRequirements } from './status';
import { currentVersion, type Pack, type PackVersion } from './types';

export type CheckPhase = 'idle' | 'analyzing' | 'assessing' | 'done' | 'error';

/** Keeps a user's "This is right, skip" on warnings across re-checks; fixed/new problems come back as open. */
export function mergeProblemStatus(previous: Problem[], next: Problem[]): Problem[] {
  return next.map((p) => {
    const before = previous.find((x) => x.id === p.id);
    return before?.status === 'acknowledged' && p.severity === 'warn' ? { ...p, status: 'acknowledged' } : p;
  });
}

/** Upload + check plumbing shared by Add it, Check and Fix. */
export function useCheck(service: GovernmentService) {
  const { language } = useI18n();
  const { getPack, getBlob, updateVersion, updatePack } = usePacks();
  const [phase, setPhase] = React.useState<CheckPhase>('idle');
  const [error, setError] = React.useState('');

  /** One Gemini call for one stored version: sends its normalised JPEG, keeps the server's evidence id. */
  const analyzeVersion = React.useCallback(async (pack: Pack, requirementId: string, version: PackVersion) => {
    const blob = await getBlob(version.blobKey);
    if (!blob) throw new CivicApiError('This file is no longer stored in your browser. Add it again.', 'BLOB_MISSING');
    const doc = await civicApi.analyze(pack.id, service.id, requirementId, blob);
    await updateVersion(pack.id, requirementId, version.id, { evidenceId: doc.id, status: doc.status, checkLevel: doc.analysis?.checkLevel ?? 'full' });
    return doc.id;
  }, [getBlob, service.id, updateVersion]);

  const runCheck = React.useCallback(async (packId: string) => {
    setError('');
    let pack = getPack(packId);
    if (!pack) return undefined;
    const { shown } = splitRequirements(service, pack.answers);
    const current = shown
      .map((r) => ({ requirementId: r.id, version: currentVersion(pack!.documents.find((d) => d.requirementId === r.id)) }))
      .filter((x): x is { requirementId: string; version: PackVersion } => Boolean(x.version));

    const ensureAnalyzed = async (force: boolean) => {
      setPhase('analyzing');
      const ids: string[] = [];
      for (const { requirementId, version } of current) {
        const fresh = getPack(packId)!;
        const latest = currentVersion(fresh.documents.find((d) => d.requirementId === requirementId)) ?? version;
        ids.push(!force && latest.evidenceId ? latest.evidenceId : await analyzeVersion(fresh, requirementId, latest));
      }
      return ids;
    };

    try {
      let evidenceIds = await ensureAnalyzed(false);
      setPhase('assessing');
      const answers = effectiveAnswers(service, pack.answers);
      let report;
      try {
        report = await civicApi.assess(pack.id, service.id, answers, evidenceIds, language);
      } catch (e) {
        // The server forgets evidence after 2 h: re-send the stored files once, then retry.
        if (!(e instanceof CivicApiError && e.code === 'EVIDENCE_UNAVAILABLE')) throw e;
        evidenceIds = await ensureAnalyzed(true);
        setPhase('assessing');
        report = await civicApi.assess(pack.id, service.id, answers, evidenceIds, language);
      }
      const checkedAt = new Date().toISOString();
      pack = await updatePack(packId, (p) => ({
        ...p,
        problems: mergeProblemStatus(p.problems.filter((x) => x.kind !== 'letter'), report.problems).concat(p.problems.filter((x) => x.kind === 'letter')),
        lastScore: report.overallScore,
        checks: report.checks ?? p.checks,
        lastAssessedAt: checkedAt,
        documents: p.documents.map((d) => {
          const result = report.validationResults.find((r) => r.requirementId === d.requirementId);
          return !result ? d : { ...d, versions: d.versions.map((v) => (v.id === d.currentVersionId ? { ...v, status: result.status, checkedAt } : v)) };
        }),
      }));
      setPhase('done');
      return pack;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase('error');
      return undefined;
    }
  }, [analyzeVersion, getPack, language, service, updatePack]);

  return { phase, error, runCheck, analyzeVersion };
}

/** Object URL for a stored blob (revoked on change/unmount). */
export function useBlobUrl(blobKey: string | undefined) {
  const { getBlob } = usePacks();
  const [url, setUrl] = React.useState<string>();
  React.useEffect(() => {
    if (!blobKey) { setUrl(undefined); return; }
    let live = true;
    let made: string | undefined;
    void getBlob(blobKey).then((blob) => {
      if (!live || !blob) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [blobKey, getBlob]);
  return url;
}

/** True when something changed since the last check (a new version or no check yet). */
export function needsCheck(pack: Pack, service: GovernmentService) {
  if (!pack.lastAssessedAt) return true;
  const { shown } = splitRequirements(service, pack.answers);
  return shown.some((r) => {
    const v = currentVersion(pack.documents.find((d) => d.requirementId === r.id));
    return v && (!v.checkedAt || v.addedAt > pack.lastAssessedAt!);
  });
}
