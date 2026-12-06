import type {
  ApplicationSession,
  ChatConversation,
  ReadinessReport,
  UploadedDocument,
  User,
} from '@/src/types';
import { MOCK_SERVICES } from './services';
import { calculateReadinessAssessment } from '@/src/lib/validation/readinessEngine';

export const DEFAULT_DEMO_USER: User = {
  id: 'user-demo-citizen',
  name: 'Nimal Perera',
  email: 'citizen.demo@example.lk',
  preferredLanguage: 'en',
  authProvider: 'guest',
  consentGiven: true,
  consentTimestamp: '2026-12-01T08:30:00.000Z',
  district: 'Colombo',
};

/**
 * Synthetic demonstration documents for the Passport Application scenario.
 * Notice:
 * 1) Birth Certificate has initials ("K. A. Nimal Perera")
 * 2) NIC has expanded names ("Kavinda Arachchige Nimal Perera") -> triggers cross-document name manual review!
 * 3) Grama Niladhari Residence Confirmation is intentionally omitted in the default bundle -> demonstrates missing mandatory requirement!
 */
export const SYNTHETIC_PASSPORT_DOCUMENTS: UploadedDocument[] = [
  {
    id: 'doc-demo-k35a',
    sessionId: 'app-passport-demo',
    requirementId: 'req-passport-form',
    fileName: 'synthetic_form_k35a_sample.pdf',
    fileSizeBytes: 342180,
    mimeType: 'application/pdf',
    documentType: 'Passport Application Form (K35A)',
    uploadedAt: '2026-12-02T09:15:00.000Z',
    status: 'requirement_satisfied',
    isDemoSample: true,
    analysis: {
      documentId: 'doc-demo-k35a',
      detectedType: 'Passport Application Form (K35A)',
      readabilityScore: 95,
      imageQuality: 'clear',
      extractedFields: [
        { key: 'fullName', label: 'Full Name', value: 'Kavinda Arachchige Nimal Perera', confidence: 0.96 },
        { key: 'dateOfBirth', label: 'Date of Birth', value: '1994-05-14', confidence: 0.98 },
        {
          key: 'identificationNumber',
          label: 'NIC Number',
          value: '199413502418',
          maskedValue: '1994••••2418',
          confidence: 0.97,
          isSensitive: true,
        },
        { key: 'address', label: 'Address', value: 'No. 42, Temple Road, Maharagama', confidence: 0.92 },
      ],
      missingFields: [],
      expiryStatus: 'not_applicable',
      warnings: [],
      analyzedAt: '2026-12-02T09:16:00.000Z',
      isSimulated: true,
    },
  },
  {
    id: 'doc-demo-birth',
    sessionId: 'app-passport-demo',
    requirementId: 'req-passport-birth-cert',
    fileName: 'synthetic_birth_certificate_sample.jpg',
    fileSizeBytes: 486920,
    mimeType: 'image/jpeg',
    documentType: 'Birth Certificate',
    uploadedAt: '2026-12-02T09:18:00.000Z',
    status: 'requirement_satisfied',
    isDemoSample: true,
    analysis: {
      documentId: 'doc-demo-birth',
      detectedType: 'Birth Certificate',
      readabilityScore: 91,
      imageQuality: 'clear',
      extractedFields: [
        { key: 'fullName', label: 'Full Name', value: 'K. A. Nimal Perera', confidence: 0.91 },
        { key: 'dateOfBirth', label: 'Date of Birth', value: '1994-05-14', confidence: 0.96 },
        {
          key: 'documentNumber',
          label: 'Registration Entry No.',
          value: 'BC-COL-1994-04812',
          maskedValue: 'BC-C••••4812',
          confidence: 0.93,
          isSensitive: true,
        },
      ],
      missingFields: [],
      expiryStatus: 'not_applicable',
      warnings: [],
      analyzedAt: '2026-12-02T09:18:30.000Z',
      isSimulated: true,
    },
  },
  {
    id: 'doc-demo-nic',
    sessionId: 'app-passport-demo',
    requirementId: 'req-passport-nic',
    fileName: 'synthetic_nic_front_back.png',
    fileSizeBytes: 294500,
    mimeType: 'image/png',
    documentType: 'National Identity Card (NIC)',
    uploadedAt: '2026-12-02T09:20:00.000Z',
    status: 'requirement_satisfied',
    isDemoSample: true,
    analysis: {
      documentId: 'doc-demo-nic',
      detectedType: 'National Identity Card (NIC)',
      readabilityScore: 94,
      imageQuality: 'clear',
      extractedFields: [
        { key: 'fullName', label: 'Full Name', value: 'Kavinda Arachchige Nimal Perera', confidence: 0.95 },
        { key: 'dateOfBirth', label: 'Date of Birth', value: '1994-05-14', confidence: 0.98 },
        {
          key: 'identificationNumber',
          label: 'NIC Number',
          value: '199413502418',
          maskedValue: '1994••••2418',
          confidence: 0.99,
          isSensitive: true,
        },
        { key: 'address', label: 'Address', value: 'No. 42, Temple Road, Maharagama', confidence: 0.94 },
      ],
      missingFields: [],
      expiryStatus: 'not_applicable',
      warnings: [],
      analyzedAt: '2026-12-02T09:20:30.000Z',
      isSimulated: true,
    },
  },
  {
    id: 'doc-demo-photo',
    sessionId: 'app-passport-demo',
    requirementId: 'req-passport-photo-slip',
    fileName: 'synthetic_studio_photo_slip.jpg',
    fileSizeBytes: 184210,
    mimeType: 'image/jpeg',
    documentType: 'Authorized Photo Studio Receipt',
    uploadedAt: '2026-12-02T09:22:00.000Z',
    status: 'requirement_satisfied',
    isDemoSample: true,
    analysis: {
      documentId: 'doc-demo-photo',
      detectedType: 'Authorized Photo Studio Receipt',
      readabilityScore: 89,
      imageQuality: 'acceptable',
      extractedFields: [
        { key: 'documentNumber', label: 'Studio Photo Ref.', value: 'DIE-PH-2026-88412', confidence: 0.92 },
        { key: 'issueDate', label: 'Issue Date', value: '2026-11-28', confidence: 0.94 },
      ],
      missingFields: [],
      expiryStatus: 'valid',
      warnings: [],
      analyzedAt: '2026-12-02T09:22:30.000Z',
      isSimulated: true,
    },
  },
];

export const INITIAL_APPLICATION_SESSIONS: ApplicationSession[] = [
  {
    id: 'app-passport-demo',
    userId: DEFAULT_DEMO_USER.id,
    serviceId: 'passport-new',
    serviceName: 'Passport Application (First-Time)',
    currentStep: 6,
    completedSteps: [1, 2, 3, 4, 5],
    eligibilityAnswers: {
      applicationType: 'first_time',
      applicantAgeGroup: 'adult',
      hasValidNic: 'yes',
    },
    documentIds: SYNTHETIC_PASSPORT_DOCUMENTS.map((d) => d.id),
    latestReportId: 'rep-passport-demo',
    status: 'assessed',
    createdAt: '2026-12-02T09:00:00.000Z',
    updatedAt: '2026-12-02T09:25:00.000Z',
  },
  {
    id: 'app-dl-demo',
    userId: DEFAULT_DEMO_USER.id,
    serviceId: 'driving-licence',
    serviceName: 'Driving Licence Renewal & Medical Readiness',
    currentStep: 3,
    completedSteps: [1, 2],
    eligibilityAnswers: {
      vehicleClass: 'light',
    },
    documentIds: [],
    status: 'in_progress',
    createdAt: '2026-12-01T14:10:00.000Z',
    updatedAt: '2026-12-01T14:18:00.000Z',
  },
];

const passportService = MOCK_SERVICES.find((s) => s.id === 'passport-new')!;

export const INITIAL_REPORTS: ReadinessReport[] = [
  calculateReadinessAssessment({
    reportId: 'rep-passport-demo',
    session: INITIAL_APPLICATION_SESSIONS[0],
    service: passportService,
    documents: SYNTHETIC_PASSPORT_DOCUMENTS,
  }),
];

export const INITIAL_CONVERSATIONS: ChatConversation[] = [
  {
    id: 'conv-passport-guide',
    title: 'Passport Application Guidance',
    serviceId: 'passport-new',
    language: 'en',
    updatedAt: '2026-12-02T09:05:00.000Z',
    messages: [
      {
        id: 'msg-1',
        role: 'user',
        content: 'I need to get a passport. How do I do that?',
        timestamp: '2026-12-02T09:00:00.000Z',
        language: 'en',
      },
      {
        id: 'msg-2',
        role: 'assistant',
        content:
          'I found guidance for applying for a Sri Lankan ordinary passport under the Department of Immigration and Emigration (demonstration reference). To generate the exact document checklist for your situation, please confirm whether this is a first-time application or a renewal, and whether it is for an adult (16+) or a minor.',
        timestamp: '2026-12-02T09:00:05.000Z',
        language: 'en',
        detectedServiceId: 'passport-new',
        structuredCard: {
          type: 'clarification',
          serviceId: 'passport-new',
          title: 'Passport Application — Confirm Your Scenario',
          subtitle: 'Select an option below to tailor your checklist.',
          followUpOptions: [
            {
              label: 'First-time Adult (16+)',
              prompt: 'This is a first-time passport application for an adult aged 16 or older with an NIC.',
            },
            {
              label: 'Passport Renewal',
              prompt: 'I want to renew an existing Sri Lankan passport.',
            },
            {
              label: 'Minor (Under 16)',
              prompt: 'I am applying for a passport for a minor under 16 years old.',
            },
          ],
          primaryAction: {
            label: 'Start Document Readiness Check',
            route: '/applications/app-passport-demo',
          },
        },
        sources: passportService.officialSources,
      },
    ],
  },
];
