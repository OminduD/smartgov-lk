"""List UI keys whose <lang> value is missing or still equal to English (skipping names and codes)."""
import json, sys, re
lang = sys.argv[1]
en = json.load(open('src/locales/en.json', encoding='utf-8')); loc = json.load(open(f'src/locales/{lang}.json', encoding='utf-8'))
out = {}
def walk(e, l, pre):
    for k, v in e.items():
        key = f'{pre}{k}'
        if isinstance(v, dict): walk(v, l.get(k, {}) if isinstance(l, dict) else {}, key + '.')
        elif isinstance(v, str):
            lv = l.get(k) if isinstance(l, dict) else None
            if (lv is None or lv == v) and re.search(r'[a-z]{3}', re.sub(r'\{\w+\}', '', v)) and v not in ('CivicReady', 'Civic AI', 'English'):
                out[key] = v
walk(en, loc, '')
json.dump(out, sys.stdout, ensure_ascii=False, indent=1)
