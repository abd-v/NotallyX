#!/usr/bin/env python3
# Journal for Android 1.26.0: four more themes and the darkness (user, 2027-01-02: "Add other themes, allow for changing of the
# darkness"). Writes, from the same colours tools/themes_patch.py worked from (it is run again here, on a copy of 1.23.2's files,
# git 374a540, and 1.24.0's jpaper.css, git a8c9cc1, to get its table of colours and their roles):
#   app/src/main/assets/web/jlooks.css    the new themes' values, and each theme's colours at each step of darkness
#   app/src/main/java/.../Looks.kt        the same colours for the app (its window, bars, splash, the quick opening)
#   app/src/main/res/values*/looks.xml    the new themes' window styles, and (Android 12+) a splash style for each theme and step
# The new themes: Mist and Sage (the paper look, its greys turned cool blue and soft green), Night and Forest (the dark look, its
# greys turned deep blue and deep green); each accent its own, the sections' colours kept. The darkness: five steps, the theme as it
# is in the middle; only the page's grounds, sheets and lines change (the writing stays as it is): darker takes a dark theme's
# grounds towards black and a light theme's towards its ink, lighter the other way.
# After 1.26.0 (user, 2027-01-02: "Add other more paper like themes, with different fonta"): Book, Typewriter, Notebook and Newsprint,
# the paper look in four more papers (cream, typing paper, bright notebook white, grey newsprint; dl: the grounds a little lighter or
# darker), each with its own writing font (jthemes.css; free fonts under the SIL Open Font License, in assets/web/fonts, their licences
# in assets/licenses) and, for the app's quick opening, the nearest of Android's own faces (face).
#   python3 tools/looks_patch.py           (from the repository's top; run again after a change here)
import sys, os, io, re, math, contextlib, subprocess, tempfile, pathlib

TOP = pathlib.Path(__file__).resolve().parent.parent
WEB = TOP / 'app/src/main/assets/web'

def git(rev, path): return subprocess.run(['git', '-C', str(TOP), 'show', '%s:%s' % (rev, path)], capture_output=True, text=True, check=True).stdout
def table():
    tmp = pathlib.Path(tempfile.mkdtemp()) / 'web'; tmp.mkdir()
    for f in ('index.html', 'jctl.js', 'jsec.js', 'jtl.js', 'jmedia.js', 'jfast.js'): (tmp / f).write_text(git('374a540', 'app/src/main/assets/web/' + f), encoding='utf-8')
    jp = git('a8c9cc1', 'app/src/main/assets/web/jpaper.css'); (tmp / 'jpaper.css').write_text(jp, encoding='utf-8')
    sys.path.insert(0, str(TOP / 'tools')); sys.argv = ['themes_patch', str(tmp)]
    import themes_patch as TP
    with contextlib.redirect_stdout(io.StringIO()): TP.main()
    pairs = [(nm, old, new, role) for (old, new), (nm, role) in sorted(TP.PAIRS.items(), key=lambda kv: int(kv[1][0][4:]))]
    _, snames = TP.paperfile(jp)
    return TP, pairs, snames

TP, PAIRS, SNAMES = table(); PP = TP.PP
DARKROOT = '--bg:#1e1e1e;--bg2:#262626;--bg3:#2a2a2a;--ink:#dadada;--muted:#a3a3a3;--faint:#666;--line:#363636;--accent:#a882ff;--accent-s:rgba(168,130,255,.25);--sel:rgba(168,130,255,.33);--hl:rgba(255,208,0,.4)'
def kv(s): return [tuple(x.split(':', 1)) for x in s.split(';') if x]

# ---------- colours ----------
def parse(v):
    if not re.fullmatch(r'#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)', v.strip()): return None
    return PP.parse(v)
def fmt(like, r, g, b, a): return TP.fmt(like, r, g, b, a)
def lin(c): c /= 255; return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def unlin(c): c = max(0.0, min(1.0, c)); return 255 * (12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055)
def oklab(r, g, b):
    r, g, b = lin(r), lin(g), lin(b)
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3); m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3); s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    return 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
def rgb(L, a, b):
    l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3; m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3; s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    return unlin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), unlin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), unlin(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
def lch(L, C, h): return rgb(L, C * math.cos(math.radians(h)), C * math.sin(math.radians(h)))
def hue(r, g, b): L, a, bb = oklab(r, g, b); return L, math.hypot(a, bb), math.degrees(math.atan2(bb, a)) % 360

# ---------- the themes ----------
# family, where its values come from (paper: 1.24.0's; dark: 1.23.2's), the greys' hue and chroma (grounds, writing), the accent
NEW = {
    'mist':   dict(light=True,  name='Mist',   hue=236, cb=0.008, ct=0.024, acc=(31, 111, 138)),   # cool blue-grey paper, a deep teal
    'sage':   dict(light=True,  name='Sage',   hue=145, cb=0.010, ct=0.022, acc=(54, 124, 84)),    # soft green-grey paper, a deep green
    'night':  dict(light=False, name='Night',  hue=262, cb=0.030, ct=0.014, acc=(128, 164, 255)),  # deep blue, a soft blue
    'forest': dict(light=False, name='Forest', hue=158, cb=0.026, ct=0.012, acc=(120, 201, 148)),  # deep green, a soft green
    'book':       dict(light=True, name='Book',       hue=82,  cb=0.024, ct=0.018, dl=-0.022, acc=(139, 58, 43)),   # a book's cream page, brick red
    'typewriter': dict(light=True, name='Typewriter', hue=92,  cb=0.010, ct=0.004, dl=-0.008, acc=(182, 52, 44)),   # typing paper, ribbon red
    'notebook':   dict(light=True, name='Notebook',   hue=250, cb=0.005, ct=0.070, dl=0.012,  acc=(38, 92, 190)),   # bright notebook white, blue ink
    'newsprint':  dict(light=True, name='Newsprint',  hue=98,  cb=0.009, ct=0.003, dl=-0.040, acc=(40, 72, 110)),   # grey newsprint, slate blue
}
ORDER = ['paper', 'sepia', 'mist', 'sage', 'book', 'typewriter', 'notebook', 'newsprint', 'dark', 'black', 'night', 'forest']
CLASS = {'paper': 'paper', 'sepia': 'paper sepia', 'mist': 'paper mist', 'sage': 'paper sage', 'book': 'paper book', 'typewriter': 'paper typewriter',
         'notebook': 'paper notebook', 'newsprint': 'paper newsprint', 'dark': '', 'black': 'black', 'night': 'night', 'forest': 'forest'}
LIGHT = {t: t in ('paper', 'sepia', 'mist', 'sage', 'book', 'typewriter', 'notebook', 'newsprint') for t in ORDER}
STYLE = {t: 'Theme.Journal' + ('' if t == 'paper' else '.' + t.title()) for t in ORDER}
# the writing's font (jthemes.css has the faces), and the nearest of Android's own for the app's quick opening
FACE = {'book': 'serif', 'typewriter': 'monospace', 'notebook': 'casual', 'newsprint': 'serif'}

def tinted(val, th):
    """A grey of the theme's family turned to its hue (same lightness); its accent turned to the theme's accent."""
    c = parse(val)
    if not c: return val
    r, g, b, a = c; L, sat = TP.lum(c)
    key = (round(r), round(g), round(b))
    AL, AC, AH = hue(*th['acc'])
    if th['light']:
        if key == (49, 80, 201): return fmt(val, *th['acc'], a)
        if key == (74, 94, 224): return fmt(val, *lch(min(0.92, AL + 0.07), AC, AH), a)
        if key == (201, 211, 255): return fmt(val, *lch(0.88, 0.05, AH), a)
    else:
        if key == (168, 130, 255): return fmt(val, *th['acc'], a)
        if key == (201, 160, 255): return fmt(val, *lch(min(0.92, AL + 0.08), AC * 0.8, AH), a)
    if sat > 0.12: return val
    Lo = oklab(r, g, b)[0]
    if th.get('dl') and Lo > 0.8: Lo = max(0.0, min(0.998, Lo + th['dl']))   # (the grounds of a paper a little lighter or darker)
    if th['light']: k = max(0.0, min(1.0, (Lo - 0.45) / 0.4)); C = th['ct'] + (th['cb'] - th['ct']) * k   # grounds (light) cb, writing ct
    else: k = max(0.0, min(1.0, (Lo - 0.35) / 0.45)); C = th['cb'] + (th['ct'] - th['cb']) * k          # grounds (dark) cb, writing ct
    if Lo > 0.995 or Lo < 0.005: C = 0 if Lo < 0.005 else C * 0.6
    return fmt(val, *lch(Lo, C, th['hue']), a)

_PAL = {}
def palette(t):
    """Every var the theme sets, with its value (the page's own colours where the theme keeps them)."""
    if t not in _PAL: _PAL[t] = _palette(t)
    return dict(_PAL[t])
def _palette(t):
    out = {}
    if LIGHT[t]:
        for k, v in kv(TP.ROOT['paper']): out[k] = v
        for nm, old, new, role in PAIRS: out[nm] = new
        for k, lit in SNAMES.items(): out[k] = lit
        if t == 'sepia':
            for k, v in kv(TP.ROOT['sepia']): out[k] = v
            for nm, old, new, role in PAIRS: out[nm] = TP.sepia(new)
            for k, lit in SNAMES.items(): out[k] = TP.sepia(lit)
    else:
        for k, v in kv(DARKROOT): out[k] = v
        for nm, old, new, role in PAIRS: out[nm] = old
        if t == 'black':
            for k, v in kv(TP.ROOT['black']): out[k] = v
            for nm, old, new, role in PAIRS: out[nm] = TP.black(old, role) or old
    if t in NEW:
        th = NEW[t]
        for k in list(out):
            if k.startswith('--c-') and k not in ('--c-a', '--c-w'): continue
            out[k] = tinted(out[k], th)
        a = th['acc']; out['--accent'] = '#%02x%02x%02x' % a
        out['--accent-s'] = 'rgba(%d,%d,%d,%s)' % (a + ('.1' if th['light'] else '.25',)); out['--sel'] = 'rgba(%d,%d,%d,%s)' % (a + ('.2' if th['light'] else '.33',))
        if not th['light']:
            out['--pp107'], out['--pp108'], out['--pp109'], out['--pp110'] = 'var(--ink)', 'var(--muted)', 'var(--line)', 'dark'
    return out

# ---------- the darkness ----------
STEPS = [-2, -1, 1, 2]   # (0: the theme as it is)
def darker(val, t, k):
    c = parse(val)
    if not c: return val
    r, g, b, a = c; L, sat = TP.lum(c)
    if sat > 0.2: return val
    if LIGHT[t]:
        if L <= 0.72: return val                  # the writing
        ink = parse(palette(t)['--ink'])[:3]
        m = {1: 0.06, 2: 0.12}.get(k) if k > 0 else None
        n = tuple(x + (i - x) * m for x, i in zip((r, g, b), ink)) if k > 0 else tuple(x + (255 - x) * {-1: 0.4, -2: 0.8}[k] for x in (r, g, b))
    else:
        if L >= 0.3: return val                   # the writing
        if k > 0: d = ({1: 5, 2: 10} if t == 'black' else {1: 14, 2: 28})[k]; n = tuple(max(0, x - d) for x in (r, g, b))
        else: u = {-1: 10, -2: 20}[k]; n = tuple(min(255, x + u) for x in (r, g, b))
    n = tuple(int(x + 0.5) for x in n)
    return fmt(val, *n, a)

def resolved(t, k):
    p = palette(t)
    return p if k == 0 else {n: darker(v, t, k) for n, v in p.items()}

def hexrgb(v): c = parse(v); return tuple(int(x + 0.5) for x in c[:3])

def main():
    line = lambda sel, d: sel + '{' + ';'.join('%s:%s' % x for x in d) + '}\n'
    css = ['/* Journal for Android 1.26.0: Mist, Sage, Night and Forest, and each theme at each step of darkness (Settings › Theme, Darkness;\n'
           '   user, 2027-01-02: "Add other themes, allow for changing of the darkness"); after it Book, Typewriter, Notebook and Newsprint (user,\n'
           '   2027-01-02: "Add other more paper like themes, with different fonta"; their fonts in jthemes.css).\n'
           '   Written by tools/looks_patch.py: edit the tool, not this file.\n'
           '   A theme is html.<its class> (jtheme.js); the darkness html[data-dk="-2".."2"], set only when not 0. */\n']
    base = {t: palette('paper' if NEW[t]['light'] else 'dark') for t in NEW}
    for t in NEW:
        p = palette(t); css.append(line('html.' + t, [(n, v) for n, v in p.items() if v != base[t].get(n)]))
    for t in ORDER:
        p = palette(t)
        for k in STEPS:
            q = resolved(t, k); d = [(n, v) for n, v in q.items() if v != p[n]]
            css.append(line('html[data-theme="%s"][data-dk="%d"]' % (t, k), d))
    (WEB / 'jlooks.css').write_text(''.join(css), encoding='utf-8')

    # the app: each theme's colours, and its ground, bar and line at each step (-2..2)
    kt = ['package com.abdulrahman.journal\n\n',
          '// Written by tools/looks_patch.py (Journal 1.26.0): edit the tool, not this file. The themes\' colours as the page has them (jthemes.css,\n',
          '// jlooks.css), so the window, the bars and the splash are the page\'s own colour before it is drawn.\n',
          'object Looks {\n',
          '    class L(val style: Int, val light: Boolean, val ink: Int, val faint: Int, val muted: Int, val accent: Int, val bg: IntArray, val bar: IntArray, val line: IntArray, val splash: IntArray, val face: String)\n',
          '    val ALL: Map<String, L> = linkedMapOf(\n']
    rn = lambda s: 'R.style.' + s.replace('.', '_')
    for t in ORDER:
        p = palette(t); col = lambda v: '0x%02X%02X%02X.toInt() or -0x1000000' % hexrgb(v)
        per = {f: ', '.join(col(resolved(t, k)[v]) for k in (-2, -1, 0, 1, 2)) for f, v in (('bg', '--bg'), ('bar', '--bg2'), ('line', '--line'))}
        sp = ', '.join(rn(STYLE[t] + ('' if k == 0 else '.D' + ('m' if k < 0 else 'p') + str(abs(k)))) for k in (-2, -1, 0, 1, 2))
        kt.append('        "%s" to L(%s, %s, %s, %s, %s, %s,\n            intArrayOf(%s),\n            intArrayOf(%s),\n            intArrayOf(%s),\n            intArrayOf(%s), "%s"),\n'
                  % (t, rn(STYLE[t]), 'true' if LIGHT[t] else 'false', col(p['--ink']), col(p['--faint']), col(p['--muted']), col(p['--accent']), per['bg'], per['bar'], per['line'], sp, FACE.get(t, 'sans-serif')))
    kt.append('    )\n}\n')
    (TOP / 'app/src/main/java/com/abdulrahman/journal/Looks.kt').write_text(''.join(kt), encoding='utf-8')

    # window styles for the new themes (as Sepia's and Dark's, by hand in themes.xml), and Android 12+'s splash at each step
    def style(name, parent, bg, acc, light, v):
        it = [('windowBackground', bg), ('colorBackground', bg), ('colorPrimary', bg), ('colorPrimaryDark', bg), ('colorAccent', acc), ('statusBarColor', bg), ('navigationBarColor', bg),
              ('windowLightStatusBar', 'true' if light else 'false')]
        if v >= 27: it.append(('windowLightNavigationBar', 'true' if light else 'false'))
        if v >= 31: it += [('windowSplashScreenBackground', bg), ('windowSplashScreenAnimatedIcon', '@mipmap/ic_launcher_foreground')]
        return '    <style name="%s" parent="%s">\n%s    </style>\n' % (name, parent, ''.join('        <item name="android:%s">%s</item>\n' % x for x in it))
    hx = lambda v: '#FF%02X%02X%02X' % hexrgb(v)
    for folder, v in (('values', 21), ('values-v27', 27), ('values-v31', 31)):
        x = ['<?xml version="1.0" encoding="utf-8"?>\n<!-- Written by tools/looks_patch.py (Journal 1.26.0): edit the tool, not this file -->\n<resources>\n']
        for t in NEW:
            p = palette(t); x.append(style(STYLE[t], 'android:Theme.Material.%sNoActionBar' % ('Light.' if LIGHT[t] else ''), hx(p['--bg']), hx(p['--accent']), LIGHT[t], v))
        if v >= 31:
            x.append('    <!-- the splash at each step of darkness (MainActivity gives Android the one for the pick: setSplashScreenTheme) -->\n')
            for t in ORDER:
                for k in STEPS:
                    q = resolved(t, k); x.append(style(STYLE[t] + '.D' + ('m' if k < 0 else 'p') + str(abs(k)), STYLE[t], hx(q['--bg']), hx(q['--accent']), LIGHT[t], v))
        x.append('</resources>\n')
        (TOP / 'app/src/main/res' / folder / 'looks.xml').write_text(''.join(x), encoding='utf-8')
    print('looks_patch: %d themes, %d steps; samples (ground, writing, accent):' % (len(ORDER), len(STEPS) + 1))
    for t in ORDER: p = palette(t); print("  ['%s', '%s', '%s', '%s', '%s']," % (t, NEW[t]['name'] if t in NEW else t.title(), '#%02x%02x%02x' % hexrgb(p['--bg']), '#%02x%02x%02x' % hexrgb(p['--ink']), '#%02x%02x%02x' % hexrgb(p['--accent'])))

if __name__ == '__main__': main()
