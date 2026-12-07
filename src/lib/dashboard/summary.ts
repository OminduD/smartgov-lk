import type { ApplicationSession, GovernmentService, ReadinessReport, UploadedDocument } from '@/src/types';
import { derivePreparationStatus, type TrackedPreparation } from '@/src/lib/workflow/tracker';

export interface DashboardSummary {
  activeSessionCount: number;
  completedSessionCount: number;
  averageReadinessScore: number;
  totalMissingMandatory: number;
  totalIssuesDetected: number;
  analyzedDocumentCount: number;
  trackedSessions: TrackedPreparation[];
}

/**
 * Computes real citizen dashboard metrics strictly from current application state.
 */
export function computeDashboardSummary(params: {
  sessions: ApplicationSession[];
  services: readonly GovernmentService[];
  documents: UploadedDocument[];
  reports: ReadinessReport[];
}): DashboardSummary {
  const { sessions, services, documents, reports } = params;
  const serviceMap = new Map(services.map((s) => [s.id, s]));

  const trackedSessions = sessions.map((session) =>
    derivePreparationStatus({
      session,
      service: serviceMap.get(session.serviceId),
      documents,
      report: reports.find((r) => r.id === session.latestReportId),
    })
  );

  const completedSessionCount = trackedSessions.filter((t) => t.status === 'preparation_completed').length;
  const activeSessionCount = trackedSessions.length - completedSessionCount;
  const averageReadinessScore = trackedSessions.length > 0
    ? Math.round(trackedSessions.reduce((sum, item) => sum + item.progressPercent, 0) / trackedSessions.length)
    : 0;
  const totalMissingMandatory = trackedSessions.reduce((sum, item) => sum + item.missingCount, 0);
  const totalIssuesDetected = trackedSessions.reduce((sum, item) => sum + item.issueCount, 0);

  return {
    activeSessionCount,
    completedSessionCount,
    averageReadinessScore,
    totalMissingMandatory,
    totalIssuesDetected,
    analyzedDocumentCount: documents.filter((d) => Boolean(d.analysis)).length,
    trackedSessions,
  };
}
