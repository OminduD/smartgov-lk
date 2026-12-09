# Authors src/data/forms/drp1.json (Form "B" D.R.P/1,7,8, Department for Registration of Persons) from boxes measured on a
# 1000x1414 px render of each page. Pages 6-8 of the PDF are the official instructions; the numbered notes below follow them.
# usage: python scripts/forms/drp1-reviewed.py src/data/forms
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from reviewed_common import *

box = boxer(1414)
BC = 'req-nic-birth'
FORM = 'req-nic-form'
SI_CAGE = 'Write in Sinhala or Tamil letters'
SI_CAGE_SI = 'සිංහල හෝ දෙමළ අකුරෙන් ලියන්න'
AS_BC = 'Exactly as on your birth certificate'
AS_BC_SI = 'උප්පැන්න සහතිකයේ ඇති පරිදිම'
DATE = 'Year, month, day: one digit per box (YYYYMMDD)'
DATE_SI = 'වර්ෂය, මාසය, දිනය: එක් කොටුවකට එක් ඉලක්කමක් (YYYYMMDD)'
BALL = 'Use a blue or black ballpoint pen'
BALL_SI = 'නිල් හෝ කළු බෝල්පොයින්ට් පෑනක් භාවිත කරන්න'

FAMILY_ASK = dict(id='family-name', question='Does your birth certificate show a family name (for example "Hewa Gamage") before your given names?', options=[
    dict(value='yes', label='Yes', whatToWrite=None),
    dict(value='no', label='No', whatToWrite=SKIP + ' The instructions say to leave it empty if you have no family name.', skip=True),
])
CARD_NAME_ASK = dict(id='card-name-different', question='Do you want a different name on your NIC from the name on your birth certificate?', options=[
    dict(value='yes', label='Yes', whatToWrite=None),
    dict(value='no', label='No', whatToWrite=SKIP, skip=True),
])
ABROAD_ASK = dict(id='born-abroad', question='Were you born outside Sri Lanka?', options=[
    dict(value='yes', label='Yes', whatToWrite=None),
    dict(value='no', label='No', whatToWrite=SKIP, skip=True),
])
DUAL_ASK = dict(id='citizenship-cert', question='Do you hold dual citizenship or citizenship by registration?', options=[
    dict(value='yes', label='Yes', whatToWrite=None),
    dict(value='no', label='No', whatToWrite=SKIP, skip=True),
])
DUP_ASK = dict(id='duplicate', question='Are you applying because your NIC was lost, damaged, or needs changes or renewal (not your first NIC)?', options=[
    dict(value='yes', label='Yes', whatToWrite=None),
    dict(value='no', label='No, this is my first NIC', whatToWrite=SKIP, skip=True),
])
LOST_ASK = dict(id='nic-lost', question='Was your NIC lost?', options=[
    dict(value='yes', label='Yes', whatToWrite=None),
    dict(value='no', label='No', whatToWrite=SKIP, skip=True),
])
POSTAL_ASK = dict(id='postal-different', question='Do you receive post at a different address from your permanent address?', options=[
    dict(value='yes', label='Yes', whatToWrite=None),
    dict(value='no', label='No', whatToWrite=SKIP + ' Only fill 8.2 if your postal address is different.', skip=True),
])

def name_cage(prefix, num, sec, y_family, y_name, y_surname, lang, extra_cond=None, ask_=None):
    english = lang == 'en'
    rules = [CAPS, ONE, GAP, AS_BC] if english else [SI_CAGE, GAP, AS_BC]
    rulesSi = [CAPS_SI, ONE_SI, GAP_SI, AS_BC_SI] if english else [SI_CAGE_SI, GAP_SI, AS_BC_SI]
    req = 'conditional' if extra_cond else 'always'
    lbl = {'si': ' (Sinhala or Tamil)', 'en': ' (English)', 'card': ' (name for the card)'}[lang if lang != 'card-en' else 'card']
    out = []
    out.append(f(f'{prefix}family-name', num, sec, 0, box(336, y_family[0], 966, y_family[1]), 'Family Name', 'Family name' + lbl, 'පෙළපත් නාමය', 'other_names', 'conditional',
        'Write your family name (pelapath nama) exactly as on your birth certificate. Leave it empty if your birth certificate has no family name.',
        'ඔබේ උප්පැන්න සහතිකයේ ඇති පරිදිම පෙළපත් නාමය ලියන්න. පෙළපත් නාමයක් නොමැති නම් හිස්ව තබන්න.',
        '', rules, rulesSi, ['Writing your surname here', 'Mixing the order of the names'], '(9 i)',
        condition=extra_cond or 'Only if your birth certificate shows a family name', rows=3, free=not english, ask=ask_ or FAMILY_ASK,
        mustMatch=[(BC, 'fullName')] if english and not extra_cond else None))
    out.append(f(f'{prefix}name', num, sec, 0, box(336, y_name[0], 966, y_name[1]), 'Name', 'Given names' + lbl, 'නම', 'other_names', req,
        'Write your given names in full, exactly as on your birth certificate.', 'ඔබේ උප්පැන්න සහතිකයේ ඇති පරිදිම ඔබේ නම් සම්පූර්ණයෙන් ලියන්න.',
        'ASHAN BANDARA' if english else 'අශාන් බණ්ඩාර', rules, rulesSi, ['Using initials instead of full names', 'Spelling that differs from the birth certificate'], '(9 i)',
        condition=extra_cond, rows=2, free=not english, ask=ask_, mustMatch=[(BC, 'fullName')] if english and not extra_cond else None))
    out.append(f(f'{prefix}surname', num, sec, 0, box(336, y_surname[0], 966, y_surname[1]), 'Surname', 'Surname' + lbl, 'වාසගම', 'surname', req,
        "Write your surname (usually your father's name) exactly as on your birth certificate.", 'ඔබේ උප්පැන්න සහතිකයේ ඇති පරිදිම වාසගම (සාමාන්‍යයෙන් පියාගේ නම) ලියන්න.',
        'PERERA' if english else 'පෙරේරා', rules, rulesSi, ['Putting your given names here'], '(9 i)',
        condition=extra_cond, free=not english, ask=ask_, mustMatch=[(BC, 'fullName')] if english and not extra_cond else None))
    return out

fields = []
# ---- page 1 ----
fields += [
    f('district', None, 'location', 0, box(73, 390, 308, 433), 'District', 'District', 'දිස්ත්‍රික්කය', 'district', 'always',
      'Write the district where you live.', 'ඔබ පදිංචි දිස්ත්‍රික්කය ලියන්න.', 'COLOMBO', [CLEAR], [CLEAR_SI], ['Writing your district of birth instead'], free=True),
    f('ds-division', None, 'location', 0, box(312, 390, 546, 433), 'D.S. Division', 'Divisional Secretariat division', 'ප්‍රාදේශීය ලේකම් කොට්ඨාසය', 'place', 'always',
      'Write the Divisional Secretariat division for your home.', 'ඔබේ නිවසට අදාළ ප්‍රාදේශීය ලේකම් කොට්ඨාසය ලියන්න.', 'MAHARAGAMA', [CLEAR], [CLEAR_SI], ['Writing the district again'], free=True),
    f('gn-division', None, 'location', 0, box(550, 390, 797, 433), 'G.N. Number and Division', 'Grama Niladhari division and number', 'ග්‍රාම නිලධාරී අංකය සහ කොට්ඨාසය', 'place', 'always',
      'Write the number and name of your Grama Niladhari division. Your Grama Niladhari can tell you.', 'ඔබේ ග්‍රාම නිලධාරී කොට්ඨාසයේ අංකය සහ නම ලියන්න. ඔබේ ග්‍රාම නිලධාරීගෙන් විමසිය හැක.',
      '123 MAHARAGAMA WEST', [CLEAR], [CLEAR_SI], ['Writing only the number without the name'], free=True),
    f('photo', None, 'location', 0, box(807, 331, 948, 497), 'Affix Photograph Here', 'Your photograph', 'ඔබේ ඡායාරූපය', 'text', 'always',
      'Paste one colour photo from an authorised photo studio (35 mm wide × 45 mm high). Do not write on it.',
      'අනුමත ඡායාරූප ආයතනයකින් ගත් වර්ණ ඡායාරූපයක් (පළල මි.මී. 35 × උස මි.මී. 45) අලවන්න. එය මත ලියන්න එපා.',
      '', ['Colour, 35 mm × 45 mm', 'Nothing written on the photo'], ['වර්ණ, මි.මී. 35 × 45', 'ඡායාරූපය මත කිසිවක් ලියන්න එපා'],
      ['Using an old or black-and-white photo', 'Stapling through the face'], '(1)', free=True),
]
fields += name_cage('', '1', 'name-local', (707, 793), (797, 855), (859, 888), 'si')
fields += name_cage('english-', '2', 'name-english', (936, 1021), (1026, 1083), (1088, 1117), 'en')
fields += name_cage('card-', '3', 'name-card', (1188, 1274), (1278, 1336), (1340, 1369), 'card-en',
                    extra_cond='Only if you want a different name on the NIC (bring documents that prove it)', ask_=CARD_NAME_ASK)
for fd in fields:
    if fd['id'] == 'card-family-name':
        fd['whatToWrite'] = 'Only if the name on your NIC should differ from cage 1: write the family name you want on the card. Bring documents that prove the name.'
        fd['whatToWriteSi'] = 'හැඳුනුම්පතේ නම 1 කොටුවේ නමට වඩා වෙනස් විය යුතු නම් පමණක්, කාඩ්පතේ අවශ්‍ය පෙළපත් නාමය ලියන්න. එය සනාථ කරන ලියකියවිලි රැගෙන එන්න.'
        fd['officialInstruction'] = '(9 iii)'
    if fd['id'] in ('card-name', 'card-surname'):
        fd['officialInstruction'] = '(9 iii)'
    if fd['id'].startswith('english-'):
        fd['officialInstruction'] = '(9 ii)'
        fd['rules'].append('Same name as cage 1, in English')
        fd['rulesSi'].append('1 කොටුවේ නමම ඉංග්‍රීසියෙන්')
    for fid, ex in (('english-name', 'ASHAN BANDARA'), ('english-surname', 'PERERA'), ('card-name', ''), ('card-surname', '')):
        if fd['id'] == fid: fd['example'] = ex

# ---- page 2 ----
fields += [
    f('sex', '4', 'personal', 1, box(400, 36, 630, 71), 'Sex: Female / Male', 'Sex', 'ස්ත්‍රී/පුරුෂ භාවය', 'checkbox', 'always',
      'Tick Female or Male.', 'ස්ත්‍රී හෝ පුරුෂ ලකුණු කරන්න.', '✓', [TICK], [TICK_SI], ['Ticking both'], exampleBox=box(597, 39, 625, 68),
      options=[('Female', box(404, 39, 432, 68), 'Tick if you are female, as on your birth certificate.'),
               ('Male', box(597, 39, 625, 68), 'Tick if you are male, as on your birth certificate.')]),
    f('civil-status', '5', 'personal', 1, box(388, 95, 942, 130), 'Civil Status', 'Civil status', 'සිවිල් තත්ත්වය', 'checkbox', 'always',
      'Tick the box that describes you today.', 'ඔබේ වත්මන් තත්ත්වයට ගැළපෙන කොටුව ලකුණු කරන්න.', '✓', [TICK], [TICK_SI], ['Ticking more than one box'], exampleBox=box(585, 98, 614, 127),
      options=[('Married', box(392, 98, 421, 127), 'You are legally married now. A married woman who wants her husband\'s name on the card brings the marriage certificate.'),
               ('Single', box(585, 98, 614, 127), 'You have never been married. Most first-time applicants (age 15-16) tick this.'),
               ('Widowed', box(719, 98, 747, 127), 'Your husband or wife has died and you have not remarried.'),
               ('Divorced', box(909, 98, 938, 127), 'Your marriage was legally dissolved.')]),
    f('profession', '6', 'personal', 1, box(348, 164, 957, 193), 'Profession/Occupation/Designation', 'Job or profession', 'වෘත්තිය හෝ රැකියාව', 'occupation', 'optional',
      'Write your job. Students write STUDENT. If you want a profession shown, attach a certificate that proves it (not older than 6 months).',
      'ඔබේ රැකියාව ලියන්න. සිසුන් STUDENT ලෙස ලියන්න. වෘත්තියක් සඳහන් කිරීමට අවශ්‍ය නම් එය සනාථ කරන සහතිකයක් (මාස 6කට වඩා පැරණි නොවූ) අමුණන්න.',
      'STUDENT', [CAPS], [CAPS_SI], ['Claiming a profession without a recent certificate'], '(9 iv)', free=True),
    f('date-of-birth', '7.1', 'birth', 1, box(101, 279, 329, 308), 'Date of Birth', 'Date of birth', 'උපන් දිනය', 'date', 'always',
      'Write your date of birth as year, month, day, one digit per box, exactly as on your birth certificate.', 'ඔබේ උප්පැන්න සහතිකයේ ඇති පරිදි උපන් දිනය වර්ෂය, මාසය, දිනය ලෙස එක් කොටුවකට එක් ඉලක්කමක් බැගින් ලියන්න.',
      '19960412', [DATE, AS_BC], [DATE_SI, AS_BC_SI], ['Writing day first, as on other forms', 'Writing a two-digit year'], '(9 v)', mustMatch=[(BC, 'dateOfBirth')]),
    f('birth-certificate-number', '7.2', 'birth', 1, box(415, 280, 958, 306), 'Birth Certificate No', 'Birth certificate number', 'උප්පැන්න සහතික අංකය', 'number', 'always',
      'Copy the number of your birth certificate (the entry number printed at the top).', 'ඔබේ උප්පැන්න සහතිකයේ අංකය (ඉහළ මුද්‍රිත ඇතුළත් කිරීමේ අංකය) පිටපත් කරන්න.',
      '1234', [ONE], [ONE_SI], ['Writing your NIC or school index number'], '(9 v)'),
    f('place-of-birth', '7.3', 'birth', 1, box(358, 327, 959, 356), 'Place of Birth', 'Place of birth', 'උපන් ස්ථානය', 'place', 'always',
      'Write the place of birth exactly as on your birth certificate.', 'උප්පැන්න සහතිකයේ ඇති පරිදි උපන් ස්ථානය ලියන්න.',
      'COLOMBO', [CAPS, ONE, AS_BC], [CAPS_SI, ONE_SI, AS_BC_SI], ['Writing your current town instead'], '(9 v)'),
    f('birth-division', '7.4', 'birth', 1, box(358, 375, 959, 403), 'Division', 'Registration division of your birth', 'උපත ලියාපදිංචි කොට්ඨාසය', 'place', 'always',
      'Write the registrar\'s division shown on your birth certificate.', 'උප්පැන්න සහතිකයේ ඇති රෙජිස්ට්‍රාර් කොට්ඨාසය ලියන්න.',
      'COLOMBO', [CAPS, ONE, AS_BC], [CAPS_SI, ONE_SI, AS_BC_SI], ['Writing your current DS division'], '(9 v)'),
    f('birth-district', '7.5', 'birth', 1, box(358, 422, 959, 451), 'District', 'District of birth', 'උපන් දිස්ත්‍රික්කය', 'district', 'always',
      'Write the district shown on your birth certificate.', 'උප්පැන්න සහතිකයේ ඇති දිස්ත්‍රික්කය ලියන්න.',
      'COLOMBO', [CAPS, ONE, AS_BC], [CAPS_SI, ONE_SI, AS_BC_SI], ['Writing the district where you live now'], '(9 v)'),
    f('country-of-birth', '7.6', 'abroad', 1, box(358, 551, 959, 579), 'Country of Birth', 'Country of birth', 'උපන් රට', 'country', 'conditional',
      'Only if you were born outside Sri Lanka: write the country.', 'ශ්‍රී ලංකාවෙන් පිටත උපන්නේ නම් පමණක් රට ලියන්න.',
      '', [CAPS, ONE], [CAPS_SI, ONE_SI], [], '(9 v)', condition='Only if you were born outside Sri Lanka', ask=ABROAD_ASK),
    f('city-of-birth', '7.7', 'abroad', 1, box(358, 598, 959, 627), 'City', 'City of birth', 'උපන් නගරය', 'place', 'conditional',
      'Only if you were born outside Sri Lanka: write the city.', 'ශ්‍රී ලංකාවෙන් පිටත උපන්නේ නම් පමණක් නගරය ලියන්න.',
      '', [CAPS, ONE], [CAPS_SI, ONE_SI], [], '(9 v)', condition='Only if you were born outside Sri Lanka', ask=ABROAD_ASK),
    f('citizenship-certificate-number', '7.8', 'abroad', 1, box(358, 646, 959, 675), 'Certificate No.', 'Citizenship certificate number (born abroad)', 'පුරවැසි සහතික අංකය', 'number', 'conditional',
      'Only if you were born abroad: write the number of the citizenship registration certificate issued under section 5(2) of the Citizenship Act.',
      'විදේශයක උපන්නේ නම් පමණක්: පුරවැසි පනතේ 5(2) වගන්තිය යටතේ නිකුත් කළ පුරවැසි සහතිකයේ අංකය ලියන්න.',
      '', [ONE], [ONE_SI], ['Writing a passport number instead'], '(9 v)', condition='Only if you were born outside Sri Lanka', ask=ABROAD_ASK),
    f('house', '8.1', 'address', 1, box(358, 746, 959, 775), 'Name or number of the House', 'House number or name', 'නිවසේ නම හෝ අංකය', 'address', 'always',
      'Write your permanent home number or name.', 'ඔබේ ස්ථිර නිවසේ අංකය හෝ නම ලියන්න.', '12', [CAPS, ONE], [CAPS_SI, ONE_SI], ['Writing the whole address in this row'], '(9 vi)'),
    f('building', '8.1', 'address', 1, box(358, 794, 959, 851), 'Name of Condominium, flat, scheme, quarters, estate or any other buildings', 'Building, flat, scheme or estate', 'නිවාස සංකීර්ණය, නිවාස යෝජනා ක්‍රමය හෝ වත්ත', 'address', 'optional',
      'Only if you live in a flat, housing scheme, quarters or estate: write its name. Otherwise leave it blank.', 'මහල් නිවාස, නිවාස යෝජනා ක්‍රමය, නිල නිවාස හෝ වත්තක පදිංචි නම් පමණක් එහි නම ලියන්න.',
      '', [CAPS, ONE], [CAPS_SI, ONE_SI], [], '(9 vi)', rows=2),
    f('road', '8.1', 'address', 1, box(358, 898, 959, 927), 'Road/Street/Lane/Place/Garden', 'Road or street', 'පාර හෝ වීදිය', 'address', 'always',
      'Write the road, street or lane.', 'පාර, වීදිය හෝ පටුමග ලියන්න.', 'TEMPLE ROAD', [CAPS, ONE, GAP], [CAPS_SI, ONE_SI, GAP_SI], [], '(9 vi)'),
    f('village', '8.1', 'address', 1, box(358, 970, 959, 998), 'Village/City', 'Village or town', 'ගම හෝ නගරය', 'address', 'always',
      'Write your village or town.', 'ඔබේ ගම හෝ නගරය ලියන්න.', 'MAHARAGAMA', [CAPS, ONE], [CAPS_SI, ONE_SI], [], '(9 vi)'),
    f('postal-code', '8.1', 'address', 1, box(358, 1003, 959, 1032), 'Postal Code', 'Postal code', 'තැපැල් කේතය', 'postal_code', 'optional',
      'Write the postal code of your area if you know it.', 'දන්නේ නම් ඔබේ ප්‍රදේශයේ තැපැල් කේතය ලියන්න.', '10280', [ONE], [ONE_SI], [], '(9 vi)'),
    f('postal-address', '8.2', 'postal', 1, box(358, 1084, 959, 1370), 'Postal Address', 'Postal address (if different)', 'තැපැල් ලිපිනය (වෙනස් නම්)', 'address', 'conditional',
      'Only if you get post at another address: fill the same rows as 8.1 (house, building, road, village, postal code) for that address.',
      'වෙනත් ලිපිනයකට තැපැල් ලැබෙන්නේ නම් පමණක්: එම ලිපිනය සඳහා 8.1 හි පේළි (නිවස, ගොඩනැගිල්ල, පාර, ගම, තැපැල් කේතය) පුරවන්න.',
      '', [CAPS, ONE], [CAPS_SI, ONE_SI], ['Copying the permanent address again'], '(9 vi)', condition='Only if your postal address differs from 8.1', ask=POSTAL_ASK, free=True),
]
# ---- page 3 ----
fields += [
    f('citizenship-cert-number', '9.1', 'citizenship', 2, box(501, 82, 958, 111), 'Certificate Number', 'Citizenship / dual citizenship certificate number', 'පුරවැසි / ද්විත්ව පුරවැසි සහතික අංකය', 'number', 'conditional',
      'Only for dual citizens or citizens by registration: write the certificate number, and strike off "Citizenship" or "Dual Citizenship" in the heading, whichever does not apply.',
      'ද්විත්ව පුරවැසියන් හෝ ලියාපදිංචියෙන් පුරවැසිභාවය ලැබූවන් පමණි: සහතික අංකය ලියා, ශීර්ෂයේ අදාළ නොවන කොටස කපා හරින්න.',
      '', [ONE], [ONE_SI], ['Filling this when you are a citizen by descent'], '(9 vii)', condition='Only if you hold dual citizenship or citizenship by registration', ask=DUAL_ASK),
    f('citizenship-cert-date', '9.2', 'citizenship', 2, box(686, 116, 915, 143), 'Date of issue of Certificate', 'Date the certificate was issued', 'සහතිකය නිකුත් කළ දිනය', 'date', 'conditional',
      'Write the issue date of that certificate, year-month-day, one digit per box.', 'එම සහතිකය නිකුත් කළ දිනය වර්ෂය-මාසය-දිනය ලෙස ලියන්න.',
      '', [DATE], [DATE_SI], [], '(9 vii)', condition='Only if you hold dual citizenship or citizenship by registration', ask=DUAL_ASK),
    f('purpose', '10', 'duplicate', 2, box(445, 280, 950, 392), 'Purpose of application (Mark ✓ in the relevant cage)', 'Why you need a new card', 'නව කාඩ්පතක් අවශ්‍ය හේතුව', 'checkbox', 'conditional',
      'Only if this is not your first NIC: tick the reason.', 'මෙය ඔබේ පළමු හැඳුනුම්පත නොවේ නම් පමණක් හේතුව ලකුණු කරන්න.', '✓', [TICK], [TICK_SI], ['Ticking a box on a first-time application'], '(9 viii)',
      condition='Only for a duplicate, changed or renewed NIC', exampleBox=box(454, 286, 482, 316), ask=DUP_ASK,
      options=[('10.1 Lost', box(454, 286, 482, 316), 'Your NIC was lost. Attach the police report, which must show your NIC number (or say "cannot remember the number"). Fill 10.5 to 10.7.'),
               ('10.2 Changes', box(915, 287, 944, 316), 'You need a detail on the card changed, for example your name after marriage. Bring the proof, such as a marriage certificate.'),
               ('10.3 Renew validity', box(454, 358, 482, 387), 'Your card\'s validity period is ending and you need it renewed.'),
               ('10.4 Damaged', box(915, 358, 944, 387), 'Your card is damaged, defaced or hard to read. Hand over the old card.')]),
    f('previous-nic-number', '10.5', 'duplicate', 2, box(611, 423, 954, 452), 'Lost or last obtained Identity Card Number', 'Your old NIC number', 'පැරණි හැඳුනුම්පත් අංකය', 'nic', 'conditional',
      'Write the number of your lost or last NIC, one character per box.', 'නැතිවූ හෝ අවසන් වරට ලබාගත් හැඳුනුම්පතේ අංකය ලියන්න.',
      '199610312345', [ONE, 'Same number as in the police report'], [ONE_SI, 'පොලිස් වාර්තාවේ ඇති අංකයම'], ['Mixing up the old (9 digits + V) and new (12 digits) number'], '(9 viii)',
      condition='Only for a duplicate, changed or renewed NIC', ask=DUP_ASK),
    f('previous-nic-date', '10.6', 'duplicate', 2, box(625, 471, 854, 500), 'Date of the issue of the Identity Card', 'Date your old NIC was issued', 'පැරණි හැඳුනුම්පත නිකුත් කළ දිනය', 'date', 'conditional',
      'Write the issue date printed on your old card, year-month-day.', 'පැරණි කාඩ්පතේ ඇති නිකුත් කළ දිනය වර්ෂය-මාසය-දිනය ලෙස ලියන්න.',
      '20120615', [DATE], [DATE_SI], [], '(9 viii)', condition='Only for a duplicate, changed or renewed NIC', ask=DUP_ASK),
    f('police-station', '10.7', 'duplicate', 2, box(353, 582, 954, 639), 'Name of the Police Station', 'Police station of the report', 'පොලිස් ස්ථානයේ නම', 'place', 'conditional',
      'Only if your NIC was lost: write the police station that gave you the report.', 'හැඳුනුම්පත නැතිවූයේ නම් පමණක්: වාර්තාව ලබාදුන් පොලිස් ස්ථානය ලියන්න.',
      'MAHARAGAMA', [CAPS, ONE], [CAPS_SI, ONE_SI], [], '(9 viii)', condition='Only if your NIC was lost', rows=2, ask=LOST_ASK),
    f('police-report-date', '10.7', 'duplicate', 2, box(605, 648, 834, 676), 'Date of the issue of the Police report', 'Date of the police report', 'පොලිස් වාර්තාව නිකුත් කළ දිනය', 'date', 'conditional',
      'Write the date on the police report, year-month-day.', 'පොලිස් වාර්තාවේ දිනය වර්ෂය-මාසය-දිනය ලෙස ලියන්න.',
      '20261201', [DATE], [DATE_SI], [], '(9 viii)', condition='Only if your NIC was lost', ask=LOST_ASK),
    f('phone-residence', '11.1', 'contact', 2, box(265, 773, 552, 802), 'Telephone No: Residence', 'Home phone', 'නිවසේ දුරකථන අංකය', 'phone', 'optional',
      'Write a landline number, if you have one.', 'නිවසේ දුරකථනයක් ඇත්නම් එහි අංකය ලියන්න.', '0112345678', [ONE], [ONE_SI], [], '(9 ix)'),
    f('phone-mobile', '11.1', 'contact', 2, box(613, 773, 899, 802), 'Telephone No: Mobile', 'Mobile number', 'ජංගම දුරකථන අංකය', 'phone', 'always',
      'Write a mobile number where the department can reach you about your application.', 'ඔබේ අයදුම්පත ගැන දෙපාර්තමේන්තුවට ඔබව සම්බන්ධ කරගත හැකි ජංගම දුරකථන අංකයක් ලියන්න.',
      '0771234567', [ONE, '10 digits starting with 0'], [ONE_SI, '0 න් ආරම්භ වන ඉලක්කම් 10'], ['Leaving out a digit'], '(9 ix)'),
    f('email', '11.2', 'contact', 2, box(203, 840, 951, 868), 'E-mail', 'Email address', 'විද්‍යුත් තැපැල් ලිපිනය', 'email', 'optional',
      'Write your email address, if you have one.', 'විද්‍යුත් තැපැල් ලිපිනයක් ඇත්නම් එය ලියන්න.', 'ab.perera@example.com', [], [], ['Missing the @ sign'], '(9 ix)', free=True),
    f('photo-scan', None, 'photos', 2, box(211, 910, 354, 1077), 'Affix the Photograph for scanning here', 'Photo for scanning', 'පරිලෝකනය සඳහා ඡායාරූපය', 'text', 'always',
      'Paste the second copy of your photo here. Do not write or stamp on it: it is scanned for the card.', 'ඔබේ ඡායාරූපයේ දෙවන පිටපත මෙහි අලවන්න. එය කාඩ්පත සඳහා පරිලෝකනය කරන නිසා එය මත ලියන්න හෝ මුද්‍රා තබන්න එපා.',
      '', ['Nothing written or stamped on it'], ['ඒ මත කිසිවක් ලියන්න හෝ මුද්‍රා තබන්න එපා'], ['Letting the officer stamp this photo'], '(1)', free=True),
    f('photo-certified', None, 'photos', 2, box(611, 910, 754, 1077), 'Affix the Photograph Here', 'Photo the certifying officer signs', 'සහතික කරන නිලධාරියා අත්සන් කරන ඡායාරූපය', 'text', 'always',
      'Paste the other copy of your photo here. The certifying officer (usually your Grama Niladhari) signs and stamps across it.',
      'ඡායාරූපයේ අනෙක් පිටපත මෙහි අලවන්න. සහතික කරන නිලධාරියා (සාමාන්‍යයෙන් ග්‍රාම නිලධාරී) ඒ හරහා අත්සන් කර මුද්‍රා තබයි.',
      '', ['Same photo as the other one'], ['අනෙක් ඡායාරූපයම'], ['Signing across the photo yourself'], free=True),
]
# ---- page 4 ----
fields += [
    f('declaration-nic-handover', None, 'declaration', 3, box(118, 440, 960, 478), 'I hereby hand over the Identity Card bearing number…/Police report obtained in lieu of the lost Identity Card bearing number… [Strike off whichever is inapplicable]',
      'Old NIC or police report you hand over', 'භාර දෙන පැරණි හැඳුනුම්පත හෝ පොලිස් වාර්තාව', 'nic', 'conditional',
      'Only if this is not your first NIC: write your old NIC number in the right place and strike off the part that does not apply (card or police report).',
      'පළමු හැඳුනුම්පත නොවේ නම් පමණක්: පැරණි හැඳුනුම්පත් අංකය අදාළ තැන ලියා අදාළ නොවන කොටස කපා හරින්න.',
      '199610312345', ['Strike off the part that does not apply'], ['අදාළ නොවන කොටස කපා හරින්න'], ['Leaving both parts in place'], condition='Only for a duplicate, changed or renewed NIC', ask=DUP_ASK, free=True),
    f('declaration-previous-application', None, 'declaration', 3, box(118, 482, 830, 505), 'I declare that I have/have not made any other application previous to this application (strike off whichever is inapplicable)',
      'Have you applied before?', 'පෙර අයදුම් කළාද?', 'text', 'always',
      'Strike off "have" or "have not", so the sentence is true for you.', '"කළ" හෝ "නොකළ" යන්නෙන් අදාළ නොවන එක කපා හරින්න.',
      '', ['Strike off one word only'], ['එක් වචනයක් පමණක් කපා හරින්න'], ['Leaving both words'], free=True,
      ask=dict(id='applied-before', question='Have you applied for an NIC before?', options=[
          dict(value='no', label='No', whatToWrite='Strike off the word "have" so it reads "have not made any other application".'),
          dict(value='yes', label='Yes', whatToWrite='Strike off the words "have not" so it reads "have made any other application".')])),
    f('declaration-date', None, 'declaration', 3, box(120, 652, 350, 680), 'Date', 'Date you sign', 'අත්සන් කරන දිනය', 'date', 'always',
      "Write today's date, year-month-day, one digit per box.", 'අද දිනය වර්ෂය-මාසය-දිනය ලෙස ලියන්න.', '20261208', [DATE], [DATE_SI], ['Writing day first'], ),
    f('signature', None, 'declaration', 3, box(710, 609, 963, 758), 'Signature or left thumb impression of the applicant', 'Your signature or left thumbprint', 'ඔබේ අත්සන හෝ වම් මාපටැඟිලි සලකුණ', 'signature', 'always',
      'Sign (or put your left thumbprint) inside the cage, in front of the certifying officer. Do not touch the border.', 'සහතික කරන නිලධාරියා ඉදිරියේ කොටුව තුළ අත්සන් කරන්න (හෝ වම් මාපටැඟිලි සලකුණ තබන්න). මායිම ස්පර්ශ නොකරන්න.',
      'A.B.Perera', ['Signature must not touch the border', 'Sign in front of the certifying officer'], ['අත්සන මායිම ස්පර්ශ නොකළ යුතුය', 'සහතික කරන නිලධාරියා ඉදිරියේ අත්සන් කරන්න'],
      ['Signing at home before meeting the officer', 'Signature crossing the border'], '(7)', mustMatch=[(FORM, 'applicantSignature')]),
]
# ---- page 5 ----
fields += [
    f('receipt-number', None, 'payment', 4, box(478, 56, 963, 85), 'Number of the receipt or the certificate', 'Fee receipt number', 'ගාස්තු කුවිතාන්සි අංකය', 'number', 'conditional',
      'If you paid a fee (for a duplicate or changed card), copy the receipt number, one character per box. First-time applicants usually pay nothing.',
      'ගාස්තුවක් ගෙව්වේ නම් (අනු පිටපත හෝ වෙනස් කළ කාඩ්පතක් සඳහා) කුවිතාන්සි අංකය ලියන්න. පළමු වරට අයදුම් කරන්නන් සාමාන්‍යයෙන් ගෙවන්නේ නැත.',
      '', [ONE], [ONE_SI], ['Writing the amount instead of the receipt number'], '(5)', condition='Only if you paid a fee', ask=DUP_ASK),
    f('receipt', None, 'payment', 4, box(81, 149, 963, 611), 'Affix stamps/Certificate/Receipt here', 'Paste the receipt or stamps', 'කුවිතාන්සිය හෝ මුද්දර අලවන්න', 'text', 'conditional',
      'Paste the fee receipt (or the stamps, if you paid in stamps) inside this box.', 'ගාස්තු කුවිතාන්සිය (මුද්දරවලින් ගෙව්වේ නම් මුද්දර) මෙම කොටුව තුළ අලවන්න.',
      '', ['Paste inside the box'], ['කොටුව තුළ අලවන්න'], ['Stapling the receipt to another page'], '(5)', condition='Only if you paid a fee', ask=DUP_ASK, free=True),
]

sections = [
    section('location', 'Where you live, and your photo', 'පදිංචිය සහ ඡායාරූපය', 0, box(70, 327, 952, 500)),
    section('name-local', 'Cage 1: name in Sinhala or Tamil', '1 කොටුව: සිංහලෙන් හෝ දෙමළෙන් නම', 0, box(70, 705, 968, 890)),
    section('name-english', 'Cage 2: name in English', '2 කොටුව: ඉංග්‍රීසියෙන් නම', 0, box(70, 934, 968, 1119)),
    section('name-card', 'Cage 3: a different name for the card', '3 කොටුව: කාඩ්පතට වෙනත් නමක්', 0, box(70, 1186, 968, 1371)),
    section('personal', 'Sex, civil status and job', 'ස්ත්‍රී/පුරුෂ භාවය, සිවිල් තත්ත්වය සහ රැකියාව', 1, box(70, 30, 960, 200)),
    section('birth', 'Birth details', 'උපත් විස්තර', 1, box(70, 248, 962, 455)),
    section('abroad', 'Only if born outside Sri Lanka', 'විදේශයක උපන්නේ නම් පමණි', 1, box(70, 455, 962, 678)),
    section('address', 'Permanent address', 'ස්ථිර ලිපිනය', 1, box(70, 695, 962, 1035)),
    section('postal', 'Postal address, if different', 'තැපැල් ලිපිනය (වෙනස් නම්)', 1, box(70, 1050, 962, 1372)),
    section('citizenship', 'Only for dual citizens / citizens by registration', 'ද්විත්ව / ලියාපදිංචි පුරවැසියන්ට පමණි', 2, box(70, 20, 962, 146)),
    section('duplicate', 'Only for a lost, damaged, changed or renewed NIC', 'නැතිවූ, හානිවූ, වෙනස් කළ හෝ අලුත් කරන හැඳුනුම්පත සඳහා පමණි', 2, box(70, 170, 962, 695)),
    section('contact', 'Contact details', 'සම්බන්ධතා විස්තර', 2, box(70, 715, 962, 875)),
    section('photos', 'Photographs', 'ඡායාරූප', 2, box(200, 900, 860, 1110)),
    section('declaration', 'Declaration and signature', 'ප්‍රකාශය සහ අත්සන', 3, box(70, 340, 968, 765)),
    section('payment', 'Fee receipt', 'ගාස්තු කුවිතාන්සිය', 4, box(75, 25, 968, 615)),
]

write(os.path.join(sys.argv[1], 'drp1.json'),
    id='drp1', title='Form D.R.P/1,7,8 (Form "B"): Application for a National Identity Card',
    titleSi='ජා.හැ.ප. 1,7,8 ("ආ" ආකෘතිය): ජාතික හැඳුනුම්පතක් සඳහා ඉල්ලුම් පත්‍රය',
    titleTa='ஆ.ப.தி. 1,7,8 ("ஆ" படிவம்): தேசிய அடையாள அட்டைக்கான விண்ணப்பம்',
    serviceIds=['nic-first-time', 'nic-replacement', 'nic-amendment'], file='/forms/drp1.pdf', cellPitch=28.6,
    source=dict(url='https://drp.gov.lk/en/assets/formats/application.pdf', retrievedAt='2026-12-08'),
    pages=[dict(index=i, widthPt=595.2756, heightPt=841.8898) for i in range(5)],
    sections=sections, fields=fields)
