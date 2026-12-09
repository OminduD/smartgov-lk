import { officialGuide, reference } from './officialGuide';

const rgd = 'Registrar General’s Department';
const civil = 'https://www.rgd.gov.lk/web/index.php/en/services/civil-registration';
const ebmd = reference('rgd-ebmd-copy-service', rgd, 'Request certified copies of birth, marriage and death certificates online', 'https://www.rgd.gov.lk/web/index.php/en/e-services/e-bmd/request-certified-copies-of-birth-marriage-and-death-certificates-online', 'Local and overseas applications, payments and collection');
const marriageCopies = reference('rgd-marriage-certified-copies', rgd, 'Obtaining certified and translated marriage certificates', civil + '/marriage/obtain-certified-copies-translations', 'Certified copies and translation');
const marriageForms = reference('rgd-marriage-service-forms', rgd, 'Marriage application forms', civil + '/marriage/downloads', 'B100, C3, B121, E41 and related forms');
const marriageFormPdf = 'https://www.rgd.gov.lk/web/images/application_forms/marriage/';
const b121Form = reference('rgd-b121-form', rgd, 'Form B121 application for a General or Kandyan marriage certificate or search of registers', marriageFormPdf + 'Application_for_certificate_of_marriage_2017-04-25.pdf', 'Applicant, parties, registration and search particulars');
const e41Form = reference('rgd-e41-form', rgd, 'Form E41 application for a Muslim marriage or divorce certificate or search of registers', marriageFormPdf + 'muslim_marriage_or_divorsetion_form_2017-04-25.pdf', 'Applicant, parties, registration and search particulars');
const b100Form = reference('rgd-b100-notice-form', rgd, 'Form B100 notice of marriage', marriageFormPdf + 'Notice_of_marriage_2017-04-25.pdf', 'Particulars of both parties, residence declaration and witnesses');
const marriageRegister = reference('rgd-marriage-registration', rgd, 'Marriage registrations', civil + '/marriage/marriage-registration', 'General, church, mixed-nationality, Kandyan, Muslim and mission registration');
const deathCopies = reference('rgd-death-certified-copies', rgd, 'Obtaining certified and translated death certificates', civil + '/death/obtain-copies-translations', 'Certified copies and translation');
const deathCopyForm = reference('rgd-death-certificate-search-form', rgd, 'Form B63a for a death certificate copy or register search', 'https://rgd.gov.lk/web/images/pdf/death/Application_for_death_certificate_or_search_registeres_2017-04-25.pdf', 'Applicant and register search particulars');
const deathRegister = reference('rgd-death-registration', rgd, 'Death registration', 'https://www.rgd.gov.lk/web/index.php?Itemid=244&id=46&lang=en&option=com_content&view=article', 'Home, hospital, estate and overseas deaths');
const deathForm = reference('rgd-cr02-declaration', rgd, 'CR02 declaration of death', 'https://www.rgd.gov.lk/web/images/application/civil/deathCR2.pdf', 'Declaration of normal or sudden death and informant particulars');
const lateDeath = reference('rgd-delayed-death', rgd, 'Registration of an unregistered death', civil + '/death/registration-of-unregistered-death', 'Delayed registration, corrections and certificates of absence');
const common = { department: rgd, category: 'identity_civil' as const };
const onlineCopy = { text: 'For eBMD, open the official online portal linked by RGD, enter the event and relevant division, and submit. Local applicants receive a payment link by email and phone and can choose post or collection at the Registrar Division.', source: ebmd };
const copyTiming = { text: 'If the record is in eBMD, RGD lists a one-day in-person service at Registrar Divisions island-wide. For local online requests it says the payment link is sent within two days. Confirm collection or postal delivery timing separately.', source: ebmd };
const overseasCopy = 'Overseas applicants can use eBMD to check availability through the relevant Sri Lankan mission. Follow the emailed instructions, pay at the mission, and collect the physical certificate as directed. RGD does not issue a digital certificate through this route.';
const translation = 'Apply at an RGD office that provides translation services. Bring the original certificate or a certified copy and the completed translation application. RGD lists LKR 600 per translated copy, approximately three working days, for Sinhala–English or Tamil–English in either direction. Bring a stamped addressed envelope if requesting postal return.';
const paperPayment = 'For the paper route, pay through the Divisional Secretariat or use the Registrar General’s specified Bank of Ceylon counter deposit and submit the receipt with the form. RGD says ATM or online bank payments are not accepted for this route. For postal return enclose a stamped, self-addressed envelope.';

const marriageCertificate = officialGuide({
  ...common,
  id: 'marriage-certificate', name: 'Certified marriage certificate copy',
  nameSi: 'විවාහ සහතිකයේ සහතික කළ පිටපත', nameTa: 'திருமணச் சான்றிதழின் சான்றளிக்கப்பட்ட நகல்',
  description: 'Request a certified copy or a search for a marriage already registered with Sri Lanka’s Registrar General’s Department.',
  eligibilitySummary: ['For an existing marriage registration. The Registrar Division can search using the event and registration details when the certificate number is unknown.'],
  aliases: [/\b(?:marriage (?:certificates?|certs?|records?)|b\s*-?\s*121|e\s*-?\s*41|wedding certificate)\b|විවාහ සහතික|திருமணச்?\s*சான்றிதழ்/iu],
  suggestedQuestion: 'How do I get a certified copy of my marriage certificate?',
  steps: [
    { text: 'Identify the type of marriage and the Registrar Division that registered it. For General or Kandyan records use Form B121. For Muslim marriage records use Form E41. Enter the parties’ names, registration division, date and entry number if known, and select the copies needed.', source: marriageForms },
    { text: 'For a paper request, use any Divisional Secretariat with access if the record is digitized. If it is unavailable in eBMD, use the Registrar Division where the marriage was originally registered.', source: ebmd },
    { text: paperPayment, source: marriageCopies },
    onlineCopy,
  ],
  documents: [
    ['B121 or E41 for a paper request', 'Use B121 for General or Kandyan marriage certification or search and E41 for Muslim marriage certification or search.', marriageForms, false],
    ['Registration details', 'Provide the spouses’ names, place or division of registration, registration date and certificate number if known. Give a date range if a search is needed.', marriageCopies],
    ['Payment receipt and postal envelope', 'For the paper route retain the payment receipt. Supply a stamped, self-addressed envelope if you want postal return.', marriageCopies, false],
  ],
  fees: { text: 'RGD lists LKR 120 per copy when registration details are known. If a record search of up to two years is needed, RGD lists LKR 250 for the first copy and LKR 120 for an additional copy.', source: marriageCopies },
  timing: copyTiming,
  forms: [b121Form, e41Form],
  answers: [
    ['nil-result', 'What if the marriage record cannot be found?', ['not found', 'no record', 'nil', 'registered', 'b38'], 'Ask the original Registrar Division to search its registers. RGD says it issues a Form B38 notification if the marriage is not registered.', marriageCopies],
    ['overseas-copy', 'Can I request a copy from overseas?', ['abroad', 'overseas', 'embassy', 'mission', 'digital', 'email'], overseasCopy, ebmd],
    ['translated-copy', 'How do I obtain an official translation?', ['translate', 'translation', 'english', 'sinhala', 'tamil'], translation, marriageCopies],
  ],
});

const marriageRegistration = officialGuide({
  ...common,
  id: 'marriage-registration', name: 'Marriage registration',
  nameSi: 'විවාහය ලියාපදිංචි කිරීම', nameTa: 'திருமணப் பதிவு',
  description: 'Give notice, arrange solemnization and obtain the registration from the appropriate Marriage Registrar.',
  eligibilitySummary: ['For a General marriage, both parties must be at least 18, outside prohibited degrees of relationship and free of a subsisting marriage. RGD also applies residence rules to notices.', 'Kandyan and Muslim marriages have their own rules and designated registrars.'],
  supersedes: 'marriage-certificate',
  aliases: [/\b(?:register(?:ing)?\s+(?:(?:a|the|my|our|an unregistered)\s+)?marriage|marriage registration|registration of (?:a |our |the )?marriage|marriage notice|notice of marriage|getting married|get married|b\s*-?\s*100|kandyan marriage|nikah)\b|විවාහ(?:ය)? ලියාපදිංචි|திருமண(?:த்தைப்? பதிவு|ப் பதிவு)/iu],
  suggestedQuestion: 'How do we register a marriage in Sri Lanka?',
  steps: [
    { text: 'Identify the applicable law and registrar. For General or Kandyan marriage, get the appropriate notice form (B100 or C3) and confirm residence jurisdiction with the Marriage Registrar.', source: marriageForms },
    { text: 'Complete the notice in duplicate, get it certified and hand it to the relevant Marriage Registrar. Bring copies of the birth certificates and NICs for identity details. If notices go to two divisions, the registrars must exchange them and issue the applicable certificate.', source: marriageRegister },
    { text: 'For an ordinary General marriage, allow 14 days after the notice. Ask the registrar for a special licence if requesting an earlier date, and for permission if the ceremony will be outside the registrar’s office.', source: marriageRegister },
    { text: 'Attend the General ceremony with two witnesses. Check the registration details when the registrar gives the certificate copy to the bride.', source: marriageRegister },
  ],
  documents: [
    ['Certified notice in duplicate', 'Form B100 for General marriage or C3 for Kandyan marriage. For Kandyan marriage the local Marriage Registrar must certify the notice.', marriageForms],
    ['Birth certificates and NICs', 'Bring copies so the registrar can check names and dates of birth.', marriageRegister],
    ['Foreign party evidence and RGD licence', 'Applicable to the Sri Lankan–foreign national route. The registrar asks for the foreign party’s passport and visa, originals and copies of the applicable supporting documents, and the RGD licence.', marriageRegister, false],
  ],
  fees: { text: 'For General registration, RGD lists separate cash fees of LKR 120 for entering a notice, LKR 120 for the registrar’s notice certificate and LKR 900 for solemnization. The published special early licence is LKR 120 and the outside-office home licence is LKR 60 when applicable. Ask the registrar for the applicable schedule for other routes.', source: marriageRegister },
  forms: [b100Form],
  timing: { text: 'The standard General and Kandyan notice period is 14 days. RGD quotes 14 working days for clearance for a marriage between a Sri Lankan and a foreign national once documents reach its Head Office.', source: marriageRegister },
  answers: [
    ['eligibility', 'Who can register a General or Kandyan marriage?', ['eligible', 'eligibility', 'age', '18', 'divorce', 'prior marriage', 'relationship'], 'RGD requires both parties to be at least 18, outside the prohibited degrees of relationship and free of an existing valid marriage for General or Kandyan registration. When both parties are Muslim, RGD directs couples to the Muslim marriage process. If either party was previously married, ask the registrar what proof of dissolution or death is needed.', marriageRegister],
    ['notice-certification', 'Who can certify the marriage notice?', ['certify', 'certifier', 'notice', 'notary', 'justice', 'registrar', 'minister'], 'For a General notice, RGD lists the local Marriage Registrar, a Justice of the Peace, a Notary Public or a minister of religion. For Kandyan notice C3, the Marriage Registrar of the relevant division certifies it.', marriageRegister],
    ['residence', 'Which registrar receives the General marriage notice?', ['residence', 'district', 'division', 'where', '10 days', '4 days'], 'RGD uses residence in the relevant division or divisions during the ten days before notice. If one party was outside Sri Lanka during that period, the other must have resided in Sri Lanka for those ten days. If neither resided in Sri Lanka during that period, RGD lists four days of residence for one party. Confirm which registrar receives each notice.', marriageRegister],
    ['church', 'What is the procedure for a Christian church marriage?', ['church', 'christian', 'minister', 'b103', 'b112'], 'Follow the certified notice process, obtain the registrar’s B103 certificate and present it to the minister. After solemnization, submit the minister’s B112 to the Additional District Registrar for the Divisional Secretariat where the church is located.', marriageRegister],
    ['kandyan', 'How does Kandyan marriage registration work?', ['kandyan', 'c3', 'witness', 'law'], 'Check eligibility and geographic jurisdiction with a registrar appointed under Kandyan law. Submit certified notice C3 in duplicate to the Marriage Registrar, with birth certificate and NIC copies. The normal 14-day notice, two-division exchange where relevant and the special-licence process are listed by RGD.', marriageRegister],
    ['muslim', 'How do we register a Muslim marriage or a missed Nikah registration?', ['muslim', 'nikah', 'wali', 'delay', 'witness'], 'After Nikah, RGD directs the officiating priest, bride’s Wali, groom and two other male witnesses to the Muslim Marriage Registrar. If registration did not take place then, the District Registrar for the relevant Divisional Secretariat may order delayed registration through that Muslim Marriage Registrar.', marriageRegister],
    ['foreign-party', 'What if one party is a foreign national?', ['foreign', 'visa', 'clearance', 'civil status', 'divorce', 'foreigner'], 'Before registration, submit the RGD licence application to its Civil Registration Division with the Sri Lankan party’s NIC copy, foreign party’s passport copy, and applicable recent police-clearance, civil-status and prior-divorce documents. RGD requests four copies of the licence application documents and generally requires state-issued civil-status evidence. Present the licence and applicable originals and copies to the registrar. The licence is free and valid up to three months.', marriageRegister],
    ['mission-marriage', 'Can a Sri Lankan mission register a marriage overseas?', ['overseas', 'abroad', 'mission', 'embassy', 'consular'], 'RGD says a Sri Lankan Ambassador, High Commissioner or Consular Officer can register a marriage abroad where at least one party is Sri Lankan. Ask the mission for its requirements and applicable law. A Muslim Registrar must be present for Muslim-law registration.', marriageRegister],
  ],
});

const deathCertificate = officialGuide({
  ...common,
  id: 'death-certificate-copy', name: 'Certified death certificate copy',
  nameSi: 'මරණ සහතිකයේ සහතික කළ පිටපත', nameTa: 'இறப்புச் சான்றிதழின் சான்றளிக்கப்பட்ட நகல்',
  description: 'Request a certified copy of a registered death or ask the Registrar Division to search for the entry.',
  eligibilitySummary: ['For a death already registered with Sri Lanka’s Registrar General’s Department. Ask the registrar about delayed registration if there is no entry.'],
  aliases: [/\b(?:death (?:certificates?|certs?|records?)|b\s*-?\s*63\s*a)\b|මරණ සහතික|இறப்புச்?\s*சான்றிதழ்|மரணச்?\s*சான்றிதழ்/iu],
  suggestedQuestion: 'How can I get a certified copy of a death certificate?',
  steps: [
    { text: 'Collect the deceased’s full name, date and place of death, registration division and entry number/date if known. For a paper request, complete Form B63a. If particulars are missing, give the most accurate search range you can, up to two years.', source: deathCopyForm },
    { text: 'Use a Registrar Division with eBMD access if the entry is digitized. If not, apply to the Divisional Secretariat Registrar Division for the location of original registration.', source: ebmd },
    { text: paperPayment, source: deathCopies },
    onlineCopy,
  ],
  documents: [
    ['Form B63a for a paper request', 'Enter your details, the deceased’s particulars, the registration entry details or search period, and the number of copies.', deathCopyForm, false],
    ['Payment receipt and postal envelope', 'Submit the payment receipt for a paper request. Enclose a stamped, self-addressed envelope for postal return.', deathCopies, false],
  ],
  fees: { text: 'RGD’s current certified-copy instructions list LKR 120 when the death certificate number and registration date are known, or LKR 250 when a search of up to two years is required.', source: deathCopies },
  timing: copyTiming,
  answers: [
    ['nil-result', 'What if the registrar finds no death registration?', ['no record', 'not found', 'b38', 'nil', 'late'], 'RGD says it gives a B38 notification if the death has not been registered. The Additional District Registrar for the place of death can advise on delayed registration.', deathCopies],
    ['overseas-copy', 'Can I request a death certificate from abroad?', ['abroad', 'mission', 'overseas', 'digital', 'embassy', 'email'], overseasCopy, ebmd],
    ['translated-copy', 'How do I obtain a translated death certificate?', ['translation', 'translate', 'english', 'sinhala', 'tamil'], translation, deathCopies],
  ],
});

const deathRegistration = officialGuide({
  ...common,
  id: 'death-registration', name: 'Death registration',
  nameSi: 'මරණය ලියාපදිංචි කිරීම', nameTa: 'இறப்புப் பதிவு',
  description: 'Register a death with the Birth and Death Registrar, including home, hospital, estate, sudden, delayed and overseas cases.',
  eligibilitySummary: ['A qualified informant reports the death. The registrar and supporting evidence depend on where and how the death occurred.'],
  supersedes: 'death-certificate-copy',
  aliases: [/\b(?:register(?:ing)?\s+(?:(?:a|the|an unregistered|a sudden|a delayed|a late)\s+)?death|(?:delayed |late )?death registration|registration of (?:a |the |an unregistered )?death|unregistered death|cr\s*-?\s*0?2|b\s*-?\s*24|sudden death|death at home)\b|මරණ(?:ය)? ලියාපදිංචි|இறப்பை(?:ப்)? பதிவு|இறப்புப் பதிவு|மரண(?:த்தைப்? பதிவு|ப் பதிவு)/iu],
  suggestedQuestion: 'How do I register a death at home or in a hospital?',
  steps: [
    { text: 'For a death at home, notify the local Grama Niladhari within five days. The GN sends Form B24 to the Birth and Death Registrar for the place of death. Get Form CR02 from the registrar and provide the declaration.', source: deathRegister },
    { text: 'For a hospital death, contact the Birth and Death Registrar for that hospital. A relative, a person present or the medical officer in charge can give notice. Submit completed CR02 and the hospital report confirming the death.', source: deathRegister },
    { text: 'For a death on a registered estate, notify the Estate Superintendent within 24 hours. The superintendent forwards the certified CR02 death report through the District Medical Officer to the Additional District Registrar and receives the certificate back.', source: deathRegister },
    { text: 'For a sudden death, follow the inquest procedure and attach the coroner’s Form B18 to CR02. Provide the informant and deceased particulars required on the form.', source: deathForm },
    { text: 'Check the registered names, dates and particulars as soon as you receive the death certificate. The Additional District Registrar for the place of death also handles delayed declarations and corrections.', source: lateDeath },
  ],
  documents: [
    ['CR02 declaration', 'The qualified informant completes and signs CR02 with the deceased’s and informant’s particulars and submits it to the registrar.', deathForm],
    ['Form B24 or hospital report', 'For a home death the GN forwards Form B24. For a hospital death include the hospital report with CR02.', deathRegister, false],
    ['Coroner’s certificate B18', 'Attach the coroner’s B18 for a sudden death.', deathForm, false],
    ['Overseas supporting documents', 'For missions, RGD lists evidence of Sri Lankan citizenship, the deceased’s passport valid at death, the local death certificate, a hospital cause-of-death report, certified birth certificate, and proof of relationship. Provide originals and photocopies.', deathRegister, false],
  ],
  fees: { text: 'RGD lists free local registration within three months and a free first certificate for the home-death informant. Overseas applicants pay the prescribed mission fee in local currency.', source: deathRegister },
  timing: { text: 'Notify the GN within five days for a home death or the Estate Superintendent within 24 hours on a registered estate. Registration is free within three months. A number of days to issue the certificate is not specified by the registration guidance.', source: deathRegister },
  answers: [
    ['who-notifies', 'Who can notify the registrar about a death at home?', ['relative', 'informant', 'qualified', 'report', 'family'], 'The nearest relative present or who attended the deceased during the last illness can notify. RGD also lists fallback informants, including a relative in the registrar’s division, someone present, the occupier, or the person arranging burial or cremation, in the order set out by RGD.', deathRegister],
    ['late-death', 'What if the death was not registered within three months?', ['late', 'delayed', 'unregistered', 'three months', '25 years', 'b38'], 'Submit a delayed declaration to the Additional District Registrar for the place of death. The closest eligible relative or another interested party can submit. RGD gives a 25-year maximum for this declaration excluding sudden deaths and lists a LKR 60 fee. Ask the registrar how to handle a sudden death or a case outside that period.', lateDeath],
    ['overseas-death', 'How do I register a death that occurred abroad?', ['overseas', 'embassy', 'mission', 'consular', 'abroad', 'repatriation'], 'Ask the Sri Lankan Embassy or High Commission in the country of death for the declaration and submit the originals and photocopies. RGD also describes a delayed route after one year through the mission and its Consular Division at Suhurupaya, Battaramulla. Ask about certification, translations and additional transport or Foreign Affairs evidence if final rites were in Sri Lanka.', deathRegister],
    ['absence', 'What if the person is missing?', ['absence', 'missing', 'disappeared', 'coa', 'cod'], 'RGD has a separate Certificate of Absence or Certificate of Death process for qualifying disappearance cases. For a person missing more than one year, contact the District Registrar for the last residence or permanent address and ask what evidence is required in the case.', lateDeath],
  ],
});

export const civilRecordGuides = [marriageCertificate, marriageRegistration, deathCertificate, deathRegistration];
