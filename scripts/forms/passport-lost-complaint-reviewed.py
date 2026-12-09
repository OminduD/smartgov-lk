# Authors src/data/forms/passport-lost-complaint.json (Department of Immigration and Emigration: stolen or lost Sri Lankan
# passport, complaint form for Sri Lankans abroad) from boxes measured on 1000x1294 px renders of both pages.
# usage: python scripts/forms/passport-lost-complaint-reviewed.py src/data/forms
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from reviewed_common import *

box = boxer(1294)
DATE = 'Day, month, year: one digit per box (DDMMYYYY)'
DATE_SI = 'දිනය, මාසය, වර්ෂය: එක් කොටුවකට එක් ඉලක්කමක් (DDMMYYYY)'

fields = [
    f('surname', '1', 'applicant', 0, box(76, 571, 932, 595), 'Surname * (as appeared in the passport)', 'Surname', 'වාසගම', 'surname', 'always',
      'Write your surname exactly as printed in the lost passport.', 'නැතිවූ ගමන් බලපත්‍රයේ මුද්‍රණය කර ඇති පරිදිම වාසගම ලියන්න.',
      'PERERA', [CAPS, ONE, 'Same spelling as in the passport'], [CAPS_SI, ONE_SI, 'ගමන් බලපත්‍රයේ අක්ෂර වින්‍යාසයම'], ['Writing all your names here'], '1'),
    f('first-name', '2', 'applicant', 0, box(76, 652, 932, 675), 'First name:*', 'Other names', 'මුල් නම්', 'other_names', 'always',
      'Write your other names exactly as printed in the passport.', 'ගමන් බලපත්‍රයේ ඇති පරිදිම ඔබේ අනෙකුත් නම් ලියන්න.',
      'ASHAN BANDARA', [CAPS, ONE, GAP], [CAPS_SI, ONE_SI, GAP_SI], ['Using initials when the passport has full names'], '2'),
    f('maiden-name', '3', 'applicant', 0, box(76, 733, 932, 757), 'Maiden Name:', 'Surname before marriage', 'විවාහයට පෙර වාසගම', 'surname', 'conditional',
      'Only if your surname changed when you married: write your surname before marriage.', 'විවාහයෙන් පසු වාසගම වෙනස් වූයේ නම් පමණක් විවාහයට පෙර වාසගම ලියන්න.',
      '', [CAPS, ONE], [CAPS_SI, ONE_SI], [], '3', condition='Only if your surname changed at marriage',
      ask=ask('maiden', 'Did your surname change when you married?')),
    f('address-abroad', '4', 'applicant', 0, box(76, 814, 932, 869), 'Address in the country of residence', 'Your address abroad', 'විදේශයේ ලිපිනය', 'address', 'always',
      'Write your address in the country where you live now. It fills two rows.', 'ඔබ දැන් ජීවත් වන රටේ ලිපිනය ලියන්න. පේළි දෙකක් භාවිත කළ හැක.',
      '12 HIGH STREET DUBAI', [CAPS, ONE, GAP], [CAPS_SI, ONE_SI, GAP_SI], ['Writing your Sri Lankan address here'], '4', rows=2),
    f('phone-abroad', '5', 'applicant', 0, box(202, 925, 504, 949), 'Contact details in the country of residence: Tel', 'Phone abroad', 'විදේශයේ දුරකථන අංකය', 'phone', 'optional',
      'Write a landline number abroad, with the country code, if you have one.', 'විදේශයේ ස්ථාවර දුරකථන අංකයක් ඇත්නම් රටේ කේතය සමඟ ලියන්න.',
      '', [ONE], [ONE_SI], [], '5'),
    f('mobile-abroad', '5', 'applicant', 0, box(654, 925, 932, 949), 'Contact details in the country of residence: Mobile', 'Mobile abroad', 'විදේශයේ ජංගම දුරකථන අංකය', 'phone', 'always',
      'Write your mobile number abroad, with the country code, so the mission can reach you.', 'දූත මණ්ඩලයට ඔබව සම්බන්ධ කරගත හැකි වන පරිදි රටේ කේතය සමඟ විදේශයේ ජංගම අංකය ලියන්න.',
      '97150123456', [ONE, 'Include the country code'], [ONE_SI, 'රටේ කේතය ඇතුළත් කරන්න'], ['Leaving out the country code'], '5'),
    f('email-abroad', '5', 'applicant', 0, box(227, 959, 806, 982), 'Contact details in the country of residence: E mail', 'Email', 'විද්‍යුත් තැපෑල', 'email', 'optional',
      'Write your email address, one character per box.', 'විද්‍යුත් තැපැල් ලිපිනය එක් කොටුවකට එක් අක්ෂරයක් ලෙස ලියන්න.',
      'AB.PERERA@EXAMPLE.COM', [ONE], [ONE_SI], ['Missing the @ sign'], '5'),
    f('address-sri-lanka', '6', 'applicant', 0, box(76, 1039, 932, 1096), 'Address in Sri Lanka', 'Your address in Sri Lanka', 'ශ්‍රී ලංකාවේ ලිපිනය', 'address', 'always',
      'Write your home address in Sri Lanka.', 'ශ්‍රී ලංකාවේ ඔබේ නිවසේ ලිපිනය ලියන්න.',
      '12 TEMPLE ROAD MAHARAGAMA', [CAPS, ONE, GAP], [CAPS_SI, ONE_SI, GAP_SI], [], '6', rows=2),
    f('phone-sri-lanka', '7', 'applicant', 0, box(202, 1153, 505, 1177), 'Contact details in Sri Lanka: Tel', 'Phone in Sri Lanka', 'ශ්‍රී ලංකාවේ දුරකථන අංකය', 'phone', 'optional',
      'Write a phone number in Sri Lanka (for example a family member), if you have one.', 'ශ්‍රී ලංකාවේ දුරකථන අංකයක් (උදා: පවුලේ සාමාජිකයෙකුගේ) ඇත්නම් ලියන්න.',
      '0112345678', [ONE], [ONE_SI], [], '7'),
    f('mobile-sri-lanka', '7', 'applicant', 0, box(654, 1153, 932, 1177), 'Contact details in Sri Lanka: Mobile', 'Mobile in Sri Lanka', 'ශ්‍රී ලංකාවේ ජංගම අංකය', 'phone', 'optional',
      'Write a Sri Lankan mobile number, if you have one.', 'ශ්‍රී ලංකාවේ ජංගම අංකයක් ඇත්නම් ලියන්න.', '0771234567', [ONE], [ONE_SI], [], '7'),
    f('email-sri-lanka', '7', 'applicant', 0, box(227, 1186, 806, 1209), 'Contact details in Sri Lanka: E mail', 'Email (Sri Lanka contact)', 'විද්‍යුත් තැපෑල (ශ්‍රී ලංකා)', 'email', 'optional',
      'Leave blank if it is the same as above.', 'ඉහත ලිපිනයම නම් හිස්ව තබන්න.', '', [ONE], [ONE_SI], [], '7'),
    f('passport-number', '8', 'document', 1, box(227, 116, 480, 139), 'passport No', 'Lost passport number', 'නැතිවූ ගමන් බලපත්‍ර අංකය', 'passport_number', 'always',
      'Write the number of the lost or stolen passport, one character per box. It is in the police report and on any photocopy you kept.',
      'නැතිවූ හෝ සොරකම් කළ ගමන් බලපත්‍රයේ අංකය ලියන්න. එය පොලිස් වාර්තාවේ සහ ඔබ තබාගත් ඡායා පිටපතක ඇත.',
      'N1234567', [ONE, 'Same number as in the police report'], [ONE_SI, 'පොලිස් වාර්තාවේ ඇති අංකයම'], ['Writing your NIC number here', 'Mixing up the letter O and zero'], '8'),
    f('nic-number', '8', 'document', 1, box(603, 116, 856, 139), 'NIC No', 'Your NIC number', 'ජාතික හැඳුනුම්පත් අංකය', 'nic', 'always',
      'Write your NIC number. The row has only 10 boxes, made for the old 9 digits + V number. A new 12-digit number will not fit one per box: write it clearly along the row instead.',
      'ඔබේ හැඳුනුම්පත් අංකය ලියන්න. මෙම පේළියේ ඇත්තේ පැරණි (ඉලක්කම් 9 + V) අංකය සඳහා කොටු 10ක් පමණි. නව ඉලක්කම් 12 අංකය එක් කොටුවකට එකක් ලෙස නොගැළපේ; එය පේළිය දිගේ පැහැදිලිව ලියන්න.',
      '199610312345', ['Same number as on your NIC'], ['හැඳුනුම්පතේ ඇති අංකයම'], ['Mixing up the old (9 digits + V) and new (12 digits) number', 'Dropping the last two digits of a 12-digit number to fit the boxes'], '8', free=True),
    f('date-lost', '9', 'document', 1, box(252, 176, 455, 200), 'Date Stolen / Lost', 'Date it was lost or stolen', 'නැතිවූ / සොරකම් කළ දිනය', 'date', 'always',
      'Write the date you lost the passport or it was stolen, as in the police report. Use day, month, year, one digit per box.',
      'ගමන් බලපත්‍රය නැතිවූ හෝ සොරකම් කළ දිනය පොලිස් වාර්තාවේ ඇති පරිදි ලියන්න.',
      '01122026', [DATE, 'Same date as the police report'], [DATE_SI, 'පොලිස් වාර්තාවේ දිනයම'], ['Writing the date you went to the police instead'], '9'),
    f('place-lost', '10', 'document', 1, box(252, 242, 881, 266), 'Place stolen / Lost', 'Where it was lost or stolen', 'නැතිවූ / සොරකම් කළ ස්ථානය', 'place', 'always',
      'Write the city or place where it happened.', 'සිදුවීම සිදු වූ නගරය හෝ ස්ථානය ලියන්න.', 'DUBAI MALL', [CAPS, ONE], [CAPS_SI, ONE_SI], [], '10'),
    f('lost-before', '11', 'document', 1, box(450, 305, 662, 338), 'Have you ever lost a passport previously ?', 'Lost a passport before?', 'මීට පෙර ගමන් බලපත්‍රයක් නැති වී තිබේද?', 'checkbox', 'always',
      'Tick Yes or No.', 'ඔව් හෝ නැත ලකුණු කරන්න.', '✓', [TICK], [TICK_SI], ['Leaving both empty'], '11', exampleBox=box(629, 310, 655, 334),
      options=[('Yes', box(503, 310, 529, 334), 'You have lost a Sri Lankan passport before this one. Tell the mission the details; it may ask for more documents.'),
               ('No', box(629, 310, 655, 334), 'This is the first passport you have lost.')]),
    f('signature', '12', 'sign', 1, box(378, 380, 856, 422), 'Signature of the applicant', 'Your signature', 'ඔබේ අත්සන', 'signature', 'always',
      'Sign on the line.', 'රේඛාව මත අත්සන් කරන්න.', 'A.B.Perera', ['Sign as in your passport'], ['ගමන් බලපත්‍රයේ ලෙස අත්සන් කරන්න'], ['Forgetting to sign'], '12'),
    f('date', '13', 'sign', 1, box(177, 456, 379, 479), 'Date', 'Date you sign', 'අත්සන් කරන දිනය', 'date', 'always',
      "Write today's date, day, month, year.", 'අද දිනය දිනය, මාසය, වර්ෂය ලෙස ලියන්න.', '08122026', [DATE], [DATE_SI], [], '13'),
]
sections = [
    section('applicant', 'About you', 'ඔබ ගැන', 0, box(52, 500, 932, 1226)),
    section('document', 'The lost or stolen passport', 'නැතිවූ හෝ සොරකම් කළ ගමන් බලපත්‍රය', 1, box(52, 66, 932, 343)),
    section('sign', 'Signature and date', 'අත්සන සහ දිනය', 1, box(52, 380, 932, 490)),
]
write(os.path.join(sys.argv[1], 'passport-lost-complaint.json'),
    id='passport-lost-complaint', title='Stolen or lost Sri Lankan passport: complaint form (for Sri Lankans abroad)',
    titleSi='සොරකම් කළ හෝ නැතිවූ ශ්‍රී ලංකා ගමන් බලපත්‍රය: පැමිණිලි ආකෘතිය (විදේශගත ශ්‍රී ලාංකිකයන් සඳහා)',
    titleTa='திருடப்பட்ட அல்லது தொலைந்த இலங்கைக் கடவுச்சீட்டு: முறைப்பாட்டுப் படிவம் (வெளிநாட்டிலுள்ள இலங்கையர்களுக்கு)',
    serviceIds=['passport-lost'], file='/forms/passport-lost-complaint.pdf', cellPitch=25.1,
    source=dict(url='https://www.immigration.gov.lk/content/files/applications/complaint_form%20_stolen_and_lost_sri%20lankan_passport.pdf', retrievedAt='2026-12-08'),
    pages=[dict(index=0, widthPt=612, heightPt=792), dict(index=1, widthPt=612, heightPt=792)],
    sections=sections, fields=fields)
