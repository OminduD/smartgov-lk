import test from 'node:test';
import assert from 'node:assert/strict';
import {
  maskIdNumber,
  sanitizeUserText,
  validateUploadFile,
} from '../security/masking';
import {
  calculateReadinessAssessment,
  compareCrossDocumentConsistency,
  compareNicValues,
  evaluateNameMatch,
  filterApplicableRequirements,
} from './readinessEngine';
import { MOCK_SERVICES } from '../../data/mock/services';
import {
  INITIAL_APPLICATION_SESSIONS,
  SYNTHETIC_PASSPORT_DOCUMENTS,
} from '../../data/mock/seedData';
import { queryKnowledgeBaseSync } from '../rag/mockRagEngine';
import { generateAssistantResponse } from '../../features/assistant/mockAssistantService';

test('maskIdNumber hides middle characters of 12-digit and 10-char NICs', () => {
  assert.equal(maskIdNumber('199413502418'), '1994••••2418');
  assert.equal(maskIdNumber('941350241V'), '9413••••241V');
  assert.equal(maskIdNumber('1234'), '••••');
});

test('validateUploadFile accepts PDF/JPG/PNG under 10MB and rejects unsupported types', () => {
  assert.equal(
    validateUploadFile({ name: 'birth_cert.pdf', size: 50000, type: 'application/pdf' }).valid,
    true
  );
  assert.equal(
    validateUploadFile({ name: 'scan.exe', size: 50000, type: 'application/octet-stream' }).valid,
    false
  );
  assert.equal(
    validateUploadFile({ name: 'huge.png', size: 15 * 1024 * 1024, type: 'image/png' }).valid,
    false
  );
});

test('sanitizeUserText strips angle brackets and control chars', () => {
  assert.equal(sanitizeUserText('<script>alert(1)</script> Hello'), 'scriptalert(1)/script Hello');
});

test('filterApplicableRequirements adapts passport checklist to adult vs minor vs renewal', () => {
  const passport = MOCK_SERVICES.find((s) => s.id === 'passport-new')!;
  const adultFirst = filterApplicableRequirements(passport.requirements, {
    applicationType: 'first_time',
    applicantAgeGroup: 'adult',
  });
  const minorFirst = filterApplicableRequirements(passport.requirements, {
    applicationType: 'first_time',
    applicantAgeGroup: 'minor',
  });

  assert.equal(adultFirst.some((r) => r.id === 'req-passport-nic'), true);
  assert.equal(adultFirst.some((r) => r.id === 'req-passport-parent-consent'), false);
  assert.equal(minorFirst.some((r) => r.id === 'req-passport-parent-consent'), true);
  assert.equal(minorFirst.some((r) => r.id === 'req-passport-nic'), false);
});

test('evaluateNameMatch flags initial-expansion differences for manual review rather than hard rejection', () => {
  const res = evaluateNameMatch('K. A. Nimal Perera', 'Kavinda Arachchige Nimal Perera');
  assert.equal(res.status, 'manual_review_required');

  const exact = evaluateNameMatch('Nimal Perera', 'Nimal Perera');
  assert.equal(exact.status, 'confirmed_match');

  const mismatch = evaluateNameMatch('Kamal Silva', 'Nimal Perera');
  assert.equal(mismatch.status, 'potential_mismatch');
});

test('compareNicValues matches legacy 9-digit V format to corresponding 12-digit NIC', () => {
  assert.equal(compareNicValues('941352418V', '199413502418'), true);
  assert.equal(compareNicValues('199413502418', '199413502418'), true);
  assert.equal(compareNicValues('199413502418', '199012304444'), false);
});

test('calculateReadinessAssessment enforces missing mandatory gate and detects cross-document name note', () => {
  const passport = MOCK_SERVICES.find((s) => s.id === 'passport-new')!;
  const session = INITIAL_APPLICATION_SESSIONS[0];
  const report = calculateReadinessAssessment({
    reportId: 'test-report',
    session,
    service: passport,
    documents: SYNTHETIC_PASSPORT_DOCUMENTS,
  });

  // 4 of 5 adult mandatory requirements satisfied -> 80%
  assert.equal(report.mandatoryTotal, 5);
  assert.equal(report.mandatorySatisfied, 4);
  assert.equal(report.overallScore, 80);
  // Missing Grama Niladhari confirmation prevents "ready_for_preparation"
  assert.notEqual(report.status, 'ready_for_preparation');
  assert.equal(report.missingRequirements.length, 1);
  assert.equal(
    report.consistencyIssues.some((c) => c.fieldKey === 'fullName' && c.status === 'manual_review_required'),
    true
  );
  // Ensure NIC is masked in consistency comparisons
  const nicIssue = report.consistencyIssues.find((c) => c.fieldKey === 'identificationNumber');
  assert.ok(nicIssue);
  assert.equal(nicIssue.comparedDocuments[0].extractedValue, '1994••••2418');
});

test('compareCrossDocumentConsistency detects DOB mismatch', () => {
  const modified = SYNTHETIC_PASSPORT_DOCUMENTS.map((doc, idx) =>
    idx === 1 && doc.analysis
      ? {
          ...doc,
          analysis: {
            ...doc.analysis,
            extractedFields: doc.analysis.extractedFields.map((f) =>
              f.key === 'dateOfBirth' ? { ...f, value: '1993-05-14' } : f
            ),
          },
        }
      : doc
  );
  const issues = compareCrossDocumentConsistency(modified);
  const dob = issues.find((i) => i.fieldKey === 'dateOfBirth');
  assert.equal(dob?.status, 'potential_mismatch');
});

test('RAG and assistant detect passport intent and provide sources', () => {
  const rag = queryKnowledgeBaseSync({ query: 'passport application form k35a', language: 'en' });
  assert.equal(rag.hasSufficientContext, true);
  assert.ok(rag.sources.length > 0);

  const msg = generateAssistantResponse({
    userInput: 'I need to get a passport. How do I do that?',
    language: 'en',
  });
  assert.equal(msg.detectedServiceId, 'passport-new');
  assert.equal(msg.structuredCard?.type, 'clarification');
});
