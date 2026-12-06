import type { GovernmentService, ServiceRequirement, SourceReference } from '@/src/types';

export const PASSPORT_ID = 'passport-new' as const;
const department = 'Department of Immigration and Emigration';
const reviewed = '2026-12-07';

function reference(id: string, title: string, url: string, section: string): SourceReference {
  return { id, title, url, section, department, retrievedAt: reviewed, language: 'en', verificationStatus: 'verified_reference' };
}

export const passportSources = {
  issue: reference('passport-issue', 'Issue of Passports', 'https://www.immigration.gov.lk/pages_e.php?id=8', 'Ordinary Passports'),
  form: reference('passport-form', 'Form K35A instructions', 'https://www.immigration.gov.lk/content/files/applications/instructions_english_td.pdf', 'Application instructions and supporting documents'),
  general: reference('passport-general', 'General Information on Passports', 'https://www.immigration.gov.lk/pages_e.php?id=7', 'Submitting applications and digital photographs'),
  studios: reference('passport-studios', 'Authorized Studios List', 'https://www.immigration.gov.lk/studio_e.php', 'Authorized studios'),
  online: reference('passport-online', 'Passport online submission notice', 'https://www.immigration.gov.lk/pages_e.php?id=65', 'Online application notice for people who previously obtained a passport'),
};

function requirement(id: string, type: string, title: string, description: string, fields: string[], source: SourceReference, condition?: string): ServiceRequirement {
  return {
    id: `req-passport-${id}`, serviceId: PASSPORT_ID, documentType: type, title, description,
    mandatory: true, acceptedFormats: ['PDF', 'JPG', 'PNG'], requiredFields: fields,
    verificationStatus: 'verified_reference', sourceIds: [source.id],
    ...(condition ? { appliesWhen: { [condition]: 'yes' } } : {}),
  };
}

export const passportRequirements = [
  requirement('form', 'Passport Application Form (K35A)', 'Completed Form K35A', 'Complete and sign the ordinary passport application form.', ['fullName', 'dateOfBirth', 'identificationNumber', 'applicantSignature'], passportSources.form),
  requirement('birth-cert', 'Birth Certificate', 'Birth certificate', 'Bring the original birth certificate and a photocopy.', ['fullName', 'dateOfBirth'], passportSources.issue),
  requirement('nic', 'National Identity Card (NIC)', 'National Identity Card (NIC)', 'Bring the original National Identity Card and a photocopy.', ['fullName', 'identificationNumber'], passportSources.issue),
  requirement('photo-slip', 'Authorized Photo Studio Receipt', 'Photo studio acknowledgment', 'Obtain the acknowledgment for the digital photograph from an authorized studio.', ['documentNumber'], passportSources.general),
  requirement('marriage', 'Marriage Certificate', 'Marriage certificate', 'Bring the certificate and a photocopy when needed to support your name after marriage.', ['fullName'], passportSources.issue, 'marriedName'),
  requirement('profession', 'Evidence of Profession', 'Evidence of profession', 'If including a profession, prepare the relevant qualification and evidence of employment or service, with copies.', ['qualificationEvidence', 'employmentEvidence'], passportSources.form, 'includeProfession'),
];

export const passportSteps = [
  { text: 'Complete the ordinary passport application on Form K35A.', source: passportSources.form },
  { text: 'Get a digital passport photograph from an authorized studio and keep its acknowledgment.', source: passportSources.general },
  { text: 'Prepare the original birth certificate and NIC with photocopies, plus any applicable supporting documents.', source: passportSources.issue },
  { text: 'Review current submission instructions and bring the application and documents to the department head office or a regional office. Follow the department’s in-person instructions.', source: passportSources.issue },
];

export const passportService: GovernmentService = {
  id: PASSPORT_ID,
  slug: PASSPORT_ID,
  name: 'First-time ordinary passport',
  nameSi: 'විදේශ ගමන් බලපත්‍ර අයදුම්පත (පළමු වරට)',
  nameTa: 'கடவுச்சீட்டு விண்ணப்பம் (முதல் முறை)',
  category: 'travel_passport',
  department,
  shortDescription: 'Prepare for a first-time adult ordinary passport application in Sri Lanka.',
  description: 'This guide covers the in-person preparation route for adult Sri Lankan citizens applying for their first ordinary passport in Sri Lanka. Ask the department about special cases, overseas submissions, or prior passports.',
  eligibilitySummary: ['Sri Lankan citizen by descent or registration.', 'This digital demo supports adult first-time applicants preparing to apply in Sri Lanka.'],
  procedureSteps: passportSteps.map(({ text }) => text),
  feesNote: 'Check the current ordinary passport fee directly with the department before paying.',
  processingTimeNote: 'Confirm current processing and appointment arrangements with the department.',
  verificationStatus: 'verified_reference',
  lastReviewed: reviewed,
  officialSources: Object.values(passportSources),
  eligibilityQuestions: [
    { id: 'scopeConfirmed', prompt: 'Is this your first ordinary passport, as an adult Sri Lankan citizen applying in Sri Lanka?', type: 'single_choice', required: true, options: [{ value: 'yes', label: 'Yes, standard in-person application' }, { value: 'no', label: 'No, unsure, or a special case' }] },
    { id: 'marriedName', prompt: 'Will you use a name after marriage that needs supporting evidence?', type: 'single_choice', required: true, options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
    { id: 'includeProfession', prompt: 'Do you want to include your profession in the passport?', type: 'single_choice', required: true, options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
  ],
  requirements: passportRequirements,
  faqs: [],
};
