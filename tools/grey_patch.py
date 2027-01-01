# Journal for Android 1.23.2: the colours of 1.21.0 again, every one (user, 2027-01-01: "Revert the colours back background and
# everything", then, of 1.23.1's refined ones: "I said revert it back to the original colour scheme, the new one looks weird").
# Undoes black_patch.py's colours.
#   python3 tools/grey_patch.py app/src/main/assets/web/index.html      (once; after black_patch.py)
# The sheets, the bars and the panels are in jctl.js, the sections in jsec.js, the timelines in jtl.js.
import sys, pathlib
p = pathlib.Path(sys.argv[1]); s = p.read_text(encoding='utf-8')
def rep(a, b, n=1):
    global s
    if s.count(a) != n: sys.exit(f'grey_patch: expected {n} of {a[:90]!r}, found {s.count(a)}')
    s = s.replace(a, b)
rep(":root{--bg:#000;--bg2:#000;--bg3:#000;", ":root{--bg:#1e1e1e;--bg2:#262626;--bg3:#2a2a2a;")
rep("--faint:#727272;--line:#262626;", "--faint:#666;--line:#363636;")
rep(".md .we-code{font:.875em var(--mono);background:#1a1a1a", ".md .we-code{font:.875em var(--mono);background:var(--bg2)")
rep(".md .we-pre{font:.875em/1.5 var(--mono);background:#121212}", ".md .we-pre{font:.875em/1.5 var(--mono);background:var(--bg2)}")
rep("6%,#080808)", "5%,#202020)", 3); rep("22%,#080808)", "22%,#202020)"); rep("12%,#0c0c0c)", "9%,#232323)")
rep("border-radius:7px;background:#1c1c1c;color:var(--ink)", "border-radius:7px;background:#3a3a3a;color:var(--ink)")
rep("background:#1c1c1cee;color:var(--ink)", "background:#3a3a3aee;color:var(--ink)")
rep("#set button.b:hover{border-color:#555;background:#1c1c1c}", "#set button.b:hover{border-color:#555;background:#333}")
rep("var(--sheet,#000)", "var(--sheet,#2b2b2b)", 2)
p.write_text(s, encoding='utf-8'); print('grey_patch: done')
