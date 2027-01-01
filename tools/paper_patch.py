# Journal for Android 1.24.0: the paper look (user, 2027-01-01, with a picture of a printed product sheet: "Copy this minimilst
# clear appealing visual design, take your time and redo everything."). Every colour written in the page's style sheets is
# turned from the dark look into the paper one, by what it does (page, surface, raised sheet, line, text, shadow); the look's
# own design (type, days, sections, timelines, the bar, panels, sheets) is jpaper.css.
#   python3 tools/paper_patch.py app/src/main/assets/web            (once, on 1.23.2's page; --dry lists every change)
import sys, re, pathlib, colorsys
D = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.'); DRY = '--dry' in sys.argv
PAPER, SURF, RAISED, CTRL, RECESS = '#faf9f5', '#f3f2ed', '#ffffff', '#ebe9e3', '#f0eee8'
INK = (33, 32, 28)
def parse(c):
    c = c.strip()
    if c.startswith('#'):
        h = c[1:]
        if len(h) in (3, 4): h = ''.join(x * 2 for x in h)
        r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4)); a = int(h[6:8], 16) / 255 if len(h) == 8 else 1.0
        return r, g, b, a
    m = re.match(r'rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)', c)
    if m:
        a = m.group(4); a = 1.0 if a is None else (float(a[:-1]) / 100 if a.endswith('%') else float(a))
        return float(m.group(1)), float(m.group(2)), float(m.group(3)), a
    return None
def hexa(r, g, b, a=1.0):
    s = '#%02x%02x%02x' % (round(r), round(g), round(b))
    return s if a >= 0.999 else s + '%02x' % round(a * 255)
def lerp(pts, x):
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if x <= x1: return y0 + (y1 - y0) * (x - x0) / (x1 - x0) if x1 > x0 else y1
    return pts[-1][1]
def warm(L):   # a grey of lightness L (0..1) on the paper's warm scale (the sheet: #fbfaf6, its ink #21201c)
    v = 255 * L; return hexa(min(255, v + 1), v, max(0, v - 5))
def split0(v):   # a list of shadows, split at its top-level commas (not those inside var() or color-mix())
    out, d, cur = [], 0, ''
    for ch in v:
        d += ch == '('; d -= ch == ')'
        if ch == ',' and d == 0: out.append(cur); cur = ''
        else: cur += ch
    return out + [cur]
ACC = {'a882ff': '#3150c9', 'c9a0ff': '#3150c9', '7a5cff': '#3150c9', '5a35d4': '#3150c9', '6c78ff': '#4a5ee0'}
CUSTOM = {'--sheet': '#ffffff', '--panel': '#ffffff', '--bgb': '#f3f2ed'}
def role_of(prop, val, tok_at):
    p = prop.strip().lower()
    if 'mask' in p or p.startswith('--'): return 'keep'
    if p in ('box-shadow', 'text-shadow') or 'drop-shadow' in val:
        # one shadow: a ring or hairline (no offset, no blur: a border drawn as a shadow), the page's colour carried under the
        # keyboard (0 var(--kbh) 0 0 c), or a real shadow
        at = 0
        for seg in split0(val):
            if at <= tok_at <= at + len(seg): break
            at += len(seg) + 1
        if 'var(--kbh' in seg: return 'bg'
        nums = [float(x or 0) for x in re.findall(r'(-?[\d.]+)px|(?<![\w.#(-])0(?![\w.%])', re.sub(r'var\([^)]*\)|color-mix\(.*\)|#\w+|rgba?\([^)]*\)', '', seg))]
        if len(nums) >= 3 and nums[0] == 0 and nums[1] == 0 and nums[2] == 0: return 'ring'
        return 'shadow'
    if p in ('color', 'caret-color', 'fill', 'stroke', 'text-decoration-color', '-webkit-text-fill-color', 'outline-color', 'accent-color', 'scrollbar-color'): return 'text'
    if p.startswith('border') or p.startswith('outline') or p == 'column-rule': return 'border'
    if p.startswith('background'): return 'bg'
    return 'keep'
def mapc(tok, role):
    c = parse(tok)
    if not c: return tok
    r, g, b, a = c
    h = tok.lower().lstrip('#')[:6] if tok.startswith('#') else None
    if h and len(tok) in (4, 5): h = ''.join(x * 2 for x in tok.lower()[1:4])
    if h in ACC: return ACC[h] if a >= 0.999 else ACC[h] + '%02x' % round(a * 255)
    mx, mn = max(r, g, b), min(r, g, b); L = (mx + mn) / 510; sat = (mx - mn) / 255
    if sat > 0.12 or role == 'keep': return tok   # a colour of its own (the sections', red for recording), a mask: kept
    if role == 'ring':   # a ring round a picked colour (white: the ink), a gap in the colour of the surface under it, a hairline
        if a >= 0.999 and 0.09 < L <= 0.2: role = 'bg'
        else: role = 'border'
    if a >= 0.999 and (r, g, b) == (255, 255, 255) and role != 'border': return tok   # white: the white section, words on pictures
    if a >= 0.999 and (r, g, b) == (0, 0, 0) and role == 'bg': return tok   # black: behind videos, the dimming under a sheet
    if a >= 0.999 and L > 0.9 and role == 'bg': return tok   # near white: the white section on the PC
    if 0.8 <= a < 0.999 and 0.1 < L < 0.3 and role == 'bg': return RAISED + '%02x' % round(a * 255)   # a nearly solid dark surface: a raised one
    if a < 0.999:
        if L > 0.6:   # white laid over the dark: warm ink laid over the paper
            k = 1.0 if role == 'border' else 0.7
            return 'rgba(%d,%d,%d,%s)' % (*INK, ('%.3f' % min(1, a * k)).rstrip('0').rstrip('.'))
        if role == 'shadow': return 'rgba(40,34,22,%s)' % ('%.3f' % (a * 0.3)).rstrip('0').rstrip('.')
        if role == 'bg': return 'rgba(28,26,20,%s)' % ('%.3f' % (a * 0.42)).rstrip('0').rstrip('.')
        if role == 'border': return 'rgba(%d,%d,%d,%s)' % (*INK, ('%.3f' % (a * 0.6)).rstrip('0').rstrip('.'))
        return hexa(*(255 - x for x in (r, g, b)), a)
    if role == 'shadow': return 'rgba(40,34,22,.3)' if L < 0.5 else 'rgba(33,32,28,.6)'
    if role == 'bg':
        if L <= 0.09: return RECESS
        if L <= 0.125: return PAPER
        if L <= 0.155: return SURF
        if L <= 0.19: return RAISED
        if L <= 0.32: return CTRL
        return warm(lerp([(0.32, 0.86), (0.6, 0.6), (1, 0.13)], L))
    if role == 'border': return warm(lerp([(0, 0.95), (0.15, 0.925), (0.2, 0.9), (0.28, 0.865), (0.34, 0.82), (0.47, 0.72), (0.6, 0.6), (1, 0.13)], L))
    return warm(lerp([(0, 0.98), (0.2, 0.86), (0.4, 0.6), (0.47, 0.56), (0.64, 0.37), (0.855, 0.125), (1, 0.1)], L))
TOK = re.compile(r'#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b|rgba?\([^)]*\)')
SKIP = re.compile(r'^--(bg|bg2|bg3|ink|muted|faint|line|accent|accent-s|sel|hl|c-[a-z])$')   # the root's own: jpaper.css
log = []
def css(text, where):
    out, i = [], 0
    # declarations: prop:value up to ; or } (selectors hold no colours)
    def dec(m):
        prop, val = m.group(1), m.group(2)
        if SKIP.match(prop.strip()): return m.group(0)
        if prop.strip() in CUSTOM and TOK.fullmatch(val.strip().replace('!important', '')):
            log.append((where, prop.strip(), val.strip(), CUSTOM[prop.strip()], 'custom')); return prop + ':' + CUSTOM[prop.strip()]
        def one(t):
            pre = val[max(0, t.start() - 9):t.start()]
            for k, c in CUSTOM.items():
                if pre.endswith('var(' + k + ','): return c
            role = role_of(prop, val, t.start()); new = mapc(t.group(), role)
            if new != t.group(): log.append((where, prop.strip(), t.group(), new, role))
            return new
        return prop + ':' + TOK.sub(one, val)
    return re.sub(r'([\w-]+)\s*:([^;{}]*)', lambda m: dec(m) if TOK.search(m.group(2)) else m.group(0), text)
def patch(name, fn):
    p = D / name; s = p.read_text(encoding='utf-8'); t = fn(s)
    if t == s: sys.exit('paper_patch: nothing changed in ' + name)
    if not DRY: p.write_text(t, encoding='utf-8')
def page(s):
    a = s.index('<style>'); b = s.index('</style>', a)
    s = s[:a] + css(s[a:b], 'index.html') + s[b:]
    # colours written in the page's script: the canvas arrow, quiet words in lists and menus
    for old, new in (('fill="#8b8b8b"', 'fill="#a19f99"'), ('<i style="color:#555">empty</i>', '<i style="color:#a8a7a2">empty</i>'),
                     ('<span style="margin-left:auto;color:#777">Enter</span>', '<span style="margin-left:auto;color:#9a9994">Enter</span>'),
                     ('<span style="margin-left:auto;color:#777">G</span>', '<span style="margin-left:auto;color:#9a9994">G</span>')):
        if s.count(old) != 1: sys.exit('paper_patch: expected one ' + old)
        s = s.replace(old, new)
    return s
def mod(name, var='CSS'):
    def fn(s):
        m = re.search(r'const ' + var + r' = `(.*?)\n\s*`;', s, re.S)
        return s[:m.start(1)] + css(m.group(1), name) + s[m.end(1):]
    return fn
if __name__ == '__main__':   # (1.25.0: tools/themes_patch.py imports the mapping above)
    patch('index.html', page)
    for n in ('jctl.js', 'jsec.js', 'jtl.js'): patch(n, mod(n))
    patch('jmedia.js', mod('jmedia.js', 'CSSX'))
def fast(s):   # Settings › Opening times asked for --text, which the page never had: light grey words on the paper
    for old, new in (('var(--text,#ddd)', 'var(--ink)'), ('var(--muted,#999)', 'var(--muted)'), ('var(--line,#333)', 'var(--line)')):
        if old not in s: sys.exit('paper_patch: jfast.js has no ' + old)
        s = s.replace(old, new)
    return s
if __name__ == '__main__':
    patch('jfast.js', fast)
    patch('jtl.js', lambda s: s.replace('color-scheme:dark', 'color-scheme:light'))
    for w, p, o, n, r in log: print('%-11s %-22s %-10s %-12s -> %s' % (w, p[:22], r, o, n))
    print('paper_patch: %d colours%s' % (len(log), ' (dry run)' if DRY else ''))
