# Authors src/data/forms/aswesuma-claim.json (Welfare Benefits Board: main application for submitting claims and objections
# under section 11 of the Welfare Benefits Act, with Forms A and C) from boxes measured on 1000x1414 px renders.
# The form is printed in Sinhala only; officialLabel keeps the printed Sinhala.
# usage: python scripts/forms/aswesuma-claim-reviewed.py src/data/forms
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from reviewed_common import *

box = boxer(1414)
KIND = 'claim-or-objection'
def kind_ask(claim, objection):
    """claim/objection answers: a string is what to write, None keeps the field's guidance, SKIP marks it skipped."""
    def opt(value, label, text):
        o = dict(value=value, label=label, whatToWrite=text)
        if text == SKIP: o['skip'] = True
        return o
    return dict(id=KIND, question='Are you making a claim (asking for benefits for your own household) or an objection (saying another household should not get benefits)?',
                options=[opt('claim', 'A claim for my household', claim), opt('objection', 'An objection about another household', objection)])
CLAIM_ONLY = kind_ask(None, SKIP)
OBJ_ONLY = kind_ask(SKIP, None)
SI_LANG = 'Write in Sinhala, Tamil or English'
SI_LANG_SI = 'සිංහලෙන්, දෙමළෙන් හෝ ඉංග්‍රීසියෙන් ලියන්න'

fields = [
    # ---- page 1 ----
    f('submission-type', '01', 'about', 0, box(454, 424, 896, 490), 'ඉදිරිපත් කරන පැමිණිල්ලේ ස්වභාවය (අදාළ පිළිතුර ඉදිරියේ ✓ ලකුණ යොදන්න)', 'Claim or objection', 'හිමිකම්පෑමක්ද විරෝධතාවක්ද', 'checkbox', 'always',
      'Tick one row: a claim for benefits for your own household, or an objection to benefits given to another household.',
      'එක් පේළියක් ලකුණු කරන්න: ඔබේ පවුලට ප්‍රතිලාභ ඉල්ලා හිමිකම්පෑමක්, නැතහොත් වෙනත් පවුලකට ප්‍රතිලාභ දීමට විරෝධතාවක්.',
      '✓', [TICK], [TICK_SI], ['Ticking both rows', 'Using one form for both a claim and an objection'], exampleBox=box(792, 424, 894, 457),
      options=[('ප්‍රතිලාභ සඳහා හිමිකම්පෑමක් (claim)', box(792, 424, 894, 457), 'You think your household should get Aswesuma benefits (or a higher category) but was left out. Also fill Forms A and B.'),
               ('විරෝධතා ඉදිරිපත් කිරීමක් (objection)', box(792, 457, 894, 490), 'You think another household is getting benefits it should not. Also fill part 02 and Form C.')]),
    f('hh-number', '1.1', 'about', 0, box(483, 518, 896, 548), 'ගෘහ ඒකක අනුක්‍රමික අංකය (හිමිකම්පාන්නාගේ HH - QR අංකය) (විරෝධතාවයට ලක්වන්නාගේ HH - QR අංකය)', 'HH number', 'HH අංකය', 'number', 'always',
      'For a claim, write your own household\'s HH number. For an objection, write the HH number of the household you are objecting to, if you know it. One character per box after the printed "HH".',
      'හිමිකම්පෑමක් නම් ඔබේ පවුලේ HH අංකය ද, විරෝධතාවක් නම් විරෝධතාවයට ලක්වන පවුලේ HH අංකය (දන්නේ නම්) ද ලියන්න. මුද්‍රිත "HH" ට පසු එක් කොටුවකට එක් අක්ෂරයක් බැගින්.',
      '0000012345', [ONE, 'Do not write "HH" again: it is printed'], [ONE_SI, '"HH" නැවත ලියන්න එපා; එය මුද්‍රණය කර ඇත'], ['Writing your NIC number here'],
      ask=kind_ask('Write your own household\'s HH number from your Aswesuma survey slip or SMS.', 'Write the HH number of the household you object to, if you know it. Otherwise leave it blank.')),
    f('full-name', '1.2', 'about', 0, box(454, 590, 896, 679), 'සම්පූර්ණ නම (හිමිකම්පාන්නාගේ/විරෝධතා ඉදිරිපත්කරන්නාගේ)', 'Your full name', 'ඔබේ සම්පූර්ණ නම', 'full_name', 'always',
      'Write your own full name (you are the person claiming or objecting), one letter per box, leaving a box between words.', 'ඔබේ (හිමිකම්පාන්නාගේ හෝ විරෝධතා ඉදිරිපත් කරන්නාගේ) සම්පූර්ණ නම එක් කොටුවකට එක් අකුරක් බැගින් ලියන්න.',
      'ASHAN BANDARA PERERA', [ONE, GAP, SI_LANG], [ONE_SI, GAP_SI, SI_LANG_SI], ['Writing the name of the household you object to'], rows=3),
    f('nic', '1.3', 'about', 0, box(454, 709, 808, 738), 'ජාතික හැඳුනුම්පත් අංකය (හිමිකම්පාන්නාගේ/විරෝධතා ඉදිරිපත්කරන්නාගේ)', 'Your NIC number', 'ඔබේ හැඳුනුම්පත් අංකය', 'nic', 'always',
      'Write your NIC number, one character per box.', 'ඔබේ හැඳුනුම්පත් අංකය එක් කොටුවකට එක් අක්ෂරයක් ලෙස ලියන්න.',
      '199610312345', [ONE], [ONE_SI], ['Skipping a digit']),
    f('date-of-birth', '1.4', 'about', 0, box(454, 784, 691, 813), 'උපන් දිනය (හිමිකම්පාන්නාගේ)', 'Your date of birth (claims only)', 'ඔබේ උපන් දිනය (හිමිකම්පෑම් සඳහා පමණි)', 'date', 'conditional',
      'For a claim: write your date of birth, one digit per box (day, month, year).', 'හිමිකම්පෑමක් නම්: ඔබේ උපන් දිනය එක් කොටුවකට එක් ඉලක්කමක් බැගින් (දිනය, මාසය, වර්ෂය) ලියන්න.',
      '12041996', [ONE, 'Day, month, year'], [ONE_SI, 'දිනය, මාසය, වර්ෂය'], [], condition='Only for a claim', ask=CLAIM_ONLY),
    f('address', '1.5', 'about', 0, box(454, 851, 896, 939), 'ලිපිනය (හිමිකම්පාන්නාගේ / විරෝධතා ඉදිරිපත්කරන්නාගේ)', 'Your address', 'ඔබේ ලිපිනය', 'address', 'always',
      'Write your own address, one letter per box, using up to three rows.', 'ඔබේ ලිපිනය එක් කොටුවකට එක් අකුරක් බැගින් පේළි තුනක් දක්වා ලියන්න.',
      '12 TEMPLE ROAD MAHARAGAMA', [ONE, GAP], [ONE_SI, GAP_SI], [], rows=3),
    f('phone-home', '1.6', 'about', 0, box(94, 1025, 447, 1055), 'දුරකථන අංකය: ගෘහස්ථ', 'Home phone', 'නිවසේ දුරකථන අංකය', 'phone', 'optional',
      'Write a landline number, if you have one.', 'නිවසේ දුරකථනයක් ඇත්නම් එහි අංකය ලියන්න.', '0112345678', [ONE], [ONE_SI], []),
    f('phone-mobile', '1.6', 'about', 0, box(541, 1025, 895, 1055), 'දුරකථන අංකය: ජංගම', 'Mobile number', 'ජංගම දුරකථන අංකය', 'phone', 'always',
      'Write a mobile number WBB can call or text about your claim or objection.', 'ඔබේ හිමිකම්පෑම හෝ විරෝධතාව ගැන අමතන්න හෝ SMS කිරීමට හැකි ජංගම අංකයක් ලියන්න.',
      '0771234567', [ONE, '10 digits starting with 0'], [ONE_SI, '0 න් ආරම්භ වන ඉලක්කම් 10'], ['Leaving out a digit']),
    f('province', '1.7', 'about', 0, box(455, 1103, 897, 1133), 'පළාත', 'Province', 'පළාත', 'place', 'always',
      'Write the province you live in.', 'ඔබ පදිංචි පළාත ලියන්න.', 'බස්නාහිර', [], [], [], free=True),
    # ---- page 2 ----
    f('district', '1.8', 'about-2', 1, box(462, 91, 904, 121), 'දිස්ත්‍රික්කය', 'District', 'දිස්ත්‍රික්කය', 'district', 'always',
      'Write your district.', 'ඔබේ දිස්ත්‍රික්කය ලියන්න.', 'කොළඹ', [], [], [], free=True),
    f('ds-division', '1.9', 'about-2', 1, box(462, 149, 904, 178), 'ප්‍රාදේශීය ලේකම් කොට්ඨාසය', 'Divisional Secretariat division', 'ප්‍රාදේශීය ලේකම් කොට්ඨාසය', 'place', 'always',
      'Write your Divisional Secretariat division.', 'ඔබේ ප්‍රාදේශීය ලේකම් කොට්ඨාසය ලියන්න.', 'මහරගම', [], [], [], free=True),
    f('gn-division', '1.10', 'about-2', 1, box(462, 215, 904, 245), 'ග්‍රාම නිලධාරී කොට්ඨාසය', 'Grama Niladhari division', 'ග්‍රාම නිලධාරී කොට්ඨාසය', 'place', 'always',
      'Write your Grama Niladhari division.', 'ඔබේ ග්‍රාම නිලධාරී කොට්ඨාසය ලියන්න.', 'මහරගම බටහිර', [], [], [], free=True),
    f('objection-type', '02', 'objection', 1, box(462, 260, 904, 326), 'විරෝධතාවයේ ස්වභාවය (අදාළ පිළිතුර ඉදිරියේ ✓ ලකුණ යොදන්න)', 'What your objection is about', 'විරෝධතාවයේ ස්වභාවය', 'checkbox', 'conditional',
      'For an objection only: tick the reason.', 'විරෝධතාවක් නම් පමණක් හේතුව ලකුණු කරන්න.', '✓', [TICK], [TICK_SI], ['Filling this for a claim'],
      condition='Only for an objection', exampleBox=box(859, 260, 903, 293), ask=OBJ_ONLY,
      options=[('නුසුදුසු අයට ප්‍රතිලාභ ලැබීම', box(859, 260, 903, 293), 'Someone who is not eligible is receiving benefits.'),
               ('පවුල් ඒකකය පිළිබඳ වැරදි තොරතුරු ලබාදීම', box(859, 293, 903, 326), 'A household gave wrong information about itself (members, income, assets…).')]),
    f('objected-name', '2.1', 'objection', 1, box(462, 360, 904, 449), 'සම්පූර්ණ නම (විරෝධතාවයට ලක්වන්නාගේ)', 'Name of the person you object to', 'විරෝධතාවයට ලක්වන්නාගේ නම', 'full_name', 'conditional',
      'For an objection: write the full name of the head of the household you object to, one letter per box.', 'විරෝධතාවක් නම්: විරෝධතාවයට ලක්වන පවුලේ ප්‍රධානියාගේ සම්පූර්ණ නම එක් කොටුවකට එක් අකුරක් බැගින් ලියන්න.',
      '', [ONE, GAP], [ONE_SI, GAP_SI], ['Writing your own name here'], condition='Only for an objection', rows=3, ask=OBJ_ONLY),
    f('objected-address', '2.2', 'objection', 1, box(462, 482, 904, 571), 'පදිංචි ලිපිනය (විරෝධතාවයට ලක්වන්නාගේ)', 'Their address', 'ඔවුන්ගේ පදිංචි ලිපිනය', 'address', 'conditional',
      'For an objection: write that household\'s address.', 'විරෝධතාවක් නම්: එම පවුලේ ලිපිනය ලියන්න.', '', [ONE, GAP], [ONE_SI, GAP_SI], [],
      condition='Only for an objection', rows=3, ask=OBJ_ONLY),
    f('objected-ds', '2.3', 'objection', 1, box(462, 602, 904, 632), 'ප්‍රදේශීය ලේකම් කොට්ඨාසය (විරෝධතාවයට ලක්වන්නාගේ)', 'Their Divisional Secretariat division', 'ඔවුන්ගේ ප්‍රාදේශීය ලේකම් කොට්ඨාසය', 'place', 'conditional',
      'For an objection: write their Divisional Secretariat division.', 'විරෝධතාවක් නම්: ඔවුන්ගේ ප්‍රාදේශීය ලේකම් කොට්ඨාසය ලියන්න.', '', [], [], [],
      condition='Only for an objection', ask=OBJ_ONLY, free=True),
    f('objected-gn', '2.4', 'objection', 1, box(462, 661, 904, 691), 'ග්‍රාම නිලධාරී කොට්ඨාසය (විරෝධතාවයට ලක්වන්නාගේ)', 'Their Grama Niladhari division', 'ඔවුන්ගේ ග්‍රාම නිලධාරී කොට්ඨාසය', 'place', 'conditional',
      'For an objection: write their Grama Niladhari division.', 'විරෝධතාවක් නම්: ඔවුන්ගේ ග්‍රාම නිලධාරී කොට්ඨාසය ලියන්න.', '', [], [], [],
      condition='Only for an objection', ask=OBJ_ONLY, free=True),
    f('description', '03', 'description', 1, box(116, 762, 898, 1314), 'හිමිකම්පෑම් / විරෝධතාවය පිළිබඳ කෙටියෙන් සඳහන් කරන්න (වචන 200 ට අඩුවෙන්)', 'Explain your claim or objection', 'හිමිකම්පෑම හෝ විරෝධතාව කෙටියෙන් පැහැදිලි කරන්න', 'text', 'always',
      'In under 200 words, say why: for a claim, what about your household was missed or is wrong (income, illness, disability, members); for an objection, why that household should not get benefits. Give facts, not opinions.',
      'වචන 200කට අඩුවෙන් හේතුව ලියන්න: හිමිකම්පෑමක් නම් ඔබේ පවුල ගැන මගහැරුණු හෝ වැරදි දේ (ආදායම, රෝග, ආබාධ, සාමාජිකයින්); විරෝධතාවක් නම් එම පවුලට ප්‍රතිලාභ නොලැබිය යුතු හේතුව. මතයන් නොව කරුණු දක්වන්න.',
      'Our household income fell after my father became ill in 2025. We have 4 members and no regular income.', ['Under 200 words', 'Facts you can support with documents'], ['වචන 200ට අඩුවෙන්', 'ලියකියවිලි මගින් සනාථ කළ හැකි කරුණු'],
      ['Writing more than 200 words', 'Personal complaints about officers instead of facts'], free=True),
    # ---- page 3 ----
    f('contact-method', '04', 'contact', 2, box(154, 151, 867, 187), 'වැඩි විස්තර/ නැවත දැනුම්දීම කළ යුතු ආකාරය (අදාළ පිළිතුර ඉදිරියේ ✓ ලකුණ යොදන්න)', 'How WBB should contact you', 'ඔබව සම්බන්ධ කරගත යුතු ආකාරය', 'checkbox', 'always',
      'Tick how you want to be told about the result: by phone call, SMS or post.', 'ප්‍රතිඵලය ඔබට දැනුම් දිය යුතු ආකාරය ලකුණු කරන්න: දුරකථන ඇමතුම, කෙටි පණිවිඩ හෝ තැපෑල.',
      '✓', [TICK], [TICK_SI], ['Ticking SMS without giving a mobile number in 1.6'], exampleBox=box(547, 155, 624, 183),
      options=[('දුරකථනයෙන් (phone)', box(309, 155, 386, 183), 'WBB calls you on the number in 1.6.'),
               ('කෙටි පණිවිඩ (SMS)', box(547, 155, 624, 183), 'WBB sends a text message to your mobile number in 1.6.'),
               ('තැපෑලෙන් (post)', box(788, 155, 865, 183), 'WBB writes to your address in 1.5.')]),
    f('signature', None, 'sign', 2, box(125, 445, 450, 476), 'අත්සන (හිමිකම්පාන්නාගේ / විරෝධතා ඉදිරිපත්කරන්නා)', 'Your signature', 'ඔබේ අත්සන', 'signature', 'always',
      'Sign on the dotted line to certify that the information is true and correct.', 'ඉහත තොරතුරු සත්‍ය හා නිවැරදි බව සහතික කිරීමට තිත් රේඛාව මත අත්සන් කරන්න.',
      'A.B.Perera', ['Sign only after checking every answer'], ['සියලු පිළිතුරු පරීක්ෂා කිරීමෙන් පසු පමණක් අත්සන් කරන්න'], ['Forgetting to sign']),
    f('date', None, 'sign', 2, box(675, 455, 900, 482), 'දිනය', 'Date', 'දිනය', 'date', 'always',
      "Write today's date.", 'අද දිනය ලියන්න.', '08/12/2026', [], [], ['Leaving the date empty'], free=True),
    f('form-a-address-changed', 'A 1.1', 'form-a', 2, box(602, 693, 765, 723), 'ලිපිනයේ වෙනසක් තිබේද? (සංගණන අවස්ථාවේදී පදිංචිව සිටි)', 'Form A: has your address changed since the survey?', 'A පෝරමය: සංගණනයෙන් පසු ලිපිනය වෙනස් වූවාද?', 'checkbox', 'conditional',
      'Claims only: tick ඔව් (Yes) if you have moved since your house was surveyed, otherwise නැත (No).', 'හිමිකම්පෑම් සඳහා පමණි: සංගණනයෙන් පසු පදිංචිය මාරු කළේ නම් ඔව්, නැතිනම් නැත ලකුණු කරන්න.',
      '✓', [TICK], [TICK_SI], [], condition='Only for a claim', exampleBox=box(732, 695, 764, 721), ask=CLAIM_ONLY,
      options=[('ඔව් (Yes)', box(640, 695, 671, 721), 'You moved after the survey. Write the new address in 1.2.'),
               ('නැත (No)', box(732, 695, 764, 721), 'You still live at the address where you were surveyed.')]),
    f('form-a-new-address', 'A 1.2', 'form-a', 2, box(200, 735, 960, 782), 'නව ලිපිනය', 'Form A: your new address', 'A පෝරමය: නව ලිපිනය', 'address', 'conditional',
      'Only if your address changed: write the new address on the dotted lines.', 'ලිපිනය වෙනස් වූයේ නම් පමණක් තිත් රේඛා මත නව ලිපිනය ලියන්න.',
      '', [], [], [], condition='Only for a claim, if your address changed', free=True,
      ask=dict(id='address-changed', question='Has your address changed since your house was surveyed?', options=[
          dict(value='yes', label='Yes', whatToWrite=None), dict(value='no', label='No', whatToWrite=SKIP, skip=True)])),
    f('form-a-members-changed', 'A 1.3', 'form-a', 2, box(491, 806, 653, 835), 'පවුලේ සාමාජිකයන් සංඛ්‍යාවේ වෙනසක් තිබේද? (සංගණන අවස්ථාවේදී ලබාදුන් තොරතුරු අනුව)', 'Form A: has the number of household members changed?', 'A පෝරමය: සාමාජික සංඛ්‍යාව වෙනස් වූවාද?', 'checkbox', 'conditional',
      'Claims only: tick ඔව් (Yes) if someone joined or left the household since the survey (birth, death, marriage, moving), otherwise නැත (No).',
      'හිමිකම්පෑම් සඳහා පමණි: සංගණනයෙන් පසු කෙනෙකු පවුලට එක් වූයේ හෝ ඉවත් වූයේ නම් (උපත, මරණය, විවාහය, පදිංචිය මාරු වීම) ඔව්, නැතිනම් නැත ලකුණු කරන්න.',
      '✓', [TICK], [TICK_SI], [], condition='Only for a claim', exampleBox=box(621, 808, 653, 833), ask=CLAIM_ONLY,
      options=[('ඔව් (Yes)', box(529, 808, 560, 833), 'The number of people in your household is different from the survey.'),
               ('නැත (No)', box(621, 808, 653, 833), 'The household has the same members as at the survey.')]),
    f('form-a-total-members', 'A 1.4', 'form-a', 2, box(370, 850, 440, 879), 'පවුලේ මුළු සාමාජිකයන් ගණන', 'Form A: total household members now', 'A පෝරමය: දැන් පවුලේ මුළු සාමාජික ගණන', 'number', 'conditional',
      'Claims only: write how many people are in your household now, including you. It must match the rows you fill in Form B.',
      'හිමිකම්පෑම් සඳහා පමණි: ඔබ ඇතුළුව දැන් පවුලේ සිටින මුළු සාමාජික ගණන ලියන්න. එය B පෝරමයේ පේළි ගණනට ගැළපිය යුතුය.',
      '4', ['Must match Form B'], ['B පෝරමයට ගැළපිය යුතුය'], ['A number that differs from Form B'], condition='Only for a claim', ask=CLAIM_ONLY, free=True),
    f('form-c-grounds', 'C 1.1', 'form-c', 2, box(94, 1118, 833, 1267), 'විරෝධතාවය ඉදිරිපත් කරන්නේ කුමන කරුණුවලටද යන්න ඇතුලත් කරන්න (අදාළ පිළිතුර ඉදිරියෙන් ✓ ලකුණ යොදන්න)', 'Form C: grounds for your objection', 'C පෝරමය: විරෝධතාවයේ කරුණු', 'checkbox', 'conditional',
      'Objections only: tick every ground that applies to the household you object to. For 07 (other), write the reason on the dotted line.',
      'විරෝධතා සඳහා පමණි: විරෝධතාවයට ලක්වන පවුලට අදාළ සියලු කරුණු ලකුණු කරන්න. 07 (වෙනත්) නම් හේතුව තිත් රේඛාව මත ලියන්න.',
      '✓', ['Tick every ground that applies'], ['අදාළ සියලු කරුණු ලකුණු කරන්න'], ['Ticking a ground you cannot explain in part 03'], condition='Only for an objection',
      exampleBox=box(394, 1118, 449, 1157), ask=OBJ_ONLY, free=True,
      options=[('01 පවුලේ ආදායම වියදම (income and spending)', box(394, 1118, 449, 1157), 'The household earns or spends more than it reported.'),
               ('02 පවුලේ සෞඛ්‍ය (health)', box(394, 1157, 449, 1194), 'Health or disability details were reported wrongly.'),
               ('03 ජීවත්වන නිවස (house)', box(394, 1194, 449, 1230), 'Their house is better than reported (size, materials, facilities).'),
               ('04 අයදුම්කරු හෝ පවුල (applicant or household)', box(394, 1230, 449, 1267), 'The applicant or the household members are not as reported.'),
               ('05 පවුලේ වත්කම් (assets: land, vehicles, livestock)', box(776, 1118, 831, 1181), 'They own paddy or other land, vehicles or animals they did not report.'),
               ('06 අධ්‍යාපන තත්ත්වය (education)', box(776, 1181, 831, 1222), 'Members\' education was reported wrongly.'),
               ('07 වෙනත් කරුණක් (other)', box(776, 1222, 831, 1267), 'Another reason: write it on the dotted line under 07.')]),
]
sections = [
    section('about', '01: About your claim or objection, and you', '01: පැමිණිල්ල සහ ඔබ ගැන', 0, box(40, 410, 910, 1140)),
    section('about-2', '01 (continued): where you live', '01 (ඉතිරිය): පදිංචි ප්‍රදේශය', 1, box(40, 80, 910, 250)),
    section('objection', '02: Only for an objection: the household you object to', '02: විරෝධතා සඳහා පමණි: විරෝධතාවයට ලක්වන පවුල', 1, box(40, 255, 910, 700)),
    section('description', '03: Explain briefly', '03: කෙටියෙන් පැහැදිලි කරන්න', 1, box(40, 730, 910, 1340)),
    section('contact', '04: How to contact you', '04: ඔබව සම්බන්ධ කරගන්නා ආකාරය', 2, box(40, 85, 910, 195)),
    section('sign', 'Signature and date', 'අත්සන සහ දිනය', 2, box(40, 360, 910, 515)),
    section('form-a', 'Form A: only for a claim', 'A පෝරමය: හිමිකම්පෑම් සඳහා පමණි', 2, box(54, 591, 970, 922)),
    section('form-c', 'Form C: only for an objection', 'C පෝරමය: විරෝධතා සඳහා පමණි', 2, box(53, 974, 970, 1292)),
]
write(os.path.join(sys.argv[1], 'aswesuma-claim.json'),
    id='aswesuma-claim', title='Aswesuma: main application for claims and objections (with Forms A and C)',
    titleSi='හිමිකම්පෑම් / විරෝධතා ඉදිරිපත් කිරීමේ ප්‍රධාන අයදුම්පත (A සහ C පෝරම සමඟ)',
    titleTa='அஸ்வெசும: உரிமைகோரல்கள் / ஆட்சேபனைகளைச் சமர்ப்பிப்பதற்கான பிரதான விண்ணப்பம் (A, C படிவங்களுடன்)',
    serviceIds=['aswesuma-appeal'], file='/forms/aswesuma-claim.pdf', cellPitch=29.5,
    source=dict(url='https://www.wbb.gov.lk/backend/assets/publications/web/20261030/01%20%E0%B7%84%E0%B7%92%E0%B6%B8%E0%B7%92%E0%B6%9A%E0%B6%B8%E0%B7%8A%E0%B6%B4%E0%B7%91%E0%B6%B8%E0%B7%8A,%20%E0%B7%80%E0%B7%92%E0%B6%BB%E0%B7%9D%E0%B6%B0%E0%B6%AD%E0%B7%8F%20%E0%B6%89%E0%B6%AF%E0%B7%92%E0%B6%BB%E0%B7%92%E0%B6%B4%E0%B6%AD%E0%B7%8A%20%E0%B6%9A%E0%B7%92%E0%B6%BB%E0%B7%93%E0%B6%B8%E0%B7%9A%20%E0%B6%85%E0%B6%BA%E0%B6%AF%E0%B7%94%E0%B6%B8%E0%B7%8A%E0%B6%B4%E0%B6%AD%E0%B7%8A_%E0%B6%BB%E0%B6%BA%20Final.pdf', retrievedAt='2026-12-08'),
    pages=[dict(index=i, widthPt=595.276, heightPt=841.89) for i in range(3)],
    sections=sections, fields=fields)
