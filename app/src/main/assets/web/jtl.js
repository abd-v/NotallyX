// Journal: timelines in a day. PC 1.13.0, phone 1.23.0.
// The same file in the PC page and the Android page (app/src/main/assets/web/jtl.js), loaded after cm.js and before jsec.js,
// which calls it (JTL.deco, JTL.ext, JTL.init, the chips) and keeps its lines as parts of the day (atomic, not typed into).
//
// User, 2027-01-01: "Add a timeline system for my sleep and wake cycle. Theres a timeline where I put when I woke up, where I
// should sleep and when I slept, and highlight for how long I be been sleeping, its an element for the day section, something
// like a color section integrated that way, it can be deleted and such." Then: "Add other timelines for different things".
//
// A timeline is one line of the day, right under its date (a day's timelines one after another):
//   ◷ Sleep · woke 07:30 · sleep by 23:00 · slept 00:45
//   ◷ {b} Study · 09:00-11:30 · 14:00-
// Sleep keeps when you woke, when you meant to sleep, and when you slept; a time earlier than the waking is after midnight.
// The night's sleep runs from the day before's "slept" to this day's "woke": drawn as a bar, its length by the name.
// Any other timeline has a colour (a section's letter) and a name, and its times from-to; "14:00-" is still going (drawn to
// now, and Stop ends it). A day's timelines are drawn as one block under the date, a row each, on one axis; a tap on a row
// opens it (the times, Now, Start/Stop, Delete with Undo). In Journal.md they are plain lines, so they sync and read well in
// any app; an older Journal shows them as text.
//
// Phone 1.27.0 (user, 2027-01-02: "improve the timeline ability, make it like a colour section of its own, when you type it shows
// the hour in which you types and loggs it in the timeline", then "Its fully editable, you don't have to record and such, you can
// edit the time yourself, its purpose is to log at which tim[e]"): a timeline section, a colour section whose name begins with the
// clock, that you write in:
//   ### {b} ◷ Day log
//   09:40 Coffee with Sam
//   11:15 Started the report
// A line begun in it gets the time it was begun at its front, as plain text (put there once the word being typed is done, so the
// keyboard is never interrupted); change or take it out as any text, or from the section's timeline. The section's own line is
// drawn as its timeline: a dot at each time. An older Journal (and the PC until it has this file) shows it as a colour section
// named "◷ Day log" with its lines as they are.
'use strict';
const JTL = window.JTL = (() => {
  const { Decoration, WidgetType, EditorView } = CM;
  const MK = '\u25F7', DAYM = 1440, DATE = /^## \d{4}-\d{2}-\d{2}/;
  const S = { run: false, w: 0, ed: null, cache: new Map(), inited: false };
  const tm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); if (!m) return null; const h = +m[1], n = +m[2]; return h < 24 && n < 60 ? h * 60 + n : null };
  const hhmm = n => { n = ((Math.round(n) % DAYM) + DAYM) % DAYM; return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}` };
  const keyOf = n => String(n || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const clean = n => String(n || '').replace(/[·{}\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  const nowM = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() };
  const addDay = (s, k) => { const d = dateObj(s); d.setDate(d.getDate() + k); return dayOf(d) };
  const dur = n => { n = Math.max(0, Math.round(n)); const h = Math.floor(n / 60), m = n % 60; return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m` };

  /* ---------- a line read as a timeline (null: it is not one, and stays text) ---------- */
  function parse(t) {
    if (!t || t.charCodeAt(0) !== 0x25F7 || t.charCodeAt(1) !== 32) return null;
    let r = S.cache.get(t); if (r !== undefined) return r;
    r = read(t); if (S.cache.size > 500) S.cache.clear(); S.cache.set(t, r); return r;
  }
  function read(t) {
    let rest = t.slice(2).replace(/[ \t]+$/, ''), c = '';
    const cm = /^\{([a-z])\} /.exec(rest); if (cm) { c = cm[1]; rest = rest.slice(4) }
    const bits = rest.split(' · '), name = bits[0].trim(); if (!name || /[{}·]/.test(name)) return null;
    const o = { c, name, key: keyOf(name), sleep: !c && keyOf(name) === 'sleep', woke: null, by: null, slept: null, spans: [] };
    for (const b of bits.slice(1)) {
      const p = b.trim();
      if (o.sleep) { const m = /^(woke|sleep by|slept) (\d{1,2}:\d{2})$/.exec(p); if (!m) return null; const f = m[1] === 'sleep by' ? 'by' : m[1], v = tm(m[2]); if (v == null || o[f] != null) return null; o[f] = v }
      else { const m = /^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})?$/.exec(p); if (!m) return null; const a = tm(m[1]), z = m[2] ? tm(m[2]) : null; if (a == null || (m[2] && z == null)) return null; o.spans.push({ a, b: z }) }
    }
    return o;
  }
  function fmt(o) {
    if (o.sleep) return MK + ' Sleep' + (o.woke != null ? ' · woke ' + hhmm(o.woke) : '') + (o.by != null ? ' · sleep by ' + hhmm(o.by) : '') + (o.slept != null ? ' · slept ' + hhmm(o.slept) : '');
    return MK + ' ' + (o.c ? `{${o.c}} ` : '') + clean(o.name) + o.spans.map(s => ' · ' + hhmm(s.a) + '-' + (s.b != null ? hhmm(s.b) : '')).join('');
  }
  // a day's timelines: the lines right under an entry's date that are timelines
  function rowsOf(D, e) {
    const out = [], last = D.lineAt(Math.min(e.to, D.length)).number;
    for (let n = D.lineAt(e.hto).number + 1; n <= last; n++) { const L = D.line(n), o = parse(L.text); if (!o) break; out.push({ ...o, n, from: L.from, to: L.to }) }
    return out;
  }
  // is line n one of a day's timelines (a timeline with only timelines between it and a date)?
  function isRow(D, n) {
    if (n < 2 || n > D.lines || !parse(D.line(n).text)) return false;
    for (let k = n - 1, i = 0; k >= 1 && i < 40; k--, i++) { const t = D.line(k).text; if (DATE.test(t)) return true; if (!parse(t)) return false }
    return false;
  }
  // where a day's writing begins: the start of the line after its date and its timelines
  function after(D, e) { const r = rowsOf(D, e); return r.length ? Math.min(D.length, r[r.length - 1].to + 1) : Math.min(D.length, e.hto + 1) }
  // each date's timelines (the first of its entries that has some), read once for a text
  const BYD = new WeakMap();
  function byDate(D) {
    let m = BYD.get(D); if (m) return m; m = new Map();
    for (const e of entries(D)) { const have = m.get(e.date); if (have && have.length) continue; const r = rowsOf(D, e); if (r.length || !have) m.set(e.date, r.map(x => ({ ...x, e }))) }
    BYD.set(D, m); return m;
  }
  const rowOf = (D, date, key) => (byDate(D).get(date) || []).find(r => r.key === key) || null;
  const sleepOf = (D, date) => rowOf(D, date, 'sleep');

  /* ---------- a day drawn: its rows on one axis ---------- */
  function sleepAbs(o) { const r = o.woke != null ? o.woke : 720, f = v => v == null ? null : v < r ? v + DAYM : v; return { w: o.woke, b: f(o.by), s: f(o.slept) } }
  // running: an open span is drawn to now (now: minutes from the day's midnight)
  function model(D, date, rows, now) {
    const M = { date, rows: [], lo: 0, hi: 0, run: false }, pts = [];
    for (const r of rows) {
      if (r.sleep) {
        const a = sleepAbs(r), y = sleepOf(D, addDay(date, -1)), t = sleepOf(D, addDay(date, 1));
        const ps = y && y.slept != null ? sleepAbs(y).s - DAYM : null, nw = t && t.woke != null ? t.woke + DAYM : null;
        const before = ps != null && a.w != null && a.w - ps > 0 && a.w - ps < 20 * 60 ? [ps, a.w] : null;
        const aft = a.s != null && nw != null && nw - a.s > 0 && nw - a.s < 20 * 60 ? [a.s, nw] : null;
        M.rows.push({ k: 'sleep', key: r.key, name: 'Sleep', c: 'i', w: a.w, b: a.b, s: a.s, before, after: aft, tot: before ? before[1] - before[0] : null });
        pts.push(a.w, a.b, a.s, before && before[0], aft && aft[1]);
      } else {
        const sp = r.spans.map(x => { const run = x.b == null, b = run ? (now != null && now >= x.a && now - x.a < DAYM ? now : null) : x.b < x.a ? x.b + DAYM : x.b; return { a: x.a, b, run } });
        if (sp.some(x => x.run && x.b != null)) M.run = true;
        M.rows.push({ k: 'span', key: r.key, name: r.name, c: r.c || 'a', sp, tot: sp.reduce((n, x) => n + (x.b != null ? x.b - x.a : 0), 0) });
        for (const x of sp) pts.push(x.a, x.b);
      }
    }
    const v = pts.filter(x => x != null);
    if (!v.length) { M.lo = 6 * 60; M.hi = 24 * 60 }
    else {
      let lo = Math.floor((Math.min(...v) - 20) / 60) * 60, hi = Math.ceil((Math.max(...v) + 20) / 60) * 60;
      if (hi - lo < 12 * 60) { const x = 12 * 60 - (hi - lo); lo -= Math.floor(x / 120) * 60; hi = lo + 12 * 60 }
      M.lo = lo; M.hi = hi;
    }
    return M;
  }
  // Lucide icons (ISC licence, as the rest of the phone's icons)
  const ICO = { sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
    bed: '<path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/>',
    gantt: '<path d="M10 6h8"/><path d="M12 16h6"/><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M8 11h7"/>',
    play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>', stop: '<rect width="18" height="18" x="3" y="3" rx="2"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', pen: '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>' };
  const svg = (k, s, w) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;
  // one row: its name (and how long), its bars and marks on the axis, the times under them. W: the axis's width in px, to
  // keep the times from running into each other (at most two lines of them; one that fits nowhere is left out)
  function rowHtml(M, r, W) {
    const span = M.hi - M.lo, X = t => (t - M.lo) / span * 100, P = t => Math.max(0, Math.min(100, X(t)));
    const bar = (a, b, cls) => `<i class="jtlbar${cls ? ' ' + cls : ''}" style="left:${P(a).toFixed(2)}%;width:${Math.max(0, P(b) - P(a)).toFixed(2)}%"></i>`;
    let tr = ''; const L = [];
    if (r.k === 'sleep') {
      if (r.before) tr += bar(r.before[0], r.before[1], 'jtlzz');
      if (r.after) tr += bar(r.after[0], r.after[1], 'jtlzz');
      if (r.w != null && r.s != null) tr += `<i class="jtlaw" style="left:${P(r.w).toFixed(2)}%;width:${Math.max(0, P(r.s) - P(r.w)).toFixed(2)}%"></i>`;
      if (r.b != null) { tr += `<i class="jtlby" style="left:${P(r.b).toFixed(2)}%"></i>`; L.push({ t: r.b, s: hhmm(r.b), i: 'bed', p: 1 }) }
      if (r.w != null) { tr += `<i class="jtlpt jtlwk" style="left:${P(r.w).toFixed(2)}%"></i>`; L.push({ t: r.w, s: hhmm(r.w), i: 'sun', p: 2 }) }
      if (r.s != null) { tr += `<i class="jtlpt jtlsl" style="left:${P(r.s).toFixed(2)}%"></i>`; L.push({ t: r.s, s: hhmm(r.s), i: 'moon', p: 2 }) }
    } else for (const x of r.sp) {
      if (x.b != null) tr += bar(x.a, x.b, x.run ? 'jtlrun' : ''); else tr += `<i class="jtlpt jtlst" style="left:${P(x.a).toFixed(2)}%"></i>`;
      L.push({ t: x.a, s: hhmm(x.a), p: 2 });
      if (x.b != null && !x.run) L.push({ t: x.b, s: hhmm(x.b), p: 1, one: true });
    }
    return `<div class="jtlh"><b>${esc(r.name)}</b>${r.tot ? `<span>${dur(r.tot)}</span>` : ''}</div><div class="jtlt">${tr}</div>` + lanesHtml(L, P, W);
  }
  // the times under an axis, in at most two lines, never one over another (one that fits nowhere is left out)
  function lanesHtml(L, P, W) {
    const lanes = [[], []], out = [[], []];
    for (const l of L.map((l, o) => ({ ...l, o })).sort((a, b) => b.p - a.p || a.o - b.o)) {
      const lw = (l.i && ICO[l.i] ? 15 : 0) + l.s.length * 6.8 + 6, px = P(l.t) / 100 * W;
      let a = px - lw / 2, an = 'c'; if (a < 0) { a = 0; an = 'l' } else if (a + lw > W) { a = W - lw; an = 'r' }
      const z = a + lw, k = (l.one ? [0] : [0, 1]).find(k => lanes[k].every(([p, q]) => z + 5 <= p || a >= q + 5));
      if (k == null) continue; lanes[k].push([a, z]);
      const pos = an === 'l' ? 'left:0' : an === 'r' ? 'right:0' : `left:${P(l.t).toFixed(2)}%;transform:translateX(-50%)`;
      out[k].push(`<span style="${pos}">${l.i && ICO[l.i] ? svg(l.i, 11) : ''}${l.s}</span>`);
    }
    return out.filter((x, k) => x.length || k === 0).map(x => `<div class="jtll">${x.join('')}</div>`).join('');
  }
  class TLW extends WidgetType {
    constructor(M) { super(); this.M = M; this.s = JSON.stringify(M) }
    eq(x) { return x.s === this.s }
    toDOM() {
      const M = this.M, e = document.createElement('div'); e.className = 'jtl';
      e.innerHTML = `<div class="jtlb">${M.rows.map((r, i) => `<div class="jtlr" data-i="${i}" role="button" aria-label="${esc(r.name)} timeline" style="--tc:${cvar(r.c)}">${rowHtml(M, r, M.w || 320)}</div>`).join('')}</div>`;
      const row = ev => { const x = ev.target.closest && ev.target.closest('.jtlr'); return x ? M.rows[+x.dataset.i] : null };
      e.addEventListener('mousedown', ev => ev.preventDefault());
      e.addEventListener('click', ev => { const r = row(ev); if (r) { ev.preventDefault(); edit(M.date, r.key, ev.target.closest('.jtlr')) } });
      e.addEventListener('contextmenu', ev => { const r = row(ev); if (r) { ev.preventDefault(); edit(M.date, r.key, ev.target.closest('.jtlr')) } });
      return e;
    }
    get estimatedHeight() { return 18 + this.M.rows.length * 66 }
    ignoreEvent() { return true }
  }
  // called by jsec.js's deco (the page's decorations, main journal only): each day's timelines on and around the screen
  function deco(st, E, out) {
    const D = st.doc, W = typeof winOf === 'function' ? winOf(st, true) : { from: 0, to: D.length };
    const today = dayOf(new Date()), yest = addDay(today, -1), nm = nowM(); let run = false;
    for (const e of E) {
      if (e.to < W.from || e.from > W.to || !shown(e)) continue;
      const rows = rowsOf(D, e); if (!rows.length) continue;
      const M = model(D, e.date, rows, e.date === today ? nm : e.date === yest ? nm + DAYM : null); M.w = S.w;
      if (M.run) run = true;
      out.push(Decoration.replace({ widget: new TLW(M), block: true }).range(rows[0].from, rows[rows.length - 1].to));
    }
    S.run = run;
  }
  // the axis's width: the writing's width, kept up to date (a change draws the rows again, their times placed anew)
  const widthPlugin = CM.ViewPlugin.fromClass(class {
    constructor(v) { this.v = v; this.m = { key: this, read: () => this.read(), write: w => this.write(w) }; v.requestMeasure(this.m) }
    update(u) { if (u.geometryChanged) u.view.requestMeasure(this.m) }
    read() { const c = this.v.contentDOM, cs = getComputedStyle(c); return c.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0) }
    write(w) { if (!this.v.state.facet(MAINF) || !(w > 60)) return; if (Math.abs(w - S.w) > 6) { S.w = Math.round(w); setTimeout(() => { if (typeof redraw === 'function') redraw() }, 0) } }
  });

  /* ---------- phone 1.27.0: timeline sections, written in, each line with its time ---------- */
  const LOGN = /^\u25F7(?:[ \t]+|$)/, STAMP = /^(\d{1,2}):([0-5]\d)(?=[ \t]|$)/;
  const isLog = raw => LOGN.test(raw || '');
  const logName = raw => String(raw || '').replace(LOGN, '').trim() || 'Timeline';
  // the time a line begins with (09:40, or 9:40), as minutes
  function stampOf(t) { const m = STAMP.exec(t || ''); if (!m || +m[1] > 23) return null; return { t: +m[1] * 60 + +m[2], len: m[0].length } }
  // a section's lines that begin with a time (s: a section as jsec.js reads it)
  function logEntries(D, s) {
    const out = [], z = Math.min(D.lines, Math.max(s.line, s.lastT || s.last || s.line));
    for (let n = s.line + 1; n <= z; n++) { const L = D.line(n), m = stampOf(L.text); if (m) out.push({ n, from: L.from, t: m.t, len: m.len, text: L.text.slice(m.len).trim() }) }
    return out;
  }
  // its axis: from the hour before its first time to the hour after its last (now too, today), six hours at the least
  function logModel(D, s) {
    const today = dayOf(new Date()), now = s.e && s.e.date === today ? nowM() : null, E = logEntries(D, s);
    const v = E.map(x => x.t); if (now != null) v.push(now);
    let lo, hi;
    if (!v.length) { lo = 9 * 60; hi = 15 * 60 }
    else { lo = Math.floor((Math.min(...v) - 10) / 60) * 60; hi = Math.ceil((Math.max(...v) + 10) / 60) * 60 }
    if (hi - lo < 360) { const x = 360 - (hi - lo); lo -= Math.floor(x / 120) * 60; hi = lo + 360 }
    if (lo < 0) { hi -= lo; lo = 0 } if (hi > DAYM) { lo = Math.max(0, lo - (hi - DAYM)); hi = DAYM }
    return { k: 'log', date: s.e ? s.e.date : '', key: s.key, name: logName(s.raw), c: s.c || 'a', lo, hi, now, pts: E.map(x => ({ t: x.t, n: x.n })) };
  }
  function logHtml(M, W) {
    const span = M.hi - M.lo, P = t => Math.max(0, Math.min(100, (t - M.lo) / span * 100)), L = [];
    let tr = '';
    if (M.pts.length > 1) { const a = Math.min(...M.pts.map(x => x.t)), b = Math.max(...M.pts.map(x => x.t)); tr += `<i class="jtlaw jtlla" style="left:${P(a).toFixed(2)}%;width:${(P(b) - P(a)).toFixed(2)}%"></i>` }
    if (M.now != null) tr += `<i class="jtlnow" style="left:${P(M.now).toFixed(2)}%"></i>`;
    for (const x of M.pts) { tr += `<i class="jtlpt jtllg" style="left:${P(x.t).toFixed(2)}%"></i>`; L.push({ t: x.t, s: hhmm(x.t), p: 2 }) }
    return `<div class="jtlh"><b>${esc(M.name)}</b></div><div class="jtlt">${tr}</div>` + lanesHtml(L, P, W);
  }
  // the section's own line, drawn as its timeline (a tap opens its times)
  class LogW extends WidgetType {
    constructor(M) { super(); this.M = M; this.s = JSON.stringify(M) }
    eq(x) { return x.s === this.s }
    toDOM() {
      const M = this.M, e = document.createElement('span'); e.className = 'jtls'; e.setAttribute('role', 'button'); e.setAttribute('aria-label', `${M.name}: its times`);
      e.style.setProperty('--tc', M.c === 'w' && PHONE ? 'var(--ink)' : cvar(M.c)); e.innerHTML = logHtml(M, M.w || 320);   // (white: the theme's writing colour, as its dotted line)
      e.addEventListener('mousedown', ev => ev.preventDefault());
      e.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); edit(M.date, M.key, e, { log: true }) });
      return e;
    }
    ignoreEvent() { return true }
  }
  function logHead(D, s) { const M = logModel(D, s); M.w = Math.max(160, (S.w || 320) - (PHONE ? 4 : 0)); return new LogW(M) }
  const logSec = (D, date, key) => { try { return ((JSEC.parse(D).byDate.get(date)) || []).find(s => s.key === key && s.tl) || null } catch (x) { return null } };
  // the section a place is in, if it is a timeline section and the place is under its line
  const logAt = (D, pos) => { const s = window.JSEC && JSEC.sectionAt(D, pos); return s && s.tl && D.lineAt(pos).number > s.line ? s : null };
  // a line begun in a timeline section (empty before, written in by a key) waits for its time until the word being typed is done:
  // the time goes in at the line's front when the keyboard is not in the middle of a word (or the line is left), the time the
  // line was begun
  const PEND = []; let pendT = 0;
  function watch(u) {
    if (!u.state.facet(MAINF)) return;
    if (u.docChanged) for (const tr of u.transactions) {
      if (!tr.docChanged) continue;
      for (const p of PEND) p.pos = tr.changes.mapPos(p.pos, -1);
      const typed = tr.isUserEvent('input') && !tr.isUserEvent('input.paste') && !tr.isUserEvent('input.drop');
      if (!typed) continue;
      const D0 = tr.startState.doc, D1 = tr.state.doc;
      tr.changes.iterChangedRanges((fa, ta, fb) => {
        const L0 = D0.lineAt(fa); if (ta > L0.to || L0.text.trim()) return;
        const L1 = D1.lineAt(fb); if (!L1.text.trim() || stampOf(L1.text) || !logAt(D1, L1.from)) return;
        if (!PEND.some(p => p.pos === L1.from)) PEND.push({ pos: L1.from, t: nowM() });
      });
    }
    if (!PEND.length) return;
    const h = u.state.doc.lineAt(u.state.selection.main.head).from;
    soon(u.view, PEND.some(p => p.pos === h) ? 450 : 0);
  }
  function soon(v, ms) { clearTimeout(pendT); pendT = setTimeout(() => stamp(v), ms) }
  function stamp(v) {
    pendT = 0; if (!PEND.length || !v.state.facet(MAINF)) return;
    if (v.composing) return;                                                   // the word is still being typed: at its end
    const D = v.state.doc, ch = [], seen = new Set();
    for (const p of PEND.splice(0)) {
      if (p.pos > D.length) continue; const L = D.lineAt(p.pos); if (L.from !== p.pos || seen.has(L.from)) continue; seen.add(L.from);
      if (!L.text.trim() || stampOf(L.text) || !logAt(D, L.from)) continue;
      ch.push({ from: L.from, insert: hhmm(p.t) + ' ' });
    }
    if (ch.length) v.dispatch({ changes: ch, userEvent: 'timeline.stamp' });
  }
  // a line's time changed (or taken out: null) from the section's timeline
  function setStamp(n, t) {
    const v = view(); if (!v) return; const D = v.state.doc; if (n < 1 || n > D.lines) return;
    const L = D.line(n), m = stampOf(L.text); if (!m) return;
    const to = t == null ? L.from + m.len + (/^[ \t]/.test(L.text.slice(m.len)) ? 1 : 0) : L.from + m.len;
    v.dispatch({ changes: { from: L.from, to, insert: t == null ? '' : hhmm(t) }, userEvent: 'timeline' });
  }
  // a new line in the section, with the time now, ready to write on
  function logNow(date, key) {
    const v = view(); if (!v) return; let D = v.state.doc; const s = logSec(D, date, key); if (!s) return;
    const z = Math.max(s.line, s.lastT || s.line), Lz = D.line(z), t = hhmm(nowM()) + ' ';
    const blank = z > s.line && !Lz.text.trim();
    const ins = blank ? { from: Lz.from, to: Lz.to, insert: t } : { from: Lz.to, insert: '\n' + t };
    v.dispatch({ changes: ins, selection: { anchor: ins.from + ins.insert.length }, effects: EditorView.scrollIntoView(ins.from, { y: 'center' }), userEvent: 'timeline' });
    v.focus(); if (PHONE && J.host && J.host.keyboard) { try { J.host.keyboard() } catch (x) { } }
  }
  // the journal's timeline sections, the latest used first
  function logKinds(D) { try { return [...JSEC.parse(D).kinds.values()].filter(k => isLog(k.name)).sort((a, b) => b.last.localeCompare(a.last) || b.n - a.n) } catch (x) { return [] } }

  /* ---------- making, changing, deleting ---------- */
  const view = () => J.view;
  function toJournal() { if (T.cur !== T.list[0]) tabAct(T.list[0], { focus: false }); if (PHONE && typeof phoneClose === 'function') phoneClose() }
  // the kinds offered: Sleep, the journal's own timelines (the newest first), Study and Gym (in the colour of a colour section
  // of that name, if there is one)
  function kinds(D) {
    const out = [{ key: 'sleep', name: 'Sleep', c: 'i', sleep: true }], seen = new Set(['sleep']);
    const secC = n => { try { const k = window.JSEC && JSEC.parse(D).kinds.get(keyOf(n)); return k && k.c } catch (x) { return '' } };
    const add = (name, c) => { const k = keyOf(name); if (!k || seen.has(k)) return; seen.add(k); out.push({ key: k, name, c: c || 'a' }) };
    for (const rows of byDate(D).values()) for (const r of rows) if (!r.sleep) add(r.name, r.c);
    add('Study', secC('Study') || 'b'); add('Gym', secC('Gym') || 'g');
    return out;
  }
  // the latest "sleep by" before that day: a new Sleep timeline starts with it
  function lastBy(D, date) { for (const [d, rows] of byDate(D)) { if (d >= date) continue; const s = rows.find(r => r.sleep); if (s && s.by != null) return s.by } return null }
  // the day a kind goes to: today; Sleep just after midnight (before 5:00) the day before, if it has an entry (the night you are in)
  function dayFor(D, k) { const today = dayOf(new Date()), y = addDay(today, -1); if (k.sleep && new Date().getHours() < 5 && byDate(D).has(y)) return y; return today }
  // a kind in the day (today): opened if the day has it, else put in it first
  function go(k, anchor) {
    const v = view(); if (!v || !k) return; toJournal();
    if (keyOf(k.name) === 'sleep' && !k.c) k = { key: 'sleep', name: 'Sleep', sleep: true };
    const date = dayFor(v.state.doc, k);
    if (!rowOf(v.state.doc, date, k.key) && !add(k, date)) return;
    edit(date, k.key, anchor || null);
  }
  const dayList = (D, date) => entries(D).filter(x => x.date === date);
  function add(k, date) {
    const v = view(); let D = v.state.doc, g = dayList(D, date);
    if (!g.length) { if (date !== dayOf(new Date())) return false; if (PHONE && typeof dayGo === 'function') dayGo(); else newEntry(); D = v.state.doc; g = dayList(D, date); if (!g.length) return false }
    const e = g.find(x => rowsOf(D, x).length) || g[0], rows = rowsOf(D, e);
    if (rows.some(r => r.key === k.key)) return true;
    const o = k.sleep ? { sleep: true, woke: null, by: lastBy(D, date), slept: null } : { sleep: false, c: k.c || 'a', name: clean(k.name), spans: [] };
    const at = rows.length ? rows[rows.length - 1].to : e.hto;
    // a line to write on stays under the timelines (at the day's end, a new empty one)
    v.dispatch({ changes: { from: at, insert: '\n' + fmt(o) + (at >= e.to ? '\n' : '') }, userEvent: 'timeline' });
    return true;
  }
  function change(date, key, fn) {
    const v = view(); if (!v) return; const D = v.state.doc, r = rowOf(D, date, key); if (!r) { close(false); return }
    const o = { ...r, spans: r.spans.map(x => ({ ...x })) }; if (fn(o) === false) return;
    o.spans.sort((a, b) => a.a - b.a);
    const t = fmt(o); if (t !== D.line(r.n).text) v.dispatch({ changes: { from: r.from, to: r.to, insert: t }, userEvent: 'timeline' });
  }
  function del(date, key) {
    const v = view(); if (!v) return; const D = v.state.doc, r = rowOf(D, date, key); if (!r) return;
    close(false);
    v.dispatch({ changes: { from: r.from - 1, to: r.to }, userEvent: 'timeline.remove' });
    toast(`${r.sleep ? 'Sleep' : r.name} timeline deleted`, { t: 'Undo', fn: () => undo(v) });
  }
  // the PC: a menu of the kinds where it is asked for (Alt+T: at the cursor); the phone: the sheet of colours has them
  function choose(x, y) {
    const v = view(); if (!v) return true;
    if (PHONE) { if (window.JSEC && JSEC.colSheet) JSEC.colSheet({}); return true }
    if (x == null) { const c = v.coordsAtPos(v.state.selection.main.head); x = c ? c.left : innerWidth / 2 - 100; y = c ? c.bottom + 6 : innerHeight / 3 }
    const D = v.state.doc, K = kinds(D), has = new Set((byDate(D).get(dayOf(new Date())) || []).map(r => r.key));
    menuAt(x, y, [...K.map(k => ({ t: (has.has(k.key) ? '✓ ' : '') + k.name, fn: () => go(k) })), '-', { t: 'New timeline…', fn: () => edit(null, null, null, { fresh: true }) }]);
    const m = $('#menu'); [...m.querySelectorAll('button')].slice(0, K.length).forEach((b, i) => { const d = document.createElement('i'); d.className = 'jsmdot'; d.style.background = cvar(K[i].c); b.prepend(d) });
    return true;
  }
  // the phone's sheet of colours: a row of the kinds at its top (jsec.js colSheet), each a tap away
  function chips(D) {
    const today = dayOf(new Date()), has = new Set((byDate(D).get(today) || []).map(r => r.key));
    let hasL = new Set(); try { hasL = new Set(((JSEC.parse(D).byDate.get(today)) || []).filter(s => s.tl).map(s => s.key)) } catch (x) { }
    return `<span class="jtlci" aria-hidden="true">${svg('gantt', 18)}</span>`
      + logKinds(D).map(k => `<button type="button" data-tl="log:${esc(k.key)}" class="jtlcl${hasL.has(k.key) ? ' on' : ''}" style="--tc:${cvar(k.c || 'a')}">${svg('clock', 15)}${esc(logName(k.name))}</button>`).join('')
      + kinds(D).map(k => `<button type="button" data-tl="${esc(k.key)}" class="${has.has(k.key) ? 'on' : ''}" style="--tc:${cvar(k.c)}">${k.sleep ? svg('moon', 15) : '<i></i>'}${esc(k.name)}</button>`).join('')
      + `<button type="button" data-tl="" class="jtlcn" aria-label="New timeline">${svg('plus', 17)}</button>`;
  }
  function chip(key) {
    const v = view(); if (!v) return; if (!key) { edit(null, null, null, { fresh: true }); return }
    if (key.startsWith('log:')) { const k = logKinds(v.state.doc).find(x => x.key === key.slice(4)); if (k && window.JSEC) JSEC.start(k); return }
    const k = kinds(v.state.doc).find(x => x.key === key); if (k) go(k);
  }

  /* ---------- a timeline opened: the phone's sheet, the PC's box by the row ---------- */
  function edEl() {
    let el = $('#jtle'); if (el) return el;
    el = document.createElement('div'); el.id = 'jtle'; el.className = PHONE ? 'jsheet' : 'jtlpop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Timeline');
    el.innerHTML = '<div class="jshb"><div class="jshg"></div><div class="jtein"></div></div>';
    document.body.append(el);
    el.addEventListener('mousedown', e => { if (e.target === el) { e.preventDefault(); close(true) } else if (!e.target.closest('input')) e.preventDefault() });
    el.addEventListener('click', onClick); el.addEventListener('change', onChange);
    el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true) } else if (e.key === 'Enter' && e.target.classList.contains('jtenm')) { e.preventDefault(); make() } });
    if (PHONE && window.JCTL && JCTL.sheetDrag) JCTL.sheetDrag(el, () => close(true));
    return el;
  }
  // date, key: the timeline; o.fresh: a new kind named (its name and colour)
  function edit(date, key, anchor, o) {
    const v = view(); if (!v) return; o = o || {};
    const el = edEl(), back = S.ed ? S.ed.back : document.activeElement;
    S.ed = { date, key, el, fresh: !!o.fresh, log: !!o.log, kd: 'log', c: o.c || nextC(v.state.doc), sig: '', back };
    draw(true); el.classList.add('on');
    if (PHONE && window.JCTL && JCTL.handleOff) JCTL.handleOff();   // the cursor's handle is not drawn over the sheet
    // the phone: Android moves the page to the cursor at a tap while the writing has the focus; it stays where it was
    if (PHONE && window.JCTL && JCTL.hold && !o.keep) { const k = JCTL.hold(); S.ed.keep = k; setTimeout(k, 60); setTimeout(k, 350) } else if (o.keep) S.ed.keep = o.keep;
    if (!PHONE) {
      const box = el.querySelector('.jshb'), r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
      let x = r ? r.left : innerWidth / 2 - 180, y = r ? r.bottom + 8 : innerHeight / 4;
      box.style.left = Math.max(8, Math.min(x, innerWidth - 420)) + 'px'; box.style.top = '0px';
      const h = box.offsetHeight; box.style.top = Math.max(8, y + h > innerHeight - 8 ? Math.max(8, (r ? r.top : y) - h - 8) : y) + 'px';
    }
    if (o.fresh) setTimeout(() => { const i = el.querySelector('.jtenm'); if (i) i.focus() }, PHONE ? 60 : 0);
  }
  function close(back) {
    const E = S.ed; if (!E) return; E.el.classList.remove('on'); S.ed = null;
    const v = view(); if (back && v && E.back === v.contentDOM) { v.focus(); if (E.keep) { setTimeout(E.keep, 40); setTimeout(E.keep, 300) } }
    else if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#jtle')) document.activeElement.blur();
  }
  const nextC = D => { const used = new Set(kinds(D).map(k => k.c)); return ['o', 'p', 't', 'k', 'y', 'c', 'r', 'l', 'h', 'd', 's', 'v', 'm', 'n', 'g', 'b'].find(c => !used.has(c)) || 'o' };
  const dayName = d => d === dayOf(new Date()) ? 'Today' : d === addDay(dayOf(new Date()), -1) ? 'Yesterday' : longDate(d);
  // drawn from the journal's text each time; while a time is being typed (the PC), only what is around it changes
  function draw(full) {
    const E = S.ed; if (!E) return; const v = view(), D = v.state.doc, box = E.el.querySelector('.jtein');
    if (E.fresh) {
      if (!full) return;
      box.innerHTML = `<div class="jteh"><b>New timeline</b></div><div class="jtekd" role="radiogroup"><button type="button" data-kd="log" class="${E.kd === 'log' ? 'on' : ''}" role="radio" aria-checked="${E.kd === 'log'}">${svg('pen', 17)}Written, with times</button><button type="button" data-kd="span" class="${E.kd === 'span' ? 'on' : ''}" role="radio" aria-checked="${E.kd === 'span'}">${svg('play', 15)}Start and stop</button></div>`
        + `<input type="text" class="jtenm" maxlength="60" spellcheck="false" autocomplete="off" enterkeyhint="done" placeholder="Name" aria-label="Its name">`
        + `<div class="jtecs">${CKO.map(c => `<button type="button" data-c="${c}" class="${c === E.c ? 'on' : ''}" style="--tc:${cvar(c)}" aria-label="${COL[c]}"><i></i></button>`).join('')}</div>`
        + `<div class="jtef"><button type="button" data-a="make" class="jtego">${svg('plus', 18)}Add it to today</button></div>`;
      return;
    }
    if (E.log) { drawLog(E, D, box, full); return }
    const r = rowOf(D, E.date, E.key); if (!r) { close(false); return }
    const today = dayOf(new Date()), nm = nowM(), M = model(D, E.date, [r], E.date === today ? nm : E.date === addDay(today, -1) ? nm + DAYM : null), R = M.rows[0];
    const W = Math.max(200, (PHONE ? innerWidth - 64 : 300)), prev = rowHtml(M, R, W);
    const sig = r.sleep ? 'sleep' : 'span' + r.spans.map(x => x.b == null ? 'r' : 's').join('');
    const act = document.activeElement, typing = act && act.tagName === 'INPUT' && box.contains(act);
    if (!full && sig === E.sig && typing) {
      box.querySelector('.jtepv').innerHTML = prev; const t = box.querySelector('.jteh span'); if (t) t.textContent = R.tot ? dur(R.tot) : '';
      for (const i of box.querySelectorAll('input[type=time]')) if (i !== act) i.value = valOf(r, i);
      return;
    }
    E.sig = sig; box.style.setProperty('--tc', cvar(R.c));
    let h = `<div class="jteh"><i></i><b>${esc(R.name)}</b><span>${R.tot ? dur(R.tot) : ''}</span><small>${dayName(E.date)}</small><button type="button" data-a="del" class="jtedel" aria-label="Delete this timeline">${svg('trash', 19)}</button></div>`
      + `<div class="jtepv">${prev}</div>`;
    const tin = (attrs, val) => `<input type="time" ${attrs} value="${val}" required>`;
    if (r.sleep) {
      const f = (k, i, n, now) => `<div class="jter"><span class="jtei">${svg(i, 19)}</span><span class="jtel">${n}</span>${tin(`data-f="${k}" aria-label="${n}"`, r[k] != null ? hhmm(r[k]) : '')}`
        + (r[k] != null ? `<button type="button" data-clr="${k}" class="jtex" aria-label="Clear ${n}">${svg('x', 17)}</button>` : '<span class="jtex"></span>')
        + (now ? `<button type="button" data-now="${k}" class="jtenow">Now</button>` : '<span class="jtenow jtenone"></span>') + '</div>';
      h += f('woke', 'sun', 'Woke up', true) + f('by', 'bed', 'Sleep by', false) + f('slept', 'moon', 'Slept', true);
    } else {
      h += '<div class="jtes">' + r.spans.map((x, i) => `<div class="jter">${tin(`data-s="${i}" data-e="a" aria-label="From"`, hhmm(x.a))}<span class="jtedash">–</span>`
        + (x.b != null ? tin(`data-s="${i}" data-e="b" aria-label="To"`, hhmm(x.b)) : '<span class="jtenowt">now</span>')
        + `<button type="button" data-x="${i}" class="jtex" aria-label="Take this time out">${svg('x', 17)}</button></div>`).join('') + '</div>';
      const running = r.spans.some(x => x.b == null);
      h += `<div class="jtef"><button type="button" data-a="go" class="jtego">${svg(running ? 'stop' : 'play', 17)}${running ? 'Stop now' : 'Start now'}</button>`
        + `<button type="button" data-a="add" class="jteadd" aria-label="Add a time">${svg('plus', 18)}</button></div>`;
    }
    box.innerHTML = h;
  }
  // a timeline section: its times (each a tap away from Android's clock), and a new line now
  function drawLog(E, D, box, full) {
    const s = logSec(D, E.date, E.key); if (!s) { close(false); return }
    const M = logModel(D, s), W = Math.max(200, (PHONE ? innerWidth - 64 : 300)), L = logEntries(D, s);
    const act = document.activeElement, typing = act && act.tagName === 'INPUT' && box.contains(act), sig = 'log' + L.map(x => x.n).join(',');
    if (!full && typing && sig === E.sig) { box.querySelector('.jtepv').innerHTML = logHtml(M, W); return }
    E.sig = sig; box.style.setProperty('--tc', cvar(M.c));
    box.innerHTML = `<div class="jteh"><i></i><b>${esc(M.name)}</b><small>${dayName(E.date)}</small></div><div class="jtepv">${logHtml(M, W)}</div>`
      + `<div class="jtes jtelg">${L.map(x => `<div class="jter"><input type="time" data-l="${x.n}" value="${hhmm(x.t)}" aria-label="Its time" required><span class="jtel">${esc(x.text)}</span></div>`).join('')}</div>`
      + `<div class="jtef"><button type="button" data-a="lognow" class="jtego">${svg('plus', 18)}Write one now</button></div>`;
  }
  const valOf = (r, i) => { if (i.dataset.f) return r[i.dataset.f] != null ? hhmm(r[i.dataset.f]) : ''; const x = r.spans[+i.dataset.s]; if (!x) return ''; const t = x[i.dataset.e]; return t != null ? hhmm(t) : '' };
  function onChange(e) {
    const E = S.ed, i = e.target; if (!E || E.fresh || i.type !== 'time') return; const val = i.value ? tm(i.value.slice(0, 5)) : null;
    if (E.log) { if (i.dataset.l && val != null) setStamp(+i.dataset.l, val); draw(false); return }
    if (i.dataset.f) change(E.date, E.key, o => { o[i.dataset.f] = val });
    else if (i.dataset.s != null) change(E.date, E.key, o => { const x = o.spans[+i.dataset.s]; if (!x) return false; if (i.dataset.e === 'a') { if (val == null) o.spans.splice(+i.dataset.s, 1); else x.a = val } else x.b = val });
    draw(false);
  }
  function onClick(e) {
    const E = S.ed, b = e.target.closest('button'); if (!E || !b) return; e.preventDefault();
    if (E.fresh) {
      if (b.dataset.kd) { E.kd = b.dataset.kd; for (const x of E.el.querySelectorAll('.jtekd button')) { x.classList.toggle('on', x.dataset.kd === E.kd); x.setAttribute('aria-checked', x.dataset.kd === E.kd) } return }
      if (b.dataset.c) { E.c = b.dataset.c; for (const x of E.el.querySelectorAll('.jtecs button')) x.classList.toggle('on', x.dataset.c === E.c); return }
      if (b.dataset.a === 'make') make();
      return;
    }
    if (E.log) { if (b.dataset.a === 'lognow') { const { date, key } = E; S.ed = null; E.el.classList.remove('on'); logNow(date, key) } return }
    const nm = nowM();
    if (b.dataset.a === 'del') { del(E.date, E.key); return }
    if (b.dataset.now) change(E.date, E.key, o => { o[b.dataset.now] = nm });
    else if (b.dataset.clr) change(E.date, E.key, o => { o[b.dataset.clr] = null });
    else if (b.dataset.x != null) change(E.date, E.key, o => { o.spans.splice(+b.dataset.x, 1) });
    else if (b.dataset.a === 'go') change(E.date, E.key, o => { const x = o.spans.find(s => s.b == null); if (x) x.b = nm; else o.spans.push({ a: nm, b: null }) });
    else if (b.dataset.a === 'add') change(E.date, E.key, o => { const l = o.spans[o.spans.length - 1], a = l ? (l.b != null ? l.b : l.a) : Math.max(0, Math.round((nm - 60) / 5) * 5); o.spans.push({ a, b: (a + 60) % DAYM }) });
    draw(true);
  }
  function make() {
    const E = S.ed; if (!E || !E.fresh) return; const i = E.el.querySelector('.jtenm'), n = clean(i && i.value); if (!n) { if (i) i.focus(); return }
    const v = view(), back = E.back;
    // written, with times: a timeline section today (the day's, if it has one of that name), the cursor in it
    if (E.kd === 'log') { S.ed = null; E.el.classList.remove('on'); const had = logKinds(v.state.doc).find(k => keyOf(logName(k.name)) === keyOf(n)); if (window.JSEC) JSEC.start(had || { name: MK + ' ' + n, c: E.c }); return }
    const had = kinds(v.state.doc).find(k => k.key === keyOf(n));
    S.ed = null; E.el.classList.remove('on');
    go(had || { key: keyOf(n), name: n, c: E.c }); if (S.ed) S.ed.back = back;
  }

  function ext() {
    return [widthPlugin, EditorView.updateListener.of(u => { if (S.ed && u.docChanged && u.state.facet(MAINF)) draw(false); if (u.docChanged || (PEND.length && u.selectionSet)) watch(u) }),
      EditorView.domEventHandlers({ compositionend: (e, v) => { if (PEND.length) soon(v, 30) }, blur: (e, v) => { if (PEND.length) soon(v, 0) } }),
      ...(PHONE ? [] : [CM.Prec.highest(CM.keymap.of([{ key: 'Alt-t', run: () => choose() }]))])];
  }
  function init() {
    if (S.inited) return; S.inited = true;
    const st = document.createElement('style'); st.id = 'jtlcss'; st.textContent = CSS; document.head.append(st);
    const jb = window.jBack; window.jBack = () => { if (S.ed) { close(true); return true } return jb ? jb() : false };
    // a timeline still going is drawn up to now: once a minute, while one is on the screen
    setInterval(() => { if (S.run && !document.hidden && typeof redraw === 'function') redraw() }, 30000);
  }

  const CSS = `
.ed .jtl{padding:6px 0 0;user-select:none;-webkit-user-select:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ed .jtlb{--bgb:var(--pp76,#262626);margin:0 -20px;padding:12px 20px 8px;border-radius:14px;background:color-mix(in srgb,var(--pp85,#9a9a9a) 5%,var(--pp54,#232323));box-shadow:inset 0 0 0 1px var(--pp86,#ffffff10)}
body.phone .ed .jtl{padding:4px 0 10px}
body.phone .ed .jtlb{--bgb:var(--bg3);margin:0 -14px;padding:13px 14px 9px;border-radius:18px;background:var(--bg3);box-shadow:none}
.jtlr+.jtlr{margin-top:12px}
.jtlh{display:flex;align-items:baseline;gap:8px;font:600 12.5px/1.3 var(--font);color:var(--tc)}
.jtlh span{font-weight:500;color:var(--muted);font-variant-numeric:tabular-nums}
.jtlt{position:relative;height:16px;margin-top:7px}
.jtlt::before{content:'';position:absolute;left:0;right:0;top:7.5px;height:1px;background:var(--pp71,#ffffff17)}
.jtlbar{position:absolute;top:3px;height:10px;border-radius:5px;background:color-mix(in srgb,var(--tc) 80%,transparent)}
.jtlbar.jtlzz{background:color-mix(in srgb,var(--tc) 70%,transparent)}
.jtlbar.jtlrun{background:linear-gradient(90deg,color-mix(in srgb,var(--tc) 80%,transparent) 60%,color-mix(in srgb,var(--tc) 35%,transparent));border-radius:5px 2px 2px 5px}
.jtlaw{position:absolute;top:7px;height:2px;border-radius:1px;background:var(--pp87,#ffffff40)}
.jtlby{position:absolute;top:-1px;width:0;height:18px;border-left:1.5px dashed var(--pp88,#ffffffa0);margin-left:-.75px}
.jtlpt{position:absolute;top:3px;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:var(--tc);box-shadow:0 0 0 2.5px var(--bgb)}
.jtlwk{background:#f7c75e}
.jtll{position:relative;height:16px;margin-top:4px;font:11.5px/16px var(--font);color:var(--muted);font-variant-numeric:tabular-nums}
.jtll+.jtll{margin-top:1px}
.jtll span{position:absolute;top:0;white-space:nowrap;display:inline-flex;align-items:center;gap:3px}
.jtll svg{flex:none;opacity:.85}
/* phone 1.27.0: a timeline section's line, drawn as its timeline (in the section's dotted line); its times in its colour */
.ed .jtls{display:block;padding:2px 0 4px;user-select:none;-webkit-user-select:none;cursor:pointer;-webkit-tap-highlight-color:transparent;--bgb:var(--bg)}
.ed .jtls .jtlh b{font-weight:600}
.jtlla{background:color-mix(in srgb,var(--tc) 38%,transparent)}
.jtlnow{position:absolute;top:1px;width:2px;height:14px;margin-left:-1px;border-radius:1px;background:var(--faint)}
.jtllg{width:9px;height:9px;top:3.5px;margin-left:-4.5px}
.ed .cm-line .jtt{color:var(--sc);font-weight:600;font-variant-numeric:tabular-nums}
body.phone .ed .cm-line .jtt.jttw{color:var(--ink)}
body.phone #ed .cm-line.jsh.jsht{height:auto;padding:9px 0 0!important;font-size:16px;line-height:normal;overflow:visible}
.ed .cm-line.jsh.jsht{padding-bottom:2px!important}
/* opened: the phone's sheet (jctl.js draws .jsheet), the PC's box */
#jtle .jtein{padding:0 18px 4px}
#jtle .jteh{display:flex;align-items:center;gap:9px;padding:0 0 12px;min-width:0}
#jtle .jteh i{flex:none;width:11px;height:11px;border-radius:50%;background:var(--tc)}
#jtle .jteh b{font:600 17px var(--font);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#jtle .jteh span{color:var(--muted);font:500 14px var(--font);font-variant-numeric:tabular-nums}
#jtle .jteh small{margin-left:auto;color:var(--faint);font:13px var(--font);white-space:nowrap}
#jtle button{border:0;background:transparent;color:var(--ink);font:500 15px var(--font);cursor:pointer;-webkit-tap-highlight-color:transparent}
#jtle .jtedel{display:grid;place-items:center;width:40px;height:40px;margin:-8px -10px -8px 0;color:var(--muted);border-radius:12px}
#jtle .jtepv{padding:13px 14px 9px;margin:0 0 8px;border-radius:16px;background:var(--pp89,#ffffff0b);--bgb:var(--pp90,#1c1c1c)}
body.phone #jtle .jtepv{--bgb:var(--pp91,#343434)}
#jtle .jtepv .jtlh{display:none}
#jtle .jtepv .jtlt{margin-top:0}
#jtle .jter{display:flex;align-items:center;gap:8px;min-height:56px}
#jtle .jtei{flex:none;display:grid;place-items:center;width:24px;color:var(--muted)}
#jtle .jtel{flex:1;min-width:0;font:16px var(--font);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#jtle input[type=time]{flex:none;width:120px;height:46px;padding:0 10px;border:0;border-radius:12px;background:var(--pp24,#ffffff12);color:var(--ink);font:500 17px var(--font);font-variant-numeric:tabular-nums;color-scheme:var(--pp110,dark);outline:0}
#jtle input[type=time]:invalid{color:var(--faint)}
body.phone #jtle input[type=time]::-webkit-calendar-picker-indicator{display:none}
#jtle input[type=time]:focus{box-shadow:inset 0 0 0 1.5px var(--tc)}
#jtle .jtex{flex:none;display:grid;place-items:center;width:38px;height:46px;color:var(--faint)}
#jtle .jtenow{flex:none;width:62px;height:46px;border-radius:12px;background:color-mix(in srgb,var(--tc) 24%,transparent);text-align:center}
#jtle .jtenone{background:transparent}
#jtle .jtes .jter{justify-content:flex-start}
#jtle .jtedash{color:var(--faint)}
#jtle .jtenowt{width:120px;text-align:center;color:var(--tc);font:500 16px var(--font)}
#jtle .jtes .jtex{margin-left:auto}
#jtle .jtef{display:flex;gap:10px;padding:10px 0 4px}
#jtle .jtego{flex:1;display:flex;align-items:center;justify-content:center;gap:9px;height:52px;border-radius:16px;background:color-mix(in srgb,var(--tc) 26%,transparent);font-size:16px}
#jtle .jteadd{flex:none;display:grid;place-items:center;width:60px;height:52px;border-radius:16px;background:var(--pp14,#ffffff10)}
#jtle .jtenm{width:100%;height:50px;padding:0 16px;border:0;border-radius:14px;background:var(--pp14,#ffffff10);color:var(--ink);font:16px var(--font);outline:0}
#jtle .jtekd{display:flex;gap:8px;padding:0 0 12px}
#jtle .jtekd button{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;height:46px;border-radius:14px;background:var(--pp14,#ffffff10);color:var(--muted);font-size:15px}
#jtle .jtekd button.on{color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--tc,var(--accent))}
#jtle .jtelg{max-height:calc(38*var(--vvh,1vh));overflow-y:auto}
#jtle .jtelg .jter{gap:14px}
#jtle .jtecs{display:grid;grid-template-columns:repeat(7,1fr);gap:10px 0;justify-items:center;padding:16px 0 6px}
#jtle .jtecs button{width:38px;height:38px;padding:0;display:grid;place-items:center}
#jtle .jtecs button i{width:30px;height:30px;border-radius:50%;background:var(--tc)}
#jtle .jtecs button.on i{box-shadow:0 0 0 3px var(--sheet,var(--pp76,#262626)),0 0 0 5px var(--tc)}
.jtlpop{position:fixed;inset:0;z-index:70;display:none}.jtlpop.on{display:block}
#jtle.jtlpop .jshg{display:none}
.jtlpop .jshb{position:absolute;width:404px;max-height:82vh;overflow-y:auto;padding:14px 0 8px;background:var(--pp76,#262626);border:1px solid var(--pp12,#3a3a3a);border-radius:12px;box-shadow:0 12px 40px var(--pp77,#000c)}
#jtle.jtlpop .jtein{padding:0 14px 2px}
#jtle.jtlpop .jteh b{font-size:15px}
#jtle.jtlpop .jter{min-height:44px}
#jtle.jtlpop input[type=time]{width:128px;height:36px;font-size:14.5px;border-radius:8px}
#jtle.jtlpop .jtex{height:36px}#jtle.jtlpop .jtenow{height:36px;width:56px;border-radius:8px;font-size:13.5px}
#jtle.jtlpop .jtel{font-size:14px}
#jtle.jtlpop .jtego{height:40px;border-radius:10px;font-size:14px}#jtle.jtlpop .jteadd{height:40px;width:48px;border-radius:10px}
#jtle.jtlpop .jtenm{height:38px;border-radius:8px;font-size:14px}
#jtle.jtlpop .jtecs button{width:32px;height:32px}#jtle.jtlpop .jtecs button i{width:24px;height:24px}
#jtle.jtlpop .jtepv{border-radius:10px;padding:11px 12px 7px}
/* the phone's sheet of colours: the kinds of timeline at its top */
#jcol .jtlc{display:flex;align-items:center;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 18px 12px}#jcol .jtlc::-webkit-scrollbar{display:none}#jcol .jtlc:empty{display:none}
#jcol .jtlc .jtlci{flex:none;display:grid;place-items:center;width:22px;color:var(--faint)}
#jcol .jtlc button{flex:none;display:flex;align-items:center;gap:8px;height:42px;padding:0 16px 0 13px;border:0;border-radius:21px;background:var(--pp52,#ffffff0d);color:var(--ink);font:500 15px var(--font)}
#jcol .jtlc button i{width:14px;height:5px;border-radius:3px;background:var(--tc)}
#jcol .jtlc button svg{color:var(--tc)}
#jcol .jtlc .jtlcl{font-weight:600}
#jcol .jtlc button.on{box-shadow:inset 0 0 0 1.5px var(--tc)}
#jcol .jtlc .jtlcn{width:42px;padding:0;justify-content:center;color:var(--muted)}
`;
  return { parse, fmt, rowsOf, isRow, after, byDate, rowOf, model, rowHtml, deco, ext, init, go, add, change, del, choose, chips, chip, edit, close, kinds, S, tm, hhmm,
    isLog, logName, stampOf, logEntries, logModel, logHead, logKinds, logNow, setStamp, stamp: () => { const v = view(); if (v) stamp(v) } };
})();
