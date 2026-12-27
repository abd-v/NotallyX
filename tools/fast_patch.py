# Journal for Android 1.17.0: a quicker opening. Run once on the page as 1.16.0 left it (after tools/ctl_patch.py); running
# it again changes nothing.   python3 tools/fast_patch.py app/src/main/assets/web/index.html
#  - KaTeX's stylesheet is asked for with KaTeX itself (after the journal is in place), not at the top of the page, where
#    the page waited for it before it ran anything;
#  - jsync.js (sync with the PC) is loaded once the journal is in place: it ran before the first frame; jfast.js (the
#    opening times in Settings) with it, and the page's steps are marked for it.
import sys
p = sys.argv[1]; s = open(p, encoding='utf-8').read(); o = s
a = '<link rel="stylesheet" href="katex/katex.min.css">\n'
if a in s:
    s = s.replace(a, '')
    b = "function kxLoad(){if(KX.on||KX.asked)return;KX.asked=true;"
    assert s.count(b) == 1, 'kxLoad'
    s = s.replace(b, b + "{const l=document.createElement('link');l.rel='stylesheet';l.href='katex/katex.min.css';document.head.append(l)}")
c = '<script src="jsync.js"></script>'
if c in s:
    s = s.replace(c, "<script>/* 1.17.0: sync and the opening times are loaded once the journal is in place */(function w(){if(typeof J!=='undefined'&&J.booted)setTimeout(()=>{for(const n of ['jsync.js','jfast.js']){const e=document.createElement('script');e.src=n;document.body.append(e)}},400);else setTimeout(w,100)})()</script>")
#  - the Clipboard page: a tap on a link in a copy opens it (the user: "when you press the copyboard links, they open, you
#    don't have to go through the menu"); a tap elsewhere on the card still copies it, and the menu keeps all it had
for a, b in [
    ("if(!c||Date.now()-CB.lp<700)return;const it=CB.items.find(i=>i.id===id);if(!it)return;if(it.pic)cbRead(it);else cbCopy(id)});",
     "if(!c||Date.now()-CB.lp<700)return;const it=CB.items.find(i=>i.id===id);if(!it)return;const lu=!it.pic&&e.target.closest('.cbx .u');if(lu){const n=[...c.querySelectorAll('.cbx .u')].indexOf(lu),all=[...(it.text||'').matchAll(URLRE)];openUrl(all[n]?all[n][0]:lu.textContent);return}if(it.pic)cbRead(it);else cbCopy(id)});"),
    (".clip .cbx .u{color:var(--accent)}",
     ".clip .cbx .u{color:var(--accent);text-decoration:underline;text-decoration-color:color-mix(in srgb,var(--accent) 45%,transparent);text-underline-offset:2px;cursor:pointer}"),
]:
    if b in s: continue
    assert s.count(a) == 1, a[:50]
    s = s.replace(a, b)
#  - the page's own steps marked for Settings › Opening times (jfast.js)
M = lambda n: "performance.mark('j-%s');" % n
for a, b in [("async function boot(){JSEC.init();", "async function boot(){" + M('boot') + "JSEC.init();"),
             ("J.saved=text;try{const f=", M('loaded') + "J.saved=text;try{const f="),
             ("J.view=new EditorView({state:mainState(text),parent:$('#ed')});", "J.view=new EditorView({state:mainState(text),parent:$('#ed')});" + M('view')),
             ("J.booted=true;JSEC.opened();", "J.booted=true;JSEC.opened();" + M('opened'))]:
    if M('boot') in s and a.startswith('async function boot'): continue
    if b in s: continue
    assert s.count(a) == 1, a[:40]
    s = s.replace(a, b)
if s != o:
    open(p, 'w', encoding='utf-8').write(s); print('patched')
else:
    print('already patched')
