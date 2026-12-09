# Authors src/data/forms/b121.json, e41.json and marriage-notice.json (Registrar General's Department marriage forms)
# from boxes measured on 1000 px wide renders (node scripts/forms/render-pdf.mjs <pdf> <dir> 1000).
# usage: python scripts/forms/rgd-marriage-reviewed.py src/data/forms
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from reviewed_common import *

out_dir = sys.argv[1]
DOWNLOADS = 'https://www.rgd.gov.lk/web/images/application_forms/marriage/'
RETRIEVED = '2026-12-09'
FEES = ('The form prints LKR 100 per copy when you give the registration date or entry number and LKR 200 when the office must search up to two years of registers; '
        'RGD now lists LKR 120 per copy and LKR 250 for a search. Check the current fee before paying.')
FEES_SI = ('ආකෘතියේ ලියාපදිංචි දිනය හෝ අංකය දෙන විට පිටපතකට රු. 100 ක් සහ අවුරුදු දෙකක් දක්වා සෙවීමකට රු. 200 ක් ලෙස සඳහන් වේ; '
           'දැන් RGD පිටපතකට රු. 120 ක් සහ සෙවීමකට රු. 250 ක් ලෙස දක්වයි. ගෙවීමට පෙර වත්මන් ගාස්තුව තහවුරු කරගන්න.')
DATE = ['Day, month and year', 'Write the year in full (4 digits)']
DATE_SI = ['දිනය, මාසය සහ වර්ෂය', 'වර්ෂය ඉලක්කම් 4න් ලියන්න']

# ---------------------------------------------------------------- B121 ----
# page 1 rendered 1000x1315, page 2 1000x1316. Table rules (px): 280 358 456 534 592 660 722 791 854 980 1057 1127 1252; value column x 494-935.
p1, p2 = boxer(1315), boxer(1316)
LAW = dict(id='marriage-law', question='Under which law was the marriage registered?', options=[
    dict(value='general', label='General (registrar or church)', whatToWrite=None),
    dict(value='kandyan', label='Kandyan', whatToWrite=None),
    dict(value='muslim', label='Muslim', whatToWrite='This form is not for Muslim marriages. Use Form E41 (Muslim marriage or divorce certificate) instead.', skip=True),
])
def law(general=None, kandyan=None):
    a = json.loads(json.dumps(LAW))
    a['options'][0]['whatToWrite'] = general
    a['options'][1]['whatToWrite'] = kandyan
    return a
WHO = lambda yes_value, yes, no: dict(id='solemnized-by', question='Who solemnized the marriage?', options=[
    dict(value='registrar', label='A Registrar of Marriages', whatToWrite=yes if yes_value == 'registrar' else no, **({} if yes_value == 'registrar' else {'skip': True})),
    dict(value='clergyman', label='A clergyman, in a church', whatToWrite=yes if yes_value == 'clergyman' else no, **({} if yes_value == 'clergyman' else {'skip': True})),
])
KNOW_DATE = lambda yes, no: dict(id='know-date', question='Do you know the exact date of the marriage?', options=[
    dict(value='yes', label='Yes', whatToWrite=yes.get('text'), **({'skip': True} if yes.get('skip') else {})),
    dict(value='no', label='No, the office must search', whatToWrite=no.get('text'), **({'skip': True} if no.get('skip') else {})),
])

F = []
F.append(f('applicant-name-address', '1', 'applicant', 0, p1(494, 281, 935, 358), 'Name of Applicant and Address', 'Your name and address', 'ඔබේ නම සහ ලිපිනය', 'address', 'always',
    'Write your own full name and the address where the certificate should be posted or where you can be contacted. This form is for General and Kandyan marriages only.',
    'ඔබේ සම්පූර්ණ නම සහ සහතිකය තැපැල් කළ යුතු හෝ ඔබව සම්බන්ධ කරගත හැකි ලිපිනය ලියන්න. මෙම ආකෘතිය සාමාන්‍ය සහ උඩරට විවාහ සඳහා පමණි; මුස්ලිම් විවාහ සඳහා E41 ආකෘතිය භාවිත කරන්න.',
    'A.B. PERERA, 12 TEMPLE ROAD, MAHARAGAMA', [CLEAR, SI_OK, 'Muslim marriages use Form E41, not this form'], [CLEAR_SI, SI_OK_SI, 'මුස්ලිම් විවාහ සඳහා මෙය නොව E41 ආකෘතිය'],
    ['Using this form for a Muslim marriage (use E41)', 'Leaving out the postal town'], free=True, ask=law()))
F.append(f('marriage-type', '2', 'applicant', 0, p1(494, 359, 701, 456), 'Whether the application refers to a General or Kandyan marriage', 'General or Kandyan marriage', 'සාමාන්‍ය හෝ උඩරට විවාහය', 'text', 'always',
    'Write GENERAL or KANDYAN. A marriage at a registrar\'s office or a church is usually General; Kandyan marriages are registered under Kandyan law and the certificate says so.',
    'GENERAL (සාමාන්‍ය) හෝ KANDYAN (උඩරට) ලෙස ලියන්න. රෙජිස්ට්‍රාර් කාර්යාලයක හෝ පල්ලියක සිදු කළ විවාහයක් සාමාන්‍යයෙන් සාමාන්‍ය විවාහයකි.',
    'GENERAL', ['One word: GENERAL or KANDYAN'], ['එක් වචනයක්: GENERAL හෝ KANDYAN'], ['Writing the religion instead of the marriage law'], free=True,
    ask=law('Write GENERAL.', 'Write KANDYAN.')))
F.append(f('copies', '3', 'applicant', 0, p1(702, 359, 935, 456), 'No. of Copies required', 'Number of copies', 'අවශ්‍ය පිටපත් ගණන', 'number', 'always',
    'Write how many certified copies you need, in the space after the printed words. You pay the fee for each copy.',
    'ඔබට අවශ්‍ය සහතික කළ පිටපත් ගණන මුද්‍රිත වචනවලට පසු ඇති ඉඩේ ලියන්න. එක් එක් පිටපත සඳහා ගාස්තුව ගෙවිය යුතුය.',
    '2', ['A number, e.g. 1 or 2', 'Pay the fee for every copy'], ['අංකයක්, උදා: 1 හෝ 2', 'සෑම පිටපතකටම ගාස්තුව ගෙවන්න'], ['Paying for fewer copies than you ask for'],
    exampleBox=p1(872, 418, 932, 452), free=True))
F.append(f('male-party', '4', 'parties', 0, p1(494, 457, 935, 534), 'Full name of male party', "Husband's full name", 'පුරුෂ පක්ෂයේ සම්පූර්ණ නම', 'full_name', 'always',
    "Write the husband's full name exactly as it was written in the marriage register.", 'විවාහ ලේඛනයේ ලියා ඇති පරිදිම ස්වාමිපුරුෂයාගේ සම්පූර්ණ නම ලියන්න.',
    'ASHAN BANDARA PERERA', ['Full name, not initials', 'Same spelling as in the register'], ['මුලකුරු නොව සම්පූර්ණ නම', 'ලේඛනයේ ඇති අක්ෂර වින්‍යාසයම'], ['Writing only initials'], free=True))
F.append(f('female-party', '5', 'parties', 0, p1(494, 534, 935, 592), 'Full name of female party', "Wife's full name", 'ස්ත්‍රී පක්ෂයේ සම්පූර්ණ නම', 'full_name', 'always',
    "Write the wife's full name as it was at the time of the marriage (her name before marriage).", 'විවාහය සිදු වූ අවස්ථාවේ තිබූ (විවාහයට පෙර) බිරිඳගේ සම්පූර්ණ නම ලියන්න.',
    'NIROSHA KUMARI SILVA', ['Use her name before marriage'], ['විවාහයට පෙර නම ලියන්න'], ["Writing her married surname instead of the name in the register"], free=True))
REG_COND = 'Only if a Registrar of Marriages solemnized the marriage'
F.append(f('registrar-name', '6 (1)', 'solemnized', 0, p1(494, 592, 935, 660), 'If marriage was solemnized by a registrar: His name', "Registrar's name", 'රෙජිස්ට්‍රාර්ගේ නම', 'full_name', 'conditional',
    'Write the name of the Registrar of Marriages who solemnized the marriage. It appears on the marriage certificate. Leave blank if you do not know it.',
    'විවාහය සිදු කළ විවාහ රෙජිස්ට්‍රාර්ගේ නම ලියන්න. එය විවාහ සහතිකයේ සඳහන් වේ. නොදන්නේ නම් හිස්ව තබන්න.',
    'S.M. JAYASINGHE', [CLEAR], [CLEAR_SI], ['Writing the name of a witness'], condition=REG_COND, free=True,
    ask=WHO('registrar', None, SKIP + ' Fill item 7 instead.')))
F.append(f('registrar-office', '6 (2)', 'solemnized', 0, p1(494, 660, 935, 722), 'Situation of his principal office', "Registrar's office", 'රෙජිස්ට්‍රාර්ගේ ප්‍රධාන කාර්යාලය පිහිටි ස්ථානය', 'place', 'conditional',
    "Write where the registrar's office is (town or Divisional Secretariat).", 'රෙජිස්ට්‍රාර්ගේ කාර්යාලය පිහිටි ස්ථානය (නගරය හෝ ප්‍රාදේශීය ලේකම් කාර්යාලය) ලියන්න.',
    'MAHARAGAMA', [], [], ['Writing your home address'], condition=REG_COND, free=True, ask=WHO('registrar', None, SKIP)))
F.append(f('registration-division', '6 (3)', 'solemnized', 0, p1(494, 722, 935, 791), 'Registration Division', 'Registration division', 'ලියාපදිංචි කිරීමේ කොට්ඨාසය', 'place', 'conditional',
    'Write the registration division of the registrar, as printed on the marriage certificate.', 'විවාහ සහතිකයේ සඳහන් රෙජිස්ට්‍රාර්ගේ ලියාපදිංචි කිරීමේ කොට්ඨාසය ලියන්න.',
    'MAHARAGAMA', [], [], ['Writing the district instead of the division'], condition=REG_COND, free=True, ask=WHO('registrar', None, SKIP)))
F.append(f('place-solemnized', '6 (4)', 'solemnized', 0, p1(494, 791, 935, 854), 'Place where solemnized', 'Where the marriage took place', 'විවාහය සිදුකරන ලද ස්ථානය', 'place', 'conditional',
    "Write where the marriage was solemnized, for example the registrar's office, a hotel or a home address.", 'විවාහය සිදු කළ ස්ථානය ලියන්න, උදා: රෙජිස්ට්‍රාර් කාර්යාලය, හෝටලයක් හෝ නිවසක ලිපිනය.',
    "REGISTRAR'S OFFICE, MAHARAGAMA", [], [], ['Writing your current address instead of the place of the marriage'], condition=REG_COND, free=True, ask=WHO('registrar', None, SKIP)))
F.append(f('clergyman-church', '7', 'solemnized', 0, p1(494, 854, 935, 980), 'If marriage was solemnized by a Clergyman name and situation of Church', 'Clergyman and church', 'දේවගැතිවරයාගේ නම සහ දේවස්ථානය', 'text', 'conditional',
    "Write the clergyman's name and the name and town of the church where the marriage was solemnized.", 'විවාහය සිදු කළ දේවගැතිවරයාගේ නම සහ දේවස්ථානයේ නම හා පිහිටි නගරය ලියන්න.',
    "REV. J. FERNANDO, ST. MARY'S CHURCH, MAHARAGAMA", [CLEAR], [CLEAR_SI], ['Filling this for a registrar marriage (use item 6)'],
    condition='Only if a clergyman solemnized the marriage in a church', free=True, ask=WHO('clergyman', None, SKIP + ' Fill item 6 instead.')))
F.append(f('district', '8', 'when', 0, p1(494, 980, 935, 1057), 'District in which marriage was solemnized', 'District of the marriage', 'විවාහය සිදුකරන ලද දිස්ත්‍රික්කය', 'district', 'always',
    'Write the district where the marriage was solemnized. Send this form to the District Registrar of that Divisional Secretariat.',
    'විවාහය සිදු කළ දිස්ත්‍රික්කය ලියන්න. මෙම ආකෘතිය එම ප්‍රාදේශීය ලේකම් කොට්ඨාසයේ දිස්ත්‍රික් රෙජිස්ට්‍රාර් වෙත යවන්න.',
    'COLOMBO', [], [], ['Writing the district where you live now'], free=True))
F.append(f('marriage-date', '9', 'when', 0, p1(494, 1057, 935, 1127), 'Date of marriage (if exact date is known)', 'Date of marriage (if you know it)', 'විවාහ වූ දිනය (නියම දිනය දන්නේ නම්)', 'date', 'conditional',
    'Write the exact date of the marriage. If you do not know it, leave this blank and fill item 10.', 'විවාහ වූ නියම දිනය ලියන්න. නොදන්නේ නම් මෙය හිස්ව තබා 10 වන අයිතමය පුරවන්න.',
    '2020-06-15', DATE, DATE_SI, ['Writing the date you are applying'], condition='Only if you know the exact date', free=True,
    ask=KNOW_DATE({}, dict(text=SKIP + ' Fill item 10 instead.', skip=True))))
F.append(f('search-period', '10', 'when', 0, p1(494, 1127, 935, 1252), 'If exact date of marriage is not known period of search desired (The maximum period of search is limited to Two years)', 'Years to search (if you do not know the date)', 'සෙවිය යුතු කාලය (දිනය නොදන්නේ නම්)', 'text', 'conditional',
    'If you do not know the exact date, write the period the office should search, at most two years.', 'නියම දිනය නොදන්නේ නම්, සෙවිය යුතු කාලය ලියන්න. උපරිමය අවුරුදු දෙකකි.',
    '2020 TO 2021', ['At most 2 years'], ['උපරිම අවුරුදු 2යි'], ['Asking for more than two years', 'Filling this when you already know the date'],
    condition='Only if you do not know the exact date', free=True,
    ask=KNOW_DATE(dict(text=SKIP, skip=True), dict(text='Write the years the office should search, for example 2020 TO 2021. At most two years.'))))
F.append(f('amount-paid', None, 'payment', 1, p2(95, 70, 345, 249), 'Amount of money paid for charges  Rs.', 'Fee you paid', 'ගෙවූ ගාස්තුව', 'number', 'always',
    'Write the total fee you paid (fee per copy × number of copies) after "Rs.". ' + FEES + ' Pay in cash, or for a postal application deposit the fee to the Registrar General\'s Bank of Ceylon account shown on the form and attach the receipt.',
    '"රු." ට පසු ඔබ ගෙවූ මුළු ගාස්තුව ලියන්න (පිටපතක ගාස්තුව × පිටපත් ගණන). ' + FEES_SI,
    '240', ['Fee × number of copies', 'Attach the bank receipt for a postal application'], ['ගාස්තුව × පිටපත් ගණන', 'තැපැල් අයදුම්පතකට බැංකු රිසිට්පත අමුණන්න'],
    ['Paying by ATM or online transfer, which the office does not accept', 'Forgetting the receipt'], exampleBox=p2(160, 190, 300, 222), free=True))
F.append(f('authorisation', None, 'sign', 1, p2(50, 250, 945, 402), "I Authorise the Registrar-General and the officers of the Registrar-General's Department to make search on my behalf… (To be struck off if applicant makes the search.)",
    'Permission for the office to search', 'කාර්යාලයට සෙවීමට අවසරය', 'text', 'conditional',
    'Leave this paragraph as it is if the office will search the registers for you. Strike it out only if you will search the registers yourself.',
    'කාර්යාලය ඔබ වෙනුවෙන් ලේඛන සොයන්නේ නම් මෙම ඡේදය එලෙසම තබන්න. ඔබම සොයන්නේ නම් පමණක් එය කපා හරින්න.',
    '', ['Strike out only if you search yourself'], ['ඔබම සොයන්නේ නම් පමණක් කපා හරින්න'], ['Striking it out when you want the office to search'],
    condition='Strike out only if you will search the registers yourself', free=True,
    ask=dict(id='self-search', question='Will you search the registers yourself?', options=[
        dict(value='no', label='No, the office searches', whatToWrite='Leave this paragraph as it is.', skip=True),
        dict(value='yes', label='Yes, I search myself', whatToWrite='Draw one line through this paragraph.')])))
F.append(f('date', None, 'sign', 1, p2(105, 420, 290, 458), 'Date', 'Date you sign', 'අත්සන් කරන දිනය', 'date', 'always',
    "Write today's date on the dotted line.", 'තිත් රේඛාව මත අද දිනය ලියන්න.', '09/12/2026', ['Day/month/year'], ['දිනය/මාසය/වර්ෂය'], ['Leaving the date empty'], free=True))
F.append(f('signature', None, 'sign', 1, p2(665, 405, 940, 445), 'Signature of Applicant', 'Your signature', 'ඔබේ අත්සන', 'signature', 'always',
    'Sign on the dotted line above "Signature of Applicant".', '"ඉල්ලුම්කරුගේ අත්සන" යන්නට ඉහළ තිත් රේඛාව මත අත්සන් කරන්න.',
    'A.B.Perera', ['Sign as on your NIC'], ['ඔබේ හැඳුනුම්පතේ ලෙස අත්සන් කරන්න'], ['Forgetting to sign']))

write(os.path.join(out_dir, 'b121.json'),
    id='b121', title='Form B 121: Application for a General or Kandyan marriage certificate or search of registers',
    titleSi='B 121 ආකෘතිය: විවාහ (සාමාන්‍ය හෝ උඩරට) සහතිකයක් ගැනීමේ සහ නොහොත් ලේකම් පොත් සොයා බැලීමේ ඉල්ලුම් පත්‍රය',
    titleTa='B 121 படிவம்: பொது அல்லது கண்டிய திருமண சான்றிதழிற்கும் அல்லது பதிவேடுகளைத் தேடுவதற்குமான விண்ணப்பம்',
    serviceIds=['marriage-certificate'], file='/forms/b121.pdf',
    source=dict(url=DOWNLOADS + 'Application_for_certificate_of_marriage_2017-04-25.pdf', retrievedAt=RETRIEVED),
    pages=[dict(index=0, widthPt=627.84, heightPt=825.6), dict(index=1, widthPt=625.92, heightPt=823.68)],
    sections=[
        section('applicant', 'You and the request', 'ඔබ සහ ඉල්ලීම', 0, p1(72, 280, 937, 457)),
        section('parties', 'The married couple', 'විවාහක යුවළ', 0, p1(72, 457, 937, 592)),
        section('solemnized', 'Who solemnized the marriage', 'විවාහය සිදු කළේ කවුද', 0, p1(72, 592, 937, 980)),
        section('when', 'Where and when', 'ස්ථානය සහ දිනය', 0, p1(72, 980, 937, 1253)),
        section('payment', 'Fee', 'ගාස්තුව', 1, p2(58, 65, 935, 252)),
        section('sign', 'Authorisation, date and signature', 'අවසරය, දිනය සහ අත්සන', 1, p2(45, 252, 950, 528)),
    ], fields=F)

# ----------------------------------------------------------------- E41 ----
# page 1 rendered 1000x1442, page 2 1000x1444. Table rules (px): 409 462 519 581 640 700 755 950 1004 1060 1113 1192; value column x 511-953.
e1, e2 = boxer(1442), boxer(1444)
G = []
G.append(f('applicant-name', '1', 'applicant', 0, e1(511, 410, 953, 462), 'Name of Applicant', 'Your name', 'ඔබේ නම', 'full_name', 'always',
    'Write your own full name. This form is for Muslim marriages and divorces; General and Kandyan marriages use Form B121.',
    'ඔබේම සම්පූර්ණ නම ලියන්න. මෙම ආකෘතිය මුස්ලිම් විවාහ සහ දික්කසාද සඳහා ය; සාමාන්‍ය සහ උඩරට විවාහ සඳහා B121 ආකෘතිය භාවිත කරන්න.',
    'MOHAMED IRFAN FAZAL', ['Full name, not initials', SI_OK], ['මුලකුරු නොව සම්පූර්ණ නම', SI_OK_SI], ['Writing the name of the person on the certificate instead of your own'], free=True))
G.append(f('applicant-address', '2', 'applicant', 0, e1(511, 462, 953, 519), "Applicant's Postal Address", 'Your postal address', 'ඔබේ තැපැල් ලිපිනය', 'address', 'always',
    'Write the address where the certificate should be posted.', 'සහතිකය තැපැල් කළ යුතු ලිපිනය ලියන්න.',
    '12 TEMPLE ROAD, MAHARAGAMA', [CLEAR], [CLEAR_SI], ['Leaving out the postal town'], free=True))
G.append(f('marriage-or-divorce', '3', 'applicant', 0, e1(511, 519, 953, 581), 'Whether Application refers to a Marriage or a Divorce', 'Marriage or divorce', 'විවාහයක් හෝ දික්කසාදයක්', 'text', 'always',
    'Write MARRIAGE for a marriage certificate, or DIVORCE for a divorce certificate.', 'විවාහ සහතිකයක් සඳහා MARRIAGE (විවාහය) ද, දික්කසාද සහතිකයක් සඳහා DIVORCE (දික්කසාදය) ද ලියන්න.',
    'MARRIAGE', ['One word: MARRIAGE or DIVORCE'], ['එක් වචනයක්: MARRIAGE හෝ DIVORCE'], ['Leaving it blank'], free=True,
    ask=dict(id='certificate-of', question='Do you need a marriage or a divorce certificate?', options=[
        dict(value='marriage', label='Marriage', whatToWrite='Write MARRIAGE.'),
        dict(value='divorce', label='Divorce', whatToWrite='Write DIVORCE.')])))
G.append(f('male-party', '4', 'parties', 0, e1(511, 581, 953, 640), 'Full Name of Male Party', "Husband's full name", 'පුරුෂ පාර්ශ්වයේ සම්පූර්ණ නම', 'full_name', 'always',
    "Write the husband's full name as it was registered.", 'ලියාපදිංචි කළ පරිදි ස්වාමිපුරුෂයාගේ සම්පූර්ණ නම ලියන්න.',
    'MOHAMED IRFAN FAZAL', ['Full name, not initials', 'Same spelling as in the register'], ['මුලකුරු නොව සම්පූර්ණ නම', 'ලේඛනයේ ඇති අක්ෂර වින්‍යාසයම'], ['Writing only initials'], free=True))
G.append(f('female-party', '5', 'parties', 0, e1(511, 640, 953, 700), 'Full Name of Female Party', "Wife's full name", 'ස්ත්‍රී පාර්ශ්වයේ සම්පූර්ණ නම', 'full_name', 'always',
    "Write the wife's full name as it was registered.", 'ලියාපදිංචි කළ පරිදි බිරිඳගේ සම්පූර්ණ නම ලියන්න.',
    'FATHIMA RIZNA HUSSAIN', ['Full name, not initials'], ['මුලකුරු නොව සම්පූර්ණ නම'], ['Writing only initials'], free=True))
G.append(f('place', '6', 'registration', 0, e1(511, 700, 953, 755), 'Place where the Marriage was contracted or Divorce effected', 'Where the marriage or divorce took place', 'විවාහය හෝ දික්කසාදය සිදු කළ ස්ථානය', 'place', 'always',
    'Write the place (mosque, home address or town) where the marriage was contracted or the divorce was effected.', 'විවාහය සිදු කළ හෝ දික්කසාදය සිදු වූ ස්ථානය (පල්ලිය, නිවසේ ලිපිනය හෝ නගරය) ලියන්න.',
    'JUMMA MOSQUE, MAHARAGAMA', [CLEAR], [CLEAR_SI], ['Writing your current address instead of where it took place'], free=True))
G.append(f('registrar-name', '7', 'registration', 0, e1(511, 757, 953, 848), 'Name of Registrar, Officiating Priest or Quazi, who registered the Marriage or Divorce', 'Who registered it', 'ලියාපදිංචි කළ රෙජිස්ට්‍රාර්, කාර්ය නිරත පූජකයා හෝ කාසි', 'full_name', 'optional',
    'Write the name of the Muslim Marriage Registrar (or the Quazi, for a divorce) who registered it. It is on the certificate. Leave blank if you do not know.',
    'ලියාපදිංචි කළ මුස්ලිම් විවාහ රෙජිස්ට්‍රාර්ගේ (දික්කසාදයක් නම් කාසිගේ) නම ලියන්න. එය සහතිකයේ සඳහන් වේ. නොදන්නේ නම් හිස්ව තබන්න.',
    'M.H. RAZEEK', [CLEAR], [CLEAR_SI], ['Writing the name of a witness or the Wali'], free=True))
G.append(f('jurisdiction', '7 (i)', 'registration', 0, e1(511, 848, 953, 900), 'His area of jurisdiction', 'His area', 'ඔහුගේ අධිකරණ කොට්ඨාසය', 'place', 'optional',
    "Write the area the registrar or Quazi covers, if you know it.", 'රෙජිස්ට්‍රාර් හෝ කාසි භාර ප්‍රදේශය දන්නේ නම් ලියන්න.',
    'MAHARAGAMA', [], [], ['Writing your own address'], free=True))
G.append(f('office', '7 (ii)', 'registration', 0, e1(511, 900, 953, 949), 'His place of Office', 'His office', 'ඔහුගේ කාර්යාලය පිහිටි ස්ථානය', 'place', 'optional',
    "Write where the registrar's or Quazi's office is, if you know it.", 'රෙජිස්ට්‍රාර්ගේ හෝ කාසිගේ කාර්යාලය පිහිටි ස්ථානය දන්නේ නම් ලියන්න.',
    'MAHARAGAMA', [], [], ['Writing your own address'], free=True))
G.append(f('district', '8', 'registration', 0, e1(511, 950, 953, 1004), 'Revenue District where the Marriage was contracted or Divorce effected', 'District', 'ආදායම් දිස්ත්‍රික්කය', 'district', 'always',
    'Write the district where the marriage was contracted or the divorce effected. Send this form to the District Registrar (Kachcheri) of that district.',
    'විවාහය හෝ දික්කසාදය සිදු වූ දිස්ත්‍රික්කය ලියන්න. මෙම ආකෘතිය එම දිස්ත්‍රික්කයේ දිස්ත්‍රික් රෙජිස්ට්‍රාර් (කච්චේරිය) වෙත යවන්න.',
    'COLOMBO', [], [], ['Writing the district where you live now'], free=True))
G.append(f('registration-entry', '9', 'registration', 0, e1(511, 1004, 953, 1060), 'Date of Registration of Marriage or Divorce and entry Number (if known)', 'Registration date and number (if known)', 'ලියාපදිංචි කළ දිනය සහ ඇතුළත් කිරීමේ අංකය (දන්නේ නම්)', 'number', 'optional',
    'If you have an old certificate, copy the registration date and entry number from it. This makes the cheaper fee apply.',
    'පැරණි සහතිකයක් තිබේ නම් එහි ඇති ලියාපදිංචි දිනය සහ ඇතුළත් කිරීමේ අංකය පිටපත් කරන්න. එවිට අඩු ගාස්තුව අදාළ වේ.',
    'No. 456, 2020-06-15', ['Registration date and entry number, from an earlier certificate'], ['පැරණි සහතිකයක ඇති ලියාපදිංචි දිනය සහ අංකය'],
    ['Writing your NIC number here'], free=True,
    ask=dict(id='know-entry', question='Do you know the registration number or date (it is printed on an old certificate)?', options=[
        dict(value='yes', label='Yes', whatToWrite='Copy the registration date and entry number from the old certificate.'),
        dict(value='no', label='No', whatToWrite=SKIP + ' Fill the search period instead.', skip=True)])))
G.append(f('search-period', '10', 'registration', 0, e1(511, 1060, 953, 1113), 'If Number or date of Registration entry is not known period of search desired', 'Years to search (if you do not know the entry)', 'සෙවිය යුතු කාලය (ලියාපදිංචි අංකය නොදන්නේ නම්)', 'text', 'conditional',
    'If you do not know the registration number or date, write the period the office should search, at most two years.', 'ලියාපදිංචි අංකය හෝ දිනය නොදන්නේ නම්, සෙවිය යුතු කාලය ලියන්න. උපරිමය අවුරුදු දෙකකි.',
    '2020 TO 2021', ['At most 2 years'], ['උපරිම අවුරුදු 2යි'], ['Asking for more than two years'],
    condition='Only if you do not know the registration number or date', free=True,
    ask=dict(id='know-entry', question='Do you know the registration number or date (it is printed on an old certificate)?', options=[
        dict(value='yes', label='Yes', whatToWrite=SKIP, skip=True),
        dict(value='no', label='No', whatToWrite='Write the years the office should search, for example 2020 TO 2021. At most two years.')])))
G.append(f('amount-paid', '11', 'payment', 0, e1(511, 1113, 953, 1192), 'Total value of stamps attached in payment of charges (see note below)', 'Fee you paid', 'ගෙවූ ගාස්තුව', 'number', 'always',
    'Write the total fee you paid. This form dates from when fees were paid in stamps; ask the District Registrar\'s office how to pay today (RGD takes cash or a Bank of Ceylon deposit receipt for paper requests). ' + FEES,
    'ඔබ ගෙවූ මුළු ගාස්තුව ලියන්න. මෙම ආකෘතිය මුද්දරවලින් ගාස්තු ගෙවූ කාලයේ එකකි; දැන් ගෙවන ආකාරය දිස්ත්‍රික් රෙජිස්ට්‍රාර් කාර්යාලයෙන් විමසන්න. ' + FEES_SI,
    '120', ['Fee × number of copies', 'Attach the receipt'], ['ගාස්තුව × පිටපත් ගණන', 'රිසිට්පත අමුණන්න'],
    ['Paying by ATM or online transfer, which the office does not accept for paper requests', 'Forgetting the receipt'], free=True))
G.append(f('authorisation', None, 'sign', 1, e2(15, 432, 952, 602), "I authorize the officers of the Registrar-General's Department to make search on my behalf… (To be struck off if the applicant makes the search himself.)",
    'Permission for the office to search', 'කාර්යාලයට සෙවීමට අවසරය', 'text', 'conditional',
    'Leave this paragraph as it is if the office will search the registers for you. Strike it out only if you will search the registers yourself.',
    'කාර්යාලය ඔබ වෙනුවෙන් ලේඛන සොයන්නේ නම් මෙම ඡේදය එලෙසම තබන්න. ඔබම සොයන්නේ නම් පමණක් එය කපා හරින්න.',
    '', ['Strike out only if you search yourself'], ['ඔබම සොයන්නේ නම් පමණක් කපා හරින්න'], ['Striking it out when you want the office to search'],
    condition='Strike out only if you will search the registers yourself', free=True,
    ask=dict(id='self-search', question='Will you search the registers yourself?', options=[
        dict(value='no', label='No, the office searches', whatToWrite='Leave this paragraph as it is.', skip=True),
        dict(value='yes', label='Yes, I search myself', whatToWrite='Draw one line through this paragraph.')])))
G.append(f('date', None, 'sign', 1, e2(65, 610, 190, 642), 'Date', 'Date you sign', 'අත්සන් කරන දිනය', 'date', 'always',
    "Write today's date on the dotted line.", 'තිත් රේඛාව මත අද දිනය ලියන්න.', '09/12/2026', ['Day/month/year'], ['දිනය/මාසය/වර්ෂය'], ['Leaving the date empty'], free=True))
G.append(f('signature', None, 'sign', 1, e2(645, 605, 940, 640), 'Signature of Applicant', 'Your signature', 'ඔබේ අත්සන', 'signature', 'always',
    'Sign on the dotted line above "Signature of Applicant".', '"අයදුම්කරුගේ අත්සන" යන්නට ඉහළ තිත් රේඛාව මත අත්සන් කරන්න.',
    'M.I.Fazal', ['Sign as on your NIC'], ['ඔබේ හැඳුනුම්පතේ ලෙස අත්සන් කරන්න'], ['Forgetting to sign']))

write(os.path.join(out_dir, 'e41.json'),
    id='e41', title='Form E 41: Application for a Muslim marriage or divorce certificate or search of registers',
    titleSi='E 41 ආකෘතිය: මුස්ලිම් විවාහ හෝ දික්කසාද සහතික සහ/හෝ ලේඛන සෙවීම සඳහා අයදුම් පත්‍රය',
    titleTa='E 41 படிவம்: முஸ்லிம் விவாக அல்லது விவாகரத்து அத்தாட்சிப் பத்திரத்திற்கும்/பதிவுப் புத்தகங்களைத் தேடுதற்குமான விண்ணப்பம்',
    serviceIds=['marriage-certificate'], file='/forms/e41.pdf',
    source=dict(url=DOWNLOADS + 'muslim_marriage_or_divorsetion_form_2017-04-25.pdf', retrievedAt=RETRIEVED),
    pages=[dict(index=0, widthPt=599.04, heightPt=864), dict(index=1, widthPt=597.12, heightPt=862.08)],
    sections=[
        section('applicant', 'You and the request', 'ඔබ සහ ඉල්ලීම', 0, e1(105, 408, 955, 581)),
        section('parties', 'The couple', 'යුවළ', 0, e1(105, 581, 955, 700)),
        section('registration', 'Where it was registered', 'ලියාපදිංචි කළ ස්ථානය', 0, e1(105, 700, 955, 1113)),
        section('payment', 'Fee', 'ගාස්තුව', 0, e1(105, 1113, 955, 1194)),
        section('sign', 'Authorisation, date and signature', 'අවසරය, දිනය සහ අත්සන', 1, e2(12, 428, 955, 690)),
    ], fields=G)

# ------------------------------------------------------- B100 notice -------
# both pages rendered 1000x1440. Page 1 table rules (px): 457 488 608 689 759 822 905 977 1037 1151; columns label 58-307, male 307-556, female 556-804.
n = boxer(1440)
H = []
H.append(f('registrar-division', None, 'to', 0, n(308, 350, 785, 371), 'To the Registrar of Marriages of the Division of … in', "Registrar's division", 'විවාහ රෙජිස්ට්‍රාර් කොට්ඨාසය', 'place', 'always',
    'Write the division of the Registrar of Marriages you are giving notice to: the division where you have lived for the last ten days or more. If you and your partner live in different divisions, each registrar gets a notice.',
    'ඔබ දැනුම් දෙන විවාහ රෙජිස්ට්‍රාර්ගේ කොට්ඨාසය ලියන්න: ඔබ පසුගිය දින දහයක් හෝ වැඩි කාලයක් පදිංචිව සිටි කොට්ඨාසය. ඔබ දෙදෙනා වෙනත් කොට්ඨාසවල පදිංචි නම්, එක් එක් රෙජිස්ට්‍රාර් වෙත දැන්වීමක් දිය යුතුය.',
    'MAHARAGAMA', [CLEAR, 'Fill in two copies of this notice (duplicate)'], [CLEAR_SI, 'මෙම දැන්වීමේ පිටපත් දෙකක් පුරවන්න'],
    ['Writing the division where the wedding will be held when you live elsewhere'], free=True))
H.append(f('registrar-district', None, 'to', 0, n(130, 371, 785, 392), 'the District of', 'District', 'දිස්ත්‍රික්කය', 'district', 'always',
    'Write the district of that registrar\'s division.', 'එම රෙජිස්ට්‍රාර් කොට්ඨාසය අයත් දිස්ත්‍රික්කය ලියන්න.',
    'COLOMBO', [], [], ['Writing the province instead of the district'], free=True))
H.append(f('notice-giver', None, 'to', 0, n(250, 394, 760, 416), 'I, the undersigned … hereby', 'Your full name (the person giving notice)', 'දැන්වීම දෙන ඔබේ සම්පූර්ණ නම', 'full_name', 'always',
    'Write your own full name. You are one of the two people getting married; the other party is described in the table below.',
    'ඔබේම සම්පූර්ණ නම ලියන්න. ඔබ විවාහ වන දෙදෙනාගෙන් එක් අයෙකි; අනෙක් පාර්ශ්වය පහත වගුවේ විස්තර කෙරේ.',
    'ASHAN BANDARA PERERA', ['Full name, not initials', 'Same as on your NIC'], ['මුලකුරු නොව සම්පූර්ණ නම', 'ඔබේ හැඳුනුම්පතේ ලෙසම'], ['Writing the registrar\'s name'], free=True))
H.append(f('place-of-marriage', None, 'to', 0, n(360, 416, 765, 438), 'give you notice that a Marriage is intended to be held at * … within three calendar months', 'Where the marriage will be held', 'විවාහය පැවැත්වීමට අදහස් කරන ස්ථානය', 'place', 'always',
    "Write the name of the church, the registrar's office or other place where the marriage will be solemnized. The marriage must take place within three months of this notice.",
    'විවාහය සිදු කරන දේවස්ථානය, රෙජිස්ට්‍රාර් කාර්යාලය හෝ වෙනත් ස්ථානයේ නම ලියන්න. විවාහය මෙම දැන්වීමෙන් මාස තුනක් ඇතුළත සිදු විය යුතුය.',
    "REGISTRAR'S OFFICE, MAHARAGAMA", [CLEAR], [CLEAR_SI], ['Writing a date here instead of a place'],
    instr='* Here insert the name of Church, Registrar\'s Office or other place where the marriage is to be solemnized', free=True))

rows = [  # (key, number, y0, y1, official, label, labelSi, kind, what, whatSi, male example, female example, rules, rulesSi, mistakes, instr)
    ('name', '1', 489, 608, 'Name in full of each party', 'Full name', 'සම්පූර්ණ නම', 'full_name',
     'Write the full name of each party, exactly as on the birth certificate.', 'එක් එක් පාර්ශ්වයේ සම්පූර්ණ නම උප්පැන්න සහතිකයේ ඇති පරිදිම ලියන්න.',
     'ASHAN BANDARA PERERA', 'NIROSHA KUMARI SILVA', ['Full name, not initials', 'Same spelling as on the birth certificate'], ['මුලකුරු නොව සම්පූර්ණ නම', 'උප්පැන්න සහතිකයේ ඇති අක්ෂර වින්‍යාසයම'],
     ['Writing only initials', 'Spelling that differs from the birth certificate'], None),
    ('civil-condition', '2', 608, 689, 'Civil Condition†', 'Civil condition', 'සිවිල් තත්ත්වය', 'text',
     'Write Bachelor or Widower for the man, Spinster or Widow for the woman. If divorced, write "The divorced husband (or wife) of", the former spouse\'s name, and the former surname as the form\'s note shows.',
     'පුරුෂයා සඳහා අවිවාහක (Bachelor) හෝ වැන්දඹු (Widower) ද, ස්ත්‍රිය සඳහා අවිවාහක (Spinster) හෝ වැන්දඹු (Widow) ද ලියන්න. දික්කසාද වී නම්, ආකෘතියේ සටහනේ පරිදි හිටපු කලත්‍රයාගේ නම සමඟ ලියන්න.',
     'BACHELOR', 'SPINSTER', ['Bachelor/Widower for the man, Spinster/Widow for the woman'], ['පුරුෂයාට Bachelor/Widower, ස්ත්‍රියට Spinster/Widow'],
     ['Writing "single" or "married"', 'Not giving the divorce details when divorced'], '† i.e. bachelor or widower, spinster or widow. In the case of divorced persons the condition is described as "The divorced husband/wife of …"'),
    ('race-profession', '3', 689, 759, 'Race and rank or profession', 'Race and occupation', 'ජාතිය හා තරාතිරම හෝ රක්ෂාව', 'occupation',
     'Write the race (as on the birth certificate) and the job of each party, for example SINHALESE, TEACHER.', 'එක් එක් පාර්ශ්වයේ ජාතිය (උප්පැන්න සහතිකයේ ලෙස) සහ රැකියාව ලියන්න, උදා: SINHALESE, TEACHER.',
     'SINHALESE, TEACHER', 'SINHALESE, NURSE', ['Race and occupation, separated by a comma'], ['ජාතිය සහ රැකියාව, කොමාවකින් වෙන් කර'], ['Writing the religion instead of the race'], None),
    ('age', '4', 759, 822, 'Age last Birthday', 'Age', 'පසුගිය උපන් දිනයේ වයස', 'number',
     'Write the age of each party at the last birthday. Both must be at least 18.', 'එක් එක් පාර්ශ්වයේ පසුගිය උපන් දිනයේ වයස ලියන්න. දෙදෙනාම අවම වශයෙන් 18 විය යුතුය.',
     '30', '28', ['Age in years, both at least 18'], ['වයස අවුරුදුවලින්, දෙදෙනාම අවම 18'], ['Writing the date of birth instead of the age'], None),
    ('dwelling', '5', 822, 905, 'Dwelling Place', 'Home address', 'පදිංචි ස්ථානය', 'address',
     'Write the address where each party lives now.', 'එක් එක් පාර්ශ්වය දැනට පදිංචි ලිපිනය ලියන්න.',
     '12 TEMPLE ROAD, MAHARAGAMA', '45 LAKE ROAD, MAHARAGAMA', [CLEAR], [CLEAR_SI], ['Leaving out the town'], None),
    ('division-district', '6', 905, 977, 'Division and Revenue District', 'Division and district', 'කොට්ඨාසය හා ආදායම් දිස්ත්‍රික්කය', 'place',
     'Write the registrar\'s division and the district where each party lives.', 'එක් එක් පාර්ශ්වය පදිංචි රෙජිස්ට්‍රාර් කොට්ඨාසය සහ දිස්ත්‍රික්කය ලියන්න.',
     'MAHARAGAMA, COLOMBO', 'MAHARAGAMA, COLOMBO', ['Division, then district'], ['කොට්ඨාසය, ඊළඟට දිස්ත්‍රික්කය'], ['Writing only the district'], None),
    ('residence-length', '7', 977, 1037, 'Length of Residence in Division', 'How long you have lived there', 'කොට්ඨාසයේ පදිංචි කාලය', 'text',
     'Write how long each party has lived in that division, for example 5 YEARS. The registrar needs at least ten days before the notice.', 'එක් එක් පාර්ශ්වය එම කොට්ඨාසයේ පදිංචිව සිටි කාලය ලියන්න, උදා: අවුරුදු 5. දැන්වීමට පෙර අවම දින දහයක් අවශ්‍යයි.',
     '5 YEARS', '3 YEARS', ['Years, months or days'], ['අවුරුදු, මාස හෝ දින'], ['Leaving it blank'], None),
    ('father', '8', 1037, 1151, "Father's Name in full and Rank or Profession", "Father's full name and occupation", 'පියාගේ සම්පූර්ණ නම හා තරාතිරම හෝ රක්ෂාව', 'text',
     "Write each party's father's full name and his job (write DECEASED after the name if he has died, if the registrar asks).", 'එක් එක් පාර්ශ්වයේ පියාගේ සම්පූර්ණ නම සහ ඔහුගේ රැකියාව ලියන්න.',
     'KAMAL PERERA, BUSINESSMAN', 'SUNIL SILVA, FARMER', ['Full name, then occupation'], ['සම්පූර්ණ නම, ඊළඟට රැකියාව'], ['Writing only initials'], None),
]
for key, num, y0, y1, official, label, labelSi, kind, what, whatSi, mex, fex, rules_, rulesSi_, mistakes, instr in rows:
    for party, x0, x1, ex, en, si in (('male', 307, 556, mex, 'Male party', 'පුරුෂ පාර්ශ්වය'), ('female', 556, 804, fex, 'Female party', 'ස්ත්‍රී පාර්ශ්වය')):
        H.append(f(f'{party}-{key}', num, 'parties', 0, n(x0 + 1, y0 + 1, x1 - 1, y1 - 1), f'{official} ({en})', f'{label} ({en.split()[0].lower()})',
            f'{labelSi} ({si})', kind, 'always', what, whatSi, ex, rules_, rulesSi_, mistakes, instr=instr, free=True))

# page 2
H.append(f('residence-days', None, 'declaration', 1, n(728, 160, 830, 183), 'And I further declare that I and (if the case be so) the other party herein named, for the space of … days immediately preceding the giving of this notice', 'Days lived in the division before this notice', 'දැන්වීමට පෙර කොට්ඨාසයේ පදිංචිව සිටි දින ගණන', 'number', 'always',
    'Write the number of days you (and, if so, your partner) have lived in the division just before giving this notice. RGD requires at least ten days.',
    'මෙම දැන්වීම දීමට පෙර ඔබ (සහ අදාළ නම් ඔබේ සහකරු/සහකාරිය) කොට්ඨාසයේ පදිංචිව සිටි දින ගණන ලියන්න. අවම වශයෙන් දින දහයක් අවශ්‍යයි.',
    '30', ['At least 10 days'], ['අවම දින 10'], ['Writing years instead of days'], free=True))
H.append(f('residence-division', None, 'declaration', 1, n(200, 189, 935, 211), 'within the above mentioned division of', 'Division you live in', 'පදිංචි කොට්ඨාසය', 'place', 'always',
    'Write the name of the division you have lived in (the same division as at the top of page 1).', 'ඔබ පදිංචිව සිටි කොට්ඨාසයේ නම ලියන්න (1 වන පිටුවේ ඉහළ ඇති කොට්ඨාසයම).',
    'MAHARAGAMA', [], [], ['Writing a different division from page 1'], free=True))
H.append(f('signed-date', None, 'declaration', 1, n(598, 458, 935, 484), 'In witness whereof I have hereunto set and subscribed my hand this … day of …', 'Date you sign', 'අත්සන් කරන දිනය', 'date', 'always',
    'Write the day after "this" and the month and year after "day of". Fill this in front of the witnesses and the officer who certifies the notice.',
    '"this" ට පසු දිනය ද "day of" ට පසු මාසය සහ වර්ෂය ද ලියන්න. සාක්ෂිකරුවන් සහ දැන්වීම සහතික කරන නිලධාරියා ඉදිරියේ මෙය පුරවන්න.',
    '9TH DECEMBER 2026', ['Day, then month and year'], ['දිනය, ඊළඟට මාසය සහ වර්ෂය'], ['Signing before you are in front of the certifying officer'],
    parts=[(n(600, 460, 700, 482), '9TH'), (n(775, 460, 935, 482), 'DECEMBER 2026')], free=True))
H.append(f('signature', None, 'declaration', 1, n(685, 492, 925, 522), 'Signature', 'Your signature', 'ඔබේ අත්සන', 'signature', 'always',
    'Sign on the dotted line, in front of the two witnesses and the officer who certifies the notice (a Marriage Registrar, Justice of the Peace, Notary Public or minister of religion).',
    'සාක්ෂිකරුවන් දෙදෙනා සහ දැන්වීම සහතික කරන නිලධාරියා (විවාහ රෙජිස්ට්‍රාර්, සාමදාන විනිසුරු, නොතාරිස් හෝ දේවගැති) ඉදිරියේ තිත් රේඛාව මත අත්සන් කරන්න.',
    'A.B.Perera', ['Sign as on your NIC', 'Sign in front of the officer'], ['ඔබේ හැඳුනුම්පතේ ලෙස අත්සන් කරන්න', 'නිලධාරියා ඉදිරියේ අත්සන් කරන්න'], ['Signing at home before meeting the officer']))
for i, (y0, y1, name, job, home, sig) in enumerate([(597, 656, 'W.K. SILVA', 'ACCOUNTANT', '20 HIGH LEVEL ROAD, MAHARAGAMA', 'W.K.Silva'),
                                                    (656, 716, 'R.M. FERNANDO', 'ENGINEER', '8 STATION ROAD, MAHARAGAMA', 'R.M.Fernando')], start=1):
    w, wSi = f'witness {i}', f'සාක්ෂිකරු {i}'
    H.append(f(f'witness{i}-name', f'({i})', 'witnesses', 1, n(291, y0 + 1, 463, y1), f'Attesting Witnesses ({i}): Full Names', f'Full name of {w}', f'{wSi} ගේ සම්පූර්ණ නම', 'full_name', 'always',
        f'The {"first" if i == 1 else "second"} witness writes their full name. Witnesses must be adults who see you sign.', f'{wSi} තම සම්පූර්ණ නම ලියයි. සාක්ෂිකරුවන් ඔබ අත්සන් කරනු දකින වැඩිහිටියන් විය යුතුය.',
        name, ['Full name, not initials only'], ['සම්පූර්ණ නම'], ['A witness who did not see you sign'], free=True))
    H.append(f(f'witness{i}-profession', f'({i})', 'witnesses', 1, n(464, y0 + 1, 600, y1), f'Attesting Witnesses ({i}): Rank or Profession', f'Occupation of {w}', f'{wSi} ගේ තරාතිරම හෝ රක්ෂාව', 'occupation', 'always',
        "Write the witness's job.", 'සාක්ෂිකරුගේ රැකියාව ලියන්න.', job, [], [], ['Leaving it blank'], free=True))
    H.append(f(f'witness{i}-residence', f'({i})', 'witnesses', 1, n(601, y0 + 1, 806, y1), f'Attesting Witnesses ({i}): Place of Residence', f'Address of {w}', f'{wSi} ගේ පදිංචි ස්ථානය', 'address', 'always',
        "Write the witness's home address.", 'සාක්ෂිකරුගේ නිවසේ ලිපිනය ලියන්න.', home, [], [], ['Leaving out the town'], free=True))
    H.append(f(f'witness{i}-signature', f'({i})', 'witnesses', 1, n(807, y0 + 1, 920, y1), f'Attesting Witnesses ({i}): Signature', f'Signature of {w}', f'{wSi} ගේ අත්සන', 'signature', 'always',
        'The witness signs here, in front of you and the certifying officer.', 'සාක්ෂිකරු ඔබ සහ සහතික කරන නිලධාරියා ඉදිරියේ මෙහි අත්සන් කරයි.', sig, [], [], ['Signing for the witness yourself']))

write(os.path.join(out_dir, 'marriage-notice.json'),
    id='marriage-notice', title='Form B 100: Notice of Marriage (General marriage)',
    titleSi='B 100 ආකෘතිය: විවාහ දැන්වීම',
    titleTa='B 100 படிவம்: கலியாண அறிவித்தல்',
    serviceIds=['marriage-registration'], file='/forms/marriage-notice.pdf',
    source=dict(url=DOWNLOADS + 'Notice_of_marriage_2017-04-25.pdf', retrievedAt=RETRIEVED),
    pages=[dict(index=0, widthPt=593.28, heightPt=854.4), dict(index=1, widthPt=593.28, heightPt=854.4)],
    sections=[
        section('to', 'Registrar, you and the place of marriage', 'රෙජිස්ට්‍රාර්, ඔබ සහ විවාහ ස්ථානය', 0, n(30, 335, 810, 445)),
        section('parties', 'Both parties', 'පාර්ශ්ව දෙක', 0, n(56, 456, 806, 1153)),
        section('declaration', 'Residence, date and your signature', 'පදිංචිය, දිනය සහ ඔබේ අත්සන', 1, n(180, 60, 940, 530)),
        section('witnesses', 'Two witnesses', 'සාක්ෂිකරුවන් දෙදෙනා', 1, n(190, 555, 925, 720)),
    ], fields=H)
