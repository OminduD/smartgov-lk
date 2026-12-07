import type { ApplicationSession, GovernmentService, ReadinessReport, UploadedDocument } from '@/src/types';
import { filterApplicableRequirements } from '@/src/lib/validation/readinessEngine';

export type PreparationTrackStatus =
  | 'not_started'
  | 'in_progress'
  | 'documents_required'
  | 'issues_detected'
  | 'ready_for_review'
  | 'preparation_completed';

export interface TrackedPreparation {
  sessionId: string;
  serviceId: string;
  serviceName: string;
  status: PreparationTrackStatus;
  progressPercent: number;
  currentStep: number;
  mandatoryTotal: number;
  mandatorySatisfied: number;
  missingCount: number;
  issueCount: number;
  updatedAt: string;
  latestReportId?: string;
}

/**
 * Computes a unified preparation status for an application session.
 * This tracks local preparation progress only and never represents official government status.
 */
export function derivePreparationStatus(params: {
  session: ApplicationSession;
  service?: GovernmentService;
  documents: UploadedDocument[];
  report?: ReadinessReport;
}): TrackedPreparation {
  const { session, service, documents, report } = params;
  const sessionDocs = documents.filter((d) => d.sessionId === session.id);

  if (report) {
    const issueCount =
      report.correctionRequired.length +
      report.consistencyIssues.filter((c) => c.status === 'potential_mismatch' || c.status === 'manual_review_required').length;

    let status: PreparationTrackStatus;
    if (report.status === 'ready_for_preparation') {
      status = 'preparation_completed';
    } else if (issueCount > 0) {
      status = 'issues_detected';
    } else if (report.missingRequirements.length > 0) {
      status = 'documents_required';
    } else {
      status = 'ready_for_review';
    }

    return {
      sessionId: session.id,
      serviceId: session.serviceId,
      serviceName: session.serviceName,
      status,
      progressPercent: report.overallScore,
      currentStep: session.currentStep,
      mandatoryTotal: report.mandatoryTotal,
      mandatorySatisfied: report.mandatorySatisfied,
      missingCount: report.missingRequirements.length,
      issueCount,
      updatedAt: session.updatedAt,
      latestReportId: report.id,
    };
  }

  const applicable = service
    ? filterApplicableRequirements(service.requirements, session.eligibilityAnswers)
    : [];
  const mandatory = applicable.filter((r) => r.mandatory);
  const satisfiedCount = mandatory.filter((req) =>
    sessionDocs.some((d) => d.requirementId === req.id && d.status === 'requirement_satisfied')
  ).length;
  const issueCount = sessionDocs.filter(
    (d) => d.status === 'missing_information' || d.status === 'unclear_document' || d.status === 'requires_correction' || d.status === 'manual_review_required'
  ).length;
  const missingCount = Math.max(0, mandatory.length - satisfiedCount);

  let status: PreparationTrackStatus = 'in_progress';
  if (session.currentStep <= 1 && session.completedSteps.length === 0 && sessionDocs.length === 0) {
    status = 'not_started';
  } else if (issueCount > 0) {
    status = 'issues_detected';
  } else if (session.currentStep >= 4 && missingCount > 0) {
    status = 'documents_required';
  } else if (mandatory.length > 0 && satisfiedCount === mandatory.length) {
    status = 'ready_for_review';
  }

  const progressPercent = mandatory.length > 0 && sessionDocs.length > 0
    ? Math.round((satisfiedCount / mandatory.length) * 100)
    : Math.round((session.completedSteps.length / 7) * 100);

  return {
    sessionId: session.id,
    serviceId: session.serviceId,
    serviceName: session.serviceName,
    status,
    progressPercent,
    currentStep: session.currentStep,
    mandatoryTotal: mandatory.length,
    mandatorySatisfied: satisfiedCount,
    missingCount,
    issueCount,
    updatedAt: session.updatedAt,
  };
}
