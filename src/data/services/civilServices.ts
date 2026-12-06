import type { EligibilityQuestion, ServiceRequirement, SourceReference } from '@/src/types';
import type { ServiceDefinition } from './registry';

const lastReviewed = '2026-12-07';
const languages: ServiceDefinition['languages'] = { sources: ['en'], assistance: ['en', 'si', 'ta'] };

function source(id: string, department: string, title: string, url: string, section: string): SourceReference {
  return { id, department, title, url, section, retrievedAt: lastReviewed, language: 'en', verificationStatus: 'verified_reference' };
}

function row(serviceId: string, id: string, documentType: string, description: string, requiredFields: string[], reference: SourceReference, appliesWhen?: Record<string, string>): ServiceRequirement {
  return {
    id, serviceId, documentType, title: documentType, description, requiredFields, appliesWhen, mandatory: true,
    sourceIds: [reference.id], verificationStatus: 'verified_reference', acceptedFormats: ['PDF', 'JPG', 'PNG'],
  };
}

function yesNo(id: string, prompt: string, helpText?: string): EligibilityQuestion {
  return { id, prompt, type: 'single_choice', required: true, options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }], helpText };
}

const birthId = 'birth-certificate-copy';
const rgd = 'Registrar General’s Department';
const birthInstructions = source('rgd-certified-copies', rgd, 'Obtaining Certified and Translated Copies of Certificates',
  'https://www.rgd.gov.lk/web/index.php/en/services/civil-registration/birth/obtain-certified-copies-translations', 'Obtaining Copies of Birth Certificates');
const b63 = source('rgd-b63', rgd, 'Form B 63 – Birth Certificate or Search of Registers',
  'https://www.rgd.gov.lk/web/images/pdf/birth/Application_for_birth_certificate_or_search_registeres_2017-04-25.pdf#page=1', 'Application particulars and signature');
const ebmd = source('rgd-ebmd', rgd, 'Request Certified Copies Online',
  'https://rgd.gov.lk/web/index.php/en/e-services/e-bmd/request-certified-copies-of-birth-marriage-and-death-certificates-online', 'Local applicants');
const birthSteps = [
  { text: 'Obtain Form B 63 and enter the particulars of the registered birth. The Registrar Division can advise on a record search if registration details are unknown.', source: b63 },
  { text: 'Confirm the correct Registrar Division and current payment instructions. Where the record cannot be retrieved from e-BMD, contact the Divisional Secretariat where the birth was registered.', source: birthInstructions },
  { text: 'Submit the completed application and payment receipt. Include a stamped, self-addressed envelope if you request delivery by post through this route.', source: birthInstructions },
];

export const birthCopy: ServiceDefinition = {
  service: {
    id: birthId, slug: birthId, name: 'Certified birth certificate copy',
    nameSi: 'උප්පැන්න සහතිකයේ සහතික කළ පිටපත', nameTa: 'பிறப்புச் சான்றிதழின் சான்றளிக்கப்பட்ட நகல்',
    category: 'identity_civil', department: rgd,
    shortDescription: 'Prepare a Form B 63 request for a certified copy of a registered birth.',
    description: 'This guide checks the paper request for a certified copy of a birth registered in Sri Lanka. Online applications use a separate official e-BMD workflow.',
    eligibilitySummary: ['This checklist covers a copy of an existing birth registration in Sri Lanka.'],
    procedureSteps: birthSteps.map(({ text }) => text), verificationStatus: 'verified_reference', lastReviewed,
    feesNote: 'Confirm current charges with the Registrar Division. Record searches can use a different fee.',
    processingTimeNote: 'Ask the Registrar Division about availability and collection or delivery.',
    officialSources: [birthInstructions, b63, ebmd],
    eligibilityQuestions: [
      yesNo('scopeConfirmed', 'Are you preparing a paper request for a birth registered in Sri Lanka?'),
      yesNo('postalDelivery', 'Do you want the copy sent back by post?'),
    ],
    requirements: [
      row(birthId, 'req-birth-b63', 'Completed Form B 63', 'Provide the birth particulars and sign the request. If you do not know the entry details, ask the Registrar Division about a record search.', ['fullName', 'dateOfBirth', 'applicantSignature'], b63),
      row(birthId, 'req-birth-payment', 'Payment receipt', 'Retain proof of the payment required for the paper request.', ['paymentEvidence'], birthInstructions),
      row(birthId, 'req-birth-envelope', 'Stamped, self-addressed envelope', 'Include this envelope when the copy is to be returned by post.', ['returnAddressPresent', 'postagePresent'], birthInstructions, { postalDelivery: 'yes' }),
    ],
    faqs: [],
  },
  aliases: [/\bbirth (?:certificates?|records?)\b|\bb\s*[- ]?63\b|උප්පැන්න සහතික|பிறப்புச்?\s*சான்றிதழ்/iu],
  excluded: /\b(?:register (?:a |my )?(?:birth|baby|child)|translate|translation|amend\w*|overseas)\b/iu,
  steps: birthSteps,
  facts: [{ id: 'ebmd-online', source: ebmd, text: 'The department provides a separate official e-BMD online request for certified copies. The current checklist covers the paper request.', keywords: ['online', 'ebmd', 'portal', 'payment'] }],
  evidence: { 'req-birth-b63': { kind: 'b63' }, 'req-birth-payment': { kind: 'payment_receipt' }, 'req-birth-envelope': { kind: 'postal_envelope' } },
  languages, suggestedQuestion: 'How do I get a copy of my birth certificate?',
};

const drivingId = 'driving-licence-new';
const dmt = 'Department of Motor Traffic';
const drivingInstructions = source('dmt-new-driving', dmt, 'New Driving License',
  'https://dmt.gov.lk/index.php?catid=12&id=48&itemid=164&lang=en&option=com_content&view=article', 'Common requirements and first-time light vehicle licences');
const drivingSteps = [
  { text: 'Obtain a National Transport Medical Institute aptitude certificate. The department specifies that it must be no more than six months old.', source: drivingInstructions },
  { text: 'Attend the computerized licensing office in person with identity evidence and the original birth certificate. The office takes the photograph in this channel.', source: drivingInstructions },
  { text: 'Register and sit the written test. Passing it is required for a learner’s permit.', source: drivingInstructions },
  { text: 'Take the practical test after meeting the department’s age and minimum learner-permit holding period requirements.', source: drivingInstructions },
];

export const drivingLicence: ServiceDefinition = {
  service: {
    id: drivingId, slug: drivingId, name: 'First-time light-vehicle driving licence',
    nameSi: 'පළමු සැහැල්ලු වාහන රියදුරු බලපත්‍රය', nameTa: 'முதல் இலகுரக வாகன ஓட்டுநர் உரிமம்',
    category: 'transport_licensing', department: dmt,
    shortDescription: 'Prepare for a first light-vehicle licence using a computerized licensing office.',
    description: 'This checklist covers applicants using their NIC at a computerized DMT office, such as Werahera. The department also lists a valid passport showing the NIC number as an alternative identity document.',
    eligibilitySummary: ['The DMT allows the written test from 17 years of age.', 'The DMT requires age 18 and at least three months since issue of the learner’s permit before the practical test.'],
    procedureSteps: drivingSteps.map(({ text }) => text), verificationStatus: 'verified_reference', lastReviewed,
    feesNote: 'Check the current DMT levy for your vehicle class and channel.',
    processingTimeNote: 'Confirm appointments and test scheduling with the DMT.',
    officialSources: [drivingInstructions],
    eligibilityQuestions: [yesNo('scopeConfirmed', 'Is this a first light-vehicle licence application at a computerized DMT office using your NIC?', 'For alternative identity evidence or an offline office, consult the DMT instructions.')],
    requirements: [
      row(drivingId, 'req-driving-nic', 'National Identity Card (NIC)', 'Bring the NIC for this preparation route. The DMT also lists a valid passport containing the NIC number as an alternative.', ['fullName', 'identificationNumber'], drivingInstructions),
      row(drivingId, 'req-driving-birth', 'Birth Certificate', 'The DMT asks first-time applicants to produce the original birth certificate.', ['fullName', 'dateOfBirth'], drivingInstructions),
      row(drivingId, 'req-driving-medical', 'NTMI Aptitude Medical Certificate', 'Prepare an aptitude medical certificate issued within the previous six months. CivicReady checks the visible issue date and does not assess medical fitness.', ['fullName', 'issueDate'], drivingInstructions),
    ],
    faqs: [],
  },
  aliases: [/\b(?:driv(?:ing|er(?:'s|s)?) licen[cs]e|learner'?s permit)\b|රියදුරු බලපත්‍ර|ஓட்டுநர் உரிமம்|சாரதி அனுமதிப்பத்திரம்/iu],
  excluded: /\b(?:renew\w*|lost|stolen|duplicate|heavy|foreign|conversion|extension)\b/iu,
  steps: drivingSteps,
  facts: [{ id: 'driving-age', source: drivingInstructions, text: 'A candidate can sit the written test from age 17. The practical test requires age 18 and at least three months after issue of the learner’s permit.', keywords: ['age', 'eligible', 'practical', 'written', 'learner', 'wait'] }],
  evidence: { 'req-driving-nic': { kind: 'nic' }, 'req-driving-birth': { kind: 'birth_certificate' }, 'req-driving-medical': { kind: 'ntmi_certificate', maximumAgeMonths: 6 } },
  languages, suggestedQuestion: 'How can I get a first driving licence?',
};
