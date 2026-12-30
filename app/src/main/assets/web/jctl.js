// Journal for Android 1.16.0: the phone's controls, made after Obsidian's Android app as its public help pages describe it
// (none of Obsidian's code or files is used; this is our own code):
//  · one bar of icons above the keyboard that scrolls sideways, the most used first, with a keyboard button pinned at its end
//  · a sideways swipe opens the side panels (right: the files; left: the calendar and the entries), following the finger
//  · pull down at the top: every command in a list you can search
//  · a cursor pad in the keyboard's place: arrows, words, line ends, select, copy, cut, paste, move and indent lines
//  · the bar can be arranged (order, shown or not); a tool taken off the bar stays in the commands
// Icons: Lucide (ISC licence; the ones derived from Feather, MIT), see licenses/Lucide-LICENSE.txt.
// The page calls JCTL.init() once its bar is built (after JMED.init); phone only.
const JCTL = window.JCTL = (() => {
  const IC = {'undo-2':'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>','redo-2':'<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5 5.5 5.5 0 0 0 9.5 20H13"/>','image':'<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>','mic':'<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>','clipboard-paste':'<path d="M12 14h8"/><path d="M16 4h2a2 2 0 0 1 2 2v2.37"/><path d="m17 17 3-3-3-3"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-.37"/><rect x="8" y="2" width="8" height="4" rx="1"/>','calendar-plus':'<path d="M16 18h6"/><path d="M16 2v3"/><path d="M19 15v6"/><path d="M21 11.5V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8.3"/><path d="M3 9h18"/><path d="M8 2v3"/>','heading':'<path d="M18 20V4"/><path d="M6 12h12"/><path d="M6 20V4"/>','bold':'<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>','italic':'<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>','highlighter':'<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>','list':'<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>','list-ordered':'<path d="M11 5h10"/><path d="M11 12h10"/><path d="M11 19h10"/><path d="M4 4h1v5"/><path d="M4 9h2"/><path d="M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02"/>','square-check':'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m16 9-5.5 5.5L8 12"/>','link':'<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13"/><path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11"/><path d="m9 15 6-6"/>','palette':'<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>','indent-increase':'<path d="M21 5H11"/><path d="M21 12H11"/><path d="M21 19H11"/><path d="m3 8 4 4-4 4"/>','indent-decrease':'<path d="M21 5H11"/><path d="M21 12H11"/><path d="M21 19H11"/><path d="m7 8-4 4 4 4"/>','move-up':'<path d="m8 6 4-4 4 4"/><path d="M12 2v20"/>','move-down':'<path d="m8 18 4 4 4-4"/><path d="M12 2v20"/>','chevrons-down-up':'<path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/>','focus':'<circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>','gamepad-directional':'<path d="M11.146 15.854a1.207 1.207 0 0 1 1.708 0l1.56 1.56A2 2 0 0 1 15 18.828V21a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-2.172a2 2 0 0 1 .586-1.414z"/><path d="M18.828 15a2 2 0 0 1-1.414-.586l-1.56-1.56a1.207 1.207 0 0 1 0-1.708l1.56-1.56A2 2 0 0 1 18.828 9H21a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1z"/><path d="M6.586 14.414A2 2 0 0 1 5.172 15H3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h2.172a2 2 0 0 1 1.414.586l1.56 1.56a1.207 1.207 0 0 1 0 1.708z"/><path d="M9 3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2.172a2 2 0 0 1-.586 1.414l-1.56 1.56a1.207 1.207 0 0 1-1.708 0l-1.56-1.56A2 2 0 0 1 9 5.172z"/>','square-terminal':'<path d="m7 11 2-2-2-2"/><path d="M11 13h4"/><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>','keyboard':'<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>','keyboard-off':'<path d="M20 4a2 2 0 0 1 2 2"/><path d="M22 6v10.41"/><path d="M7 16h9"/><path d="M9.69 4H20"/><path d="M14 8h.01"/><path d="M18 8h.01"/><path d="m2 2 20 20"/><path d="M20 20H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2"/><path d="M6 8h.01"/><path d="M8 12h.01"/>','panel-left':'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>','calendar':'<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>','search':'<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>','folder-open':'<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>','file-search':'<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><circle cx="11.5" cy="14.5" r="2.5"/><path d="M13.3 16.3 15 18"/>','settings':'<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>','arrow-left':'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>','arrow-right':'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>','arrow-up':'<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>','arrow-down':'<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>','chevrons-left':'<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>','chevrons-right':'<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>','arrow-left-to-line':'<path d="M3 19V5"/><path d="m13 6-6 6 6 6"/><path d="M7 12h14"/>','arrow-right-to-line':'<path d="M17 12H3"/><path d="m11 18 6-6-6-6"/><path d="M21 5v14"/>','copy':'<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>','scissors':'<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>','text-select':'<path d="M14 21h1"/><path d="M14 3h1"/><path d="M19 3a2 2 0 0 1 2 2"/><path d="M21 14v1"/><path d="M21 19a2 2 0 0 1-2 2"/><path d="M21 9v1"/><path d="M3 14v1"/><path d="M3 9v1"/><path d="M5 21a2 2 0 0 1-2-2"/><path d="M5 3a2 2 0 0 0-2 2"/><path d="M7 12h10"/><path d="M7 16h6"/><path d="M7 8h8"/><path d="M9 21h1"/><path d="M9 3h1"/>','text-cursor':'<path d="M17 22h-1a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4h1"/><path d="M7 22h1a4 4 0 0 0 4-4"/><path d="M7 2h1a4 4 0 0 1 4 4"/>','scan-text':'<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8h8"/><path d="M7 12h10"/><path d="M7 16h6"/>','sliders-horizontal':'<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>','grip-vertical':'<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>','eye':'<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>','eye-off':'<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>','x':'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>','ellipsis':'<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>','arrow-up-to-line':'<path d="M5 3h14"/><path d="m18 13-6-6-6 6"/><path d="M12 7v14"/>'};
  const ico = (n, s = 22) => `<svg class="ji" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;
  const B = document.body, LOG = [];           // LOG: what was asked of the phone (read by the tests)
  // the phone (J.host; J is the page's own top-level const, so not window.J)
  const H = () => (typeof J !== 'undefined' && J && J.host) || window.jHost || {};
  const now = () => performance.now();
  const store = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)) } catch (x) { } };
  const load = (k, d) => { try { const s = localStorage.getItem(k); return s == null ? d : JSON.parse(s) } catch (x) { return d } };
  const view = () => (typeof activeView === 'function' && activeView()) || null;
  const writing = () => B.classList.contains('k-journal') || B.classList.contains('k-note');

  /* ---------- the tools: the bar's order (most used first) and their names; the page runs them (kbRun) ---------- */
  const TOOLS = [
    ['undo', 'Undo', 'undo-2'], ['redo', 'Redo', 'redo-2'], ['sec', 'Colour section', null], ['pic', 'Pictures or videos', 'image'],
    ['rec', 'Voice note', 'mic'], ['paste', 'Paste the copied picture', 'clipboard-paste'], ['entry', 'Today’s section (where you left off)', 'calendar-plus'],
    ['pad', 'Cursor pad', 'gamepad-directional'], ['cmd', 'Commands', 'square-terminal'],
    ['h', 'Heading', 'heading'], ['b', 'Bold', 'bold'], ['i', 'Italic', 'italic'], ['hl', 'Highlight', 'highlighter'],
    ['ul', 'List', 'list'], ['ol', 'Numbered list', 'list-ordered'], ['task', 'Task', 'square-check'], ['link', 'Link to a note', 'link'],
    ['col', 'The entry’s colour', 'palette'], ['in', 'In a level', 'indent-increase'], ['out', 'Out a level', 'indent-decrease'],
    ['up', 'Move up', 'move-up'], ['down', 'Move down', 'move-down'], ['fold', 'Fold or unfold', 'chevrons-down-up'], ['zoom', 'Zoom in on it', 'focus'],
  ];
  const TN = Object.fromEntries(TOOLS.map(t => [t[0], t]));
  const NOTE_OFF = new Set(['sec', 'rec', 'entry', 'col']);     // journal-only tools (the page hides them on a note)
  // 1.20.0 (user, 2026-12-30: "make the bottom tab simpler thee undo buttons colour and image are enough, the others are
  // hidden somewhere"): the bar shows Undo, Redo, the colour section and the pictures, and a More button; every other tool
  // (and the keyboard's button) is under More, in the commands, and can be put back on the bar (Settings › Toolbar)
  const BAR4 = new Set(['undo', 'redo', 'sec', 'pic']);
  let TB = load('journal.toolbar2', null);                       // {order:[ids], off:[ids]} once arranged (1.20.0: a new key, so the four are the start)
  const order = () => { const o = (TB && Array.isArray(TB.order) ? TB.order : []).filter(k => TN[k]); for (const t of TOOLS) if (!o.includes(t[0])) o.splice(TOOLS.indexOf(t), 0, t[0]); return o };
  const isOff = k => TB && Array.isArray(TB.off) ? TB.off.includes(k) : !BAR4.has(k);
  const offNow = () => order().filter(isOff);

  /* ---------- the keyboard: up when the page is shorter than it was at its tallest (the app resizes for it) ---------- */
  let maxH = 0, maxW = 0, kbH = 0, wasUp = false;   // measured at the first frame (1.17.0: reading them while the page loaded made it lay itself out early)
  const kbUp = () => innerHeight < maxH - 120;
  // the keyboard down with the cursor kept (the phone hides it; the writing keeps its focus and cursor).
  let KBOFF = false;
  function kbHide() {
    LOG.push('kb-hide'); KBOFF = true; const h = H();
    const go = () => { if (h.keyboardHide) h.keyboardHide(); else if (navigator.virtualKeyboard) try { navigator.virtualKeyboard.hide() } catch (x) { } };
    go(); setTimeout(() => { if ((KBOFF || PAD.on) && kbUp()) go() }, 750);   // once more if it is still up (a slow slide)
  }
  function kbAllow() { KBOFF = false }
  function kbShow() {
    LOG.push('kb-show'); kbAllow(); const v = view(); if (v && !v.hasFocus) v.focus();
    const h = H(); if (h.keyboard) setTimeout(() => h.keyboard(), 30); else if (navigator.virtualKeyboard) try { navigator.virtualKeyboard.show() } catch (x) { }
  }
  function onResize() {
    if (Math.abs(innerWidth - maxW) > 40) { maxW = innerWidth; maxH = innerHeight }   // turned: measured anew
    if (innerHeight > maxH) maxH = innerHeight;
    const up = kbUp(); if (up) kbH = maxH - innerHeight;
    if (up !== wasUp) {
      wasUp = up; B.classList.toggle('jkb', up); pinDraw(false);
      if (up && PAD.on && now() - PAD.at > 450) padClose(false);                       // typing again: the pad gives way
      if (up) { const v = view(); if (v && v.hasFocus) for (const t of [60, 320]) setTimeout(() => keepCursor(v), t) }
    }
  }
  // the cursor above the bar (and the pad), not under it
  function keepCursor(v) { try { v.dispatch({ effects: EditorView.scrollIntoView(v.state.selection.main.head, { y: 'nearest', yMargin: 48 }) }) } catch (x) { } }

  /* ---------- the bar: one row of icons that scrolls sideways (as Obsidian's), the keyboard button pinned at the end ---------- */
  let row = null, pin = null, more = null, tip = null, TOUCHED = -1e9;
  function barBuild() {
    const kb = document.getElementById('kb'); if (!kb || kb.classList.contains('kb3')) return;
    const old = new Map([...kb.querySelectorAll('button[data-k]')].map(b => [b.dataset.k, b]));
    row = document.createElement('div'); row.className = 'kbrow'; row.setAttribute('role', 'toolbar'); row.setAttribute('aria-label', 'Writing tools');
    for (const [k, name, ic] of TOOLS) {
      let b = old.get(k);
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.title = name; b.setAttribute('aria-label', name) }
      b.innerHTML = ic ? ico(ic) : '<span class="kbsd"><i style="--sc:var(--c-g)"></i><i style="--sc:var(--c-b)"></i><i style="--sc:var(--c-o)"></i></span>';
      b.dataset.n = name; b.classList.remove('on'); old.delete(k); row.append(b);
    }
    for (const [k, b] of old) if (k !== 'more') row.append(b); else b.remove();       // anything else the page had stays, at the end
    for (const c of [...kb.children]) if (c !== row) c.remove();                     // the old two rows (More's row) go: their buttons are all in the one row
    B.classList.remove('kb-more');
    more = document.createElement('button'); more.type = 'button'; more.className = 'kbmore'; more.dataset.k = 'jmore'; more.innerHTML = ico('ellipsis');
    more.title = 'More tools'; more.dataset.n = 'More tools'; more.setAttribute('aria-label', 'More tools'); more.setAttribute('aria-expanded', 'false');
    kb.append(row); kb.classList.remove('kb2'); kb.classList.add('kb3'); barArrange();
    // our own buttons (the page's go to kbRun through its own listener on the bar)
    kb.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if ((tip && tip.used) || now() - TOUCHED < 700) { e.stopImmediatePropagation(); e.preventDefault(); return }   // done already at the lift
      const k = b.dataset.k; if (k === 'kbd') kbToggle(); else if (k === 'pad') padToggle(); else if (k === 'cmd') cmdOpen(); else if (k === 'jmore') moreToggle();
    }, true);
    kb.addEventListener('contextmenu', e => e.preventDefault());
    // on a phone the bar takes the finger itself (its touchstart is cancelled): a tap that reaches the page as a tap, or one
    // whose touchend is cancelled, makes Android's WebView bring the keyboard back while the writing has the focus (seen on
    // the emulator), so the keyboard button could not hide it and the cursor pad opened over it. A tap runs the tool as the
    // finger lifts; a finger that moves scrolls the row, and a quick one lets it glide on.
    let tt = null, glide = 0;
    const glideStop = () => { if (glide) { cancelAnimationFrame(glide); glide = 0 } };
    kb.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) { tt = null; return } if (e.cancelable) e.preventDefault(); glideStop();
      const t = e.touches[0]; tt = { b: e.target.closest('button'), x: t.clientX, y: t.clientY, sl: row.scrollLeft, moved: false, lx: t.clientX, lt: now(), v: 0, inRow: !!e.target.closest('.kbrow') };
    }, { passive: false });
    kb.addEventListener('touchmove', e => {
      const t = e.touches[0]; if (!tt || !t) return; const dx = t.clientX - tt.x;
      if (!tt.moved && Math.hypot(dx, t.clientY - tt.y) > 8) { tt.moved = true; if (tip) { clearTimeout(tip.t); if (tip.el) { tip.el.remove(); tip.el = null } } }
      if (tt.moved && tt.inRow) { row.scrollLeft = tt.sl - dx; const T = now(); if (T > tt.lt) { tt.v = .6 * tt.v + .4 * (t.clientX - tt.lx) / (T - tt.lt); tt.lx = t.clientX; tt.lt = T } }
    }, { passive: true });
    kb.addEventListener('touchend', () => {
      const t = tt; tt = null; if (!t) return; TOUCHED = now();
      if (t.moved) { if (t.inRow && Math.abs(t.v) > .15 && now() - t.lt < 80) { let v = -t.v * 16, last = now(); const step = T => { const d = Math.min(40, T - last); last = T; row.scrollLeft += v * d / 16; v *= Math.pow(.94, d / 16); glide = Math.abs(v) > .4 ? requestAnimationFrame(step) : 0 }; glide = requestAnimationFrame(step) } return }
      if (tip && tip.used) return; if (!t.b) return; tr('tool ' + t.b.dataset.k); t.b.classList.add('hit'); setTimeout(() => t.b.classList.remove('hit'), 140); toolTap(t.b);
    }, { passive: true });
    kb.addEventListener('touchcancel', () => { tt = null }, { passive: true });
    // a long press on a tool says its name (the bar has no words, as Obsidian's)
    kb.addEventListener('pointerdown', e => {
      const b = e.target.closest('button'); if (!b) return; tipOff();
      tip = { b, x: e.clientX, y: e.clientY, used: false, t: setTimeout(() => tipShow(b), 450) };
    });
    // let go: the name goes; a click the long press makes right after is not a tap (the next touch starts afresh)
    const stop = () => { if (tip) { const t = tip; clearTimeout(t.t); if (t.el) { t.el.remove(); t.el = null } setTimeout(() => { t.used = false }, 600) } };
    kb.addEventListener('pointerup', stop); kb.addEventListener('pointercancel', stop);
    kb.addEventListener('pointermove', e => { if (tip && !tip.el && Math.hypot(e.clientX - tip.x, e.clientY - tip.y) > 10) clearTimeout(tip.t) });
    row.addEventListener('scroll', () => { if (tip && !tip.el) clearTimeout(tip.t) }, { passive: true });
  }
  function toolTap(b) { const k = b.dataset.k; if (k !== 'jmore') moreClose(); if (k === 'kbd') kbToggle(); else if (k === 'pad') padToggle(); else if (k === 'cmd') cmdOpen(); else if (k === 'jmore') moreToggle(); else kbRun(k) }
  function tipShow(b) { if (!tip) return; const r = b.getBoundingClientRect(), el = document.createElement('div'); el.className = 'jtip'; el.textContent = b.dataset.n || b.title; document.body.append(el);
    const w = el.offsetWidth; el.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px'; el.style.top = (r.top - 40) + 'px'; tip.el = el; tip.used = true }
  function tipOff() { if (tip) { clearTimeout(tip.t); if (tip.el) tip.el.remove(); tip = null } }
  function barArrange() {
    if (!row) return; for (const k of order()) { const b = row.querySelector(`[data-k="${k}"]`); if (b) { row.append(b); b.classList.toggle('kbhid', isOff(k)) } }
    if (more) row.append(more);
    // a few tools: they share the bar's width (bigger to tap); many: the row scrolls sideways as before
    const kb = document.getElementById('kb'); if (kb) kb.classList.toggle('kbfew', order().filter(k => !isOff(k)).length <= 6);
  }
  // (measure false: the last known state, so that drawing it at the opening does not make the page lay itself out early)
  function pinDraw(measure) { if (!pin) return; const up = (measure === false ? wasUp : kbUp()) && !KBOFF; pin.innerHTML = ico(up ? 'keyboard-off' : 'keyboard'); const n = up ? 'Hide the keyboard' : 'Show the keyboard'; pin.title = n; pin.dataset.n = n; pin.setAttribute('aria-label', n) }
  function kbToggle() { if (PAD.on) { padClose(true); return } if (kbUp() && !KBOFF) kbHide(); else kbShow(); pinDraw() }
  // a tool by its id, from the bar or the commands
  function runTool(k) {
    if (k === 'pad') return padToggle(); if (k === 'cmd') return cmdOpen(); if (k === 'kbd') return kbToggle();
    if (k === 'col') { const b = row && row.querySelector('[data-k=col]'); if (!b || !b.offsetWidth || b.getBoundingClientRect().right > innerWidth - 50) return colMenu() }
    kbRun(k);
  }
  function colMenu() { const v = view(); if (!v || typeof menuAt !== 'function') return; menuAt(16, Math.max(60, innerHeight / 2 - 200), [...CK.map(c => ({ t: COL[c], fn: () => { colourHere(c)(v); v.focus() } })), '-', { t: 'No colour', fn: () => { colourHere('')(v); v.focus() } }]) }

  /* ---------- sideways swipes for the side panels, and pull down at the top for the commands ---------- */
  const G = { k: null };
  const navOpen = () => !B.classList.contains('nonav'), sideOpen = () => !B.classList.contains('noside') && !B.classList.contains('cvon') && !B.classList.contains('k-image');
  const sideAllowed = () => writing();
  // things that move sideways themselves keep the finger: picture strips, chips, wide maths or tables, the canvas, sliders
  function sideways(t, stopAt) {
    for (let el = t; el && el !== stopAt && el !== document.body; el = el.parentElement) {
      if (el.matches && el.matches('.jmgs,.jschips,#cv,#cvbar,input,textarea,select,.jmvb,.trpr,.tlist,#jpad,#kb,.jmrec,#jmrec')) return true;
      if (el.scrollWidth > el.clientWidth + 2 && !el.matches('.cm-scroller,.cm-editor,#col,.pane')) { const o = getComputedStyle(el).overflowX; if (o === 'auto' || o === 'scroll') return true }
    }
    return false;
  }
  function scrollerOf(t) { for (let el = t; el && el !== document.body; el = el.parentElement) { if (el.scrollHeight > el.clientHeight + 2) { const o = getComputedStyle(el).overflowY; if (o === 'auto' || o === 'scroll') return el } } return null }
  function onStart(e) {
    if (KBOFF && !PAD.on && e.target && e.target.closest && e.target.closest('.cm-content')) kbAllow();
    if (e.touches.length !== 1) { if (G.k === 'drawer' || G.k === 'pull') gEnd(true); G.k = null; return }
    const t = e.touches[0], tg = e.target; if (!tg || !tg.closest) { G.k = null; return }
    if (document.querySelector('#jcmd.on,#jtbm.on,#qs.on,#set.on') || (typeof menuOn === 'function' && menuOn())) { G.k = null; return }
    const open = navOpen() ? 'nav' : sideOpen() ? 'side' : null;
    const inMain = !!tg.closest('#main,#tabs') && !tg.closest('#kb');
    const inPanel = open && !!(tg.closest('#' + open) || tg.closest('#scrim'));
    if (!(inMain && !open) && !inPanel) { G.k = null; return }
    const noX = sideways(tg, inPanel ? document.getElementById(open) : document.getElementById('main'));   // no panel swipe from there
    const sc = inMain && !open ? scrollerOf(tg) : null, v = view();
    const top = inMain && !open && (!sc || sc.scrollTop <= 0) && writing() && !tg.closest('#cv,#jpad');
    tr('start ' + Math.round(t.clientX) + ',' + Math.round(t.clientY) + ' ' + (tg.className && tg.className.baseVal == null ? String(tg.className).slice(0, 24) : tg.tagName) + (noX ? ' noX' : '') + (top ? ' top' : '') + (open ? ' open=' + open : ''));
    if (noX && !top) { G.k = null; return }
    Object.assign(G, { k: 'wait', noX, x: t.clientX, y: t.clientY, t: now(), lx: t.clientX, lt: now(), vx: 0, open, top,
      v, sel: v && v.state.selection, doc: v && v.state.doc, panel: null, w: 0, p: 0, pull: 0, kb: kbUp() });
  }
  function onMove(e) {
    if (!G.k || G.k === 'done') return; const t = e.touches[0]; if (!t) return;
    const dx = t.clientX - G.x, dy = t.clientY - G.y, T = now();
    if (G.k === 'wait') {
      if (!G.noX && Math.abs(dx) > 16 && Math.abs(dx) > 1.7 * Math.abs(dy) && T - G.t < 450) {
        let which = null, opening = true;
        if (G.open === 'nav' && dx < 0) { which = 'nav'; opening = false } else if (G.open === 'side' && dx > 0) { which = 'side'; opening = false }
        else if (!G.open && dx > 0) which = 'nav'; else if (!G.open && dx < 0 && sideAllowed()) which = 'side';
        if (!which) { G.k = 'done'; return }
        const el = document.getElementById(which); if (!el) { G.k = 'done'; return }
        Object.assign(G, { k: 'drawer', which, opening, panel: el, w: el.offsetWidth || 320, x0: G.x + (dx > 0 ? 12 : -12) }); tr('drawer ' + which + (opening ? ' open' : ' close'));   // from where the finger began
        el.style.transition = 'none'; el.style.visibility = 'visible'; B.classList.add('jswipe');
        const sc = document.getElementById('scrim'); if (sc) { sc.style.transition = 'none'; sc.style.display = 'block' }
      } else if (G.top && dy > 12 && dy > 1.6 * Math.abs(dx)) { G.k = 'pull'; ringShow(); tr('pull') }
      else if (Math.abs(dy) > 14 || Math.abs(dx) > 16 || T - G.t > 450) { tr('done dx=' + Math.round(dx) + ' dy=' + Math.round(dy) + ' dt=' + Math.round(T - G.t)); G.k = 'done'; return }
    }
    if (G.k === 'drawer') {
      const d = t.clientX - G.x0, w = G.w, sgn = G.which === 'nav' ? 1 : -1;
      const p = Math.max(0, Math.min(1, G.opening ? sgn * d / w : 1 + sgn * d / w)); G.p = p;
      G.vx = (t.clientX - G.lx) / Math.max(1, T - G.lt); G.lx = t.clientX; G.lt = T;
      G.panel.style.transform = `translateX(${(G.which === 'nav' ? -1 : 1) * (1 - p) * 104}%)`;
      const sc = document.getElementById('scrim'); if (sc) sc.style.opacity = String(p);
    } else if (G.k === 'pull') { G.pull = Math.max(0, dy - 12); ringDraw(G.pull) }
  }
  function onEnd(e) {
    if (G.k === 'pull' && e && e.cancelable) e.preventDefault();   // its lift is not a tap (it took the focus from the commands)
    const t = e && e.changedTouches && e.changedTouches[0];
    if (t && G.k === 'pull') { G.pull = Math.max(G.pull, t.clientY - G.y - 12) }
    else if (t && G.k === 'wait' && G.top && t.clientY - G.y > 12 + PULL && t.clientY - G.y > 1.6 * Math.abs(t.clientX - G.x)) { G.k = 'pull'; G.pull = t.clientY - G.y - 12; ringShow() }   // a pull whose moves came late
    else if (t && G.k === 'drawer') { onMove({ touches: [t] }) }
    if (G.k) tr('end ' + G.k + ' pull=' + Math.round(G.pull || 0) + ' p=' + (G.p || 0).toFixed(2));
    if (G.k === 'drawer' || G.k === 'pull') gEnd(false);
    else G.k = null;
  }
  const TR = []; function tr(s) { TR.push(Math.round(now()) + ' ' + s); if (TR.length > 40) TR.shift() }   // the last gestures (read by the tests)
  function gEnd(cancel) {
    const k = G.k; G.k = null; const G0 = { sel: G.sel };
    if (k === 'drawer') {
      const sgn = G.which === 'nav' ? 1 : -1, fling = sgn * G.vx;                  // px per ms, towards opening
      const open = !cancel && (G.opening ? (G.p > 0.4 || (fling > 0.3 && G.p > 0.08)) : !(G.p < 0.6 || fling < -0.3));
      const el = G.panel; el.style.transition = ''; el.style.transform = ''; el.style.visibility = '';
      const sc = document.getElementById('scrim'); if (sc) { sc.style.transition = ''; sc.style.opacity = ''; sc.style.display = '' }
      B.classList.remove('jswipe');
      const was = G.which === 'nav' ? navOpen() : sideOpen();
      if (open !== was) {
        // as Obsidian: the keyboard goes while a panel is open (the writing lets go of the focus; it comes back on closing)
        if (open && G.v && G.v.hasFocus) { REKB = G.kb ? ((typeof T !== 'undefined' && T.cur) || true) : false; try { G.v.contentDOM.blur() } catch (x) { } }
        if (G.which === 'nav') navShow(open); else sideShow(open);
      }
      LOG.push('swipe-' + G.which + '-' + (open ? 'open' : 'closed'));
    } else if (k === 'pull') { const full = !cancel && G.pull >= PULL; ringHide(full); if (full) { LOG.push('pull'); setTimeout(() => { cmdOpen(); if (G0.sel) CMD.sel = G0.sel }, 30);
      for (const ms of [160, 360]) setTimeout(() => { const i = cmdEl && cmdEl.classList.contains('on') && cmdEl.querySelector('input'); if (i && document.activeElement !== i) { tr('refocus'); i.focus(); const h = H(); if (h.keyboard) h.keyboard() } }, ms) } }
    // a swipe is not a tap: if it moved the cursor (the emulator showed it lands where the finger lifts), it goes back
    const v = G.v, sel = G.sel, doc = G.doc;
    if (v && sel) for (const ms of [0, 140]) setTimeout(() => { if (v.state.doc === doc && !v.state.selection.eq(sel)) try { v.dispatch({ selection: sel }) } catch (x) { } }, ms);
  }
  let REKB = false;
  // a panel closed: the keyboard comes back if it was up when the swipe opened the panel
  function panelsWatch() {
    let was = navOpen() || sideOpen();
    new MutationObserver(() => { const o = navOpen() || sideOpen(); if (was && !o && REKB) { const same = REKB === true || (typeof T !== 'undefined' && T.cur === REKB); REKB = false; const v = view(); if (v && writing() && same) setTimeout(kbShow, 60) } if (o && !was) tipOff(); was = o })
      .observe(B, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- the pull-down ring (fills as you pull; let go when it is full) ---------- */
  const PULL = 92; let ring = null;
  function ringMake() { ring = document.createElement('div'); ring.id = 'jpull'; ring.setAttribute('aria-hidden', 'true');
    ring.innerHTML = `<svg class="jpr" viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" class="jprb"/><circle cx="22" cy="22" r="19" class="jprf" pathLength="100"/></svg>${ico('square-terminal', 20)}`; document.body.append(ring) }
  function ringShow() { if (!ring) ringMake(); const tb = document.getElementById('tabs'); ring.style.top = ((tb ? tb.getBoundingClientRect().bottom : 0) + 6) + 'px'; ring.classList.add('on'); ring.classList.remove('full', 'go'); ringDraw(0) }
  function ringDraw(d) { const f = Math.min(1, d / PULL); ring.style.transform = `translate(-50%, ${Math.min(d * .55, 64) - 44}px)`; ring.style.opacity = String(Math.min(1, d / 30));
    ring.querySelector('.jprf').style.strokeDashoffset = String(100 - f * 100); ring.classList.toggle('full', f >= 1) }
  function ringHide(go) { if (!ring) return; ring.classList.toggle('go', !!go); ring.classList.remove('on'); ring.style.transform = ''; ring.style.opacity = '' }

  /* ---------- the commands: every tool and place, searched as you type; the last used first ---------- */
  let cmdEl = null, cmdItems = [], cmdSel = 0;
  function commands() {
    const L = [];
    for (const k of order()) { if (k === 'cmd') continue; const [, name, ic] = TN[k]; if (k === 'paste' && !B.classList.contains('jm-clip')) continue; if (NOTE_OFF.has(k) && !B.classList.contains('k-journal')) continue; if (!writing()) continue; L.push({ id: k, name, ic: ic || 'palette', dots: k === 'sec', run: () => runTool(k), tag: isOff(k) ? 'off the bar' : '' }) }
    const kbn = kbUp() ? 'Hide the keyboard' : 'Show the keyboard';
    L.push(
      { id: 'kbd', name: kbn, ic: kbUp() ? 'keyboard-off' : 'keyboard', run: kbToggle, when: writing },
      { id: 'search', name: 'Search the journal', ic: 'search', run: () => { sideShow(true); setTimeout(() => { const q = document.querySelector('#side .sq'); if (q) q.focus() }, 60) }, when: writing },
      { id: 'find', name: 'Search the notes and the journal', ic: 'file-search', run: () => qsOpen('all') },
      { id: 'open', name: 'Open a file by its name', ic: 'folder-open', run: () => qsOpen('name') },
      { id: 'files', name: 'The files (left panel)', ic: 'panel-left', run: () => navShow(true) },
      { id: 'cal', name: 'The calendar and the entries (right panel)', ic: 'calendar', run: () => sideShow(true), when: writing },
      { id: 'top', name: 'Go to the top', ic: 'arrow-up-to-line', run: () => { const c = document.getElementById('col'); if (c) c.scrollTop = 0 }, when: () => B.classList.contains('k-journal') },
      { id: 'tbm', name: 'Arrange the toolbar', ic: 'sliders-horizontal', run: tbmOpen },
      { id: 'set', name: 'Settings', ic: 'settings', run: () => setOpen() },
    );
    return L.filter(c => !c.when || c.when());
  }
  function cmdMake() {
    cmdEl = document.createElement('div'); cmdEl.id = 'jcmd'; cmdEl.setAttribute('role', 'dialog'); cmdEl.setAttribute('aria-label', 'Commands');
    cmdEl.innerHTML = `<div class="jcbox"><div class="jcin">${ico('search', 20)}<input type="text" placeholder="Type a command…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" aria-label="Type a command"><button type="button" class="jcx" aria-label="Close">${ico('x', 20)}</button></div><div class="jcl" role="listbox"></div></div>`;
    document.body.append(cmdEl);
    const inp = cmdEl.querySelector('input');
    inp.addEventListener('input', () => { cmdSel = 0; cmdDraw() });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); cmdRun(cmdSel) } else if (e.key === 'Escape') { e.preventDefault(); cmdClose(true) }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cmdSel = Math.max(0, Math.min(cmdItems.length - 1, cmdSel + (e.key === 'ArrowDown' ? 1 : -1))); cmdDraw(true) }
    });
    cmdEl.querySelector('.jcx').addEventListener('click', () => cmdClose(true));
    cmdEl.addEventListener('click', e => { if (e.target === cmdEl) cmdClose(true) });
    const list = cmdEl.querySelector('.jcl');
    list.addEventListener('pointerdown', e => { if (e.target.closest('.jci')) e.preventDefault() });   // the keyboard stays while choosing
    list.addEventListener('click', e => { const it = e.target.closest('.jci'); if (it) cmdRun(+it.dataset.i) });
  }
  const score = (name, q) => {                       // every word of q in the name (any order); earlier and at word starts first
    const n = name.toLowerCase(); let s = 0;
    for (const w of q.split(/\s+/).filter(Boolean)) { const i = n.indexOf(w); if (i < 0) { let j = 0; for (const ch of n) if (ch === w[j]) j++; if (j < w.length) return -1; s += 50; continue } s += i + (i === 0 || n[i - 1] === ' ' ? 0 : 10) }
    return s;
  };
  function cmdDraw(keep) {
    const q = cmdEl.querySelector('input').value.trim().toLowerCase(), all = commands(), rec = load('journal.cmdrecent', []);
    if (!q) { const r = rec.map(id => all.find(c => c.id === id)).filter(Boolean); cmdItems = [...r.map(c => ({ ...c, recent: true })), ...all.filter(c => !rec.includes(c.id))] }
    else cmdItems = all.map(c => ({ c, s: score(c.name, q) })).filter(x => x.s >= 0).sort((a, b) => a.s - b.s).map(x => x.c);
    cmdSel = Math.min(cmdSel, Math.max(0, cmdItems.length - 1));
    const list = cmdEl.querySelector('.jcl');
    list.innerHTML = cmdItems.length ? cmdItems.map((c, i) => `<button type="button" class="jci${i === cmdSel ? ' on' : ''}" data-i="${i}" role="option" aria-selected="${i === cmdSel}">${c.dots ? '<span class="kbsd"><i style="--sc:var(--c-g)"></i><i style="--sc:var(--c-b)"></i><i style="--sc:var(--c-o)"></i></span>' : ico(c.ic)}<span class="jcn">${esc(c.name)}</span>${c.recent ? '<small>recent</small>' : c.tag ? `<small>${esc(c.tag)}</small>` : ''}</button>`).join('') : '<div class="jce">No command has that name</div>';
    if (keep) { const on = list.querySelector('.jci.on'); if (on) on.scrollIntoView({ block: 'nearest' }) }
  }
  function cmdOpen() {
    if (!cmdEl) cmdMake(); if (typeof menuOff === 'function') menuOff(); tipOff();
    CMD.v = view(); CMD.at = now(); CMD.sel = CMD.v && CMD.v.state.selection; cmdEl.classList.add('on'); const inp = cmdEl.querySelector('input'); inp.value = ''; cmdSel = 0; cmdDraw(); inp.focus(); LOG.push('cmd-open');
    const h = H(); if (h.keyboard) setTimeout(() => { if (document.activeElement === inp) h.keyboard() }, 60);   // the phone's keyboard for it, also when opened by a pull
  }
  const CMD = { v: null, at: 0, sel: null };
  // the writing taking the focus right after the commands opened (the pull's lift on Android): the box takes it back, and the
  // writing's cursor goes back where it was
  document.addEventListener('focusin', e => {
    if (!cmdEl || !cmdEl.classList.contains('on') || now() - CMD.at > 2000 || !e.target.closest || !e.target.closest('.cm-content')) return;
    tr('focus back to the commands'); const i = cmdEl.querySelector('input'), v = CMD.v, sel = CMD.sel;
    setTimeout(() => { i.focus(); if (v && sel && !v.state.selection.eq(sel)) try { v.dispatch({ selection: sel }) } catch (x) { } }, 0);
  }, true);
  function cmdClose(back) { if (!cmdEl || !cmdEl.classList.contains('on')) return; cmdEl.classList.remove('on'); if (document.activeElement === cmdEl.querySelector('input')) document.activeElement.blur(); if (back && CMD.v && writing()) CMD.v.focus() }
  function cmdRun(i) {
    const c = cmdItems[i]; if (!c) return; const rec = load('journal.cmdrecent', []).filter(x => x !== c.id); rec.unshift(c.id); store('journal.cmdrecent', rec.slice(0, 5));
    const v = CMD.v, tool = !!TN[c.id] && !['pad', 'cmd'].includes(c.id);
    cmdClose(false); if (tool && v) v.focus();
    LOG.push('cmd:' + c.id); setTimeout(() => c.run(), tool ? 0 : 30);
  }

  /* ---------- the cursor pad, in the keyboard's place ---------- */
  const PAD = { on: false, sel: false, at: 0, rep: null };
  const SYSCOPY = /Android (1[3-9]|[2-9]\d)/.test(navigator.userAgent);   // Android 13+ says "copied" itself
  const PADK = [
    ['ls', 'Line start', 'arrow-left-to-line', 1], ['wl', 'Word', 'chevrons-left', 1], ['u', '', 'arrow-up', 1, 'Up'], ['wr', 'Word', 'chevrons-right', 1], ['le', 'Line end', 'arrow-right-to-line', 1],
    ['sel', 'Select', 'text-cursor', 0], ['l', '', 'arrow-left', 1, 'Left'], ['d', '', 'arrow-down', 1, 'Down'], ['r', '', 'arrow-right', 1, 'Right'], ['sw', 'Word / line', 'text-select', 0, 'Select the word, then the line'],
    // Copy, Cut and Paste not on the bottom row: Android 13+ shows its own "copied" preview over the bottom left for a few
    // seconds after a copy, and it took the tap meant for Paste (seen on the emulator)
    ['copy', 'Copy', 'copy', 0], ['cut', 'Cut', 'scissors', 0], ['paste', 'Paste', 'clipboard-paste', 0], ['all', 'All', 'scan-text', 0, 'Select all'], ['bs', 'Delete', 'arrow-left', 1, 'Delete'],
    ['out', 'Out', 'indent-decrease', 0, 'Out a level'], ['in', 'In', 'indent-increase', 0, 'In a level'], ['mu', 'Line up', 'move-up', 1, 'Move the line up'], ['md', 'Line down', 'move-down', 1, 'Move the line down'], ['done', 'Keyboard', 'keyboard', 0, 'Back to the keyboard'],
  ];
  let padEl = null;
  function padMake() {
    padEl = document.createElement('div'); padEl.id = 'jpad'; padEl.setAttribute('role', 'toolbar'); padEl.setAttribute('aria-label', 'Cursor pad');
    padEl.innerHTML = PADK.map(([k, lab, ic, , aria]) => `<button type="button" data-p="${k}" class="${['u', 'd', 'l', 'r'].includes(k) ? 'ar' : ''}${k === 'bs' ? ' bs' : ''}" aria-label="${esc(aria || lab)}">${k === 'bs' ? ICBS : ico(ic, ['u', 'd', 'l', 'r'].includes(k) ? 26 : 21)}${lab ? `<span>${esc(lab)}</span>` : ''}</button>`).join('');
    document.body.append(padEl);
    padEl.addEventListener('mousedown', e => e.preventDefault());
    padEl.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault() }, { passive: false });   // no tap: the keyboard stays away
    padEl.addEventListener('contextmenu', e => e.preventDefault());
    padEl.addEventListener('pointerdown', e => {
      const b = e.target.closest('button'); if (!b) return; e.preventDefault(); padStop();
      const k = b.dataset.p, rep = (PADK.find(x => x[0] === k) || [])[3]; b.classList.add('down'); padDo(k);
      if (rep) PAD.rep = { b, t: setTimeout(function go() { padDo(k); PAD.rep.t = setTimeout(go, 70) }, 380) }; else PAD.rep = { b, t: 0 };
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) padEl.addEventListener(ev, padStop);
  }
  const ICBS = `<svg class="ji" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 5h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-7-7z"/><path d="m12 9 5 6M17 9l-5 6"/></svg>`;  // our own (a delete key)
  function padStop() { if (PAD.rep) { clearTimeout(PAD.rep.t); PAD.rep.b.classList.remove('down'); PAD.rep = null } }
  function padOpen() {
    if (!writing()) return; if (!padEl) padMake();
    const h = Math.round(Math.max(232, Math.min(330, kbH || 260, maxH * .45)));
    document.documentElement.style.setProperty('--padh', h + 'px');
    const v = view(); if (v && !v.hasFocus) v.focus();
    PAD.on = true; PAD.at = now(); B.classList.add('jpad'); padSel(false); LOG.push('pad-open');
    const r = row && row.querySelector('[data-k=pad]'); if (r) r.classList.add('on');
    { const k = KBOFF; kbHide(); KBOFF = k } if (v) for (const t of [120, 420, 900]) setTimeout(() => keepCursor(v), t);
  }
  function padClose(kb) { if (!PAD.on) return; PAD.on = false; padStop(); B.classList.remove('jpad'); const r = row && row.querySelector('[data-k=pad]'); if (r) r.classList.remove('on'); LOG.push('pad-close'); if (kb) kbShow() }
  function padToggle() { if (PAD.on) padClose(true); else padOpen() }
  function padSel(on) { PAD.sel = on; if (padEl) padEl.querySelector('[data-p=sel]').classList.toggle('on', on) }
  function padDo(k) {
    const v = view(); if (!v) return; const st = v.state, sel = st.selection;
    if (k === 'done') { padClose(true); return }
    if (k === 'sel') { padSel(!PAD.sel); if (!PAD.sel && !sel.main.empty) v.dispatch({ selection: { anchor: sel.main.head }, userEvent: 'select' }); return }
    if (k === 'mu' || k === 'md') { kbRun(k === 'mu' ? 'up' : 'down'); return }
    if (k === 'in' || k === 'out') { kbRun(k); return }
    if (k === 'all') { v.dispatch({ selection: { anchor: 0, head: st.doc.length }, userEvent: 'select' }); padSel(true); return }
    if (k === 'sw') { const r = sel.main, w = st.wordAt(r.head), L = st.doc.lineAt(r.head);
      const word = w && !(r.from === w.from && r.to === w.to) && r.from >= L.from && r.to <= L.to && (r.empty || (r.from >= w.from && r.to <= w.to)) ? w : null;
      v.dispatch({ selection: word ? { anchor: word.from, head: word.to } : { anchor: L.from, head: L.to }, scrollIntoView: true, userEvent: 'select' }); padSel(true); return }
    if (k === 'copy' || k === 'cut') { padCopy(v, k === 'cut'); return }
    if (k === 'paste') { padPaste(v); return }
    if (k === 'bs') { const r = sel.main; if (!r.empty) v.dispatch({ changes: { from: r.from, to: r.to }, selection: { anchor: r.from }, userEvent: 'delete.selection', scrollIntoView: true });
      else if (r.head > 0) { const p = v.moveByChar(r, false).head; v.dispatch({ changes: { from: p, to: r.head }, selection: { anchor: p }, userEvent: 'delete.backward', scrollIntoView: true }) } padSel(false); return }
    const ranges = sel.ranges.map(r => {
      if (!PAD.sel && !r.empty && (k === 'l' || k === 'r')) return EditorSelection.cursor(k === 'l' ? r.from : r.to);
      let n;
      if (k === 'l' || k === 'r') n = v.moveByChar(r, k === 'r');
      else if (k === 'wl' || k === 'wr') n = v.moveByGroup(r, k === 'wr');
      else if (k === 'u' || k === 'd') n = v.moveVertically(r, k === 'd');
      else if (k === 'ls' || k === 'le') n = v.moveToLineBoundary(r, k === 'le', true);
      else return r;
      return PAD.sel ? EditorSelection.range(r.anchor, n.head, n.goalColumn) : n;
    });
    v.dispatch({ selection: EditorSelection.create(ranges, sel.mainIndex), scrollIntoView: true, userEvent: 'select' });
  }
  function padCopy(v, cut) {
    const st = v.state, r = st.selection.main; let from = r.from, to = r.to;
    if (r.empty) { const L = st.doc.lineAt(r.head); from = L.from; to = Math.min(st.doc.length, L.to + 1) }      // nothing chosen: the line
    const text = st.sliceDoc(from, to); clipWrite(text);
    if (cut) v.dispatch({ changes: { from, to }, selection: { anchor: from }, userEvent: 'delete.cut', scrollIntoView: true });
    padSel(false); if (typeof toast === 'function' && !SYSCOPY) toast(cut ? 'Cut' : 'Copied');
  }
  function clipWrite(text) { LOG.push('copy'); const h = H(); if (h.copyText) h.copyText(text); else if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => { }) ; JCTL.clip = text }
  async function padPaste(v) {
    let text = '', src = ''; const h = H();
    if (h.pasteText) try { text = await h.pasteText(); src = 'phone' } catch (x) { text = '' }
    if (!text && navigator.clipboard) try { text = await navigator.clipboard.readText(); src = 'web' } catch (x) { text = '' }   // the WebView's own read
    if (!text && JCTL.clip && !h.pasteText) { text = JCTL.clip; src = 'pad' }                                                   // no phone: what the pad copied
    LOG.push('paste:' + (text ? src : 'none'));
    if (!text) { if (B.classList.contains('jm-clip') && window.JMED) JMED.clipIn(); else if (typeof toast === 'function') toast('Nothing to paste'); return }
    const r = v.state.selection.main; v.dispatch({ changes: { from: r.from, to: r.to, insert: text }, selection: { anchor: r.from + text.length }, userEvent: 'input.paste', scrollIntoView: true }); padSel(false);
  }

  /* ---------- arranging the bar: drag to order, the eye to show or not (as Obsidian's "Manage toolbar options") ---------- */
  let tbm = null;
  function tbmOpen() {
    if (!tbm) {
      tbm = document.createElement('div'); tbm.id = 'jtbm'; tbm.setAttribute('role', 'dialog'); tbm.setAttribute('aria-label', 'Arrange the toolbar');
      tbm.innerHTML = `<div class="box"><div class="hd"><b>Toolbar</b><button type="button" class="b" data-a="reset">Reset</button><button type="button" class="b ok" data-a="done">Done</button></div><div class="ls"></div><p>Drag ⠿ to change the order. A tool taken off the bar is under More (⋯) and in the commands (pull down at the top).</p></div>`;
      document.body.append(tbm);
      tbm.addEventListener('click', e => {
        if (e.target === tbm) return tbmClose(); const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.a === 'done') return tbmClose();
        if (b.dataset.a === 'reset') { TB = null; store('journal.toolbar2', null); barArrange(); tbmDraw(); return }
        const r = b.closest('.r'); if (r && b.classList.contains('eye')) { const k = r.dataset.k, off = new Set(offNow()); if (off.has(k)) off.delete(k); else off.add(k); TB = { order: order(), off: [...off] }; store('journal.toolbar2', TB); barArrange(); tbmDraw() }
      });
      // drag by the grip
      let D = null; const ls = tbm.querySelector('.ls');
      ls.addEventListener('pointerdown', e => { const g = e.target.closest('.g'); if (!g) return; e.preventDefault(); const r = g.closest('.r'); D = { r, id: e.pointerId }; r.classList.add('drag'); try { g.setPointerCapture(e.pointerId) } catch (x) { } });
      ls.addEventListener('pointermove', e => {
        if (!D || e.pointerId !== D.id) return; const rows = [...ls.children]; const y = e.clientY;
        for (const o of rows) { if (o === D.r) continue; const b = o.getBoundingClientRect(); if (y > b.top && y < b.bottom) { if (y < b.top + b.height / 2) ls.insertBefore(D.r, o); else ls.insertBefore(D.r, o.nextSibling); break } }
        const lb = ls.getBoundingClientRect(); if (y < lb.top + 30) ls.scrollTop -= 8; else if (y > lb.bottom - 30) ls.scrollTop += 8;
      });
      const end = e => { if (!D) return; D.r.classList.remove('drag'); D = null; const off = offNow(); TB = { order: [...ls.children].map(o => o.dataset.k), off }; store('journal.toolbar2', TB); barArrange() };
      ls.addEventListener('pointerup', end); ls.addEventListener('pointercancel', end);
    }
    tbmDraw(); tbm.classList.add('on'); LOG.push('tbm-open');
  }
  function tbmDraw() {
    tbm.querySelector('.ls').innerHTML = order().map(k => { const [, name, ic] = TN[k], off = isOff(k);
      return `<div class="r${off ? ' off' : ''}" data-k="${k}"><span class="g" aria-label="Drag to move">${ico('grip-vertical', 20)}</span>${ic ? ico(ic) : '<span class="kbsd"><i style="--sc:var(--c-g)"></i><i style="--sc:var(--c-b)"></i><i style="--sc:var(--c-o)"></i></span>'}<span class="n">${esc(name)}</span><button type="button" class="eye" aria-pressed="${!off}" aria-label="${off ? 'Put it on the bar' : 'Take it off the bar'}">${ico(off ? 'eye-off' : 'eye', 20)}</button></div>` }).join('');
  }
  function tbmClose() { if (tbm) tbm.classList.remove('on') }

  /* ---------- 1.20.0: More: every tool not on the bar, in a grid above it, each with its name ---------- */
  const SHORT = { rec: 'Voice note', paste: 'Paste picture', entry: 'Today', pad: 'Cursor pad', cmd: 'Commands', h: 'Heading', b: 'Bold', i: 'Italic',
    hl: 'Highlight', ul: 'List', ol: 'Numbered', task: 'Task', link: 'Link', col: 'Day colour', in: 'Indent', out: 'Outdent', up: 'Move up', down: 'Move down',
    fold: 'Fold', zoom: 'Zoom in', undo: 'Undo', redo: 'Redo', sec: 'Section', pic: 'Pictures' };
  let moreEl = null;
  function moreItems() {
    const L = [];
    for (const k of order()) { if (!isOff(k)) continue; if (k === 'paste' && !B.classList.contains('jm-clip')) continue; if (NOTE_OFF.has(k) && !B.classList.contains('k-journal')) continue; const [, name, ic] = TN[k]; L.push({ k, name, short: SHORT[k] || name, ic }) }
    const up = kbUp() && !KBOFF; L.push({ k: 'kbd', name: up ? 'Hide the keyboard' : 'Show the keyboard', short: 'Keyboard', ic: up ? 'keyboard-off' : 'keyboard' });
    L.push({ k: 'tbm', name: 'Arrange the toolbar', short: 'Arrange', ic: 'sliders-horizontal' });
    return L;
  }
  function moreMake() {
    moreEl = document.createElement('div'); moreEl.id = 'jmore'; moreEl.setAttribute('role', 'dialog'); moreEl.setAttribute('aria-label', 'More tools');
    moreEl.innerHTML = '<div class="jmbk"></div><div class="jmbox" role="toolbar"></div>'; document.body.append(moreEl);
    const box = moreEl.querySelector('.jmbox'), bk = moreEl.querySelector('.jmbk');
    // as the bar: the finger is taken here (no tap reaches the writing, so the keyboard stays as it is); a tap runs the tool
    // as it lifts, a moving finger scrolls the grid; a tap beside it closes it
    let t = null;
    bk.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); moreClose() }, { passive: false });
    bk.addEventListener('mousedown', e => { e.preventDefault(); moreClose() });
    box.addEventListener('touchstart', e => { if (e.touches.length !== 1) { t = null; return } if (e.cancelable) e.preventDefault(); const p = e.touches[0]; t = { b: e.target.closest('button'), y: p.clientY, x: p.clientX, st: box.scrollTop, moved: false } }, { passive: false });
    box.addEventListener('touchmove', e => { const p = e.touches[0]; if (!t || !p) return; if (!t.moved && Math.hypot(p.clientX - t.x, p.clientY - t.y) > 8) t.moved = true; if (t.moved) box.scrollTop = t.st - (p.clientY - t.y) }, { passive: true });
    box.addEventListener('touchend', () => { const x = t; t = null; TOUCHED = now(); if (!x || x.moved || !x.b) return; x.b.classList.add('hit'); setTimeout(() => moreRun(x.b.dataset.k), 60) }, { passive: true });
    box.addEventListener('touchcancel', () => { t = null }, { passive: true });
    box.addEventListener('mousedown', e => e.preventDefault());
    box.addEventListener('click', e => { if (now() - TOUCHED < 700) return; const b = e.target.closest('button'); if (b) moreRun(b.dataset.k) });
  }
  function moreDraw() {
    moreEl.querySelector('.jmbox').innerHTML = moreItems().map(o => `<button type="button" data-k="${o.k}" title="${esc(o.name)}" aria-label="${esc(o.name)}">${o.ic ? ico(o.ic) : '<span class="kbsd"><i style="--sc:var(--c-g)"></i><i style="--sc:var(--c-b)"></i><i style="--sc:var(--c-o)"></i></span>'}<span class="jmn">${esc(o.short)}</span></button>`).join('');
  }
  function moreOpen() { if (!moreEl) moreMake(); tipOff(); if (typeof menuOff === 'function') menuOff(); moreDraw(); moreEl.classList.add('on'); if (more) { more.classList.add('on'); more.setAttribute('aria-expanded', 'true') } LOG.push('more-open') }
  function moreClose() { if (!moreEl || !moreEl.classList.contains('on')) return; moreEl.classList.remove('on'); if (more) { more.classList.remove('on'); more.setAttribute('aria-expanded', 'false') } }
  function moreToggle() { if (moreEl && moreEl.classList.contains('on')) moreClose(); else moreOpen() }
  function moreRun(k) { moreClose(); tr('more ' + k); if (k === 'tbm') return tbmOpen(); runTool(k) }

  /* ---------- Settings: the controls in a few words, and the bar's arranging ---------- */
  function setHook() {
    const sd = window.setDraw; if (typeof sd !== 'function' || sd.jctl) return;
    const w = function () { const r = sd.apply(this, arguments); try { setAdd() } catch (x) { } return r }; w.jctl = true; window.setDraw = w;
  }
  function setAdd() {
    const box = document.querySelector('#set .box'); if (!box || box.querySelector('.jctlset')) return;
    const s = document.createElement('div'); s.className = 'jctlset';
    s.innerHTML = `<h3>Controls</h3><div class="row"><div class="lab">Toolbar<small>The order of the tools above the keyboard, and which are on it</small></div><button type="button" class="b" data-j="tbm">Arrange</button></div>
      <div class="keys"><kbd>Swipe right</kbd><span>The files</span><kbd>Swipe left</kbd><span>The calendar and the entries</span><kbd>Pull down at the top</kbd><span>Commands: every tool, searched as you type</span><kbd>${ico('gamepad-directional', 15)}</kbd><span>The cursor pad: move the cursor, select, copy and paste without the keyboard</span><kbd>Long press a tool</kbd><span>Its name</span><kbd>Two fingers tap · three</kbd><span>Undo · redo</span><kbd>Back</kbd><span>Closes what is open first</span></div>`;
    const keys = [...box.querySelectorAll('h3')].find(h => h.textContent === 'Keys'); if (keys) box.insertBefore(s, keys); else box.append(s);
    s.querySelector('[data-j=tbm]').addEventListener('click', () => { setClose(); tbmOpen() });
  }

  /* ---------- Back closes ours first ---------- */
  function backHook() {
    const prev = window.jBack;
    window.jBack = () => {
      if (moreEl && moreEl.classList.contains('on')) { moreClose(); return true }
      if (tbm && tbm.classList.contains('on')) { tbmClose(); return true }
      if (cmdEl && cmdEl.classList.contains('on')) { cmdClose(true); return true }
      if (PAD.on) { padClose(false); return true }
      return prev ? prev() : false;
    };
  }

  /* ---------- the look ---------- */
  const CSS = `
:root{--tbh:54px;--padh:260px}
body.phone.k-journal #kb.kb3,body.phone.k-note #kb.kb3{display:flex;flex-direction:row;align-items:stretch;height:calc(var(--tbh) + env(safe-area-inset-bottom));padding:0 0 env(safe-area-inset-bottom);overflow:visible;gap:0}
body.phone #kb.kb3 .kbrow{flex:1;min-width:0;display:flex;align-items:center;gap:2px;padding:0 4px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;touch-action:pan-x;overscroll-behavior-x:contain;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 18px),transparent)}
body.phone #kb.kb3 .kbrow::-webkit-scrollbar{display:none}
body.phone #kb.kb3 button{flex:none;width:50px;min-width:0;height:48px;padding:0;margin:0;border-radius:10px;display:grid;place-items:center;color:var(--ink);background:transparent;-webkit-tap-highlight-color:transparent}
body.phone #kb.kb3 button svg{width:23px;height:23px}
body.phone #kb.kb3 button:active,body.phone #kb.kb3 button.on,body.phone #kb.kb3 button.hit{background:#ffffff1c}
body.phone #kb.kb3 button.on{color:var(--accent)}
body.phone #kb.kb3 .kbhid{display:none}
body.phone #kb.kb3 [data-k=paste]{display:none;background:color-mix(in srgb,var(--accent) 22%,transparent)}body.phone.jm-clip #kb.kb3 [data-k=paste]:not(.kbhid){display:grid}
body.phone #kb.kb3 [data-k=rec] svg{color:#ff8a8e}
body.phone #kb.kb3 .kbsd,#jcmd .kbsd,#jtbm .kbsd{display:inline-flex;gap:3px;height:22px;align-items:center}
body.phone #kb.kb3 .kbsd i,#jcmd .kbsd i,#jtbm .kbsd i{display:block;width:7px;height:7px;margin:0;border-radius:50%;background:var(--sc)}
body.phone #kb.kb3 .kbpin{width:56px;height:auto;border-radius:0;border-left:1px solid var(--line);color:var(--muted)}
body.phone #kb.kb3.kbfew .kbrow{-webkit-mask-image:none;gap:4px;padding:0 6px}
body.phone #kb.kb3.kbfew .kbrow button{flex:1 1 0;width:auto;height:48px}
body.phone #kb.kb3.kbfew .kbrow button svg{width:25px;height:25px}
body.phone #kb.kb3 .kbmore{color:var(--muted)}body.phone #kb.kb3 .kbmore.on{color:var(--accent);background:#ffffff14}
#jmore{position:fixed;inset:0;z-index:29;display:none}#jmore.on{display:block}
#jmore .jmbk{position:absolute;inset:0;background:#0006}
#jmore .jmbox{position:absolute;left:8px;right:8px;bottom:calc(var(--tbh) + env(safe-area-inset-bottom) + 6px);max-height:calc(100% - var(--tbh) - 64px);overflow-y:auto;display:grid;grid-template-columns:repeat(5,1fr);gap:4px;padding:8px;box-sizing:border-box;border-radius:16px;background:var(--bg3);box-shadow:0 0 0 1px #474747,0 16px 40px #000c;scrollbar-width:none;touch-action:none}
body.jpad #jmore .jmbox{bottom:calc(var(--tbh) + var(--padh) + env(safe-area-inset-bottom) + 6px)}
#jmore .jmbox button{min-width:0;height:64px;padding:4px 2px 2px;border:0;border-radius:12px;background:transparent;color:var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;-webkit-tap-highlight-color:transparent}
#jmore .jmbox button svg{width:23px;height:23px;flex:none}#jmore .jmbox button:active,#jmore .jmbox button.hit{background:#ffffff1c}
#jmore .jmbox [data-k=rec] svg{color:#ff8a8e}
#jmore .jmn{max-width:100%;font:500 11px/1.15 var(--font);color:var(--muted);text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#jmore .kbsd{display:inline-flex;gap:3px;height:23px;align-items:center}#jmore .kbsd i{display:block;width:7px;height:7px;border-radius:50%;background:var(--sc)}
body.phone.k-journal #main,body.phone.k-note #main{padding-bottom:calc(var(--tbh) + env(safe-area-inset-bottom))}
body.phone.jpad.k-journal #main,body.phone.jpad.k-note #main{padding-bottom:calc(var(--tbh) + var(--padh) + env(safe-area-inset-bottom))}
body.phone.jpad #kb.kb3{bottom:calc(var(--padh) + env(safe-area-inset-bottom));padding-bottom:0;height:var(--tbh)}
body.phone #toast{bottom:calc(var(--tbh) + 18px)}body.phone #jgo{bottom:calc(var(--tbh) + 14px)}
body.phone.jpad #toast{bottom:calc(var(--tbh) + var(--padh) + 18px)}body.phone.jpad #jgo{bottom:calc(var(--tbh) + var(--padh) + 14px)}
body.phone #tabs .tb{width:48px;height:48px;margin:0;align-self:center;border-radius:10px}body.phone #tabs .tb svg{width:23px;height:23px}
body.phone #col,body.phone .pane{touch-action:pan-y;overscroll-behavior-y:none}
body.phone .ed .jmgs,body.phone .ed .jschips{touch-action:pan-x pan-y}
body.phone.jswipe #nav,body.phone.jswipe #side{will-change:transform}
.jtip{position:fixed;z-index:95;padding:6px 10px;border-radius:8px;background:var(--bg3);color:var(--ink);font:600 13px var(--font);box-shadow:0 0 0 1px #444,0 8px 20px #000a;pointer-events:none;white-space:nowrap}
#jpull{position:fixed;left:50%;top:48px;z-index:29;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--bg3);color:var(--muted);box-shadow:0 4px 16px #0009;opacity:0;transform:translate(-50%,-44px);pointer-events:none;transition:transform .18s,opacity .18s}
#jpull.on{transition:none}
#jpull .jpr{position:absolute;inset:0;width:44px;height:44px;transform:rotate(-90deg)}
#jpull .jprb{fill:none;stroke:#ffffff14;stroke-width:3}
#jpull .jprf{fill:none;stroke:var(--accent);stroke-width:3;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:100}
#jpull.full{color:var(--accent)}#jpull.full .ji{transform:scale(1.12)}#jpull.go{opacity:0;transform:translate(-50%,10px) scale(1.2)}
#jcmd{position:fixed;inset:0;z-index:92;display:none;background:#0008}
#jcmd.on{display:block}
#jcmd .jcbox{position:absolute;left:8px;right:8px;top:8px;max-height:calc(100% - 16px);display:flex;flex-direction:column;border-radius:14px;background:var(--bg3);box-shadow:0 0 0 1px #474747,0 24px 60px #000d;overflow:hidden}
#jcmd .jcin{flex:none;display:flex;align-items:center;gap:8px;padding:0 4px 0 14px;border-bottom:1px solid var(--line);color:var(--muted)}
#jcmd input{flex:1;min-width:0;height:54px;border:0;background:transparent;color:var(--ink);font:16px var(--font);outline:0}
#jcmd .jcx{flex:none;width:48px;height:48px;border:0;border-radius:10px;background:transparent;color:var(--muted);display:grid;place-items:center}
#jcmd .jcl{overflow-y:auto;overscroll-behavior:contain;padding:4px}
#jcmd .jci{display:flex;align-items:center;gap:14px;width:100%;min-height:50px;padding:0 12px;border:0;border-radius:10px;background:transparent;color:var(--ink);font:15px var(--font);text-align:left}
#jcmd .jci svg{flex:none;color:var(--muted)}#jcmd .jci .kbsd{flex:none;width:22px;justify-content:center}
#jcmd .jci .jcn{flex:1;min-width:0}#jcmd .jci small{flex:none;font:12px var(--font);color:var(--faint)}
#jcmd .jci.on{background:#ffffff12}#jcmd .jci:active{background:#ffffff1c}
#jcmd .jce{padding:18px 14px;color:var(--muted);font:14px var(--font)}
#jpad{position:fixed;left:0;right:0;bottom:0;z-index:31;height:calc(var(--padh) + env(safe-area-inset-bottom));display:none;grid-template-columns:repeat(5,1fr);grid-auto-rows:1fr;gap:6px;padding:8px 8px calc(8px + env(safe-area-inset-bottom));box-sizing:border-box;background:var(--bg2);border-top:1px solid var(--line);touch-action:none;user-select:none;-webkit-user-select:none}
body.phone.jpad.k-journal #jpad,body.phone.jpad.k-note #jpad{display:grid}
#jpad button{min-width:0;border:0;border-radius:12px;background:#ffffff0c;color:var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font:600 11px/1.1 var(--font);padding:0;-webkit-tap-highlight-color:transparent}
#jpad button span{color:var(--muted);white-space:nowrap}
#jpad button.ar{background:#ffffff17}
#jpad button.down,#jpad button:active{background:#ffffff2a}
#jpad button.on{background:var(--accent);color:#141414}#jpad button.on span{color:#141414}
#jtbm{position:fixed;inset:0;z-index:92;display:none;background:#0009;align-items:flex-end;justify-content:center}
#jtbm.on{display:flex}
#jtbm .box{width:100%;max-height:86%;display:flex;flex-direction:column;border-radius:16px 16px 0 0;background:var(--bg3);box-shadow:0 -10px 40px #000a;padding-bottom:env(safe-area-inset-bottom)}
#jtbm .hd{display:flex;align-items:center;gap:8px;padding:12px 12px 10px 18px;border-bottom:1px solid var(--line)}#jtbm .hd b{flex:1;font:600 16px var(--font);color:var(--ink)}
#jtbm .b{height:40px;padding:0 14px;border:0;border-radius:10px;background:#ffffff12;color:var(--ink);font:600 14px var(--font)}#jtbm .b.ok{background:var(--accent);color:#141414}
#jtbm .ls{overflow-y:auto;padding:4px 6px}
#jtbm .r{display:flex;align-items:center;gap:12px;height:52px;padding:0 4px;border-radius:10px;color:var(--ink);font:15px var(--font)}
#jtbm .r .n{flex:1;min-width:0}#jtbm .r.off{color:var(--faint)}
#jtbm .r .g{width:40px;height:48px;display:grid;place-items:center;color:var(--faint);touch-action:none;cursor:grab}
#jtbm .r.drag{background:#ffffff14;box-shadow:0 4px 14px #0008}
#jtbm .r .eye{width:48px;height:48px;border:0;border-radius:10px;background:transparent;color:var(--muted);display:grid;place-items:center}
#jtbm p{margin:0;padding:10px 18px 14px;font:13px/1.4 var(--font);color:var(--muted)}
#set .jctlset .keys kbd svg{vertical-align:-3px}
`;

  function init() {
    if (!(typeof PHONE !== 'undefined' && PHONE) || init.done) return; init.done = true;
    const st = document.createElement('style'); st.id = 'jctl-css'; st.textContent = CSS; document.head.append(st);
    barBuild();
    const tl = document.querySelector('#tabs .tl'), tr = document.querySelector('#tabs .tr');
    if (tl) tl.innerHTML = ico('panel-left'); if (tr) tr.innerHTML = ico('calendar');
    addEventListener('resize', onResize); if (window.visualViewport) visualViewport.addEventListener('resize', onResize); requestAnimationFrame(onResize);   // 1.17.0: measured with the first frame, not during the opening
    document.addEventListener('touchstart', onStart, { passive: true, capture: true });
    document.addEventListener('touchmove', onMove, { passive: true, capture: true });
    document.addEventListener('touchend', onEnd, { passive: false, capture: true });
    document.addEventListener('touchcancel', () => { tr('cancel ' + G.k); if (G.k === 'drawer') gEnd(true); else if (G.k === 'pull') gEnd(false); G.k = null }, { passive: true, capture: true });
    panelsWatch(); setHook(); backHook();
    // leaving the journal or a note for a page with no writing: the pad closes
    new MutationObserver(() => { if (PAD.on && !writing()) padClose(false) }).observe(B, { attributes: true, attributeFilter: ['class'] });
  }
  return { init, LOG, TR, kbUp, cmdOpen, cmdClose, padOpen, padClose, tbmOpen, runTool, commands, get pad() { return PAD.on }, clip: '' };
})();
