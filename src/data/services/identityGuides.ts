import { officialGuide, reference, serviceIntent, unlessIntent } from './officialGuide';

const die = 'Department of Immigration and Emigration';
const drp = 'Department for Registration of Persons';
const immigration = 'https://www.immigration.gov.lk';
const issue = reference('die-passport-issue', die, 'Issue of passports', immigration + '/pages_e.php?id=8', 'All-countries passports and lost passport requirements');
const forms = reference('die-passport-forms', die, 'Passport application forms', immigration + '/pages_e.php?id=24', 'Form K-35A and lost or stolen passport complaint form');
const notice = reference('die-passport-2026-notice', die, 'Passport appointments and online applications', immigration + '/pages_e.php?id=65', 'Public notice effective 29 October 2026');
const online = reference('die-renewal-online-instructions', die, 'Instructions for online passport applications', immigration + '/content/files/guidelines/Instructions%20for%20Online%20TD%20-%20Local%20Applicants%20-english_3.pdf', 'Eligibility, electronic documents, payment and enrolment');
const lostPassport = reference('die-lost-passports', die, 'Lost or stolen passport instructions', immigration + '/pages_e.php?id=12', 'Reporting in Sri Lanka and abroad, cancellation and recovered passports');
const overseas = reference('die-mission-passports', die, 'Overseas passport applications', immigration + '/pages_e.php?id=9', 'Applications and fees at Sri Lankan missions');
const damagedMission = reference('mission-berlin-damaged-passport', 'Embassy of Sri Lanka in Germany', 'Apply for a passport in place of a damaged passport', 'https://srilanka-botschaft.de/application-for-new-passport-in-lieu-of-damaged-passport/', 'Replacement through the mission in Germany');

const passport = /\bpassports?\b|විදේශ ගමන් බලපත්‍ර|පාස්පෝට්|கடவுச்சீட்டு|பாஸ்போர்ட்/;
const lost = /\b(?:lost|stolen|missing|misplaced|theft)\b|නැති|අස්ථානගත|සොරකම්|தொலைந்த|இழந்த|திருட/;
const damaged = /\b(?:damag\w*|mutilat\w*|torn|wet|unreadable|defaced|washed)\b|හානි|ඉරුණු|சேதம|கிழிந்த/;
const renewal = /\b(?:renew\w*|expir\w*|reissu\w*|replac\w*|full|no blank pages?)\b|අලුත්|කල් ඉකුත්|புதுப்பி|காலாவதி/;
const passportReplacement = serviceIntent(passport, new RegExp(`${lost.source}|${damaged.source}`));

const passportDetails = {
  category: 'travel_passport' as const,
  department: die,
  supersedes: 'passport-new',
};
const passportDocuments: Parameters<typeof officialGuide>[0]['documents'] = [
  ['Form K-35A', 'Complete the ordinary passport application. Previous holders should enter their earlier passport details where requested.', forms],
  ['Birth certificate and NIC', 'Bring the original birth certificate and original National Identity Card, with photocopies.', issue],
  ['Photo studio acknowledgement', 'Obtain the digital passport photograph acknowledgement from an authorized studio for the counter application.', issue],
  ['Additional documents, if applicable', 'Bring the marriage certificate and a copy for a married-name change. Bring qualification and employment evidence and copies if requesting a profession entry. DIE publishes additional requirements for children and dual citizens.', issue, false],
];
const passportCounter = { text: 'Book online before attending the Kandy, Jaffna, Kurunegala, Vavuniya or Matara regional office for normal or one-day service. The current notice lists Battaramulla Head Office as walk-in on working days from 7:00 a.m. to 1:00 p.m.', source: notice };
const counterFees = { text: 'For an adult all-countries passport at the counter, DIE lists LKR 10,000 normal and LKR 20,000 one-day service.', source: issue };
const counterTiming = { text: 'The ordinary passport issue page lists 30 working days for counter normal service and same-day issue for the one-day channel.', source: issue };
const missionRenewal = { text: 'If abroad, submit the overseas version of Form K-35A and supporting documents through the Sri Lankan mission in your country or the nearest mission. Sign the Client Undertaking Section for the consular officer. Check the mission’s checklist, appointment, fees and collection instructions.', source: overseas };

const passportRenewal = officialGuide({
  ...passportDetails,
  id: 'passport-renewal', name: 'Passport renewal', nameSi: 'ගමන් බලපත්‍රය අලුත් කිරීම', nameTa: 'கடவுச்சீட்டு புதுப்பித்தல்',
  description: 'Apply for a new ordinary Sri Lankan passport when you already hold or previously held one and still have the old booklet.',
  eligibilitySummary: ['Adults aged 16 or over in Sri Lanka can use the online route if they meet DIE’s online criteria and have previously held a passport.', 'Sri Lankan citizens abroad can apply through a Sri Lankan mission.'],
  aliases: [unlessIntent(serviceIntent(passport, renewal), passportReplacement), /\b(?:renew\w*|replac\w*) (?:my |an? )?travel document\b/iu],
  suggestedQuestion: 'How do I renew an expired passport?',
  steps: [
    { text: 'For a counter application, prepare the existing booklet and a copy of its information page, Form K-35A, birth certificate, NIC and photo acknowledgement. Add applicable documents for changes to your details.', source: issue },
    passportCounter,
    { text: 'For online renewal, start from Apply Passport Online on the DIE website. Register with your own mobile number and email, enter the application details, provide the digital documents, select the service and enrolment location, and follow the payment and appointment instructions.', source: online },
    { text: 'Keep the reference and appointment SMS. Take the old passport and original documents to the selected Immigration office or designated DS-DRP unit for the instructed enrolment.', source: online },
    missionRenewal,
  ],
  documents: [['Existing passport', 'Bring the booklet, including if expired, and a photocopy of the biodata page. Submit a valid passport with the counter application.', issue], ...passportDocuments],
  fees: counterFees,
  timing: counterTiming,
  answers: [
    ['online-eligibility', 'Who can renew online?', ['online', 'eligible', 'criteria', 'age', 'nic', 'valid'], 'The October 2026 notice limits online applications to previous passport holders. The online guide requires age 16+, Sri Lankan citizenship and presence in Sri Lanka, and directs applicants with a completely changed NIC number or other unmet conditions to an Immigration office. Keep any valid passport with you.', online],
    ['online-timing', 'How long does online renewal take?', ['online', 'urgent', 'normal', 'days', 'post', 'fingerprints', 'speed'], 'DIE says fingerprint appointments are offered within two days after payment. After fingerprints, urgent passports are dispatched by Speed Post within three days and normal passports by registered post within 14–21 days. Dispatch dates are separate from postal delivery.', notice],
    ['online-fees', 'What are the online renewal charges?', ['online', 'fees', 'cost', 'payment', 'card', 'bank'], 'The local online application guide quotes LKR 10,000 normal and LKR 15,000 urgent. Check the amount in the portal before paying. The separate in-person one-day rate is published on the passport issue page.', online],
    ['online-files', 'Which files do I upload, and how do I pay online?', ['jpeg', 'upload', 'files', 'size', 'bank', 'receipt', 'scans', 'online'], 'The online guide asks for each upload as a JPEG under 5 MB. Prepare the NIC, birth certificate and certificates applicable to your case. If you already have a studio photo, enter its acknowledgement number. Pay by accepted debit or credit card or print the Pay at Bank receipt and take it to a Bank of Ceylon branch.', online],
    ['minor', 'What if the renewal is for a child under 16?', ['child', 'minor', 'parents', 'consent', 'guardian', 'custody'], 'Use the in-person or mission route. DIE lists the child’s original birth certificate and photocopy, photo acknowledgement, current passport with biodata copy if available, parent identity documents and written consent. Both parents or the legal guardian should accompany the child at the application office. DIE lists additional evidence for adoption, custody, death of a parent, parents abroad and births abroad.', issue],
    ['minor-fees', 'What is the fee for renewing a child’s passport?', ['child', 'minor', 'fees', 'cost', 'three years', 'ten years'], 'For an under-16 all-countries passport, DIE lists three-year fees of LKR 3,000 normal or LKR 9,000 urgent and ten-year fees of LKR 10,000 normal or LKR 20,000 urgent. Confirm which validity is available for the applicant.', issue],
    ['dual-citizenship', 'What should a dual citizen bring?', ['dual', 'citizenship', 'foreign passport', 'overseas', 'certificate'], 'DIE lists the completed form, photo acknowledgement, dual citizenship certificate, foreign and previous Sri Lankan passports with biodata page copies where applicable, NIC and birth certificate with copies. Check the specific NIC rule for dual citizenship obtained under section 19(2).', issue],
  ],
});

const passportLoss = officialGuide({
  ...passportDetails,
  id: 'passport-lost', name: 'Lost or stolen passport replacement', nameSi: 'නැති වූ හෝ සොරකම් කළ ගමන් බලපත්‍රය වෙනුවට නව බලපත්‍රයක්', nameTa: 'தொலைந்த அல்லது திருடப்பட்ட கடவுச்சீட்டுக்கு மாற்று',
  description: 'Report a lost, missing or stolen Sri Lankan passport and apply for a replacement in Sri Lanka or through a mission abroad.',
  eligibilitySummary: ['For holders of a Sri Lankan passport that is missing or stolen, including an expired booklet. Loss surcharges are tied to the passport’s remaining validity.'],
  aliases: [serviceIntent(passport, lost), /\b(?:form d|passport loss|report passport theft)\b/iu],
  suggestedQuestion: 'I lost my passport. How do I report and replace it?',
  steps: [
    { text: 'In Sri Lanka, report the loss or theft promptly to the local police. You can also notify the Immigration lost-passport desk on 011 210 1533 during its published telephone hours.', source: lostPassport },
    { text: 'Obtain the original police complaint showing the lost passport number. If you do not know the number, request it from the Immigration Head Office or a regional office.', source: issue },
    { text: 'Prepare Form K-35A and the ordinary passport identity and photo documents. Take the police report to the Head Office or a regional Immigration office to apply for a replacement. A lost valid passport requires an Immigration office visit.', source: online },
    passportCounter,
    { text: 'If abroad, report to local police and submit their report with the DIE lost-passport complaint form (Form D) to the nearest Sri Lankan mission. Ask the mission about applying for a new passport.', source: lostPassport },
  ],
  documents: [
    ...passportDocuments,
    ['Original police complaint', 'The Sri Lankan replacement application requires the original complaint and the lost passport number.', issue],
    ['Form D and overseas police report', 'For loss abroad, give the completed lost/stolen complaint form and the local police report to the Sri Lankan mission.', lostPassport, false],
    ['Temporary travel document used to return', 'Bring the NMRP and a photocopy if the passport was lost abroad and you used that document to return to Sri Lanka.', issue, false],
  ],
  fees: { text: 'DIE lists a surcharge on loss of an unexpired passport of LKR 20,000 for loss within one year of issue or LKR 15,000 after one year. It is added to the applicable passport fee. The published loss surcharge applies only while the passport is valid.', source: issue },
  timing: { text: 'Report promptly. A Sri Lankan mission can advise on the timing of a full replacement or a one-way emergency travel document.', source: lostPassport },
  answers: [
    ['ordinary-fees', 'What is the fee before the surcharge?', ['ordinary', 'base', 'normal', 'one day'], counterFees.text, issue],
    ['recovered', 'What if I find the passport after reporting it?', ['found', 'recovered', 'cancel', 'travel', 'use', 'reactivate'], 'A reported passport is cancelled and cannot be reactivated or used for travel. DIE asks holders to return a recovered passport to its Lost/Stolen Passport Desk and can return the cancelled booklet on request.', lostPassport],
    ['emergency-document', 'Can I return to Sri Lanka without a replacement passport?', ['emergency', 'temporary', 'nmrp', 'return', 'abroad', 'flight'], 'Ask the Sri Lankan mission about a Non-Machine Readable Passport or temporary travel document for one-way return to Sri Lanka. If you then apply in Sri Lanka, take that document and a photocopy.', issue],
  ],
});

const passportDamage = officialGuide({
  ...passportDetails,
  id: 'passport-damaged', name: 'Damaged passport replacement', nameSi: 'හානි වූ ගමන් බලපත්‍රය වෙනුවට නව බලපත්‍රයක්', nameTa: 'சேதமடைந்த கடவுச்சீட்டுக்கு மாற்று',
  description: 'Prepare a replacement when you still have a damaged Sri Lankan passport booklet.',
  eligibilitySummary: ['For a passport holder who still has the damaged booklet. The published lost passport procedure applies if the booklet is missing or stolen.'],
  aliases: [serviceIntent(passport, damaged)],
  suggestedQuestion: 'My passport is damaged. How do I get a replacement?',
  steps: [
    { text: 'Keep the damaged booklet. Take it to Immigration with the passport application and ordinary supporting documents. Bring a copy of the information page if it is readable, and ask the office to confirm any additional evidence after inspecting the booklet.', source: issue },
    passportCounter,
    { text: 'If abroad, ask your Sri Lankan mission for its damaged-passport replacement checklist. The Sri Lankan Embassy in Germany publishes a dedicated replacement route for its applicants.', source: damagedMission },
  ],
  documents: [['Damaged passport booklet', 'Take the passport itself and a copy of its biodata page if readable.', issue], ...passportDocuments],
  fees: { text: 'The ordinary counter rates are LKR 10,000 normal and LKR 20,000 one-day. Ask Immigration whether any additional charge applies to your specific damage. The loss surcharge schedule on the DIE page is for lost passports.', source: issue },
  timing: { text: 'Confirm the channel and processing time with the Immigration office or mission handling the damaged booklet. The ordinary passport page lists standard service timings.', source: issue },
  answers: [
    ['police-report', 'Do I need a police report if I still have the damaged passport?', ['police', 'report', 'wet', 'torn', 'damage'], 'DIE explicitly requires the original police complaint for a lost passport. If the booklet is still with you, bring it and ask the office or mission what additional evidence it needs for the damage.', issue],
    ['overseas', 'How do I replace it overseas?', ['abroad', 'overseas', 'embassy', 'mission', 'foreign'], missionRenewal.text, overseas],
    ['germany', 'What does the Sri Lankan Embassy in Germany require?', ['germany', 'berlin', 'affidavit', 'notary', 'euro'], 'The Germany mission requires a booked in-person visit, its passport application checklist and an affidavit describing the damage. It lists EUR 140 for the replacement and an additional EUR 64 if signing the affidavit at the embassy. Follow that mission’s instructions for photos, German residence evidence and any translations.', damagedMission],
  ],
});

const drpServices = reference('drp-nic-services', drp, 'National Identity Card services', 'https://drp.gov.lk/en/normal.php', 'Lost cards, amended cards and one-day service');
const drpForm = reference('drp-replacement-form', drp, 'Form D.R.P/1,7,8', 'https://drp.gov.lk/en/assets/formats/application.pdf', 'Application for issue and amendment of a National Identity Card');
const policeCircular = reference('drp-nic-police-report', drp, 'Police report for a lost NIC', 'https://drp.gov.lk/en/assets/formats/police%20report.pdf', 'Original report and the correct NIC number');
const nic = /\b(?:nic|(?:national )?identity card|id card)\b|හැඳුනුම්පත|හැඳුනුම්පත්|அடையாள அட்டை/;
const nicAmendmentIntent = serviceIntent(nic, /\b(?:damag\w*|mutilat\w*|torn|wet|unreadable|amend\w*|correc\w*|chang\w*|renew\w*|illegible|worn|fad\w*)\b|හානි|අලුත්|සංශෝධන|சேதம|புதுப்பி|திருத்த/);
const nicDetails = { category: 'identity_civil' as const, department: drp, supersedes: 'nic-first-time' };
const nicDocs: Parameters<typeof officialGuide>[0]['documents'] = [
  ['Signed Form D.R.P/1,7,8', 'Complete the DRP application and have it certified by the correct local officer.', drpForm],
  ['Birth certificate or certified birth entry', 'Provide the birth certificate or the extract certified by the Additional District Registrar.', drpServices],
  ['ICAO photograph', 'Provide an ICAO-standard photograph obtained within the last six months.', drpServices],
  ['Application fee receipt', 'Keep the receipt for the prescribed application fee.', drpServices],
  ['Other evidence, if applicable', 'DRP lists citizenship evidence for persons born overseas, dual citizenship or clergy evidence when relevant, and an Additional District Registrar-attested marriage certificate when applying to take a husband’s name or surname.', drpServices, false],
];
const nicCertify = { text: 'Take the completed application and supporting documents to the Grama Niladhari for your address. The Divisional Secretary must countersign. Estate residents apply through the Estate Superintendent.', source: drpServices };
const nicSubmit = { text: 'For normal service the certified application is forwarded through the district process and the card is posted. For urgent service take the certified application and originals to the DRP Head Office in Battaramulla or the Galle Provincial Office.', source: drpServices };
const nicTiming = { text: 'DRP lists a one-day service at Battaramulla and Galle. The Battaramulla page lists Terminal D, ninth floor, from 7:30 a.m. to 12:30 p.m. For normal service the card is sent by registered post.', source: drpServices };

const nicReplacement = officialGuide({
  ...nicDetails,
  id: 'nic-replacement', name: 'Lost NIC replacement', nameSi: 'නැති වූ ජාතික හැඳුනුම්පත වෙනුවට නව කාඩ්පතක්', nameTa: 'தொலைந்த தேசிய அடையாள அட்டைக்கு மாற்று',
  description: 'Replace a missing or stolen National Identity Card through the Department for Registration of Persons.',
  eligibilitySummary: ['For a previously issued Sri Lankan NIC that has been lost, stolen or cannot be located.'],
  aliases: [serviceIntent(nic, lost), unlessIntent(serviceIntent(nic, /\b(?:replacement|replace\w*|duplicate)\b|ප්‍රතිස්ථාපන|மாற்று/), nicAmendmentIntent)],
  suggestedQuestion: 'How do I replace a lost NIC?',
  steps: [
    { text: 'Report the loss immediately to your nearest police station. Obtain the original police complaint extract. If DRP already issued you a 12-digit NIC number, have the police enter that number on the report.', source: policeCircular },
    { text: 'Fill in Form D.R.P/1,7,8 and assemble the original police complaint, birth evidence, recent ICAO photo and fee receipt.', source: drpServices },
    nicCertify, nicSubmit,
  ],
  documents: [...nicDocs, ['Original police complaint extract', 'Submit the original. Use the newer 12-digit number in the complaint if one has already been issued. Ask police to correct a report that uses the old V/X number in that situation.', policeCircular]],
  fees: { text: 'DRP lists LKR 1,000 to replace a lost NIC plus LKR 120 registered postage under normal service. The one-day service adds LKR 2,000 to the issue fee.', source: drpServices },
  timing: nicTiming,
  answers: [
    ['damaged-card', 'What if I still have the old NIC?', ['old card', 'damage', 'amendment', 'worn', 'faded'], 'DRP lists damaged or illegible cards and changes to particulars under amendment. If you still have the damaged NIC, take the old card and follow the amendment route.', drpServices],
    ['birth-evidence', 'What if my birth certificate is unavailable?', ['birth', 'affidavit', 'probable', 'age', 'no record', 'b38'], 'Ask the certifying officer about a probable-age certificate or a register search result supported by recognized evidence of name and date of birth. The DRP lost-card page lists an affidavit, written evidence and a Registrar search result for applicants over 50 who lack both a birth certificate and probable-age certificate.', drpServices],
    ['missing-drp-record', 'What if DRP cannot find my old NIC number?', ['old', 'number', 'record', 'proof', 'database'], 'If DRP has no record of the NIC number used, it asks for written proof that the applicant used that number. Ask your certifying officer what evidence DRP can accept.', drpServices],
  ],
});

const nicDamaged = officialGuide({
  ...nicDetails,
  id: 'nic-amendment', name: 'Damaged or incorrect NIC replacement', nameSi: 'හානි වූ හෝ වැරදි තොරතුරු සහිත හැඳුනුම්පත සංශෝධනය', nameTa: 'சேதமடைந்த அல்லது பிழையுள்ள அடையாள அட்டை திருத்தம்',
  description: 'Replace a damaged, worn or illegible NIC, or amend incorrect or changed particulars.',
  eligibilitySummary: ['Use the DRP amendment route when the card is damaged, details have faded, or the information on the card is incorrect or has changed.'],
  aliases: [nicAmendmentIntent],
  suggestedQuestion: 'How do I replace my damaged NIC?',
  steps: [
    { text: 'Keep the old card and complete Form D.R.P/1,7,8 for an amendment. Gather the old NIC, certified birth evidence, photo and receipt, and check what proof is needed for any change in particulars.', source: drpServices },
    nicCertify, nicSubmit,
  ],
  documents: [...nicDocs, ['Previously used NIC', 'Submit the old card even if the print or card is damaged. If the card is missing, check the DRP lost-card route and police report requirements.', drpServices]],
  fees: { text: 'DRP lists LKR 500 for an amended card and LKR 120 registered postage under normal service. One-day service adds LKR 2,000 to the amendment fee.', source: drpServices },
  timing: nicTiming,
  answers: [
    ['birth-evidence', 'What if my birth certificate is unavailable?', ['birth', 'affidavit', 'search', 'age', 'no record'], 'DRP lists a probable-age certificate or a register search result with evidence of name and date of birth. The amendment instructions also list an affidavit, written evidence and a Registrar search result for applicants over 40 with neither a birth certificate nor a probable-age certificate.', drpServices],
    ['name-change', 'What if I am changing my surname after marriage?', ['marriage', 'surname', 'name', 'change'], 'For a husband’s name or surname, DRP asks for a marriage certificate attested by the Additional District Registrar. Ask the certifying officer about evidence for a different correction.', drpServices],
  ],
});

const gnCharter = reference('ds-gn-citizen-charter', 'Nawagaththegama Divisional Secretariat', 'Citizen Charter of Grama Niladhari', 'https://www.nawagaththegama.ds.gov.lk/index.php/en/', 'Issue of residence and character certificates and certification of NIC applications');
const gnDirectory = reference('govlk-gn-lookup', 'Sri Lanka Government Web Portal', 'Find a Grama Niladhari', 'https://www.gov.lk/government/eservices', 'Grama Niladhari officer lookup');
const gnAttestation = reference('mfa-gn-certificates', 'Ministry of Foreign Affairs, Foreign Employment and Tourism', 'Grama Niladhari certificates', 'https://www.mfa.gov.lk/grama-niladari-certificates', 'DS 4 authentication and official stamps');
const gnExample = reference('gazette-residence-character-ds4', 'Department of Government Printing', 'Gazette of 20 December 2024', 'https://www.documents.gov.lk/view/gazettes/2024/12/2024-12-20%28I-IIA%29E.pdf#page=14', 'Education admissions example of proof of residence using DS 4');
const policeClearance = reference('police-clearance-sri-lanka', 'Sri Lanka Police', 'Police Clearance Certificate', 'https://eservices.police.lk/ClearanceCertificate/apply', 'Police clearance application');
const gnCertificate = officialGuide({
  id: 'grama-niladhari-residence', name: 'Grama Niladhari residence or character certificate',
  nameSi: 'ග්‍රාම නිලධාරී පදිංචි හෝ චරිත සහතිකය', nameTa: 'கிராம அலுவலர் வதிவிட அல்லது நன்னடத்தைச் சான்றிதழ்',
  department: 'Grama Niladhari and Divisional Secretariat', category: 'other_certificates',
  description: 'Request local residence confirmation or a character certificate through the Grama Niladhari for your address.',
  eligibilitySummary: ['Apply to the Grama Niladhari responsible for the address to be certified. The purpose determines what the receiving institution needs.'],
  aliases: [
    /\b(?:residen(?:ce|cy|t)|character|domicile) (?:certificate|letter)\b|\bds\s*-?\s*4\b|පදිංචි සහතික|චරිත සහතික|வதிவிடச்? சான்றிதழ்|குடியிருப்புச்? சான்றிதழ்|நன்னடத்தைச் சான்றிதழ்/iu,
    serviceIntent(/\b(?:grama (?:nila?dh?ari|sevaka)|gn)\b|ග්‍රාම නිලධාරී|கிராம அலுவலர்|கிராம சேவகர்/, /\b(?:certificate|residence|character|address)\b|සහතික|சான்றிதழ்/),
  ],
  suggestedQuestion: 'How do I get a Grama Niladhari residence or character certificate?',
  steps: [
    { text: 'Use Find a Grama Niladhari in the government services directory or contact your Divisional Secretariat to identify the Grama Niladhari for your address.', source: gnDirectory },
    { text: 'Tell the officer which institution requested the certificate and whether it needs residence, dependants or character information. Ask what local records or evidence the officer can use and provide your identity and address details. The citizen charter allows additional time where the GN needs to verify residence.', source: gnCharter },
    { text: 'Collect the certificate when verified. If the Ministry of Foreign Affairs is to authenticate residence or dependant information, obtain Form DS 4 with the officer’s name stamp and the relevant Divisional Secretariat’s stamp.', source: gnAttestation },
  ],
  documents: [
    ['Identity and address details', 'Ask your GN what identification and verifying material to bring for your address and purpose, particularly if you recently moved or residency needs to be established.', gnCharter, false],
    ['Form DS 4 with stamps', 'For MFA authentication of residence or dependants, use form DS 4 bearing the GN name stamp and the relevant Divisional Secretariat stamp.', gnAttestation, false],
  ],
  fees: { text: 'Confirm any local charges with the GN or Divisional Secretariat. The reviewed citizen charter gives local processing targets and does not publish a nationwide fee.', source: gnCharter },
  timing: { text: 'Nawagaththegama’s charter gives a local target of 15 minutes when the required certificates are available and up to three days when residence needs verification. Check your division’s service hours and timing.', source: gnCharter },
  answers: [
    ['nic-certification', 'Do I need a separate residence certificate for a first-time NIC?', ['first time nic', 'application', 'countersignature', 'drp', 'identity card'], 'For a first-time non-school, non-estate NIC application, DRP describes certification of the application by the local GN and countersignature by the Divisional Secretary. School applicants use their Principal or Parivenadhipathi and estate residents use the Estate Superintendent. Ask the officer what is needed to confirm your residence for that certification.', drpServices],
    ['police-clearance', 'What if I was asked for a police clearance certificate?', ['police', 'clearance', 'criminal record', 'character', 'visa'], 'A police clearance certificate is issued through Sri Lanka Police. If a requester asks for police clearance, apply through the police service. A GN residence or character certificate is a local service.', policeClearance],
    ['attestation', 'Can I authenticate a GN certificate for use abroad?', ['ds 4', 'attestation', 'authenticate', 'abroad', 'stamp', 'dependants'], 'MFA authenticates GN information on residence and dependants on Form DS 4 with both the GN’s name stamp and the Divisional Secretariat’s stamp. Confirm the receiving institution’s requirements separately for character information.', gnAttestation],
    ['missing-electoral-record', 'What if I recently moved or my name is missing from the electoral register?', ['move', 'address', 'proof', 'electoral', 'records', 'guardian', 'rent', 'resident'], 'Tell the GN the relevant addresses and dates and ask what your receiving institution accepts. For example, one official education admissions notice allows explanations on DS 4 and other acceptable evidence such as a registered NIC address for certain gaps in electoral data. Requirements depend on the institution and the period you need certified.', gnExample],
  ],
});

export const identityGuides = [passportRenewal, passportLoss, passportDamage, nicReplacement, nicDamaged, gnCertificate];
