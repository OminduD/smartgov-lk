import test from 'node:test';
import assert from 'node:assert/strict';
import { findService } from '@/src/data/services/registry';
import { getFormMap } from '@/src/data/forms';
import type { ConsistencyIssue, UploadedDocument, ValidationResult } from '@/src/types';
import { buildProblems, RULE_WARNING } from './buildProblems';

const service = findService('passport-new')!.service;
const result = (requirementId: string, status: ValidationResult['status'], extra: Partial<ValidationResult> = {}): ValidationResult => ({
  requirementId, requirementTitle: requirementId, mandatory: true, status, notes: '', missingFields: [], ...extra,
});
const doc = (id: string, requirementId: string, analysis: Partial<NonNullable<UploadedDocument['analysis']>> = {}): UploadedDocument => ({
  id, requirementId, fileName: '', fileSizeBytes: 1, mimeType: 'image/jpeg', documentType: '', uploadedAt: '', status: 'requirement_satisfied',
  analysis: { documentId: id, detectedType: '', readabilityScore: 100, imageQuality: 'clear', extractedFields: [], missingFields: [], expiryStatus: 'not_applicable', warnings: [], analyzedAt: '', isSimulated: false, ...analysis },
});

test('maps every readiness outcome to one plain-language problem kind', async () => {
  const k35a = await getFormMap('k35a');
  const form = doc('d-form', 'req-passport-form', {
    extractedFields: [{ key: 'dateOfBirth', label: '', value: 'Hidden', confidence: 1, box: [600, 300, 640, 800] }],
    ruleViolations: [{ formFieldId: 'signature-left', rule: 'Signature must not touch the border', box: [100, 200, 300, 500] }],
    warnings: [RULE_WARNING],
  });
  const birth = doc('d-birth', 'req-passport-birth-cert', { extractedFields: [{ key: 'dateOfBirth', label: '', value: 'Hidden', confidence: 1, box: [400, 100, 430, 300] }] });
  const nic = doc('d-nic', 'req-passport-nic', { detectedType: 'Different document type' });
  const slip = doc('d-slip', 'req-passport-photo-slip', { imageQuality: 'unclear' });
  const mismatch: ConsistencyIssue = {
    id: 'consistency-dob', fieldKey: 'dateOfBirth', fieldLabel: 'Date of Birth', status: 'potential_mismatch', severity: 'error', explanation: '', recommendation: '',
    comparedDocuments: [{ documentId: 'd-form', documentName: '', extractedValue: 'Hidden' }, { documentId: 'd-birth', documentName: '', extractedValue: 'Hidden' }],
  };
  const problems = buildProblems({
    service,
    language: 'en',
    formMaps: { k35a },
    documents: [form, birth, nic, slip],
    report: {
      validationResults: [
        result('req-passport-form', 'manual_review_required', { matchedDocumentId: 'd-form' }),
        result('req-passport-birth-cert', 'missing_information', { matchedDocumentId: 'd-birth', missingFields: ['fullName'] }),
        result('req-passport-nic', 'requires_correction', { matchedDocumentId: 'd-nic' }),
        result('req-passport-photo-slip', 'unclear_document', { matchedDocumentId: 'd-slip' }),
        result('req-passport-marriage', 'not_uploaded'),
        result('req-passport-profession', 'not_uploaded', { mandatory: false }),
      ],
      consistencyIssues: [mismatch],
    },
  });
  const kinds = problems.map((p) => p.kind);
  assert.deepEqual(new Set(kinds), new Set(['mismatch', 'form_rule', 'missing_field', 'wrong_type', 'unreadable', 'missing_document']));
  assert.equal(kinds.filter((k) => k === 'unreadable').length, 1, 'a rule-only warning is not also reported as unreadable');
  assert.ok(!problems.some((p) => p.requirementIds.includes('req-passport-profession')), 'optional missing items are not problems');

  const dob = problems.find((p) => p.kind === 'mismatch')!;
  assert.deepEqual(dob.requirementIds, ['req-passport-form', 'req-passport-birth-cert']);
  assert.equal(dob.boxes.length, 2, 'a mismatch crops both documents');
  assert.match(dob.fixSteps[0], /Birth certificate/, 'the certificate, not the form, is the reference');
  assert.equal(dob.id, 'mismatch:req-passport-form+req-passport-birth-cert:dateOfBirth');

  const rule = problems.find((p) => p.kind === 'form_rule')!;
  assert.equal(rule.formFieldId, 'signature-left');
  assert.match(rule.title, /^Box 20:/);
  assert.deepEqual(rule.boxes, [{ documentId: 'req-passport-form', box: [100, 200, 300, 500] }]);

  assert.equal(problems.at(-1)!.severity, 'warn', 'wrong problems come before warnings');
  assert.ok(problems.every((p) => p.status === 'open'));
});

test('expired certificates use the stale limit, and Sinhala templates are used when asked', () => {
  const nicService = findService('nic-first-time')!.service;
  const photo = doc('d-photo', 'req-nic-photo', { expiryStatus: 'expired', extractedFields: [{ key: 'issueDate', label: '', value: 'Hidden', confidence: 1, box: [10, 10, 50, 50] }] });
  const problems = buildProblems({
    service: nicService, language: 'en', documents: [photo], maximumAgeMonths: { 'req-nic-photo': 6 },
    report: { validationResults: [result('req-nic-photo', 'requires_correction', { matchedDocumentId: 'd-photo' })], consistencyIssues: [] },
  });
  assert.equal(problems[0].kind, 'expired');
  assert.match(problems[0].explanation, /6 months/);
  assert.equal(problems[0].boxes.length, 1);
  const si = buildProblems({ service: nicService, language: 'si', documents: [], report: { validationResults: [result('req-nic-photo', 'not_uploaded')], consistencyIssues: [] } });
  assert.equal(si[0].kind, 'missing_document');
});
