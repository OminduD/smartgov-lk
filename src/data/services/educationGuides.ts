import { officialGuide, reference } from './officialGuide';

const ugc = 'University Grants Commission';
const mtf = 'Mahapola Higher Education Scholarship Trust Fund';
const ugcSite = 'https://www.ugc.ac.lk';
const mahapolaSite = 'https://mahapola.lk/index.php?option=com_content&view=article';

const handbook = reference('ugc-admissions-handbook-2025-26', ugc, 'Admission to Undergraduate Courses of the Universities in Sri Lanka – Academic Year 2025/2026 (handbook)', ugcSite + '/downloads/admissions/Handbook_2025_26/student_handbook_english.pdf', 'Sections 1, 4 and 5: minimum requirements, Z-score, application procedure, appeals and online application');
const notice = reference('ugc-admission-notice-2025-26', ugc, 'University admission – Academic Year 2025/2026 (press notice)', ugcSite + '/downloads/admissions/paperAdvertisement/year2026/EnglishAd-2.pdf', 'Minimum requirements, online application, dates, posting and disqualifications');
const portal = reference('ugc-admission-portal', ugc, 'Admission to Undergraduate Courses of the Universities in Sri Lanka – online application', 'https://admission.ugc.ac.lk/', 'Online application and user registration');
const selectionLetter = reference('ugc-selection-letter-instructions-2025-26', ugc, 'Instructions to download your Letter of Selection and register online – Academic Year 2025/2026', ugcSite + '/downloads/admissions/student_registration_25_26/First%20Instruction_%202025-2026.pdf', 'Login, identity check, OTP and registration');
const minZ = reference('ugc-min-z-score-2025-26', ugc, 'Minimum Z-scores for selection to courses of study, by district – Academic Year 2025/2026', ugcSite + '/index.php?option=com_content&view=article&id=2021&Itemid=163&lang=en', 'Published cut-off marks');
const appealForm = reference('ugc-appeal-form-2025-26', ugc, 'Specimen application form for appeals – Academic Year 2025/2026', ugcSite + '/downloads/admissions/SpecimenForm/2025-2026/Appeals_Form.pdf', 'Annex I appeal form');

const eligibility = reference('mahapola-eligibility', mtf, 'Mahapola scholarship eligibility criteria', mahapolaSite + '&id=38&Itemid=160&lang=en', 'Merit and ordinary scholarships, citizenship and parental income ceiling');
const payment = reference('mahapola-payment-criteria', mtf, 'Mahapola payment criteria', mahapolaSite + '&id=67&Itemid=162&lang=en', 'Monthly installments, attendance and cancellation');
const appeal = reference('mahapola-appeal-procedure', mtf, 'Mahapola appeal procedure', mahapolaSite + '&id=39&Itemid=161&lang=en', 'Appeal through the UGC Appeal Board');
const guideline = reference('mahapola-payment-guideline', mtf, 'Restructuring of Mahapola scholarship monthly installment payments (payment guideline)', 'https://mahapola.lk/images/pdf/2020/Guideline_English.pdf', 'University lists, attendance, bank credit, SMS and other scholarships');
const registration = reference('mahapola-online-registration-2024-25', mtf, 'Important notice to Mahapola scholarship recipients – online registration', mahapolaSite + '&id=128:not-registered-2024-25&catid=8:latest-news&Itemid=124&lang=en', 'Online registration, bank account and contact details');

const common = { category: 'education' as const };

const universityAdmission = officialGuide({
  ...common,
  department: ugc,
  id: 'university-admission', name: 'State university admission (UGC online application)',
  nameSi: 'රජයේ විශ්වවිද්‍යාල ප්‍රවේශය සඳහා අයදුම් කිරීම', nameTa: 'அரச பல்கலைக்கழக அனுமதிக்கு விண்ணப்பித்தல்',
  description: 'Apply online to the University Grants Commission for a place in a state university after your G.C.E. (A/L) results, then register for the course you are selected for.',
  eligibilitySummary: [
    'The Commissioner General of Examinations must declare you eligible. You need at least S grades in all three approved subjects in one sitting, within three attempts, and at least 30% for the Common General Paper.',
    'Selection is by Z-score and depends on the cut-off mark for each course, university and district. Some courses also need specific O/L passes or a practical or aptitude test.',
    'You cannot apply if you sat the A/L more than three times, or were already registered as an internal student at a state university or certain other state institutes. See the handbook for the full list.',
  ],
  aliases: [/\b(?:university (?:admissions?|entrance|application|selection)|(?:apply(?:ing)?|applications?|get(?:ting)?|entry|enter(?:ing)?)\s+(?:to|for|into)\s+(?:a\s+|the\s+|state\s+|government\s+)?universit(?:y|ies)|ugc|university grants commission|z\s*-?\s*scores?|cut\s*-?\s*off (?:marks?|points?)|uni\s*-?\s*codes?|(?:letter of selection|selection letter))\b|විශ්ව\s?විද්‍?යාල\s?(?:ප්‍?රවේශ|අයදුම්)|ප්‍?රතිපාදන කොමිෂන්|කඩඉම් ලකුණ|(?:z|ඉසෙඩ්)\s?ලකුණ|பல்கலைக்கழக(?:ப்)?\s?(?:அனுமதி|விண்ணப்ப)|மானியங்கள் ஆணைக்குழு|வெட்டுப்\s?புள்ளி|(?:z|இசட்)\s?புள்ளி/iu],
  suggestedQuestion: 'How do I apply to a state university after my A/L results?',
  steps: [
    { text: 'Check that you meet the minimum requirements: S grades in all three subjects in one sitting and at least 30% for the Common General Paper. Read the UGC admissions handbook for the year before you apply.', source: handbook },
    { text: 'Watch for the UGC press notice. It gives the opening and closing dates. You must apply online; paper applications are not accepted.', source: notice },
    { text: 'Register as a user on the UGC online application site with your NIC number, A/L index number, a valid email address and a mobile number. Upload a clear scan or photo of both sides of your NIC.', source: portal },
    { text: 'Fill the four steps: personal details, O/L and A/L results, school details, and your courses and universities (Uni-Codes) in order of preference. Enter details in English. UGC advises you to list as many eligible courses as you can, whatever your Z-score.', source: handbook },
    { text: 'Submit, then print the PDF application on a laser printer. Get Section 07 certified by your school principal, or by a Justice of the Peace or Commissioner for Oaths if you were a private candidate. Sign the declaration. Paste one of the printed bar codes on the top right corner of each supporting document.', source: handbook },
    { text: 'Post the signed application and documents in an A4 envelope by registered post to the Deputy Secretary/University Admissions, University Grants Commission, No. 20, Ward Place, Colombo 07, before the closing date. Hand delivery is not accepted.', source: notice },
    { text: 'After cut-off marks are released, log in to the UGC site, verify your identity with an OTP, and download your Letter of Selection. Then follow the link to the registration system and register online for your course before the last date given.', source: selectionLetter },
  ],
  documents: [
    ['National Identity Card', 'You need a valid NIC to apply. Scan or photograph both sides before you start the online form.', notice],
    ['Email address and mobile number', 'Use your own email. UGC sends a verification link to the email and an activation code to the mobile number. A mobile number cannot be used by another applicant in the same year.', handbook],
    ['Signed printed application', 'Print the PDF from the online system. Your school principal certifies Section 07. Private candidates get it certified by a Justice of the Peace or Commissioner for Oaths.', handbook],
    ['Certified copy of O/L results', 'Only if you list a course that needs specific O/L passes. Get the copy certified by your principal or a Justice of the Peace.', handbook, false],
    ['School Leaving Certificate and Grama Niladhari certificate (private candidates)', 'Private candidates must send the original School Leaving Certificate or Pupil’s Record Sheet from their school, and the original Grama Niladhari certificate (DS4). Copies are not accepted.', handbook, false],
    ['Affidavit for a name difference', 'Only if your name differs from the name used at the A/L, or from your School Leaving Certificate. Sign it on a Rs. 50 stamp.', handbook, false],
  ],
  fees: { text: 'After selection you pay a Rs. 50 registration fee to the UGC at the bank or online. If you pay at the bank, upload a scan of the paying-in voucher. Each appeal costs Rs. 500. The handbook lists no fee for submitting the online application itself.', source: handbook },
  timing: { text: 'For 2025/2026, UGC accepted online applications from 28 April 2026 to 19 May 2026. Dates for each new intake are announced in press notices and on ugc.ac.lk, so check the current notice. You may change your Uni-Code order online once, within two weeks of the closing date.', source: notice },
  answers: [
    ['z-score', 'What is a Z-score and what is a cut-off mark?', ['z score', 'z-score', 'cut off', 'cut-off', 'marks', 'district', 'rank'], 'The Department of Examinations calculates your Z-score from your raw marks and each subject’s mean and standard deviation for that year. UGC sets a cut-off mark for each course, university and district. Cut-offs change every year with results, demand and the number of places.', handbook],
    ['cut-off-list', 'Where can I see this year’s cut-off marks?', ['cut off', 'cutoff', 'minimum z', 'results', 'selected', 'published'], 'UGC publishes the minimum Z-scores for each course of study by district on its website after selection.', minZ],
    ['district', 'Which district am I counted under?', ['district', 'school', 'three years', 'quota'], 'UGC uses the district of the school you attended for at least one year in the three years before the A/L. If you attended more than one school, it uses the one where you studied longest, which must be at least one year. Your principal certifies this from school records.', handbook],
    ['selection-letter', 'How do I get my letter of selection and register?', ['selection letter', 'letter of selection', 'register', 'registration', 'otp', 'selected'], 'Go to ugc.ac.lk and open the University Registrations box. Log in with the email and password you used to apply. Complete your NIC and mobile number, click the link sent to your email, and enter the OTP sent to your phone. Download the letter and documents, then go to the registration system.', selectionLetter],
    ['appeal', 'How do I appeal against my university selection?', ['appeal', 'not selected', 'change course', 'wrong', 'complaint'], 'Fill the specimen appeal form from the UGC website. Pay Rs. 500 for each appeal to UGC Collection Account No. 0002323287 at Bank of Ceylon, Torrington Branch, or No. 167-1-001-4-3169407 at People’s Bank, Town Hall Branch. Send the form with the bank-sealed counterfoil by registered post to the Secretary – Appeals Committee on University Admissions, UGC, No. 20, Ward Place, Colombo 07, within three weeks of the cut-off marks being published. Write "Appeals – University Admissions" on the top left of the envelope. Fax and email appeals are not accepted.', handbook],
    ['appeal-form', 'Where do I get the appeal form?', ['appeal form', 'specimen', 'download', 'annex'], 'The specimen appeal form for the year is on the UGC website. Do not use it to change your Uni-Code order. You can photocopy it if you send more than one appeal.', appealForm],
    ['no-internet', 'What if I cannot apply online myself?', ['no internet', 'help', 'computer', 'centre', '1919', 'hotline'], 'You can apply free of charge at Open University of Sri Lanka regional and study centres or at Internet Technology Distance Learning Hubs. For help call the Government Information Centre on 1919, or the UGC on 011-2695301 or 011-2695302.', notice],
    ['postpone', 'Can I postpone my university admission?', ['postpone', 'defer', 'delay', 'next year'], 'Register with UGC first, then apply to the Registrar of your university before the academic year starts, giving your reasons. The maximum postponement is one academic year, and you keep the same course.', handbook],
  ],
});

const mahapolaScholarship = officialGuide({
  ...common,
  department: mtf,
  id: 'mahapola-scholarship', name: 'Mahapola Higher Education Scholarship',
  nameSi: 'මහපොළ උසස් අධ්‍යාපන ශිෂ්‍යත්වය', nameTa: 'மகாபொல உயர் கல்விப் புலமைப்பரிசில்',
  description: 'A monthly scholarship for full-time internal students at state universities, given on A/L results and family income. Selected students register online so the money can be paid into their bank account.',
  eligibilitySummary: [
    'You must be a Sri Lankan citizen and a full-time internal student at a university or a university-affiliated institute.',
    'Parental income must be Rs. 500,000 or less per year (from the 2017/2018 academic year). If you are employed, your income is added to your parents’ income.',
    'Merit scholarships (10%) go to students with exceptional A/L results. Ordinary scholarships (90%) are based on A/L performance and family income.',
  ],
  supersedes: 'university-admission',
  aliases: [/\b(?:maha\s?pola|bursar(?:y|ies)|university scholarships?|scholarships? for university)\b|මහා?පොළ|ශිෂ්‍?යාධාර|(?:மகா|மஹா)பொல/iu],
  suggestedQuestion: 'How do I get the Mahapola scholarship at university?',
  steps: [
    { text: 'Check the eligibility rules on mahapola.lk. The main test for an ordinary scholarship is parental income of Rs. 500,000 or less per year.', source: eligibility },
    { text: 'Your university’s student welfare or student services division prepares the lists of Mahapola students and sends them to the Trust Fund. Ask that division how selection and any forms work for your intake.', source: guideline },
    { text: 'When you are selected, register on the Mahapola online registration portal (mahapola.lk) using your NIC number. Enter the required details and submit.', source: registration },
    { text: 'Print and sign the completed application. Hand it to your university with a copy of your bank passbook or a bank account confirmation.', source: registration },
    { text: 'Keep attending. You need 80% attendance at lectures, tutorials and practicals each month to be recommended for payment.', source: payment },
  ],
  documents: [
    ['NIC number', 'You log in to the Mahapola online registration with your NIC number.', registration],
    ['Bank passbook copy or account confirmation', 'Open an account in your own name at Bank of Ceylon or People’s Bank. Joint accounts are not accepted. Give a passbook copy or a confirmation from the bank.', registration],
    ['Signed registration printout', 'Print the completed online application, sign it and hand it to your university.', registration],
    ['Mobile number and email address', 'Give your own working mobile number and email, and keep them active for the whole scholarship period.', registration],
    ['Grama Niladhari certification (on the printout)', 'Not a separate report: the last section of the online application is for your Grama Niladhari. Print the completed application and take it to the Grama Niladhari of your division, who checks your family details (including separated parents, if that applies) and signs and stamps that section.', registration],
  ],
  fees: { text: 'No application fee is listed. From 2026, the UGC states the Mahapola installment is Rs. 10,000 a month (up from Rs. 7,500). Payment is up to 10 installments per academic year, one per month while your course is running.', source: handbook },
  timing: { text: 'Installments are paid monthly on your university’s recommendation, directly into your bank account, and the Trust Fund sends an SMS when the money is credited. Registration deadlines are announced on mahapola.lk, so check the current notice.', source: guideline },
  answers: [
    ['amount', 'How much is the Mahapola scholarship?', ['amount', 'how much', 'rs', 'rupees', 'installment', 'monthly', '10000'], 'The UGC admissions handbook for 2025/2026 says that from 2026 the Mahapola installment is Rs. 10,000, up from Rs. 7,500. You get up to 10 installments per academic year.', handbook],
    ['income-limit', 'What is the income limit for Mahapola?', ['income', 'limit', 'ceiling', 'salary', 'parents', '500000', 'eligible'], 'Parental income must be Rs. 500,000 or less per year. If you are employed, your earnings are added. A student who is employed and married is treated as a separate family, using the same ceiling.', eligibility],
    ['stopped', 'Why can my Mahapola payments stop?', ['stopped', 'suspended', 'cancelled', 'attendance', 'exam', 'fail', 'job'], 'Payments are suspended if attendance is below 80%. The scholarship can be cancelled for failing annual exams, leaving the course, long absence, or disciplinary punishment such as for ragging. Working or running a business for income can also lead to cancellation.', guideline],
    ['appeal', 'I was not selected. How do I appeal?', ['appeal', 'not selected', 'rejected', 'missed'], 'Students whose applications were rejected appeal to the UGC. The UGC Appeal Board considers the appeal. If it qualifies, the UGC sends your name to the Trust Fund for the award. If it is rejected, the Trust Fund informs you. Ask your university how to send the appeal for your intake.', appeal],
    ['bank', 'Which bank account do I need?', ['bank', 'account', 'boc', 'peoples bank', 'passbook', 'joint'], 'An individual account in your own name at Bank of Ceylon or People’s Bank. Joint accounts are not accepted. Do not change your bank details after registering, as this can delay or suspend payments.', registration],
    ['bursary', 'What is the university bursary?', ['bursary', 'government bursary', '9000'], 'The UGC says university students are also supported by a government bursary. From 2026 the bursary installment is Rs. 9,000 (up from Rs. 6,500). Ask your university’s student welfare division how to apply. Check the current UGC handbook for details.', handbook],
    ['both', 'Can I get Mahapola and a bursary or another scholarship?', ['both', 'other scholarship', 'two scholarships', 'bursary and mahapola'], 'No. After you get Mahapola you cannot take another scholarship or bursary for the same course. If you qualify for another one, you can keep Mahapola or cancel it and take the new one. Your university informs the Trust Fund.', guideline],
    ['contact', 'How do I contact the Mahapola Trust Fund?', ['contact', 'phone', 'hotline', 'email', 'office'], 'Visit mahapola.lk. The Trust Fund is at the 8th Floor, CWE Secretariat Building, 27 Vauxhall Street, Colombo 02. Telephone 011 268 5011, hotline 078 180 0888 (office hours), email mahapola@mahapola.lk.', eligibility],
  ],
});

export const educationGuides = [universityAdmission, mahapolaScholarship];
