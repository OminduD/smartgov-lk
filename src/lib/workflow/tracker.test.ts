import test from 'node:test';
import assert from 'node:assert/strict';
import { supportedServices } from '@/src/data/services/registry';
import { INITIAL_APPLICATION_SESSIONS, SYNTHETIC_PASSPORT_DOCUMENTS } from '@/src/data/mock/seedData';
import { calculateReadinessAssessment } from '@/src/lib/validation/readinessEngine';
import { derivePreparationStatus } from './tracker';

const passport = supportedServices.find((s) => s.id === 'passport-new')!;

test('derivePreparationStatus distinguishes not_started, in_progress, documents_required, issues_detected, and preparation_completed', () => {
  const baseSession = {
    ...INITIAL_APPLICATION_SESSIONS[0],
    id: 's1',
    serviceId: 'passport-new',
    currentStep: 1,
    completedSteps: [] as number[],
    eligibilityAnswers: { scopeConfirmed: 'yes', marriedName: 'no', includeProfession: 'no' },
  };

  assert.equal(
    derivePreparationStatus({ session: baseSession, service: passport, documents: [] }).status,
    'not_started'
  );

  assert.equal(
    derivePreparationStatus({
      session: { ...baseSession, currentStep: 2, completedSteps: [1] },
      service: passport,
      documents: [],
    }).status,
    'in_progress'
  );

  assert.equal(
    derivePreparationStatus({
      session: { ...baseSession, currentStep: 4, completedSteps: [1, 2, 3] },
      service: passport,
      documents: [],
    }).status,
    'documents_required'
  );

  const sessionDocs = SYNTHETIC_PASSPORT_DOCUMENTS.slice(0, 4).map((d) => ({ ...d, sessionId: 's1' }));
  const reportReady = calculateReadinessAssessment({
    reportId: 'r1',
    service: passport,
    session: baseSession,
    documents: sessionDocs,
  });
  // Seeded docs have 1 manual_review_required name note, so report status is manual_review_required -> issues_detected
  assert.equal(
    derivePreparationStatus({ session: baseSession, service: passport, documents: sessionDocs, report: reportReady }).status,
    'issues_detected'
  );

  const cleanReport = {
    ...reportReady,
    status: 'ready_for_preparation' as const,
    correctionRequired: [],
    consistencyIssues: [],
  };
  assert.equal(
    derivePreparationStatus({ session: baseSession, service: passport, documents: sessionDocs, report: cleanReport }).status,
    'preparation_completed'
  );
});
