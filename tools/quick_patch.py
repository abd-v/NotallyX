# Journal for Android 1.18.0: the quick opening's page side (assets/web/jquick.js, loaded with the page's other parts, before
# it starts). Run once on the page as 1.17.0 left it (after tools/fast_patch.py); running it again changes nothing.
#   python3 tools/quick_patch.py app/src/main/assets/web/index.html
import sys
p = sys.argv[1]; s = open(p, encoding='utf-8').read(); o = s
a = '<script src="jctl.js"></script>'
b = a + '\n<script src="jquick.js"></script>'
if b not in s:
    assert s.count(a) == 1, 'jctl.js tag'
    s = s.replace(a, b)
if s != o:
    open(p, 'w', encoding='utf-8').write(s); print('patched')
else:
    print('already patched')
