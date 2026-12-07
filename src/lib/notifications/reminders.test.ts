import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_APPLICATION_SESSIONS, SYNTHETIC_PASSPORT_DOCUMENTS } from '@/src/data/mock/seedData';
import { buildSmartReminders, DEFAULT_REMINDER_PREFERENCES } from './reminders';

test('buildSmartReminders generates missing, expiry, and deadline reminders and respects dismissals and preferences', () => {
  const session = { ...INITIAL_APPLICATION_SESSIONS[0], id: 's1', latestReportId: 'r1', status: 'assessed' as const };
  const expiredDoc = {
    ...SYNTHETIC_PASSPORT_DOCUMENTS[0],
    id: 'doc-exp',
    sessionId: 's1',
    analysis: {
      ...SYNTHETIC_PASSPORT_DOCUMENTS[0].analysis!,
      expiryStatus: 'expired' as const,
      warnings: ['Medical certificate is older than 6 months.'],
    },
  };
  const report = {
    id: 'r1',
    sessionId: 's1',
    serviceId: 'passport-new',
    serviceName: 'First-time ordinary passport',
    generatedAt: '2026-12-07T00:00:00Z',
    overallScore: 50,
    status: 'partially_ready' as const,
    mandatoryTotal: 4,
    mandatorySatisfied: 2,
    optionalTotal: 0,
    optionalSatisfied: 0,
    validationResults: [],
    missingRequirements: [{ requirementId: 'req-passport-nic', requirementTitle: 'NIC', mandatory: true, status: 'not_uploaded' as const, notes: '', missingFields: [] }],
    correctionRequired: [],
    consistencyIssues: [],
    recommendations: [],
    actionPlan: [],
    officialSources: [],
    isUnofficialAssessment: true as const,
    isDemoData: true,
  };

  const reminders = buildSmartReminders({
    sessions: [session],
    documents: [expiredDoc],
    reports: [report],
    deadlines: [
      { id: 'd1', title: 'Visit Passport Office', dueDate: '2026-12-10', completed: false },
      { id: 'd2', title: 'Completed task', dueDate: '2026-12-08', completed: true },
    ],
    dismissedIds: [],
    preferences: DEFAULT_REMINDER_PREFERENCES,
    todayIso: '2026-12-07',
  });

  assert.equal(reminders.length, 3);
  assert.ok(reminders.some((r) => r.type === 'missing_document'));
  assert.ok(reminders.some((r) => r.type === 'document_expiry'));
  assert.ok(reminders.some((r) => r.type === 'deadline' && r.id === 'rem-deadline-d1'));

  const afterDismiss = buildSmartReminders({
    sessions: [session],
    documents: [expiredDoc],
    reports: [report],
    deadlines: [{ id: 'd1', title: 'Visit Passport Office', dueDate: '2026-12-10', completed: false }],
    dismissedIds: ['rem-missing-s1'],
    preferences: { ...DEFAULT_REMINDER_PREFERENCES, deadlines: false },
    todayIso: '2026-12-07',
  });
  assert.equal(afterDismiss.length, 1);
  assert.equal(afterDismiss[0].type, 'document_expiry');
});
