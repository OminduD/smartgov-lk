import test from 'node:test';
import assert from 'node:assert/strict';
import { formatReportMarkdown, sanitizeReportForExport } from './exportReport';
import type { ReadinessReport } from '@/src/types';

const sampleReport: ReadinessReport = {
  id: 'rep-1',
  sessionId: 'sess-1',
  serviceId: 'passport-new',
  serviceName: 'First-time ordinary passport',
  generatedAt: '2026-12-07T10:00:00Z',
  overallScore: 75,
  status: 'partially_ready',
  mandatoryTotal: 4,
  mandatorySatisfied: 3,
  optionalTotal: 0,
  optionalSatisfied: 0,
  validationResults: [
    { requirementId: 'r1', requirementTitle: 'Form K 35 A', mandatory: true, status: 'requirement_satisfied', notes: 'OK', missingFields: [] },
  ],
  missingRequirements: [
    { requirementId: 'r2', requirementTitle: 'NIC', mandatory: true, status: 'not_uploaded', notes: 'Upload NIC', missingFields: ['identificationNumber'] },
  ],
  correctionRequired: [],
  consistencyIssues: [
    {
      id: 'c1',
      fieldKey: 'fullName',
      fieldLabel: 'Full Name',
      status: 'potential_mismatch',
      severity: 'error',
      comparedDocuments: [{ documentId: 'd1', documentName: 'Form', extractedValue: 'SENSITIVE NAME' }],
      explanation: 'Names differ.',
      recommendation: 'Check spelling.',
    },
  ],
  recommendations: ['Obtain NIC'],
  actionPlan: [{ id: 'a1', priority: 'high', category: 'obtain', title: 'Obtain NIC', description: 'Bring original NIC.' }],
  officialSources: [{ id: 'src1', title: 'Immigration Dept', department: 'DIE', url: 'https://www.immigration.gov.lk/pages_e.php?id=8', retrievedAt: '2026-12-07', verificationStatus: 'verified_reference', language: 'en' }],
  isUnofficialAssessment: true,
  isDemoData: true,
};

test('formatReportMarkdown renders localized reports with disclaimers and sanitizeReportForExport masks values', () => {
  const enMd = formatReportMarkdown(sampleReport, 'en');
  assert.ok(enMd.includes('Unofficial Application Preparation Report'));
  assert.ok(enMd.includes('75% (3/4)'));
  assert.ok(enMd.includes('Obtain NIC'));

  const siMd = formatReportMarkdown(sampleReport, 'si');
  assert.ok(siMd.includes('නිල නොවන අයදුම්පත් සූදානම් කිරීමේ වාර්තාව'));

  const taMd = formatReportMarkdown(sampleReport, 'ta');
  assert.ok(taMd.includes('அதிகாரப்பூர்வமற்ற விண்ணப்ப தயாரிப்பு அறிக்கை'));

  const sanitized = sanitizeReportForExport(sampleReport);
  assert.equal(sanitized.consistencyIssues[0].comparedDocuments[0].extractedValue, 'Masked');
  assert.ok(!JSON.stringify(sanitized).includes('SENSITIVE NAME'));
});
