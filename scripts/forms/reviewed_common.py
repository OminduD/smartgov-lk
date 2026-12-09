# Shared helpers for the hand-corrected form maps (scripts/forms/<id>-reviewed.py).
# Boxes are measured in px on a 1000 px wide render of each page (node scripts/forms/render-pdf.mjs <pdf> <dir> 1000),
# so x is already 0-1000 and y is scaled by 1000 / page height in px.
import json

def boxer(height_px):
    def box(x0, y0, x1, y1):
        return [round(y0 / height_px * 1000, 1), round(x0, 1), round(y1 / height_px * 1000, 1), round(x1, 1)]
    return box

CAPS = 'Use BLOCK CAPITALS'
CAPS_SI = 'ඉංග්‍රීසි කැපිටල් අකුරෙන් ලියන්න'
ONE = 'One letter in each box'
ONE_SI = 'එක් කොටුවකට එක් අකුරක් පමණි'
GAP = 'Leave one box empty between words'
GAP_SI = 'වචන දෙකක් අතර එක් කොටුවක් හිස්ව තබන්න'
TICK = 'Tick (✓) only one cage'
TICK_SI = 'එක් කොටුවක් පමණක් (✓) ලකුණු කරන්න'
CLEAR = 'Write clearly with a blue or black pen'
CLEAR_SI = 'නිල් හෝ කළු පෑනෙන් පැහැදිලිව ලියන්න'
SI_OK = 'Write in Sinhala, Tamil or English'
SI_OK_SI = 'සිංහලෙන්, දෙමළෙන් හෝ ඉංග්‍රීසියෙන් ලියන්න'
SKIP = 'Leave this box blank.'

def f(id, number, section, page, b, official, label, labelSi, kind, required, what, whatSi, example, rules, rulesSi, mistakes,
      instr=None, condition=None, mustMatch=None, exampleBox=None, parts=None, rows=None, free=None, options=None, ask=None):
    d = dict(id=id, sectionId=section, page=page, box=b, officialLabel=official, label=label, labelSi=labelSi,
             kind=kind, required=required, whatToWrite=what, whatToWriteSi=whatSi, example=example, rules=rules, rulesSi=rulesSi,
             commonMistakes=mistakes)
    if number: d['number'] = number
    if condition: d['condition'] = condition
    if exampleBox: d['exampleParts'] = [dict(box=exampleBox, text=example)]
    if parts: d['exampleParts'] = [dict(box=pb, text=pt) for pb, pt in parts]
    if rows: d['rows'] = rows
    if free or kind in ('signature', 'checkbox'): d['freeText'] = True
    if instr: d['officialInstruction'] = instr
    if mustMatch: d['mustMatch'] = [dict(requirementId=r, fieldKey=k) for r, k in mustMatch]
    if options: d['options'] = [dict(label=l, box=bx, explain=e) for l, bx, e in options]
    if ask:
        a = json.loads(json.dumps(ask))
        for o in a['options']:
            if o.get('whatToWrite') is None: o['whatToWrite'] = what
        d['ask'] = a
    if required == 'conditional' and not condition:
        raise ValueError(f'{id}: conditional field needs a condition')
    return d

def ask(id, question, yes_label='Yes', no_label='No', yes=None, no=SKIP, no_skip=True):
    """A yes/no question: 'yes' keeps the field's own guidance unless `yes` is given, 'no' skips the box."""
    return dict(id=id, question=question, options=[
        dict(value='yes', label=yes_label, whatToWrite=yes),
        dict(value='no', label=no_label, whatToWrite=no, **({'skip': True} if no_skip else {})),
    ])

def section(id, title, titleSi, page, b):
    return dict(id=id, title=title, titleSi=titleSi, page=page, box=b)

def write(path, **out):
    out.setdefault('reviewed', False)
    order = ['id', 'title', 'titleSi', 'titleTa', 'reviewed', 'serviceIds', 'file', 'cellPitch', 'instructionsFile', 'source', 'pages', 'sections', 'fields']
    doc = {k: out[k] for k in order if k in out}
    json.dump(doc, open(path, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=2)
    open(path, 'a', encoding='utf-8', newline='\n').write('\n')
    print(path, 'fields', len(doc['fields']))
