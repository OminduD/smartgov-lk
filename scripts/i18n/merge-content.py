"""Add translator output for new content strings: python scripts/i18n/merge-content.py <lang> <file>"""
import json, sys
lang, path = sys.argv[1], sys.argv[2]
src = json.load(open('i18n-work/content.en.json', encoding='utf-8'))
tr = json.load(open(path, encoding='utf-8'))
p = f'src/data/i18n/content.{lang}.json'
out = json.load(open(p, encoding='utf-8'))
n = 0
for k, v in tr.items():
    if k in src and isinstance(v, str) and v.strip(): out[k] = v; n += 1
with open(p, 'w', encoding='utf-8', newline='\n') as f: json.dump(dict(sorted(out.items())), f, ensure_ascii=False, indent=2); f.write('\n')
print(f'{lang}: +{n}, total {len(out)} of {len(src)}')
