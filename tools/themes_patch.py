# Journal for Android 1.25.0: themes, picked in Settings › Theme (user, 2027-01-02: "How to put it in dark mode", then "Add other
# themes"). One set of files carries them all:
#   Dark   the page of 1.23.2 as it was (the grey of 1.21.0 the user asked back for): every colour paper_patch.py turned for the paper
#          is written as var(--ppN,<1.23.2's colour>), so with no theme class each var falls back to the dark colour, exactly;
#   Paper  html.paper: 1.24.0's look (paper_patch.py's colours as the vars' values, jpaper.css's design);
#   Sepia  html.paper.sepia: the paper look in warm brown tones (every grey and the accent turned, the sections' colours kept);
#   Black  html.black: the dark look with its surfaces black.
# The values are in jthemes.css, written here; jpaper.css's own colours become var(--s-<colour>,<colour>) so Sepia can turn them.
#   python3 tools/themes_patch.py app/src/main/assets/web      (once, on 1.23.2's page and modules (git 374a540) and 1.24.0's jpaper.css)
import sys, re, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import paper_patch as PP
D = pathlib.Path(sys.argv[1])

PAIRS = {}   # (dark, paper) -> name, role
def vname(old, new, role):
    if (old, new) not in PAIRS: PAIRS[(old, new)] = ('--pp%d' % (len(PAIRS) + 1), role)
    return PAIRS[(old, new)][0]
def v(old, new, role): return 'var(%s,%s)' % (vname(old, new, role), old)

def css(text):   # paper_patch.css, each change written as a var whose fallback is the dark colour
    def dec(m):
        prop, val = m.group(1), m.group(2)
        if PP.SKIP.match(prop.strip()): return m.group(0)
        if prop.strip() in PP.CUSTOM and PP.TOK.fullmatch(val.strip().replace('!important', '')):
            if '!important' in val: sys.exit('themes_patch: !important in ' + prop)
            return prop + ':' + v(val.strip(), PP.CUSTOM[prop.strip()], 'bg')
        def one(t):
            pre = val[max(0, t.start() - 9):t.start()]
            for k, c in PP.CUSTOM.items():
                if pre.endswith('var(' + k + ','): return v(t.group(), c, 'bg')
            role = PP.role_of(prop, val, t.start()); new = PP.mapc(t.group(), role)
            return new if new == t.group() else v(t.group(), new, role)
        return prop + ':' + PP.TOK.sub(one, val)
    return re.sub(r'([\w-]+)\s*:([^;{}]*)', lambda m: dec(m) if PP.TOK.search(m.group(2)) else m.group(0), text)

def rep(s, a, b, n=1, where=''):
    if s.count(a) != n: sys.exit(f'themes_patch: expected {n} of {a[:90]!r} in {where}, found {s.count(a)}')
    return s.replace(a, b)

def page(s):
    a = s.index('<style>'); b = s.index('</style>', a)
    s = s[:a] + css(s[a:b]) + s[b:]
    # colours written in the page's markup and script: the canvas arrow, quiet words in lists and menus
    s = rep(s, 'fill="#8b8b8b"', 'style="fill:%s"' % v('#8b8b8b', '#a19f99', 'text'), where='index.html')
    s = rep(s, '<i style="color:#555">empty</i>', '<i style="color:%s">empty</i>' % v('#555', '#a8a7a2', 'text'), where='index.html')
    s = rep(s, 'color:#777">Enter<', 'color:%s">Enter<' % v('#777', '#9a9994', 'text'), where='index.html')
    s = rep(s, 'color:#777">G<', 'color:%s">G<' % v('#777', '#9a9994', 'text'), where='index.html')
    # the theme's class before the first paint (the app keeps the pick too: its bars and opening are drawn in the same colours)
    s = rep(s, '<html lang="en">', '<html lang="en" class="paper" data-theme="paper">', where='index.html')
    s = rep(s, '<title>Journal</title>\n', '''<title>Journal</title>
<script>/* 1.25.0: the theme picked in Settings, on the page before it is drawn (jtheme.js) */
(function(){var t='';try{t=(window.JournalAndroid&&JournalAndroid.theme&&JournalAndroid.theme())||localStorage.getItem('journal.theme')||''}catch(e){}
var c={paper:'paper',sepia:'paper sepia',dark:'',black:'black'};if(!(t in c))t='paper';var h=document.documentElement;h.className=c[t];h.setAttribute('data-theme',t)})()</script>
<link rel="preload" href="fonts/inter-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/inter-500.woff2" as="font" type="font/woff2" crossorigin>
''', where='index.html')
    # the same type in every theme (Inter, 1.24.0), so a theme changes colours alone
    s = rep(s, '--font:ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Inter",sans-serif;',
            '--font:"Inter",ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;', where='index.html')
    s = rep(s, '</style>\n', '</style>\n<link rel="stylesheet" href="jpaper.css">\n<link rel="stylesheet" href="jthemes.css">\n', where='index.html')
    s = rep(s, '<script src="jctl.js">', '<script src="jtheme.js"></script>\n<script src="jctl.js">', where='index.html')
    # Settings › Theme, first on the phone
    s = rep(s, '\n  <h3>Fonts</h3>', "\n  ${PHONE&&window.JTHEME?JTHEME.row():''}<h3>Fonts</h3>", where='index.html')
    return s

def mod(var='CSS'):
    def fn(s):
        m = re.search(r'const ' + var + r' = `(.*?)\n\s*`;', s, re.S)
        return s[:m.start(1)] + css(m.group(1)) + s[m.end(1):]
    return fn
def fast(s):   # Settings › Opening times asked for --text, which the page never had
    for old, new in (('var(--text,#ddd)', 'var(--ink)'), ('var(--muted,#999)', 'var(--muted)'), ('var(--line,#333)', 'var(--line)')):
        inner = old[old.index(',') + 1:-1]
        s = rep(s, old, 'var(%s,%s)' % (vname(inner, new, 'text'), old), n=s.count(old), where='jfast.js')
    return s
def tl(s): return rep(s, 'color-scheme:dark', 'color-scheme:' + v('dark', 'light', 'keep'), n=s.count('color-scheme:dark'), where='jtl.js')

# ---------- the themes' values ----------
def lum(c): r, g, b, a = c; return (max(r, g, b) + min(r, g, b)) / 510, (max(r, g, b) - min(r, g, b)) / 255
def fmt(like, r, g, b, a):
    if like.startswith('rgb'): return 'rgba(%d,%d,%d,%s)' % (round(r), round(g), round(b), ('%.3f' % a).rstrip('0').rstrip('.')) if a < 0.999 else 'rgb(%d,%d,%d)' % (round(r), round(g), round(b))
    return PP.hexa(r, g, b, a)
def black(old, role):   # the dark colour with its surfaces black: #1e1e1e -> #000, a line #363636 -> #262626
    c = PP.parse(old)
    if not c: return None
    r, g, b, a = c; L, sat = lum(c)
    if sat > 0.12: return None
    if role == 'ring': role = 'bg' if a >= 0.999 and 0.09 < L <= 0.2 else 'border'
    if role == 'bg' and L < 0.35 and not (a < 0.999 and L > 0.6): n = tuple(max(0, x - 30) for x in (r, g, b))
    elif role == 'border' and a >= 0.999 and 0.12 < L < 0.35: n = tuple(x - 16 for x in (r, g, b))
    else: return None
    out = fmt(old, *n, a)
    return None if out == old else out
# Sepia: the paper's warm greys laid on a brown ramp (by lightness), its cobalt a burnt orange
SEP = [(0.0, (26, 20, 12)), (0.1216, (59, 47, 32)), (0.3608, (107, 90, 68)), (0.5353, (150, 134, 112)), (0.8333, (214, 200, 172)),
       (0.8784, (224, 212, 187)), (0.906, (228, 217, 193)), (0.927, (233, 223, 200)), (0.941, (236, 226, 203)), (0.9706, (244, 236, 216)), (1.0, (251, 246, 234))]
SACC = (168, 83, 42)   # #a8532a
def ramp(L):
    for (x0, c0), (x1, c1) in zip(SEP, SEP[1:]):
        if L <= x1:
            k = 0 if x1 == x0 else (L - x0) / (x1 - x0); return tuple(a + (b - a) * k for a, b in zip(c0, c1))
    return SEP[-1][1]
def sepia(val):
    c = PP.parse(val)
    if not c: return val
    r, g, b, a = c; L, sat = lum(c)
    if (round(r), round(g), round(b)) in ((49, 80, 201), (74, 94, 224)): return fmt(val, *SACC, a)
    if (round(r), round(g), round(b)) == (201, 211, 255): return fmt(val, 236, 203, 184, a)   # the cobalt's light tint
    if sat > 0.12: return val
    return fmt(val, *ramp(L), a)

def paperfile(s):   # jpaper.css's own colours as var(--s-<colour>,<colour>), so Sepia can turn them
    names = {}
    def nm(t):
        k = '--s-' + re.sub(r'[^0-9a-z]+', '-', t.lower().lstrip('#')).strip('-')
        names[k] = t; return 'var(%s,%s)' % (k, t)
    def dec(m):
        prop, val = m.group(1), m.group(2)
        return prop + ':' + PP.TOK.sub(lambda t: nm(t.group()) if sepia(t.group()) != t.group() else t.group(), val)
    head, sep, body = s.partition('/* ---------- the paper:')
    body = re.sub(r'([\w-]+)\s*:([^;{}]*)', lambda m: dec(m) if PP.TOK.search(m.group(2)) else m.group(0), body)
    return head + sep + body, names

ROOT = {
  'paper': '--bg:#faf9f5;--bg2:#f3f2ed;--bg3:#ffffff;--ink:#21201c;--muted:#5f5e59;--faint:#8f8e89;--line:#e4e2dc;--accent:#3150c9;--accent-s:rgba(49,80,201,.1);'
           '--sel:rgba(49,80,201,.2);--hl:rgba(255,214,10,.45);'
           '--c-r:#e0453f;--c-o:#e8872a;--c-y:#e2b714;--c-g:#2f9e58;--c-c:#17a8b8;--c-b:#3a7be0;--c-p:#8a5cf0;--c-k:#e8609f;--c-n:#a8703f;--c-h:#f06a4f;'
           '--c-d:#c99a1c;--c-l:#86b52a;--c-m:#3fbf90;--c-t:#14897d;--c-s:#5cb2f0;--c-i:#4f5bd5;--c-v:#c949d1;--c-a:#8d8c87;--c-w:#ffffff',
  'sepia': '--bg:#f4ecd8;--bg2:#ece2cb;--bg3:#fbf6ea;--ink:#3b2f20;--muted:#6b5a44;--faint:#968670;--line:#e0d4bb;--accent:#a8532a;--accent-s:rgba(168,83,42,.12);'
           '--sel:rgba(168,83,42,.22);--hl:rgba(240,190,30,.42);--c-a:#948571;--c-w:#fbf6ea',
  'black': '--bg:#000;--bg2:#0e0e0e;--bg3:#121212;--faint:#727272;--line:#262626',
}

def main():
    def patch(name, fn):
        p = D / name; s = p.read_text(encoding='utf-8'); t = fn(s)
        if t == s: sys.exit('themes_patch: nothing changed in ' + name)
        p.write_text(t, encoding='utf-8')
    patch('index.html', page)
    for n in ('jctl.js', 'jsec.js', 'jtl.js'): patch(n, mod())
    patch('jmedia.js', mod('CSSX'))
    patch('jfast.js', fast)
    patch('jtl.js', tl)
    jp = D / 'jpaper.css'; ps, snames = paperfile(jp.read_text(encoding='utf-8')); jp.write_text(ps, encoding='utf-8')
    pp = sorted(PAIRS.items(), key=lambda kv: int(kv[1][0][4:]))
    line = lambda sel, d: sel + '{' + ';'.join('%s:%s' % kv for kv in d) + '}\n'
    out = ['/* Journal for Android 1.25.0: the themes (Settings › Theme; user, 2027-01-02: "How to put it in dark mode", "Add other themes").\n'
           '   Written by tools/themes_patch.py; edit the tool, not this part. --ppN are the colours paper_patch.py turned for the paper look: each is\n'
           '   written in the page as var(--ppN,<the dark colour>), so Dark (no class) is 1.23.2 exactly; --s-* are jpaper.css\'s own colours. */\n']
    out.append(line('html.paper', [tuple(x.split(':', 1)) for x in ROOT['paper'].split(';')] + [(n, new) for (old, new), (n, r) in pp]))
    out.append(line('html.sepia', [tuple(x.split(':', 1)) for x in ROOT['sepia'].split(';')] + [(n, sepia(new)) for (old, new), (n, r) in pp if sepia(new) != new]
                    + [(k, sepia(t)) for k, t in sorted(snames.items())]))
    out.append(line('html.black', [tuple(x.split(':', 1)) for x in ROOT['black'].split(';')] + [(n, black(old, r)) for (old, new), (n, r) in pp if black(old, r)]))
    t = D / 'jthemes.css'; s = t.read_text(encoding='utf-8') if t.exists() else ''
    mark = '/* ---------- (the rest of this file is written by hand) ---------- */\n'
    rest = s.split(mark, 1)[1] if mark in s else ''
    t.write_text(''.join(out) + mark + rest, encoding='utf-8')
    print('themes_patch: %d colours as vars (%d for black), %d of jpaper.css\'s own' % (len(PAIRS), sum(1 for (o, n), (nm, r) in pp if black(o, r)), len(snames)))

if __name__ == '__main__': main()
