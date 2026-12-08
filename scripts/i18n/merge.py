"""Merge translator output (i18n-work/ui.<l>.json, content.<l>.json) into the app.
UI: flat dotted keys -> src/locales/<l>.json (only keys that exist in en.json).
Content: hash keys -> src/data/i18n/content.<l>.json (only keys in content.en.json)."""
import json, sys
lang = sys.argv[1]
def load(p):
    with open(p, encoding='utf-8') as f: return json.load(f)
def save(p, d):
    with open(p, 'w', encoding='utf-8', newline='\n') as f: json.dump(d, f, ensure_ascii=False, indent=2); f.write('\n')
en = load('src/locales/en.json'); loc = load(f'src/locales/{lang}.json'); ui = load(f'i18n-work/ui.{lang}.json')
def get(d, path):
    for p in path: d = d.get(p) if isinstance(d, dict) else None
    return d
n = 0
for key, val in ui.items():
    path = key.split('.')
    if not isinstance(get(en, path), str) or not isinstance(val, str) or not val.strip(): continue
    d = loc
    for p in path[:-1]: d = d.setdefault(p, {})
    if d.get(path[-1]) != val: d[path[-1]] = val; n += 1
save(f'src/locales/{lang}.json', loc)
src = load('i18n-work/content.en.json'); tr = load(f'i18n-work/content.{lang}.json')
out = load(f'src/data/i18n/content.{lang}.json')
m = 0
for k, v in tr.items():
    if k in src and isinstance(v, str) and v.strip(): out[k] = v; m += 1
save(f'src/data/i18n/content.{lang}.json', dict(sorted(out.items())))
print(f'{lang}: ui updated {n}, content {m}/{len(src)}')
