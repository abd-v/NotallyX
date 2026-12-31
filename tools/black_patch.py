# Journal for Android 1.22.0: the page's own part of the black look and of the panels that come in filled (user, 2026-12-31: "Make
# everything dark black theme", "Things like the obsidian swipping isnt 5yere").
#   python3 tools/black_patch.py app/src/main/assets/web/index.html      (once; run on the 1.21.0 page)
# The sheets, the bars and the panels are in jctl.js; the PC's page keeps its own colours.
import sys, pathlib
p = pathlib.Path(sys.argv[1]); s = p.read_text(encoding='utf-8')
def rep(a, b, n=1):
    global s
    if s.count(a) != n: sys.exit(f'black_patch: expected {n} of {a[:90]!r}, found {s.count(a)}')
    s = s.replace(a, b)
rep(":root{--bg:#1e1e1e;--bg2:#262626;--bg3:#2a2a2a;", ":root{--bg:#000;--bg2:#000;--bg3:#000;")
rep("--faint:#666;--line:#363636;", "--faint:#727272;--line:#262626;")
# code, which was a grey on the grey
rep(".md .we-code{font:.875em var(--mono);background:var(--bg2)", ".md .we-code{font:.875em var(--mono);background:#1a1a1a")
rep(".md .we-pre{font:.875em/1.5 var(--mono);background:var(--bg2)}", ".md .we-pre{font:.875em/1.5 var(--mono);background:#121212}")
# the Clipboard's cards, the transcript's little signs
rep("5%,#202020)", "6%,#080808)", 3); rep("22%,#202020)", "22%,#080808)"); rep("9%,#232323)", "12%,#0c0c0c)")
rep("border-radius:7px;background:#3a3a3a;color:var(--ink)", "border-radius:7px;background:#1c1c1c;color:var(--ink)")
rep("background:#3a3a3aee;color:var(--ink)", "background:#1c1c1cee;color:var(--ink)")
rep("#set button.b:hover{border-color:#555;background:#333}", "#set button.b:hover{border-color:#555;background:#1c1c1c}")
rep("background:var(--sheet,#2b2b2b);box-shadow:0 0 0 100vma", "background:var(--sheet,#000);box-shadow:0 0 0 100vma")
# the right panel is filled as the swipe that brings it in begins (jctl.js sideFill), and not once more when it is open
rep("catch(x){}if(on)sideDraw();measureAll()}", "catch(x){}if(on&&!(PHONE&&window.JCTL&&JCTL.sideFresh()))sideDraw();measureAll()}")
p.write_text(s, encoding='utf-8'); print('black_patch: done')
