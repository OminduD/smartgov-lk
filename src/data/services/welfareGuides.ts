import { officialGuide, reference } from './officialGuide';

const wbb = 'Welfare Benefits Board';
const site = 'https://www.wbb.gov.lk';
const home = reference('wbb-home', wbb, 'Welfare Benefits Board home page and notices', site + '/', 'Aswesuma notices, NIC requirement, appeal and objection forms, hotline 1924');
const about = reference('wbb-about', wbb, 'About the Welfare Benefits Board', site + '/AboutUs', 'Welfare Benefits Act No. 24 of 2002, delegation to Divisional Secretaries and Grama Niladharis, appeal committees');
const downloads = reference('wbb-downloads', wbb, 'Download forms', site + '/web/form', '“Aswasuma” beneficiary application form 2024 and appeal and objection application');
const issues = reference('wbb-public-issues', wbb, 'Public issues', site + '/web/public/issues', 'Why eligible benefits may not be credited, and where to ask about appeals');
const applicationForm = reference('wbb-aswesuma-application-2024', wbb, '“Aswesuma” application form and instructions (second phase, 2024)', site + '/backend/assets/publications/sinhala_application_new.pdf', 'Instructions, household definition, members’ NIC details, submission and acknowledgement (Sinhala)');
const appealForm = reference('wbb-claim-objection-form', wbb, 'Main application for submitting claims and objections, with Forms A and C', site + '/backend/assets/publications/web/20261030/01%20%E0%B7%84%E0%B7%92%E0%B6%B8%E0%B7%92%E0%B6%9A%E0%B6%B8%E0%B7%8A%E0%B6%B4%E0%B7%91%E0%B6%B8%E0%B7%8A,%20%E0%B7%80%E0%B7%92%E0%B6%BB%E0%B7%9D%E0%B6%B0%E0%B6%AD%E0%B7%8F%20%E0%B6%89%E0%B6%AF%E0%B7%92%E0%B6%BB%E0%B7%92%E0%B6%B4%E0%B6%AD%E0%B7%8A%20%E0%B6%9A%E0%B7%92%E0%B6%BB%E0%B7%93%E0%B6%B8%E0%B7%9A%20%E0%B6%85%E0%B6%BA%E0%B6%AF%E0%B7%94%E0%B6%B8%E0%B7%8A%E0%B6%B4%E0%B6%AD%E0%B7%8A_%E0%B6%BB%E0%B6%BA%20Final.pdf', 'Claim or objection under section 11 of the Welfare Benefits Act; Forms A and C (Sinhala)');
const formB = reference('wbb-claim-form-b', wbb, 'Claim Form B (household member details)', site + '/backend/assets/publications/web/20261030/B%20form%20sinhala%202.pdf', 'Member details, education, occupation, disability and chronic illness (Sinhala)');
const eservices = reference('wbb-eservices-login', wbb, 'WBB eServices login', 'https://eservices.wbb.gov.lk/dashboard', 'Login with Social Reference Number and registered mobile OTP; phone number updates');
const household = reference('wbb-iwms-household', wbb, 'Aswesuma household lookup', 'https://iwms.wbb.gov.lk/household/public', 'Lookup by HH reference number: appeals, objections, bank account and payable status');
const common = { department: wbb, category: 'welfare' as const };
const help = 'Call the WBB hotline 1924 or email info@iwms.wbb.gov.lk. WBB’s office is at the J.R. Jayawardena Centre, 191 Srimath Anagarika Dharmapala Mawatha, Colombo 07. Your Divisional Secretariat can also help.';
const windows = { text: 'WBB opens application, update, claim and objection periods in rounds and announces each one. For example, its notice asked first-phase applicants to update their information between 10 November and 10 December 2025. Check the WBB website, your Divisional Secretariat or the 1924 hotline for the current period. The WBB pages reviewed give no decision time.', source: home };
const noFee = 'The WBB pages and forms reviewed do not list any fee to apply, claim or object. Benefit amounts are set by the government and change over time. Ask your Divisional Secretariat or call 1924 for the current amount for your category.';
const falseInfo = ['false', 'wrong', 'lie', 'penalty', 'punish', 'fine', 'jail', 'repay'];
const falseInfoAnswer = 'You must sign that your details are true. WBB says giving false information can make you lose benefits under section 14 of the Welfare Benefits Act, and money already received may have to be paid back. Under section 20, a person convicted of giving false information can be fined, jailed, or both.';

const aswesumaApply = officialGuide({
  ...common,
  id: 'aswesuma-apply', name: 'Aswesuma welfare benefit application',
  nameSi: 'අස්වැසුම සුබසාධක ප්‍රතිලාභ සඳහා අයදුම් කිරීම', nameTa: 'அஸ்வெசும நலன்புரி நன்மைக்கு விண்ணப்பித்தல்',
  description: 'Apply for the Aswesuma welfare benefit programme run by the Welfare Benefits Board, and learn how payments reach your bank account.',
  eligibilitySummary: [
    'The Welfare Benefits Board selects eligible people and families under section 7(1) of the Welfare Benefits Act No. 24 of 2002. It sets the criteria for each scheme.',
    'Any Sri Lankan may apply for a social protection programme when an application round is open. Only one application is allowed per family.',
    'In the 2024 round, people already receiving benefits, on the eligible list, or already surveyed with an HH or QR number could not apply again. Surveyed families were instead given a chance to update their information. Check the rules for the current round with your Divisional Secretariat.',
  ],
  aliases: [/\b(?:aswesuma|aswasuma|aswesuama|welfare benefits? (?:board|scheme|payment|programme|program)|wbb)\b|අස්වැසුම|සුබසාධක ප්‍රතිලාභ|அஸ்வெசும|அஸ்வசும|நலன்புரி நன்மை/iu],
  suggestedQuestion: 'How do I apply for the Aswesuma welfare benefit?',
  steps: [
    { text: 'Check whether an application round is open. Call the 1924 hotline, check the WBB website, or ask your Grama Niladhari or Divisional Secretariat.', source: home },
    { text: 'Get the Aswesuma application form. Download it from the WBB Download page, or ask your Grama Niladhari or the Divisional Secretariat.', source: downloads },
    { text: 'Read the instructions first. Fill every marked question. Incomplete forms are rejected. Write your name and address in English capitals where the form asks for English. Fill the other answers in Sinhala or Tamil.', source: applicationForm },
    { text: 'Give the full name, date of birth, sex and NIC number of every family member aged 18 or over. Give a mobile number that is in use, because the programme sends messages to it.', source: applicationForm },
    { text: 'Submit only one application per family. You can enter it online in the IWMS system yourself or with help. Or hand the paper form to your Grama Niladhari, the Divisional Secretariat welfare benefits information unit, or the officer named by the Divisional Secretary.', source: applicationForm },
    { text: 'When you hand in the paper form, get the bottom acknowledgement part back, signed and sealed by the officer. Keep it safe.', source: applicationForm },
    { text: 'If you are selected, payments are credited to your bank account. Your NIC is mandatory, and your details must match your bank account details.', source: issues },
  ],
  documents: [
    ['Aswesuma application form', 'Download it from the WBB Download page or collect it from your Grama Niladhari or Divisional Secretariat. Not needed if you apply online.', downloads, false],
    ['National Identity Card numbers', 'Your NIC, and the NIC number of every family member aged 18 or over. If you have no NIC, ask your Divisional Secretariat how to get one quickly.', applicationForm],
    ['Household (HH) or QR number, if you have one', 'Printed on the slip you got when your household was surveyed in an earlier round. Enter it with the matching NIC number.', applicationForm, false],
    ['Active mobile phone number', 'A mobile number of you or another adult in the family. WBB uses it for messages and to log in to its eServices.', applicationForm],
    ['Bank account details', 'Needed when you are selected. Your details with WBB must match your bank account details, or the payment can be held up. Ask your Divisional Secretariat about the account if you are selected.', issues, false],
  ],
  fees: { text: noFee, source: home },
  timing: windows,
  answers: [
    ['family', 'What does WBB count as one family?', ['family', 'household', 'members', 'one application', 'separate', 'parents'], 'WBB counts a family as people who cook and eat together and share daily income and spending. It includes the applicant and dependants such as spouse, parents, children, grandchildren and unmarried brothers and sisters. Send only one application per family. Extra applications, or one member listed in two households, can lead to rejection or errors.', applicationForm],
    ['no-nic', 'What if I do not have a National Identity Card?', ['nic', 'identity card', 'id card', 'no id', 'drp'], 'The NIC is mandatory for Aswesuma beneficiaries. Ask your Divisional Secretariat how to get an NIC quickly before you apply.', home],
    ['not-paid', 'I am eligible but my money has not been credited. Why?', ['not paid', 'not credited', 'no payment', 'bank', 'payment', 'money', 'duplicate'], 'WBB lists these causes: wrong or false information, details that do not match your bank account, the same NIC listed at two addresses, or a technical problem. Your bank and Divisional Secretariat must correct the record. Then the money is credited. Contact your Divisional Secretariat or call 1924.', issues],
    ['check-status', 'How do I check my household record or payment status?', ['status', 'check', 'list', 'eligible list', 'hh number', 'reference'], 'WBB’s public household lookup lets you enter your HH reference number. It shows appeal, objection, bank account and payable status. You can also log in to WBB eServices with your Social Reference Number and the OTP sent to your registered mobile.', household],
    ['amount', 'How much is the Aswesuma payment?', ['amount', 'how much', 'rs', 'rupees', 'monthly', 'category', 'poor'], 'The amount depends on the category WBB places your family in, and the government changes it from time to time. This guide does not state amounts. Ask your Divisional Secretariat or call 1924 for the current amount.', home],
    ['false-info', 'What happens if I give wrong information?', falseInfo, falseInfoAnswer, applicationForm],
    ['who-runs', 'Who runs Aswesuma?', ['who', 'board', 'act', 'law', 'grama niladhari', 'divisional secretary'], 'The Welfare Benefits Board runs it under the Welfare Benefits Act No. 24 of 2002. The Board can delegate work to District Secretaries, Divisional Secretaries and Grama Niladharis. ' + help, about],
  ],
});

const aswesumaAppeal = officialGuide({
  ...common,
  id: 'aswesuma-appeal', name: 'Aswesuma appeal, objection or update of details',
  nameSi: 'අස්වැසුම හිමිකම්පෑම්, විරෝධතා සහ තොරතුරු යාවත්කාලීන කිරීම', nameTa: 'அஸ்வெசும மேன்முறையீடு, ஆட்சேபனை மற்றும் விபரங்களைப் புதுப்பித்தல்',
  description: 'Claim Aswesuma benefits if you were left out, object to a wrong listing, or update your household details with the Welfare Benefits Board.',
  eligibilitySummary: [
    'A claim is for a person or family who thinks they should receive benefits. An objection is for anyone who thinks an ineligible person is receiving benefits, or that a household’s information is wrong.',
    'Claims and objections are made under section 11 of the Welfare Benefits Act, during the period WBB announces.',
  ],
  supersedes: 'aswesuma-apply',
  aliases: [/\b(?:(?:aswesuma|aswasuma|welfare benefits?)\b.{0,40}\b(?:appeals?|objectw*|claims?|complain\w*|updat\w*|chang\w*|correct\w*|rejected|not selected|left out)|(?:appeals?|objectw*|claims?|complain\w*|updat\w*|chang\w*|correct\w*)\b.{0,40}\b(?:aswesuma|aswasuma|welfare benefits?))\b|අස්වැසුම.{0,30}(?:අභියාචනා|විරෝධතා|හිමිකම්පෑ|යාවත්කාලීන)|(?:අභියාචනා|විරෝධතා|හිමිකම්පෑ|යාවත්කාලීන).{0,30}අස්වැසුම|அஸ்வெசும.{0,30}(?:மேன்முறையீ|ஆட்சேப|புதுப்பி)|(?:மேன்முறையீ|ஆட்சேப|புதுப்பி).{0,30}அஸ்வெசும/iu],
  suggestedQuestion: 'How do I appeal if I was left out of Aswesuma?',
  steps: [
    { text: 'Check whether a claim and objection period is open. WBB announces each period. Call 1924 or ask your Divisional Secretariat.', source: home },
    { text: 'Submit online through WBB eServices. If you need help, go to the welfare benefits information unit at your Divisional Secretariat. You can also use the paper forms on the WBB website.', source: home },
    { text: 'On the main form, tick whether you are making a claim for benefits or an objection. Give the HH number, full name, NIC, date of birth, address, phone numbers, district, Divisional Secretariat and Grama Niladhari division.', source: appealForm },
    { text: 'If you are claiming benefits, also fill Form A (changes to address or family size) and Form B (details of every family member).', source: appealForm },
    { text: 'If you are objecting, say whether benefits go to someone ineligible or a household’s information is wrong. Give that person’s name, address, Divisional Secretariat and Grama Niladhari division, and fill Form C.', source: appealForm },
    { text: 'Describe your claim or objection in under 200 words. Choose how WBB should contact you: phone, SMS or post. Sign and date the declaration.', source: appealForm },
    { text: 'To update details outside an appeal, follow WBB’s update notices. To change the mobile number used for eServices login, go to your Divisional Secretariat.', source: eservices },
  ],
  documents: [
    ['Main claim and objection application', 'Download it from the WBB home page, or ask your Divisional Secretariat. Everyone making a claim or objection must fill it.', appealForm],
    ['Form A', 'Part of the main application. Claimants state any change of address or number of family members since the survey.', appealForm, false],
    ['Form B', 'Download it from the WBB home page. Claimants list each family member’s NIC, date of birth, education, occupation, government benefits, disability and long-term illness.', formB, false],
    ['Form C', 'Part of the main application. Objectors tick the grounds, such as income, health, house, assets, education or other.', appealForm, false],
    ['HH number and NIC', 'Your household (HH) or QR number from the survey slip, and your NIC. For an objection, the HH or QR number of the household you object to, if known.', appealForm],
  ],
  fees: { text: noFee, source: home },
  timing: windows,
  answers: [
    ['claim-vs-objection', 'What is the difference between a claim and an objection?', ['claim', 'objection', 'difference', 'appeal', 'ineligible', 'wrong'], 'A claim is for you or your family to ask for benefits. An objection says that an ineligible person is receiving benefits, or that information about a household is wrong. Claimants fill Forms A and B. Objectors fill Form C.', appealForm],
    ['online-help', 'I cannot submit online. Who can help?', ['online', 'help', 'eservices', 'computer', 'internet', 'divisional secretariat'], 'Go to the welfare benefits information unit at your Divisional Secretariat. You can also call the 1924 hotline. ' + help, home],
    ['update-phone', 'How do I change my registered mobile number?', ['phone', 'mobile', 'number', 'otp', 'login', 'sms'], 'WBB eServices sends a login code to your registered mobile. If that number is wrong, WBB says you must update it through your Divisional Secretariat. It cannot be changed online.', eservices],
    ['update-details', 'How do I update my address or family details?', ['update', 'address', 'family', 'members', 'moved', 'change', 'details'], 'WBB runs update periods. For example, it asked all first-phase applicants to update their information between 10 November and 10 December 2025. In a claim, use Form A to report a new address or family size. For other times, ask your Divisional Secretariat or call 1924.', home],
    ['bank-mismatch', 'My bank details do not match. How is it fixed?', ['bank', 'account', 'mismatch', 'not credited', 'name', 'duplicate'], 'WBB says the record is corrected with your bank and your Divisional Secretariat. Then the system is updated and the money is credited. Start at your Divisional Secretariat.', issues],
    ['appeal-committee', 'Who decides appeals and objections?', ['decide', 'committee', 'who', 'review', 'result'], 'The Welfare Benefits Board appoints appeal committees to manage objections and grievances. Ask your Divisional Secretariat or call 1924 about the result of your case.', about],
    ['false-info', 'What if my claim has wrong information?', falseInfo, falseInfoAnswer, applicationForm],
  ],
});

export const welfareGuides = [aswesumaApply, aswesumaAppeal];
