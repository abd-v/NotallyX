// Journal for Android 1.18.0 (1.18.1): the page's side of the quick opening.
// User, 2026-12-27: "Is it possible to make it much quicker, much more? Like notally". On their phone (Settings › Opening
// times) the app itself is up at 0.07 s, but the web editor's code takes until 0.6–1.0 s, and the keyboard comes after. So
// the phone now opens with its own native text box (Quick.kt): the part of the journal where the cursor will land, the
// keyboard up, typing at once. Meanwhile this page starts behind it; once it is in place, what was typed there is handed
// to it (jQuick), the cursor where it was, and the page takes over.
//  - quickSnap(): when Journal leaves the screen, what the next opening will show (where you go on writing, a few
//    paragraphs before it, the rest of that part of the day, its date and section, the colours and the text size) is
//    given to the phone, which keeps it in its own settings;
//  - jQuick(o): the phone's box as it is now (its text, its selection); the first time it is put in the journal where
//    it came from (checked against the journal as it is: if it changed meanwhile, what was typed is added where you left
//    off instead and nothing is lost), then each later call only replaces that part again. The phone says when it may
//    let go of its box (quickAck), and waits for a pause in typing to do it.
(() => {
  const A = window.JournalAndroid;
  if (!A || !A.quickKeep) return;   // (loaded before the page's own code: PHONE, J and the rest are looked at later)
  const HEAD = /^## (\d{4}-\d{2}-\d{2})/, SEC = /^### \{([a-z])\} ?(.*)$/, EMB = /^\s*!\[/;
  const EMBL = /^!\[(?:[^\]\\\n]|\\.)*\]\([^)\s]+(?:[ \t]+"(?:[^"\\\n]|\\.)*")?\)[ \t]*$/;   // (jsec's: a picture's line)
  const BEFORE = 2400, AFTER = 1400;
  const cv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  function look() {
    const o = { bg: cv('--bg'), bar: cv('--bg2'), ink: cv('--ink'), muted: cv('--muted'), faint: cv('--faint'), accent: cv('--accent'), line: cv('--line') };
    o.fs = parseFloat(cv('--fs')) || 16;
    try { const L = J.view.contentDOM.querySelector('.cm-line:not(.jh):not(.jlead)'); const lh = L && parseFloat(getComputedStyle(L).lineHeight); if (lh > 0) o.lh = lh } catch (x) { }
    // 1.18.1: the bars' heights, and where a day's box, a section's block and their writing are drawn across the width (from
    // the left and right edges), so the phone's box is laid out the same: its lines wrap where these do
    try {
      const W = innerWidth, r1 = x => Math.round(x * 10) / 10, t = document.getElementById('tabs'), k = document.getElementById('kb');
      if (t && t.offsetHeight) o.tabsH = r1(t.getBoundingClientRect().height);
      if (k && k.offsetHeight) o.kbH = r1(k.getBoundingClientRect().height);
      const side = e => { const r = e.getBoundingClientRect(); return [r1(r.left), r1(W - r.right)] };
      const text = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return [r1(r.left + parseFloat(cs.paddingLeft)), r1(W - r.right + parseFloat(cs.paddingRight))] };
      const C = J.view.contentDOM, g = {}, dl = C.querySelector('.cm-line:not(.jh):not(.jlead):not(.jsb):not(.jsh):not(.jend)'), sl = C.querySelector('.cm-line.jsb');
      if (dl) g.dt = text(dl); if (sl) g.st = text(sl);
      const b = document.querySelector('#col .jbox'), sb = document.querySelector('#col .jsbox'); if (b) g.bx = side(b); if (sb) g.sx = side(sb);
      o.g = g; o.w = W;
    } catch (x) { }
    return o;
  }
  function label(date) {
    const today = dayOf(new Date()), d = dateObj(date), wd = WD[d.getDay()];
    return { dayText: date === today ? 'Today · ' + wd : wd, dateText: longDate(date), today: date === today };
  }

  // what the next opening shows natively, worked out from where the page itself will open (JSEC.spot)
  function snapOf() {
    const v = J.view; if (!v || !window.JSEC || !JSEC.spot) return null;
    const D = v.state.doc, today = dayOf(new Date()), sp = JSEC.spot(), base = { v: 1, iso: today, at: Date.now(), look: look() };
    if (!sp || sp.pos == null) return null;
    // 1.19.0: the page's picture kept in a pause in typing, if the page still looks just like it: the next opening shows it
    const pk = picNow();
    if (pk) return { ...base, mode: 'region', ...label(pk.date), sec: pk.sec, from: pk.from, orig: pk.text, cur: pk.cur, pre: D.sliceString(Math.max(0, pk.from - 40), pk.from), post: D.sliceString(pk.from + pk.text.length, Math.min(D.length, pk.from + pk.text.length + 40)),
      pic: { id: pk.id, x: pk.x, y: pk.y, w: pk.w, cy: pk.cy } };
    let p = sp.pos;
    const L = D.lineAt(Math.min(p, D.length));
    // the empty line at the top: a new day's page begins there
    if (L.number === 1 && !sp.add) return { ...base, mode: 'new', ...label(today) };
    // the day (and the section) it is in
    if (sp.add) { const h = HEAD.exec(L.text); return h ? { ...base, mode: 'here', ...label(h[1]), sec: null } : null }
    if (HEAD.test(L.text) || SEC.test(L.text)) return null;   // on a heading: the usual opening
    let date = null, sec = null, a = 0;
    for (let n = L.number - 1; n >= 1; n--) {
      const t = D.line(n).text, h = HEAD.exec(t), s = h ? null : SEC.exec(t);
      if (s && !sec) { sec = { c: s[1], name: s[2] || '', color: cv('--c-' + s[1]) }; if (!a) a = n + 1 }
      if (h) { date = h[1]; if (!a) a = n + 1; break }
    }
    if (!date) return null;
    const lab = label(date);
    // nothing written yet there, or the cursor under a picture: an empty box, filled where the page puts the cursor
    if (EMB.test(L.text)) return { ...base, mode: 'here', ...lab, sec };
    let b = L.number;
    for (let n = L.number + 1; n <= D.lines; n++) { const t = D.line(n).text; if (HEAD.test(t) || SEC.test(t)) break; b = n }
    while (b > L.number && !D.line(b).text.trim()) b--;
    let from = D.line(a).from, to = D.line(b).to;
    if (p - from > BEFORE) from = D.lineAt(p - BEFORE).from;
    if (to - p > AFTER) to = D.lineAt(p + AFTER).to;
    if (from > p) from = L.from;
    if (to < p) to = L.to;
    // with a little of what comes before and after it, so it is found again exactly (and not taken for what was typed)
    return { ...base, mode: 'region', ...lab, sec, from, orig: D.sliceString(from, to), cur: p - from, pre: D.sliceString(Math.max(0, from - 40), from), post: D.sliceString(to, Math.min(D.length, to + 40)) };
  }
  let last = '';
  function quickSnap() {
    try {
      const s = snapOf(), j = s ? JSON.stringify(s) : '';
      const k = j && j.replace(/"at":\d+,/, '');
      if (k === last) return; last = k;
      A.quickKeep(j);
    } catch (x) { try { A.log('quickSnap: ' + (x && x.message || x)) } catch (y) { } }
  }
  window.quickSnap = quickSnap;
  // when Journal leaves the screen, and when it changes while out of sight (sync with the PC goes on then)
  let hidT = 0;
  const hook = () => { const sv = window.saveNow; if (typeof sv !== 'function' || sv.jq) return; const w = async function () { const r = await sv.apply(this, arguments); if (document.hidden) { clearTimeout(hidT); hidT = setTimeout(quickSnap, 300) } return r }; w.jq = true; window.saveNow = w };
  function setup() {
    if (!PHONE) return;
    const away = window.jAway; window.jAway = function () { const r = away && away.apply(this, arguments); quickSnap(); return r };
    document.addEventListener('visibilitychange', () => { if (document.hidden) setTimeout(quickSnap, 50) });
    hook(); setTimeout(hook, 3000);
    try { picSetup() } catch (x) { try { A.log('picSetup: ' + x) } catch (y) { } }
  }
  (function wait() { if (typeof J !== 'undefined' && J.booted) setup(); else setTimeout(wait, 100) })();

  /* ---------- 1.19.0: a picture of the page for the next opening ---------- */
  // User, 2026-12-30: "The opening of the mobile journal is still wrong, it opens with empty sections then the pop, fix the
  // start." The phone's own box drew only the part you go on in (that one section, or an empty block when the cursor was
  // under a picture), so the rest of the day, the other sections and the bars came in around it when the page took over.
  // Now, in a pause in typing with the keyboard up, the phone keeps a picture of the page just as it is (MainActivity
  // picTake). When Journal leaves the screen and the page still looks like that picture, the next opening shows it, with
  // only the line you go on in live for typing (Quick.kt), and the page opens under it in the same place (cy below), so
  // the first thing shown is what the page then shows. Otherwise the box is drawn as before.
  let PIC = null, PEND = null, picT = 0, picBusy = 0, picLast = 0, picBad = 0;
  const PIC_QUIET = 1200, PIC_GAP = 2500;
  const lineEl = (v, pos) => { try { const r = v.domAtPos(pos); let e = r.node.nodeType === 1 ? r.node : r.node.parentElement; e = e && e.closest('.cm-line'); return e && e.parentElement === v.contentDOM ? e : null } catch (x) { return null } };
  // the folds the next opening makes (jsec tidyFor) are the ones there now, none opened by hand
  function foldsSame(D, head) {
    const S = JSEC.S; if (!S || !S.tidy || !JSEC.tidyFor) return true;
    if (S.reveal && S.reveal.size) return false;
    const t0 = new Map(S.tidy), r0 = new Set(S.reveal), d0 = S.tidyDate;
    try { JSEC.tidyFor(D, head); return S.tidy.size === t0.size && [...S.tidy].every(([k, n]) => t0.get(k) === n) }
    catch (x) { return false }
    finally { S.tidy.clear(); for (const [k, n] of t0) S.tidy.set(k, n); S.reveal.clear(); for (const k of r0) S.reveal.add(k); S.tidyDate = d0 }
  }
  // where the next opening puts the cursor: the spot, or just under the pictures there (jsec land/underMedia); a spot the
  // opening must add a line for changes the journal, so it has no picture (null)
  function opensAt(D) {
    const sp = JSEC.spot(); if (!sp || sp.add) return null;
    let at = sp.pos; const Ls = D.lineAt(Math.min(at, D.length));
    if (EMBL.test(Ls.text)) { let n = Ls.number; while (n < D.lines && EMBL.test(D.line(n + 1).text)) n++; const nx = n < D.lines ? D.line(n + 1) : null; if (!nx || nx.text.trim()) return null; at = nx.from }
    return at;
  }
  // how the writing is set, and which picture each group shows with what under it (a picture of the page is of one state only)
  const setAs = v => { const c = getComputedStyle(v.contentDOM); let m = ''; try { m = (localStorage.getItem('journal.mland') || '') + (localStorage.getItem('journal.mmeta') || '') } catch (x) { }
    return [c.fontSize, c.lineHeight, c.fontFamily, c.width, c.color, document.body.style.zoom, document.documentElement.style.cssText.replace(/--padh:[^;]*;?/, ''), m].join('|') };
  // the page as it is now, if a picture of it can stand for the next opening (null if not)
  function picInfo() {
    const v = J.view; if (!v || !PHONE || !window.JSEC || !JSEC.spot) return null;
    const B = document.body, o = document.getElementById('toast');
    if (typeof T !== 'undefined' && T.cur !== T.list[0]) return null;
    if (!B.classList.contains('k-journal') || B.classList.contains('jpad') || (o && o.classList.contains('on')) || (typeof menuOn === 'function' && menuOn())) return null;
    if (typeof CV !== 'undefined' && CV.on) return null;
    if ((JSEC.S && JSEC.S.filter) || (typeof focF !== 'undefined' && v.state.field(focF, false))) return null;   // one colour only, zoomed in: not how it opens
    if (!B.classList.contains('nonav') || !B.classList.contains('noside') || document.querySelector('#qs.on, #set.on, dialog[open], .jsheet.on, #jcmd.on, #jtbm.on, #jview.on, #jmcapm.on')) return null;   // a side panel, the switcher, settings
    const sel = v.state.selection; if (sel.ranges.length > 1 || !sel.main.empty) return null;
    const D = v.state.doc, head = sel.main.head, L = D.lineAt(head);
    if (HEAD.test(L.text) || SEC.test(L.text) || EMB.test(L.text)) return null;
    const at = opensAt(D); if (at == null) return null;
    if (at !== head) return null;
    const c = v.coordsAtPos(head), el = lineEl(v, L.from); if (!c || !el) return null;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0;
    const r1 = x => Math.round(x * 100) / 100;
    let date = null, sec = null;
    for (let n = L.number - 1; n >= 1; n--) { const t = D.line(n).text, h = HEAD.exec(t), s = h ? null : SEC.exec(t); if (s && !sec) sec = { c: s[1], name: s[2] || '', color: cv('--c-' + s[1]) }; if (h) { date = h[1]; break } }
    if (!date) return null;
    // 1.20.0: the phone's live line over the picture begins where the cursor's line begins as the page draws it. A long
    // paragraph wraps over several lines, and the phone's own wrapping of all of it could differ: on the emulator its cursor
    // came out a line higher than the page's, and the page, put where the phone had its cursor, then moved up a line when it
    // took over. Now the lines above the cursor's stay in the picture, as the page drew them
    let from = L.from, x = r.left + pl, y = r.top + pt, w = r.width - pl - pr;
    if (head > L.from) {
      const c0 = v.coordsAtPos(L.from, 1), b = v.moveToLineBoundary(sel.main, false, true), p = b ? b.head : null;
      if (c0 && p != null && p > L.from && p <= head) {
        const cp = v.coordsAtPos(p, 1);
        if (cp && cp.top - c0.top > 2 && Math.abs((cp.top + cp.bottom) / 2 - (c.top + c.bottom) / 2) < 2) { from = p; y += cp.top - c0.top; w = r.right - pr - cp.left; x = cp.left }
      }
    }
    return { doc: D, head, from, text: D.sliceString(from, L.to), cur: head - from, date, sec, x: r1(x), y: r1(y), w: r1(w), cy: r1((c.top + c.bottom) / 2), W: innerWidth, st: Math.round(scrollerOf(v).scrollTop), iso: dayOf(new Date()), set: setAs(v), kb: window.JCTL && JCTL.kbLow ? JCTL.kbLow() : 0 };
  }
  const picSame = (a, b) => a && b && a.doc === b.doc && a.head === b.head && a.W === b.W && a.st === b.st && a.set === b.set && a.kb === b.kb && Math.abs(a.cy - b.cy) < 0.6 && Math.abs(a.y - b.y) < 0.6 && Math.abs(a.x - b.x) < 0.6 && Math.abs(a.w - b.w) < 0.6;
  // the picture kept, if the next opening still looks like it: the same journal, day, width and look, and the cursor put at the
  // same place. 1.21.0: where the page is scrolled to as Journal is left, or the keyboard down, does not matter, since it
  // opens where you go on writing, not there (left after reading, it opened through the splash)
  function picNow() {
    if (!PIC) return null;
    try {
      const v = J.view; if (typeof T !== 'undefined' && T.cur !== T.list[0]) return null;
      return v.state.doc === PIC.doc && innerWidth === PIC.W && PIC.iso === dayOf(new Date()) && setAs(v) === PIC.set && opensAt(v.state.doc) === PIC.head ? PIC : null;
    } catch (x) { return null }
  }
  function picSoon(ms) { clearTimeout(picT); picT = setTimeout(picTry, ms || PIC_QUIET + 100) }
  function picTry() {
    if (document.hidden || !A.quickPic) return;
    const now = performance.now();
    if (picBusy && now - picBusy < 3000) { picSoon(800); return }
    const quiet = typeof LATE !== 'undefined' ? now - LATE.key : 1e9;
    if (quiet < PIC_QUIET) { picSoon(PIC_QUIET - quiet + 50); return }
    if (now - picLast < PIC_GAP) { picSoon(PIC_GAP - (now - picLast) + 50); return }
    let i; try { i = picInfo() } catch (x) { i = null }
    if (!i || picSame(PIC, i) || !foldsSame(i.doc, i.head)) return;
    i.id = Date.now(); PEND = i; picBusy = now; picLast = now;
    // the page's own cursor left out of the picture (the phone's box draws its cursor there)
    document.body.classList.add('jpic');
    try { A.quickPic(JSON.stringify({ id: i.id })) } catch (x) { window.jQuickPic(i.id, false) }
  }
  // the phone's answer: the picture is kept (or could not be: the keyboard down, something over the page)
  window.jQuickPic = (id, ok) => {
    document.body.classList.remove('jpic'); picBusy = 0;
    const i = PEND; if (!i || i.id !== id) return; PEND = null;
    if (!ok) { if (picBad++ < 3) picSoon(3000); return }   // not kept (the phone was busy): tried again
    picBad = 0;
    let now = null; try { now = picInfo() } catch (x) { }
    if (picSame(i, now)) PIC = i; else picSoon();   // changed while it was taken: taken again in the next pause
  };
  function picSetup() {
    if (!A.quickPic) return;
    const st = document.createElement('style'); st.textContent = 'body.jpic .cm-content{caret-color:transparent!important}body.jpic .cm-cursorLayer{visibility:hidden!important}'; document.head.appendChild(st);
    const soon = () => { picBad = 0; picSoon() };
    J.view.contentDOM.addEventListener('input', soon); J.view.contentDOM.addEventListener('keyup', soon);
    try { new MutationObserver(soon).observe(J.view.contentDOM, { childList: true, subtree: true, characterData: true }) } catch (x) { }
    document.addEventListener('touchend', soon, { passive: true });
    try { scrollerOf(J.view).addEventListener('scroll', soon, { passive: true }) } catch (x) { }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) picSoon(2500) });
    picSoon(2500);
  }

  /* ---------- the handover ---------- */
  let Q = null, told = false, top = 0;
  // the part of a text that was typed into another (what is the same at both ends left out)
  function typed(orig, now) {
    let a = 0; const m = Math.min(orig.length, now.length);
    while (a < m && orig.charCodeAt(a) === now.charCodeAt(a)) a++;
    let b = 0; while (b < m - a && orig.charCodeAt(orig.length - 1 - b) === now.charCodeAt(now.length - 1 - b)) b++;
    return now.slice(a, now.length - b);
  }
  // a is b with one stretch of it left out (as a text is on the way to b while b is typed in one place)
  function within(a, b) {
    if (a.length > b.length) return false;
    let p = 0; const m = a.length; while (p < m && a.charCodeAt(p) === b.charCodeAt(p)) p++;
    let q = 0; while (q < m - p && a.charCodeAt(a.length - 1 - q) === b.charCodeAt(b.length - 1 - q)) q++;
    return p + q >= m;
  }
  function change(D, from, len, text) {
    const old = D.sliceString(from, from + len); if (old === text) return null;
    let a = 0; const m = Math.min(old.length, text.length);
    while (a < m && old.charCodeAt(a) === text.charCodeAt(a)) a++;
    let b = 0; while (b < m - a && old.charCodeAt(old.length - 1 - b) === text.charCodeAt(text.length - 1 - b)) b++;
    return { from: from + a, to: from + old.length - b, insert: text.slice(a, text.length - b) };
  }
  // where the phone's box goes in the journal: where it came from, if that is still there (or is there already, typed in
  // and saved by an opening that was left before it finished)
  function place(v, o) {
    const D = v.state.doc;
    if (o.mode === 'region') {
      const pre = o.pre || '', post = o.post || '';
      const at = (f, t) => f >= pre.length && f + t.length + post.length <= D.length && D.sliceString(f - pre.length, f + t.length + post.length) === pre + t + post;
      if (at(o.from, o.orig)) return { from: o.from, len: o.orig.length };
      if (o.text !== o.orig && at(o.from, o.text)) return { from: o.from, len: o.text.length };
      // 1.18.1: a step on the way saved there (Journal closed while the box's last keys were still being saved: the
      // emulator once got "kepkept across"): the part between the text before and after it is replaced by the box's text.
      // If it has more than the box (typed in the page after it took over, and saved), it stays as it is, and only what is
      // typed in the box from now on goes in where the cursor is
      if (o.text !== o.orig && o.from >= pre.length && D.sliceString(o.from - pre.length, o.from) === pre) {
        const s = D.toString(), k = post ? s.indexOf(post, o.from) : D.length;
        if (k >= o.from && k - o.from <= Math.max(o.orig.length, o.text.length) + 4000) {
          const S = s.slice(o.from, k);
          if (within(S, o.text) && within(o.orig, S)) return { from: o.from, len: S.length };
          if (within(o.text, S)) return { from: v.state.selection.main.head, len: 0, only: o.text, quiet: true };
        }
      }
      const s = D.toString(), once = t => { const w = pre + t + post; if (w.length < 16) return -1; const i = s.indexOf(w); return i >= 0 && s.indexOf(w, i + 1) < 0 ? i + pre.length : -1 };
      let i = once(o.orig); if (i >= 0) return { from: i, len: o.orig.length };
      if (o.text !== o.orig) { i = once(o.text); if (i >= 0) return { from: i, len: o.text.length } }
      return { from: v.state.selection.main.head, len: 0, only: o.orig };   // changed meanwhile: only what was typed, where the cursor is
    }
    if (!o.text) return null;   // a new day or an empty place, nothing typed yet: the page stays as it opened
    // given to the page by an opening that was left before it finished: if it is in the journal already, nothing is added
    if (o.given != null && o.given >= 0 && o.text.length >= 6) { const s = D.toString(), i = s.indexOf(o.text); if (i >= 0 && s.indexOf(o.text, i + 1) < 0) return { from: i, len: o.text.length } }
    if (o.mode === 'new') dayGo('');
    return { from: v.state.selection.main.head, len: 0 };
  }
  // the page's scrolling box (on the phone the column around the editor), its top, and a line's height
  const scrollerOf = v => { for (let e = v.scrollDOM; e && e !== document.body; e = e.parentElement) { if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e } return document.scrollingElement };
  const topOf = v => { const s = scrollerOf(v); return s === document.scrollingElement ? 0 : s.getBoundingClientRect().top };
  const lineH = () => { try { const L = J.view.contentDOM.querySelector('.cm-line:not(.jh):not(.jlead)'); return parseFloat(getComputedStyle(L).lineHeight) || 24 } catch (x) { return 24 } };
  // the cursor's line put exactly at cy (px from the top): measured once it is drawn, and again a frame later
  function alignTo(v, cy) {
    const go = () => v.requestMeasure({ key: 'jquick-align',
      read: v => { const c = v.coordsAtPos(v.state.selection.main.head); return c ? (c.top + c.bottom) / 2 : null },
      write: m => { if (m == null) return; const d = Math.round(m - cy); if (d) scrollerOf(v).scrollTop += d } });
    go(); requestAnimationFrame(() => requestAnimationFrame(go));
  }
  window.jQuick = (o) => {
    // the box as it was before a state already put here (the phone's call waited for its turn on the page, while the page
    // took a later one itself): nothing to do, or it would undo the keys typed since
    if ((o.seq | 0) > 0 && (o.seq | 0) <= top) return true;
    if ((o.seq | 0) > 0) top = o.seq | 0;
    let ok = true; const cy = +o.cy || 0;
    if (typeof LATE !== 'undefined' && (o.late || (Q && o.text !== o.orig))) LATE.key = performance.now();   // typing in the box: the page's later loads wait
    try {
      const v = J.view; if (!v) throw new Error('no editor yet');
      if (typeof T !== 'undefined' && T.cur !== T.list[0]) tabAct(T.list[0], { focus: false });
      // a key the keyboard still sent to the phone's box after the page took over: added here too
      if (o.late) {
        if (!Q) return false;
        const D = v.state.doc, here = D.sliceString(Q.from, Q.from + Q.len) === o.prev;
        const ch = here ? change(D, Q.from, Q.len, o.text) : (() => { const t = typed(o.prev, o.text), h = v.state.selection.main.head; return t ? { from: h, to: h, insert: t } : null })();
        if (here) Q.len = o.text.length;
        if (ch) v.dispatch({ changes: ch, selection: { anchor: ch.from + ch.insert.length }, userEvent: 'input.type' });
        return true;
      }
      if (!Q) Q = place(v, o);
      if (Q) {
        const want = Q.only != null ? typed(Q.only, o.text) : o.text;
        const ch = change(v.state.doc, Q.from, Q.len, want);
        Q.len = want.length;
        const s0 = Q.only != null ? want.length : Math.max(0, Math.min(want.length, o.sel[0] | 0)), s1 = Q.only != null ? want.length : Math.max(0, Math.min(want.length, o.sel[1] | 0));
        const head = Q.from + s1;
        // 1.18.1: where the phone's box has its cursor (cy), there (the page under it then shows the same lines in the same
        // places, and nothing moves when the box goes); without it, a quarter of the way down as before
        const ym = cy > 0 ? Math.max(0, Math.round(cy - topOf(v) - lineH() / 2)) : Math.round((window.JCTL && JCTL.seenH ? JCTL.seenH() : innerHeight) * .26);
        v.dispatch({ changes: ch || [], selection: { anchor: Q.from + s0, head }, effects: EditorView.scrollIntoView(head, { y: 'start', yMargin: ym }), userEvent: 'input.type' });
        if (Q.only != null && want && !told && !Q.quiet) { told = true; toast('The journal changed while it opened: what you typed is where you left off') }
      }
      if (cy > 0) alignTo(v, cy);
      v.focus();
      picSoon(2000);
    } catch (x) { ok = false; try { A.log('jQuick: ' + (x && x.stack || x)) } catch (y) { } }
    try { A.quickAck(o.seq | 0, ok, Q ? Q.from : -1) } catch (x) { }
    return ok;
  };

  // the box's text taken by the page itself: as soon as its journal is in place (its boot), and again in the same moment
  // it says it is drawn (ready), so the phone never waits for a turn on the page (busy then with its later loads) to hand
  // it over, and the box can go at once
  function take() {
    try { if (PHONE) { const s = A.quickTake(); if (s) window.jQuick(JSON.parse(s)) } } catch (x) { try { A.log('quickTake: ' + x) } catch (y) { } }
  }
  if (A.quickTake) {
    const early = window.kbEarlyDone;
    window.kbEarlyDone = function () { const r = early && early.apply(this, arguments); take(); return r };
    const H = window.jHost;
    if (H && H.ready) { const r0 = H.ready; H.ready = function () { take(); return r0.apply(this, arguments) } }
  }
})();
