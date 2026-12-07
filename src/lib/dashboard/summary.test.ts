import test from 'node:test';
import assert from 'node:assert/strict';
import { supportedServices } from '@/src/data/services/registry';
import { INITIAL_APPLICATION_SESSIONS, SYNTHETIC_PASSPORT_DOCUMENTS } from '@/src/data/mock/seedData';
import { computeDashboardSummary } from './summary';

test('computeDashboardSummary returns zero metrics for empty state and real metrics for active sessions', () => {
  const empty = computeDashboardSummary({
    sessions: [],
    services: supportedServices,
    documents: [],
    reports: [],
  });
  assert.equal(empty.activeSessionCount, 0);
  assert.equal(empty.averageReadinessScore, 0);
  assert.equal(empty.analyzedDocumentCount, 0);

  const docs = SYNTHETIC_PASSPORT_DOCUMENTS.slice(0, 2).map((d) => ({ ...d, sessionId: 's1' }));
  const summary = computeDashboardSummary({
    sessions: [{ ...INITIAL_APPLICATION_SESSIONS[0], id: 's1', serviceId: 'passport-new', completedSteps: [1, 2], currentStep: 3 }],
    services: supportedServices,
    documents: docs,
    reports: [],
  });
  assert.equal(summary.activeSessionCount, 1);
  assert.equal(summary.analyzedDocumentCount, 2);
  assert.equal(summary.trackedSessions.length, 1);
});
