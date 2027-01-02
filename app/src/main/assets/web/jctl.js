// Journal for Android 1.16.0: the phone's controls, made after Obsidian's Android app as its public help pages and changelog
// describe it (none of Obsidian's code or files is used; this is our own code). 1.21.0 (user, 2026-12-30: "Make the lower bar
// have transparency", "Make it feel more obsidian, the swiping to show things, the clean empty backgrounds make the text the
// focal point", "Dont put the settings menu on the bottom bar", "Make the top notes tab disappear. Its there when you go
// fully up", "Make colour the furthest to the right", "Remove all tips and hints"):
//  · the bar floats over the page and the writing goes on behind it: Undo, Redo, Pictures, and the colour at the right
//  · swipe up on it: every other tool, in a sheet that follows the finger; swipe down on it: the keyboard goes; sideways:
//    the next open note, as Obsidian's bar
//  · the top bar (the files, the open notes, the tools, the calendar) is the page's first strip: it scrolls away with it,
//    and is there when you are fully up; the journal opens with it just out of sight
//  · a sideways swipe opens the side panels (right: the files; left: the calendar and the entries), following the finger
//  · pull down at the top (1.22.0: or from the page's top edge, anywhere in it): every command in a list you can search
//  · a cursor pad in the keyboard's place: arrows, words, line ends, select, copy, cut, paste, move and indent lines
//  · the bar can be arranged (order, shown or not); a tool not on the bar is in the sheet and in the commands
// Icons: Lucide (ISC licence; the ones derived from Feather, MIT), see licenses/Lucide-LICENSE.txt.
// The page calls JCTL.init() once its bar is built (after JMED.init); phone only.
const JCTL = window.JCTL = (() => {
  const IC = {'chart-gantt':'<path d="M10 6h8"/><path d="M12 16h6"/><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M8 11h7"/>','undo-2':'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>','redo-2':'<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5 5.5 5.5 0 0 0 9.5 20H13"/>','image':'<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>','mic':'<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>','clipboard-paste':'<path d="M12 14h8"/><path d="M16 4h2a2 2 0 0 1 2 2v2.37"/><path d="m17 17 3-3-3-3"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-.37"/><rect x="8" y="2" width="8" height="4" rx="1"/>','calendar-plus':'<path d="M16 18h6"/><path d="M16 2v3"/><path d="M19 15v6"/><path d="M21 11.5V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8.3"/><path d="M3 9h18"/><path d="M8 2v3"/>','heading':'<path d="M18 20V4"/><path d="M6 12h12"/><path d="M6 20V4"/>','bold':'<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>','italic':'<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>','highlighter':'<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>','list':'<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>','list-ordered':'<path d="M11 5h10"/><path d="M11 12h10"/><path d="M11 19h10"/><path d="M4 4h1v5"/><path d="M4 9h2"/><path d="M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02"/>','square-check':'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m16 9-5.5 5.5L8 12"/>','link':'<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13"/><path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11"/><path d="m9 15 6-6"/>','palette':'<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>','indent-increase':'<path d="M21 5H11"/><path d="M21 12H11"/><path d="M21 19H11"/><path d="m3 8 4 4-4 4"/>','indent-decrease':'<path d="M21 5H11"/><path d="M21 12H11"/><path d="M21 19H11"/><path d="m7 8-4 4 4 4"/>','move-up':'<path d="m8 6 4-4 4 4"/><path d="M12 2v20"/>','move-down':'<path d="m8 18 4 4 4-4"/><path d="M12 2v20"/>','chevrons-down-up':'<path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/>','focus':'<circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>','gamepad-directional':'<path d="M11.146 15.854a1.207 1.207 0 0 1 1.708 0l1.56 1.56A2 2 0 0 1 15 18.828V21a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-2.172a2 2 0 0 1 .586-1.414z"/><path d="M18.828 15a2 2 0 0 1-1.414-.586l-1.56-1.56a1.207 1.207 0 0 1 0-1.708l1.56-1.56A2 2 0 0 1 18.828 9H21a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1z"/><path d="M6.586 14.414A2 2 0 0 1 5.172 15H3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h2.172a2 2 0 0 1 1.414.586l1.56 1.56a1.207 1.207 0 0 1 0 1.708z"/><path d="M9 3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2.172a2 2 0 0 1-.586 1.414l-1.56 1.56a1.207 1.207 0 0 1-1.708 0l-1.56-1.56A2 2 0 0 1 9 5.172z"/>','square-terminal':'<path d="m7 11 2-2-2-2"/><path d="M11 13h4"/><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>','keyboard':'<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>','keyboard-off':'<path d="M20 4a2 2 0 0 1 2 2"/><path d="M22 6v10.41"/><path d="M7 16h9"/><path d="M9.69 4H20"/><path d="M14 8h.01"/><path d="M18 8h.01"/><path d="m2 2 20 20"/><path d="M20 20H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2"/><path d="M6 8h.01"/><path d="M8 12h.01"/>','panel-left':'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>','calendar':'<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>','search':'<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>','folder-open':'<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>','file-search':'<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><circle cx="11.5" cy="14.5" r="2.5"/><path d="M13.3 16.3 15 18"/>','settings':'<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>','arrow-left':'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>','arrow-right':'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>','arrow-up':'<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>','arrow-down':'<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>','chevrons-left':'<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>','chevrons-right':'<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>','arrow-left-to-line':'<path d="M3 19V5"/><path d="m13 6-6 6 6 6"/><path d="M7 12h14"/>','arrow-right-to-line':'<path d="M17 12H3"/><path d="m11 18 6-6-6-6"/><path d="M21 5v14"/>','copy':'<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>','scissors':'<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>','text-select':'<path d="M14 21h1"/><path d="M14 3h1"/><path d="M19 3a2 2 0 0 1 2 2"/><path d="M21 14v1"/><path d="M21 19a2 2 0 0 1-2 2"/><path d="M21 9v1"/><path d="M3 14v1"/><path d="M3 9v1"/><path d="M5 21a2 2 0 0 1-2-2"/><path d="M5 3a2 2 0 0 0-2 2"/><path d="M7 12h10"/><path d="M7 16h6"/><path d="M7 8h8"/><path d="M9 21h1"/><path d="M9 3h1"/>','text-cursor':'<path d="M17 22h-1a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4h1"/><path d="M7 22h1a4 4 0 0 0 4-4"/><path d="M7 2h1a4 4 0 0 1 4 4"/>','scan-text':'<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8h8"/><path d="M7 12h10"/><path d="M7 16h6"/>','sliders-horizontal':'<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>','grip-vertical':'<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>','eye':'<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>','eye-off':'<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>','x':'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>','ellipsis':'<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>','arrow-up-to-line':'<path d="M5 3h14"/><path d="m18 13-6-6-6 6"/><path d="M12 7v14"/>'};
  const ico = (n, s = 22) => `<svg class="ji" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;
  const B = document.body, LOG = [];           // LOG: what was asked of the phone (read by the tests)
  // the phone (J.host; J is the page's own top-level const, so not window.J)
  const H = () => (typeof J !== 'undefined' && J && J.host) || window.jHost || {};
  const now = () => performance.now();
  // when the finger did it, not when the page got to it: on a busy phone a flick arrives late and looked slow (seen on the emulator)
  const when = e => { const t = e && e.timeStamp, n = now(); return t > 0 && t <= n + 1 && n - t < 4000 ? t : n };
  const store = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)) } catch (x) { } };
  const load = (k, d) => { try { const s = localStorage.getItem(k); return s == null ? d : JSON.parse(s) } catch (x) { return d } };
  const view = () => (typeof activeView === 'function' && activeView()) || null;
  const writing = () => B.classList.contains('k-journal') || B.classList.contains('k-note');

  /* ---------- the tools: the bar's order (most used first) and their names; the page runs them (kbRun) ---------- */
  const TOOLS = [
    ['undo', 'Undo', 'undo-2'], ['redo', 'Redo', 'redo-2'], ['pic', 'Pictures or videos', 'image'],
    ['rec', 'Voice note', 'mic'], ['paste', 'Paste the copied picture', 'clipboard-paste'], ['entry', 'Today', 'calendar-plus'], ['tl', 'Timeline', 'chart-gantt'],
    ['pad', 'Cursor pad', 'gamepad-directional'], ['cmd', 'Commands', 'square-terminal'],
    ['h', 'Heading', 'heading'], ['b', 'Bold', 'bold'], ['i', 'Italic', 'italic'], ['hl', 'Highlight', 'highlighter'],
    ['ul', 'List', 'list'], ['ol', 'Numbered list', 'list-ordered'], ['task', 'Task', 'square-check'], ['link', 'Link to a note', 'link'],
    ['col', 'The entry’s colour', 'palette'], ['in', 'In a level', 'indent-increase'], ['out', 'Out a level', 'indent-decrease'],
    ['up', 'Move up', 'move-up'], ['down', 'Move down', 'move-down'], ['fold', 'Fold or unfold', 'chevrons-down-up'], ['zoom', 'Zoom in on it', 'focus'],
    ['sec', 'Colour section', null],                             // the bar's right end, whatever else is put on it (it can be dragged)
  ];
  const TN = Object.fromEntries(TOOLS.map(t => [t[0], t]));
  const NOTE_OFF = new Set(['sec', 'rec', 'entry', 'col', 'tl']);     // journal-only tools (the page hides them on a note)
  // 1.20.0: four tools on the bar (user: "thee undo buttons colour and image are enough, the others are hidden somewhere");
  // 1.21.0: the colour last ("Make colour the furthest to the right"), and nothing but them; the rest is in the sheet
  const BAR4 = new Set(['undo', 'redo', 'pic', 'sec']);
  let TB = load('journal.toolbar3', null);                       // {order:[ids], off:[ids]} once arranged (1.21.0: a new key, so the four are the start)
  const order = () => { const o = (TB && Array.isArray(TB.order) ? TB.order : []).filter(k => TN[k]); for (const t of TOOLS) if (!o.includes(t[0])) o.splice(TOOLS.indexOf(t), 0, t[0]); return o };
  const isOff = k => TB && Array.isArray(TB.off) ? TB.off.includes(k) : !BAR4.has(k);
  const offNow = () => order().filter(isOff);

  /* ---------- the keyboard ---------- */
  // 1.22.1 (user, 2027-01-01: "There are cursor issues and the opening is still off"): the keyboard slides over the page. Until
  // now the app made the page shorter at the start of each slide, so for that time there was half a page with black under it, the
  // bar in the middle of the screen; the pictures (sized by the page's height) shrank and the writing moved; and the page was
  // moved to the cursor four times over. Now the page keeps its height and the app says how much of it the keyboard covers
  // (jKb, and kbNow for a page that starts with it up): what stands at the bottom goes up and down with the keyboard, in the
  // same time and the same way, and if the cursor's line would be under it the page moves up with it, once.
  // (Android 10 and older still make the page shorter: everything asks kbUp, kbLow and seenH, whichever way it is)
  let KBL = 0;                                                     // px at the page's bottom under the keyboard
  const kbLow = () => PAD.on ? 0 : KBL, seenH = () => innerHeight - kbLow();
  const zoomed = () => parseFloat(B.style.zoom) || 1;
  const kbLay = h => { KBL = h; if (h) B.style.setProperty('--kbh', Math.round(h / zoomed() * 100) / 100 + 'px'); else B.style.removeProperty('--kbh') };
  let RIDE = [];
  // what stands at the page's bottom, from where it was to where it is now, as the keyboard moves (ms, its curve, begun [late] ms ago)
  function ride(d, ms, ease, late) {
    for (const a of RIDE) try { a.cancel() } catch (x) { } RIDE = [];
    if (!(ms > 0) || Math.abs(d) < 1) return;
    for (const id of ['kb', 'jgo', 'toast', 'jmrec']) {
      const e = document.getElementById(id); if (!e || !e.animate || !e.offsetHeight) continue;
      try { const a = e.animate([{ translate: '0 ' + d / zoomed() + 'px' }, { translate: '0 0' }], { duration: ms, easing: ease || 'cubic-bezier(.2,0,0,1)' }); if (late > 0) a.currentTime = Math.min(late, ms); RIDE.push(a) } catch (x) { }
    }
  }
  window.jKb = (h, ms, ease, at) => {
    h = Math.max(0, +h || 0); if (Math.abs(h - KBL) < .5) return;
    const was = kbLow(), up = h > KBL; kbLay(h); const d = kbLow() - was;
    LOG.push('kb ' + Math.round(h));
    ride(d, ms, ease, at ? Math.max(0, Date.now() - at) : 0);
    onResize();
    if (up && d > 0) kbMakeRoom(ms);
    dispatchEvent(new Event('jkb'));
  };
  // the cursor's line, if it would be under the keyboard or the bar: the page goes up with the keyboard, once
  function kbMakeRoom(ms) {
    const v = view(); if (!v || !v.hasFocus) return;
    try {
      const c = v.coordsAtPos(v.state.selection.main.head), sc = topHost || v.scrollDOM; if (!c) return keepCursor(v);
      const over = c.bottom + 12 - (seenH() - barRoom0()); if (over > 0) sc.scrollBy({ top: over, behavior: ms > 0 ? 'smooth' : 'auto' });
    } catch (x) { keepCursor(v) }
    clearTimeout(kbMakeRoom.t); kbMakeRoom.t = setTimeout(() => { const w = view(); if (w && w.hasFocus && kbUp() && now() - LASTKEY > 200) keepCursor(w) }, (ms || 0) + 260);
  }
  let LASTKEY = -1e9; document.addEventListener('beforeinput', () => { LASTKEY = now() }, { passive: true, capture: true });
  // 1.21.0: how tall that is, the app says (fullHeight); without it, the tallest the page has been. Opened with the keyboard
  // already up, the page had never been taller, so a swipe down on the bar did not put the keyboard away
  let maxH = 0, maxW = 0, kbH = 0, wasUp = false;   // measured at the first frame (1.17.0: reading them while the page loaded made it lay itself out early)
  const kbUp = () => KBL > 120 || innerHeight < maxH - 120;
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
    const first = !maxW, h = H(), full = h.fullHeight ? h.fullHeight() : 0;
    if (Math.abs(innerWidth - maxW) > 40) { maxW = innerWidth; maxH = innerHeight }   // turned: measured anew
    if (full > 0) maxH = Math.max(full, innerHeight); else if (innerHeight > maxH) maxH = innerHeight;
    const up = kbUp(); if (up) kbH = KBL || maxH - innerHeight;
    if (first && up) { wasUp = true; B.classList.add('jkb'); pinDraw(false); return }   // opened with it up: the page is where it goes already
    if (up !== wasUp) {
      wasUp = up; B.classList.toggle('jkb', up); pinDraw(false);
      if (up && PAD.on && now() - PAD.at > 450) padClose(false);                       // typing again: the pad gives way
      if (up) { const v = view(); if (v && v.hasFocus && topHost && topHost.scrollTop < TOPH) topHost.scrollTop = TOPH; if (v && v.hasFocus && !KBL) for (const t of [60, 320]) setTimeout(() => keepCursor(v), t) }
    }
  }
  // the cursor above the bar (and the pad), not under it
  function keepCursor(v) { try { v.dispatch({ effects: EditorView.scrollIntoView(v.state.selection.main.head, { y: 'nearest', yMargin: 12 }) }) } catch (x) { } }
  // 1.21.0: the bar floats over the page: what comes into view goes above it (the page's editors ask this)
  const BARH = 52, BARGAP = 8, barRoom0 = () => BARH + 2 * BARGAP, barRoom = () => barRoom0() + kbLow();

  /* ---------- the bar: one row of icons that scrolls sideways (as Obsidian's), the keyboard button pinned at the end ---------- */
  let row = null, pin = null, more = null, TOUCHED = -1e9;
  // the colour button: its three dots, as they were before 1.21.0 (user, 2026-12-31: "Change the colour icon back, dont change
  // things without telling me"; 1.21.0 had made it a ring of colours)
  const DOTS = '<span class="kbsd"><i style="--sc:var(--c-g)"></i><i style="--sc:var(--c-b)"></i><i style="--sc:var(--c-o)"></i></span>';
  function barBuild() {
    const kb = document.getElementById('kb'); if (!kb || kb.classList.contains('kb3')) return;
    const old = new Map([...kb.querySelectorAll('button[data-k]')].map(b => [b.dataset.k, b]));
    row = document.createElement('div'); row.className = 'kbrow'; row.setAttribute('role', 'toolbar'); row.setAttribute('aria-label', 'Writing tools');
    for (const [k, name, ic] of TOOLS) {
      let b = old.get(k);
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.title = name; b.setAttribute('aria-label', name) }
      b.innerHTML = ic ? ico(ic) : DOTS;
      b.dataset.n = name; b.classList.remove('on'); old.delete(k); row.append(b);
    }
    for (const [k, b] of old) if (k !== 'more') row.append(b); else b.remove();       // anything else the page had stays, at the end
    for (const c of [...kb.children]) if (c !== row) c.remove();                     // the old two rows (More's row) go: their buttons are all in the one row
    B.classList.remove('kb-more');
    // every other tool: ⋯ in the top bar (there when you are fully up), or a swipe up on this bar
    const tr0 = document.querySelector('#tabs .tr');
    more = document.createElement('button'); more.type = 'button'; more.className = 'tb tm'; more.innerHTML = ico('ellipsis'); more.setAttribute('aria-label', 'More tools'); more.setAttribute('aria-expanded', 'false');
    more.addEventListener('mousedown', e => e.preventDefault()); if (tr0) tr0.before(more);
    // its touchstart is cancelled as the bar's is: a plain tap here brought the keyboard up behind the sheet (seen on the emulator)
    let mt = null; more.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); const t = e.touches[0]; mt = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null }, { passive: false });
    more.addEventListener('touchmove', e => { const t = e.touches[0]; if (mt && Math.hypot(t.clientX - mt.x, t.clientY - mt.y) > 14) mt = null }, { passive: true });
    more.addEventListener('touchend', () => { if (!mt) return; mt = null; TOUCHED = now(); moreToggle() }, { passive: true }); more.addEventListener('touchcancel', () => { mt = null }, { passive: true });
    more.addEventListener('click', () => { if (now() - TOUCHED > 700) moreToggle() });
    kb.append(row); kb.classList.remove('kb2'); kb.classList.add('kb3'); barArrange();
    // our own buttons (the page's go to kbRun through its own listener on the bar)
    kb.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (now() - TOUCHED < 700) { e.stopImmediatePropagation(); e.preventDefault(); return }   // done already at the lift
      const k = b.dataset.k; if (k === 'kbd') kbToggle(); else if (k === 'pad') padToggle(); else if (k === 'cmd') cmdOpen();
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
      const t = e.touches[0]; if (!tt || !t) return; const dx = t.clientX - tt.x, dy = t.clientY - tt.y, T = now();
      if (!tt.moved && Math.hypot(dx, dy) > 8) {
        tt.moved = true; const few = kb.classList.contains('kbfew');
        tt.k = Math.abs(dy) > 1.2 * Math.abs(dx) ? (dy < 0 ? 'sheet' : 'down') : few ? 'tabs' : 'row';
        if (tt.k === 'sheet') tt.d = moreDrag(tt.y);                      // the tools come up with the finger
      }
      if (tt.k === 'sheet') { if (tt.d) tt.d.move(t.clientY) }
      else if (tt.k === 'row' && tt.inRow) { row.scrollLeft = tt.sl - dx; if (T > tt.lt) { tt.v = .6 * tt.v + .4 * (t.clientX - tt.lx) / (T - tt.lt); tt.lx = t.clientX; tt.lt = T } }
      tt.ex = t.clientX; tt.ey = t.clientY;
    }, { passive: true });
    kb.addEventListener('touchend', e => {
      const t = tt; tt = null; if (!t) return; TOUCHED = now();
      const c = e.changedTouches && e.changedTouches[0];                   // a quick swipe whose moves came late or not at all (a busy phone): where it was lifted says it
      if (c && t.moved) { t.ex = c.clientX; t.ey = c.clientY; if (t.d) t.d.move(c.clientY) }
      if (c && !t.moved) { const dx = c.clientX - t.x, dy = c.clientY - t.y;
        if (Math.hypot(dx, dy) > 22) { t.moved = true; t.ex = c.clientX; t.ey = c.clientY; t.k = Math.abs(dy) > 1.2 * Math.abs(dx) ? (dy < 0 ? 'up' : 'down') : kb.classList.contains('kbfew') ? 'tabs' : 'row' } }
      if (t.moved) {
        if (t.k === 'sheet') { if (t.d) t.d.end() }
        else if (t.k === 'up') moreOpen();
        else if (t.k === 'down') { if (t.ey - t.y > 22) { tr('bar down'); if (PAD.on) padClose(false); else if (kbUp()) kbHide() } }
        else if (t.k === 'tabs') { const d = t.ex - t.x; if (Math.abs(d) > 46) tabStep(d < 0 ? 1 : -1) }
        else if (t.inRow && Math.abs(t.v) > .15 && now() - t.lt < 80) { let v = -t.v * 16, last = now(); const step = T => { const d = Math.min(40, T - last); last = T; row.scrollLeft += v * d / 16; v *= Math.pow(.94, d / 16); glide = Math.abs(v) > .4 ? requestAnimationFrame(step) : 0 }; glide = requestAnimationFrame(step) }
        return;
      }
      if (!t.b) return; tr('tool ' + t.b.dataset.k); t.b.classList.add('hit'); setTimeout(() => t.b.classList.remove('hit'), 140); toolTap(t.b);
    }, { passive: true });
    kb.addEventListener('touchcancel', () => { if (tt && tt.d) tt.d.end(true); tt = null }, { passive: true });
  }
  function toolTap(b) { const k = b.dataset.k; moreClose(); if (k === 'kbd') kbToggle(); else if (k === 'pad') padToggle(); else if (k === 'cmd') cmdOpen(); else if (k === 'tl') { if (window.JTL) JTL.choose() } else kbRun(k) }
  function barArrange() {
    if (!row) return; for (const k of order()) { const b = row.querySelector(`[data-k="${k}"]`); if (b) { row.append(b); b.classList.toggle('kbhid', isOff(k)) } }
    // a few tools: they share the bar's width (bigger to tap); many: the row scrolls sideways as before
    const kb = document.getElementById('kb'); if (kb) kb.classList.toggle('kbfew', order().filter(k => !isOff(k)).length <= 6);
  }
  // (measure false: the last known state, so that drawing it at the opening does not make the page lay itself out early)
  function pinDraw(measure) { if (!pin) return; const up = (measure === false ? wasUp : kbUp()) && !KBOFF; pin.innerHTML = ico(up ? 'keyboard-off' : 'keyboard'); const n = up ? 'Hide the keyboard' : 'Show the keyboard'; pin.setAttribute('aria-label', n) }
  function kbToggle() { if (PAD.on) { padClose(true); return } if (kbUp() && !KBOFF) kbHide(); else kbShow(); pinDraw() }
  // a tool by its id, from the bar or the commands
  function runTool(k) {
    if (k === 'pad') return padToggle(); if (k === 'cmd') return cmdOpen(); if (k === 'kbd') return kbToggle();
    if (k === 'col') return colMenu();
    if (k === 'tl') return window.JTL ? JTL.choose() : undefined;   // 1.23.0: the timelines (jtl.js), in the sheet of colours
    kbRun(k);
  }
  // the day's colour: the sheet of colours (jsec.js), with none
  function colMenu() { const v = view(); if (!v || !window.JSEC || !JSEC.colSheet) return; const e = entryAt(v.state.doc, v.state.selection.main.head); JSEC.colSheet({ cur: e ? e.c : '', none: true, on: c => { colourHere(c)(v); v.focus() } }) }

  /* ---------- sideways swipes for the side panels, and pull down at the top for the commands ---------- */
  const G = { k: null };
  const navOpen = () => !B.classList.contains('nonav'), sideOpen = () => !B.classList.contains('noside') && !B.classList.contains('cvon') && !B.classList.contains('k-image');
  const sideAllowed = () => writing();
  // things that move sideways themselves keep the finger: picture strips, chips, wide maths or tables, the canvas, sliders
  // (1.22.0: only while they have somewhere to go that way: a single picture, or a group at its first one, gives the swipe on)
  function sideways(t, stopAt, dir) {
    for (let el = t; el && el !== stopAt && el !== document.body; el = el.parentElement) {
      if (!el.matches) continue;
      if (el.matches('#cv,#cvbar,input[type=range],.jmvb,.trpr,#jpad,#kb,.jmrec,#jmrec,.jsheet') || (el.matches('input,textarea,select') && el === document.activeElement)) return true;
      if (dir && el.scrollWidth > el.clientWidth + 2 && !el.matches('.cm-scroller,.cm-editor,#col,.pane')) { const o = getComputedStyle(el).overflowX;
        if ((o === 'auto' || o === 'scroll') && (dir > 0 ? el.scrollLeft > 1 : el.scrollLeft < el.scrollWidth - el.clientWidth - 1)) return true }
    }
    return false;
  }
  function scrollerOf(t) { for (let el = t; el && el !== document.body; el = el.parentElement) { if (el.scrollHeight > el.clientHeight + 2) { const o = getComputedStyle(el).overflowY; if (o === 'auto' || o === 'scroll') return el } } return null }
  function onStart(e) {
    if (KBOFF && !PAD.on && e.target && e.target.closest && e.target.closest('.cm-content')) kbAllow();
    if (e.touches.length !== 1) { if (G.k === 'drawer' || G.k === 'pull') gEnd(true); G.k = null; return }
    const t = e.touches[0], tg = e.target; if (!tg || !tg.closest) { G.k = null; return }
    if (document.querySelector('#jcmd.on,#jtbm.on,#qs.on,#set.on,.jsheet.on') || (typeof menuOn === 'function' && menuOn())) { G.k = null; return }
    const open = navOpen() ? 'nav' : sideOpen() ? 'side' : null;
    const inMain = !!tg.closest('#main,#tabs') && !tg.closest('#kb');
    const inPanel = open && !!(tg.closest('#' + open) || tg.closest('#scrim'));
    if (!(inMain && !open) && !inPanel) { G.k = null; return }
    const stop = inPanel ? document.getElementById(open) : document.getElementById('main'), noX = sideways(tg, stop, 0);   // no panel swipe from there
    const sc = inMain && !open ? scrollerOf(tg) : null, v = view();
    const top = inMain && !open && (!sc || sc.scrollTop <= 0) && writing() && !tg.closest('#cv,#jpad');
    tr('start ' + Math.round(t.clientX) + ',' + Math.round(t.clientY) + ' ' + (tg.className && tg.className.baseVal == null ? String(tg.className).slice(0, 24) : tg.tagName) + (noX ? ' noX' : '') + (top ? ' top' : '') + (open ? ' open=' + open : ''));
    if (noX && !top) { G.k = null; return }
    Object.assign(G, { k: 'wait', noX, tg, stop, sc, st: sc ? sc.scrollTop : 0, edge: tg.id === 'jedge', x: t.clientX, y: t.clientY, t: when(e), s: [{ x: t.clientX, t: when(e) }], open, top,
      v, sel: v && v.state.selection, doc: v && v.state.doc, panel: null, w: 0, p: 0, pull: 0, kb: kbUp(), hold: top ? hold() : null });
  }
  // the keyboard is down: the writing lets go of the focus as a pull or a panel's swipe begins, since the swipe's lift would
  // otherwise bring the keyboard up and the page to the cursor (seen on the emulator)
  function letGo() { if (!G.kb && !PAD.on && G.v && G.v.hasFocus) try { G.v.contentDOM.blur() } catch (x) { } }
  // 1.22.0 (user, 2026-12-31: "Things like the obsidian swipping isnt 5yere"): which way it goes is settled once, as the finger
  // has moved 10 px, by which of the two is more, as the browser settles its own scrolling. Until 1.21.0 a swipe more than 30
  // degrees off the level, one that began as a thumb's arc, or one from a picture was neither a scroll nor a panel, and a quick
  // flick shorter than 40% of the panel was given up: with made-up fingers, 5 of 11 natural swipes each way did nothing.
  const NEAR = 10;
  function onMove(e) {
    if (!G.k || G.k === 'done') return; const t = e.touches[0]; if (!t) return;
    const dx = t.clientX - G.x, dy = t.clientY - G.y, T = when(e);
    if (G.k === 'wait') {
      if (Math.hypot(dx, dy) < NEAR) return;
      const x = Math.abs(dx) > Math.abs(dy) && !(G.sc && Math.abs(G.sc.scrollTop - G.st) > 3);   // (the page already scrolls: it goes on)
      if (x && !G.noX && !sideways(G.tg, G.stop, dx)) {
        let which = null, opening = true;
        if (G.open === 'nav' && dx < 0) { which = 'nav'; opening = false } else if (G.open === 'side' && dx > 0) { which = 'side'; opening = false }
        else if (!G.open && dx > 0) which = 'nav'; else if (!G.open && dx < 0 && sideAllowed()) which = 'side';
        const el = which && document.getElementById(which); if (!el) { G.k = 'done'; return }
        if (which === 'side' && opening) { if (!fillNear()) sideFill(); if (typeof SREST !== 'undefined') clearTimeout(SREST.t) }   // it comes in with what is in it (the older months once it is in)
        Object.assign(G, { k: 'drawer', which, opening, panel: el, w: el.offsetWidth || 320, x0: G.x + NEAR * Math.sign(dx), p: opening ? 0 : 1 }); tr('drawer ' + which + (opening ? ' open' : ' close'));
        el.style.transition = 'none'; el.style.visibility = 'visible'; B.classList.add('jswipe'); letGo();
        const sc = document.getElementById('scrim'); if (sc) { sc.style.transition = 'none'; sc.style.display = 'block' }
      } else if (!x && G.top && dy > 0) { G.k = 'pull'; letGo(); ringShow(); tr('pull') }
      else { tr('done dx=' + Math.round(dx) + ' dy=' + Math.round(dy) + ' dt=' + Math.round(T - G.t)); G.k = 'done'; return }
    }
    if (G.k === 'drawer') {
      const d = t.clientX - G.x0, w = G.w, sgn = G.which === 'nav' ? 1 : -1;
      const p = Math.max(0, Math.min(1, G.opening ? sgn * d / w : 1 + sgn * d / w)); G.p = p;
      if (!e.lift || Math.abs(t.clientX - G.s[G.s.length - 1].x) > 2) { G.s.push({ x: t.clientX, t: T }); if (G.s.length > 40) G.s.shift() }
      G.panel.style.transform = `translateX(${(G.which === 'nav' ? -1 : 1) * (1 - p) * 104}%)`;
      const sc = document.getElementById('scrim'); if (sc) sc.style.opacity = String(p);
    } else if (G.k === 'pull') { G.pull = Math.max(0, dy - 12); ringDraw(G.pull) }
  }
  function onEnd(e) {
    if (G.k === 'pull' && e && e.cancelable) e.preventDefault();   // its lift is not a tap (it took the focus from the commands)
    const t = e && e.changedTouches && e.changedTouches[0], timeStamp = G.te = when(e);
    if (t && G.k === 'pull') { G.pull = Math.max(G.pull, t.clientY - G.y - 12) }
    else if (t && G.k === 'wait' && G.top && t.clientY - G.y > 12 + PULL && t.clientY - G.y > 1.6 * Math.abs(t.clientX - G.x)) { G.k = 'pull'; G.pull = t.clientY - G.y - 12; ringShow() }   // a pull whose moves came late
    else if (t && G.k === 'drawer') { onMove({ touches: [t], lift: true, timeStamp }) }
    else if (t && G.k === 'wait' && G.edge && Math.hypot(t.clientX - G.x, t.clientY - G.y) < NEAR) { if (e.cancelable) e.preventDefault(); if (timeStamp - G.t < 500) edgeTap(t.clientX, t.clientY) }
    if (t && G.k === 'wait' && !(G.top && t.clientY > G.y) && Math.hypot(t.clientX - G.x, t.clientY - G.y) > 40) { onMove({ touches: [t], timeStamp }); }   // a swipe whose moves never came (a busy phone)
    if (G.k) tr('end ' + G.k + ' pull=' + Math.round(G.pull || 0) + ' p=' + (G.p || 0).toFixed(2));
    if (G.k === 'drawer' || G.k === 'pull') gEnd(false);
    else G.k = null;
  }
  const TR = []; function tr(s) { TR.push(Math.round(now()) + ' ' + s); if (TR.length > 40) TR.shift() }   // the last gestures (read by the tests)
  function gEnd(cancel) {
    const k = G.k; G.k = null; const G0 = { sel: G.sel, kb: G.kb, hold: G.hold };
    if (k === 'drawer') {
      // where the finger's speed would carry it decides (its last 100 ms: at the very lift it stands still, so 1.21.0 took every
      // flick for a stop): past a third of the way it opens, back by a third it closes
      const sgn = G.which === 'nav' ? 1 : -1, to = G.p + sgn * speed(G.s, G.te) * 170 / G.w;
      const open = cancel ? !G.opening : G.opening ? to > .33 : to > .67; tr('let go p=' + G.p.toFixed(2) + ' to=' + to.toFixed(2));
      const el = G.panel; el.style.transition = ''; el.style.transform = ''; el.style.visibility = '';
      const sc = document.getElementById('scrim'); if (sc) { sc.style.transition = ''; sc.style.opacity = ''; sc.style.display = '' }
      B.classList.remove('jswipe'); if (G.which === 'side') restLater();
      if (G.which === 'side' && open && !fillSame()) { LATE = now() + 60; setTimeout(() => { if (sideOpen() && !fillSame()) { sideDraw(); FILL = fillKey() } }, 300) }
      const was = G.which === 'nav' ? navOpen() : sideOpen();
      if (open !== was) {
        // as Obsidian: the keyboard goes while a panel is open (the writing lets go of the focus; it comes back on closing)
        if (open && G.v && G.v.hasFocus) { REKB = G.kb ? ((typeof T !== 'undefined' && T.cur) || true) : false; try { G.v.contentDOM.blur() } catch (x) { } }
        if (G.which === 'nav') navShow(open); else sideShow(open);
      }
      LOG.push('swipe-' + G.which + '-' + (open ? 'open' : 'closed'));
    } else if (k === 'pull') { const quick = G.te - G.t <= 220, full = !cancel && G.pull >= PULL && !quick; ringHide(full);   // (a quick flick, to be sure of being at the top, is no pull)
      if (quick && !cancel && G.edge && topHost && topHost.scrollTop > TOPH) topHost.scrollBy({ top: -.7 * topHost.clientHeight, behavior: 'smooth' });   // from the edge it goes up the page
      if (full) { LOG.push('pull'); setTimeout(() => { cmdOpen(); if (G0.sel) CMD.sel = G0.sel; CMD.kb = G0.kb; if (G0.hold) KEEP.cmd = G0.hold }, 30);
      for (const ms of [160, 360]) setTimeout(() => { const i = cmdEl && cmdEl.classList.contains('on') && cmdEl.querySelector('input'); if (i && document.activeElement !== i) { tr('refocus'); i.focus(); const h = H(); if (h.keyboard) h.keyboard() } }, ms) } }
    // a swipe is not a tap: if it moved the cursor (the emulator showed it lands where the finger lifts), it goes back
    const v = G.v, sel = G.sel, doc = G.doc;
    if (v && sel) for (const ms of [0, 140]) setTimeout(() => { if (v.state.doc === doc && !v.state.selection.eq(sel)) try { v.dispatch({ selection: sel }) } catch (x) { } }, ms);
  }
  // px per ms over the finger's last 100 ms; 0 if it lay still before it was lifted
  function speed(S, te) { const L = S[S.length - 1]; if (S.length < 2 || te - L.t > 90) return 0; if (S.length < 4) return (L.x - S[0].x) / Math.max(16, L.t - S[0].t); let i = S.length - 1; while (i > 0 && L.t - S[i - 1].t <= 100) i--; const a = S[i]; return L.t - a.t > 4 ? (L.x - a.x) / (L.t - a.t) : 0 }
  // the calendar and the entries are drawn as the panel starts to come in (they were drawn when it was let go: it came in empty,
  // then they popped in), and not once more when it is open if nothing changed
  let FILL = null; const fillKey = () => { const v = view(), t = typeof T !== 'undefined' && T.cur; return t && v ? [t, v.state.doc, v.state.selection.main.head, new Date().toDateString(), J.filter ? [J.filter.c, J.filter.tag, J.filter.q].join('|') : ''] : null };
  const fillSame = () => { const k = fillKey(); return !!(FILL && k && FILL.every((x, i) => x === k[i])) };
  // only words changed since it was drawn (the same lines): it comes in as it is, and is drawn once more when it is in
  const fillNear = () => { const k = fillKey(); return !!(FILL && k && FILL[0] === k[0] && FILL[3] === k[3] && FILL[4] === k[4] && FILL[1].lines === k[1].lines) };
  let LATE = 0; const sideFresh = () => fillSame() || now() < LATE;
  function sideFill() { if (typeof sideDraw !== 'function' || fillSame()) return; B.classList.remove('noside');   // (closed, it draws nothing; nothing is painted in between)
    try { sideDraw(); FILL = fillKey() } catch (x) { console.warn('the panel', x) } finally { B.classList.add('noside') } }
  // drawn ahead, in a pause while the panel is away: a swipe then has nothing left to draw (its first picture took 50 to 100 ms
  // on a slowed-down page, and the older months, put in 260 ms later, came in the middle of the swipe)
  let FT = 0; const fillSoon = () => { clearTimeout(FT); FT = setTimeout(() => {
    if (typeof J === 'undefined' || !J.booted) return fillSoon(); if (!document.hidden && !fingers && !G.k && !sideOpen() && !navOpen() && sideAllowed()) sideFill() }, kbUp() ? 2500 : 900) };
  const restLater = () => { if (typeof SREST !== 'undefined' && SREST.f) { clearTimeout(SREST.t); SREST.t = setTimeout(sideFlush, 320) } };
  // the page's top edge: a finger pulled down from there is the pull for the commands wherever the page is (as Obsidian's, when its
  // bars are away: https://obsidian.md/changelog/2026-01-12-mobile-v1.11.4/); a tap goes to what is under it
  let edge = null;
  function edgeMake() { const m = document.getElementById('main'); if (!m || edge) return; edge = document.createElement('div'); edge.id = 'jedge'; edge.setAttribute('aria-hidden', 'true'); m.append(edge) }
  function edgeTap(x, y) {
    edge.style.pointerEvents = 'none'; const el = document.elementFromPoint(x, y); edge.style.pointerEvents = ''; if (!el) return; const v = view();
    if (v && v.contentDOM.contains(el) && !el.closest('a,button,input,img,video,audio,.jmgs,[role=button]')) { const p = v.posAtCoords({ x, y }, false); v.dispatch({ selection: { anchor: p } }); v.focus(); kbShow() } else el.click();
  }
  let REKB = false;
  // a panel closed: the keyboard comes back if it was up when the swipe opened the panel
  function panelsWatch() {
    let was = navOpen() || sideOpen();
    new MutationObserver(() => { const o = navOpen() || sideOpen(); if (was && !o && REKB) { const same = REKB === true || (typeof T !== 'undefined' && T.cur === REKB); REKB = false; const v = view(); if (v && writing() && same) setTimeout(kbShow, 60) } was = o })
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
    for (const k of order().sort((a, b) => (b === 'sec') - (a === 'sec'))) { if (k === 'cmd') continue; const [, name, ic] = TN[k]; if (k === 'paste' && !B.classList.contains('jm-clip')) continue; if (NOTE_OFF.has(k) && !B.classList.contains('k-journal')) continue; if (!writing()) continue; L.push({ id: k, name, ic: ic || 'palette', dots: k === 'sec', run: () => runTool(k) }) }
    const kbn = kbUp() ? 'Hide the keyboard' : 'Show the keyboard';
    L.push(
      { id: 'kbd', name: kbn, ic: kbUp() ? 'keyboard-off' : 'keyboard', run: kbToggle, when: writing },
      { id: 'search', name: 'Search the journal', ic: 'search', run: () => { sideShow(true); setTimeout(() => { const q = document.querySelector('#side .sq'); if (q) q.focus() }, 60) }, when: writing },
      { id: 'find', name: 'Search the notes and the journal', ic: 'file-search', run: () => qsOpen('all') },
      { id: 'open', name: 'Open a file by its name', ic: 'folder-open', run: () => qsOpen('name') },
      { id: 'files', name: 'The files', ic: 'panel-left', run: () => navShow(true) },
      { id: 'cal', name: 'The calendar and the entries', ic: 'calendar', run: () => sideShow(true), when: writing },
      { id: 'top', name: 'Go to the top', ic: 'arrow-up-to-line', run: () => { const c = document.getElementById('col'); if (c) c.scrollTop = 0 }, when: () => B.classList.contains('k-journal') },
      { id: 'tbm', name: 'Arrange the bar', ic: 'sliders-horizontal', run: tbmOpen },
      { id: 'set', name: 'Settings', ic: 'settings', run: () => setOpen() },
    );
    return L.filter(c => !c.when || c.when());
  }
  function cmdMake() {
    cmdEl = document.createElement('div'); cmdEl.id = 'jcmd'; cmdEl.setAttribute('role', 'dialog'); cmdEl.setAttribute('aria-label', 'Commands');
    cmdEl.innerHTML = `<div class="jcbox"><div class="jcin">${ico('search', 20)}<input type="text" placeholder="Search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" aria-label="Type a command"><button type="button" class="jcx" aria-label="Close">${ico('x', 20)}</button></div><div class="jcl" role="listbox"></div></div>`;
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
    list.innerHTML = cmdItems.length ? cmdItems.map((c, i) => `<button type="button" class="jci${i === cmdSel ? ' on' : ''}" data-i="${i}" role="option" aria-selected="${i === cmdSel}">${c.dots ? DOTS : ico(c.ic)}<span class="jcn">${esc(c.name)}</span></button>`).join('') : '<div class="jce">No command has that name</div>';
    if (keep) { const on = list.querySelector('.jci.on'); if (on) on.scrollIntoView({ block: 'nearest' }) }
  }
  // Settings, the search box and the commands closed again: the page is where it was, and the keyboard is up only if it was up
  // before they opened (they gave the writing the focus, which brought the keyboard up and moved the page to the cursor)
  // where the page is, to put it back there: Android moves it to the cursor by itself when a tap or the keyboard comes while
  // the writing has the focus, also under a sheet or a picture (seen on the emulator)
  function hold() { const h = topHost, y = h ? h.scrollTop : 0; return () => { if (h && h === topHost && Math.abs(h.scrollTop - y) > 1) { tr('page back to ' + Math.round(y)); h.scrollTop = y } } }
  const KEEP = { set: null, cmd: null };
  // a menu over the page: Android moves the page to the cursor at a long press with the keyboard up (seen on the emulator: the
  // picture whose menu it was went out of sight); it stays where it was as the finger came down
  let DOWN = null, MKEEP = null;
  function menuKeep() {
    const on = () => typeof menuOn === 'function' && menuOn(), o = window.menuAt; if (typeof o !== 'function') return;
    window.menuAt = function () { MKEEP = DOWN && now() - DOWN.t < 2500 ? DOWN.f : hold(); const r = o.apply(this, arguments); MKEEP(); return r };
    document.addEventListener('scroll', e => { if (MKEEP && e.target === topHost && on()) MKEEP() }, { passive: true, capture: true });
  }
  function quietClose() {
    let set = true, qs = true; const w = (n, f) => { const o = window[n]; if (typeof o === 'function') window[n] = f(o) };
    const still = (up, fn) => { if (up || typeof window.tabFocus !== 'function') return fn(); if (KEEP.set) KEEP.set(); const f = window.tabFocus; window.tabFocus = () => { if (document.activeElement && document.activeElement !== B) document.activeElement.blur() }; try { return fn() } finally { window.tabFocus = f } };
    w('setOpen', o => function () { if (!document.querySelector('#set.on')) { set = kbUp(); KEEP.set = hold() } return o.apply(this, arguments) });
    w('setClose', o => function () { return still(set, () => o.apply(this, arguments)) });
    w('qsOpen', o => function () { if (!document.querySelector('#qs.on')) { qs = kbUp(); KEEP.set = hold() } return o.apply(this, arguments) });
    w('qsClose', o => function () { return still(qs, () => o.apply(this, arguments)) });
  }
  function cmdOpen() {
    if (!cmdEl) cmdMake(); if (!cmdEl.classList.contains('on')) { CMD.kb = kbUp(); KEEP.cmd = hold() } if (typeof menuOff === 'function') menuOff();
    CMD.v = view(); CMD.at = now(); CMD.sel = CMD.v && CMD.v.state.selection; cmdEl.classList.add('on'); const inp = cmdEl.querySelector('input'); inp.value = ''; cmdSel = 0; cmdDraw(); inp.focus(); LOG.push('cmd-open');
    const h = H(); if (h.keyboard) setTimeout(() => { if (document.activeElement === inp) h.keyboard() }, 60);   // the phone's keyboard for it, also when opened by a pull
  }
  const CMD = { v: null, at: 0, sel: null, kb: false };
  // the writing taking the focus right after the commands opened (the pull's lift on Android): the box takes it back, and the
  // writing's cursor goes back where it was
  document.addEventListener('focusin', e => {
    if (!cmdEl || !cmdEl.classList.contains('on') || now() - CMD.at > 2000 || !e.target.closest || !e.target.closest('.cm-content')) return;
    tr('focus back to the commands'); const i = cmdEl.querySelector('input'), v = CMD.v, sel = CMD.sel;
    setTimeout(() => { i.focus(); if (v && sel && !v.state.selection.eq(sel)) try { v.dispatch({ selection: sel }) } catch (x) { } }, 0);
  }, true);
  function cmdClose(back) { if (!cmdEl || !cmdEl.classList.contains('on')) return; cmdEl.classList.remove('on'); if (document.activeElement === cmdEl.querySelector('input')) document.activeElement.blur(); if (back) { if (CMD.kb && CMD.v && writing()) CMD.v.focus(); if (KEEP.cmd) KEEP.cmd() } }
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
    padSel(false); 
  }
  function clipWrite(text) { LOG.push('copy'); const h = H(); if (h.copyText) h.copyText(text); else if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => { }) ; JCTL.clip = text }
  async function padPaste(v) {
    let text = '', src = ''; const h = H();
    if (h.pasteText) try { text = await h.pasteText(); src = 'phone' } catch (x) { text = '' }
    if (!text && navigator.clipboard) try { text = await navigator.clipboard.readText(); src = 'web' } catch (x) { text = '' }   // the WebView's own read
    if (!text && JCTL.clip && !h.pasteText) { text = JCTL.clip; src = 'pad' }                                                   // no phone: what the pad copied
    LOG.push('paste:' + (text ? src : 'none'));
    if (!text) { if (B.classList.contains('jm-clip') && window.JMED) JMED.clipIn(); return }
    const r = v.state.selection.main; v.dispatch({ changes: { from: r.from, to: r.to, insert: text }, selection: { anchor: r.from + text.length }, userEvent: 'input.paste', scrollIntoView: true }); padSel(false);
  }

  /* ---------- arranging the bar: drag to order, the eye to show or not (as Obsidian's "Manage toolbar options") ---------- */
  let tbm = null;
  function tbmOpen() {
    if (!tbm) {
      tbm = document.createElement('div'); tbm.id = 'jtbm'; tbm.setAttribute('role', 'dialog'); tbm.setAttribute('aria-label', 'Arrange the bar');
      tbm.innerHTML = `<div class="box"><div class="hd"><b>The bar</b><button type="button" class="b" data-a="reset">Reset</button><button type="button" class="b ok" data-a="done">Done</button></div><div class="ls"></div></div>`;
      document.body.append(tbm);
      tbm.addEventListener('click', e => {
        if (e.target === tbm) return tbmClose(); const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.a === 'done') return tbmClose();
        if (b.dataset.a === 'reset') { TB = null; store('journal.toolbar3', null); barArrange(); tbmDraw(); return }
        const r = b.closest('.r'); if (r && b.classList.contains('eye')) { const k = r.dataset.k, off = new Set(offNow()); if (off.has(k)) off.delete(k); else off.add(k); TB = { order: order(), off: [...off] }; store('journal.toolbar3', TB); barArrange(); tbmDraw() }
      });
      // drag by the grip
      let D = null; const ls = tbm.querySelector('.ls');
      ls.addEventListener('pointerdown', e => { const g = e.target.closest('.g'); if (!g) return; e.preventDefault(); const r = g.closest('.r'); D = { r, id: e.pointerId }; r.classList.add('drag'); try { g.setPointerCapture(e.pointerId) } catch (x) { } });
      ls.addEventListener('pointermove', e => {
        if (!D || e.pointerId !== D.id) return; const rows = [...ls.children]; const y = e.clientY;
        for (const o of rows) { if (o === D.r) continue; const b = o.getBoundingClientRect(); if (y > b.top && y < b.bottom) { if (y < b.top + b.height / 2) ls.insertBefore(D.r, o); else ls.insertBefore(D.r, o.nextSibling); break } }
        const lb = ls.getBoundingClientRect(); if (y < lb.top + 30) ls.scrollTop -= 8; else if (y > lb.bottom - 30) ls.scrollTop += 8;
      });
      const end = e => { if (!D) return; D.r.classList.remove('drag'); D = null; const off = offNow(); TB = { order: [...ls.children].map(o => o.dataset.k), off }; store('journal.toolbar3', TB); barArrange() };
      ls.addEventListener('pointerup', end); ls.addEventListener('pointercancel', end);
    }
    tbmDraw(); tbm.classList.add('on'); LOG.push('tbm-open');
  }
  function tbmDraw() {
    tbm.querySelector('.ls').innerHTML = order().map(k => { const [, name, ic] = TN[k], off = isOff(k);
      return `<div class="r${off ? ' off' : ''}" data-k="${k}"><span class="g" aria-label="Drag to move">${ico('grip-vertical', 20)}</span>${ic ? ico(ic) : DOTS}<span class="n">${esc(name)}</span><button type="button" class="eye" aria-pressed="${!off}" aria-label="${off ? 'Put it on the bar' : 'Take it off the bar'}">${ico(off ? 'eye-off' : 'eye', 20)}</button></div>` }).join('');
  }
  function tbmClose() { if (tbm) tbm.classList.remove('on') }

  /* ---------- 1.21.0: sheets that come up from the bottom, as the Claude app's: a grip at the top, the finger moves them ---------- */
  // a sheet (.jsheet > .jshb) pulled down with a finger anywhere on it: it follows, and closes past a third of its height
  // or when flung; the touches are only looked at, so a tap in it stays a tap
  // (1.22.0: Settings and the menus as well, `own`: they have no way down of their own, so they are slid out first)
  function sheetDrag(el, close, own) {
    const box = own || el.querySelector('.jshb'); let t = null;
    const shut = () => { if (!own) return close(); box.style.transition = 'transform .2s cubic-bezier(.32,.72,0,1)'; box.style.transform = 'translateY(103%)'; setTimeout(() => { close(); box.style.transition = ''; box.style.transform = '' }, 190) };
    box.addEventListener('touchstart', e => { const p = e.touches[0]; t = e.touches.length === 1 && box.scrollTop <= 0 && !(e.target.matches && e.target.matches('input[type=range]')) ? { x: p.clientX, y: p.clientY, ly: p.clientY, lt: when(e), t0: when(e), v: 0, on: false } : null }, { passive: true });
    box.addEventListener('touchmove', e => {
      const p = e.touches[0]; if (!t || !p) return; const dx = p.clientX - t.x, dy = p.clientY - t.y, T = when(e);
      if (!t.on) { if (Math.hypot(dx, dy) < 9) return; if (dy <= 0 || dy < 1.2 * Math.abs(dx)) { t = null; return } t.on = true; t.y0 = p.clientY; el.classList.add('drag'); if (own) { box.style.animation = 'none'; box.style.transition = '' } }
      if (T - t.lt > 5) { t.v = .5 * t.v + .5 * (p.clientY - t.ly) / (T - t.lt); t.lt = T; t.ly = p.clientY }
      box.style.transform = `translateY(${Math.max(0, p.clientY - t.y0)}px)`;
    }, { passive: true });
    // p: where the finger was lifted (on a busy phone the moves come late, all at once or not at all)
    const end = (cancel, p, e) => { const x = t; t = null; if (!x) return; const dx = p ? p.clientX - x.x : 0, dy = p ? p.clientY - x.y : 0, flung = dy > 60 && dy > 1.2 * Math.abs(dx) && dy / Math.max(1, when(e) - x.t0) > .45;
      if (!x.on && !flung) return; el.classList.remove('drag'); SHEETAT = now(); const go = !cancel && (dy > box.offsetHeight * .33 || x.v > .45 || flung);
      if (own && go) return shut(); if (own) { box.style.transition = 'transform .2s'; setTimeout(() => { box.style.transition = '' }, 220) } box.style.transform = ''; if (go) close() };
    box.addEventListener('touchend', e => end(false, e.changedTouches && e.changedTouches[0], e), { passive: true }); box.addEventListener('touchcancel', e => end(true, null, e), { passive: true });
    box.addEventListener('click', e => { if (now() - SHEETAT < 350) { e.stopImmediatePropagation(); e.preventDefault() } }, true);   // the drag's lift is not a tap
  }
  let SHEETAT = -1e9;

  /* ---------- the tools not on the bar, in a sheet: a swipe up on the bar (it comes with the finger), or ⋯ in the top bar ---------- */
  const SHORT = { rec: 'Voice note', paste: 'Paste picture', entry: 'Today', pad: 'Cursor pad', cmd: 'Commands', h: 'Heading', b: 'Bold', i: 'Italic',
    hl: 'Highlight', ul: 'List', ol: 'Numbered', task: 'Task', link: 'Link', col: 'Day colour', in: 'Indent', out: 'Outdent', up: 'Move up', down: 'Move down',
    fold: 'Fold', zoom: 'Zoom in', undo: 'Undo', redo: 'Redo', sec: 'Colour', pic: 'Pictures', tl: 'Timeline' };
  const BIG = ['rec', 'entry', 'pad', 'kbd'];                          // the row of large ones at the top
  let moreEl = null;
  function moreItems() {
    const L = [];
    for (const k of order()) { if (!isOff(k)) continue; if (k === 'paste' && !B.classList.contains('jm-clip')) continue; if (NOTE_OFF.has(k) && !B.classList.contains('k-journal')) continue; const [, name, ic] = TN[k]; L.push({ k, name, short: SHORT[k] || name, ic }) }
    const up = kbUp() && !KBOFF; L.push({ k: 'kbd', name: up ? 'Hide the keyboard' : 'Show the keyboard', short: 'Keyboard', ic: up ? 'keyboard-off' : 'keyboard' });
    return L;
  }
  function moreMake() {
    moreEl = document.createElement('div'); moreEl.id = 'jmore'; moreEl.className = 'jsheet'; moreEl.setAttribute('role', 'dialog'); moreEl.setAttribute('aria-label', 'More tools');
    moreEl.innerHTML = '<div class="jshb"><div class="jshg"></div><div class="jmbox"></div></div>'; document.body.append(moreEl);
    const sh = moreEl.querySelector('.jshb');
    // as the bar: the finger is taken here (no tap reaches the writing, so the keyboard stays as it is); a tap runs the tool
    // as it lifts, a moving finger scrolls the sheet or pulls it down; a tap beside it closes it
    let t = null;
    moreEl.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) { t = null; return } if (e.cancelable) e.preventDefault();
      if (e.target === moreEl) { t = null; moreClose(); return }
      const p = e.touches[0]; t = { b: e.target.closest('button'), y: p.clientY, x: p.clientX, st: sh.scrollTop, moved: false };
    }, { passive: false });
    moreEl.addEventListener('touchmove', e => { const p = e.touches[0]; if (!t || !p) return; if (!t.moved && Math.hypot(p.clientX - t.x, p.clientY - t.y) > 9) t.moved = true; if (t.moved && !moreEl.classList.contains('drag')) sh.scrollTop = t.st - (p.clientY - t.y) }, { passive: true });
    moreEl.addEventListener('touchend', () => { const x = t; t = null; TOUCHED = now(); if (!x || x.moved || !x.b) return; x.b.classList.add('hit'); setTimeout(() => moreRun(x.b.dataset.k), 60) }, { passive: true });
    moreEl.addEventListener('touchcancel', () => { t = null }, { passive: true });
    moreEl.addEventListener('mousedown', e => { e.preventDefault(); if (e.target === moreEl) moreClose() });
    moreEl.addEventListener('click', e => { if (now() - TOUCHED < 700) return; const b = e.target.closest('button'); if (b) moreRun(b.dataset.k) });
    sheetDrag(moreEl, moreClose);
  }
  function moreDraw() {
    const L = moreItems(), btn = (o, c) => `<button type="button" data-k="${o.k}" class="${c || ''}" aria-label="${esc(o.name)}">${o.ic ? ico(o.ic) : DOTS}<span class="jmn">${esc(o.short)}</span></button>`;
    const big = BIG.map(k => L.find(o => o.k === k)).filter(Boolean), rest = L.filter(o => !BIG.includes(o.k));
    moreEl.querySelector('.jmbox').innerHTML = `<div class="jmt">${big.map(o => btn(o, 'big')).join('')}</div><div class="jmg4">${rest.map(o => btn(o)).join('')}</div>`
      + `<div class="jml"><button type="button" data-k="tbm" aria-label="Arrange the bar">${ico('sliders-horizontal')}<span>Arrange the bar</span></button><button type="button" data-k="set" aria-label="Settings">${ico('settings')}<span>Settings</span></button></div>`;
  }
  // Android draws the cursor's handle over everything, a sheet too: set again by the page, the cursor has none (until a tap)
  function handleOff() { const v = view(), g = getSelection(); if (v && v.hasFocus && g && g.rangeCount && g.isCollapsed) try { g.collapse(g.focusNode, g.focusOffset) } catch (x) { } }
  const moreOn = () => !!moreEl && moreEl.classList.contains('on');
  function moreReady() { handleOff(); if (!moreEl) moreMake(); if (typeof menuOff === 'function') menuOff(); moreDraw(); moreEl.querySelector('.jshb').scrollTop = 0 }
  function moreOpen() { moreReady(); void moreEl.offsetWidth; moreEl.classList.add('on'); if (more) more.setAttribute('aria-expanded', 'true'); LOG.push('more-open') }
  function moreClose() { if (!moreOn()) return; moreEl.classList.remove('on'); if (more) more.setAttribute('aria-expanded', 'false') }
  function moreToggle() { if (moreOn()) moreClose(); else moreOpen() }
  // the sheet drawn up by a finger on the bar: it follows it, and stays open past a quarter of its height, or when flung
  function moreDrag(y0) {
    moreReady(); const sh = moreEl.querySelector('.jshb'); moreEl.classList.add('drag', 'on'); const h = sh.offsetHeight; let y = y0, ly = y0, lt = now(), v = 0; tr('sheet drag');
    const put = () => { sh.style.transform = `translateY(${Math.max(0, h - (y0 - y) * 1.25)}px)`; moreEl.style.setProperty('--sa', String(Math.min(1, Math.max(0, (y0 - y) * 1.25 / h)))) }; put();
    return {
      move(Y) { y = Y; const T = now(); if (T - lt > 5) { v = .5 * v + .5 * (ly - Y) / (T - lt); ly = Y; lt = T } put() },   // (two moves in the same moment say nothing about its speed)
      end(cancel) { const open = !cancel && ((y0 - y) * 1.25 > h * .25 || (v > .3 && y0 - y > 14)); moreEl.classList.remove('drag'); sh.style.transform = ''; moreEl.style.removeProperty('--sa'); if (open) { if (more) more.setAttribute('aria-expanded', 'true'); LOG.push('more-open') } else moreEl.classList.remove('on') },
    };
  }
  function moreRun(k) { moreClose(); tr('more ' + k); if (k === 'tbm') return tbmOpen(); if (k === 'set') return setOpen(); runTool(k) }

  /* ---------- 1.21.0: the top bar is the page's first strip ----------
     User: "Make the top notes tab, disapear. Its there when you go fully up." It sits in the page that scrolls (each page
     keeps its room at the top), so it goes up with the first lines and is there again only when you are fully up. The
     journal and a note open with it just above the screen; let go with it half shown, it goes the nearer way. The canvas, a
     picture and a transcript's player do not scroll as a page: it stays there. */
  const TOPH = 48; let topHost = null, topT = 0, topY = 0, topUp = false, fingers = 0, topTch = -1e9; const topSeen = new WeakSet();
  function topPlace() {
    const t = typeof T !== 'undefined' && T.cur, tabs = document.getElementById('tabs'), main = document.getElementById('main'); if (!t || !tabs || !main) return;
    const h = t.kind === 'journal' ? document.getElementById('col') : (t.kind === 'note' || t.kind === 'clip') && t.el ? t.el : main;
    if (tabs.parentNode !== h) { h.prepend(tabs); B.classList.toggle('jtop', h !== main);
      const l = tabs.querySelector('.tlist'), on = l && l.querySelector('.tab.on'); if (on) l.scrollLeft = Math.max(0, on.offsetLeft - l.offsetLeft - (l.clientWidth - on.offsetWidth) / 2) }   // (moved, the row is at its start again)
    if (topHost !== h) { if (topHost) topHost.removeEventListener('scroll', topScroll); topHost = h === main ? null : h; if (topHost) topHost.addEventListener('scroll', topScroll, { passive: true }) }
    if (topHost && !topSeen.has(topHost)) { topSeen.add(topHost); topY = topHost.scrollTop; if (topY < TOPH) topHost.scrollTop = TOPH }
  }
  // near the top after the page was put somewhere (the opening): the strip above the screen
  function topAway(v) {
    const c = document.getElementById('col'), go = () => { if (topHost === c && c.scrollTop < TOPH) c.scrollTop = TOPH };
    v.requestMeasure({ key: 'jtop', read: () => c.scrollTop, write: go }); requestAnimationFrame(() => { go(); requestAnimationFrame(go) });
  }
  function topScroll() { const h = topHost; if (!h) return; const y = h.scrollTop; if (y !== topY) topUp = y < topY; topY = y; clearTimeout(topT); if (y > 0 && y < TOPH) topT = setTimeout(topSettle, 130) }
  // (only after a finger's scroll: where the page itself puts the writing, as at the opening, it stays)
  function topSettle() { const h = topHost; if (!h || fingers || now() - topTch > 4000) return; const y = h.scrollTop; if (y > 0 && y < TOPH) h.scrollTo({ top: topUp ? 0 : TOPH, behavior: 'smooth' }) }
  // the next or the previous open note (a sideways swipe on the bar, as Obsidian's); the page comes in from that side
  function tabStep(d) {
    if (typeof T === 'undefined' || T.list.length < 2) return; const t = T.list[T.list.indexOf(T.cur) + d]; if (!t) return;
    tr('tab ' + (d > 0 ? 'next' : 'prev')); tabAct(t, { focus: false }); const p = topHost || document.getElementById('panes');
    if (p && p.animate) p.animate([{ transform: `translateX(${d * 34}px)`, opacity: .35 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  /* ---------- Settings: the bar's arranging ---------- */
  function setHook() {
    const sd = window.setDraw; if (typeof sd !== 'function' || sd.jctl) return;
    const w = function () { const r = sd.apply(this, arguments); try { setAdd() } catch (x) { } return r }; w.jctl = true; window.setDraw = w;
  }
  function setAdd() {
    const box = document.querySelector('#set .box'); if (!box || box.querySelector('.jctlset')) return;
    const s = document.createElement('div'); s.className = 'jctlset';
    s.innerHTML = `<h3>Controls</h3><div class="row"><div class="lab">The bar</div><button type="button" class="b" data-j="tbm">Arrange</button></div>`;
    const keys = [...box.querySelectorAll('h3')].find(h => h.textContent === 'Keys'); if (keys) box.insertBefore(s, keys); else box.append(s);
    s.querySelector('[data-j=tbm]').addEventListener('click', () => { setClose(); tbmOpen() });
  }

  /* ---------- Back closes ours first ---------- */
  function backHook() {
    const prev = window.jBack;
    window.jBack = () => {
      if (moreOn()) { moreClose(); return true }
      if (tbm && tbm.classList.contains('on')) { tbmClose(); return true }
      if (cmdEl && cmdEl.classList.contains('on')) { cmdClose(true); return true }
      if (PAD.on) { padClose(false); return true }
      return prev ? prev() : false;
    };
  }

  /* ---------- the look ---------- */
  const CSS = `
:root{--padh:260px}
/* 1.23.2 (user, 2027-01-01: "I said revert it back to the original colour scheme, the new one looks weird"): every colour as in 1.21.0,
   the last one before the black of 1.22.0-1.23.0 (1.23.1's refined ones gone too; index.html's own: tools/grey_patch.py) */
body.phone{--sheet:var(--pp47,#2b2b2b);--panel:var(--pp66,#232323);--glass:color-mix(in srgb,#303030 56%,transparent)}
/* 1.22.1: the keyboard lies over the page (--kbh: how much of it, jKb): the body ends at the keyboard's top and holds what is fixed
   to the page's edges (contain), so the bar, the sheets and the menus stand on the keyboard; the writing goes on under it */
body.phone{contain:layout;height:calc(100% - var(--kbh,0px));--vvh:calc((100vh - var(--kbh,0px))/100)}body.phone.jpad{height:100%}
body.phone:not(.jpad) #col,body.phone:not(.jpad) #notes .pane:not(.trp):not(.clip){bottom:calc(-1*var(--kbh,0px));scroll-padding-bottom:var(--kbh,0px)}
/* ... and what lies over the whole page goes on under it too, so nothing bright shows while the keyboard slides */
body.phone .jsheet::before{bottom:calc(-1*var(--kbh,0px))}body.phone .jsheet .jshb{box-shadow:0 var(--kbh,0px) 0 0 var(--sheet)}
body.phone .modal,body.phone #jcmd{box-shadow:0 var(--kbh,0px) 0 0 var(--pp34,#0008)}body.phone #jtbm,body.phone #jmcapm,body.phone #scrim{box-shadow:0 var(--kbh,0px) 0 0 var(--pp46,#0009)}body.phone #jview{box-shadow:0 var(--kbh,0px) 0 0 #000}
/* the bar: floating, see-through, the writing behind it */
body.phone.k-journal #kb.kb3,body.phone.k-note #kb.kb3{display:flex;flex-direction:row;align-items:stretch;left:12px;right:12px;bottom:calc(8px + env(safe-area-inset-bottom));height:52px;padding:0;overflow:hidden;gap:0;border:0;border-radius:26px;background:var(--glass);-webkit-backdrop-filter:blur(9px) saturate(1.3);backdrop-filter:blur(9px) saturate(1.3);box-shadow:inset 0 0 0 1px var(--pp49,#ffffff12),0 2px 14px var(--pp67,#0005)}
/* 1.26.0 (user, 2027-01-02: "Instead of the bottom bar being clear, its fully invisible with the icons showing"): no glass, no blur,
   no edge, no shadow, in every theme (!important: over the themes' own bar); only the icons over the page, each with a soft halo in
   the page's own colour so that it can still be read over writing. A tap still shows where it went (button.on, :active) */
body.phone.k-journal #kb.kb3,body.phone.k-note #kb.kb3{background:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:none!important}
body.phone #kb.kb3 button svg,body.phone #kb.kb3 .kbsd{filter:drop-shadow(0 0 1.5px var(--bg)) drop-shadow(0 0 4px var(--bg))}
body.phone #kb.kb3 .kbrow{flex:1;min-width:0;display:flex;align-items:center;gap:2px;padding:0 6px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;touch-action:none;overscroll-behavior-x:contain;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 18px),transparent)}
body.phone #kb.kb3 .kbrow::-webkit-scrollbar{display:none}
body.phone #kb.kb3 button{flex:none;width:50px;min-width:0;height:46px;padding:0;margin:0;border-radius:23px;display:grid;place-items:center;color:var(--ink);background:transparent;-webkit-tap-highlight-color:transparent}
body.phone #kb.kb3 button svg{width:23px;height:23px}
body.phone #kb.kb3 button:active,body.phone #kb.kb3 button.on,body.phone #kb.kb3 button.hit{background:var(--pp4,#ffffff1c)}
body.phone #kb.kb3 button.on{color:var(--accent)}
body.phone #kb.kb3 .kbhid{display:none}
body.phone #kb.kb3 [data-k=paste]{display:none;background:color-mix(in srgb,var(--accent) 22%,transparent)}body.phone.jm-clip #kb.kb3 [data-k=paste]:not(.kbhid){display:grid}
body.phone #kb.kb3 [data-k=rec] svg{color:#ff8a8e}
.kbsd{display:inline-flex;gap:3px;height:22px;align-items:center}
.kbsd i,body.phone #kb.kb3 .kbsd i{display:block;width:7px;height:7px;margin:0;border-radius:50%;background:var(--sc)}
body.phone #kb.kb3 .kbpin{width:56px;height:auto;border-radius:0;border-left:1px solid var(--line);color:var(--muted)}
body.phone #kb.kb3.kbfew .kbrow{-webkit-mask-image:none;gap:2px;padding:0 6px}
body.phone #kb.kb3.kbfew .kbrow button{flex:1 1 0;width:auto;height:46px}
body.phone #kb.kb3.kbfew .kbrow button svg{width:24px;height:24px}
/* a sheet: up from the bottom, over a dimmed page */
.jsheet{position:fixed;inset:0;z-index:71;visibility:hidden;pointer-events:none;transition:visibility 0s .26s}   /* going down it takes no taps */
.jsheet::before{content:'';position:absolute;inset:0;background:#000;opacity:0;transition:opacity .24s;pointer-events:none}
.jsheet .jshb{position:absolute;left:0;right:0;bottom:0;max-height:calc(100% - 28px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;touch-action:none;padding:0 0 calc(12px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:var(--sheet);transform:translateY(102%);transition:transform .26s cubic-bezier(.32,.72,0,1);user-select:none;-webkit-user-select:none}
.jsheet .jshb::-webkit-scrollbar{display:none}
.jsheet.on{visibility:visible;pointer-events:auto;transition:none}.jsheet.on::before{opacity:.5}.jsheet.on .jshb{transform:none}
.jsheet.drag .jshb{transition:none}.jsheet.drag::before{transition:none;opacity:calc(.5*var(--sa,1))}
.jshg{width:36px;height:4px;margin:10px auto 14px;border-radius:2px;background:var(--pp68,#ffffff30)}
#jmore .jmt{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:0 14px 8px}
#jmore .jmt:empty{display:none}
#jmore .jmg4{display:grid;grid-template-columns:repeat(5,1fr);gap:0;padding:0 8px 6px}
#jmore button{min-width:0;padding:0;border:0;background:transparent;color:var(--ink);display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent}
#jmore .jmt button,#jmore .jmg4 button{flex-direction:column;gap:7px;height:66px;border-radius:16px}
#jmore .jmt button{height:78px;background:var(--pp15,#ffffff0c)}
#jmore button svg{width:23px;height:23px;flex:none}#jmore button:active,#jmore button.hit{background:var(--pp4,#ffffff1c)}
#jmore .jmn{max-width:100%;font:500 11px/1.15 var(--font);color:var(--muted);text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#jmore .jml{margin:2px 14px 0;border-top:1px solid var(--pp49,#ffffff12);padding-top:6px}
#jmore .jml button{justify-content:flex-start;gap:16px;width:100%;height:50px;padding:0 10px;border-radius:14px;font:500 15.5px var(--font)}#jmore .jml svg{color:var(--muted)}
/* the page goes on under the bar; only the cursor pad takes its room */
body.phone.k-journal #main,body.phone.k-note #main{padding-bottom:0}
body.phone.jpad.k-journal #main,body.phone.jpad.k-note #main{padding-bottom:calc(var(--padh) + env(safe-area-inset-bottom))}
body.phone.jpad.k-journal #kb.kb3,body.phone.jpad.k-note #kb.kb3{bottom:calc(var(--padh) + env(safe-area-inset-bottom) + 8px)}
body.phone #toast{bottom:calc(76px + env(safe-area-inset-bottom))}body.phone #jgo{bottom:calc(74px + env(safe-area-inset-bottom))}
body.phone.jpad #toast,body.phone.jpad #jgo{bottom:calc(var(--padh) + 76px)}
/* the top bar: the page's first strip (it scrolls away with it); in the page's colour, no line under it */
body.phone #tabs{height:48px;align-items:center;background:var(--bg);border:0;padding:0 4px}
body.phone.jtop #tabs{position:absolute;top:0;left:0;right:0;z-index:4}
body.phone #col,body.phone #notes .pane:not(.trp){padding-top:48px}
body.phone #col .cm-editor,body.phone #notes .pane.note .ed{min-height:100vh}
body.phone #tabs .tlist{align-items:center;gap:6px}
body.phone .tab{height:36px;border:0;border-radius:18px;background:transparent;padding:0 12px}body.phone .tab.on{background:var(--pp24,#ffffff12)}body.phone .tab:not(.pin){flex:0 0 auto;min-width:96px;max-width:46vw}body.phone .tab:not(.on) .tx{display:none}
body.phone.k-canvas #tabs .tm,body.phone.k-image #tabs .tm,body.phone.k-clip #tabs .tm,body.phone.k-audio #tabs .tm{display:none}
body.phone.k-canvas #tabs .tr,body.phone.k-image #tabs .tr{visibility:hidden}
body.phone #tabs .tb{width:48px;height:48px;margin:0;align-self:center;border-radius:10px}body.phone #tabs .tb svg{width:23px;height:23px}
body.phone #col,body.phone .pane{touch-action:pan-y;overscroll-behavior-y:none}
body.phone .ed .jmgs{touch-action:pan-x pan-y}
body.phone.jswipe #nav,body.phone.jswipe #side{will-change:transform}body.phone.jswipe #scrim{will-change:opacity}body.phone #side .smo:nth-child(-n+2){content-visibility:visible}
#jedge{position:absolute;top:0;left:0;right:0;height:40px;z-index:3;display:none;touch-action:none}body.phone.jtop.k-journal:not(.jpad) #jedge,body.phone.jtop.k-note:not(.jpad) #jedge{display:block}
body.phone #qs .qf{display:none}body.phone #toast{border-radius:22px;padding-left:18px;width:max-content;max-width:calc(100vw - 32px)}body.phone #toast button{border-radius:14px}
body.phone #jmrec{left:12px;right:12px;bottom:calc(8px + env(safe-area-inset-bottom));border:0;border-radius:26px;background:var(--pp69,#2b2b2bf2);box-shadow:inset 0 0 0 1px var(--pp49,#ffffff12),0 2px 14px var(--pp67,#0005)}
/* the panels at the sides and Settings, as calm as the page: no boxes in boxes, no lines */
body.phone #nav,body.phone #side{border:0;background:var(--panel);box-shadow:0 0 44px var(--pp36,#000d),0 var(--kbh,0px) 0 0 var(--panel)}
body.phone #nav{border-radius:0 22px 22px 0}body.phone #side{border-radius:22px 0 0 22px;overflow:hidden}
body.phone #nav .nh{border:0;height:56px;justify-content:space-between;padding:0 10px}body.phone #nav .nh button{width:46px;height:46px;border-radius:14px;color:var(--muted)}body.phone #nav .nh button svg{width:20px;height:20px}
body.phone #nav .nf{border:0;padding:6px 10px calc(8px + env(safe-area-inset-bottom))}body.phone #nav .nf button{width:46px;height:44px;border-radius:14px;color:var(--muted)}body.phone #nav .nf button svg{width:20px;height:20px}
body.phone #nav .ntree{padding:0 10px 40px}body.phone .nr{height:44px;border-radius:12px}
body.phone #side .sj .sq{height:42px;margin:12px 14px 8px;padding:0 16px;border:0;border-radius:21px;background:var(--pp70,#ffffff0f);font-size:15px}
body.phone #side .sj .sq+.scols{border:0;padding-top:4px}body.phone #side .scols{gap:12px;padding:4px 18px 8px}body.phone #side .scols:empty{display:none}body.phone #side .scols button{width:22px;height:22px;opacity:.9}
body.phone #side .cal{border:0}body.phone #side .shd{border:0;height:48px}body.phone #side .sf{border:0;padding:6px 10px calc(8px + env(safe-area-inset-bottom))}body.phone #side .sf button{min-width:42px;height:42px;border-radius:14px;display:grid;place-items:center}
body.phone #side .sh:has(+.sbls:empty){display:none}
body.phone #side .se{border-radius:12px}
body.phone #set{align-items:flex-end}body.phone #set .box{width:100vw;max-height:calc(88*var(--vvh,1vh));padding:2px 20px calc(18px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:var(--sheet);box-shadow:0 var(--kbh,0px) 0 0 var(--sheet);outline:0;animation:jmenu .24s cubic-bezier(.32,.72,0,1)}
body.phone #set .sth{background:var(--sheet);padding:14px 0 6px}body.phone #set .sth button{width:44px;height:44px;margin-right:-10px}
body.phone #set input.ft,body.phone #set select.ft{border:0;border-radius:12px;background:var(--pp70,#ffffff0f);min-height:44px}body.phone #set button.b{min-width:46px;height:42px;border:0;border-radius:12px;background:var(--pp24,#ffffff12);font-size:14px}
body.phone #set .drop{border:0;border-radius:12px;background:var(--pp29,#ffffff0a)}body.phone #set .row{border:0}
#jpull{position:fixed;left:50%;top:48px;z-index:29;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--bg3);color:var(--muted);box-shadow:0 4px 16px var(--pp30,#0009);opacity:0;transform:translate(-50%,-44px);pointer-events:none;transition:transform .18s,opacity .18s}
#jpull.on{transition:none}
#jpull .jpr{position:absolute;inset:0;width:44px;height:44px;transform:rotate(-90deg)}
#jpull .jprb{fill:none;stroke:var(--pp16,#ffffff14);stroke-width:3}
#jpull .jprf{fill:none;stroke:var(--accent);stroke-width:3;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:100}
#jpull.full{color:var(--accent)}#jpull.full .ji{transform:scale(1.12)}#jpull.go{opacity:0;transform:translate(-50%,10px) scale(1.2)}
#jcmd{position:fixed;inset:0;z-index:92;display:none;background:var(--pp34,#0008)}
#jcmd.on{display:block}
#jcmd .jcbox{position:absolute;left:8px;right:8px;top:8px;max-height:calc(100% - 16px);display:flex;flex-direction:column;border-radius:14px;background:var(--bg3);box-shadow:0 0 0 1px var(--pp35,#474747),0 24px 60px var(--pp36,#000d);overflow:hidden}
#jcmd .jcin{flex:none;display:flex;align-items:center;gap:8px;padding:0 4px 0 14px;border-bottom:1px solid var(--line);color:var(--muted)}
#jcmd input{flex:1;min-width:0;height:54px;border:0;background:transparent;color:var(--ink);font:16px var(--font);outline:0}
#jcmd .jcx{flex:none;width:48px;height:48px;border:0;border-radius:10px;background:transparent;color:var(--muted);display:grid;place-items:center}
#jcmd .jcl{overflow-y:auto;overscroll-behavior:contain;padding:4px}
#jcmd .jci{display:flex;align-items:center;gap:14px;width:100%;min-height:50px;padding:0 12px;border:0;border-radius:10px;background:transparent;color:var(--ink);font:15px var(--font);text-align:left}
#jcmd .jci svg{flex:none;color:var(--muted)}#jcmd .jci .kbsd{flex:none;width:22px;justify-content:center}
#jcmd .jci .jcn{flex:1;min-width:0}
#jcmd .jci.on{background:var(--pp24,#ffffff12)}#jcmd .jci:active{background:var(--pp4,#ffffff1c)}
#jcmd .jce{padding:18px 14px;color:var(--muted);font:14px var(--font)}
#jpad{position:fixed;left:0;right:0;bottom:0;z-index:31;height:calc(var(--padh) + env(safe-area-inset-bottom));display:none;grid-template-columns:repeat(5,1fr);grid-auto-rows:1fr;gap:6px;padding:8px 8px calc(8px + env(safe-area-inset-bottom));box-sizing:border-box;background:var(--bg2);border-top:1px solid var(--line);touch-action:none;user-select:none;-webkit-user-select:none}
body.phone.jpad.k-journal #jpad,body.phone.jpad.k-note #jpad{display:grid}
#jpad button{min-width:0;border:0;border-radius:12px;background:var(--pp15,#ffffff0c);color:var(--ink);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font:600 11px/1.1 var(--font);padding:0;-webkit-tap-highlight-color:transparent}
#jpad button span{color:var(--muted);white-space:nowrap}
#jpad button.ar{background:var(--pp71,#ffffff17)}
#jpad button.down,#jpad button:active{background:var(--pp72,#ffffff2a)}
#jpad button.on{background:var(--accent);color:var(--pp73,#141414)}#jpad button.on span{color:var(--pp73,#141414)}
#jtbm{position:fixed;inset:0;z-index:92;display:none;background:var(--pp46,#0009);align-items:flex-end;justify-content:center}
#jtbm.on{display:flex}
#jtbm .box{width:100%;max-height:86%;display:flex;flex-direction:column;border-radius:16px 16px 0 0;background:var(--bg3);box-shadow:0 -10px 40px var(--pp25,#000a);padding-bottom:env(safe-area-inset-bottom)}
#jtbm .hd{display:flex;align-items:center;gap:8px;padding:12px 12px 10px 18px;border-bottom:1px solid var(--line)}#jtbm .hd b{flex:1;font:600 16px var(--font);color:var(--ink)}
#jtbm .b{height:40px;padding:0 14px;border:0;border-radius:10px;background:var(--pp24,#ffffff12);color:var(--ink);font:600 14px var(--font)}#jtbm .b.ok{background:var(--accent);color:var(--pp73,#141414)}
#jtbm .ls{overflow-y:auto;padding:4px 6px}
#jtbm .r{display:flex;align-items:center;gap:12px;height:52px;padding:0 4px;border-radius:10px;color:var(--ink);font:15px var(--font)}
#jtbm .r .n{flex:1;min-width:0}#jtbm .r.off{color:var(--faint)}
#jtbm .r .g{width:40px;height:48px;display:grid;place-items:center;color:var(--faint);touch-action:none;cursor:grab}
#jtbm .r.drag{background:var(--pp16,#ffffff14);box-shadow:0 4px 14px var(--pp27,#0008)}
#jtbm .r .eye{width:48px;height:48px;border:0;border-radius:10px;background:transparent;color:var(--muted);display:grid;place-items:center}
#jtbm p{margin:0;padding:10px 18px 14px;font:13px/1.4 var(--font);color:var(--muted)}
`;

  function init() {
    if (!(typeof PHONE !== 'undefined' && PHONE) || init.done) return; init.done = true;
    const st = document.createElement('style'); st.id = 'jctl-css'; st.textContent = CSS; document.head.append(st);
    barBuild();
    { const h = H(); if (h.kbNow) { const k = h.kbNow(); if (k > 0) kbLay(k); const again = () => { const k = h.kbNow(); if (k >= 0) window.jKb(k, 0) }; requestAnimationFrame(again); setTimeout(again, 1500); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(again, 900) }) } }   // opened with the keyboard up
    const tl = document.querySelector('#tabs .tl'), tc = document.querySelector('#tabs .tr');   // (not `tr`: that is the gestures' log, called below)
    if (tl) tl.innerHTML = ico('panel-left'); if (tc) tc.innerHTML = ico('calendar');
    addEventListener('resize', onResize); if (window.visualViewport) visualViewport.addEventListener('resize', onResize); requestAnimationFrame(onResize);   // 1.17.0: measured with the first frame, not during the opening
    document.addEventListener('touchstart', onStart, { passive: true, capture: true });
    document.addEventListener('touchmove', onMove, { passive: true, capture: true });
    document.addEventListener('touchend', onEnd, { passive: false, capture: true });
    document.addEventListener('contextmenu', () => { if (G.k === 'wait') { tr('held'); G.k = 'done' } }, true);   // the finger lay on a word: it selects now
    edgeMake(); { const m = document.getElementById('menu'), st = document.getElementById('set'), sb = st && st.querySelector('.box'); if (m) sheetDrag(m, menuOff, m); if (sb) sheetDrag(st, () => setClose(), sb) }
    document.addEventListener('touchcancel', e => { tr('cancel ' + G.k); G.te = when(e); if (G.k === 'drawer') gEnd(true); else if (G.k === 'pull') gEnd(false); G.k = null }, { passive: true, capture: true });
    panelsWatch(); setHook(); backHook(); quietClose(); menuKeep();
    { const sd = window.sideDraw; if (typeof sd === 'function') window.sideDraw = function () { const r = sd.apply(this, arguments); if (!B.classList.contains('noside')) FILL = fillKey(); return r } }   // what the panel holds now, whoever drew it
    for (const ev of ['touchend', 'touchcancel', 'input']) document.addEventListener(ev, fillSoon, { passive: true, capture: true }); fillSoon();
    // the top bar goes with the page in view
    const ta = window.tabAct; window.tabAct = function () { const r = ta.apply(this, arguments); try { topPlace() } catch (x) { console.warn('top bar', x) } return r }; topPlace();
    for (const ev of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(ev, e => { fingers = e.touches.length; topTch = now(); if (e.type === 'touchstart' && fingers === 1) DOWN = { t: topTch, f: hold() }; if (!fingers && topY > 0 && topY < TOPH) { clearTimeout(topT); topT = setTimeout(topSettle, 130) } }, { passive: true, capture: true });
    // leaving the journal or a note for a page with no writing: the pad closes
    new MutationObserver(() => { if (PAD.on && !writing()) padClose(false) }).observe(B, { attributes: true, attributeFilter: ['class'] });
  }
  return { init, LOG, TR, sideFresh, kbUp, kbLow, seenH, handleOff, hold, barRoom, sheetDrag, topAway, topPlace, moreOpen, moreClose, tabStep, cmdOpen, cmdClose, padOpen, padClose, tbmOpen, runTool, commands, get pad() { return PAD.on }, clip: '' };
})();
