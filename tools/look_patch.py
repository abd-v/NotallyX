# Journal for Android 1.21.0: the page's own part of the cleaner look (user, 2026-12-30: "the clean empty backgrounds make the
# text the focal point, there too much clutter for a phone screen", "Remove all tips and hints", "Add more colours").
#   python3 tools/look_patch.py app/src/main/assets/web/index.html      (once; run on the 1.20.0 page after sections/colours.py)
# The bar, the sheets and the top bar are in jctl.js, the sections in jsec.js, the pictures in jmedia.js.
import sys, pathlib, re
p = pathlib.Path(sys.argv[1]); s = p.read_text(encoding='utf-8')
def rep(a, b, n=1):
    global s
    if s.count(a) != n: sys.exit(f'look_patch: expected {n} of {a[:90]!r}, found {s.count(a)}')
    s = s.replace(a, b)
# the bar floats over the page: what comes into view goes above it
rep("function mdExt(extra){return [JMED.ext(),", "function mdExt(extra){return [...(PHONE&&window.JCTL?[EditorView.scrollMargins.of(()=>({bottom:JCTL.barRoom()}))]:[]),JMED.ext(),")
# the writing: 24 px from the edges, nothing in the margin, no words asking for words
rep("body.phone #ed .cm-content{padding:0 30px 55vh 30px}", "body.phone #ed .cm-content{padding:0 24px 60vh}body.phone .pane.note .ed .cm-content{padding:8px 24px 60vh}")
rep("body.phone #top,body.phone .pane .nhd,body.phone .crumbs{width:auto;margin-left:30px;margin-right:16px}", "body.phone #top,body.phone .pane .nhd,body.phone .crumbs{width:auto;margin-left:24px;margin-right:24px}")
rep("body.phone #ed .cm-line.jghost::before{content:'Start writing…';position:absolute;left:0;top:0;color:var(--faint);pointer-events:none}\n", "")
rep("body.phone .md .fa b{width:20px;height:20px;right:0}\n", "body.phone .md .fa b{width:20px;height:20px;right:0}body.phone .md .fa:not(.f) b{display:none}   /* the fold arrows only where something is folded */\n")
# a menu is a sheet from the bottom, as the rest
rep("body.phone #menu button{padding:10px 12px;font-size:15px}", "body.phone #menu{left:0!important;right:0;top:auto!important;bottom:0;max-height:76vh;overflow-y:auto;padding:12px 10px calc(14px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:var(--sheet,#2b2b2b);box-shadow:0 0 0 100vmax #0008;animation:jmenu .2s cubic-bezier(.32,.72,0,1)}@keyframes jmenu{from{transform:translateY(40%);opacity:.4}}"
    "body.phone #menu button{min-height:50px;padding:8px 14px;border-radius:14px;font-size:16px}body.phone #menu kbd{display:none}body.phone #menu hr{margin:6px 14px;border-color:#ffffff12}body.phone #menu .jsmdot{width:14px;height:14px;margin-right:4px}")
# words that explain: gone on the phone
rep("""+(rows.filter(r=>r.f.p!==JCB).length<=2?'<div class="nempty">Your notes and folders live here, beside the journal.<br>'+(PHONE?'The buttons above: a new note or folder · long-press one: more':'Ctrl+N: a new note · right-click: more')+'</div>':'')""",
    """+(!PHONE&&rows.filter(r=>r.f.p!==JCB).length<=2?'<div class="nempty">Your notes and folders live here, beside the journal.<br>Ctrl+N: a new note · right-click: more</div>':'')""")
rep("${E.length?'None shown':'No entries yet · Shift+→ begins one'}", "${E.length?'None':PHONE?'':'No entries yet · Shift+→ begins one'}")
rep("inp.placeholder=QS.mode==='all'?'Search the notes and the journal…':'Open a file by its name…   #tag: what has it'", "inp.placeholder=PHONE?'Search':QS.mode==='all'?'Search the notes and the journal…':'Open a file by its name…   #tag: what has it'")
rep("$('#side .sq').placeholder='Search entries'", "$('#side .sq').placeholder='Search'")
rep("e.textContent=`⋯ ${o.n} entr${o.n===1?'y':'ies'} not shown`", "e.textContent=PHONE?'⋯':`⋯ ${o.n} entr${o.n===1?'y':'ies'} not shown`")
rep("""'<div class="cbline"><i></i><span>From other apps: your last copy, each time you come back</span></div>'""", "''")
rep("""`${n} cop${n===1?'y':'ies'} · the newest at the top`""", """`${n} cop${n===1?'y':'ies'}`""")
rep("""<b>Nothing copied yet</b>Copy something and it shows up here.</div>""", """<b>Nothing copied yet</b></div>""")
rep("""<b>Nothing found</b>No copy has “${esc(CB.q.trim())}” in it.</div>""", """<b>Nothing found</b></div>""")
rep("""<div class="cbk">Everything you copy</div>""", "")
rep("""placeholder="Search what you copied\"""", """placeholder="Search\"""")
# settings: the names of the things, not what they mean (only the phone's; the PC's are its own page)
rep("""<div class="lab">${lab}<small>${sm}</small></div>""", """<div class="lab">${lab}${PHONE?'':`<small>${sm}</small>`}</div>""")
rep("PHONE?'Default · the phone’s own':'Default · Segoe UI'", "PHONE?'Default':'Default · Segoe UI'")
rep("'The same as the text')}", "PHONE?'Default':'The same as the text')}")
rep("'Default · IBM Plex Mono')}", "PHONE?'Default':'Default · IBM Plex Mono')}")
rep("PHONE?'Add fonts: tap to pick .ttf, .otf, .woff or .woff2 files.<br>They are kept with your notes (in the vault’s .fonts).'", "PHONE?'Add a font'")
rep("""Size<small>The writing (the rest stays)</small>""", """Size${PHONE?'':'<small>The writing (the rest stays)</small>'}""")
rep("""Line width<small>How wide the writing runs</small>""", """Line width${PHONE?'':'<small>How wide the writing runs</small>'}""")
rep("""Zoom<small>Everything bigger or smaller${PHONE?'':' · Ctrl+= · Ctrl+− · Ctrl+0 · Ctrl+wheel'}</small>""", """Zoom${PHONE?'':'<small>Everything bigger or smaller · Ctrl+= · Ctrl+− · Ctrl+0 · Ctrl+wheel</small>'}""")
rep("""Kept inside the app<small>Save a copy of everything (a .zip) where you choose · bring one in (a .zip, a Journal.md from the PC, or a transcript from Gridnotes)</small>""", """Copy""")
rep("""<h3>Keys</h3><div class="keys">${keys.map(([k,w])=>`<kbd>${esc(k)}</kbd><span>${esc(w)}</span>`).join('')}</div>`}""", """${PHONE?'':`<h3>Keys</h3><div class="keys">${keys.map(([k,w])=>`<kbd>${esc(k)}</kbd><span>${esc(w)}</span>`).join('')}</div>`}`}""")
# messages that only say what was done or how to do it: tell() (the phone shows none; faults and Undo stay)
for a in ["toast(c?`${COL", "toast('Begin an entry first", "toast('Already in order", "toast('In order:", "toast('#'+t+' ·", "toast('Pick one card,", "toast('Pick the cards to group",
          "toast(`Links to it updated", "toast('A new note: '", "toast('Zoom in on a list item", "toast('The right section is for", "toast('An entry for '", "toast('Added: '", "toast('Fonts, pictures and videos can", "toast('Pictures go into",
          "toast(r.updated?`Updated:"]:
    n = s.count(a)
    if not n: sys.exit('look_patch: no ' + a)
    s = s.replace(a, 'tell' + a[5:])
rep("toast(`${k} deleted · Ctrl+Z brings ${k>1?'them':'it'} back`)", "toast(PHONE?`${k} deleted`:`${k} deleted · Ctrl+Z brings ${k>1?'them':'it'} back`,PHONE?{t:'Undo',fn:cvUndo}:null)")
# the tab in view is brought into the row sideways only (the row is in the page now: scrollIntoView moved the page too)
rep("if(on)on.scrollIntoView({block:'nearest',inline:'nearest'})}", "if(on){const a=on.getBoundingClientRect(),b=el.getBoundingClientRect();if(a.left<b.left)el.scrollLeft+=a.left-b.left;else if(a.right>b.right)el.scrollLeft+=a.right-b.right}}")
# the right panel: the colours that are used (and the one chosen); a note's panel says nothing about what it does not have
rep("$('#side .scols').innerHTML=CK.map(", "$('#side .scols').innerHTML=(PHONE?CKO.filter(c=>used.has(c)||J.filter.c===c):CK).map(")
rep("""'<div class="snone">No headings yet · # starts one</div>'""", """PHONE?'':'<div class="snone">No headings yet · # starts one</div>'""")
rep("""'<div class="snone">Nothing links here yet · [[ '+esc(stemOf(t.path))+' ]] would</div>'""", """PHONE?'':'<div class="snone">Nothing links here yet · [[ '+esc(stemOf(t.path))+' ]] would</div>'""")
p.write_text(s, encoding='utf-8'); print('look_patch: done')
