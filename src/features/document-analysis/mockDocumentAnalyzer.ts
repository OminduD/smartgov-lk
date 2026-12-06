import { maskIdNumber } from '@/src/lib/security/masking';
import type { DocumentAnalysis, ExtractedField, UploadedDocument } from '@/src/types';

/**
 * Simulates Phase 5 Gemini multimodal document analysis deterministically
 * based on document type and filename hints. Never asserts legal authenticity.
 */
export function simulateDocumentAnalysis(params: {
  documentId: string;
  fileName: string;
  documentType: string;
  simulateUnclear?: boolean;
  simulateMismatchName?: boolean;
}): DocumentAnalysis {
  const lower = `${params.fileName} ${params.documentType}`.toLowerCase();
  const isUnclear = params.simulateUnclear || lower.includes('blurry') || lower.includes('unclear');
  const isExpired = lower.includes('expired');

  let detectedType = params.documentType;
  if (!detectedType) {
    if (lower.includes('birth')) detectedType = 'Birth Certificate';
    else if (lower.includes('nic') || lower.includes('identity')) detectedType = 'National Identity Card (NIC)';
    else if (lower.includes('k35') || lower.includes('form')) detectedType = 'Passport Application Form (K35A)';
    else if (lower.includes('photo') || lower.includes('studio')) detectedType = 'Authorized Photo Studio Receipt';
    else if (lower.includes('grama') || lower.includes('gn')) detectedType = 'Grama Niladhari Residence Confirmation';
    else if (lower.includes('medical') || lower.includes('ntmi')) detectedType = 'NTMI Medical Certificate';
    else if (lower.includes('licen')) detectedType = 'Existing Driving Licence';
    else detectedType = 'Supporting Citizen Document';
  }

  const nicValue = '199413502418';
  const nameForDoc = params.simulateMismatchName
    ? 'Kavinda A. N. Perera'
    : detectedType.includes('Birth')
    ? 'K. A. Nimal Perera'
    : 'Kavinda Arachchige Nimal Perera';

  const fields: ExtractedField[] = [
    {
      key: 'fullName',
      label: 'Full Name',
      value: nameForDoc,
      confidence: isUnclear ? 0.58 : 0.94,
    },
    {
      key: 'dateOfBirth',
      label: 'Date of Birth',
      value: '1994-05-14',
      confidence: isUnclear ? 0.61 : 0.97,
    },
  ];

  if (
    detectedType.includes('NIC') ||
    detectedType.includes('Form') ||
    detectedType.includes('Medical')
  ) {
    fields.push({
      key: 'identificationNumber',
      label: 'NIC Number',
      value: nicValue,
      maskedValue: maskIdNumber(nicValue),
      confidence: isUnclear ? 0.54 : 0.98,
      isSensitive: true,
    });
  }

  if (
    detectedType.includes('NIC') ||
    detectedType.includes('Form') ||
    detectedType.includes('Grama')
  ) {
    fields.push({
      key: 'address',
      label: 'Residential Address',
      value: 'No. 42, Temple Road, Maharagama',
      confidence: isUnclear ? 0.62 : 0.93,
    });
  }

  if (detectedType.includes('Photo') || detectedType.includes('Birth') || detectedType.includes('Licence')) {
    fields.push({
      key: 'documentNumber',
      label: 'Document Reference',
      value: detectedType.includes('Photo')
        ? 'DIE-PH-2026-88412'
        : detectedType.includes('Birth')
        ? 'BC-COL-1994-04812'
        : 'B1948201',
      maskedValue: detectedType.includes('Birth') ? 'BC-C••••4812' : undefined,
      confidence: 0.92,
      isSensitive: detectedType.includes('Birth'),
    });
  }

  if (detectedType.includes('Grama') || detectedType.includes('Photo') || detectedType.includes('Medical')) {
    fields.push({
      key: 'issueDate',
      label: 'Issue Date',
      value: '2026-11-28',
      confidence: 0.94,
    });
  }

  if (isExpired) {
    fields.push({
      key: 'expiryDate',
      label: 'Expiry Date',
      value: '2024-10-01',
      confidence: 0.91,
    });
  }

  const missingFields: string[] = [];
  if (isUnclear) {
    missingFields.push('Clear readable scan of identification details');
  }
  if (lower.includes('incomplete')) {
    missingFields.push('Signature or issue date');
  }

  const warnings: string[] = [];
  if (isUnclear) {
    warnings.push('Image clarity is low. Re-upload a well-lit photo without glare or cropped corners.');
  }
  if (isExpired) {
    warnings.push('Extracted validity date indicates this document may be expired.');
  }

  return {
    documentId: params.documentId,
    detectedType,
    readabilityScore: isUnclear ? 48 : 93,
    imageQuality: isUnclear ? 'unclear' : 'clear',
    extractedFields: fields,
    missingFields,
    expiryStatus: isExpired ? 'expired' : 'not_applicable',
    warnings,
    analyzedAt: new Date().toISOString(),
    isSimulated: true,
  };
}

export function deriveChecklistStatusFromAnalysis(
  analysis: DocumentAnalysis
): UploadedDocument['status'] {
  if (analysis.imageQuality === 'unclear') return 'unclear_document';
  if (analysis.expiryStatus === 'expired') return 'requires_correction';
  if (analysis.missingFields.length > 0) return 'missing_information';
  if (analysis.warnings.length > 0) return 'manual_review_required';
  return 'requirement_satisfied';
}
