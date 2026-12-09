# Authors src/data/forms/aswesuma-form-b.json (Welfare Benefits Board: claim Form B, household member details and household
# assets) from boxes measured on landscape renders: page 1 at 1000x707 px, page 2 at 1600x1131 px. Sinhala-only form;
# officialLabel keeps the printed Sinhala. Page 1 is one table: each field is one column across all six member rows.
# usage: python scripts/forms/aswesuma-form-b-reviewed.py src/data/forms
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from reviewed_common import *

p1 = boxer(707)
def p2(x0, y0, x1, y1):  # page 2 measured on a 1600 px wide render
    return [round(y0 / 1131 * 1000, 1), round(x0 / 1.6, 1), round(y1 / 1131 * 1000, 1), round(x1 / 1.6, 1)]

CODE = 'Write the code number from the box under this column, not words'
CODE_SI = 'වචන නොව, මෙම තීරුවට අදාළ පහළ කොටුවේ අංකය ලියන්න'
ROW = 'One row per person, in the same order as column 2'
ROW_SI = '2 තීරුවේ පිළිවෙළටම, එක් අයෙකුට එක් පේළියක්'
CIRCLE = 'Circle the number of the answer that fits (page 2 says: circle the relevant answer)'
CIRCLE_SI = 'අදාළ පිළිතුරේ අංකය රවුම් කරන්න'
Y0, Y1 = 321, 408  # the six member rows on page 1
FIRST = (321, 335)

def col(id, number, x0, x1, official, label, labelSi, kind, what, whatSi, example, rules=None, rulesSi=None, mistakes=None, required='always', condition=None):
    return f(id, number, 'members', 0, p1(x0, Y0, x1, Y1), official, label, labelSi, kind, required, what, whatSi, example,
             (rules or []) + [ROW], (rulesSi or []) + [ROW_SI], mistakes or [], condition=condition,
             exampleBox=p1(x0, FIRST[0], x1, FIRST[1]), free=True)

fields = [
    f('hh-number', None, 'members', 0, p1(660, 69, 952, 90), 'HH අංකය', 'Your HH number', 'ඔබේ HH අංකය', 'number', 'always',
      'Write your household\'s HH number (the same as in 1.1 of the main application), one character per box after the printed "HH".',
      'ඔබේ පවුලේ HH අංකය (ප්‍රධාන අයදුම්පතේ 1.1 හි ඇති අංකයම) මුද්‍රිත "HH" ට පසු එක් කොටුවකට එක් අක්ෂරයක් බැගින් ලියන්න.',
      '0000012345', [ONE, 'Same HH number as the main application'], [ONE_SI, 'ප්‍රධාන අයදුම්පතේ HH අංකයම'], ['Writing "HH" again', 'A different number from the main application'], free=True,
      exampleBox=p1(702, 69, 952, 90)),
    col('member-name', '2', 68, 227, 'අභියාචනාකරු හා පවුලේ සාමාජිකයන්ගේ නම (අභියාචනාකරුගේ නම මුලින් ද, සෙසු සාමාජිකයන්ගේ නම් අභියාචනාකරුට ඇති නෑදෑ සබඳතාවය අනුව ද)',
        'Names of you and each household member', 'ඔබගේ සහ පවුලේ සාමාජිකයන්ගේ නම්', 'full_name',
        'Write your own name in row 01, then every other household member, one per row, ordered by their relationship to you.',
        '01 පේළියේ ඔබේ නම ද, ඉන්පසු ඔබට ඇති නෑදෑකම අනුව අනෙකුත් සාමාජිකයන් එක් පේළියකට එක් අයෙකු බැගින් ද ලියන්න.',
        'A.B. PERERA', ['Your own name first', 'Use the name on the NIC or birth certificate'], ['ඔබේ නම මුලින්ම', 'හැඳුනුම්පතේ හෝ උප්පැන්න සහතිකයේ නම'],
        ['Leaving out a child or an elderly parent who lives with you', 'More rows than the total in Form A 1.4']),
    col('relationship', '3', 227, 251, 'අභියාචනාකරුට ඇති සබඳතාවය', 'Relationship to you (code)', 'ඔබට ඇති සබඳතාවය (අංකය)', 'number',
        'Write the code for each person\'s relationship to you from box 3: 1 for yourself, 2 wife, 3 husband, 4 son, 5 daughter, 6 son-in-law; the second list covers daughter-in-law, mother, father, mother-in-law, father-in-law, other relative and other.',
        '3 කොටුවේ ඇති අංකය ලියන්න: ඔබට 1, භාර්යාව 2, ස්වාමිපුරුෂයා 3, පුතා 4, දුව 5, බෑනා 6; දෙවන ලැයිස්තුවේ ලේලි, මව, පියා, නැන්දම්මා, මාමණ්ඩි, වෙනත් නෑදෑයෙක් සහ වෙනත්.',
        '1', [CODE], [CODE_SI], ['Writing 1 for anyone other than yourself']),
    col('sex', '4', 251, 276, 'ස්ත්‍රී / පුරුෂ භාවය', 'Sex (code)', 'ස්ත්‍රී/පුරුෂ භාවය (අංකය)', 'number',
        'Write 1 for male or 2 for female.', 'පුරුෂ නම් 1, ස්ත්‍රී නම් 2 ලියන්න.', '1', [CODE], [CODE_SI], []),
    col('marital-status', '5', 276, 301, 'විවාහක / අවිවාහක තත්වය', 'Marital status (code)', 'විවාහක/අවිවාහක තත්ත්වය (අංකය)', 'number',
        'Write the code from box 5: 1 never married, 2 married, 3 widowed, 4 divorced, 5 legally separated, 6 separated but not legally.',
        '5 කොටුවේ අංකය ලියන්න: 1 කිසිදා විවාහ වී නැති, 2 විවාහක, 3 වැන්දඹු, 4 දික්කසාද, 5 නීත්‍යානුකූලව වෙන් වූ, 6 නීත්‍යානුකූල නොවන ලෙස වෙන් වූ.',
        '2', [CODE], [CODE_SI], []),
    col('date-of-birth', '6', 301, 477, 'උපන් දිනය (අවුරුද්ද / මාසය / දිනය)', 'Date of birth', 'උපන් දිනය', 'date',
        'Write each person\'s date of birth: year in the wide boxes, then month, then day.', 'එක් එක් අයගේ උපන් දිනය ලියන්න: පළමුව වර්ෂය, පසුව මාසය, පසුව දිනය.',
        '1996 04 12', ['Year, month, day (this form puts the year first)'], ['වර්ෂය, මාසය, දිනය (මෙම පෝරමයේ වර්ෂය මුලින්)'], ['Writing the day first as on other forms']),
    col('age', '7', 477, 542, 'පසුගිය උපන්දිනයට සම්පූර්ණ කළ වයස (අවු)', 'Age in years at last birthday', 'පසුගිය උපන්දිනයට වයස (අවු)', 'number',
        'Write each person\'s age in completed years at their last birthday.', 'එක් එක් අයගේ පසුගිය උපන්දිනයට සම්පූර්ණ වූ වයස අවුරුදුවලින් ලියන්න.', '30', [], [], ['Rounding up to the next birthday']),
    col('nic', '8', 542, 689, 'ජාතික හැඳුනුම්පත් අංකය / මැතිවරණ හැඳුනුම්පත් අංකය (වයස අවු. 16 ට වැඩි)', 'NIC number (over 16)', 'හැඳුනුම්පත් අංකය (16ට වැඩි)', 'nic',
        'Write the NIC number of every member over 16. Leave it blank for younger children.', 'වයස 16ට වැඩි සෑම සාමාජිකයෙකුගේම හැඳුනුම්පත් අංකය ලියන්න. කුඩා ළමුන් සඳහා හිස්ව තබන්න.',
        '199610312345', ['Required for everyone over 16'], ['16ට වැඩි සැමට අනිවාර්යයි'], ['Leaving out an adult\'s NIC number'], required='conditional', condition='Only for members over 16'),
    col('studying', '9', 689, 724, 'දැනට පාසලක හෝ වෙනත් අධ්‍යාපන ආයතනයක ඉගෙනීම (වයස අවු. 3 ට වැඩි)', 'Studying now (code, age over 3)', 'දැනට ඉගෙනීම (අංකය, 3ට වැඩි)', 'number',
        'For everyone over 3, write the code from box 9: 1 pre-school, 2 school, 3 university, 4 other education institute, 5 vocational or technical institute, 6 special-needs institute, 7 not studying.',
        '3ට වැඩි සැම සඳහා 9 කොටුවේ අංකය ලියන්න: 1 පෙර පාසල, 2 පාසල, 3 විශ්වවිද්‍යාලය, 4 වෙනත් අධ්‍යාපන ආයතන, 5 වෘත්තීය/කාර්මික, 6 විශේෂ අවශ්‍යතා, 7 ඉගෙනුම නොලබයි.',
        '7', [CODE], [CODE_SI], [], required='conditional', condition='Only for members over 3'),
    col('education', '10', 724, 757, 'ලබා ඇති ඉහළම අධ්‍යාපනික තත්වය (වයස අවු. 5 ට වැඩි)', 'Highest education (code, age over 5)', 'ඉහළම අධ්‍යාපන තත්ත්වය (අංකය, 5ට වැඩි)', 'number',
        'For everyone over 5, write the code from box 10: 1 never went to school, 2 passed grade 1, 3 grade 5, 4 grade 8, 5 grade 10, 6 GCE O/L, 7 GCE A/L, 8 diploma, 9 degree, 10 special education.',
        '5ට වැඩි සැම සඳහා 10 කොටුවේ අංකය ලියන්න: 1 පාසල් නොගිය, 2 1 ශ්‍රේණිය, 3 5 ශ්‍රේණිය, 4 8 ශ්‍රේණිය, 5 10 ශ්‍රේණිය, 6 අ.පො.ස (සා.පෙ.), 7 අ.පො.ස (උ.පෙ.), 8 උපාධිය සමත්, 9 පශ්චාත් උපාධි, 10 විශේෂ අධ්‍යාපනය.',
        '7', [CODE], [CODE_SI], [], required='conditional', condition='Only for members over 5'),
    col('economic-activity', '11', 757, 786, 'ප්‍රධාන ආර්ථික කටයුත්ත', 'Main work (code)', 'ප්‍රධාන ආර්ථික කටයුත්ත (අංකය)', 'number',
        'Write the code from box 11 for each person\'s main work, for example 1 farming, 2 fishing, 3 livestock, 13 private job, 15 government job, 16 student, 17 other.',
        '11 කොටුවෙන් එක් එක් අයගේ ප්‍රධාන ආර්ථික කටයුත්තේ අංකය ලියන්න, උදා: 1 ගොවිතැන, 2 ධීවර, 3 සත්ව පාලනය, 15 රජයේ රැකියා, 16 ශිෂ්‍ය, 17 වෙනත්.',
        '17', [CODE], [CODE_SI], ['Leaving children blank: write 16 for students']),
    col('benefits', '12', 786, 838, 'දැනට ලබන රජයේ සහනාධාර (බහු තේරීම්)', 'Government benefits received now (codes)', 'දැනට ලබන රජයේ සහනාධාර (අංක)', 'number',
        'Write the code of every government benefit the person receives now, from box 12 (for example 1 Aswesuma, 2 elders\' allowance, 3 disability allowance, 10 none). You may write more than one.',
        '12 කොටුවෙන් එම පුද්ගලයා දැනට ලබන සියලු රජයේ සහනාධාරවල අංක ලියන්න (උදා: 1 අස්වැසුම, 2 වැඩිහිටි දීමනා, 3 ආබාධිත දීමනා). අංක කිහිපයක් ලිවිය හැක.',
        '10', [CODE, 'More than one code is allowed'], [CODE_SI, 'අංක කිහිපයක් ලිවිය හැක'], ['Hiding a benefit already received']),
    col('has-difficulty', '13', 838, 872, 'ඔබ යම්කිසි අපහසුතාවයකින් පෙළේ ද? (ඔව් / නැත)', 'Has a difficulty in daily life? (yes/no)', 'අපහසුතාවයකින් පෙළේද? (ඔව්/නැත)', 'text',
        'Write ඔව් (yes) or නැත (no) for whether the person has difficulty with daily activities.', 'දෛනික කටයුතුවල අපහසුතාවයක් ඇත්නම් ඔව්, නැතිනම් නැත ලියන්න.', 'නැත', [], [], []),
    col('difficulty-type', '14', 872, 898, 'අපහසුතාවයේ ස්වභාවය', 'Kind of difficulty (code)', 'අපහසුතාවයේ ස්වභාවය (අංකය)', 'number',
        'Write the code from box 14: 1 no difficulty, 2 seeing, 3 hearing, 4 walking or climbing steps, 5 remembering or concentrating, 6 self-care, 7 communicating.',
        '14 කොටුවේ අංකය ලියන්න: 1 අපහසුතාවයක් නැත, 2 පෙනීම, 3 ඇසීම, 4 ඇවිදීම/පඩි නැගීම, 5 මතක තබා ගැනීම, 6 ස්වයං රැකවරණය, 7 සන්නිවේදනය.',
        '1', [CODE], [CODE_SI], []),
    col('disability', '15', 898, 926, 'හදුනාගත් ආබාධිත තත්වය', 'Diagnosed disability (code)', 'හඳුනාගත් ආබාධිත තත්ත්වය (අංකය)', 'number',
        'Write the code from box 15 for a diagnosed disability, or 12 for no disability. Bring the medical report for any disability you list.',
        '15 කොටුවෙන් හඳුනාගත් ආබාධයේ අංකය ලියන්න; ආබාධයක් නැත්නම් 12. ලියන ආබාධ සඳහා වෛද්‍ය වාර්තා රැගෙන එන්න.',
        '12', [CODE], [CODE_SI], ['Listing a disability without a medical report']),
    col('chronic-illness', '16', 926, 952, 'දීර්ඝ කාලීන රෝග', 'Long-term illness (code)', 'දීර්ඝ කාලීන රෝග (අංකය)', 'number',
        'Write the code from box 16: 1 heart disease, 2 diabetes, 3 cancer, 4 high blood pressure, 5 kidney disease, 6 mental illness, 7 other, 8 no long-term illness.',
        '16 කොටුවේ අංකය ලියන්න: 1 හෘද රෝග, 2 දියවැඩියාව, 3 පිළිකා, 4 අධි රුධිර පීඩනය, 5 වකුගඩු රෝග, 6 මානසික රෝග, 7 වෙනත්, 8 නිදන්ගත රෝග නැත.',
        '8', [CODE], [CODE_SI], []),
]

def p2field(id, number, x0, y0, x1, y1, official, label, labelSi, what, whatSi, example='', rules=None, rulesSi=None, mistakes=None, kind='text', **kw):
    return f(id, number, 'household', 1, p2(x0, y0, x1, y1), official, label, labelSi, kind, kw.pop('required', 'always'), what, whatSi, example,
             rules if rules is not None else [CIRCLE], rulesSi if rulesSi is not None else [CIRCLE_SI], mistakes or [], free=True, **kw)

fields += [
    p2field('highland', '2.1', 42, 100, 397, 222, 'ඔබට/ ඔබගේ පවුලේ සාමාජිකයන්ට අයත් ගොඩ ඉඩම් ආදී වත්කම් තිබේද? ඔව් නම්, අක්කර 0.5 ට අඩු / අක්කර 0.5 හෝ ඊට වැඩි',
            'Do you own highland (non-paddy land)?', 'ගොඩ ඉඩම් තිබේද?', 'Tick ඔව් (yes) or නැත (no). If yes, also tick whether it is under half an acre or half an acre or more.',
            'ඔව් හෝ නැත ලකුණු කරන්න. ඔව් නම් අක්කර 0.5ට අඩුද, අක්කර 0.5 හෝ ඊට වැඩිද යන්නද ලකුණු කරන්න.', '✓', [TICK], [TICK_SI], ['Leaving out land owned by another household member'], kind='checkbox'),
    p2field('paddy-land', '2.2', 42, 228, 397, 355, 'ඔබට/ ඔබගේ පවුලේ සාමාජිකයන්ට අයත් මඩ ඉඩම් ආදී වත්කම් තිබේද? ඔව් නම්, අක්කර 1 ට අඩු / අක්කර 1 හෝ ඊට වැඩි',
            'Do you own paddy land?', 'මඩ ඉඩම් තිබේද?', 'Tick ඔව් (yes) or නැත (no). If yes, also tick whether it is under one acre or one acre or more.',
            'ඔව් හෝ නැත ලකුණු කරන්න. ඔව් නම් අක්කර 1ට අඩුද, අක්කර 1 හෝ ඊට වැඩිද යන්නද ලකුණු කරන්න.', '✓', [TICK], [TICK_SI], [], kind='checkbox'),
    p2field('vehicles', '3.1', 42, 408, 397, 680, 'වාහන (ඇත 1 / නැත 2)', 'Vehicles your household owns', 'පවුලට අයත් වාහන',
            'For each vehicle type, write 1 if someone in the household owns one, or 2 if not, in the right-hand column.', 'එක් එක් වාහන වර්ගය සඳහා පවුලේ කෙනෙකුට අයත් නම් 1, නැත්නම් 2 දකුණු තීරුවේ ලියන්න.',
            '2', ['1 = have, 2 = do not have'], ['1 = ඇත, 2 = නැත'], ['Leaving rows blank instead of writing 2']),
    p2field('machinery', '3.2', 42, 690, 397, 888, 'යන්ත්‍ර හා උපකරණ - ආර්ථික කටයුතු සඳහා (ඇත 1 / නැත 2)', 'Machinery used for work', 'ආර්ථික කටයුතු සඳහා යන්ත්‍ර හා උපකරණ',
            'For each item (fishing boats, harvesters, sewing machines and so on), write 1 if the household owns one or 2 if not.', 'එක් එක් අයිතමය සඳහා (ධීවර යාත්‍රා, අස්වනු යන්ත්‍ර, මැසීම් යන්ත්‍ර ආදිය) පවුලට ඇත්නම් 1, නැත්නම් 2 ලියන්න.',
            '2', ['1 = have, 2 = do not have'], ['1 = ඇත, 2 = නැත'], []),
    p2field('livestock', '3.3', 42, 903, 397, 1098, 'සත්ව පාලන/ ජල ජීවී වගාව (ගණන)', 'Animals and fish farming (number)', 'සත්ව පාලනය / ජලජීවී වගාව (ගණන)',
            'Write how many of each animal the household keeps (cattle, goats, pigs, poultry and so on) in the count column.', 'පවුල ඇති කරන එක් එක් සත්ව වර්ගයේ ගණන (ගවයන්, එළුවන්, ඌරන්, කුකුළන් ආදිය) ගණන තීරුවේ ලියන්න.',
            '0', ['Write the number of animals'], ['සතුන් ගණන ලියන්න'], [], kind='number'),
    p2field('monthly-expenses', '04', 423, 62, 778, 395, 'පසුගිය මාසයේ පවුලේ මාසික වියදම (රු.)', 'Household spending last month (LKR)', 'පසුගිය මාසයේ පවුලේ වියදම (රු.)',
            'For each kind of spending (food, water, clothes, medicine, rent, transport, electricity, gas, phone, education and so on), write what the household spent last month in rupees, then the total on the last row.',
            'එක් එක් වියදම් වර්ගය (ආහාර, ජලය, ඇඳුම්, බෙහෙත්, කුලිය, ප්‍රවාහන, විදුලිය, ගෑස්, දුරකථන, අධ්‍යාපනය ආදිය) සඳහා පසුගිය මාසයේ වියදම රුපියල්වලින් ලියා අවසාන පේළියේ එකතුව ලියන්න.',
            '25000', ['Rupees for last month only', 'Add up the total'], ['පසුගිය මාසය සඳහා පමණක් රුපියල්වලින්', 'එකතුව ලියන්න'], ['Writing a yearly figure', 'Forgetting the total'], kind='number'),
    p2field('monthly-income', '05', 423, 418, 778, 690, 'පසුගිය මාසයේ පවුලේ ආදායම (රු.)', 'Household income last month (LKR)', 'පසුගිය මාසයේ පවුලේ ආදායම (රු.)',
            'For each source (daily wages, salary, trade, farming, remittances, pension, rent and so on), write what the whole household received last month in rupees, then the total.',
            'එක් එක් ආදායම් මාර්ගය (දෛනික කුලිය, වැටුප, වෙළඳාම, කෘෂිකර්මය, විදේශ ප්‍රේෂණ, විශ්‍රාම වැටුප, කුලී ආදායම ආදිය) සඳහා පසුගිය මාසයේ මුළු පවුලේ ආදායම රුපියල්වලින් ලියා එකතුව ලියන්න.',
            '20000', ['Include every member\'s income', 'Add up the total'], ['සියලු සාමාජිකයන්ගේ ආදායම ඇතුළත් කරන්න', 'එකතුව ලියන්න'], ['Leaving out money sent from abroad'], kind='number'),
    p2field('electricity-units', '06', 423, 714, 778, 765, 'පසුගිය මාසයේ විදුලි පරිභෝජන ඒකක ගණන (කිලෝ වොට් පැය)', 'Electricity used last month (units)', 'පසුගිය මාසයේ විදුලි ඒකක',
            'Copy the number of units (kWh) from last month\'s electricity bill. Write 0 if you have no electricity.', 'පසුගිය මාසයේ විදුලි බිලේ ඇති ඒකක ගණන (kWh) පිටපත් කරන්න. විදුලිය නැත්නම් 0 ලියන්න.',
            '85', ['From the electricity bill'], ['විදුලි බිලෙන්'], ['Writing the bill amount in rupees instead of units'], kind='number'),
    p2field('house-type', '7.1', 423, 790, 778, 1066, 'නිවාස ඒකකයේ ස්වභාවය', 'Type of house', 'නිවාස ඒකකයේ ස්වභාවය', 'Circle the number that describes your home (single-storey house, two-storey house, flat, line room, shanty and so on).',
            'ඔබේ නිවසට ගැළපෙන අංකය රවුම් කරන්න (තනි මහල් නිවස, මහල් දෙකේ නිවස, මහල් නිවාස, ලයින් කාමර, පැල්පත් ආදිය).'),
    p2field('floor-material', '7.2', 806, 62, 1163, 215, 'ගෙබිම ප්‍රධාන ද්‍රව්‍ය', 'Main floor material', 'ගෙබිමේ ප්‍රධාන ද්‍රව්‍ය', 'Circle the number of the main floor material (cement, tiles, concrete, earth, sand, other).',
            'ගෙබිමේ ප්‍රධාන ද්‍රව්‍යයේ අංකය රවුම් කරන්න (සිමෙන්ති, ටයිල්, කොන්ක්‍රීට්, මැටි, වැලි, වෙනත්).'),
    p2field('roof-material', '7.3', 806, 240, 1163, 405, 'වහල (ප්‍රධාන ද්‍රව්‍ය)', 'Main roof material', 'වහලේ ප්‍රධාන ද්‍රව්‍ය', 'Circle the number of the main roof material (tiles, asbestos, concrete, aluminium sheets, tin sheets, cadjan or straw, other).',
            'වහලේ ප්‍රධාන ද්‍රව්‍යයේ අංකය රවුම් කරන්න (උළු, ඇස්බැස්ටෝස්, කොන්ක්‍රීට්, ඇලුමිනියම්, ටකරන්, පොල් අතු/පිදුරු, වෙනත්).'),
    p2field('wall-material', '7.4', 806, 430, 1163, 613, 'බිත්ති (ප්‍රධාන ද්‍රව්‍ය)', 'Main wall material', 'බිත්තියේ ප්‍රධාන ද්‍රව්‍ය', 'Circle the number of the main wall material (brick, cabook, cement blocks, mud bricks, mud, planks, cadjan, other).',
            'බිත්තියේ ප්‍රධාන ද්‍රව්‍යයේ අංකය රවුම් කරන්න (ගඩොල්, කබොක්, සිමෙන්ති ගල්, මැටි ගල්, මැටි, ලෑලි, පොල් අතු, වෙනත්).'),
    p2field('floor-area', '7.5', 806, 640, 1163, 713, 'ගෙබිම වර්ගඵලය', 'Floor area of the house', 'ගෙබිම වර්ගඵලය', 'Circle 01 if the floor area is under 500 square feet, or 02 if it is 500 square feet or more.',
            'ගෙබිම වර්ගඵලය වර්ග අඩි 500ට අඩු නම් 01, වර්ග අඩි 500 හෝ වැඩි නම් 02 රවුම් කරන්න.'),
    p2field('house-ownership', '8.1', 806, 743, 1163, 895, 'ඔබ පදිංචි නිවස සහ ඉඩම ඔබට / ඔබගේ පවුලේ සාමාජිකයෙකුට / සාමාජිකයන්ට අයත් ද? / 8.2 ඔබට/ ඔබගේ පවුලේ සාමාජිකයන්ට අයත් වෙනත් නිවාස/ගොඩනැගිලි තිබේද?',
            'Do you own your home, or other buildings?', 'නිවස සහ වෙනත් ගොඩනැගිලි ඔබට අයත්ද?',
            'For 8.1 tick ඔව් (yes) if the house and land you live in belong to you or a household member. For 8.2 tick ඔව් if the household owns any other house or building.',
            '8.1: ඔබ පදිංචි නිවස සහ ඉඩම ඔබට හෝ පවුලේ සාමාජිකයෙකුට අයත් නම් ඔව් ලකුණු කරන්න. 8.2: පවුලට වෙනත් නිවසක් හෝ ගොඩනැගිල්ලක් ඇත්නම් ඔව් ලකුණු කරන්න.',
            '✓', [TICK + ' for 8.1 and one for 8.2'], [TICK_SI], ['Ticking yes for a rented house'], kind='checkbox'),
    p2field('lighting', '9', 806, 920, 1163, 1066, 'ආලෝකය ලබා ගන්නා ප්‍රධාන මාර්ගය', 'Main source of lighting', 'ආලෝකය ලබා ගන්නා ප්‍රධාන මාර්ගය', 'Circle the number of your main light source (kerosene, electricity, solar, generator or battery, biogas, other).',
            'ප්‍රධාන ආලෝක මාර්ගයේ අංකය රවුම් කරන්න (භූමිතෙල්, විදුලිය, සූර්ය බලය, ජෙනරේටර්/බැටරි, ජීව වායුව, වෙනත්).'),
    p2field('drinking-water', '10', 1190, 62, 1550, 400, 'බීමට ජලය ලබා ගන්නා ප්‍රධාන මාර්ගය', 'Main source of drinking water', 'පානීය ජලය ලබා ගන්නා ප්‍රධාන මාර්ගය', 'Circle one number for your main drinking water source: a protected or unprotected well, a tap (water board, community or private scheme), a river or tank, rainwater, bottled or filtered water, and so on.',
            'ප්‍රධාන පානීය ජල මාර්ගයේ එක් අංකයක් රවුම් කරන්න: ආරක්ෂිත/අනාරක්ෂිත ළිඳ, නල ජලය, ගඟ/වැව, වැසි ජලය, බෝතල් හෝ පෙරූ ජලය ආදිය.'),
    p2field('toilet-access', '11', 1190, 416, 1550, 617, 'වැසිකිළි පහසුකම්', 'Toilet facilities', 'වැසිකිළි පහසුකම්', 'Circle whether the toilet is inside or attached to the house (only for your household, or shared), or outside (shared with another house, public, or none).',
            'වැසිකිළිය නිවස තුළ/ගෙවත්ත තුළ (පවුලට පමණක් හෝ හවුලේ) ද, නැතහොත් පිටත (වෙනත් ගෘහයක් සමඟ, පොදු, හෝ නැත) ද රවුම් කරන්න.'),
    p2field('toilet-type', '12', 1190, 636, 1550, 808, 'වැසිකිළියේ ස්වභාවය', 'Type of toilet', 'වැසිකිළියේ ස්වභාවය', 'Circle the number for the kind of toilet (water-seal to a septic tank or pit, to a sewer, pit latrine, none and so on).',
            'වැසිකිළි වර්ගයේ අංකය රවුම් කරන්න (සෙප්ටික් ටැංකියට/වළකට සම්බන්ධ ජල මුද්‍රිත, මළාපවහනයට, වළ වැසිකිළි, නැත ආදිය).'),
    p2field('single-parent', '13', 1190, 826, 1550, 930, 'මෙම පවුල මව හෝ පියා පමණක් සිටින පවුලක් ද?', 'Is this a single-parent household?', 'මව හෝ පියා පමණක් සිටින පවුලක්ද?', 'Circle 01 for no, 02 mother only, 03 father only, or 04 guardian only.',
            '01 නැත, 02 මව පමණක්, 03 පියා පමණක්, 04 භාරකරු පමණක් ලෙස රවුම් කරන්න.'),
    f('signature', None, 'household', 1, p2(1195, 1010, 1545, 1048), 'අභියාචනාකරුගේ අත්සන', 'Your signature', 'ඔබේ අත්සන', 'signature', 'always',
      'Sign on the dotted line to certify that the information is true and correct.', 'ඉහත තොරතුරු සත්‍ය හා නිවැරදි බව සහතික කිරීමට තිත් රේඛාව මත අත්සන් කරන්න.',
      'A.B.Perera', ['Sign only after checking both pages'], ['පිටු දෙකම පරීක්ෂා කිරීමෙන් පසු අත්සන් කරන්න'], ['Forgetting to sign page 2']),
]
# Where the fictional example is written on page 2 (one cell, not the whole panel).
EXAMPLE_AT = {
    'highland': (204, 146, 246, 166), 'paddy-land': (204, 273, 246, 293), 'vehicles': (307, 463, 397, 490),
    'machinery': (307, 752, 397, 772), 'livestock': (325, 962, 397, 982), 'monthly-expenses': (655, 377, 778, 395),
    'monthly-income': (655, 673, 778, 690), 'electricity-units': (660, 718, 775, 762), 'house-ownership': (820, 793, 862, 812),
}
for fd in fields:
    if fd['id'] in EXAMPLE_AT:
        fd['exampleParts'] = [dict(box=p2(*EXAMPLE_AT[fd['id']]), text=fd['example'])]

sections = [
    section('members', 'Household members (one row each)', 'පවුලේ සාමාජිකයන් (එක් අයෙකුට එක් පේළියක්)', 0, p1(44, 60, 956, 412)),
    section('household', 'Land, assets, spending, income and housing', 'ඉඩම්, වත්කම්, වියදම්, ආදායම සහ නිවාස', 1, p2(36, 30, 1560, 1090)),
]
write(os.path.join(sys.argv[1], 'aswesuma-form-b.json'),
    id='aswesuma-form-b', title='Aswesuma claim Form B: household members and household details',
    titleSi='හිමිකම්පෑම B පෝරමය: පවුලේ සාමාජිකයන් සහ ගෘහ තොරතුරු',
    titleTa='அஸ்வெசும உரிமைகோரல் படிவம் B: குடும்ப உறுப்பினர்கள் மற்றும் வீட்டு விவரங்கள்',
    serviceIds=['aswesuma-appeal'], file='/forms/aswesuma-form-b.pdf',
    source=dict(url='https://www.wbb.gov.lk/backend/assets/publications/web/20261030/B%20form%20sinhala%202.pdf', retrievedAt='2026-12-08'),
    pages=[dict(index=0, widthPt=841.68, heightPt=595.2), dict(index=1, widthPt=841.68, heightPt=595.2)],
    sections=sections, fields=fields)
