# Journal for Android 1.16.0: puts the phone's controls (assets/web/jctl.js) into the page. Run once on a page made as
# README says (1.14.0's page + speed/patch.py from the PC source); running it again changes nothing.
#   python3 tools/ctl_patch.py app/src/main/assets/web/index.html
import sys
p = sys.argv[1]; s = open(p, encoding='utf-8').read()
if 'jctl.js' not in s:
    a = '<script src="jmedia.js"></script>'
    assert s.count(a) == 1, 'the jmedia.js script tag'
    s = s.replace(a, a + '\n<script src="jctl.js"></script>')
    b = 'phoneInit();JMED.init();'
    assert s.count(b) == 1, 'the boot line'
    s = s.replace(b, b + 'window.JCTL&&JCTL.init();')
    open(p, 'w', encoding='utf-8').write(s)
    print('patched')
else:
    print('already has jctl.js')
