# Authors src/data/forms/b63.json and b63a.json (Registrar General's Department copy/search requests) from boxes measured on
# 1000 px wide renders. B63 (birth) and B63a (death) share one layout, so one script writes both.
# usage: python scripts/forms/rgd-copy-reviewed.py src/data/forms
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from reviewed_common import *

out_dir = sys.argv[1]
FEES = 'The form prints LKR 100 per copy when you give the registration date or entry number, and LKR 200 when the office must search up to two years of registers. Check the current fee before paying.'
PAY = 'Pay in cash at the office, or for a postal application deposit the fee to the Registrar General\'s Bank of Ceylon account shown on the form and attach the receipt.'
SEARCH_ASK = lambda event: dict(id='know-entry', question=f'Do you know the {event} registration number or date (it is printed on an old certificate)?', options=[
    dict(value='yes', label='Yes', whatToWrite=None),
    dict(value='no', label='No, the office must search', whatToWrite=None),
])

def common_fields(kind, box, box2, H, H2, rows):
    """kind: 'birth' or 'death'. rows: measured px for each row of the table."""
    birth = kind == 'birth'
    ev = 'birth' if birth else 'death'
    F = []
    F.append(f('applicant-name-address', '1', 'request', 0, box(*rows['applicant']), 'Name of Applicant and Address', 'Your name and address', 'ඔබේ නම සහ ලිපිනය', 'address', 'always',
        'Write your own full name and the address where the certificate should be posted or where you can be contacted.',
        'ඔබේ සම්පූර්ණ නම සහ සහතිකය තැපැල් කළ යුතු හෝ ඔබව සම්බන්ධ කරගත හැකි ලිපිනය ලියන්න.',
        'A.B. PERERA, 12 TEMPLE ROAD, MAHARAGAMA', [CLEAR, SI_OK], [CLEAR_SI, SI_OK_SI],
        ['Writing the name of the person on the certificate here instead of your own', 'Leaving out the postal town'], free=True))
    F.append(f('person-full-name', '2', 'request', 0, box(*rows['name']),
        'Full name of person respecting whose birth application is made?' if birth else 'Full name of person respecting whose death application is made?',
        'Full name of the person on the certificate' if birth else 'Full name of the person who died', 'සහතිකයේ සඳහන් පුද්ගලයාගේ සම්පූර්ණ නම' if birth else 'මියගිය පුද්ගලයාගේ සම්පූර්ණ නම', 'full_name', 'always',
        'Write the full name exactly as it was registered. If the certificate is for you, this is your own name as on your birth certificate.' if birth else 'Write the full name of the person who died, exactly as it was registered.',
        'ලියාපදිංචි කළ පරිදිම සම්පූර්ණ නම ලියන්න. සහතිකය ඔබ සඳහා නම්, ඔබේ උප්පැන්න සහතිකයේ ඇති ඔබේම නම ලියන්න.' if birth else 'මියගිය පුද්ගලයාගේ සම්පූර්ණ නම ලියාපදිංචි කළ පරිදිම ලියන්න.',
        'ASHAN BANDARA PERERA' if birth else 'SUNIL PERERA', ['Full name, not initials', 'Same spelling as in the register'], ['මුලකුරු නොව සම්පූර්ණ නම', 'ලේඛනයේ ඇති අක්ෂර වින්‍යාසයම'],
        ['Writing only initials', 'Using a later or married name that is not in the register'], free=True))
    F.append(f('sex', None, 'request', 0, box(*rows['sex']), 'Sex', 'Sex', 'ස්ත්‍රී/පුරුෂ භාවය', 'text', 'always',
        'Write Male or Female.', 'පුරුෂ හෝ ස්ත්‍රී ලෙස ලියන්න.', 'MALE', [], [], ['Leaving it blank'], free=True))
    if birth:
        F.append(f('copies', None, 'request', 0, box(*rows['copies']), 'No. of Copies required', 'Number of copies', 'අවශ්‍ය පිටපත් ගණන', 'number', 'always',
            'Write how many certified copies you need. You pay the fee for each copy.', 'ඔබට අවශ්‍ය සහතික කළ පිටපත් ගණන ලියන්න. එක් එක් පිටපත සඳහා ගාස්තුව ගෙවිය යුතුය.',
            '2', ['A number, e.g. 1 or 2', 'Pay the fee for every copy'], ['අංකයක්, උදා: 1 හෝ 2', 'සෑම පිටපතකටම ගාස්තුව ගෙවන්න'], ['Paying for fewer copies than you ask for'], free=True))
    F.append(f('date-of-event', '3', 'event', 0, box(*rows['date']), 'Date of Birth' if birth else 'Date of Death', 'Date of birth' if birth else 'Date of death', 'උපන් දිනය' if birth else 'මරණය සිදු වූ දිනය', 'date', 'always',
        'Write the day, month and year of the ' + ev + '. If you are not sure, give the closest date you know.',
        ('උපන්' if birth else 'මරණය සිදු වූ') + ' දිනය, මාසය සහ වර්ෂය ලියන්න. නිශ්චිතව නොදන්නේ නම් දන්නා ළඟම දිනය ලියන්න.',
        '1996-04-12' if birth else '2024-03-05', ['Day, month and year', 'Write the year in full (4 digits)'], ['දිනය, මාසය සහ වර්ෂය', 'වර්ෂය ඉලක්කම් 4න් ලියන්න'],
        ['Writing the registration date instead of the date of the ' + ev], free=True))
    F.append(f('place-of-event', '3', 'event', 0, box(*rows['place']), 'Place of occurrence (Hospital, House No. and Street, Town or Village or name of Estate)',
        'Where the ' + ev + ' happened', ('උපත' if birth else 'මරණය') + ' සිදු වූ ස්ථානය', 'place', 'always',
        'Write the hospital name, or the house number and street, and the town, village or estate where the ' + ev + ' happened.',
        'රෝහලේ නම, නැතහොත් නිවසේ අංකය සහ වීදිය, සහ ' + ('උපත' if birth else 'මරණය') + ' සිදු වූ නගරය, ගම හෝ වත්ත ලියන්න.',
        'CASTLE STREET HOSPITAL, COLOMBO' if birth else '12 TEMPLE ROAD, MAHARAGAMA', [CLEAR], [CLEAR_SI], ['Writing your current address instead of where the ' + ev + ' happened'], free=True))
    if not birth:
        F.append(f('cause-of-death', '4', 'event', 0, box(*rows['cause']), 'Cause of Death (If known)', 'Cause of death (if known)', 'මරණයට හේතුව (දන්නේ නම්)', 'text', 'optional',
            'If you know it, write the cause of death as shown on the death certificate. Otherwise leave it blank.', 'දන්නේ නම්, මරණ සහතිකයේ ඇති පරිදි මරණයට හේතුව ලියන්න. නැතිනම් හිස්ව තබන්න.',
            'HEART ATTACK', [], [], ['Guessing a cause you are not sure of'], free=True))
        F.append(f('copies', None, 'event', 0, box(*rows['copies']), 'No. of Copies required', 'Number of copies', 'අවශ්‍ය පිටපත් ගණන', 'number', 'always',
            'Write how many certified copies you need. You pay the fee for each copy.', 'ඔබට අවශ්‍ය සහතික කළ පිටපත් ගණන ලියන්න. එක් එක් පිටපත සඳහා ගාස්තුව ගෙවිය යුතුය.',
            '2', ['A number, e.g. 1 or 2', 'Pay the fee for every copy'], ['අංකයක්, උදා: 1 හෝ 2', 'සෑම පිටපතකටම ගාස්තුව ගෙවන්න'], ['Paying for fewer copies than you ask for'], free=True))
    n = 4 if birth else 7
    F.append(f('registrar-division', str(n), 'register', 0, box(*rows['division']), "Registrar's Division", "Registrar's division", 'රෙජිස්ට්‍රාර් කොට්ඨාසය', 'place', 'always',
        'Write the registrar\'s division where the ' + ev + ' was registered. It is printed on any earlier certificate; if you do not know, ask the Divisional Secretariat for the place of the ' + ev + '.',
        ('උපත' if birth else 'මරණය') + ' ලියාපදිංචි කළ රෙජිස්ට්‍රාර් කොට්ඨාසය ලියන්න. එය පැරණි සහතිකයක සඳහන් වේ; නොදන්නේ නම් ප්‍රාදේශීය ලේකම් කාර්යාලයෙන් විමසන්න.',
        'MAHARAGAMA', [CLEAR], [CLEAR_SI], ['Writing the district instead of the registrar\'s division'], free=True))
    F.append(f('revenue-district', None, 'register', 0, box(*rows['district']), 'Revenue District', 'District', 'ආදායම් දිස්ත්‍රික්කය', 'district', 'always',
        'Write the district where the ' + ev + ' was registered.', ('උපත' if birth else 'මරණය') + ' ලියාපදිංචි කළ දිස්ත්‍රික්කය ලියන්න.',
        'COLOMBO', [], [], ['Writing the province instead of the district'], free=True))
    F.append(f('registration-entry', str(n + 1), 'register', 0, box(*rows['entry']), 'No. and date of Registration Entry (If known)', 'Registration number and date (if known)', 'ලියාපදිංචි අංකය සහ දිනය (දන්නේ නම්)', 'number', 'optional',
        'If you have an old certificate, copy the entry number and the registration date from it. This makes the cheaper LKR 100 fee apply.',
        'පැරණි සහතිකයක් තිබේ නම් එහි ඇති ලියාපදිංචි අංකය සහ ලියාපදිංචි කළ දිනය පිටපත් කරන්න. එවිට අඩු ගාස්තුව (රු. 100) අදාළ වේ.',
        'No. 1234, 1996-04-20', ['Entry number and registration date, from an earlier certificate'], ['පැරණි සහතිකයක ඇති ලියාපදිංචි අංකය සහ දිනය'],
        ['Writing your NIC number here', 'Writing the date of ' + ev + ' instead of the registration date'], free=True,
        ask=dict(id='know-entry', question=f'Do you know the registration number or date of the {ev} (it is printed on an old certificate)?', options=[
            dict(value='yes', label='Yes', whatToWrite='Copy the entry number and registration date from the old certificate.'),
            dict(value='no', label='No', whatToWrite=SKIP + ' Fill the search period instead.', skip=True)])))
    F.append(f('search-period', None, 'register', 0, box(*rows['search']), 'Period of search desired, if any. (The maximum period of search is limited to 2 years.)', 'Years to search (if you do not know the entry)', 'සෙවිය යුතු කාලය (ලියාපදිංචි අංකය නොදන්නේ නම්)', 'text', 'conditional',
        'If you do not know the registration number or date, write the period the office should search, at most two years.', 'ලියාපදිංචි අංකය හෝ දිනය නොදන්නේ නම්, සෙවිය යුතු කාලය ලියන්න. උපරිමය අවුරුදු දෙකකි.',
        '1996 TO 1997', ['At most 2 years'], ['උපරිම අවුරුදු 2යි'], ['Asking for more than two years', 'Filling this when you already know the entry number'],
        condition='Only if you do not know the registration number or date', free=True,
        ask=dict(id='know-entry', question=f'Do you know the registration number or date of the {ev} (it is printed on an old certificate)?', options=[
            dict(value='yes', label='Yes', whatToWrite=SKIP, skip=True),
            dict(value='no', label='No', whatToWrite='Write the years the office should search, for example 1996 TO 1997. At most two years.')])))
    F.append(f('father-name', str(n - 2) if not birth else '6', 'parents', 0, box(*rows['father']), "Father's full name" + ('' if birth else ' (If known)'), "Father's full name", 'පියාගේ සම්පූර්ණ නම', 'full_name', 'always' if birth else 'optional',
        "Write the father's full name as it was registered.", 'ලියාපදිංචි කළ පරිදි පියාගේ සම්පූර්ණ නම ලියන්න.',
        'KAMAL PERERA' if birth else 'PIYADASA PERERA', ['Full name, not initials'], ['මුලකුරු නොව සම්පූර්ණ නම'], ['Writing only initials'], free=True))
    F.append(f('mother-name', str(n - 1) if not birth else '7', 'parents', 0, box(*rows['mother']), "Mother's full name (maiden name)" if birth else "Mother's full name (If known)", "Mother's full name" + (' (maiden name)' if birth else ''), 'මවගේ සම්පූර්ණ නම' + (' (විවාහයට පෙර)' if birth else ''), 'full_name', 'always' if birth else 'optional',
        "Write the mother's full name" + (' before marriage (maiden name).' if birth else ' as it was registered.'), 'මවගේ ' + ('විවාහයට පෙර ' if birth else '') + 'සම්පූර්ණ නම ලියන්න.',
        'NIROSHA SILVA', ['Use the maiden name' if birth else 'Full name, not initials'], ['විවාහයට පෙර නම' if birth else 'මුලකුරු නොව සම්පූර්ණ නම'], ["Writing the mother's married surname" if birth else 'Writing only initials'], free=True))
    F.append(f('amount-paid', '8' if birth else '9', 'payment', 0, box(*rows['amount']), 'Amount of money paid for charges  Rs.', 'Fee you paid', 'ගෙවූ ගාස්තුව', 'number', 'always',
        'Write the total fee you paid (fee per copy × number of copies). ' + FEES, 'ඔබ ගෙවූ මුළු ගාස්තුව ලියන්න (එක් පිටපතක ගාස්තුව × පිටපත් ගණන).',
        '200', ['Fee × number of copies', 'Attach the bank receipt for a postal application'], ['ගාස්තුව × පිටපත් ගණන', 'තැපැල් අයදුම්පතකට බැංකු රිසිට්පත අමුණන්න'],
        ['Paying by ATM or online transfer, which the office does not accept', 'Forgetting the receipt'], free=True))
    # page 2
    F.append(f('authorisation', None, 'sign', 1, box2(*rows['auth']), 'I authorise the Registrar-General and the officers of the Registrar-General\'s Department to make search on my behalf… (To be struck off if applicant makes the search.)',
        'Permission for the office to search', 'කාර්යාලයට සෙවීමට අවසරය', 'text', 'conditional',
        'Leave this paragraph as it is if the office will search the registers for you. Strike it out only if you will search the registers yourself.',
        'කාර්යාලය ඔබ වෙනුවෙන් ලේඛන සොයන්නේ නම් මෙම ඡේදය එලෙසම තබන්න. ඔබම සොයන්නේ නම් පමණක් එය කපා හරින්න.',
        '', ['Strike out only if you search yourself'], ['ඔබම සොයන්නේ නම් පමණක් කපා හරින්න'], ['Striking it out when you want the office to search'],
        condition='Strike out only if you will search the registers yourself', free=True,
        ask=dict(id='self-search', question='Will you search the registers yourself?', options=[
            dict(value='no', label='No, the office searches', whatToWrite='Leave this paragraph as it is.', skip=True),
            dict(value='yes', label='Yes, I search myself', whatToWrite='Draw one line through this paragraph.')])))
    F.append(f('date', None, 'sign', 1, box2(*rows['sigdate']), 'Date', 'Date you sign', 'අත්සන් කරන දිනය', 'date', 'always',
        "Write today's date.", 'අද දිනය ලියන්න.', '08/12/2026', ['Day/month/year'], ['දිනය/මාසය/වර්ෂය'], ['Leaving the date empty'], free=True))
    F.append(f('signature', None, 'sign', 1, box2(*rows['sig']), 'Signature of Applicant', 'Your signature', 'ඔබේ අත්සන', 'signature', 'always',
        'Sign on the dotted line above "Signature of Applicant".', '"ඉල්ලුම්කරුගේ අත්සන" යන්නට ඉහළ තිත් රේඛාව මත අත්සන් කරන්න.',
        'A.B.Perera', ['Sign as on your NIC'], ['ඔබේ හැඳුනුම්පතේ ලෙස අත්සන් කරන්න'], ['Forgetting to sign'],
        mustMatch=[('req-birth-b63', 'applicantSignature')] if birth else None))
    return F

# ---- B63: birth (page 1 rendered 1000x1428, page 2 1000x1424) ----
b1, b2 = boxer(1428), boxer(1424)
rows = dict(
    applicant=(337, 365, 940, 431), name=(337, 437, 576, 562), sex=(691, 437, 756, 562), copies=(878, 437, 940, 562),
    date=(337, 568, 443, 680), place=(790, 568, 940, 680), division=(337, 686, 538, 755), district=(700, 686, 940, 755),
    entry=(337, 761, 442, 884), search=(790, 761, 940, 884), father=(337, 890, 940, 954), mother=(337, 960, 940, 1033),
    amount=(130, 1212, 330, 1245), auth=(50, 122, 955, 305), sigdate=(130, 330, 330, 372), sig=(690, 340, 935, 390),
)
fields = common_fields('birth', b1, b2, 1428, 1424, rows)
sections = [
    section('request', 'You and whose certificate', 'ඔබ සහ කාගේ සහතිකයද', 0, b1(62, 361, 942, 565)),
    section('event', 'Birth details', 'උපත් විස්තර', 0, b1(62, 565, 942, 683)),
    section('register', 'Where it was registered', 'ලියාපදිංචි කළ ස්ථානය', 0, b1(62, 683, 942, 887)),
    section('parents', 'Parents', 'දෙමාපියන්', 0, b1(62, 887, 942, 1036)),
    section('payment', 'Fee', 'ගාස්තුව', 0, b1(62, 1036, 942, 1322)),
    section('sign', 'Authorisation, date and signature', 'අවසරය, දිනය සහ අත්සන', 1, b2(45, 115, 960, 440)),
]
write(os.path.join(out_dir, 'b63.json'),
    id='b63', title='Form B 63: Application for a birth certificate or search of registers',
    titleSi='B 63 ආකෘතිය: උප්පැන්න සහතිකයක් ගැනීමේ සහ/හෝ ලේකම් පොත් සෙවීමේ ඉල්ලුම් පත්‍රය',
    titleTa='B 63 படிவம்: பிறப்புச் சான்றிதழ் அல்லது பதிவேடுகளைத் தேடுவதற்கான விண்ணப்பம்',
    serviceIds=['birth-certificate-copy'], file='/forms/b63.pdf',
    source=dict(url='https://www.rgd.gov.lk/web/images/pdf/birth/Application_for_birth_certificate_or_search_registeres_2017-04-25.pdf', retrievedAt='2026-12-08'),
    pages=[dict(index=0, widthPt=614.4, heightPt=877.44), dict(index=1, widthPt=616.32, heightPt=877.44)],
    sections=sections, fields=fields)

# ---- B63a: death (both pages rendered 1000x1334) ----
d1 = boxer(1334)
rows = dict(
    applicant=(329, 273, 926, 339), name=(329, 344, 732, 450), sex=(855, 344, 926, 450),
    date=(329, 455, 427, 556), place=(759, 455, 926, 556), cause=(329, 561, 703, 629), copies=(870, 561, 926, 629),
    father=(329, 634, 926, 695), mother=(329, 700, 926, 760), division=(329, 765, 513, 832), district=(642, 765, 926, 832),
    entry=(329, 837, 422, 950), search=(752, 837, 926, 950), amount=(100, 1092, 325, 1122),
    auth=(55, 60, 950, 225), sigdate=(140, 238, 300, 268), sig=(678, 255, 940, 296),
)
fields = common_fields('death', d1, d1, 1334, 1334, rows)
sections = [
    section('request', 'You and whose certificate', 'ඔබ සහ කාගේ සහතිකයද', 0, d1(60, 270, 928, 452)),
    section('event', 'Death details', 'මරණ විස්තර', 0, d1(60, 452, 928, 631)),
    section('parents', 'Parents of the person who died', 'මියගිය අයගේ දෙමාපියන්', 0, d1(60, 631, 928, 762)),
    section('register', 'Where it was registered', 'ලියාපදිංචි කළ ස්ථානය', 0, d1(60, 762, 928, 952)),
    section('payment', 'Fee', 'ගාස්තුව', 0, d1(60, 952, 928, 1224)),
    section('sign', 'Authorisation, date and signature', 'අවසරය, දිනය සහ අත්සන', 1, d1(50, 55, 955, 350)),
]
write(os.path.join(out_dir, 'b63a.json'),
    id='b63a', title='Form B 63a: Application for a death certificate or search of registers',
    titleSi='B 63a ආකෘතිය: මරණ සහතිකයක් ගැනීමේ සහ/හෝ ලේකම් පොත් සෙවීමේ ඉල්ලුම් පත්‍රය',
    titleTa='B 63a படிவம்: இறப்புச் சான்றிதழ் அல்லது பதிவேடுகளைத் தேடுவதற்கான விண்ணப்பம்',
    serviceIds=['death-certificate-copy'], file='/forms/b63a.pdf',
    source=dict(url='https://rgd.gov.lk/web/images/pdf/death/Application_for_death_certificate_or_search_registeres_2017-04-25.pdf', retrievedAt='2026-12-08'),
    pages=[dict(index=0, widthPt=620.16, heightPt=827.52), dict(index=1, widthPt=620.16, heightPt=827.52)],
    sections=sections, fields=fields)
