import { officialGuide, reference, serviceIntent, unlessIntent } from './officialGuide';

const dmt = 'Department of Motor Traffic';
const article = (id: number, item: number) => `https://dmt.gov.lk/index.php?catid=12&id=${id}&itemid=${item}&lang=en&option=com_content&view=article`;
const renew = reference('dmt-driving-renewal', dmt, 'Renewal of validity of a driving licence', article(49, 165), 'Current licence, identity and medical fitness evidence');
const duplicate = reference('dmt-driving-duplicate', dmt, 'Duplicate driving licences and changes of particulars', article(50, 166), 'Lost or defaced licence and change of particulars');
const heavy = reference('dmt-heavy-vehicle-extension', dmt, 'Extension of a driving licence for heavy vehicles', article(48, 164), 'Common requirements and heavy-vehicle extension');
const extension = reference('dmt-driving-class-extension', dmt, 'Driving licence services', 'https://dmt.gov.lk/index.php?Itemid=129&id=12&lang=en&option=com_content&view=category', 'Adding classes and conversion of a foreign licence');
const conversion = reference('dmt-foreign-licence-circular', dmt, 'Foreign driving licence conversion circular 2022/14', 'https://dmt.gov.lk/images/PDF/Downloads/Forms/circulars/2022_14e.pdf', 'Conversion criteria, applicants, tests and exceptions');
const levies = reference('dmt-driving-levies', dmt, 'Consolidated driving licence levies', 'https://dmt.gov.lk/index.php?Itemid=170&id=85&lang=en&option=com_content&view=article', 'Schedule I, normal and same-day levies including amendments of 17 November 2025');
const gazette = reference('gazette-2463-04-driving-levies', 'Department of Government Printing', 'Extraordinary Gazette No. 2463/04', 'https://documents.gov.lk/view/extra-gazettes/2025/11/2463-04_E.pdf', 'Fees for foreign licence conversion, renewal and temporary licences');
const appointments = reference('dmt-appointments', dmt, 'DMT office appointments', 'https://dmtappointments.dmt.gov.lk/', 'Booking district office, service, date and time');
const ntmi = reference('ntmi-medical-appointments', 'National Transport Medical Institute', 'NTMI rules for medical appointments', 'https://ntmi.lk/ech_rule_and_regulation/', 'Medical appointment, identity evidence, attendance and fees');
const stockholm = reference('mission-stockholm-driving-services', 'Embassy of Sri Lanka in Stockholm', 'Driving licence services at the Sri Lankan Embassy in Stockholm', 'https://stockholm.embassy.gov.lk/consular-services/issuance-of-driving-license/', 'Renewal and duplicates for Sri Lankan citizens and dual citizens in the mission’s jurisdiction');
const airport = reference('bia-temporary-driving-licence', 'Airport and Aviation Services (Sri Lanka)', 'Temporary driving licence at Bandaranaike International Airport', 'https://www.airport.lk/services/Driving', 'DMT Arrivals counter, visitor eligibility and documents');

const common = { department: dmt, category: 'transport_licensing' as const, supersedes: 'driving-licence-new' };
const licence = /\b(?:driv(?:ing|er(?:'s|s)?) licen[cs]es?|driving permit|licen[cs]e to drive)\b|රියදුරු බලපත්‍ර|ஓட்டுநர் உரிமம்|சாரதி அனுமதிப்பத்திரம்/;
const renewalIntent = /\b(?:renew\w*|expir\w*|lapsed|extend (?:the )?validity|validity extension|extension of validity)\b|අලුත්|කල් ඉකුත්|புதுப்பி|காலாவதி/;
const duplicateIntent = /\b(?:duplicate|lost|stolen|missing|damag\w*|defac\w*|torn|replace\w*)\b|නැති|හානි|අනුපිටපත|தொலைந்த|இழந்த|சேதம|மாற்று/;
const medicalAppointment = 'Book an NTMI medical appointment if required. NTMI asks the applicant to attend in person with original NIC or valid passport, the appointment SMS for eChannelling, and the current licence if available. If it was lost or stolen, take the police report.';
const medicalFee = 'NTMI lists LKR 1,500 for the medical certificate and LKR 114 as the convenience fee when using eChannelling. This fee is separate from the DMT licence levy.';
const idDocument = 'Bring your National Identity Card or a valid passport that contains your NIC number.';

const drivingRenewal = officialGuide({
  ...common,
  id: 'driving-licence-renewal', name: 'Driving licence renewal', nameSi: 'රියදුරු බලපත්‍රය අලුත් කිරීම', nameTa: 'ஓட்டுநர் உரிமம் புதுப்பித்தல்',
  description: 'Renew an existing Sri Lankan driving licence or extend its validity when it is due to expire.',
  eligibilitySummary: ['For the holder of a Sri Lankan licence that needs renewal. Check the expiry date and which vehicle classes are on the licence.'],
  aliases: [serviceIntent(licence, renewalIntent), /\b(?:renew|renewing|renewal of|extend the validity of) (?:my |an? |the )?licen[cs]e\b/iu],
  suggestedQuestion: 'How do I renew my Sri Lankan driving licence?',
  steps: [
    { text: medicalAppointment, source: ntmi },
    { text: 'Book Driving Licence Renewal through the DMT appointment portal for an available office, date and time. The appointment is for the office visit.', source: appointments },
    { text: 'Present the current licence, accepted identity document and an NTMI medical fitness certificate issued within the previous six months. Pay the relevant levy and confirm card collection or postal arrangements at submission.', source: renew },
  ],
  documents: [
    ['Current driving licence', 'Take your current Sri Lankan licence for renewal.', renew],
    ['NIC or valid passport', idDocument, renew],
    ['NTMI fitness certificate', 'Use a medical fitness certificate issued within the previous six months.', renew],
  ],
  fees: { text: 'DMT lists LKR 2,800 normal or LKR 4,000 same day for one renewal period. Its normal-service schedule lists a LKR 500 lapsed-period levy for one year or less. Ask DMT to calculate charges for a longer lapse. The levy for a person other than a Sri Lankan citizen is LKR 15,000.', source: levies },
  timing: { text: 'Check office availability on the DMT appointment portal and ask the issuing office about its normal or same-day service and collection timing.', source: appointments },
  answers: [
    ['ntmi-fee', 'How much is the medical and what should I bring?', ['medical', 'ntmi', 'fee', 'appointment', 'report'], medicalFee + ' ' + medicalAppointment, ntmi],
    ['foreign-renewal', 'What if I am a non-citizen renewing a Sri Lankan licence?', ['foreign', 'non citizen', 'fee', 'visa', 'issued'], 'The gazette lists LKR 15,000 for renewal of a Sri Lankan licence issued to a person other than a Sri Lankan citizen. Confirm the visa and office requirements for your case with DMT.', gazette],
    ['postal', 'Is there a postal charge?', ['post', 'courier', 'postal', 'delivery'], 'The consolidated DMT schedule lists LKR 225 for normal-service postal charges where applicable.', levies],
    ['overseas', 'Can I renew a Sri Lankan driving licence while abroad?', ['overseas', 'abroad', 'foreign', 'embassy', 'stockholm', 'application'], 'Check whether your Sri Lankan mission processes renewals. For example, the Sri Lankan Embassy in Stockholm offers renewal to eligible Sri Lankan and dual citizens in its jurisdiction using Form MTA 30/2, the current Sri Lankan licence and its local checklist. Ask your mission about documents, appointment and consular fees.', stockholm],
  ],
});

const drivingDuplicate = officialGuide({
  ...common,
  id: 'driving-licence-duplicate', name: 'Lost or damaged driving licence duplicate',
  nameSi: 'නැති වූ හෝ හානි වූ රියදුරු බලපත්‍රයේ අනුපිටපත', nameTa: 'தொலைந்த அல்லது சேதமடைந்த ஓட்டுநர் உரிமத்தின் மாற்று',
  description: 'Request a duplicate Sri Lankan driving licence after loss, theft or damage to the original.',
  eligibilitySummary: ['For an existing Sri Lankan driving licence. A standard duplicate is for the existing validity period.'],
  aliases: [
    serviceIntent(licence, duplicateIntent),
    /\b(?:duplicate|replac\w*) (?:my |an? |the )?(?:licen[cs]e|dl)\b/iu,
  ],
  suggestedQuestion: 'I lost my driving licence. How do I apply for a duplicate?',
  steps: [
    { text: 'If the licence is lost or stolen, lodge a police complaint and obtain a copy. DMT asks for a copy of the complaint lodged within six months of loss. If the card is defaced or damaged and still available, take the old card.', source: duplicate },
    { text: 'Present your NIC or a valid passport showing the NIC number with the police complaint copy or damaged card as applicable. Ask DMT which office offers duplicate issuance and how to book it.', source: duplicate },
    { text: 'Pay the applicable duplicate levy and check the replacement validity date and collection arrangements with DMT. Ask about renewal as well if the original has expired.', source: levies },
  ],
  documents: [
    ['NIC or valid passport', idDocument, duplicate],
    ['Copy of police complaint', 'For loss or theft, take a copy of the complaint lodged with police within six months of the loss.', duplicate, false],
    ['Damaged or defaced licence', 'For replacement of a damaged card, produce it if available.', duplicate, false],
  ],
  fees: { text: 'DMT lists LKR 2,800 normal or LKR 4,000 same day for an ordinary duplicate, and LKR 7,800 normal or LKR 9,000 same day after loss. For licences issued to non-citizens, DMT lists LKR 15,000 for damage or LKR 30,000 for loss.', source: levies },
  timing: { text: 'DMT publishes normal and same-day rates. Confirm which channel your office offers and when the card can be collected.', source: levies },
  answers: [
    ['expired-duplicate', 'What if the lost licence expired?', ['expired', 'renewal', 'lapsed', 'validity', 'levy'], 'DMT lists duplicates for the existing validity period and a normal-service LKR 500 levy for a lapsed period of one year or less. Ask DMT how to handle a renewal and duplicate together and what documents and levies apply.', levies],
    ['particulars', 'Can I change my name or address when replacing the card?', ['name', 'address', 'grama niladhari', 'change', 'particulars'], 'DMT lists a birth, marriage or divorce certificate or other accepted evidence for a name change and a Grama Niladhari certificate for an address change. Take the relevant evidence and ask DMT how to combine it with your duplicate request.', duplicate],
    ['overseas', 'Can I get a duplicate while abroad?', ['overseas', 'abroad', 'foreign', 'embassy', 'stockholm', 'attested'], 'Check whether your Sri Lankan mission offers a duplicate. In the Stockholm mission’s jurisdiction, its form MTA 30/2 and supporting documents apply. For a lost licence, its checklist asks for an English copy of the local police complaint attested by the country’s foreign ministry. For a damaged licence, it asks for the card.', stockholm],
  ],
});

const drivingHeavy = officialGuide({
  ...common,
  id: 'driving-licence-heavy', name: 'Heavy-vehicle driving licence extension',
  nameSi: 'බර වාහන පන්තිය රියදුරු බලපත්‍රයට එක් කිරීම', nameTa: 'கனரக வாகன வகையை ஓட்டுநர் உரிமத்தில் சேர்த்தல்',
  description: 'Add heavy-vehicle classes such as bus or lorry to an existing Sri Lankan light-vehicle driving licence.',
  eligibilitySummary: ['DMT requires at least two years holding a category B or B1 light-vehicle licence before application. The written test is available from age 20 and the practical test from age 21.', 'DMT lists minimum heights of 4 ft 10 in for light motor bus or light motor lorry and 5 ft for motor bus or motor lorry.'],
  aliases: [
    /\b(?:add\w*|upgrad\w*|extend\w*|extension to)\b.{0,40}\b(?:heavy|bus|lorry|truck)\b/iu,
    unlessIntent(
      /\b(?:heavy[- ](?:vehicle|class)|bus|lorry|truck)\s+(?:(?:driving|driver'?s?)\s+)?licen[cs]e\b|බර වාහන.{0,20}බලපත්‍ර|கனரக வாகன.{0,20}உரிமம்/,
      new RegExp(`${renewalIntent.source}|${duplicateIntent.source}`),
    ),
    unlessIntent(serviceIntent(licence, /\b(?:heavy vehicle|heavy class|heavy extension)\b/), new RegExp(`${renewalIntent.source}|${duplicateIntent.source}`)),
  ],
  suggestedQuestion: 'How do I add a heavy vehicle class to my driving licence?',
  steps: [
    { text: 'Choose the heavy-vehicle class and confirm your age, two years holding B or B1, applicable height and medical requirements.', source: heavy },
    { text: 'Obtain an NTMI aptitude medical certificate no more than six months old. Attend the licensing office with your current licence and accepted identity evidence.', source: heavy },
    { text: 'Apply to add the class and pass the written test from age 20. DMT issues a learner permit for up to 18 months on passing the written test.', source: heavy },
    { text: 'Wait at least three months after the learner permit is issued and until you are at least 21. Pass the practical test for the relevant class and check with DMT when the updated licence will be issued.', source: heavy },
  ],
  documents: [
    ['Current B or B1 licence', 'Bring the existing licence so DMT can verify the two-year holding period and the current vehicle classes.', extension],
    ['NIC or valid passport', idDocument, heavy],
    ['NTMI aptitude medical certificate', 'Bring an aptitude medical certificate issued within the previous six months.', heavy],
    ['Photo or permit when applicable', 'Computerized offices take the photograph. DMT lists two passport-size black-and-white photos on white backgrounds for offline offices. Take the issued learner permit for the practical test.', heavy, false],
  ],
  fees: { text: 'DMT lists LKR 2,500 normal or LKR 3,500 same day for one additional class, LKR 3,000 or LKR 4,000 for two, and LKR 3,500 or LKR 4,500 for three or more. Medical, learner plates and repeat test charges can apply separately.', source: levies },
  timing: { text: 'DMT requires at least three months on the learner permit before the practical test, and it must still be valid. Test availability and licence issue timing depend on the licensing office.', source: heavy },
  answers: [
    ['height', 'How tall must I be to apply for a bus or lorry class?', ['height', 'feet', 'bus', 'lorry', 'minimum'], 'DMT lists 4 feet 10 inches for light motor bus or light motor lorry and 5 feet for motor bus or motor lorry.', heavy],
    ['written-test', 'Do I need the written test when adding a heavy class?', ['written', 'test', 'exam', 'permit', 'waiver', 'light'], 'The DMT exemption from the written test is for an additional light-vehicle class. A light-vehicle licence holder adding a heavy class must take the written test.', extension],
    ['ntmi', 'How do I arrange the NTMI medical?', ['medical', 'ntmi', 'appointment', 'fitness'], medicalAppointment, ntmi],
  ],
});

const drivingConversion = officialGuide({
  ...common,
  id: 'driving-licence-foreign-conversion', name: 'Foreign driving licence conversion',
  nameSi: 'විදේශ රියදුරු බලපත්‍රය ශ්‍රී ලංකා බලපත්‍රයකට මාරු කිරීම',
  nameTa: 'வெளிநாட்டு ஓட்டுநர் உரிமத்தை இலங்கை உரிமமாக மாற்றுதல்',
  description: 'Apply to convert an eligible full foreign licence to a Sri Lankan licence through DMT.',
  eligibilitySummary: ['DMT’s ordinary conversion route is for full licences from eligible convention or SAARC countries. It lists at least one year of validity remaining at conversion and ordinarily applies to motorcycle class A and light-vehicle class B.', 'Sri Lankan citizens, dual citizens and foreign nationals have distinct identity and residence or visa requirements.'],
  aliases: [
    /\b(?:(?:foreign|overseas) (?:driving |driver'?s? )?licen[cs]e|(?:convert\w*|exchange)\b.{0,55}\blicen[cs]e\b.{0,30}\b(?:sri lanka|sri lankan))\b|විදේශ.{0,20}රියදුරු බලපත්‍ර|வெளிநாட்டு.{0,20}ஓட்டுநர் உரிமம்|வெளிநாட்டு.{0,20}சாரதி அனுமதிப்பத்திரம்/iu,
    serviceIntent(/\b(?:uk|british|australian|canadian|us|american|uae|indian) (?:driving |driver'?s? )?licen[cs]e\b/, /\b(?:convert\w*|conversion|exchange)\b/),
  ],
  suggestedQuestion: 'How can I convert a foreign driving licence in Sri Lanka?',
  steps: [
    { text: 'Check that your issuing country and full licence qualify under DMT Circular 2022/14, including at least one year remaining at conversion and an eligible class. Ask DMT which office can process the application.', source: conversion },
    { text: 'Get the NTMI fitness certificate and gather the licence and identity or visa evidence for your applicant category. Obtain document verification if DMT requires it.', source: conversion },
    { text: 'Submit the application to DMT and take the practical examination with a Motor Vehicles Examiner. Ask whether an agreement or documented exception applies in your case.', source: conversion },
    { text: 'Pay the applicable conversion levy and verify the issued classes, validity and restrictions. The conversion normally retains restrictions on the foreign licence.', source: conversion },
  ],
  documents: [
    ['Full foreign driving licence', 'Provide the current full licence with at least one year left at conversion. DMT may request embassy verification of validity. Learner, temporary or probationary documents are excluded from ordinary conversion.', conversion],
    ['NTMI medical certificate', 'Obtain an NTMI certificate confirming fitness for the licence application.', conversion],
    ['Passport, NIC or visa for the applicable route', 'Sri Lankan and dual citizens should provide a valid Sri Lankan passport, Sri Lankan NIC and overlapping visa evidence for the issuing country as set out in the circular. Foreign nationals should bring evidence of their Sri Lankan visa of at least one year and a visa covering licence validity if the licence issuing country differs from their home country.', conversion],
  ],
  fees: { text: 'The levy for a Sri Lankan citizen converting a foreign licence is LKR 30,000. The levy for a person other than a Sri Lankan citizen is LKR 60,000. The gazette lists the same fees for normal and same-day service.', source: gazette },
  timing: { text: 'Arrange time for document verification, medical and the practical examination. Ask DMT for the appointment and collection dates for your specific case.', source: conversion },
  answers: [
    ['foreigners', 'What if I am in Sri Lanka on a short visa?', ['short', 'tourist', 'visitor', 'temporary', 'visa', 'section 132'], 'DMT’s circular describes a separate section 132 temporary licence route for visitors who do not meet the one-year Sri Lankan visa criterion. It gives a maximum of five months or the remaining visa period, whichever is shorter. Confirm the validity DMT can grant in your case.', conversion],
    ['airport', 'Can I obtain a temporary licence on arrival at the airport?', ['airport', 'bia', 'arrivals', 'temporary', 'tourist', 'translation', 'katunayake'], 'Bandaranaike International Airport lists a DMT counter on the Arrivals walkway for temporary visitor licences. Bring a full foreign licence with at least one year remaining, your passport and visa or entry evidence, and an embassy-certified English translation if the licence is in another language.', airport],
    ['exceptions', 'Does DMT convert heavy classes or apply exchange agreements?', ['heavy', 'bus', 'lorry', 'truck', 'reciprocal', 'diplomat', 'exception'], 'Motorcycle and light-vehicle categories are the ordinary conversion categories. The circular allows consideration of exceptional heavy-class cases with significant justification, special approval and a practical test. It also describes reciprocal agreements and a separate exception for diplomats through the Ministry of Foreign Affairs.', conversion],
    ['temporary-fees', 'How much does a temporary licence cost for a foreign visitor?', ['fees', 'temporary', 'visitor', 'one month', 'duration'], 'The amended gazette lists LKR 15,000 for one month, LKR 21,000 for over one to two months, LKR 30,000 for over two to six months, and LKR 45,000 for over six to twelve months. The fee bands do not establish eligibility for every duration. Ask DMT what validity it can grant.', gazette],
    ['restrictions', 'Will my licence restrictions carry over?', ['automatic', 'glasses', 'restrictions', 'lenses', 'conditions'], 'DMT says existing conditions such as automatic-only transmission or a requirement to use corrective lenses carry over. It can also ask for confirmation from the relevant embassy or another means of verifying the foreign licence.', conversion],
  ],
});

export const drivingGuides = [drivingRenewal, drivingDuplicate, drivingHeavy, drivingConversion];
