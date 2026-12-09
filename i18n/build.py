#!/usr/bin/env python3
"""Inject the i18n layer into public/index.html.
Usage: python3 i18n/build.py   (run from the repository root; safe to re-run)
Edit translations in i18n/translations.tsv (columns: ar, en, ur, bn)."""
import json, re, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
html_p = os.path.join(ROOT, 'public', 'index.html')
src = open(html_p, encoding='utf-8').read()
src = re.sub(r'\n<script id="mi18n-data">.*?</script>\n<script id="mi18n-rt">.*?</script>', '', src, flags=re.S)

dic = {}
for n, line in enumerate(open(os.path.join(ROOT, 'i18n', 'translations.tsv'), encoding='utf-8')):
    if n == 0 or not line.strip(): continue
    p = line.rstrip('\n').split('\t')
    if len(p) != 4: sys.exit('bad row %d: %r' % (n + 1, line))
    dic[p[0]] = p[1:]

# data text (product / item / location names): keys found in it are translated only on an exact match
m = re.search(r'window\.MASKOB=(\{.*?\});?\s*\n', src)
data = m.group(1) if m else ''
CONNECT = {'من', 'إلى', 'ر.س'}
partial = sorted([k for k in dic if k in CONNECT or (k not in data and (' ' in k or len(k) >= 5))], key=len, reverse=True)

payload = json.dumps({'dict': dic, 'partial': partial}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
rt = open(os.path.join(ROOT, 'i18n', 'runtime.js'), encoding='utf-8').read()
block = '\n<script id="mi18n-data">window.__MASKOB_I18N=' + payload + ';</script>\n<script id="mi18n-rt">\n' + rt + '</script>'

anchor = src.index('window.__dcTemplate=')
end = src.index('</script>', anchor) + len('</script>')
src = src[:end] + block + src[end:]
src = re.sub(r"(?<!\|\| )'ar-u-nu-latn-ca-gregory'", "(window.MASKOB_LOCALE || 'ar-u-nu-latn-ca-gregory')", src)
open(html_p, 'w', encoding='utf-8').write(src)
print('ok: %d phrases, %d partial' % (len(dic), len(partial)))
