# Authors src/data/forms/k35a.json from boxes measured on a 1000x1414 px render of each page.
import json, sys

H = 1414.0
def box(x0, y0, x1, y1):
    return [round(y0 / H * 1000, 1), round(x0 / 10 * 10 / 1, 1), round(y1 / H * 1000, 1), round(x1, 1)]

BC = 'req-passport-birth-cert'
NIC = 'req-passport-nic'

CAPS = 'Use BLOCK CAPITALS'
CAPS_SI = 'ඉංග්‍රීසි කැපිටල් අකුරෙන් ලියන්න'
ONE = 'One letter in each box'
ONE_SI = 'එක් කොටුවකට එක් අකුරක් පමණි'
GAP = 'Leave one box empty between words'
GAP_SI = 'වචන දෙකක් අතර එක් කොටුවක් හිස්ව තබන්න'
TICK = 'Tick (✓) only one cage'
TICK_SI = 'එක් කොටුවක් පමණක් (✓) ලකුණු කරන්න'
INK = 'Write in English with a dark pen'
INK_SI = 'තද පාට පෑනෙන් ඉංග්‍රීසියෙන් ලියන්න'

sections = [
    dict(id='service', title='Service and travel document', titleSi='සේවාව සහ ගමන් ලේඛනය', page=0, box=box(40, 452, 945, 600)),
    dict(id='identity', title='Your NIC and name', titleSi='ජාතික හැඳුනුම්පත සහ නම', page=0, box=box(40, 600, 945, 775)),
    dict(id='address', title='Your address', titleSi='ලිපිනය', page=0, box=box(40, 775, 945, 880)),
    dict(id='birth', title='Birth details', titleSi='උපත් විස්තර', page=0, box=box(40, 880, 945, 1055)),
    dict(id='contact', title='Job, citizenship and contact', titleSi='රැකියාව, පුරවැසිභාවය සහ සම්බන්ධතා', page=0, box=box(40, 1060, 945, 1275)),
    dict(id='dual', title='Only for dual citizens', titleSi='ද්විත්ව පුරවැසියන්ට පමණි', page=1, box=box(68, 45, 945, 180)),
    dict(id='child', title='Only for a child under 16', titleSi='වයස 16ට අඩු දරුවෙකු සඳහා පමණි', page=1, box=box(68, 190, 945, 295)),
    dict(id='sign', title='Signature and declaration', titleSi='අත්සන සහ ප්‍රකාශය', page=1, box=box(40, 300, 960, 785)),
]

def f(id, number, section, page, b, official, label, labelSi, kind, required, what, whatSi, example, rules, rulesSi, mistakes, instr=None, condition=None, mustMatch=None, exampleBox=None, parts=None, rows=None, free=None):
    d = dict(id=id, number=number, sectionId=section, page=page, box=b, officialLabel=official, label=label, labelSi=labelSi,
             kind=kind, required=required, whatToWrite=what, whatToWriteSi=whatSi, example=example, rules=rules, rulesSi=rulesSi,
             commonMistakes=mistakes)
    if condition: d['condition'] = condition
    if exampleBox: d['exampleParts'] = [dict(box=exampleBox, text=example)]
    if parts: d['exampleParts'] = [dict(box=pb, text=pt) for pb, pt in parts]
    if rows: d['rows'] = rows
    if free or kind in ('signature', 'checkbox'): d['freeText'] = True
    if instr: d['officialInstruction'] = instr
    if mustMatch: d['mustMatch'] = [dict(requirementId=r, fieldKey=k) for r, k in mustMatch]
    return d

fields = [
    f('type-of-service', '1', 'service', 0, box(318, 455, 646, 489), 'Type of Service', 'Normal or one-day service', 'සාමාන්‍ය හෝ එක් දින සේවාව', 'checkbox', 'always',
      'Tick Normal for the standard service, or One Day if you will pay for same-day service.', 'සාමාන්‍ය සේවාව සඳහා Normal ද, එදිනම සේවාව සඳහා One Day ද ලකුණු කරන්න.',
      '✓', [TICK], [TICK_SI], ['Ticking both cages', 'Writing "Normal" instead of ticking'], '(1)', exampleBox=box(423, 459, 450, 486)),
    f('travel-document-type', '2', 'service', 0, box(318, 498, 938, 534), 'Type of Travel Document', 'Type of travel document', 'ගමන් ලේඛන වර්ගය', 'checkbox', 'always',
      'For an ordinary passport valid for all countries, tick All Countries.', 'සියලු රටවල් සඳහා වලංගු සාමාන්‍ය ගමන් බලපත්‍රයක් සඳහා All Countries ලකුණු කරන්න.',
      '✓', [TICK], [TICK_SI], ['Ticking Emergency or Identity Certificate by mistake'], '(2)', exampleBox=box(423, 503, 450, 530)),
    f('present-travel-document', '3', 'service', 0, box(77, 566, 350, 596), 'Present Travel Document No. (If any)', 'Your previous passport number', 'පෙර ගමන් බලපත්‍ර අංකය', 'passport_number', 'optional',
      'First-time applicants leave this blank. If you had a passport before, write its number.', 'පළමු වරට අයදුම් කරන්නන් මෙය හිස්ව තබන්න. පෙර ගමන් බලපත්‍රයක් තිබුණේ නම් එහි අංකය ලියන්න.',
      '', [ONE], [ONE_SI], ['Writing your NIC number here'], '(3)'),
    f('nmrp-number', '4', 'service', 0, box(657, 566, 938, 596), 'NMRP No. (If any)', 'Non-machine-readable passport number', 'යන්ත්‍ර කියවිය නොහැකි ගමන් බලපත්‍ර අංකය', 'passport_number', 'optional',
      'Only if you arrived in Sri Lanka on a non-machine-readable passport. Most people leave it blank.', 'යන්ත්‍ර කියවිය නොහැකි ගමන් බලපත්‍රයකින් ශ්‍රී ලංකාවට පැමිණියේ නම් පමණි. බොහෝ දෙනා මෙය හිස්ව තබයි.',
      '', [ONE], [ONE_SI], [], '(4)'),
    f('nic-number', '5', 'identity', 0, box(325, 607, 659, 636), 'National Identity Card No.', 'Your NIC number', 'ඔබේ ජාතික හැඳුනුම්පත් අංකය', 'nic', 'always',
      'Copy your NIC number exactly, one character per box.', 'ඔබේ හැඳුනුම්පත් අංකය එක් කොටුවකට එක් අක්ෂරයක් ලෙස නිවැරදිව පිටපත් කරන්න.',
      '199610312345', [ONE, 'Must match your NIC card exactly'], [ONE_SI, 'ඔබේ හැඳුනුම්පතට හරියටම ගැළපිය යුතුය'],
      ['Mixing up the old (9 digits + V) and new (12 digits) number', 'Skipping a digit'], '(5)', mustMatch=[(NIC, 'identificationNumber')]),
    f('surname', '6', 'identity', 0, box(325, 646, 937, 700), 'Surname', 'Surname (family name)', 'වාසගම', 'surname', 'always',
      'Write your surname (family name). If you use your spouse\'s name after marriage, write that name as well and bring the marriage certificate.',
      'ඔබේ වාසගම ලියන්න. විවාහයෙන් පසු සහකරුගේ නම භාවිත කරන්නේ නම් එයද ලියා විවාහ සහතිකය රැගෙන එන්න.',
      'PERERA', [CAPS, ONE, GAP], [CAPS_SI, ONE_SI, GAP_SI],
      ['Writing in small letters', 'Putting your given names here', 'No empty box between two names'], '(6)', mustMatch=[(BC, 'fullName')], rows=2),
    f('other-names', '7', 'identity', 0, box(325, 716, 937, 771), 'Other Names', 'Other names', 'අනෙකුත් නම්', 'other_names', 'always',
      'Write the rest of your full name, exactly as in column 2 of your birth certificate.', 'ඔබේ උප්පැන්න සහතිකයේ 2 වන තීරුවේ ඇති පරිදි ඔබේ සම්පූර්ණ නමේ ඉතිරි කොටස ලියන්න.',
      'ASHAN BANDARA', [CAPS, ONE, GAP, 'Must match column 2 of your birth certificate'], [CAPS_SI, ONE_SI, GAP_SI, 'උප්පැන්න සහතිකයේ 2 වන තීරුවට ගැළපිය යුතුය'],
      ['Using initials instead of full names', 'Spelling that differs from the birth certificate'], '(7)', mustMatch=[(BC, 'fullName')], rows=2),
    f('permanent-address', '8', 'address', 0, box(325, 778, 937, 835), 'Permanent Address', 'Permanent address in Sri Lanka', 'ශ්‍රී ලංකාවේ ස්ථිර ලිපිනය', 'address', 'always',
      'Write your home address in Sri Lanka.', 'ශ්‍රී ලංකාවේ ඔබේ නිවසේ ලිපිනය ලියන්න.',
      '12 TEMPLE ROAD MAHARAGAMA', [CAPS, ONE, GAP], [CAPS_SI, ONE_SI, GAP_SI], ['Writing an overseas address'], '(8)', rows=2),
    f('district', '8.1', 'address', 0, box(325, 846, 659, 876), 'District', 'District', 'දිස්ත්‍රික්කය', 'district', 'always',
      'Write the district where your home is.', 'ඔබේ නිවස පිහිටි දිස්ත්‍රික්කය ලියන්න.',
      'COLOMBO', [CAPS, ONE], [CAPS_SI, ONE_SI], ['Writing the divisional secretariat instead of the district'], '(8.1)'),
    f('date-of-birth', '9', 'birth', 0, box(318, 885, 830, 917), 'Date of Birth', 'Date of birth', 'උපන් දිනය', 'date', 'always',
      'Write the day, month and year exactly as on your birth certificate.', 'ඔබේ උප්පැන්න සහතිකයේ ඇති පරිදි දිනය, මාසය සහ වර්ෂය ලියන්න.',
      '12 / 04 / 1996', ['Day, then month, then year', 'Must match your birth certificate'], ['දිනය, ඉන්පසු මාසය, ඉන්පසු වර්ෂය', 'උප්පැන්න සහතිකයට ගැළපිය යුතුය'],
      ['Swapping the day and the month', 'Writing a two-digit year'], '(9)', mustMatch=[(BC, 'dateOfBirth')], parts=[(box(378, 887, 436, 915), '12'), (box(558, 887, 614, 915), '04'), (box(714, 887, 826, 915), '1996')]),
    f('birth-certificate', '10', 'birth', 0, box(318, 933, 938, 965), 'Birth Certificate No. / District', 'Birth certificate number and district', 'උප්පැන්න සහතික අංකය සහ දිස්ත්‍රික්කය', 'number', 'always',
      'Write the birth certificate number, then the district printed on it.', 'උප්පැන්න සහතික අංකය සහ එහි සඳහන් දිස්ත්‍රික්කය ලියන්න.',
      '1234 · COLOMBO', [CAPS, ONE], [CAPS_SI, ONE_SI], ['Writing your NIC number here', 'Leaving out the district'], '(10)', parts=[(box(359, 935, 470, 963), '1234'), (box(600, 935, 937, 963), 'COLOMBO')]),
    f('place-of-birth', '11', 'birth', 0, box(325, 978, 937, 1007), 'Place of Birth', 'Place of birth', 'උපන් ස්ථානය', 'place', 'always',
      'Write the place of birth exactly as on your birth certificate.', 'උප්පැන්න සහතිකයේ ඇති පරිදි උපන් ස්ථානය ලියන්න.',
      'COLOMBO', [CAPS, ONE, 'Must match your birth certificate'], [CAPS_SI, ONE_SI, 'උප්පැන්න සහතිකයට ගැළපිය යුතුය'], ['Writing your current town instead'], '(11)'),
    f('sex', '12', 'birth', 0, box(318, 1018, 566, 1052), 'Sex', 'Sex', 'ස්ත්‍රී/පුරුෂ භාවය', 'checkbox', 'always',
      'Tick Female or Male.', 'Female හෝ Male ලකුණු කරන්න.', '✓', [TICK], [TICK_SI], ['Ticking both'], '(12)', exampleBox=box(533, 1021, 562, 1049)),
    f('profession', '13', 'contact', 0, box(325, 1069, 937, 1098), 'Profession/ Occupation/ Job', 'Profession or job', 'වෘත්තිය හෝ රැකියාව', 'occupation', 'optional',
      'Write your job or profession. If you want it shown in the passport, bring certificates that prove it.', 'ඔබේ රැකියාව හෝ වෘත්තිය ලියන්න. එය ගමන් බලපත්‍රයේ දැක්වීමට අවශ්‍ය නම් එය සනාථ කරන සහතික රැගෙන එන්න.',
      'ENGINEER', [CAPS, ONE, GAP], [CAPS_SI, ONE_SI, GAP_SI], ['Writing a profession you cannot prove with a certificate'], '(13)'),
    f('dual-citizenship', '14', 'contact', 0, box(414, 1107, 675, 1140), 'Have you obtained Dual Citizenship in Sri Lanka?', 'Dual citizenship', 'ද්විත්ව පුරවැසිභාවය', 'checkbox', 'always',
      'Tick No unless you hold Sri Lankan dual citizenship.', 'ශ්‍රී ලංකා ද්විත්ව පුරවැසිභාවය නොමැති නම් No ලකුණු කරන්න.',
      '✓', [TICK], [TICK_SI], ['Leaving both cages empty'], '(14)', exampleBox=box(645, 1110, 674, 1138)),
    f('dual-citizenship-number', '14', 'contact', 0, box(325, 1141, 659, 1170), 'If Yes, Dual Citizenship No.', 'Dual citizenship certificate number', 'ද්විත්ව පුරවැසි සහතික අංකය', 'number', 'conditional',
      'Only if you ticked Yes: write the number of your dual citizenship certificate.', 'Yes ලකුණු කළේ නම් පමණක් ද්විත්ව පුරවැසි සහතිකයේ අංකය ලියන්න.',
      '', [ONE], [ONE_SI], [], '(14)', condition='Only if you have dual citizenship'),
    f('mobile', '15', 'contact', 0, box(657, 1199, 937, 1228), 'Mobile/ Phone No.', 'Mobile number', 'ජංගම දුරකථන අංකය', 'phone', 'always',
      'Write a mobile number that can receive the SMS when your passport is ready.', 'ගමන් බලපත්‍රය සූදානම් වූ විට SMS ලැබිය හැකි ජංගම දුරකථන අංකයක් ලියන්න.',
      '0771234567', [ONE, '10 digits starting with 0'], [ONE_SI, '0 න් ආරම්භ වන ඉලක්කම් 10'], ['Leaving out a digit', 'Adding spaces or dashes'], '(15)'),
    f('email', '16', 'contact', 0, box(325, 1240, 937, 1269), 'E-mail Address', 'Email address', 'විද්‍යුත් තැපැල් ලිපිනය', 'email', 'optional',
      'Write your email address, one character per box.', 'ඔබේ විද්‍යුත් තැපැල් ලිපිනය එක් කොටුවකට එක් අක්ෂරයක් ලෙස ලියන්න.',
      'AB.PERERA@EXAMPLE.COM', [ONE], [ONE_SI], ['Missing the @ sign'], '(16)'),
    f('foreign-nationality', '17', 'dual', 1, box(459, 80, 935, 123), 'Foreign Nationality', 'Your other nationality', 'විදේශ ජාතිකත්වය', 'country', 'conditional',
      'Only for dual citizens: the other country you are a citizen of.', 'ද්විත්ව පුරවැසියන්ට පමණි: ඔබ පුරවැසිභාවය ලබා ඇති අනෙක් රට.',
      '', [CAPS], [CAPS_SI], [], '(17)', condition='Only if you have dual citizenship'),
    f('foreign-passport', '18', 'dual', 1, box(459, 130, 935, 173), 'Foreign Passport No.', 'Your foreign passport number', 'විදේශ ගමන් බලපත්‍ර අංකය', 'passport_number', 'conditional',
      'Only for dual citizens: the number of your foreign passport. Bring a photocopy.', 'ද්විත්ව පුරවැසියන්ට පමණි: විදේශ ගමන් බලපත්‍රයේ අංකය. පිටපතක් රැගෙන එන්න.',
      '', [CAPS], [CAPS_SI], [], '(18)', condition='Only if you have dual citizenship'),
    f('father-guardian-id', '19', 'child', 1, box(134, 257, 470, 287), 'Father / Guardian NIC No. / Present Travel Document No.', "Father's or guardian's NIC or passport number", 'පියාගේ/භාරකරුගේ හැඳුනුම්පත් හෝ ගමන් බලපත්‍ර අංකය', 'nic', 'conditional',
      "Only if the application is for a child under 16: the father's or guardian's NIC or passport number.", '16ට අඩු දරුවෙකු සඳහා නම් පමණි: පියාගේ හෝ භාරකරුගේ අංකය.',
      '', [ONE], [ONE_SI], [], '(19)', condition='Only for a child under 16'),
    f('mother-guardian-id', '19', 'child', 1, box(589, 257, 925, 287), 'Mother / Guardian NIC No. / Present Travel Document No.', "Mother's or guardian's NIC or passport number", 'මවගේ/භාරකාරියගේ හැඳුනුම්පත් හෝ ගමන් බලපත්‍ර අංකය', 'nic', 'conditional',
      "Only if the application is for a child under 16: the mother's or guardian's NIC or passport number.", '16ට අඩු දරුවෙකු සඳහා නම් පමණි: මවගේ හෝ භාරකාරියගේ අංකය.',
      '', [ONE], [ONE_SI], [], '(19)', condition='Only for a child under 16'),
    f('signature-left', '20', 'sign', 1, box(220, 364, 512, 480), 'Applicant signature (cage 1)', 'Your signature, first cage', 'ඔබේ අත්සන - පළමු කොටුව', 'signature', 'always',
      'Sign inside the cage. Keep the whole signature away from the border lines.', 'කොටුව ඇතුළත අත්සන් කරන්න. අත්සනේ කිසිදු කොටසක් මායිම් රේඛා ස්පර්ශ නොකළ යුතුය.',
      'A.B.Perera', ['Signature must not touch the border', 'Sign the same way in both cages'], ['අත්සන මායිම ස්පර්ශ නොකළ යුතුය', 'කොටු දෙකෙහිම එකම ලෙස අත්සන් කරන්න'],
      ['Signature touching or crossing the border', 'Signing too small or too faint'], '(20)'),
    f('signature-right', '20', 'sign', 1, box(528, 364, 811, 480), 'Applicant signature (cage 2)', 'Your signature, second cage', 'ඔබේ අත්සන - දෙවන කොටුව', 'signature', 'always',
      'Sign again inside the second cage, the same way as the first.', 'දෙවන කොටුව ඇතුළත පළමු ලෙසම නැවත අත්සන් කරන්න.',
      'A.B.Perera', ['Signature must not touch the border', 'Sign the same way in both cages'], ['අත්සන මායිම ස්පර්ශ නොකළ යුතුය', 'කොටු දෙකෙහිම එකම ලෙස අත්සන් කරන්න'],
      ['Signature touching or crossing the border', 'A different signature from cage 1'], '(20)'),
    f('declaration-date', '21', 'sign', 1, box(115, 700, 325, 740), 'Date', 'Date you sign', 'අත්සන් කරන දිනය', 'date', 'always',
      "Write today's date when you sign the declaration.", 'ප්‍රකාශයට අත්සන් කරන දිනය ලියන්න.',
      '08/12/2026', ['Day/month/year'], ['දිනය/මාසය/වර්ෂය'], ['Leaving the date empty'], '(21)', free=True),
    f('declaration-signature', '21', 'sign', 1, box(625, 695, 940, 740), 'Signature of the Applicant', 'Your signature on the declaration', 'ප්‍රකාශයේ ඔබේ අත්සන', 'signature', 'always',
      'Read the declaration, then sign on the dotted line.', 'ප්‍රකාශය කියවා තිත් රේඛාව මත අත්සන් කරන්න.',
      'A.B.Perera', ['Sign only after reading the declaration'], ['ප්‍රකාශය කියවීමෙන් පසු පමණක් අත්සන් කරන්න'], ['Signing before filling the form'], '(21)'),
]

# box() above mixes px: x values are already 0-1000 on a 1000 px wide render; y is scaled by 1000/1414.

# ---- Option explanations (hover/tap) and "Do you…?" questions that change what to write ----
FEES = 'Fees and times are from the Department of Immigration and Emigration passport issue page (adult, all countries, at the counter). Check before you go.'
OPTIONS = {
    'type-of-service': [
        dict(label='Normal', box=box(423, 459, 450, 486), explain='Standard service: about 30 working days. Counter fee LKR 10,000.'),
        dict(label='One Day', box=box(614, 459, 642, 486), explain='Same-day issue for a higher fee: LKR 20,000 at the counter. Book or walk in early.'),
    ],
    'travel-document-type': [
        dict(label='All Countries', box=box(423, 503, 450, 530), explain='The normal passport, valid for travel to every country. Almost everyone ticks this.'),
        dict(label='Middle East Countries', box=box(615, 503, 643, 530), explain='A passport limited to Middle Eastern countries. Only tick it if the office tells you to.'),
        dict(label='Emergency Certificate', box=box(764, 503, 792, 530), explain='A one-journey travel document for urgent cases. It is not a passport.'),
        dict(label='Identity Certificate', box=box(906, 503, 934, 530), explain='A travel document issued in special cases to people who cannot get a passport. It is not a passport.'),
    ],
    'sex': [
        dict(label='Female', box=box(396, 1022, 423, 1049), explain='Tick if you are female, as on your birth certificate.'),
        dict(label='Male', box=box(534, 1022, 561, 1049), explain='Tick if you are male, as on your birth certificate.'),
    ],
    'dual-citizenship': [
        dict(label='Yes', box=box(534, 1110, 561, 1137), explain='You hold Sri Lankan dual citizenship. Then also fill 14 (number), 17 and 18.'),
        dict(label='No', box=box(645, 1110, 672, 1137), explain='You are only a Sri Lankan citizen. Leave 14 (number), 17 and 18 blank.'),
    ],
}
SKIP = 'Leave this box blank.'
ASKS = {
    'present-travel-document': dict(id='had-passport', question='Have you had a Sri Lankan passport before?', options=[
        dict(value='yes', label='Yes', whatToWrite='Write the number of your current or last passport (for example N1234567), one character per box. Bring that passport with you.'),
        dict(value='no', label='No, this is my first', whatToWrite=SKIP, skip=True),
    ]),
    'nmrp-number': dict(id='nmrp', question='Did you arrive in Sri Lanka on an old non-machine-readable passport?', options=[
        dict(value='yes', label='Yes', whatToWrite='Write that passport number, one character per box.'),
        dict(value='no', label='No / not sure', whatToWrite=SKIP + ' Most people do.', skip=True),
    ]),
}
DUAL = dict(id='dual', question='Do you hold Sri Lankan dual citizenship?', options=[
    dict(value='yes', label='Yes', whatToWrite=None),
    dict(value='no', label='No', whatToWrite=SKIP, skip=True),
])
CHILD = dict(id='child-under-16', question='Is this application for a child under 16?', options=[
    dict(value='yes', label='Yes', whatToWrite=None),
    dict(value='no', label='No', whatToWrite=SKIP, skip=True),
])
for fid in ('dual-citizenship-number', 'foreign-nationality', 'foreign-passport'): ASKS[fid] = DUAL
for fid in ('father-guardian-id', 'mother-guardian-id'): ASKS[fid] = CHILD
for fd in fields:
    if fd['id'] in OPTIONS: fd['options'] = OPTIONS[fd['id']]
    if fd['id'] in ASKS:
        a = json.loads(json.dumps(ASKS[fd['id']]))
        for o in a['options']:
            if o['whatToWrite'] is None: o['whatToWrite'] = fd['whatToWrite']
        fd['ask'] = a

out = dict(
    id='k35a',
    title='Form K35A: Application for a Sri Lankan passport',
    titleSi='K35A ආකෘතිය: ශ්‍රී ලංකා ගමන් බලපත්‍ර අයදුම්පත',
    titleTa='K35A படிவம்: இலங்கை கடவுச்சீட்டு விண்ணப்பம்',
    serviceIds=['passport-new', 'passport-renewal', 'passport-lost', 'passport-damaged'],
    file='/forms/k35a.pdf',
    cellPitch=27.8,
    instructionsFile='/forms/k35a-instructions.pdf',
    source=dict(url='https://www.immigration.gov.lk/content/files/applications/passport_application.pdf', retrievedAt='2026-12-08',
                instructionsUrl='https://www.immigration.gov.lk/content/files/applications/instructions_english_td.pdf'),
    pages=[dict(index=0, widthPt=595.44, heightPt=842.16), dict(index=1, widthPt=595.44, heightPt=842.16)],
    sections=sections,
    fields=fields,
)
json.dump(out, open(sys.argv[1], 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=2)
print('fields', len(fields))
