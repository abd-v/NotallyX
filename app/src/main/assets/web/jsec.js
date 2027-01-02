// Journal: colour sections, opening where you go on typing, and (on the phone) a tidy day. PC 1.5.0, phone 1.11.0;
// blocks and the day's section chips: PC 1.6.0, phone 1.12.0.
// The same file in the PC page and the Android page (app/src/main/assets/web/jsec.js), loaded after cm.js and before the
// page's own script, which calls it at a few places (JSEC.init, deco, shown, ext, opened, shown…).
//
// User, 2026-12-24: "subsections in my specific date section, these sections are indicated by colours ... a whole system,
// where for example I can view just them in the form of outline in the right ... for example there's a colour section for
// writing about health and gym stuff like that, and another about other things like studying", "when I open it, it
// instantly puts me where I can continue typing, the cursor is put there and all", and on the phone "a better system for
// going down paragraphs in a date section ... hide them, or a way to easily scroll down", "compatible with the colour sections".
// Later the same day: "The colour sections are more like the date sections, like text blocks", "Make them more accessible too
// they are a vital feature": each section is drawn as a block in its colour that you write inside (as a day is a box on the
// phone), and the day you are in ends with a row of its kinds (a tap goes on with that kind in the day, or begins it).
//
// A section is one line in a day's entry, its colour then its name:   ### {g} Health & gym
// It runs to the next section or to the end of the entry. Its name is its kind: every day's "Health & gym" is the same
// kind, and the kinds (their names, their colours) are read from the journal itself, so they sync with it and read well in
// any Markdown app. Alt+S (the phone: the Section button), or a chip at the end of the day, starts one in the day, or goes
// on with the day's one of that kind.
// The right section lists each day's sections under it; a kind's chip there shows only that kind, everywhere.
// Folding (a section, or the earlier paragraphs of a long day on the phone) only changes what is shown, never the text.
// Phone 1.21.0 (user, 2026-12-30: "Remove the coloured sections title and bullet point thing. Remove the colored list in the
// bottom", "the clean empty backgrounds make the text the focal point", "Add more colours", "Remove all tips and hints"): on
// the phone a section is only its colour behind the writing (its name stays in the text and in the right panel), the writing
// in no section has no block, there is no row of kinds under the day, and the colour button opens a sheet of colours: a tap
// and you write in it. The PC keeps its names and its row; both have the 18 colours.
'use strict';
const JSEC = window.JSEC = (() => {
  const { Decoration, WidgetType, EditorView, Prec, keymap, Transaction } = CM;
  const SECRE = /^### \{([a-z])\}(?:[ \t]+(.*?))?[ \t]*$/;
  const isSec = t => t.length > 6 && t.charCodeAt(4) === 123 && t.startsWith('### {') && SECRE.test(t);
  const keyOf = n => String(n || '').trim().replace(/\s+/g, ' ').toLowerCase();
  // PC 1.13.0 / phone 1.23.0: a day's timelines (jtl.js) are lines right under its date, parts of the day as the date is: the
  // cursor goes round them, typing never changes them, and the day's writing (its block, its folds) begins after them
  const isTL = t => t.charCodeAt(0) === 0x25F7 && !!(window.JTL && JTL.parse(t));
  const tlRow = (D, n) => !!(window.JTL && n >= 1 && n <= D.lines && JTL.isRow(D, n));
  const bodyA = (D, hl) => { let a = hl + 1; while (a <= D.lines && isTL(D.line(a).text)) a++; return a };
  const NEWC = ['g', 'b', 'o', 'p', 'c', 'y', 'k', 'r', 'n', 't', 'd', 'v', 'l', 'i', 'h', 's', 'm', 'a'];          // colours offered to a new kind, in this order
  const TIDY_AT = 6, TIDY_KEEP = 3;                                      // a part longer than 6 paragraphs shows its last 3
  const AWAY_MS = 15 * 60e3, RECENT_MS = 3 * 3600e3;
  const S = { filter: null, cache: null, tidy: new Map(), reveal: new Set(), lastw: null, peers: new Map(), frontAt: 0,
    frontRec: null, moved: true, pending: false, awayAt: 0, quietTill: 0, pick: null, inited: false, booted: false };
  try { S.lastw = JSON.parse(localStorage.getItem('journal.lastw') || 'null') } catch (x) { }
  const tpad = t => (t || '').padStart(5, '0');
  const hasFold = () => typeof foldedRanges === 'function';

  /* ---------- the sections, read from the text ---------- */
  // 1.19.0, user 2026-12-30: "coloured sections are very stupidly designed, why can't do line breaks and things like that ...
  // its better you make them like sections and the date section as some clean group". A section is now everything from its
  // line to the next section (or the end of its day), blank lines and the line being written included, as a day is: Enter,
  // a blank line or a new paragraph stays inside its block, at its inset. Only the blank line that parts the day from the
  // next one (or the journal's own last empty line) is not drawn as the section's.
  function secLast(D, s) {
    let n = s.last;
    if (n > s.line + 1 && !D.line(n).text.trim() && (n === D.lines || D.line(n + 1).text.startsWith('## '))) n--;
    return n > s.line ? n : (s.last > s.line ? s.line + 1 : s.line);
  }
  // for a document: its entries, each entry's sections, and the kinds (first used first, so their numbers stay)
  function parse(D, E) {
    if (S.cache && S.cache.D === D) return S.cache;
    E = E || entries(D);
    const all = [], byE = new Map(), kinds = new Map(), byDate = new Map(), found = new Map();
    // the section lines, found in the text at once (quicker than line by line), each put in its entry
    const text = D.toString(), re = /^### \{([a-z])\}(?:[ \t]+(.*?))?[ \t]*$/gm;
    for (let m; (m = re.exec(text));) {
      const at = m.index; let lo = 0, hi = E.length - 1, e = null;
      while (lo <= hi) { const k = (lo + hi) >> 1; if (E[k].from <= at) { e = E[k]; lo = k + 1 } else hi = k - 1 }
      if (!e || at <= e.hto || at > e.to) continue;
      const c = COL[m[1]] ? m[1] : '', raw = (m[2] || '').trim(), name = raw || (c ? COL[c] : 'Section'), L = D.lineAt(at);
      if (!found.has(e.from)) found.set(e.from, []);
      found.get(e.from).push({ e, line: L.number, from: L.from, hto: L.to, c, raw, name, key: keyOf(name), pre: m[2] ? m[0].indexOf(m[2]) : L.length, tl: raw.charCodeAt(0) === 0x25F7 && !!(window.JTL && JTL.isLog(raw)) });
    }
    for (const e of E) {
      const list = found.get(e.from) || [];
      list.forEach((s, i) => { const nx = list[i + 1]; s.to = nx ? nx.from - 1 : e.to; s.idx = i; s.last = D.lineAt(Math.max(s.hto, s.to)).number;
        s.lastT = secLast(D, s) });
      byE.set(e.from, list); all.push(...list);
      if (list.length) { if (!byDate.has(e.date)) byDate.set(e.date, []); byDate.get(e.date).push(...list) }
    }
    // the kinds: the name and colour of their latest use; numbered by their first use (oldest first)
    const order = [...all].sort((x, y) => x.e.date.localeCompare(y.e.date) || tpad(x.e.time).localeCompare(tpad(y.e.time)) || x.from - y.from);
    for (const s of order) {
      let k = kinds.get(s.key); if (!k) { k = { key: s.key, name: s.name, c: s.c, n: 0, days: new Set(), first: s.e.date, last: '' }; kinds.set(s.key, k) }
      k.n++; k.days.add(s.e.date); if (s.e.date >= k.last) { k.last = s.e.date; k.name = s.name; if (s.c) k.c = s.c }
    }
    S.cache = { D, E, all, byE, kinds, byDate };
    return S.cache;
  }
  // 1.15.0: the sections of a changed text worked out from the last ones when no date or section line was touched (a key
  // typed: the sections after it moved, the one typed in measured again), instead of reading the whole journal on every key.
  // The page calls it from its decorations' update, after its own entries (entriesNext), with the transaction.
  function next(tr) {
    const P = S.cache, D0 = tr.startState.doc, D = tr.state.doc; if (!P || P.D !== D0 || !tr.docChanged) return;
    let ok = true, a = Infinity, b = -1;
    const bad = t => t.startsWith('## ') || isSec(t);
    tr.changes.iterChangedRanges((fA, tA, fB, tB) => {
      if (!ok) return; a = Math.min(a, fA); b = Math.max(b, tA);
      for (let n = D0.lineAt(fA).number, z = D0.lineAt(tA).number; n <= z; n++) if (bad(D0.line(n).text)) { ok = false; return }
      for (let n = D.lineAt(fB).number, z = D.lineAt(tB).number; n <= z; n++) if (bad(D.line(n).text)) { ok = false; return }
    });
    if (!ok) return;
    const E = entries(D); if (E.length !== P.E.length) return;
    const d = D.length - D0.length, dl = D.lines - D0.lines, em = new Map(P.E.map((e, i) => [e, E[i]]));
    const all = [], byE = new Map(), byDate = new Map(), was = new Map();
    for (const s0 of P.all) {
      const e = em.get(s0.e); if (!e) return;
      let n;
      if (s0.to < a) n = { ...s0, e };                                                          // before the change
      else if (s0.from > b) n = { ...s0, e, from: s0.from + d, hto: s0.hto + d, to: s0.to + d, line: s0.line + dl, last: s0.last + dl, lastT: s0.lastT + dl };
      else if (s0.hto < a && b <= s0.to) {                                                      // typed in this one
        n = { ...s0, e, to: s0.to + d }; n.last = D.lineAt(Math.max(n.hto, n.to)).number;
        n.lastT = secLast(D, n);
      } else return;                                                                             // anything else: read again
      all.push(n); was.set(s0, n);
    }
    const ix = new Map(P.E.map((e, i) => [e.from, i]));
    for (const [f0, l0] of P.byE) { const e = E[ix.get(f0)]; if (!e) return; byE.set(e.from, l0.map(x => was.get(x))) }
    for (const [dt, l0] of P.byDate) byDate.set(dt, l0.map(x => was.get(x)));
    S.cache = { D, E, all, byE, kinds: P.kinds, byDate };
  }
  const kindList = D => [...parse(D).kinds.values()];
  const secsOf = (D, e) => parse(D).byE.get(e.from) || [];
  // the entry a place is in (the cached read, halved down to it)
  function entryIn(D, pos) { const E = parse(D).E; let lo = 0, hi = E.length - 1, r = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (E[m].from <= pos) { r = E[m]; lo = m + 1 } else hi = m - 1 } return r }
  const sectionAt = (D, pos) => { const e = entryIn(D, pos); if (!e) return null; let r = null; for (const s of secsOf(D, e)) if (s.from <= pos) r = s; return r };
  // a day's entries (those of one date, one after the other)
  function groups(E) { const G = []; let g = null; for (const e of E) { if (g && g.date === e.date) { g.list.push(e); g.to = e.to } else { g = { date: e.date, from: e.from, to: e.to, list: [e] }; G.push(g) } } return G }
  // the words of a section, and its first words (for the outline)
  function about(D, s) {
    if (s._a) return s._a;
    const body = s.to > s.hto ? D.sliceString(s.hto + 1, s.to) : '';
    const words = (body.match(/[\p{L}\p{N}'’]+/gu) || []).length;
    const first = (body.split('\n').map(x => x.replace(/^\s*(?:[-*+]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+|>\s*|#{1,6}\s+)/, '').replace(/[*=_~`$\[\]]/g, '').trim()).find(Boolean) || '');
    return (s._a = { words, first });
  }
  // the end of a section's writing: where you go on in it
  function endOf(D, s) {
    for (let n = s.last; n > s.line; n--) { const L = D.line(n); if (L.text.trim()) return { pos: L.to, line: n } }
    return { pos: s.hto, line: s.line, empty: true };
  }
  // the end of an entry's writing (its last line with words that is not a heading)
  function entryEnd(D, e) {
    const b = D.lineAt(Math.min(e.to, D.length)).number, h = D.lineAt(e.hto).number;
    for (let n = b; n > h; n--) { const L = D.line(n); if (L.text.trim() && !HEAD.test(L.text) && !isTL(L.text)) return L.to }
    return null;
  }

  /* ---------- drawing ---------- */
  const CHEV = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>';
  // the start of a section's line (### {g} ), drawn as its colour: a fold arrow and a dot (its name stays text you can edit)
  class Head extends WidgetType {
    constructor(o) { super(); this.o = o; this.s = JSON.stringify(o) }
    eq(x) { return x.s === this.s }
    toDOM(view) {
      const o = this.o, e = document.createElement('span'); e.className = 'jsec-h'; e.style.setProperty('--sc', o.c ? cvar(o.c) : 'var(--muted)');
      // 1.21.0, the phone: no dot and no name, only the space above the writing (its name for a screen reader)
      if (PHONE) { e.setAttribute('role', 'img'); e.setAttribute('aria-label', o.name); return e }
      e.innerHTML = `<b class="jsf${o.f ? ' on' : ''}" title="${o.f ? 'Show it' : 'Fold it away (only what is shown changes)'}">${CHEV}</b><i class="jsdot" title="${esc(o.name)}: a click for more"></i>${o.raw ? '' : `<span class="jsnm">${esc(o.name)}</span>`}`;
      e.addEventListener('mousedown', ev => {
        ev.preventDefault(); ev.stopPropagation();
        const pos = view.posAtDOM(e), L = view.state.doc.lineAt(pos);
        if (ev.target.closest('.jsf')) { foldSec(view, L.from); return }
        const s = sectionAt(view.state.doc, L.from); if (!s) return; const r = e.querySelector('.jsdot').getBoundingClientRect(); kindMenu(s, r.left, r.bottom + 4);
      });
      return e;
    }
    ignoreEvent() { return true }
  }
  // a block standing in for what is not shown: the earlier paragraphs of a long part (a tap shows them), or, with one kind
  // shown, the rest of a day
  class Bar extends WidgetType {
    constructor(o) { super(); this.o = o; this.s = JSON.stringify(o); this.k = 'fold' }
    eq(x) { return x.s === this.s }
    toDOM() {
      const o = this.o, e = document.createElement('div');
      if (o.t === 'tidy') {
        e.className = 'jtidy'; if (o.c) e.style.setProperty('--sc', cvar(o.c));
        const n = `${o.n} earlier paragraph${o.n === 1 ? '' : 's'}`;
        if (PHONE) { e.setAttribute('role', 'button'); e.setAttribute('aria-label', n + ': show them'); e.innerHTML = `<div class="jtidyi"><b></b><span>${o.n}</span><b></b></div>` }
        else e.innerHTML = `<div class="jtidyi"><span>⋯ ${n}</span><small>click to show</small></div>`;
        e.addEventListener('mousedown', ev => { ev.preventDefault(); ev.stopPropagation(); S.reveal.add(o.p); redraw() });
      } else {
        e.className = 'jsoth'; e.textContent = PHONE ? '⋯' : o.n ? `⋯ ${o.n} word${o.n === 1 ? '' : 's'} of other writing` : '⋯';
        e.title = 'Not shown: only one kind of section is · a click shows everything';
        e.addEventListener('mousedown', ev => { ev.preventDefault(); ev.stopPropagation(); setFilter(null) });
      }
      return e;
    }
    ignoreEvent() { return true }
  }
  const isFoldedAt = (st, pos) => { if (!hasFold()) return false; let f = false; foldedRanges(st).between(pos, pos, a => { if (a === pos) f = true }); return f };
  const foldTouch = (st, a, b) => { if (!hasFold()) return false; let f = false; foldedRanges(st).between(a, b, () => { f = true }); return f };
  // a paragraph, for the tidy day: a line with words; pictures and videos one after the other (a group) count as one
  const EMBL = /^!\[(?:[^\]\\\n]|\\.)*\]\([^)\s]+(?:[ \t]+"(?:[^"\\\n]|\\.)*")?\)[ \t]*$/;   // a picture's line (with a title and description too)
  const isPara = (D, n) => { const t = D.line(n).text; return !!t.trim() && !(n > 1 && EMBL.test(t) && EMBL.test(D.line(n - 1).text)) };
  const wordsIn = (D, a, b) => (D.sliceString(a, b).match(/[\p{L}\p{N}'’]+/gu) || []).length;

  // 1.20.0 (user, 2026-12-30: "you didnt implement the visuals for the colored sections and date section"): the writing of
  // an entry that is in no section (before its first section, or all of it in a day without sections) is a block of its own,
  // as each section is, so a day is its date with its blocks under it. Its lines: from the line after the date to the line
  // before the first section (if anything is written there), or to the end of the day without the blank line that parts it
  // from the next one; a day with nothing written yet has its one empty line to write on.
  function leadOf(D, e) {
    const list = parse(D).byE.get(e.from) || [], hl = D.lineAt(e.hto).number, lastL = D.lineAt(Math.min(e.to, D.length)).number, a = bodyA(D, hl);
    if (a > D.lines || a > lastL) return null;
    if (list.length) { const z = list[0].line - 1; for (let n = a; n <= z; n++) if (D.line(n).text.trim()) return { a, z }; return null }
    let z = lastL; if (z > a && !D.line(z).text.trim() && (z === D.lines || D.line(z + 1).text.startsWith('## '))) z--;
    return { a, z };
  }
  const firstE = (E, pos) => { let lo = 0, hi = E.length; while (lo < hi) { const m = (lo + hi) >> 1; if (E[m].to < pos) lo = m + 1; else hi = m } return lo };
  // each section's look (its line as a dot and its name, its writing with a bar in its colour), for what is on screen
  // only, so that typing stays as quick in a long journal as before
  const lineDeco = new Map();
  const lineOf = (cls, sc) => { const k = cls + sc; let d = lineDeco.get(k); if (!d) { d = Decoration.line({ class: cls, attributes: { style: sc } }); lineDeco.set(k, d) } return d };
  const MK = Decoration.mark({ class: 'we-mk' }), TT = Decoration.mark({ class: 'jtt' }), TTW = Decoration.mark({ class: 'jtt jttw' });   // (phone 1.27.0: a timeline section's times, jtl.js)
  function look(v) {
    const st = v.state, D = st.doc; if (!st.facet(MAINF)) return Decoration.none;
    const P = parse(D), A = P.all, E = P.E || [];
    const out = [];
    for (const { from, to } of v.visibleRanges) {
      for (let i = firstE(E, from); i < E.length && E[i].from <= to; i++) {
        // the blank line that parts this day from the one before it (a part of its date, see spans) takes no room: the
        // day before ends at its last block (and the sections row), and the date's own space parts the two
        const e = E[i]; if (e.line > 2 && e.from >= from && !D.line(e.line - 1).text.trim() && !(D.line(e.line - 2).text.startsWith('## ') || isSec(D.line(e.line - 2).text) || tlRow(D, e.line - 2))) out.push(lineOf('jsep', '').range(D.line(e.line - 1).from));
        const L = leadOf(D, e); if (!L) continue;
        const a = Math.max(L.a, D.lineAt(Math.max(from, D.line(L.a).from)).number), b = Math.min(L.z, D.lineAt(Math.min(to, D.length)).number);
        for (let n = a; n <= b; n++) out.push(lineOf('jnb' + (n === L.a ? ' jnbs' : '') + (n === L.z ? ' jnbe' : ''), '').range(D.line(n).from));
      }
      // the first section that reaches into this range
      let lo = 0, hi = A.length; while (lo < hi) { const m = (lo + hi) >> 1; if (A[m].to < from) lo = m + 1; else hi = m }
      for (let i = lo; i < A.length && A[i].from <= to; i++) {
        const s = A[i], sc = `--sc:${s.c ? cvar(s.c) : 'var(--muted)'}`, hl = D.lineAt(s.e.hto).number, w = s.c === 'w' && !PHONE ? ' jsw' : '';   // (phone 1.26.0: its writing the theme's own, see the look)
        if (s.from >= from && s.from <= to && s.tl) {
          // phone 1.27.0: a timeline section's line is drawn as its timeline, a dot for each of its times (jtl.js)
          out.push(lineOf('jsh jsht' + w + (s.idx === 0 && s.line === hl + 1 ? ' jsh1' : ''), sc).range(s.from));
          if (s.hto > s.from) out.push(Decoration.replace({ widget: JTL.logHead(D, s) }).range(s.from, s.hto));
        } else if (s.from >= from && s.from <= to) {
          // 1.19.0 (user: "The obsidian ## behavior and stuff like that is unnecessary and annoying"): the section's line is
          // a part of the journal, never its text: its dot and name are drawn in its place, and the cursor goes round it
          out.push(lineOf('jsh' + w + (s.idx === 0 && s.line === hl + 1 ? ' jsh1' : '') + (PHONE && isFoldedAt(st, s.hto) ? ' jshf' : ''), sc).range(s.from));
          if (s.hto > s.from) out.push(Decoration.replace({ widget: new Head({ c: s.c, name: s.name, raw: false, f: isFoldedAt(st, s.hto) }) }).range(s.from, s.hto));
        }
        const a = Math.max(s.line + 1, D.lineAt(Math.max(from, s.from)).number), b = Math.min(s.lastT, D.lineAt(Math.min(to, D.length)).number);
        for (let n = a; n <= b; n++) {
          const Ln = D.line(n); out.push(lineOf('jsb' + w + (n === s.lastT ? ' jsbe' : ''), sc).range(Ln.from));
          if (s.tl) { const m = JTL.stampOf(Ln.text); if (m) out.push((s.c === 'w' ? TTW : TT).range(Ln.from, Ln.from + m.len)) }
        }
      }
    }
    try { return Decoration.set(out, true) } catch (x) { console.warn('sections look', x); return Decoration.none }
  }
  const lookPlugin = CM.ViewPlugin.fromClass(class {
    constructor(v) { this.d = look(v) }
    update(u) { if (u.docChanged || u.viewportChanged || u.transactions.some(tr => tr.effects.length)) this.d = look(u.view) }
  }, { decorations: p => p.d });
  // 1.20.0: CodeMirror measures a line's height when it draws the line, not when only its look changes (a date's or a
  // section's line given its look a moment later, a style that comes in late), so it took each day's date for shorter than it
  // is drawn (by 26 px in a test, since 1.19.0): a tap near a line's bottom could go to the line under it, and a jump to a
  // place landed off by that much for each day above it. Whenever the drawn writing is not as tall as CodeMirror reckons,
  // it measures the lines again (at most three times in a row, so a difference it can't settle never keeps it busy)
  const heightPlugin = CM.ViewPlugin.fromClass(class {
    constructor(v) { this.n = 0; this.check(v) }
    update(u) { if (u.docChanged || u.viewportChanged) this.n = 0; if (u.docChanged || u.viewportChanged || u.heightChanged || u.geometryChanged || u.transactions.length) this.check(u.view) }
    check(v) {
      v.requestMeasure({ key: this, read: v => v.contentDOM.getBoundingClientRect().height - v.contentHeight,
        write: (d, v) => { if (Math.abs(d) < 1.5) { this.n = 0; return } if (this.n++ > 2 || !v.viewState) return; v.viewState.mustMeasureContent = true; v.requestMeasure() } });
    }
  });

  /* ---------- 1.19.0: a day's date and a section's line are parts of the journal, not text you write in ----------
     User, 2026-12-30: "The obsidian ## behavior and stuff like that is unnecessary and annoying. Make the date an internal
     element". They stay in Journal.md as they were (## 2026-12-30, ### {g} Health & gym: the other device, the sync and any
     Markdown app read them as before), but in the editor each is one piece: the cursor goes round it (with the blank line
     that parts a day from the one before it), it is always drawn as the date or the section's name, and typing or
     Backspace / Delete next to it never changes it. Taking a whole day or section out is still possible by selecting
     across it; renaming and colours are in the section's menu, as before. */
  const ATOM = Decoration.mark({ class: 'jatom' }), SPANS = new WeakMap();
  function spans(D) {
    let r = SPANS.get(D); if (r) return r;
    const list = [], blank = n => !D.line(n).text.trim(), head = n => { const t = D.line(n).text; return t.startsWith('## ') || isSec(t) || tlRow(D, n) };
    for (const e of entries(D)) {
      // the blank line before a day parts it from the day before, unless it is the only line that day (or its last section)
      // has to write in
      const L = D.line(e.line), a = e.line > 2 && blank(e.line - 1) && !head(e.line - 2) ? D.line(e.line - 1).from - 1 : L.from - 1;
      list.push([Math.max(0, a), Math.min(D.length, L.to + 1)]);
      const tl = window.JTL ? JTL.rowsOf(D, e) : []; if (tl.length) list.push([Math.max(0, tl[0].from - 1), Math.min(D.length, tl[tl.length - 1].to + 1)]);
    }
    for (const x of parse(D).all) { const L = D.line(x.line); list.push([Math.max(0, L.from - 1), Math.min(D.length, L.to + 1)]) }
    list.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    r = { list, set: Decoration.set(list.filter(([a, b]) => b > a).map(([a, b]) => ATOM.range(a, b)), true) };
    SPANS.set(D, r); return r;
  }
  // a key typed (or Enter, Backspace, Delete, the keyboard's own writing) that would change a date's or a section's line, or
  // join it to the line before or after it, is not made. What changed is judged by its result (the date and section lines
  // around it are the same, each a whole line), since the browser can report one key as a wider change. Pasting, dropping,
  // and typing over a selection are left as they are: those are meant (a whole day or section taken out, or put in).
  const DATE = /^## \d{4}-\d{2}-\d{2}/;
  function headsNear(D, a, b) {
    const out = [], la = D.lineAt(a).number, lb = D.lineAt(b).number;
    for (let n = Math.max(1, la - 1); n <= Math.min(D.lines, lb + 1); n++) { const t = D.line(n).text; if (DATE.test(t) || isSec(t) || tlRow(D, n)) out.push(t) }
    return out.join('\n');
  }
  function guard(tr) {
    if (!tr.docChanged || !tr.startState.facet(MAINF)) return tr;
    const typed = (tr.isUserEvent('input') && !tr.isUserEvent('input.paste') && !tr.isUserEvent('input.drop')) || tr.isUserEvent('delete');
    if (!typed || tr.startState.selection.ranges.some(r => !r.empty)) return tr;
    const D0 = tr.startState.doc, D1 = tr.newDoc; let bad = false;
    tr.changes.iterChangedRanges((fa, ta, fb, tb) => { if (!bad && headsNear(D0, fa, ta) !== headsNear(D1, fb, tb)) bad = true });
    if (!bad) return tr;
    // Backspace at the start of a section that has nothing written in it yet: that section's name goes (a section begun
    // by mistake is taken back the way a typed word is); with words in it, nothing happens
    if (tr.isUserEvent('delete.backward') && tr.startState.selection.ranges.length === 1) {
      const h = tr.startState.selection.main.head, L = D0.lineAt(h), pv = L.number > 1 ? D0.line(L.number - 1) : null;
      if (pv && h === L.from && isSec(pv.text)) {
        let empty = true;
        for (let n = L.number; n <= D0.lines; n++) { const t = D0.line(n).text; if (t.startsWith('## ') || isSec(t)) break; if (t.trim()) { empty = false; break } }
        if (empty) return { changes: { from: Math.max(0, pv.from - 1), to: pv.to }, selection: { anchor: Math.max(0, pv.from - 1) + 1 }, userEvent: 'delete.backward', scrollIntoView: true };
      }
    }
    return [];
  }
  // each section's block, behind its writing (from its line to its last line with words), for what is on screen; the
  // writing is inset by the line classes above (jsh, jsb, jsbe)
  // (1.20.0: every block of a day has the same width, out to the screen's edge less 10 px on a phone)
  const GAP = 8, OUTL = () => PHONE ? 14 : 20, OUTR = () => PHONE ? 14 : 20;
  const textBlock = b => Array.isArray(b.type) ? (b.type.find(x => !x.widget) || b) : b;
  function lineEl(v, pos) {
    try {
      const r = v.domAtPos(pos); let n = r.node.nodeType === 1 ? r.node : r.node.parentElement, l = n && n.closest ? n.closest('.cm-line') : null;
      if (!l && r.node.nodeType === 1 && r.node.childNodes[r.offset]) { const c = r.node.childNodes[r.offset]; l = c.nodeType === 1 ? (c.classList.contains('cm-line') ? c : c.closest('.cm-line')) : null }
      return l && v.contentDOM.contains(l) ? l : null;
    } catch (x) { return null }
  }
  /* phone 1.26.0 (user, 2027-01-02: "Instead of a coloured background for the colored section, make a dotted coloured outline
     with an interesting animation or something like tgay"): each section is a dotted line round its writing, in its colour,
     on the empty page. The dots go on round it as you write in it (a little for each key, back for Backspace) and rest when
     you stop; the section you are in is a shade stronger than the others; a new section (or one given a new name or colour)
     draws its line round itself once. Nothing moves while you are not writing, so it costs nothing then. */
  const DOT = { gap: 7.5, r: 14, step: .34, inMs: 900 };
  const secKey = s => `${s.e.date}|${s.key}|${s.c}`;
  function dotPath(w, h) {
    const i = 1.5, r = Math.max(0, Math.min(DOT.r, h / 2 - i, w / 2 - i)), W = w - i, H = h - i;
    const d = `M${i + r},${i}H${W - r}A${r},${r} 0 0 1 ${W},${i + r}V${H - r}A${r},${r} 0 0 1 ${W - r},${H}H${i + r}A${r},${r} 0 0 1 ${i},${H - r}V${i + r}A${r},${r} 0 0 1 ${i + r},${i}Z`;
    const len = 2 * Math.max(0, w - 2 * i - 2 * r) + 2 * Math.max(0, h - 2 * i - 2 * r) + 2 * Math.PI * r;
    return { d, n: Math.max(8, Math.round(len / DOT.gap)) };   // a whole number of dots round it, so the line has no seam
  }
  const boxPlugin = CM.ViewPlugin.fromClass(class {
    constructor(v) {
      this.v = v; this.dom = document.createElement('div'); this.dom.className = 'jsboxes'; this.dom.setAttribute('aria-hidden', 'true'); v.scrollDOM.insertBefore(this.dom, v.contentDOM); this.m = { key: this, read: () => this.read(), write: r => this.write(r) };
      // the dots' places are kept (localStorage journal.dots), so the page's picture at the next opening has them where the page will
      if (PHONE) { this.flow = new Map(); try { for (const [k, o] of JSON.parse(localStorage.getItem('journal.dots') || '[]')) this.flow.set(k, o) } catch (x) { } this.pend = 0; this.fresh = new Map(); this.seen = null; this.seeAll(v.state, false);
        document.addEventListener('visibilitychange', () => { if (document.hidden && this.tk) this.keep(true) }) }
      v.requestMeasure(this.m);
    }
    // every section's key; one not seen before (made, renamed, given a new colour) draws its line in
    seeAll(st, tell) {
      if (!st.facet(MAINF)) return; const A = parse(st.doc).all, now = Date.now();
      if (!this.seen) { this.seen = new Set(A.map(secKey)); this.nA = A.length; return }
      for (const s of A) { const k = secKey(s); if (!this.seen.has(k)) { this.seen.add(k); if (tell) this.fresh.set(k, now + DOT.inMs) } }
      this.nA = A.length;
    }
    update(u) {
      if (PHONE && u.docChanged) {
        for (const tr of u.transactions) { if (tr.isUserEvent('delete')) this.pend--; else if (tr.isUserEvent('input')) this.pend++ }
        // typed letters never make a section: the keys of every section are looked at only for other changes
        if (!u.transactions.every(tr => tr.isUserEvent('input.type') || tr.isUserEvent('delete')) || parse(u.state.doc).all.length !== this.nA) this.seeAll(u.state, true);
      }
      u.view.requestMeasure(this.m);
    }
    keep(now) {
      clearTimeout(this.tk); this.tk = 0; const save = () => {
        const f = this.flow; while (f.size > 80) f.delete(f.keys().next().value);
        try { localStorage.setItem('journal.dots', JSON.stringify([...f].map(([k, o]) => [k, Math.round((o % 1) * 1000) / 1000]))) } catch (x) { }
      };
      if (now) save(); else this.tk = setTimeout(() => { this.tk = 0; save() }, 1200);
    }
    read() {
      const v = this.v, st = v.state; if (!st.facet(MAINF)) return [];
      const D = st.doc, P = parse(D), A = P.all, E = P.E || [], hd = st.selection.main.head;
      const vp = v.viewport, sr = v.scrollDOM.getBoundingClientRect(), cr = v.contentDOM.getBoundingClientRect(), cs = getComputedStyle(v.contentDOM);
      const top = v.documentTop - sr.top + v.scrollDOM.scrollTop, pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
      const x = cr.left - sr.left + v.scrollDOM.scrollLeft + pl - OUTL(), w = cr.width - pl - pr + OUTL() + OUTR(), out = [];
      for (const s of A) {
        if (s.to < vp.from || s.from > vp.to) continue;
        const a = v.lineBlockAt(s.from); if (a.from !== s.from || a.widget) continue;        // its line not shown (one kind shown, a fold)
        const zp = D.line(Math.max(s.line, s.lastT)).from, z = textBlock(v.lineBlockAt(zp));
        // the lines as drawn (pictures above may have changed their heights since CodeMirror last measured), else as measured
        const ea = lineEl(v, s.from), ez = lineEl(v, zp);
        const y0 = ea ? ea.getBoundingClientRect().top - sr.top + v.scrollDOM.scrollTop : top + a.top, y1 = ez ? ez.getBoundingClientRect().bottom - sr.top + v.scrollDOM.scrollTop : top + z.bottom;
        const o = { y: Math.round(y0 + GAP), h: Math.max(0, Math.round(y1 - y0 - GAP)), x: Math.round(x), w: Math.round(w), c: s.c };
        if (PHONE) { o.k = secKey(s); o.on = hd >= s.from && hd <= s.to; if (o.on && this.pend) { this.flow.set(o.k, (this.flow.get(o.k) || 0) + this.pend * DOT.step); this.pend = 0; this.keep() } }
        out.push(o);
      }
      if (PHONE) this.pend = 0;   // (written where no section is drawn)
      // the writing in no section, each entry's (not with one kind shown: the rest stands in a thin line then)
      if (!S.filter && !PHONE) for (let i = firstE(E, vp.from); i < E.length && E[i].from <= vp.to; i++) {
        const e = E[i], L = leadOf(D, e); if (!L) continue;
        // not shown (the entry folded, filtered out): a block other than a tidy day's earlier paragraphs stands for it
        const pa = D.line(L.a).from, pz = D.line(L.z).from, a = v.lineBlockAt(pa); if (a.from > pa || (a.widget && !(a.widget instanceof Bar) && (a.widget.k === 'fold' || a.widget.k === 'hid'))) continue;
        const ea = lineEl(v, pa), ez = lineEl(v, pz), z = textBlock(v.lineBlockAt(pz));
        const y0 = ea ? ea.getBoundingClientRect().top - sr.top + v.scrollDOM.scrollTop : top + a.top, y1 = ez ? ez.getBoundingClientRect().bottom - sr.top + v.scrollDOM.scrollTop : top + z.bottom;
        out.push({ y: Math.round(y0 + GAP), h: Math.max(0, Math.round(y1 - y0 - GAP)), x: Math.round(x), w: Math.round(w), c: e.c || '', n: 1 });
      }
      return out;
    }
    write(R) {
      const d = this.dom, days = d.parentNode && d.parentNode.querySelector('.jboxes'); if (days && days.nextSibling !== d) days.after(d);   // above the day boxes
      while (d.children.length > R.length) d.lastChild.remove(); while (d.children.length < R.length) d.append(document.createElement('div'));
      const now = Date.now();
      R.forEach((r, i) => {
        const e = d.children[i], base = r.n ? 'jsbox jn' : r.c === 'w' ? 'jsbox jw' : 'jsbox';
        e.style.cssText = `top:${r.y}px;left:${r.x}px;width:${r.w}px;height:${r.h}px;--sc:${r.c ? cvar(r.c) : r.n ? '#9a9a9a' : 'var(--muted)'}`;
        if (!PHONE || r.n) { e.className = base; return }
        // the dotted line: drawn again only when the block's size changes; a block shown for another section than before
        // takes that section's place on its line at once (jsnap), not by sliding there
        let p = e.firstChild && e.firstChild.firstChild; if (!p) { e.innerHTML = '<svg><path/></svg>'; p = e.firstChild.firstChild }
        const g = r.w + 'x' + r.h; if (p._g !== g) { const q = dotPath(r.w, r.h); p.setAttribute('d', q.d); p.setAttribute('pathLength', q.n); p._g = g }
        const snap = e._k !== r.k; e._k = r.k;
        const fin = this.fresh.get(r.k); if (fin && fin < now) this.fresh.delete(r.k);
        e.className = base + (r.on ? ' on' : '') + (snap ? ' jsnap' : '') + (fin && fin >= now ? ' jsin' : '');
        p.style.strokeDashoffset = -(this.flow.get(r.k) || 0);
      });
      if (PHONE) clearTimeout(this.tin), this.fresh.size && (this.tin = setTimeout(() => this.v.requestMeasure(this.m), DOT.inMs + 50));
    }
    destroy() { this.dom.remove() }
  });

  // called by the page's decos (the main journal only), before what is not shown is taken out: adds to `folded` (with a
  // block standing in) what one kind shown, or a tidy day, leaves out
  function deco(st, E, out, folded, R, curL, line, mk) {
    const D = st.doc, P = parse(D, E), F = S.filter;   // read here with the page's own entries (no second read of them)
    if (window.JTL) JTL.deco(st, E, out, folded, R);
    if (!F && !PHONE) chipsDeco(D, P, E, out, R);
    if (!F && !S.tidy.size) return;
    const sel = (a, b) => R.some(r => r.from >= a && r.from <= b + 1 && r.to >= a);
    const hide = (a, b, o) => { if (b < a) return; out.push(Decoration.replace({ widget: new Bar(o), block: true }).range(a, b)); folded.push([a, b]) };
    for (const e of E) {
      if (!shown(e)) continue;
      if (J.fold.has(ekey(e)) && e.to > e.hto + 1 && !R.some(r => r.from > e.hto && r.from <= e.to)) continue;
      const list = P.byE.get(e.from) || [], hl = D.lineAt(e.hto).number, lastL = D.lineAt(Math.min(e.to, D.length)).number;
      if (S.tidy.size && !F && e.date !== S.tidyDate) continue;
      // one kind shown: the rest of this entry stands in a thin line
      if (F) {
        let runA = -1, runB = -1;
        const flush = () => { if (runA >= 0 && !sel(runA, runB) && !foldTouch(st, runA, runB)) hide(runA, runB, { t: 'oth', n: wordsIn(D, runA, runB) }); runA = -1 };
        const parts = [{ a: bodyA(D, hl), b: list.length ? list[0].line - 1 : lastL, keep: false }, ...list.map(s => ({ a: s.line, b: s.last, keep: s.key === F }))];
        for (const p of parts) {
          if (p.a > p.b) continue;
          if (p.keep) { flush(); continue }
          const A = D.line(p.a).from, B = D.line(p.b).to;
          if (runA < 0) runA = A; runB = B;
        }
        flush();
        continue;
      }
      // the phone, a long day where you write: each part's earlier paragraphs fold away (a tap shows them)
      if (S.tidy.size) {
        const parts = [{ k: `${ekey(e)}|-1`, a: bodyA(D, hl), b: list.length ? list[0].line - 1 : lastL, c: '' }, ...list.map(s => ({ k: `${ekey(e)}|${s.idx}`, a: s.line + 1, b: s.last, c: s.c, h: s.hto }))];
        for (const p of parts) {
          const n = S.tidy.get(p.k); if (!n || S.reveal.has(p.k) || p.a > p.b) continue;
          if (p.h != null && isFoldedAt(st, p.h)) continue;
          let seen = 0, endL = -1;
          for (let i = p.a; i <= p.b; i++) { if (isPara(D, i)) { seen++; if (seen === n) { endL = i; break } } }
          if (endL < 0) continue;
          while (endL < p.b && EMBL.test(D.line(endL).text) && EMBL.test(D.line(endL + 1).text)) endL++;   // a group folds whole
          const A = D.line(p.a).from, B = D.line(endL).to;
          if (sel(A, B)) { S.reveal.add(p.k); continue }
          hide(A, B, { t: 'tidy', n, p: p.k, c: p.c });
        }
      }
    }
  }
  // the day you are in (else today) ends with its kinds as chips: a tap goes on with that kind in the day, or begins it
  class Chips extends WidgetType {
    constructor(o) { super(); this.o = o; this.s = JSON.stringify(o) }
    eq(x) { return x.s === this.s }
    toDOM() {
      const o = this.o, e = document.createElement('div'); e.className = 'jschips'; e.setAttribute('role', 'toolbar'); e.setAttribute('aria-label', 'Colour sections in this day');
      e.innerHTML = `<span class="jscl">${o.k.length ? 'Sections' : ''}</span>` + o.k.map(k => `<button type="button" data-k="${esc(k.key)}" class="${k.has ? 'has' : ''}" style="--sc:${cvar(k.c || 'n')}" title="${k.has ? `Go on with this day’s “${esc(k.name)}”` : `Begin “${esc(k.name)}” in this day`}"><i></i><span>${esc(k.name)}</span></button>`).join('')
        + `<button type="button" data-a="new" class="jscn" title="A new kind of colour section${PHONE ? '' : ' (Alt+S)'}">${o.k.length ? '+ New' : '+ A colour section (health, study…)'}</button>`
        + (window.JTL ? `<button type="button" data-a="tl" class="jsct" title="A timeline in this day: sleep, study… (Alt+T)">+ Timeline</button>` : '');
      e.addEventListener('mousedown', ev => { ev.preventDefault(); ev.stopPropagation() });
      e.addEventListener('click', ev => {
        const b = ev.target.closest('button'); if (!b) return; ev.preventDefault();
        const v = view(); if (!v) return; const P = parse(v.state.doc), ent = P.E.find(x => ekey(x) === o.e) || null;
        if (b.dataset.a === 'new') { pickOpen({ entry: ent, fresh: true }); return }
        if (b.dataset.a === 'tl') { const r = b.getBoundingClientRect(); JTL.choose(r.left, r.bottom + 4); return }
        const k = P.kinds.get(b.dataset.k); if (k) start(k, ent);
      });
      return e;
    }
    get estimatedHeight() { return PHONE ? 50 : 36 }
    ignoreEvent() { return true }
  }
  function chipsDeco(D, P, E0, out, R) {
    const E = P.E; if (!E.length) return;   // the cached read's entries (entryIn's)
    const head = R.length ? R[0].head : 0, today = dayOf(new Date());
    let e = entryIn(D, head); if (!e || head < e.from) e = E.filter(x => x.date === today)[0] || null; if (!e) return;
    // the last entry of that day (a day's entries sit together)
    let i = E.indexOf(e); if (i < 0) return; while (i + 1 < E.length && E[i + 1].date === e.date) i++;
    const last = E[i]; if (!shown(last) || (J.fold.has(ekey(last)) && last.to > last.hto + 1)) return;
    const have = new Set((P.byDate.get(e.date) || []).map(s => s.key));
    const k = [...P.kinds.values()].sort((a, b) => (have.has(b.key) - have.has(a.key)) || b.last.localeCompare(a.last) || b.n - a.n).map(x => ({ key: x.key, name: x.name, c: x.c, has: have.has(x.key) }));
    // put before the next day's line, not after this day's last line: this CodeMirror drops a line break when one types on a
    // line that ends in a block widget (side 1), so a key typed on the day's last line joined it to the next date (1.12.0-1.18.1)
    const at = last.to < D.length ? last.to + 1 : last.to;
    out.push(Decoration.widget({ widget: new Chips({ e: ekey(last), k }), block: true, side: at > last.to ? -1 : 1 }).range(at));
  }
  // with one kind shown, only the entries that have it
  function shownE(e) {
    if (!S.filter) return true;
    if (!e.body || e.body.indexOf('### {') < 0) return false;
    for (const t of e.body.split('\n')) if (isSec(t)) { const m = SECRE.exec(t); if (keyOf((m[2] || '').trim() || COL[m[1]] || 'Section') === S.filter) return true }
    return false;
  }

  /* ---------- starting a section, going to one ---------- */
  const view = () => J.view;
  function toJournal() { if (T.cur !== T.list[0]) tabAct(T.list[0], { focus: false }); if (PHONE) phoneClose() }
  function flash(v, p) {
    if (typeof landFlash === 'function') { landFlash(v, p); return }
    requestAnimationFrame(() => { try { const r = v.domAtPos(p); let el = r.node.nodeType === 1 ? r.node : r.node.parentElement; el = el && el.closest('.cm-line'); if (!el) return; el.classList.remove('jland'); void el.offsetWidth; el.classList.add('jland'); setTimeout(() => el.classList.remove('jland'), 1100) } catch (x) { } })
  }
  function keyboard() { if (PHONE && J.host && J.host.keyboard) { try { J.host.keyboard() } catch (x) { } } }
  // the cursor to pos, in view (y: where on the screen), the editor focused (and on the phone the keyboard up)
  // a spot on a picture, video or voice note's own line (where no cursor shows, and the phone draws no text) moves just
  // under the run of them: onto the empty line there, else a new one (1.14.0: a section ending in a picture, or a day whose
  // last thing is one, put the cursor out of sight)
  function underMedia(D, pos) {
    const L = D.lineAt(pos); if (!EMBL.test(L.text)) return null;
    let n = L.number; while (n < D.lines && EMBL.test(D.line(n + 1).text)) n++;
    const last = D.line(n), nx = n < D.lines ? D.line(n + 1) : null;
    return nx && !nx.text.trim() ? { pos: nx.from } : { insert: { from: last.to, insert: '\n' } };
  }
  function land(pos, o) {
    o = o || {}; const v = view(); if (!v) return;
    if (!o.insert) { const u = underMedia(v.state.doc, pos); if (u && u.insert) o = { ...o, insert: u.insert }; else if (u) pos = u.pos }
    const fx = [...(o.fx || [])]; if (typeof focF !== 'undefined' && v.state.field(focF, false)) fx.push(FOC.of(null));
    const tr = { selection: { anchor: pos }, effects: [...fx, EditorView.scrollIntoView(pos, { y: o.y || 'center', yMargin: o.ym != null ? o.ym : 80 })] };
    if (o.insert) Object.assign(tr, { changes: o.insert, selection: { anchor: o.insert.from + o.insert.insert.length } });
    v.dispatch(tr); v.focus(); if (o.kb !== false) keyboard(); if (o.flash !== false) flash(v, v.state.selection.main.head); sideSoon();
  }
  // a section's end, ready to write (unfolded, shown)
  function goSec(s, o) {
    const v = view(); if (!v) return;
    toJournal();
    if (S.filter && S.filter !== s.key) setFilter(null, true);
    let D = v.state.doc; const e = entryAt(D, s.from);
    if (e && J.fold.has(ekey(e))) foldEntry(ekey(e));
    if (hasFold()) { const fx = []; foldedRanges(v.state).between(s.from, s.to, (a, b) => { fx.push(unfoldEffect.of({ from: a, to: b })) }); if (fx.length) v.dispatch({ effects: fx }) }
    D = v.state.doc; const cur = parse(D).all.find(x => x.from === s.from) || s, end = endOf(D, cur);
    for (const k of S.tidy.keys()) if (k.startsWith(ekey(cur.e) + '|' + cur.idx)) S.reveal.delete(k);
    if (end.empty) {
      const nx = cur.line < cur.last ? D.line(cur.line + 1) : null;
      if (nx && !nx.text.trim()) land(nx.from, o); else land(0, { ...o, insert: { from: cur.hto, insert: '\n' } });
      return;
    }
    land(end.pos, o);
  }
  // the day to start a section in: the one the cursor is in, else today's (made if there is none)
  function targetEntry(want) {
    const v = view(), D = v.state.doc, head = v.state.selection.main.head, today = dayOf(new Date());
    if (want) { const w = parse(D).E.find(x => ekey(x) === ekey(want)); if (w) { if (!(head > w.from && head <= w.to)) v.dispatch({ selection: { anchor: w.to } }); return w } }
    let e = entryAt(D, head); if (e && head >= e.from) return e;
    const T_ = entries(D).filter(x => x.date === today);
    if (T_.length) return T_.reduce((a, b) => tpad(b.time) > tpad(a.time) ? b : a);
    newEntry(); const D2 = v.state.doc; return entryAt(D2, v.state.selection.main.head);
  }
  // a section of that kind ({name, c}) in the day: gone on with if the day has one, else begun
  function start(k, want) {
    const v = view(); if (!v || !k || !k.name) return;
    toJournal(); if (S.filter) setFilter(null, true);
    const e = targetEntry(want); if (!e) return;
    let D = v.state.doc; const key = keyOf(k.name);
    const day = parse(D).byDate.get(e.date) || [], have = day.find(s => s.key === key);
    if (have) { goSec(have); tell(`${have.name}: going on with today’s`); return }
    const c = k.c || nextColour(D), h = `### {${c}} ${k.name.trim()}`;
    const head = v.state.selection.main.head, L = D.lineAt(head), hl = D.lineAt(e.hto).number;
    const inBody = head > e.hto && head <= e.to;
    if (inBody && !L.text.trim() && L.number > hl) { land(L.from + h.length + 1, { insert: { from: L.from, insert: h + '\n' } }); return }
    const end = entryEnd(D, e);
    if (end == null) { land(0, { insert: { from: hEnd(D, e), insert: '\n' + h + '\n' } }); return }
    land(0, { insert: { from: end, insert: '\n' + h + '\n' } });
  }
  // the end of a day's date line, or of its last timeline: where its writing is put when it has none yet
  const hEnd = (D, e) => { const a = bodyA(D, D.lineAt(e.hto).number); return a - 1 > D.lineAt(e.hto).number ? D.line(a - 1).to : e.hto };
  function nextColour(D) { const used = new Set(kindList(D).map(k => k.c)); return NEWC.find(c => !used.has(c)) || NEWC[kindList(D).length % NEWC.length] }
  // every section of a kind renamed or recoloured (one change: Ctrl+Z takes it back)
  function rewrite(key, fn) {
    const v = view(), D = v.state.doc, ch = [];
    for (const s of parse(D).all) if (s.key === key) { const n = fn(s); const t = `### {${n.c}} ${n.name}`; if (t !== D.line(s.line).text) ch.push({ from: s.from, to: s.hto, insert: t }) }
    if (ch.length) v.dispatch({ changes: ch });
    return ch.length;
  }
  function rename(key, name) {
    name = String(name || '').trim(); if (!name) return;
    const n = rewrite(key, s => ({ c: s.c, name })); if (S.filter === key) S.filter = keyOf(name);
    tell(`${n} section${n === 1 ? '' : 's'} renamed “${name}” · Ctrl+Z: as it was`); sideDraw();
  }
  function recolour(key, c) { const n = rewrite(key, s => ({ c, name: s.raw || s.name })); tell(`${n} section${n === 1 ? '' : 's'} now ${COL[c].toLowerCase()}`); sideDraw() }
  // one kind shown (again: everything)
  function setFilter(key, quiet) {
    S.filter = key && S.filter !== key ? key : null; S.cache = null;
    const v = view(); redraw(); sideDraw();
    if (!v) return;
    if (S.filter) {
      const k = parse(v.state.doc).kinds.get(S.filter);
      if (!quiet) tell(`Only “${k ? k.name : key}” sections · Esc or its chip again: everything`);
      // the cursor where it can be seen: the end of the newest of them
      const s = parse(v.state.doc).all.find(x => x.key === S.filter);
      const cur = sectionAt(v.state.doc, v.state.selection.main.head);
      if (s && (!cur || cur.key !== S.filter)) v.dispatch({ selection: { anchor: endOf(v.state.doc, s).pos }, effects: EditorView.scrollIntoView(s.from, { y: 'start', yMargin: 80 }) });
    } else if (!quiet) tell('Everything shown');
  }
  function foldSec(v, from) {
    if (!hasFold()) return; const L = v.state.doc.lineAt(from), r = foldable(v.state, L.from, L.to); if (!r) { tell('Nothing in it to fold'); return }
    let f = null; foldedRanges(v.state).between(r.from, r.from, (a, b) => { if (a === r.from) f = { from: a, to: b } });
    v.dispatch({ effects: f ? unfoldEffect.of(f) : foldEffect.of(r) });
  }
  function kindMenu(s, x, y) {
    const k = parse(view().state.doc).kinds.get(s.key) || s;
    menuAt(x, y, [
      { t: `Go on writing in “${k.name}” here`, fn: () => goSec(s) },
      { t: S.filter === s.key ? 'Show everything again' : `Show only “${k.name}” sections`, fn: () => setFilter(s.key) },
      { t: 'Fold it · show it', fn: () => foldSec(view(), s.from) },
      '-',
      { t: `Rename “${k.name}” (every day’s)…`, fn: () => askName(`Rename “${k.name}”`, k.name, n => rename(s.key, n)) },
      { t: 'Its colour…', fn: () => colourMenu(s.key, x, y) },
      ...(PHONE ? [{ t: 'Take the colour off, keep the writing', fn: () => plain(s) }] : []),
    ]);
  }
  // 1.21.0: a section's colour taken off: its writing goes to the day's plain writing (above its sections; a section runs to
  // the next one, so plain writing between two would take the colour of the one above). With no section above it, only its
  // line goes. One change: Undo brings it back
  function plain(s) {
    const v = view(), D = v.state.doc, P = parse(D), cur = P.all.find(x => x.from === s.from); if (!cur) return;
    const list = P.byE.get(cur.e.from) || [cur], first = list[0], h = v.state.selection.main.head, end = Math.min(D.length, cur.hto + 1);
    if (first.from === cur.from) { v.dispatch({ changes: { from: cur.from, to: end }, userEvent: 'section.plain' }) }
    else {
      const body = D.sliceString(end, Math.max(end, cur.lastT ? D.line(cur.lastT).to : cur.to)).replace(/^\n+|\s+$/g, ''), off = Math.max(0, Math.min(body.length, h - end));
      // after the plain writing above the first section, one blank line apart, and one before that section
      let n = D.lineAt(first.from).number - 1; const e0 = D.lineAt(cur.e.from).number; while (n > e0 && !D.line(n).text.trim()) n--;
      const at = D.line(n).to, lead = n > e0 ? '\n\n' : '\n', from = cur.from, to = Math.min(D.length, (cur.idx === list.length - 1 && cur.lastT ? D.line(cur.lastT).to : cur.to) + 1);   // (the last one leaves the blank line before the next date)
      v.dispatch({ changes: [...(body ? [{ from: at, insert: lead + body + (first.from - at > 1 ? '' : '\n') }] : []), { from, to }], selection: { anchor: body ? at + lead.length + off : at }, userEvent: 'section.plain', scrollIntoView: true });
    }
    v.focus(); sideDraw();
  }
  function colourMenu(key, x, y) {
    const k = parse(view().state.doc).kinds.get(key); if (!k) return;
    if (PHONE) { colSheet({ cur: k.c, on: c => recolour(key, c) }); return }
    menuAt(x, y, CKO.map(c => ({ t: (k.c === c ? '✓ ' : '') + COL[c], fn: () => recolour(key, c) })));
    // the menu's own words are plain; its rows get the colours as dots
    const m = $('#menu'); [...m.querySelectorAll('button')].forEach((b, i) => { const d = document.createElement('i'); d.className = 'jsmdot'; d.style.background = cvar(CKO[i]); b.prepend(d) });
  }

  /* ---------- 1.21.0, the phone: the sheet of colours ----------
     A tap on a colour and you write in it: the day's section of that colour if it has one, else a new one where you are.
     Every colour keeps its place in the sheet; the one you are in has a ring. The kinds you have named are above the
     colours by their names; the section you are in is at the bottom, with what can be done with it. The same sheet picks a
     kind's colour, or a day's (jctl.js). */
  function sheetEl() {
    let el = $('#jcol'); if (el) return el;
    el = document.createElement('div'); el.id = 'jcol'; el.className = 'jsheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Colour');
    el.innerHTML = '<div class="jshb"><div class="jshg"></div><div class="jtlc"></div><div class="jcnm"></div><div class="jcgr"></div><button type="button" class="jcin"><i></i><span></span><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button></div>';
    document.body.append(el);
    el.addEventListener('mousedown', e => { e.preventDefault(); if (e.target === el) pickClose(true) });   // the writing keeps the focus (and the keyboard)
    el.addEventListener('click', e => {
      const b = e.target.closest('button'), P = S.pick; if (!b || !P || !P.sheet) return;
      if (b.classList.contains('jcin')) { const s = P.sec; pickClose(false); if (s) kindMenu(s, 0, seenH()); return }
      if (b.dataset.tl != null) { pickClose(false); if (window.JTL) JTL.chip(b.dataset.tl); return }
      const c = b.dataset.c, k = b.dataset.k; pickClose(!P.sec0 && !!P.on);
      if (P.on) { P.on(c || ''); return }
      const kinds = kindList(view().state.doc);
      if (k != null) { const x = kinds.find(x => x.key === k); if (x) start(x, P.entry); return }
      startColour(c, P.entry);
    });
    if (window.JCTL && JCTL.sheetDrag) JCTL.sheetDrag(el, () => pickClose(true));
    return el;
  }
  // the kind a colour stands for: the one you are in, the day's, or the last used of that colour; else a new one named by it
  function kindOf(c, date) {
    const D = view().state.doc, P = parse(D), day = P.byDate.get(date) || [], h = day.find(s => s.c === c);
    if (h) return P.kinds.get(h.key) || { key: h.key, name: h.name, c };
    const of = [...P.kinds.values()].filter(k => k.c === c).sort((a, b) => b.last.localeCompare(a.last) || b.n - a.n);
    return of[0] || { key: keyOf(COL[c]), name: COL[c], c };
  }
  function startColour(c, ent) {
    const v = view(); if (!v || !COL[c]) return; const e = ent || entryAt(v.state.doc, v.state.selection.main.head);
    start({ ...kindOf(c, e ? e.date : dayOf(new Date())), c }, ent);
  }
  function colSheet(o) {
    const v = view(); if (!v) return true;
    const el = sheetEl(), D = v.state.doc, sec = o.on ? null : sectionAt(D, v.state.selection.main.head), cur = o.on ? o.cur : sec && sec.c;
    if (S.pick) pickClose(false);
    const named = o.on ? [] : kindList(D).filter(k => k.key !== keyOf(COL[k.c] || 'Section') && !(window.JTL && JTL.isLog(k.name))).sort((a, b) => b.last.localeCompare(a.last) || b.n - a.n);
    el.querySelector('.jcnm').innerHTML = named.map(k => `<button type="button" data-k="${esc(k.key)}" class="${sec && sec.key === k.key ? 'on' : ''}" style="--sc:${cvar(k.c || 'a')}"><i></i>${esc(k.name)}</button>`).join('');
    el.querySelector('.jcgr').innerHTML = CKO.map(c => `<button type="button" data-c="${c}" class="${c === cur ? 'on' : ''}" style="--sc:${cvar(c)}" aria-label="${COL[c]}"><i></i></button>`).join('')
      + (o.none ? `<button type="button" data-c="" class="jcno${cur ? '' : ' on'}" aria-label="No colour"><i></i></button>` : '');
    el.querySelector('.jtlc').innerHTML = !o.on && window.JTL ? JTL.chips(D) : '';
    const inb = el.querySelector('.jcin'); inb.hidden = !sec;
    if (sec) { inb.style.setProperty('--sc', cvar(sec.c || 'a')); inb.querySelector('span').textContent = sec.name; inb.setAttribute('aria-label', `This section: ${sec.name}`) }
    S.pick = { el, sheet: true, sec, sec0: !!sec, entry: o.entry || null, on: o.on || null, inp: null, back: document.activeElement, mode: 'sheet' };
    if (window.JCTL && JCTL.handleOff) JCTL.handleOff();   // the phone: the cursor's handle is not drawn over the sheet
    el.classList.add('on'); return true;
  }

  /* ---------- the picker: the kinds (1–9), or a new one named, with its colour ---------- */
  function pickerEl() {
    let el = $('#jsp'); if (el) return el;
    el = document.createElement('div'); el.id = 'jsp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'A colour section');
    el.innerHTML = `<div class="jspbox"><div class="jsph"><b>Section</b><span></span></div><div class="jspl" role="listbox"></div>`
      + `<div class="jspn"><input type="text" spellcheck="false" autocomplete="off" enterkeyhint="done" aria-label="A new kind of section: its name"><div class="jspc"></div></div><div class="jspf"></div></div>`;
    document.body.append(el);
    const inp = el.querySelector('input');
    el.addEventListener('mousedown', e => { if (e.target === el) { e.preventDefault(); pickClose(true) } else if (!e.target.closest('input')) e.preventDefault() });
    el.querySelector('.jspl').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) pickGo(+b.dataset.i) });
    el.querySelector('.jspc').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; S.pick.c = b.dataset.c; pickDraw(); if (inp.value.trim()) pickGo(-1); else inp.focus() });
    inp.addEventListener('input', () => { S.pick.i = 0; pickDraw() });
    inp.addEventListener('keydown', e => pickKey(e));
    return el;
  }
  function pickItems() {
    const P = S.pick, q = keyOf(P.inp.value);
    return P.kinds.map((k, i) => ({ ...k, num: i + 1 })).filter(k => !q || k.key.includes(q));
  }
  function pickDraw() {
    const P = S.pick, el = P.el, q = P.inp.value.trim(), L = pickItems(), exact = L.some(k => k.key === keyOf(q));
    if (P.i >= L.length + (q && !exact ? 1 : 0)) P.i = 0;
    el.querySelector('.jsph span').textContent = P.mode === 'name' ? '' : P.day;
    el.querySelector('.jsph b').textContent = P.mode === 'name' ? (PHONE ? 'Name' : P.title) : PHONE ? 'New section' : 'A colour section';
    const list = el.querySelector('.jspl');
    if (P.mode === 'name' || PHONE) list.innerHTML = '';
    else list.innerHTML = L.map((k, j) => `<button type="button" role="option" data-i="${P.kinds.indexOf(P.kinds.find(x => x.key === k.key))}" class="${j === P.i ? 'on' : ''}" style="--sc:${cvar(k.c || 'n')}">`
      + `<kbd>${k.num <= 9 ? k.num : ''}</kbd><i></i><span>${esc(k.name)}</span><small>${P.today.has(k.key) ? 'today: go on' : k.days.size + ' day' + (k.days.size === 1 ? '' : 's')}</small></button>`).join('')
      + (q && !exact ? `<button type="button" data-i="-1" class="jspnew${P.i === L.length ? ' on' : ''}" style="--sc:${cvar(P.c)}"><kbd>↵</kbd><i></i><span>New: “${esc(q)}”</span><small>${COL[P.c]}</small></button>` : '')
      + (!P.kinds.length && !q ? '<div class="jspe">No sections yet. Name the first kind below, for example “Health &amp; gym” or “Study”, and pick its colour.</div>' : '');
    el.querySelector('.jspc').innerHTML = P.mode === 'name' ? '' : CKO.map(c => `<button type="button" data-c="${c}" class="${P.c === c ? 'on' : ''}" style="--sc:${cvar(c)}" title="${COL[c]}" aria-label="${COL[c]}"></button>`).join('');
    P.inp.placeholder = PHONE ? 'Name' : P.mode === 'name' ? 'Its name' : P.kinds.length ? 'Or a new kind: its name' : 'A name, e.g. Health & gym';
    el.querySelector('.jspf').innerHTML = P.mode === 'name' ? (PHONE ? '' : '<kbd>Enter</kbd> rename · <kbd>Esc</kbd> no')
      : PHONE ? '' : '<kbd>1</kbd>–<kbd>9</kbd> or <kbd>↑↓</kbd> <kbd>Enter</kbd> pick · type a new name · <kbd>Tab</kbd> its colour · <kbd>Esc</kbd> close';
    const on = list.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function pickOpen(o) {
    const v = view(); if (!v) return true;
    o = o || {}; if (PHONE && !o.fresh && (o.mode || 'pick') === 'pick') return colSheet(o);
    const el = pickerEl(), D = v.state.doc, kinds = kindList(D), today = dayOf(new Date());
    const e = o.entry || entryAt(D, v.state.selection.main.head), d = e ? e.date : today;
    S.pick = { el, inp: el.querySelector('input'), kinds, i: 0, c: nextColour(D), mode: o.mode || 'pick', title: o.title || '', cb: o.cb || null, entry: o.entry || null,
      today: new Set((parse(D).byDate.get(d) || []).map(s => s.key)), day: d === today ? 'Today' : longDate(d), back: document.activeElement };
    S.pick.inp.value = o.value || '';
    el.classList.toggle('name', S.pick.mode === 'name'); el.classList.toggle('fresh', PHONE && S.pick.mode === 'pick');
    pickDraw(); el.classList.add('on');
    // on a PC beside the cursor; on the phone a sheet over the keyboard bar
    const box = el.querySelector('.jspbox');
    if (!PHONE) {
      let x = innerWidth / 2 - 170, y = seenH() / 3;
      if (S.pick.mode === 'pick') { const c = v.coordsAtPos(v.state.selection.main.head); if (c) { x = c.left - 20; y = c.bottom + 8 } }
      box.style.left = Math.max(8, Math.min(x, innerWidth - 356)) + 'px'; box.style.top = '0px';
      const h = box.offsetHeight; box.style.top = Math.max(8, y + h > seenH() - 8 ? Math.max(8, y - h - 30) : y) + 'px';
    }
    if (!PHONE || S.pick.mode === 'name' || !kinds.length || o.fresh) setTimeout(() => S.pick && S.pick.inp.focus(), 0);
    return true;
  }
  function pickClose(back) {
    const P = S.pick; if (!P) return; P.el.classList.remove('on'); S.pick = null;
    if (P.sheet) { if (back && P.back !== document.activeElement) { const v = view(); if (v && P.back === v.contentDOM) v.focus() } return }
    if (back) { const v = view(); if (v && (P.back === v.contentDOM || P.inp === document.activeElement || PHONE)) { v.focus(); keyboard() } }
  }
  function pickGo(i) {
    const P = S.pick; if (!P) return;
    if (P.mode === 'name') { const n = P.inp.value.trim(), cb = P.cb; pickClose(true); if (n && cb) cb(n); return }
    const k = i >= 0 ? P.kinds[i] : { name: P.inp.value.trim(), c: P.c };
    if (!k || !k.name) return;
    pickClose(false); start(k, P.entry);
  }
  function pickKey(e) {
    const P = S.pick; if (!P) return;
    const L = pickItems(), q = P.inp.value.trim(), extra = q && !L.some(k => k.key === keyOf(q)) ? 1 : 0, n = L.length + extra;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pickClose(true); return }
    if (P.mode === 'name') { if (e.key === 'Enter') { e.preventDefault(); pickGo(0) } return }
    if (e.key === 'ArrowDown') { e.preventDefault(); P.i = n ? (P.i + 1) % n : 0; pickDraw(); return }
    if (e.key === 'ArrowUp') { e.preventDefault(); P.i = n ? (P.i - 1 + n) % n : 0; pickDraw(); return }
    if (e.key === 'Tab') { e.preventDefault(); const i = CKO.indexOf(P.c); P.c = CKO[(i + (e.shiftKey ? CKO.length - 1 : 1)) % CKO.length]; pickDraw(); return }
    if (e.altKey && /^[1-9]$/.test(e.key)) { e.preventDefault(); P.c = CK[+e.key - 1] || P.c; pickDraw(); return }
    if (!q && /^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey) { const k = P.kinds[+e.key - 1]; if (k) { e.preventDefault(); pickGo(+e.key - 1) } return }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (P.i < L.length && L[P.i]) pickGo(P.kinds.findIndex(x => x.key === L[P.i].key)); else if (q) pickGo(-1);
    }
  }
  function askName(title, value, cb) { pickOpen({ mode: 'name', title, value, cb }); setTimeout(() => { if (S.pick) S.pick.inp.select() }, 0) }

  /* ---------- the right section: the kinds, and each day's sections under it ---------- */
  // 1.18.1: a day's sections are written into the list with its row (one parse of the whole list, not one per day)
  function sideCtx() {
    const v = view(); if (!v || !T.cur || T.cur.kind !== 'journal') return null;
    if (PHONE && document.body.classList.contains('noside')) return null;
    const D = v.state.doc; return { D, P: parse(D), curS: sectionAt(D, v.state.selection.main.head), used: false };
  }
  function sideRowHtml(c, e) {
    c.used = true; const D = c.D, curS = c.curS;
    const secs = (c.P.byE.get(e.from) || []).filter(s => !S.filter || s.key === S.filter); if (!secs.length) return '';
    return '<div class="sses">' + secs.map(s => { const a = about(D, s); return `<button type="button" class="sse${curS && curS.from === s.from ? ' cur' : ''}" data-s="${s.from}" style="--sc:${cvar(s.c || 'n')}" title="${esc(s.name)} · ${a.words} word${a.words === 1 ? '' : 's'} · a ${PHONE ? 'tap' : 'click'}: go on writing in it"><i></i><span class="ssn">${esc(s.name)}</span><span class="sst">${esc(a.first.slice(0, 70))}</span></button>` }).join('') + '</div>';
  }
  function sideAfter(c) {
    const v = view(); if (!v || !T.cur || T.cur.kind !== 'journal') return;
    if (PHONE && document.body.classList.contains('noside')) return;
    const D = v.state.doc, P = parse(D), kinds = [...P.kinds.values()];
    // the kinds: a chip each (a click: only that kind; again: everything)
    let row = $('#side .ssec');
    if (!row) { row = document.createElement('div'); row.className = 'ssec'; const at = $('#side .scols'); at.after(row);
      row.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'new') { toJournal(); pickOpen(); return } setFilter(b.dataset.k); if (!PHONE && view()) view().focus() });
      row.addEventListener('contextmenu', e => { const b = e.target.closest('button[data-k]'); if (!b) return; e.preventDefault(); const k = P_k(b.dataset.k); if (k) chipMenu(k, e.clientX, e.clientY) });
      longPress(row, b => { const k = P_k(b.dataset.k); if (k) { const r = b.getBoundingClientRect(); chipMenu(k, r.left, r.bottom + 4) } }); }
    row.innerHTML = (kinds.length ? '<div class="ssech">Sections</div>' : '') + kinds.map(k => `<button type="button" data-k="${esc(k.key)}" style="--sc:${cvar(k.c || 'n')}" class="${S.filter === k.key ? 'on' : ''}" title="${esc(k.name)}: ${k.days.size} day${k.days.size === 1 ? '' : 's'} · a ${PHONE ? 'tap' : 'click'}: only these · ${PHONE ? 'hold' : 'right-click'}: more"><i></i>${esc(k.name)}<small>${k.days.size}</small></button>`).join('')
      + `<button type="button" data-a="new" class="ssnew" title="A colour section in the day${PHONE ? '' : ' (Alt+S)'}">${kinds.length ? '+' : '+ Colour sections'}</button>`;
    // each day's sections, under its entry in the list
    const list = $('#side .stl'); if (!list) return;
    if (!(c && c.used && c.D === D)) {
    if (typeof sideFlush === 'function') sideFlush();
    const curS = sectionAt(D, v.state.selection.main.head);
    const byFrom = new Map(P.E.map(x => [x.from, x]));
    for (const b of [...list.querySelectorAll('.se')]) {
      const e = byFrom.get(+b.dataset.p); if (!e || (b.nextElementSibling && b.nextElementSibling.classList.contains('sses'))) continue;
      const secs = (P.byE.get(e.from) || []).filter(s => !S.filter || s.key === S.filter); if (!secs.length) continue;
      const box = document.createElement('div'); box.className = 'sses';
      box.innerHTML = secs.map(s => { const a = about(D, s); return `<button type="button" class="sse${curS && curS.from === s.from ? ' cur' : ''}" data-s="${s.from}" style="--sc:${cvar(s.c || 'n')}" title="${esc(s.name)} · ${a.words} word${a.words === 1 ? '' : 's'} · a ${PHONE ? 'tap' : 'click'}: go on writing in it"><i></i><span class="ssn">${esc(s.name)}</span><span class="sst">${esc(a.first.slice(0, 70))}</span></button>` }).join('');
      b.after(box);
    }
    }
    if (S.filter) { const k = P.kinds.get(S.filter), h = $('#side .sj .sh'); if (h && !h.querySelector('.jsfl') && k) { const t = document.createElement('button'); t.type = 'button'; t.className = 'jsfl'; t.style.setProperty('--sc', cvar(k.c || 'n')); t.innerHTML = `<i></i>${esc(k.name)} only ✕`; t.title = 'Show everything'; t.addEventListener('click', ev => { ev.stopPropagation(); setFilter(null) }); h.insertBefore(t, h.querySelector('.ssort')) } }
    else { const t = $('#side .sj .sh .jsfl'); if (t) t.remove() }
  }
  const P_k = key => { const v = view(); return v && parse(v.state.doc).kinds.get(key) };
  function chipMenu(k, x, y) {
    const v = view(), D = v.state.doc, today = dayOf(new Date()), mine = (parse(D).byDate.get(today) || []).find(s => s.key === k.key);
    menuAt(x, y, [
      { t: mine ? `Go on with today’s “${k.name}”` : `Start “${k.name}” today`, fn: () => { toJournal(); if (mine) goSec(mine); else { v.dispatch({ selection: { anchor: 0 } }); start(k) } } },
      { t: S.filter === k.key ? 'Show everything again' : `Show only “${k.name}” sections`, fn: () => setFilter(k.key) },
      '-',
      { t: `Rename “${k.name}”…`, fn: () => askName(`Rename “${k.name}”`, k.name, n => rename(k.key, n)) },
      { t: 'Its colour…', fn: () => colourMenu(k.key, x, y) },
    ]);
  }
  function longPress(el, fn) {
    let t = 0, b = null, x = 0, y = 0;
    el.addEventListener('touchstart', e => { b = e.target.closest('button[data-k]'); if (!b) return; x = e.touches[0].clientX; y = e.touches[0].clientY; clearTimeout(t); t = setTimeout(() => { const bb = b; b = null; if (bb) { bb.dataset.lp = '1'; fn(bb) } }, 480) }, { passive: true });
    el.addEventListener('touchmove', e => { if (b && Math.hypot(e.touches[0].clientX - x, e.touches[0].clientY - y) > 10) { clearTimeout(t); b = null } }, { passive: true });
    el.addEventListener('touchend', () => { clearTimeout(t); b = null }, { passive: true });
    el.addEventListener('click', e => { const bb = e.target.closest('button[data-lp]'); if (bb) { delete bb.dataset.lp; e.stopImmediatePropagation(); e.preventDefault() } }, true);
  }
  // the calendar: a day's dots show its sections' colours too; with one kind shown, the days that have it stand out
  function calAfter() {
    const v = view(), el = $('#side .cal'); if (!v || !el) return;
    const P = parse(v.state.doc);
    for (const b of el.querySelectorAll('.cd[data-d]')) {
      const L = P.byDate.get(b.dataset.d); b.classList.toggle('jsf', !!(S.filter && L && L.some(s => s.key === S.filter)));
      b.classList.toggle('jsdim', !!(S.filter && b.classList.contains('has') && !(L && L.some(s => s.key === S.filter))));
      if (!L || !L.length) continue;
      const cs = [...new Set(L.map(s => s.c).filter(Boolean))];
      const dots = b.querySelector('b'); if (!dots) continue;
      const own = [...dots.querySelectorAll('i')].filter(i => !/--muted/.test(i.getAttribute('style') || ''));
      dots.innerHTML = own.map(i => i.outerHTML).join('') + cs.slice(0, Math.max(0, 4 - own.length)).map(c => `<i style="--dc:${cvar(c)}"></i>`).join('');
    }
  }

  /* ---------- where you last wrote (on this device or the other), and opening there ---------- */
  function rec(st, pos) {
    const D = st.doc, e = entryIn(D, pos); if (!e || pos <= e.hto) return null;
    const L = D.lineAt(pos), hl = D.lineAt(e.from).number;
    return { k: ekey(e), d: e.date, line: L.text.slice(0, 200), n: L.number - hl, col: pos - L.from, t: Date.now(), dev: PHONE ? 'Phone' : 'PC' };
  }
  let lwT = 0;
  function keepLast(r) { S.lastw = r; clearTimeout(lwT); lwT = setTimeout(() => { try { localStorage.setItem('journal.lastw', JSON.stringify(S.lastw)) } catch (x) { } }, 400) }
  // a place written down as text (entry, line, column) found again in the text as it is now
  function resolve(D, r) {
    if (!r || !r.k) return null;
    const E = parse(D).E; let e = E.find(x => ekey(x) === r.k);
    const linesOf = x => { const a = D.lineAt(x.from).number, b = D.lineAt(Math.min(x.to, D.length)).number; return [a, b] };
    const find = x => { const [a, b] = linesOf(x); let best = null, bd = 1e9; for (let n = a + 1; n <= b; n++) { const L = D.line(n); if (L.text.slice(0, 200) === r.line && L.text.trim()) { const d = Math.abs(n - a - r.n); if (d < bd) { bd = d; best = L } } } return best };
    if (!e) e = E.filter(x => x.date === r.d).find(x => find(x)) || null;
    if (!e) return null;
    const L = r.line.trim() ? find(e) : null;
    if (L) return L.from + Math.min(r.col, L.length);
    const [a, b] = linesOf(e), n = a + r.n; if (n > a && n <= b) { const Ln = D.line(n); if (!r.line.trim() && !Ln.text.trim()) return Ln.from }
    const end = entryEnd(D, e); return end == null ? null : end;
  }
  function bestRec() {
    const now = Date.now(), today = dayOf(new Date()); let best = null;
    for (const r of [S.lastw, ...S.peers.values()]) if (r && r.t && r.k && (r.d === today || now - r.t < RECENT_MS) && (!best || r.t > best.t)) best = r;
    return best;
  }
  // where to open: where you last wrote (here or on the other device) if that was today or in the last hours; else today's
  // writing (where you left off in it, or its end); else the empty line at the top, where typing begins today's entry
  function spot() {
    const v = view(), D = v.state.doc, today = dayOf(new Date()), r = bestRec();
    let pos = r ? resolve(D, r) : null;
    if (pos != null) return { pos, r };
    const E = entries(D), g = groups(E).find(x => x.date === today);
    if (g) {
      if (PHONE && typeof leftPos === 'function') return { pos: leftPos(g) };
      const e = g.list.reduce((a, b) => tpad(b.time) > tpad(a.time) ? b : a), end = entryEnd(D, e);
      if (end != null) return { pos: end };
      const bn = bodyA(D, D.lineAt(e.hto).number), nx = bn <= D.lines ? D.line(bn) : null;
      if (nx && nx.from <= e.to && !nx.text.trim()) return { pos: nx.from };
      return { pos: hEnd(D, e), add: true };
    }
    return { pos: 0 };
  }
  // a long day on the phone: in each of its parts (before its first section, each section) the paragraphs before the
  // last few fold away; where the cursor is stays in view with the paragraphs just above it
  function tidyFor(D, pos) {
    S.tidy.clear(); S.reveal.clear(); if (!PHONE) return;
    const E = parse(D).E, e0 = entryIn(D, pos), date = e0 ? e0.date : dayOf(new Date()); S.tidyDate = date;
    const P = parse(D, E);
    for (const e of E.filter(x => x.date === date)) {
      const list = P.byE.get(e.from) || [], hl = D.lineAt(e.hto).number, lastL = D.lineAt(Math.min(e.to, D.length)).number;
      const parts = [{ k: `${ekey(e)}|-1`, a: bodyA(D, hl), b: list.length ? list[0].line - 1 : lastL }, ...list.map(s => ({ k: `${ekey(e)}|${s.idx}`, a: s.line + 1, b: s.last }))];
      for (const p of parts) {
        const paras = []; for (let n = p.a; n <= p.b; n++) if (isPara(D, n)) paras.push(n);
        if (paras.length <= TIDY_AT) continue;
        let hideN = paras.length - TIDY_KEEP;
        const at = D.lineAt(pos).number; if (at >= p.a && at <= p.b) { const i = paras.findIndex(n => n >= at); if (i >= 0) hideN = Math.min(hideN, Math.max(0, i - 2)) }
        if (hideN >= 2) S.tidy.set(p.k, hideN);
      }
    }
  }
  // the cursor's line in sight on the phone: under the top bar, and above the keyboard (or in the top half while it is down)
  function inSight(v, p) {
    const c = v.coordsAtPos(p); if (!c) return false;
    const col = $('#col'), top = col ? col.getBoundingClientRect().top : 0, H = seenH(), kb = H < screen.height * .8;
    return c.top >= top + 24 && c.bottom <= (kb ? H - 78 : H * .5);
  }
  // opening: the journal, the cursor where you go on, ready to type
  function front(why) {
    const v = view(); if (!v) return false;
    if (S.pick) pickClose(false);
    toJournal();
    if (J.filter.c || J.filter.q || J.filter.tag) { J.filter = { c: null, q: '', tag: null }; const q = $('#side .sq'); if (q) q.value = '' }
    if (S.filter) S.filter = null;
    const sp = spot(), D = v.state.doc, t0 = [...S.tidy].join();
    tidyFor(D, sp.pos);
    S.frontAt = Date.now(); S.frontRec = sp.r || null; S.moved = false; S.quietTill = Date.now() + 900; S.pending = false;
    // 1.20.0: back on the phone after a while with the cursor already where you go on, in sight, and the folds as they were:
    // nothing moves (the emulator's film showed the page fading out and in again a few lines lower, for nothing)
    if (PHONE && why === 'back' && !sp.add && [...S.tidy].join() === t0) {
      let p = sp.pos; const u = underMedia(D, p), m = v.state.selection.main;
      if (!(u && u.insert)) {
        if (u) p = u.pos;
        if (m.empty && m.head === p && inSight(v, p)) { v.focus(); keyboard(); sideSoon(); return true }
      }
    }
    // on the phone the line goes about a quarter of the way down (1.13.0), so the keyboard coming up does not move the page
    const col = $('#col'), top0 = col ? col.scrollTop : 0, at = PHONE ? { y: 'start', ym: Math.round(seenH() * .26) } : { y: 'center' };
    // the folds worked out above are drawn in the same step as the move (1.15.0: one drawing of the journal, not two)
    const fx = [REDRAW.of(null)];
    if (sp.add) land(0, { insert: { from: sp.pos, insert: '\n' }, ...at, flash: false, fx });
    else land(sp.pos, { ...at, flash: why !== 'open' || !PHONE, fx });
    if (PHONE && window.JCTL && JCTL.topAway) JCTL.topAway(v);   // 1.21.0: opened near the top, the top bar stays above the page
    // coming back to the phone after a while: if the page moved to where you go on, it fades in there instead of jumping
    if (PHONE && why === 'back' && col && col.animate) requestAnimationFrame(() => { if (Math.abs(col.scrollTop - top0) > 40) col.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }) });
    return true;
  }
  // the page has started (from its boot): open where you go on, unless the window is hidden (started in the tray)
  function opened() {
    S.booted = true;
    if (document.hidden) { S.pending = true; return }
    front('open');
  }
  // the window shown again (the PC's tray, the phone coming back): after a while away, open where you go on
  function shownAgain(awayAt) {
    const at = awayAt || S.awayAt; S.awayAt = 0;
    if (!S.booted) return false;
    if (S.pending || (at && Date.now() - at > AWAY_MS)) return front('back');
    return false;
  }
  // the other device's place, from its sync file; just after opening, before you have done anything, it is gone to when
  // it is newer than where Journal opened (so writing on the phone, then opening the PC, lands where the phone left off)
  function peer(r, label) {
    if (!r || !r.k || !r.t) return;
    const was = S.peers.get(label); if (was && was.t >= r.t) return;
    S.peers.set(label, r);
  }
  function afterSync() {
    if (!S.booted || S.moved || Date.now() - S.frontAt > 25000) return;
    const b = bestRec(); if (!b || (S.frontRec && b.t <= S.frontRec.t) || b === S.lastw) return;
    const v = view(); if (!v) return; const pos = resolve(v.state.doc, b); if (pos == null) return;
    S.frontRec = b; tidyFor(v.state.doc, pos); land(pos, { y: 'center' }); S.moved = false; redraw();
    tell(`Where you wrote on ${b.dev === 'Phone' ? 'the phone' : 'the PC'}`);
  }
  const quiet = () => Date.now() < S.quietTill;
  const seenH = () => window.JCTL && JCTL.seenH ? JCTL.seenH() : innerHeight;   // 1.22.1: the page's height above the keyboard (it lies over the page)

  /* ---------- the phone: back to where you write, from anywhere in the journal ---------- */
  function jumpEl() {
    let b = $('#jgo'); if (b) return b;
    b = document.createElement('button'); b.type = 'button'; b.id = 'jgo'; b.setAttribute('aria-label', 'Back to where you write');
    b.innerHTML = `<svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.8v10M3.8 8.6L8 12.8l4.2-4.2"/></svg>`;
    b.addEventListener('mousedown', e => e.preventDefault());
    b.addEventListener('click', () => { const v = view(); if (!v) return; const p = jumpPos(); if (p == null) return; tidyFor(v.state.doc, p); land(p, { y: 'center' }); redraw(); jumpCheck() });
    document.body.append(b); return b;
  }
  function jumpPos() {
    const v = view(); if (!v) return null;
    const r = S.lastw; if (r) { const p = resolve(v.state.doc, r); if (p != null) return p }
    return null;
  }
  let jT = 0;
  function jumpCheck() {
    if (!PHONE) return; cancelAnimationFrame(jT);
    jT = requestAnimationFrame(() => {
      const b = jumpEl(), v = view(), on = T.cur === T.list[0] && v && !CV.on && document.body.classList.contains('noside') && document.body.classList.contains('nonav');
      const p = on ? jumpPos() : null; let show = false, up = false;
      if (p != null) {
        const col = $('#col').getBoundingClientRect(), c = v.coordsAtPos(p);
        if (!c) { const blk = v.lineBlockAt(p), top = v.documentTop + blk.top; show = true; up = top < col.top }
        else { show = c.bottom < col.top + 10 || c.top > Math.min(col.bottom, seenH()) - 10; up = c.bottom < col.top + 10 }
      }
      b.classList.toggle('on', show); b.classList.toggle('up', up);
    });
  }

  // the colour button on the phone's bar has the colour you are writing in at its middle (jctl.js)
  function tint(st) {
    const s = sectionAt(st.doc, st.selection.main.head), c = s ? s.c || 'a' : ''; if (c === S.tint) return;
    const kb = $('#kb'); if (!kb) return; S.tint = c; if (c) kb.style.setProperty('--cur', cvar(c)); else kb.style.removeProperty('--cur');
  }

  /* ---------- the editor's part: where you write is kept; Alt+S; Esc shows everything again ---------- */
  function ext() {
    return [
      EditorView.updateListener.of(u => {
        if (!u.state.facet(MAINF)) return;
        const typed = u.docChanged && u.transactions.some(tr => tr.isUserEvent('input') || tr.isUserEvent('delete') || tr.isUserEvent('undo') || tr.isUserEvent('redo') || tr.isUserEvent('move'));
        if (typed) { const r = rec(u.state, u.state.selection.main.head); if (r) keepLast(r) }
        if (typed || u.transactions.some(tr => tr.isUserEvent('select') || tr.isUserEvent('input'))) S.moved = true;
        if (PHONE && (u.docChanged || u.selectionSet || u.viewportChanged || u.geometryChanged)) jumpCheck();
        if (PHONE && (u.docChanged || u.selectionSet || S.tint == null)) tint(u.state);
      }),
      lookPlugin, boxPlugin, heightPlugin, ...(window.JTL ? JTL.ext() : []),
      EditorView.atomicRanges.of(v => v.state.facet(MAINF) ? spans(v.state.doc).set : Decoration.none),
      CM.EditorState.transactionFilter.of(guard),
      Prec.highest(keymap.of([
        { key: 'Alt-s', run: () => pickOpen() },
        { key: 'Escape', run: () => { if (S.filter) { setFilter(null); return true } return false } },
      ])),
    ];
  }

  /* ---------- the look ---------- */
  const CSS = `
.jsboxes{position:absolute;left:0;top:0;width:0;height:0;z-index:-1;pointer-events:none}
/* 1.20.0: a day is its date with its blocks under it: the writing in no section one block, each colour section a block in
   its colour; all of one width, apart by a small gap */
.jsboxes .jsbox{position:absolute;border-radius:14px;background:color-mix(in srgb,var(--sc) 12%,var(--pp74,#1f1f1f));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--sc) 34%,transparent)}
.jsboxes .jsbox.jn{background:color-mix(in srgb,var(--sc) 5%,var(--pp54,#232323));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--sc) 16%,var(--pp75,#ffffff05))}
.ed .cm-line.jnb.jnbs{padding-top:20px!important}
.ed .cm-line.jnb.jnbe,.ed .cm-line.jnbe.jend,.ed .cm-line.jsbe.jend{padding-bottom:12px!important}
.ed .cm-line.jh .jdate{border-bottom:0;padding-bottom:0}
.ed .cm-line.jsep,body.phone #ed .cm-line.jsep{padding:0!important;font-size:0;line-height:0;height:0;overflow:hidden}
.ed .cm-line.jsh{padding:20px 0 5px!important;font:700 1.04em/1.35 var(--font);color:var(--sc)}
.ed .cm-line.jsh.jsh-raw{font:600 .95em/1.4 var(--mono)}
.ed .jsh .fa{display:none}
.ed .jsec-h{display:inline-flex;align-items:center;gap:7px;margin-right:7px;vertical-align:-1px;user-select:none}
.ed .jsec-h .jsdot{width:9px;height:9px;border-radius:50%;background:var(--sc);box-shadow:0 0 0 3px color-mix(in srgb,var(--sc) 22%,transparent);cursor:pointer}
.ed .jsec-h .jsf{display:grid;place-items:center;width:18px;height:18px;margin-left:-25px;border-radius:4px;color:var(--faint);cursor:pointer;opacity:0;transition:opacity .12s,transform .12s}
.ed .cm-line.jsh:hover .jsf,.ed .jsec-h .jsf.on{opacity:1}.ed .jsec-h .jsf.on{transform:rotate(-90deg)}.ed .jsec-h .jsf:hover{background:var(--pp16,#ffffff14);color:var(--ink)}
.ed .jsec-h .jsnm{color:var(--sc)}
.ed .cm-line.jsb.jsbe{padding-bottom:12px!important}
.ed .jschips{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:10px 0 4px;user-select:none;-webkit-user-select:none}
.ed .jschips .jscl{flex:none;font:600 10px/1 var(--font);letter-spacing:.12em;text-transform:uppercase;color:var(--faint);margin-right:2px}.ed .jschips .jscl:empty{display:none}
.ed .jschips button{display:inline-flex;align-items:center;gap:6px;max-width:100%;border:0;border-radius:2em;padding:4px 11px 4px 8px;background:color-mix(in srgb,var(--sc,var(--pp21,#888)) 10%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--sc,var(--pp21,#888)) 28%,transparent);color:var(--muted);font:500 12.5px/1.3 var(--font);cursor:pointer}
.ed .jschips button i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--sc)}
.ed .jschips button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ed .jschips button.has{color:var(--ink);background:color-mix(in srgb,var(--sc) 20%,transparent)}
.ed .jschips button:hover,.ed .jschips button:active{color:var(--ink);background:color-mix(in srgb,var(--sc,var(--pp21,#888)) 26%,transparent)}
.ed .jschips .jscn,.ed .jschips .jsct{--sc:var(--accent);background:transparent;box-shadow:inset 0 0 0 1px var(--pp32,#ffffff1c);color:var(--faint)}
body:not(.phone) .ed .jschips{opacity:.55;transition:opacity .15s}body:not(.phone) .ed .jschips:hover{opacity:1}
/* the space around it is padding, not margin: CodeMirror measures a block's height without its margins, so a margin left its
   heights short and every line below it a little off (where a tap lands, the day boxes) */
.ed .jtidy{display:block;padding:4px 0 6px;cursor:pointer;user-select:none}
.ed .jtidyi{display:flex;align-items:baseline;gap:10px;padding:7px 12px;border-radius:8px;background:color-mix(in srgb,var(--sc,var(--accent)) 9%,var(--pp41,#ffffff06));color:var(--muted);font:12.5px var(--font)}
.ed .jtidy small{color:var(--faint);font-size:11.5px}.ed .jtidy:active .jtidyi,.ed .jtidy:hover .jtidyi{background:color-mix(in srgb,var(--sc,var(--accent)) 16%,var(--pp29,#ffffff0a));color:var(--ink)}
.ed .jsoth{display:block;padding:4px 0 6px;font:11.5px var(--mono);color:var(--faint);cursor:pointer;user-select:none;opacity:.8}
.cm-line.jland{animation:jland 1s ease-out;border-radius:4px}
@keyframes jland{0%{background:color-mix(in srgb,var(--accent) 24%,transparent)}100%{background:transparent}}
#side .ssec{display:flex;flex-wrap:wrap;gap:5px;padding:2px 12px 8px}
#side .ssec .ssech{flex:0 0 100%;font:600 10px/1 var(--font);letter-spacing:.12em;text-transform:uppercase;color:var(--faint);padding:4px 2px 3px}
#side .ssec button{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:2em;padding:3px 9px 3px 7px;background:color-mix(in srgb,var(--sc,var(--pp21,#888)) 13%,transparent);color:var(--ink);font:12px var(--font);cursor:pointer;opacity:.9;max-width:100%}
#side .ssec button i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--sc)}
#side .ssec button small{color:var(--faint);font-size:10.5px}
#side .ssec button:hover{opacity:1;background:color-mix(in srgb,var(--sc,var(--pp21,#888)) 22%,transparent)}
#side .ssec button.on{opacity:1;box-shadow:0 0 0 1.5px var(--sc);background:color-mix(in srgb,var(--sc) 24%,transparent)}
#side .ssec .ssnew{background:transparent;color:var(--faint);padding:3px 8px}#side .ssec .ssnew:hover{color:var(--ink);background:var(--pp14,#ffffff10)}
#side .sses{display:flex;flex-direction:column;margin:0 0 3px 30px;border-left:1px solid var(--pp49,#ffffff12)}
#side .sse{display:flex;align-items:baseline;gap:6px;width:100%;padding:2px 8px;border:0;border-radius:5px;background:transparent;color:var(--muted);font:12px var(--font);text-align:left;cursor:pointer;min-width:0}
#side .sse i{flex:none;width:6px;height:6px;border-radius:50%;background:var(--sc);align-self:center}
#side .sse .ssn{flex:none;color:var(--sc);font-weight:600;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#side .sse .sst{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--faint)}
#side .sse:hover{background:var(--pp15,#ffffff0c);color:var(--ink)}#side .sse.cur{background:var(--pp24,#ffffff12)}
#side .sh .jsfl{display:inline-flex;align-items:center;gap:5px;margin-left:8px;padding:1px 7px;border-radius:2em;background:color-mix(in srgb,var(--sc) 18%,transparent);color:var(--ink);font:11px var(--font);letter-spacing:0;text-transform:none}
#side .sh .jsfl i{width:6px;height:6px;border-radius:50%;background:var(--sc)}
#side .cal .cd.jsf{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--accent) 60%,transparent)}#side .cal .cd.jsdim{opacity:.45}
#menu .jsmdot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px;vertical-align:0}
#jsp{position:fixed;inset:0;z-index:70;display:none}#jsp.on{display:block}
#jsp .jspbox{position:absolute;width:340px;max-height:min(440px,80vh);display:flex;flex-direction:column;background:var(--pp76,#262626);border:1px solid var(--pp12,#3a3a3a);border-radius:10px;box-shadow:0 12px 40px var(--pp77,#000c);overflow:hidden}
#jsp .jsph{display:flex;align-items:baseline;gap:8px;padding:10px 14px 6px;font:600 12.5px var(--font);color:var(--ink)}#jsp .jsph span{margin-left:auto;font-weight:400;font-size:11.5px;color:var(--faint)}
#jsp .jspl{flex:1;min-height:0;overflow-y:auto;padding:2px 6px}
#jsp .jspl button{display:flex;align-items:center;gap:9px;width:100%;padding:6px 8px;border:0;border-radius:6px;background:transparent;color:var(--ink);font:13px var(--font);text-align:left;cursor:pointer}
#jsp .jspl button kbd{flex:none;width:14px;color:var(--faint);font:11px var(--mono);text-align:center}
#jsp .jspl button i{flex:none;width:10px;height:10px;border-radius:50%;background:var(--sc)}
#jsp .jspl button span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#jsp .jspl button small{flex:none;color:var(--faint);font-size:11px}
#jsp .jspl button.on,#jsp .jspl button:hover{background:color-mix(in srgb,var(--sc) 16%,var(--pp28,#ffffff08))}
#jsp .jspe{padding:6px 8px 8px;color:var(--muted);font:12.5px/1.45 var(--font)}
#jsp .jspn{display:flex;flex-direction:column;gap:8px;padding:8px 12px 6px;border-top:1px solid var(--pp78,#333)}
#jsp .jspn input{width:100%;padding:6px 9px;border:1px solid var(--pp12,#3a3a3a);border-radius:6px;background:var(--bg);color:var(--ink);font:13px var(--font);outline:0}#jsp .jspn input:focus{border-color:var(--accent)}
#jsp .jspc{display:flex;gap:7px;flex-wrap:wrap}#jsp .jspc:empty{display:none}
#jsp .jspc button{width:20px;height:20px;padding:0;border:0;border-radius:50%;background:var(--sc);cursor:pointer;opacity:.75}
#jsp .jspc button.on{opacity:1;box-shadow:0 0 0 2px var(--pp76,#262626),0 0 0 4px var(--sc)}
#jsp .jspf{padding:4px 14px 10px;color:var(--faint);font:11px var(--font)}#jsp .jspf:empty{display:none}
#jsp .jspf kbd{font:10.5px var(--mono);padding:0 3px;border-radius:3px;background:var(--pp14,#ffffff10);color:var(--muted)}
/* white (PC 1.13.0, phone 1.23.0): a white block, the writing in it black (its marks, links and cursor dark too) */
.jsboxes .jsbox.jw{background:#f4f4f4;box-shadow:inset 0 0 0 1px var(--pp79,#ffffff)}
body.phone .jsboxes .jsbox.jw{background:#ffffff}
.ed .cm-line.jsw{color:var(--pp80,#161616);caret-color:var(--pp81,#111);--ink:#161616;--muted:#4a4a4a;--faint:#858585;--accent:#5a35d4;--accent-s:#5a35d41f;--sel:#7a5cff52;--hl:#ffd54a;--sc:#1d1d1f!important}
.ed .cm-line.jsw .jsec-h{--sc:#1d1d1f!important}
/* the phone (1.21.0): only the colour behind the writing; no line round it, no name, no dot; the text on the empty page */
body.phone .jsboxes .jsbox{border-radius:18px;box-shadow:none;background:color-mix(in srgb,var(--sc) 15%,var(--bg))}
/* 1.26.0: not a colour behind the writing, a dotted line round it in the section's colour (see DOT in the code), in every theme
   (!important: over the themes' own blocks). White is the theme's writing colour (white on Dark and Black), as its writing is */
body.phone .jsboxes .jsbox{background:none!important;box-shadow:none!important;border-radius:0}
body.phone .jsboxes .jsbox.jw{--sc:var(--ink)!important}
body.phone .jsboxes .jsbox svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;will-change:transform}
body.phone .jsboxes .jsbox path{fill:none;stroke:var(--sc);stroke-width:2.6;stroke-linecap:round;stroke-dasharray:0 1;opacity:.74;transition:stroke-dashoffset .5s cubic-bezier(.2,.7,.3,1),opacity .35s}
body.phone .jsboxes .jsbox.on path{opacity:1}
body.phone .jsboxes .jsbox.jsnap path{transition:none}
@property --jsa{syntax:'<angle>';inherits:false;initial-value:360deg}
body.phone .jsboxes .jsbox.jsin svg{-webkit-mask-image:conic-gradient(from 270deg,#000 var(--jsa),transparent 0);mask-image:conic-gradient(from 270deg,#000 var(--jsa),transparent 0);animation:jsin .8s cubic-bezier(.3,.6,.3,1) both}
@keyframes jsin{from{--jsa:0deg}to{--jsa:360deg}}
@media (prefers-reduced-motion:reduce){body.phone .jsboxes .jsbox path{transition:opacity .35s}body.phone .jsboxes .jsbox.jsin svg{animation:none;-webkit-mask-image:none;mask-image:none}}
body.phone #ed .cm-line.jsh{padding:0!important;height:23px;font-size:0;line-height:0;overflow:hidden}
body.phone .ed .jsec-h{margin:0;vertical-align:top}
body.phone #ed .cm-line.jsh.jshf{height:52px;padding:15px 0 0!important;font-size:16px;line-height:24px}
body.phone #ed .cm-line.jsb.jsbe{padding-bottom:15px!important}
body.phone #ed .cm-line.jnb.jnbs{padding-top:0!important}body.phone #ed .cm-line.jnb.jnbe{padding-bottom:6px!important}
body.phone #ed .cm-line.jnbe.jend,body.phone #ed .cm-line.jsbe.jend{padding-bottom:15px!important}
body.phone #ed .cm-line.jghost{padding-top:0!important;padding-bottom:12px!important}
body.phone .ed .jtidy{padding:2px 0 10px}
body.phone .ed .jtidy .jtidyi{align-items:center;gap:12px;padding:6px 0;background:none;color:var(--faint);font:500 12px var(--font)}
body.phone .ed .jtidy .jtidyi b{flex:1;height:1px;background:color-mix(in srgb,var(--sc,var(--pp21,#888)) 26%,transparent)}
body.phone .ed .jsoth{padding:2px 0 8px;text-align:center;font:16px/1 var(--font);letter-spacing:.15em}
body.phone #jsp{background:var(--pp82,#0007)}
body.phone #jsp .jspbox{left:0;right:0;bottom:0;width:auto;max-height:calc(70*var(--vvh,1vh));border:0;border-radius:24px 24px 0 0;background:var(--sheet,var(--pp47,#2b2b2b));box-shadow:none;padding:4px 0 calc(10px + env(safe-area-inset-bottom))}
body.phone #jsp .jsph{padding:16px 20px 6px;font-size:16px}body.phone #jsp .jsph span{display:none}
body.phone #jsp .jspl{display:none}
body.phone #jsp .jspn{gap:16px;padding:8px 18px 12px;border-top:0}body.phone #jsp .jspn input{height:50px;padding:0 16px;border:0;border-radius:14px;background:var(--pp14,#ffffff10);font-size:16px}
body.phone #jsp .jspc{display:grid;grid-template-columns:repeat(6,1fr);gap:14px 0;justify-items:center}body.phone #jsp .jspc button{width:36px;height:36px;opacity:1}
body.phone #jsp .jspc button.on{box-shadow:0 0 0 3px var(--sheet,var(--pp47,#2b2b2b)),0 0 0 5px var(--sc)}
/* the sheet of colours */
#jcol .jcnm{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 18px 14px}#jcol .jcnm::-webkit-scrollbar{display:none}#jcol .jcnm:empty{display:none}
#jcol .jcnm button{flex:none;display:flex;align-items:center;gap:9px;height:42px;padding:0 16px 0 13px;border:0;border-radius:21px;background:color-mix(in srgb,var(--sc) 16%,var(--pp28,#ffffff08));color:var(--ink);font:500 15px var(--font)}
#jcol .jcnm button i{width:11px;height:11px;border-radius:50%;background:var(--sc)}#jcol .jcnm button.on{box-shadow:inset 0 0 0 1.5px var(--sc)}
#jcol .jcgr{display:grid;grid-template-columns:repeat(6,1fr);padding:0 10px 8px}
#jcol .jcgr button{height:58px;padding:0;border:0;background:transparent;display:grid;place-items:center;-webkit-tap-highlight-color:transparent}
#jcol .jcgr button i{width:40px;height:40px;border-radius:50%;background:var(--sc);transition:transform .12s}#jcol .jcgr button:active i{transform:scale(.88)}
#jcol .jcgr button.on i{box-shadow:0 0 0 3px var(--sheet,var(--pp47,#2b2b2b)),0 0 0 5.5px var(--sc)}
#jcol .jcgr .jcno i{background:linear-gradient(135deg,transparent calc(50% - 1px),#fb464c calc(50% - 1px),#fb464c calc(50% + 1px),transparent calc(50% + 1px)),var(--pp24,#ffffff12)}#jcol .jcgr .jcno.on i{box-shadow:0 0 0 3px var(--sheet,var(--pp47,#2b2b2b)),0 0 0 5.5px var(--pp21,#888)}
#jcol .jcin{display:flex;align-items:center;gap:12px;width:calc(100% - 24px);height:52px;margin:2px 12px 0;padding:0 14px;border:0;border-radius:16px;background:var(--pp29,#ffffff0a);color:var(--ink);font:500 16px var(--font);text-align:left}#jcol .jcin[hidden]{display:none}
#jcol .jcin i{flex:none;width:12px;height:12px;border-radius:50%;background:var(--sc)}#jcol .jcin span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#jcol .jcin svg{color:var(--muted)}#jcol .jcin:active{background:var(--pp37,#ffffff16)}
body.phone #side .ssec{padding:4px 12px 10px;gap:7px}body.phone #side .ssec button{padding:6px 12px 6px 9px;font-size:13.5px}
body.phone #side .sse{padding:7px 8px;font-size:13.5px}
#jgo{position:fixed;left:50%;bottom:76px;z-index:31;display:none;place-items:center;width:42px;height:42px;margin-left:-21px;padding:0;border:0;border-radius:50%;background:color-mix(in srgb,var(--pp61,#3a3a3a) 72%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:var(--ink);box-shadow:0 0 0 1px var(--pp83,#ffffff14),0 4px 16px var(--pp84,#0007)}
#jgo.on{display:grid}#jgo.up svg{transform:rotate(180deg)}#jgo:active{filter:brightness(1.2)}
`;

  /* ---------- the start (called by the page's boot, once its functions are there) ---------- */
  function init() {
    if (S.inited) return; S.inited = true;
    const st = document.createElement('style'); st.id = 'jseccss'; st.textContent = CSS; document.head.append(st);
    if (window.JTL) JTL.init();
    // the phone's Back (1.14.0): the section picker closes (it used to send Journal away with the picker still open); with
    // nothing else open, one kind shown goes back to everything
    const jb = window.jBack; window.jBack = () => {
      if (S.pick && !(typeof menuOn === 'function' && menuOn())) { pickClose(true); return true }
      if (jb && jb()) return true;
      if (S.filter) { setFilter(null); return true }
      return false;
    };
    const sd = window.sideDraw; window.sideDraw = function () {
      let c = null; try { c = sideCtx() } catch (x) { console.warn('sections side', x) }
      window.sideRow = c ? (e => { try { return sideRowHtml(c, e) } catch (x) { c.bad = true; return '' } }) : null;
      let r; try { r = sd.apply(this, arguments) } finally { window.sideRow = null }
      if (c && c.bad) c.used = false;
      try { sideAfter(c) } catch (x) { console.warn('sections side', x) } return r };
    const cd = window.calDraw; window.calDraw = function () { const r = cd.apply(this, arguments); try { calAfter() } catch (x) { console.warn('sections calendar', x) } return r };
    // the PC: when the window went away (its ✕ hides it in the tray)
    const jc = window.jClose; if (typeof jc === 'function') window.jClose = function () { S.awayAt = Date.now(); return jc.apply(this, arguments) };
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!S.awayAt) S.awayAt = Date.now() } else if (!PHONE && S.pending && S.booted) front('back') });
    if (PHONE) {
      $('#col').addEventListener('scroll', jumpCheck, { passive: true });
      // the keyboard coming up (the page made shorter): where you write stays in view
      addEventListener('jkb', jumpCheck);   // (1.22.1: on Android 11 and later the keyboard lies over the page instead, jctl.js jKb)
      let h = innerHeight; addEventListener('resize', () => { const v = view(); const was = h; h = innerHeight; if (v && v.hasFocus && innerHeight < was) requestAnimationFrame(() => v.dispatch({ effects: EditorView.scrollIntoView(v.state.selection.main.head, { y: 'nearest', yMargin: 60 }) })); jumpCheck() });
    }
    // Esc (anywhere but a box being written in): everything shown again
    document.addEventListener('keydown', e => { if (e.key !== 'Escape' || !S.filter || S.pick || e.defaultPrevented) return; const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') || $('#menu').style.display === 'block' || document.querySelector('.modal.on')) return; e.preventDefault(); setFilter(null) });
    $('#side .stl').addEventListener('click', e => {
      const b = e.target.closest('.sse'); if (!b) return; e.stopPropagation();
      const v = view(); if (!v) return; const s = parse(v.state.doc).all.find(x => x.from === +b.dataset.s); if (s) goSec(s);
    }, true);
  }

  return { init, isSec, deco, next, shown: shownE, ext, opened, shownAgain, quiet, peer, afterSync, front, pick: pickOpen, pickKey: () => pickOpen(),
    start, startColour, colSheet, plain, sectionAt, goSec, setFilter, rename, recolour, parse, resolve, rec, spot, tidyFor, lastw: () => S.lastw, S, SECRE, keyOf,
    grouped: (D, date) => { try { return parse(D).byDate.has(date) } catch (x) { return false } }, spans };
})();
