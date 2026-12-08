import type { EligibilityQuestion, ServiceRequirement, SourceReference } from '@/src/types';
import type { ServiceDefinition } from './registry';

const lastReviewed = '2026-12-07';
const languages: ServiceDefinition['languages'] = { sources: ['en'], assistance: ['en', 'si', 'ta'] };

function source(id: string, department: string, title: string, url: string, section: string): SourceReference {
  return { id, department, title, url, section, retrievedAt: lastReviewed, language: 'en', verificationStatus: 'verified_reference' };
}

function row(
  serviceId: string,
  id: string,
  documentType: string,
  description: string,
  requiredFields: string[],
  reference: SourceReference,
  appliesWhen?: Record<string, string>,
  mandatory = true
): ServiceRequirement {
  return {
    id,
    serviceId,
    documentType,
    title: documentType,
    description,
    requiredFields,
    appliesWhen,
    mandatory,
    sourceIds: [reference.id],
    verificationStatus: 'verified_reference',
    acceptedFormats: ['PDF', 'JPG', 'PNG'],
  };
}

function yesNo(id: string, prompt: string, helpText?: string): EligibilityQuestion {
  return {
    id,
    prompt,
    type: 'single_choice',
    required: true,
    options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }],
    helpText,
  };
}

// 1. Individual TIN Registration (Inland Revenue Department)
const tinId = 'tin-registration';
const ird = 'Inland Revenue Department';
const tinPortal = source(
  'ird-eservices-tin',
  ird,
  'IRD e-Services Taxpayer Registration Portal',
  'https://eservices.ird.gov.lk',
  'Individual Local / Foreigner TIN Registration'
);
const tinHome = source(
  'ird-taxpayer-reg',
  ird,
  'Inland Revenue Department — Taxpayer Registration Guidance',
  'https://www.ird.gov.lk',
  'e-Services > Taxpayer Registration'
);
const tinSteps = [
  { text: 'Visit the official IRD e-Services portal (eservices.ird.gov.lk) and select Taxpayer Registration -> Individual Local (or Individual Foreigner).', source: tinPortal },
  { text: 'Prepare scanned copies/photos of both the front and back of your National Identity Card (or valid passport for foreign nationals), plus an active mobile number and personal email address.', source: tinHome },
  { text: 'Enter your personal details matching your NIC, residential and permanent address, and primary income/profession details.', source: tinPortal },
  { text: 'Upload the supporting NIC/identity copies, select your registration purpose, and submit online. Your digital TIN certificate is issued to your registered email.', source: tinPortal },
];

export const tinRegistration: ServiceDefinition = {
  service: {
    id: tinId,
    slug: tinId,
    name: 'Individual TIN registration',
    nameSi: 'පුද්ගලික බදු ගෙවන්නන්ගේ හඳුනාගැනීමේ අංකය (TIN) ලියාපදිංචිය',
    nameTa: 'தனிநபர் வரி செலுத்துவோர் அடையாள எண் (TIN) பதிவு',
    category: 'other_certificates',
    department: ird,
    shortDescription: 'Prepare identity and income details to register online for a Taxpayer Identification Number (TIN).',
    description: 'This guide prepares an Individual Local online TIN application via the Inland Revenue Department e-Services portal. Physical Form TPR_002_E is not required for online registration.',
    eligibilitySummary: [
      'Available to Sri Lankan resident individuals (or foreign individuals) registering via IRD e-Services.',
      'Requires an active personal mobile number and email address to receive the digital TIN certificate.',
    ],
    procedureSteps: tinSteps.map(({ text }) => text),
    verificationStatus: 'verified_reference',
    lastReviewed,
    feesNote: 'Online individual TIN registration on IRD e-Services has no registration fee stated; confirm any special requests directly with IRD.',
    processingTimeNote: 'Digital acknowledgement and TIN certificate are delivered via the IRD portal and registered email after verification.',
    officialSources: [tinPortal, tinHome],
    eligibilityQuestions: [
      yesNo('scopeConfirmed', 'Are you an individual Sri Lankan resident preparing an online TIN registration via IRD e-Services?'),
      yesNo('hasEmploymentIncome', 'Are you registering with employment or professional income details?'),
    ],
    requirements: [
      row(tinId, 'req-tin-nic', 'National Identity Card (NIC)', 'Clear scanned copies of both the front and back of your valid NIC matching your name and date of birth.', ['fullName', 'identificationNumber'], tinPortal),
      row(tinId, 'req-tin-birth', 'Birth Certificate', 'Supporting birth record to verify exact full name spelling and date of birth before entering details into the portal.', ['fullName', 'dateOfBirth'], tinHome, undefined, false),
      row(tinId, 'req-tin-employment', 'Employment / Income Source Details', 'Confirmation of your primary occupation, employer, or income source for the registration profile.', ['fullName', 'employmentEvidence'], tinPortal, { hasEmploymentIncome: 'yes' }),
    ],
    faqs: [],
  },
  aliases: [/\btin\b|\btaxpayer identification\b|\binland revenue\b|\bird\b|\bramis\b|බදු අංක|බදු ගෙවන්නන්|வரி அடையாள|வரி எண்/iu],
  excluded: /\b(?:company|corporate|partnership|vat|svat|file return|tax return)\b/iu,
  steps: tinSteps,
  facts: [
    { id: 'tin-online', source: tinPortal, text: 'Individual TIN registration is completed online at eservices.ird.gov.lk without submitting physical Form TPR_002_E.', keywords: ['online', 'portal', 'form', 'tpr', 'digital'] },
    { id: 'tin-email', source: tinHome, text: 'A valid active mobile number and personal email address are required because the digital TIN certificate is sent to your email.', keywords: ['email', 'mobile', 'certificate', 'contact'] },
  ],
  evidence: {
    'req-tin-nic': { kind: 'nic' },
    'req-tin-birth': { kind: 'birth_certificate' },
    'req-tin-employment': { kind: 'profession_evidence' },
  },
  languages,
  suggestedQuestion: 'How do I register for a TIN number in Sri Lanka?',
};

// 2. Police Clearance Certificate (Sri Lanka Police)
const policeId = 'police-clearance';
const slPolice = 'Sri Lanka Police';
const policePortal = source(
  'police-clearance-portal',
  slPolice,
  'Sri Lanka Police Clearance Certificate e-Services',
  'https://eservices.police.lk/ClearanceCertificate/apply',
  'Online Application & Document Upload'
);
const policeSteps = [
  { text: 'Prepare separate PDF scans (each under 250 KB) of your NIC front/back, valid Passport (bio-data, all countries, and observations pages), and Birth Certificate front/back.', source: policePortal },
  { text: 'Open eservices.police.lk/ClearanceCertificate/apply and complete the form in English capital letters (except email) within the portal session limit.', source: policePortal },
  { text: 'If your name differs between your NIC and Passport, attach a supporting legal affidavit confirming your name.', source: policePortal },
  { text: 'Pay the applicable clearance certificate fee online via Visa/Mastercard and retain your reference number for tracking.', source: policePortal },
];

export const policeClearance: ServiceDefinition = {
  service: {
    id: policeId,
    slug: policeId,
    name: 'Police clearance certificate',
    nameSi: 'පොලිස් නිෂ්කාශන සහතිකය',
    nameTa: 'பொலிஸ் நற்சான்றிதழ் (Clearance)',
    category: 'police_clearance',
    department: slPolice,
    shortDescription: 'Prepare PDF copies of your NIC, passport, and birth certificate for an online Police Clearance application.',
    description: 'This checklist helps Sri Lankan citizens (16+) prepare digital PDF documents before starting the timed online Police Clearance Certificate application on eservices.police.lk.',
    eligibilitySummary: [
      'Sri Lankan citizens over 16 years must provide a clear NIC copy (driving licences or alternative IDs are rejected).',
      'Separate PDF scans under 250 KB each are required for upload.',
    ],
    procedureSteps: policeSteps.map(({ text }) => text),
    verificationStatus: 'verified_reference',
    lastReviewed,
    feesNote: 'Confirm the current standard or embassy clearance fee on eservices.police.lk before paying online.',
    processingTimeNote: 'Standard online applications typically take around 14 working days; verify current timelines on the official portal.',
    officialSources: [policePortal],
    eligibilityQuestions: [
      yesNo('scopeConfirmed', 'Are you a Sri Lankan citizen (16+) applying online with your NIC, Passport, and Birth Certificate?'),
      yesNo('nameDifference', 'Is there any difference in your name between your NIC and Passport (requiring an affidavit)?'),
    ],
    requirements: [
      row(policeId, 'req-police-nic', 'National Identity Card (NIC — Front & Back PDF)', 'Clear PDF scan of both front and back of your NIC. Alternative IDs such as a driving licence are not accepted.', ['fullName', 'identificationNumber'], policePortal),
      row(policeId, 'req-police-passport', 'Valid Passport (Bio-data & Observation Pages)', 'PDF scan of your passport bio-data page, All Countries page, and Alterations/Observations page if applicable.', ['fullName', 'dateOfBirth', 'documentNumber'], policePortal),
      row(policeId, 'req-police-birth', 'Birth Certificate (Front & Back PDF)', 'Clear PDF scan of both the front and back of your Birth Certificate.', ['fullName', 'dateOfBirth'], policePortal),
      row(policeId, 'req-police-affidavit', 'Legal Affidavit for Name Difference', 'Required when the name spelling differs between your NIC and Passport.', ['fullName', 'applicantSignature'], policePortal, { nameDifference: 'yes' }),
    ],
    faqs: [],
  },
  aliases: [/\bpolice clearance\b|\bclearance certificate\b|පොලිස් නිෂ්කාශන|பொலிஸ் நற்சான்றிதழ்|காவல்துறை அனுமதி/iu],
  excluded: /\b(?:foreigner|non-citizen|diplomatic)\b/iu,
  steps: policeSteps,
  facts: [
    { id: 'police-pdf-limit', source: policePortal, text: 'Online Police Clearance uploads require separate PDF files under 250 KB each and clear NIC front and back scans.', keywords: ['pdf', 'size', 'kb', 'scan', 'upload'] },
    { id: 'police-time-limit', source: policePortal, text: 'Complete the online form in English capital letters and finish submission and card payment within the portal session timer.', keywords: ['time', 'minutes', 'capital', 'payment', 'online'] },
  ],
  evidence: {
    'req-police-nic': { kind: 'nic' },
    'req-police-passport': { kind: 'passport' },
    'req-police-birth': { kind: 'birth_certificate' },
    'req-police-affidavit': { kind: 'affidavit' },
  },
  languages,
  suggestedQuestion: 'What documents do I need for a Police Clearance Certificate?',
};

// 3. First-time National Identity Card (NIC) — Department for Registration of Persons
const nicId = 'nic-first-time';
const drp = 'Department for Registration of Persons';
const drpNormal = source(
  'drp-first-nic',
  drp,
  'Issuing National Identity Cards for the First Time',
  'https://drp.gov.lk/en/normal.php',
  'First-time NIC Requirements & Certifying Officers'
);
const nicSteps = [
  { text: 'Complete Form D.R.P/1 (or current D.R.P/1,7,8 application format) accurately.', source: drpNormal },
  { text: 'Obtain an ICAO-standard photograph taken within the last 6 months from an authorized studio and keep the photo reference slip.', source: drpNormal },
  { text: 'Attach your original Birth Certificate (or certified extract) and Citizenship Certificate if born outside Sri Lanka.', source: drpNormal },
  { text: 'Submit the certified package through your School Principal / Pirivena Head, local Grama Niladhari (countersigned by the Divisional Secretary), or Estate Superintendent.', source: drpNormal },
];

export const nicFirstTime: ServiceDefinition = {
  service: {
    id: nicId,
    slug: nicId,
    name: 'First-time National Identity Card (NIC)',
    nameSi: 'පළමු වරට ජාතික හැඳුනුම්පත ලබා ගැනීම',
    nameTa: 'முதல் முறை தேசிய அடையாள அட்டை (NIC)',
    category: 'identity_civil',
    department: drp,
    shortDescription: 'Prepare Form D.R.P/1, Birth Certificate, and studio photo slip for a first-time NIC application.',
    description: 'This checklist covers first-time NIC applications (age 15+) certified through a School Principal, Grama Niladhari and Divisional Secretary, or Estate Superintendent. Lost, damaged, or replacement NICs follow separate DRP instructions.',
    eligibilitySummary: [
      'Sri Lankan citizens aged 15 years or older applying for their first National Identity Card.',
      'Must be routed through the designated certifying officer (School Principal, Grama Niladhari + Divisional Secretary, or Estate Superintendent).',
    ],
    procedureSteps: nicSteps.map(({ text }) => text),
    verificationStatus: 'verified_reference',
    lastReviewed,
    feesNote: 'Confirm current normal or One-Day Service fees with your certifying officer or the DRP.',
    processingTimeNote: 'Confirm normal vs One-Day Service timelines directly with DRP or the Divisional Secretariat.',
    officialSources: [drpNormal],
    eligibilityQuestions: [
      yesNo('scopeConfirmed', 'Is this a first-time NIC application for a Sri Lankan citizen aged 15 or older?'),
      yesNo('bornAbroad', 'Was the applicant born outside Sri Lanka (requiring a Citizenship Certificate)?'),
    ],
    requirements: [
      row(nicId, 'req-nic-form', 'Completed Application Form (D.R.P/1)', 'Completed and certified first-time NIC application form.', ['fullName', 'dateOfBirth', 'applicantSignature'], drpNormal),
      row(nicId, 'req-nic-birth', 'Original Birth Certificate', 'Original Birth Certificate or extract certified by the Additional District Registrar.', ['fullName', 'dateOfBirth'], drpNormal),
      row(nicId, 'req-nic-photo', 'Authorized Studio ICAO Photo Slip', 'Digital photo studio acknowledgment taken within the last 6 months.', ['documentNumber', 'issueDate'], drpNormal),
      row(nicId, 'req-nic-citizenship', 'Sri Lankan Citizenship Certificate', 'Required if the applicant was born outside Sri Lanka.', ['fullName', 'documentNumber'], drpNormal, { bornAbroad: 'yes' }),
    ],
    faqs: [],
  },
  aliases: [/\bfirst[- ]?time nic\b|\bnew nic\b|\bidentity card\b|\bnic\b|\bd\.?r\.?p\/?1\b|ජාතික හැඳුනුම්පත|හැඳුනුම්පත|தேசிய அடையாள அட்டை|அடையாள அட்டை/iu],
  excluded: /\b(?:lost|replace\w*|renew\w*|duplicate|damaged|amend\w*)\b|නැති|අලුත්|தொலைந்த|புதுப்பித்தல்/iu,
  steps: nicSteps,
  facts: [
    { id: 'nic-certifier', source: drpNormal, text: 'School and Pirivena applicants apply through the Principal or Parivenadhipathi, estate residents through the Estate Superintendent, and other residents through their local Grama Niladhari with the Divisional Secretary’s countersignature. DRP describes certification of the NIC application. Ask the local officer about residence evidence needed for that certification.', keywords: ['submit', 'grama niladhari', 'school', 'principal', 'divisional secretary', 'certify', 'residence', 'address'] },
  ],
  evidence: {
    'req-nic-form': { kind: 'drp1' },
    'req-nic-birth': { kind: 'birth_certificate' },
    'req-nic-photo': { kind: 'photo_acknowledgment', maximumAgeMonths: 6 },
    'req-nic-citizenship': { kind: 'citizenship_certificate' },
  },
  languages,
  suggestedQuestion: 'How do I apply for a first-time National Identity Card (NIC)?',
};
