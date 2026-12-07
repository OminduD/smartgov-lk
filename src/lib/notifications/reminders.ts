import type { ApplicationSession, ReadinessReport, UploadedDocument } from '@/src/types';

export interface PreparationDeadline {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  serviceId?: string;
  completed: boolean;
}

export interface SmartReminder {
  id: string;
  type: 'missing_document' | 'validation_issue' | 'incomplete_preparation' | 'deadline' | 'document_expiry';
  severity: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  route: string;
}

export interface ReminderPreferences {
  missingDocuments: boolean;
  validationIssues: boolean;
  incompletePreparation: boolean;
  deadlines: boolean;
  documentExpiry: boolean;
}

export const DEFAULT_REMINDER_PREFERENCES: ReminderPreferences = {
  missingDocuments: true,
  validationIssues: true,
  incompletePreparation: true,
  deadlines: true,
  documentExpiry: true,
};

/**
 * Builds in-app reminders from actual preparation state and user-defined deadlines.
 * No external email, SMS, or push delivery is claimed or performed.
 */
export function buildSmartReminders(params: {
  sessions: ApplicationSession[];
  documents: UploadedDocument[];
  reports: ReadinessReport[];
  deadlines: PreparationDeadline[];
  dismissedIds: string[];
  preferences: ReminderPreferences;
  todayIso?: string;
}): SmartReminder[] {
  const { sessions, documents, reports, deadlines, dismissedIds, preferences, todayIso } = params;
  const dismissed = new Set(dismissedIds);
  const reminders: SmartReminder[] = [];
  const today = todayIso ?? new Date().toISOString().slice(0, 10);

  for (const session of sessions) {
    const report = reports.find((r) => r.id === session.latestReportId);
    if (preferences.missingDocuments && report && report.missingRequirements.length > 0) {
      reminders.push({
        id: `rem-missing-${session.id}`,
        type: 'missing_document',
        severity: 'high',
        title: `${session.serviceName}: ${report.missingRequirements.length} missing requirement(s)`,
        description: report.missingRequirements.map((r) => r.requirementTitle).join(', '),
        route: `/applications/${session.id}`,
      });
    }

    if (preferences.validationIssues && report) {
      const conflicts = report.consistencyIssues.filter(
        (c) => c.status === 'potential_mismatch' || c.status === 'manual_review_required'
      );
      if (report.correctionRequired.length > 0 || conflicts.length > 0) {
        reminders.push({
          id: `rem-issues-${session.id}`,
          type: 'validation_issue',
          severity: 'high',
          title: `${session.serviceName}: Validation or consistency issue(s) detected`,
          description: 'Review flagged fields or replace unclear documents in the Conflict Resolution Center.',
          route: `/applications/${session.id}`,
        });
      }
    }

    if (preferences.incompletePreparation && !report && session.status === 'in_progress') {
      reminders.push({
        id: `rem-incomplete-${session.id}`,
        type: 'incomplete_preparation',
        severity: 'low',
        title: `Continue preparation: ${session.serviceName}`,
        description: `Currently on step ${session.currentStep} of 7.`,
        route: `/applications/${session.id}`,
      });
    }
  }

  if (preferences.documentExpiry) {
    for (const doc of documents) {
      if (doc.analysis?.expiryStatus === 'expired' || doc.analysis?.expiryStatus === 'expiring_soon') {
        reminders.push({
          id: `rem-expiry-${doc.id}`,
          type: 'document_expiry',
          severity: 'high',
          title: `${doc.documentType}: Validity warning`,
          description: doc.analysis.warnings[0] || 'This document may be outside the allowed validity window.',
          route: doc.sessionId ? `/applications/${doc.sessionId}` : '/documents',
        });
      }
    }
  }

  if (preferences.deadlines) {
    for (const deadline of deadlines) {
      if (deadline.completed) continue;
      const diffMs = Date.parse(`${deadline.dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);
      const diffDays = Math.ceil(diffMs / 86_400_000);
      if (diffDays <= 7) {
        reminders.push({
          id: `rem-deadline-${deadline.id}`,
          type: 'deadline',
          severity: diffDays <= 1 ? 'high' : 'medium',
          title: diffDays < 0 ? `Overdue deadline: ${deadline.title}` : `Upcoming deadline (${deadline.dueDate}): ${deadline.title}`,
          description: diffDays < 0 ? 'Target preparation date has passed.' : `${diffDays} day(s) remaining.`,
          route: deadline.serviceId ? `/services/${deadline.serviceId}` : '/dashboard',
        });
      }
    }
  }

  return reminders.filter((item) => !dismissed.has(item.id));
}
