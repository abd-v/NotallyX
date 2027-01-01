// Journal: pictures, videos and voice notes in what you write. PC 1.6.0, phone 1.12.0.
// The same file in the PC page and the Android page (app/src/main/assets/web/jmedia.js), loaded after jsec.js and before
// the page's own script, which calls it from its drawing (JMED.img, JMED.deco), its paste (JMED.paste) and its start
// (JMED.init). media/patch.py adds those calls.
//
// User, 2026-12-24: "add image pasting too. Where you can make image groups that can be scrolled through horizontally, the
// one you land on is stored", "Add voice recording too", "Add adding videos too, with the same grouping functionality",
// "Make things like undo more accessible too".
//
// In Journal.md each is a line of its own, written as Markdown and Obsidian write it:   ![](attachments/img-….png)
// Pictures and videos on lines one after the other (no empty line between) are a group: drawn as one strip that is swiped
// through sideways, and opened on the one last landed on (kept on this device, by file). A video on its own is a strip of
// one. A voice note (attachments/voice-….m4a) is a small player. Nothing about the look is written into the text, so any
// Markdown app shows the same files one under another, and the PC and the phone show the same groups.
'use strict';
const JMED = window.JMED = (() => {
  const { Decoration, WidgetType } = CM;
  // a file on a line of its own: ![Title](attachments/… "Description") (1.13.0: the title and the description are optional)
  const EMB = /^!\[((?:[^\]\\\n]|\\.)*)\]\(([^)\s]+)(?:[ \t]+"((?:[^"\\\n]|\\.)*)")?\)[ \t]*$/;
  const unesc = x => String(x || '').replace(/\\(.)/g, '$1');
  const escAlt = x => String(x || '').replace(/\s*[\r\n]+\s*/g, ' ').trim().replace(/[\\[\]]/g, '\\$&');
  const escTit = x => String(x || '').replace(/\s*[\r\n]+\s*/g, ' ').trim().replace(/[\\"]/g, '\\$&');
  const INL = /^!\[((?:[^\]\\\n]|\\.)*)\]\(([^)\s]+)(?:[ \t]+"((?:[^"\\\n]|\\.)*)")?\)/;   // one inside a line of text
  const lineOf = (src, title, desc) => `![${escAlt(title)}](${src}${String(desc || '').trim() ? ` "${escTit(desc)}"` : ''})`;
  const VIDX = /\.(mp4|m4v|mov|webm|3gp|mkv)$/i, AUDX = /\.(m4a|aac|mp3|ogg|oga|opus|wav|flac|amr)$/i;
  const kind = src => { const s = String(src); if (/^data:video\//.test(s)) return 'vid'; if (/^data:audio\//.test(s)) return 'aud'; const p = s.split(/[?#]/)[0]; return VIDX.test(p) ? 'vid' : AUDX.test(p) ? 'aud' : 'pic' };
  const host = () => (J.host && J.host.media) || null;       // the phone's own picker, clipboard, video player, recorder
  const S = { target: null, rec: null, clip: false, meta: null, asked: new Set(), inited: false };
  const svgI = (p, s) => `<svg width="${s || 16}" height="${s || 16}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const PLUS = svgI('<path d="M8 3.2v9.6M3.2 8h9.6"/>', 15);
  const DOTS = '<svg width="16" height="16" viewBox="0 0 16 16"><circle cx="3.4" cy="8" r="1.45" fill="currentColor"/><circle cx="8" cy="8" r="1.45" fill="currentColor"/><circle cx="12.6" cy="8" r="1.45" fill="currentColor"/></svg>';
  const PLAY = '<svg width="18" height="18" viewBox="0 0 16 16"><path d="M5 3.2v9.6L13 8z" fill="currentColor"/></svg>';
  const PAUSE = '<svg width="18" height="18" viewBox="0 0 16 16"><path d="M4.5 3h2.4v10H4.5zM9.1 3h2.4v10H9.1z" fill="currentColor"/></svg>';
  const fmt = ms => { const s = Math.max(0, Math.round((+ms || 0) / 1000)), m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}` };
  const pathOf = src => dec(String(src));                     // the vault path a src stands for (attachments/…)
  const srcUrl = src => imgSrc(src);

  /* ---------- what is kept on this device: the one landed on in each group, and what is known of each file ---------- */
  const LK = 'journal.mland', MK = 'journal.mmeta';
  let LAND = null;
  const keyOf = src => { const s = String(src); if (s.length < 300) return s; let h = 0; for (let i = 0; i < s.length; i += 3) h = (h * 31 + s.charCodeAt(i)) | 0; return 'h:' + s.length + ':' + h };
  const landMap = () => { if (!LAND) { try { LAND = JSON.parse(localStorage.getItem(LK) || '{}') || {} } catch (x) { LAND = {} } } return LAND };
  function landed(src) {
    const m = landMap(); m[keyOf(src)] = Date.now();
    const ks = Object.keys(m); if (ks.length > 900) ks.sort((a, b) => m[a] - m[b]).slice(0, ks.length - 700).forEach(k => delete m[k]);
    try { localStorage.setItem(LK, JSON.stringify(m)) } catch (x) { }
  }
  // a group opens on the one of its files landed on last (so adding, moving or taking one out keeps it)
  function landedIndex(items) { const m = landMap(); let best = 0, bt = 0; items.forEach((it, i) => { const t = m[keyOf(it.src)] || 0; if (t > bt) { bt = t; best = i } }); return best }
  const metaMap = () => { if (!S.meta) { try { S.meta = JSON.parse(localStorage.getItem(MK) || '{}') || {} } catch (x) { S.meta = {} } } return S.meta };
  let metaT = 0;
  function metaSet(src, o) {
    const m = metaMap(); m[keyOf(src)] = { ...(m[keyOf(src)] || {}), ...o };
    const ks = Object.keys(m); if (ks.length > 1500) ks.slice(0, ks.length - 1200).forEach(k => delete m[k]);
    clearTimeout(metaT); metaT = setTimeout(() => { try { localStorage.setItem(MK, JSON.stringify(m)) } catch (x) { } }, 300);
  }
  const metaOf = src => metaMap()[keyOf(src)] || null;

  /* ---------- the groups, read from the text ---------- */
  // every line that is only a picture, video or voice note: pictures and videos next to each other make a group; one on its
  // own is drawn here too (1.13.0: a picture on its own too, so it has the same menu, title and description)
  // 1.17.0: read again only the lines a change touched (it read the whole journal on every key: a string of all of it and a
  // search through it); the rest is carried over, moved by the change. The changes are noted as each transaction is made.
  const LINE = /^!\[(?:[^\]\\\n]|\\.)*\]\([^)\s\n]+(?:[ \t]+"(?:[^"\\\n]|\\.)*")?\)[ \t]*$/;
  const SCANS = new WeakMap(), PEND = new WeakMap();
  // (a filter, at the lowest precedence so it is the first to see the transaction: other filters read the new state, which
  // draws, before an extender would be called)
  const noteChanges = CM.Prec.lowest(CM.EditorState.transactionFilter.of(tr => { if (tr.docChanged) PEND.set(tr.newDoc, { prev: tr.startState.doc, ch: tr.changes }); return tr }));
  function itemAt(text, from) { const q = EMB.exec(text); return q ? { from, to: from + text.length, alt: unesc(q[1]), desc: unesc(q[3]), src: q[2], k: kind(q[2]) } : null }
  function scanAll(D) {
    const text = D.toString(), re = new RegExp(LINE.source, 'gm'), items = [];
    for (let m; (m = re.exec(text));) { const it = itemAt(m[0], m.index); if (it) items.push(it) }
    return items;
  }
  function scanMoved(prev, ch, D) {
    const R = []; ch.iterChangedRanges((fA, tA, fB, tB) => R.push([fA, tA, fB, tB]));
    const items = [];
    for (const it of prev.items) { if (R.some(([fA, tA]) => it.from <= tA && it.to >= fA)) continue; const f = ch.mapPos(it.from); items.push({ ...it, from: f, to: f + (it.to - it.from) }) }
    const seen = new Set();
    for (const [, , fB, tB] of R) for (let n = D.lineAt(fB).number, z = D.lineAt(Math.min(tB, D.length)).number; n <= z; n++) {
      const L = D.line(n); if (seen.has(L.from)) continue; seen.add(L.from);
      if (L.text.startsWith('![') && LINE.test(L.text)) { const it = itemAt(L.text, L.from); if (it) items.push(it) }
    }
    return items.sort((a, b) => a.from - b.from);
  }
  function scan(D, depth = 0) {
    const had = SCANS.get(D); if (had) return had;
    let items = null; const p = PEND.get(D);
    if (p) { const pr = SCANS.get(p.prev) || (depth < 6 && PEND.has(p.prev) ? scan(p.prev, depth + 1) : null); if (pr) items = scanMoved(pr, p.ch, D); PEND.delete(D) }
    if (!items) items = scanAll(D);
    const runs = [], at = new Map(), one = []; let g = null;
    for (const it of items) {
      if (it.k === 'aud') { g = null; one.push(it); continue }
      if (g && g.to + 1 === it.from) { g.to = it.to; g.items.push(it) } else { g = { from: it.from, to: it.to, items: [it] }; runs.push(g) }
    }
    const G = [];
    for (const r of runs) { if (r.items.length > 1) { G.push(r); for (const it of r.items) at.set(it.from, r) } else one.push(r.items[0]) }
    for (const it of one) at.set(it.from, it);
    one.sort((a, b) => a.from - b.from);
    const res = { D, G, one, at, items }; SCANS.set(D, res); return res;
  }
  // the group (or the file on its own) a place is in
  function groupAt(D, pos) { const L = D.lineAt(pos), x = scan(D).at.get(L.from); return x ? (x.items ? x : { from: x.from, to: x.to, items: [x], single: true }) : null }
  const groupOfSrc = (D, src) => { const s = scan(D); for (const g of s.G) if (g.items.some(i => i.src === src)) return g; const it = s.one.find(i => i.src === src); return it ? { from: it.from, to: it.to, items: [it], single: true } : null };

  /* ---------- drawing (called from the page's decorations) ---------- */
  // the page met a picture (an Image node): true when this file draws it (a group's, a video, a voice note)
  function img(D, from, to, out, on) {
    const L = D.lineAt(from); if (scan(D).at.has(L.from) && L.from === from) return true;
    const q = INL.exec(D.sliceString(from, to)); if (!q) return false;
    const k = kind(q[2]);
    // a picture inside a line of text (as Backspace used to leave one): drawn here too, so it has its menu (Delete)
    if (k === 'pic') { if (PHONE || !on(from, to)) out.push(Decoration.replace({ widget: new InPic({ src: q[2], alt: unesc(q[1]), desc: unesc(q[3]) }) }).range(from, to)); return true }
    if (PHONE || !on(from, to)) out.push(Decoration.replace({ widget: k === 'aud' ? new Voice(q[2], q[1]) : new Strip([{ src: q[2], alt: q[1], k }]) }).range(from, to));
    return true;
  }
  // the groups, the videos and the voice notes on lines of their own; their text shows while the cursor is in them
  function deco(st, out, on, inCode) {
    const s = scan(st.doc);
    for (const g of s.G) {
      if (inCode && inCode(g.from, g.to)) continue; if (!PHONE && on(g.from, g.to)) continue;
      out.push(Decoration.replace({ widget: new Strip(g.items.map(i => ({ src: i.src, alt: i.alt, desc: i.desc, k: i.k }))), block: true }).range(g.from, g.to));
    }
    for (const it of s.one) {
      if (inCode && inCode(it.from, it.to)) continue; if (!PHONE && on(it.from, it.to)) continue;
      const one = { src: it.src, alt: it.alt, desc: it.desc, k: it.k };
      out.push(Decoration.replace({ widget: it.k === 'aud' ? new Voice(it.src, it.alt) : it.k === 'pic' ? new Pic(one) : new Strip([one]) }).range(it.from, it.to));
    }
  }

  class Strip extends WidgetType {
    constructor(items) { super(); this.items = items; this.s = items.map(i => i.k + ':' + i.src + ':' + (i.alt || '') + ':' + (i.desc || '')).join('\n') }
    eq(x) { return x.s === this.s }
    toDOM(view) { return stripEl(view, this.items) }
    get estimatedHeight() { return PHONE ? 290 : 380 }
    ignoreEvent() { return true }
  }
  // a picture on its own: its own size (kept, so the page does not jump while it loads), ⋯ and its title and description
  class Pic extends WidgetType {
    constructor(it) { super(); this.it = it; this.s = it.src + '\n' + (it.alt || '') + '\n' + (it.desc || '') }
    eq(x) { return x.s === this.s }
    toDOM(view) { return picEl(view, this.it) }
    get estimatedHeight() { const m = metaOf(this.it.src); if (!m || !m.w) return 260; const mh = PHONE ? innerHeight * .62 : Math.min(innerHeight * .7, 640), w = Math.min(m.w, PHONE ? innerWidth - 40 : 760, mh * m.w / m.h); return Math.round(w * m.h / m.w) + 14 + (this.it.alt || this.it.desc ? 44 : 0) }
    ignoreEvent() { return true }
  }
  class InPic extends WidgetType {
    constructor(it) { super(); this.it = it; this.s = it.src + '\n' + (it.alt || '') + '\n' + (it.desc || '') }
    eq(x) { return x.s === this.s }
    toDOM(view) { return inPicEl(view, this.it) }
    ignoreEvent(e) { return PHONE || e.type === 'contextmenu' || !!(e.target && e.target.closest && e.target.closest('button')) }
  }
  class Voice extends WidgetType {
    constructor(src, alt) { super(); this.src = src; this.alt = alt || '' }
    eq(x) { return x.src === this.src && x.alt === this.alt }
    toDOM(view) { return voiceEl(view, this.src, this.alt) }
    ignoreEvent() { return true }
  }

  /* ---------- a strip: one picture or video at a time, swiped (or ‹ ›) through ---------- */
  // 1.21.0 (user, 2026-12-31: "there too much clutter for a phone screen"): on the phone nothing is drawn over a picture but a
  // group's dots; its ⋯ and + are in the large view (a tap), and a long press opens the same menu
  const MORE = `<button type="button" class="jmmo" title="Title, description, delete…" aria-label="Options: title, description, delete">${DOTS}</button>`;
  function itemHTML(it, i) {
    const a = esc(it.alt || ''), d = `data-i="${i}" data-src="${esc(it.src)}"`;
    if (it.k === 'vid') {
      if (host()) {   // the phone: its first frame, played full screen by the phone itself
        const m = metaOf(it.src);
        return `<div class="jmgi vid" ${d}><img class="jmpo" alt="${a}" draggable="false"${m && m.th ? ` src="${esc(srcUrl(enc(m.th)))}"` : ''}><span class="jmpl">${PLAY}</span><span class="jmdu">${m && m.ms ? fmt(m.ms) : ''}</span></div>`;
      }
      return `<div class="jmgi vid" ${d}><video src="${esc(srcUrl(it.src))}#t=0.1" preload="metadata" controls playsinline></video><span class="jmbad">This video can’t play here${J.host && J.host.openPath ? '<button type="button" class="jmopen">Open it in the video player</button>' : ''}</span></div>`;
    }
    return `<div class="jmgi" ${d}><img src="${esc(srcUrl(it.src))}" alt="${a}" loading="lazy" decoding="async" draggable="false"></div>`;
  }
  function stripEl(view, items) {
    const n = items.length, one = n === 1, el = document.createElement('div');
    el.className = 'jmg' + (one ? ' one' : ''); el.setAttribute('role', 'group'); el.setAttribute('aria-label', one ? 'A video' : `A group of ${n}`);
    el.innerHTML = `<div class="jmgs">${items.map(itemHTML).join('')}</div>`
      + (one ? '' : `<div class="jmgd" aria-hidden="true">${items.map((_, i) => `<i></i>`).join('')}</div>${PHONE ? '' : '<span class="jmgc"></span>'}`
        + (PHONE ? '' : `<button type="button" class="jmgp jmgl" data-d="-1" aria-label="The one before">${svgI('<path d="M10 3.5L5.5 8l4.5 4.5"/>', 16)}</button><button type="button" class="jmgp jmgr" data-d="1" aria-label="The next one">${svgI('<path d="M6 3.5L10.5 8 6 12.5"/>', 16)}</button>`))
      + (PHONE ? '' : `<button type="button" class="jmga" title="Add pictures or videos ${one ? 'beside it (a group)' : 'to this group'}" aria-label="Add pictures or videos">${PLUS}</button>${MORE}`)
      + `<div class="jmcap"></div>`;
    wire(view, el, items);
    for (const vd of el.querySelectorAll('video')) vd.addEventListener('error', () => vd.parentNode.classList.add('bad'));
    if (host()) for (const it of items) if (it.k === 'vid' && !(metaOf(it.src) || {}).th) askInfo(it.src);
    return el;
  }
  function wire(view, el, items) {
    const sc = el.querySelector('.jmgs'), n = items.length;
    let land = Math.min(n - 1, landedIndex(items)), tm = 0, tries = 0;
    const idx = () => sc.clientWidth ? Math.max(0, Math.min(n - 1, Math.round(sc.scrollLeft / sc.clientWidth))) : land;
    const show = i => { el.querySelectorAll('.jmgd i').forEach((d, j) => d.classList.toggle('on', j === i)); const c = el.querySelector('.jmgc'); if (c) c.textContent = `${i + 1} / ${n}`; el.classList.toggle('at0', i === 0); el.classList.toggle('atn', i === n - 1); capDraw(el.querySelector('.jmcap'), items[i]) };
    const go = (i, smooth) => { i = Math.max(0, Math.min(n - 1, i)); sc.scrollTo({ left: i * sc.clientWidth, behavior: smooth ? 'smooth' : 'instant' }); show(i); if (smooth && i !== land) { land = i; landed(items[i].src) } };
    el._go = go;
    // opened on the one landed on last, once it has a width
    const first = () => { if (!el.isConnected || !sc.clientWidth) { if (++tries < 90) requestAnimationFrame(first); return } go(land, false) };
    show(land); requestAnimationFrame(first);
    sc.addEventListener('scroll', () => { show(idx()); clearTimeout(tm); tm = setTimeout(() => { const i = idx(); if (i !== land) { land = i; landed(items[i].src) } }, 160) }, { passive: true });
    if (typeof ResizeObserver === 'function') { let w = 0; new ResizeObserver(() => { if (sc.clientWidth && sc.clientWidth !== w) { w = sc.clientWidth; sc.scrollTo({ left: land * w, behavior: 'instant' }) } }).observe(sc) }
    // the PC: the wheel sideways, or Shift+wheel, goes through it; ‹ › too
    sc.addEventListener('wheel', e => { if (n < 2) return; const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0; if (!dx) return; e.preventDefault(); if (Math.abs(dx) < 4 || el._wt) return; el._wt = setTimeout(() => { el._wt = 0 }, 260); go(idx() + (dx > 0 ? 1 : -1), true) }, { passive: false });
    el.addEventListener('mousedown', e => { if (!e.target.closest('video')) e.preventDefault() });
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (b) { e.preventDefault(); if (b.classList.contains('jmopen')) { const it = b.closest('.jmgi'); if (it) J.host.openPath(pathOf(items[+it.dataset.i].src)); return } if (b.classList.contains('jmgp')) go(idx() + +b.dataset.d, true); else if (b.classList.contains('jmga')) add(view, el); else if (b.classList.contains('jmmo')) { const r = b.getBoundingClientRect(); itemMenu(view, el, idx(), r.left, r.bottom + 4) } return }
      if (e.target.closest('.jmcap')) { capEdit(view, el, idx()); return }
      if (el._lp) { el._lp = false; return }
      const it = e.target.closest('.jmgi'); if (!it) return;
      if (it.classList.contains('vid') && host()) { playVideo(items[+it.dataset.i]); return }
      if (!it.classList.contains('vid') && (PHONE || e.detail >= 2)) openPic(items[+it.dataset.i], items, j => { land = j; go(j) }, actOf(view, el));
    });
    el.addEventListener('dblclick', e => { const it = e.target.closest('.jmgi'); if (it && !PHONE && !it.classList.contains('vid')) openPic(items[+it.dataset.i], items, j => { land = j; go(j) }, actOf(view, el)) });
    el.addEventListener('contextmenu', e => { const it = e.target.closest('.jmgi'); if (!it) return; e.preventDefault(); itemMenu(view, el, +it.dataset.i, e.clientX, e.clientY) });
    // the phone: a long press is the menu
    let lpi = 0; longPress(el, e => { const it = e.target.closest('.jmgi'); if (it) lpi = +it.dataset.i; return !!it }, (x, y) => { el._lp = true; itemMenu(view, el, lpi, x, y + 10) });
  }
  function capHTML(it) { const t = it.alt && !/^(voice note|image|pasted image)$/i.test(it.alt.trim()) ? it.alt : ''; return (t ? `<b>${esc(t)}</b>` : '') + (it.desc ? `<span>${esc(it.desc)}</span>` : '') }
  function capDraw(c, it) { if (!c) return; const h = it ? capHTML(it) : ''; c.innerHTML = h; c.classList.toggle('none', !h) }
  function picEl(view, it) {
    const el = document.createElement('div'); el.className = 'jmp'; el.dataset.src = it.src; el.setAttribute('role', 'img'); el.setAttribute('aria-label', it.alt || 'A picture');
    el.innerHTML = `<div class="jmpi"><img src="${esc(srcUrl(it.src))}" alt="${esc(it.alt || '')}" decoding="async" draggable="false">`
      + `${PHONE ? '' : MORE}</div><div class="jmcap"></div>`;
    capDraw(el.querySelector('.jmcap'), it);
    const box = el.querySelector('.jmpi'), im = box.querySelector('img');
    const size = (w, h) => { box.style.setProperty('--r', String(w / h)); box.style.setProperty('--w', w + 'px'); box.classList.add('sized') };
    const m = metaOf(it.src); if (m && m.w && m.h) size(m.w, m.h);
    im.addEventListener('load', () => { const w = im.naturalWidth, h = im.naturalHeight; if (!w || !h) return; size(w, h); const k = metaOf(it.src) || {}; if (k.w !== w || k.h !== h) metaSet(it.src, { w, h }) });
    im.addEventListener('error', () => el.classList.add('bad'));
    el.addEventListener('mousedown', e => e.preventDefault());
    el.addEventListener('click', e => {
      if (el._lp) { el._lp = false; return }
      const b = e.target.closest('.jmmo'); if (b) { const r = b.getBoundingClientRect(); itemMenu(view, el, 0, r.left, r.bottom + 4); return }
      if (e.target.closest('.jmcap')) { capEdit(view, el, 0); return }
      if (PHONE && e.target.closest('.jmpi') && !el.classList.contains('bad')) openPic(it, null, null, actOf(view, el));
    });
    el.addEventListener('dblclick', e => { if (!PHONE && e.target.closest('.jmpi')) openPic(it, null, null, actOf(view, el)) });
    el.addEventListener('contextmenu', e => { e.preventDefault(); itemMenu(view, el, 0, e.clientX, e.clientY) });
    longPress(el, e => !e.target.closest('button'), (x, y) => { el._lp = true; itemMenu(view, el, 0, x, y + 10) });
    return el;
  }
  // a picture inside a line of text: its ⋯ and menu (Delete; onto a line of its own, where it can join a group)
  function inPicEl(view, it) {
    const el = document.createElement('span'); el.className = 'jmip'; el.dataset.src = it.src;
    el.innerHTML = `<img src="${esc(srcUrl(it.src))}" alt="${esc(it.alt || '')}" decoding="async" draggable="false">${PHONE ? '' : MORE}`;
    el.querySelector('img').addEventListener('error', () => el.classList.add('bad'));
    const menu = (x, y) => inMenu(view, el, it, x, y);
    el.addEventListener('click', e => { if (el._lp) { el._lp = false; return } const b = e.target.closest('.jmmo'); if (b) { e.preventDefault(); const r = b.getBoundingClientRect(); menu(r.left, r.bottom + 4); return } if (PHONE) openPic(it, null, null, { menu: (i, x, y) => inMenu(view, el, it, x, y, true) }) });
    el.addEventListener('contextmenu', e => { e.preventDefault(); menu(e.clientX, e.clientY) });
    longPress(el, e => !e.target.closest('button'), (x, y) => { el._lp = true; menu(x, y + 10) });
    return el;
  }
  // where it is in the text now: { from, to, line }
  function inAt(view, el, src) {
    let pos; try { pos = view.posAtDOM(el) } catch (x) { return null }
    const D = view.state.doc, L = D.lineAt(pos);
    for (let i = L.text.indexOf('!['); i >= 0; i = L.text.indexOf('![', i + 1)) { const m = INL.exec(L.text.slice(i)); if (m && m[2] === src && Math.abs(L.from + i - pos) <= 1) return { from: L.from + i, to: L.from + i + m[0].length, L } }
    return null;
  }
  function inMenu(view, el, it, x, y, big) {
    if (!inAt(view, el, it.src)) return;
    menuAt(x, y, inBig(big, [
      ...(big ? [] : [{ t: 'Open it large', fn: () => openPic(it) }]),
      { t: capHTML(it) || it.desc ? 'Change the title or description' : 'Add a title or description', fn: () => { const r = inAt(view, el, it.src); if (r) capOpen(view, it, r) } },
      { t: 'Move it onto a line of its own', fn: () => { const r = inAt(view, el, it.src); if (!r) return; const md = view.state.doc.sliceString(r.from, r.to), a = view.state.doc.sliceString(r.L.from, r.from).replace(/[ \t]+$/, ''), b = view.state.doc.sliceString(r.to, r.L.to).replace(/^[ \t]+/, ''); view.dispatch({ changes: { from: r.L.from, to: r.L.to, insert: (a ? a + '\n' : '') + md + (b ? '\n' + b : '') }, userEvent: 'input' }) } },
      '-',
      { t: 'Delete the picture', danger: true, fn: () => { const r = inAt(view, el, it.src); if (!r) return; const D = view.state.doc, lone = !D.sliceString(r.L.from, r.from).trim() && !D.sliceString(r.to, r.L.to).trim(); view.dispatch({ changes: lone ? { from: r.L.from, to: Math.min(D.length, r.L.to + 1) } : { from: r.from, to: r.to }, userEvent: 'delete' }); toast('Picture deleted', { t: 'Undo', fn: () => undo(view) }) } },
    ]));
  }
  // the phone: a long press (a finger held still) on el is its menu
  function longPress(el, ok, fn) {
    let lt = 0, lx = 0, ly = 0;
    // (_lp: the tap that ends a long press opens nothing. Where no such tap comes, on a phone, it must not eat the next one)
    el.addEventListener('touchstart', e => { el._lp = false; if (e.touches.length > 1 || !ok(e)) { clearTimeout(lt); return } lx = e.touches[0].clientX; ly = e.touches[0].clientY; clearTimeout(lt); lt = setTimeout(() => { if (PHONE && document.activeElement && document.activeElement.closest && document.activeElement.closest('.cm-content')) document.activeElement.blur(); fn(lx, ly) }, 480) }, { passive: true });
    el.addEventListener('touchmove', e => { if (Math.hypot(e.touches[0].clientX - lx, e.touches[0].clientY - ly) > 10) clearTimeout(lt) }, { passive: true });
    el.addEventListener('touchend', () => clearTimeout(lt), { passive: true });
    el.addEventListener('touchcancel', () => clearTimeout(lt), { passive: true });
  }
  // 1.20.0 (user, 2026-12-30: "remove that thing when you click an image it opens another tab. When you click it, it zoomed in
  // it, you can swipe with the groups"): a picture opens large over the page, not in a tab of its own; a group's pictures
  // and videos are swiped through there (a video plays as it did, with the phone's player); the one swiped to is the one the
  // group lands on afterwards. Back, ✕, a tap beside the picture, or Escape close it.
  // act: what the large view's ⋯ and + do (this picture's menu; pictures added beside it), the view closed first
  const inBig = (big, L) => big ? L.map(o => o === '-' || o.stay ? o : { ...o, fn: () => { vwClose(); o.fn() } }) : L;
  const actOf = (view, el) => ({ menu: (i, x, y) => itemMenu(view, el, i, x, y, true), add: () => add(view, el) });
  let VW = null;
  function openPic(it, list, onLand, act) {
    list = list && list.length ? list : [it]; const at = Math.max(0, list.indexOf(it));
    if (!VW) vwMake();
    VW.list = list; VW.onLand = onLand || null; VW.at = at; VW.start = at; VW.act = act || null;
    const sc = VW.el.querySelector('.jvs');
    sc.innerHTML = list.map((x, i) => { const v = x.k === 'vid', m = v ? metaOf(x.src) : null, src = v ? (m && m.th ? srcUrl(enc(m.th)) : '') : srcUrl(x.src);
      return `<div class="jvi${v ? ' vid' : ''}" data-i="${i}">${src ? `<img src="${esc(src)}" alt="${esc(x.alt || '')}" draggable="false" decoding="async">` : '<div class="jvn"></div>'}${v ? `<button type="button" class="jvp" aria-label="Play the video">${PLAY}</button>` : ''}</div>` }).join('');
    VW.back = window.JCTL && JCTL.hold ? JCTL.hold() : null;   // the page where it is now, also if Android moves it to the cursor under the picture
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // the keyboard goes while it is looked at
    VW.el.classList.add('on'); document.body.classList.add('jm-view'); VW.el.classList.toggle('one', list.length < 2);
    VW.el.classList.toggle('nomenu', !(act && act.menu)); VW.el.classList.toggle('noadd', !(act && act.add));
    requestAnimationFrame(() => { sc.scrollLeft = at * sc.clientWidth; vwShow(at) });
  }
  function vwShow(i) {
    const x = VW.list[i]; if (!x) return; VW.at = i;
    VW.el.querySelector('.jvc').textContent = VW.list.length > 1 ? `${i + 1} / ${VW.list.length}` : '';
    const c = VW.el.querySelector('.jvcap'), h = capHTML(x); c.innerHTML = h; c.classList.toggle('none', !h);
  }
  function vwClose() {
    if (!VW || !VW.el.classList.contains('on')) return false; VW.el.classList.remove('on'); document.body.classList.remove('jm-view'); if (VW.back) VW.back(); if (typeof menuOn === 'function' && menuOn()) menuOff();
    const i = VW.at; if (i !== VW.start && VW.list[i]) { landed(VW.list[i].src); if (VW.onLand) try { VW.onLand(i) } catch (x) { } }
    VW.el.querySelector('.jvs').innerHTML = ''; return true;
  }
  const vwOn = () => !!(VW && VW.el.classList.contains('on'));
  function vwMake() {
    const el = document.createElement('div'); el.id = 'jview'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Picture');
    el.innerHTML = `<div class="jvs"></div><div class="jvt"><span class="jvc"></span><button type="button" class="jvb jva" aria-label="Add pictures or videos" title="Add pictures or videos"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button><button type="button" class="jvb jvm" aria-label="Options: title, description, delete" title="Title, description, delete…"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button><button type="button" class="jvb jvx" aria-label="Close" title="Close (Esc)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>`
      + `<button type="button" class="jvg" data-d="-1" aria-label="Previous">‹</button><button type="button" class="jvg" data-d="1" aria-label="Next">›</button><div class="jvcap none"></div>`;
    document.body.append(el); VW = { el, list: [], at: 0, start: 0, onLand: null };
    const sc = el.querySelector('.jvs'), idx = () => Math.round(sc.scrollLeft / Math.max(1, sc.clientWidth));
    let tm = 0; sc.addEventListener('scroll', () => { clearTimeout(tm); tm = setTimeout(() => vwShow(idx()), 80) }, { passive: true });
    const go = d => { const i = Math.max(0, Math.min(VW.list.length - 1, idx() + d)); sc.scrollTo({ left: i * sc.clientWidth, behavior: 'smooth' }) };
    el.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b && b.classList.contains('jvx')) return vwClose();
      if (b && b.classList.contains('jva')) { const a = VW.act; vwClose(); if (a && a.add) a.add(); return }
      if (b && b.classList.contains('jvm')) { const r = b.getBoundingClientRect(); if (VW.act && VW.act.menu) VW.act.menu(VW.at, r.right - 200, r.bottom + 4); return }
      if (b && b.classList.contains('jvg')) return go(+b.dataset.d);
      if (b && b.classList.contains('jvp')) { const x = VW.list[+b.closest('.jvi').dataset.i]; if (x) playVideo(x); return }
      if (!e.target.closest('img') && !e.target.closest('.jvcap')) vwClose();   // a tap beside the picture
    });
    el.addEventListener('mousedown', e => { if (e.target.closest('button') || e.target.closest('img')) e.preventDefault() });
    document.addEventListener('keydown', e => { if (!vwOn()) return; if (typeof menuOn === 'function' && menuOn()) return; if (e.key === 'Escape') { e.preventDefault(); vwClose() } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1) } }, true);
    addEventListener('resize', () => { if (vwOn()) sc.scrollLeft = VW.at * sc.clientWidth });
  }
  function playVideo(it) {
    const h = host(); if (h && h.play) { h.play(pathOf(it.src), it.alt || ''); return }
    const v = document.querySelector(`.jmgi[data-src="${CSS.escape(it.src)}"] video`); if (v) { v.paused ? v.play() : v.pause() }
  }

  /* ---------- changing a group (one change each: Ctrl+Z / Undo takes it back) ---------- */
  // where a strip is in the text now, found from its element (the text may have changed since it was drawn)
  function here(view, el) { let pos; try { pos = view.posAtDOM(el) } catch (x) { return null } const g = groupAt(view.state.doc, pos); return g }
  function lines(view, g) { const D = view.state.doc, a = D.lineAt(g.from).number, b = D.lineAt(g.to).number, L = []; for (let i = a; i <= b; i++) L.push(D.line(i).text); return L }
  function rewrite(view, g, L, after) {
    const D = view.state.doc; let insert = L.join('\n'), to = g.to;
    if (!L.length) { to = Math.min(D.length, g.to + 1) }                       // nothing left: its line goes too
    if (after) { insert += (insert ? '\n\n' : '') + after; const nx = D.lineAt(g.to).number < D.lines ? D.line(D.lineAt(g.to).number + 1) : null; if (nx && nx.text.trim()) insert += '\n' }
    view.dispatch({ changes: { from: g.from, to, insert }, userEvent: 'input' });
  }
  function itemMenu(view, el, i, x, y, big) {
    const g = here(view, el); if (!g) return;
    const n = g.items.length, it = g.items[i]; if (!it) return;
    const vid = it.k === 'vid', what = vid ? 'video' : 'picture', has = (it.alt && capHTML(it)) || it.desc;
    menuAt(x, y, inBig(big, [
      ...(big && !vid ? [] : [{ stay: true, t: vid ? (host() ? 'Play it' : 'Play it · pause it') : 'Open it large', fn: () => vid ? playVideo(it) : openPic(it, g.items, null, actOf(view, el)) }]),
      { t: has ? 'Change the title or description' : 'Add a title or description', fn: () => capEdit(view, el, i) },
      ...(vid && !host() && J.host && J.host.openPath && !/^(data:|blob:|https?:)/.test(it.src) ? [{ t: 'Open it in the video player', fn: () => J.host.openPath(pathOf(it.src)) }] : []),
      ...(n > 1 && i > 0 ? [{ t: 'Move it left', fn: () => { const L = lines(view, g); [L[i - 1], L[i]] = [L[i], L[i - 1]]; landed(it.src); rewrite(view, g, L) } }] : []),
      ...(n > 1 && i < n - 1 ? [{ t: 'Move it right', fn: () => { const L = lines(view, g); [L[i + 1], L[i]] = [L[i], L[i + 1]]; landed(it.src); rewrite(view, g, L) } }] : []),
      ...(n > 1 ? [{ t: 'Take it out of the group', fn: () => { const L = lines(view, g), t = L.splice(i, 1)[0]; rewrite(view, g, L, t); toast(`The ${what} is on its own under the group`, { t: 'Undo', fn: () => undo(view) }) } }] : []),
      { t: n > 1 ? 'Add pictures or videos to the group' : 'Add pictures or videos beside it', fn: () => add(view, el) },
      ...(S.clip && host() ? [{ t: 'Paste the copied picture into the group', fn: () => { S.target = { view, src: it.src, at: Date.now() }; host().clipIn() } }] : []),
      '-',
      { t: `Delete the ${what}`, danger: true, fn: () => delItem(view, g, i, what) },
    ]));
  }
  // out of the entry (its file stays in attachments, so Undo, and the other device, still have it)
  function delItem(view, g, i, what) {
    const L = lines(view, g); L.splice(i, 1); rewrite(view, g, L);
    toast(`${what[0].toUpperCase() + what.slice(1)} deleted`, { t: 'Undo', fn: () => undo(view) });
  }

  /* ---------- a picture's (or video's) title and description: a small sheet ---------- */
  const CAP = { el: null, view: null, src: null };
  function capSheet() {
    if (CAP.el) return CAP.el;
    const el = document.createElement('div'); el.id = 'jmcapm'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Title and description');
    el.innerHTML = `<div class="jmcb"><div class="jmch"><img class="jmct" alt=""><b>Title and description</b></div>`
      + `<input class="jmci" type="text" placeholder="Title" aria-label="Title" maxlength="300" spellcheck="true" autocomplete="off">`
      + `<textarea class="jmcd" placeholder="Description" aria-label="Description" rows="3" spellcheck="true"></textarea>`
      + `<div class="jmcf"><button type="button" class="jmcx">Cancel</button><button type="button" class="jmcok">Save</button></div></div>`;
    el.addEventListener('mousedown', e => { if (e.target === el) { e.preventDefault(); capClose() } });
    el.querySelector('.jmcx').addEventListener('click', () => capClose());
    el.querySelector('.jmcok').addEventListener('click', () => capSave());
    el.querySelector('.jmci').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.querySelector('.jmcd').focus() } else if (e.key === 'Escape') { e.preventDefault(); capClose() } });
    const ta = el.querySelector('.jmcd'), grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, (window.JCTL && JCTL.seenH ? JCTL.seenH() : innerHeight) * .34) + 'px' };
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); capSave() } else if (e.key === 'Escape') { e.preventDefault(); capClose() } });
    document.body.append(el); CAP.el = el; CAP.grow = grow; return el;
  }
  function capEdit(view, el, i) {
    const g = here(view, el); if (!g) return; const it = g.items[i]; if (!it || it.k === 'aud') return;
    capOpen(view, it, null);
  }
  function capOpen(view, it, inl) {
    const s = capSheet(); CAP.view = view; CAP.src = it.src; CAP.inl = inl ? { from: inl.from, to: inl.to } : null;
    const t = s.querySelector('.jmct'); if (it.k === 'vid') { const m = metaOf(it.src); if (m && m.th) t.src = srcUrl(enc(m.th)); else t.removeAttribute('src') } else t.src = srcUrl(it.src);
    s.querySelector('.jmci').value = capHTML({ alt: it.alt }) ? it.alt : ''; s.querySelector('.jmcd').value = it.desc || '';
    s.classList.add('on'); document.body.classList.add('jm-cap'); CAP.grow();
    setTimeout(() => s.querySelector(it.alt ? '.jmcd' : '.jmci').focus(), 30);
  }
  const capOn = () => !!(CAP.el && CAP.el.classList.contains('on'));
  function capClose() { if (!CAP.el) return; CAP.el.classList.remove('on'); document.body.classList.remove('jm-cap'); const a = document.activeElement; if (a && CAP.el.contains(a)) a.blur() }
  function capSave() {
    const view = CAP.view, src = CAP.src; if (!view || !src) { capClose(); return }
    const title = CAP.el.querySelector('.jmci').value, desc = CAP.el.querySelector('.jmcd').value;
    if (CAP.inl) { const r = CAP.inl, D = view.state.doc, m = INL.exec(D.sliceString(r.from, Math.min(D.length, r.to))); capClose(); if (!m || m[2] !== src) { toast('It is no longer in the entry'); return } view.dispatch({ changes: { from: r.from, to: r.from + m[0].length, insert: lineOf(src, title, desc) }, userEvent: 'input' }); return }
    const g = groupOfSrc(view.state.doc, src); capClose(); if (!g) { toast('It is no longer in the entry'); return }
    const i = g.items.findIndex(x => x.src === src), L = lines(view, g); L[i] = lineOf(src, title, desc);
    if (L[i] !== lines(view, g)[i]) rewrite(view, g, L);
  }

  /* ---------- Backspace just under a picture, video or voice note: it is chosen (marked), and Backspace again deletes it;
     the line below is never joined onto the file's line (which turned it into its text) ---------- */
  function bsClear() { const b = S.bs; S.bs = null; if (b) for (const e of document.querySelectorAll('.jmsel')) e.classList.remove('jmsel') }
  function bsMark(view, g, i) {
    for (const el of view.dom.querySelectorAll('.jmg,.jmp,.jmv')) {
      const h = el.classList.contains('jmv') ? (() => { try { const p = view.posAtDOM(el), L = view.state.doc.lineAt(p); return { from: L.from, to: L.to } } catch (x) { return null } })() : here(view, el);
      if (!h || h.from !== g.from) continue;
      el.classList.add('jmsel'); if (el._go) { el._go(i, true); const it = el.querySelector(`.jmgi[data-i="${i}"]`); if (it) it.classList.add('jmsel') }
      break;
    }
  }
  function bsKey(view) {
    const sel = view.state.selection; if (sel.ranges.length > 1 || !sel.main.empty) return false;
    const D = view.state.doc, L = D.lineAt(sel.main.head), head = sel.main.head, file = EMB.test(L.text);
    // 1.22.1 (the phone): on the file's own line (a tap at a picture's edge) it is the same as under it; it used to take the
    // link's last letter, which turned the picture into text
    const own = PHONE && file && head > L.from; if (!own && (head !== L.from || L.number === 1)) return false;
    const P = own ? L : D.line(L.number - 1);
    if (!EMB.test(P.text)) { if (PHONE && file && P.text.trim() && !/^#{1,6} /.test(P.text)) { view.dispatch({ selection: { anchor: P.to }, scrollIntoView: true, userEvent: 'select' }); return true } return false }
    const g = groupAt(D, P.from); if (!g) return false;
    const i = g.items.findIndex(x => x.from === P.from), it = g.items[i]; if (!it) return false;
    const what = it.k === 'vid' ? 'video' : it.k === 'aud' ? 'voice note' : 'picture', now = Date.now(), b = S.bs;
    if (b && b.view === view && b.from === P.from && b.text === P.text && now - b.t < 6000) {
      if (now - b.last < 350) { b.last = now; return true }          // held down: it waits for a fresh press
      bsClear();
      if (it.k === 'aud' && V.src === it.src) vStop();
      view.dispatch({ changes: !own ? { from: P.from, to: L.from } : L.to < D.length ? { from: L.from, to: L.to + 1 } : { from: Math.max(0, L.from - 1), to: L.to }, userEvent: 'delete' });
      toast(`${what[0].toUpperCase() + what.slice(1)} deleted`, { t: 'Undo', fn: () => undo(view) });
      return true;
    }
    bsClear(); S.bs = { view, from: P.from, text: P.text, t: now, last: now };
    bsMark(view, g, Math.max(0, i));
    if (!PHONE) toast(`Backspace again deletes the ${what}`, { t: 'Delete it', fn: () => { const c = S.bs; if (!c) return; c.last = 0; c.t = Date.now(); bsKey(view) } });
    return true;
  }
  // typing on a file's line (the phone): the words go on a line of their own beside it, never into its link
  function typeGuard(view, from, to, text) {
    if (!PHONE || from !== to || !text || text.includes('\n')) return false;
    const D = view.state.doc, L = D.lineAt(from); if (!EMB.test(L.text)) return false;
    if (from === L.from) { view.dispatch({ changes: { from: L.from, insert: text + '\n' }, selection: { anchor: L.from + text.length }, userEvent: 'input.type' }); return true }
    view.dispatch({ changes: { from: L.to, insert: '\n' + text }, selection: { anchor: L.to + 1 + text.length }, scrollIntoView: true, userEvent: 'input.type' }); return true;
  }
  // 1.22.1, the phone: the same keys before the WebView edits the page itself. A phone's keyboard mostly sends no key the editor
  // knows but has the WebView change the page, which the editor then reads; beside a picture it takes away more than one letter
  // (Backspace on the empty line under a group took the whole group)
  const plain = (e, view) => PHONE && e.cancelable && !view.composing && view.state.selection.ranges.length === 1;
  // ... and under anything else drawn in place of its lines (a formula): the editor's own Backspace
  const many = (view, m) => !m.empty && view.state.doc.lineAt(m.from).number !== view.state.doc.lineAt(m.to).number; // (a selection over several lines, pictures in it perhaps)
  function bsUnder(view) {
    const m = view.state.selection.main, D = view.state.doc, L = D.lineAt(m.head);
    if (!many(view, m)) {
      if (!m.empty || m.head !== L.from || L.number === 1) return false;
      let n = null; try { n = view.domAtPos(L.from - 1).node } catch (x) { return false }
      const el = n && (n.nodeType === 1 ? n : n.parentElement); if (!el || (el.closest('.cm-line') && !el.closest('[contenteditable=false]'))) return false;
    }
    return keyTo(view, 'Backspace', 8);
  }
  function keyTo(view, key, n) { const k = new KeyboardEvent('keydown', { key, code: key, keyCode: n, which: n, cancelable: true, bubbles: true }); k.synthetic = true; view.contentDOM.dispatchEvent(k); return k.defaultPrevented }
  const enterOver = view => many(view, view.state.selection.main) && keyTo(view, 'Enter', 13);
  const phoneKeys = {
    keydown(e, view) {
      if ((e.key !== 'Backspace' && e.key !== 'Enter') || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.synthetic || !plain(e, view)) return false;
      return e.key === 'Enter' ? enterOver(view) : bsKey(view) || bsUnder(view);
    },
    // a word the keyboard builds up (Samsung's, others): the line of its own is made before its first letter
    compositionstart(e, view) {
      const m = view.state.selection.main, D = view.state.doc, L = D.lineAt(m.head); if (!PHONE || !m.empty || !EMB.test(L.text)) return false;
      view.dispatch(m.head === L.from ? { changes: { from: L.from, insert: '\n' }, selection: { anchor: L.from } } : { changes: { from: L.to, insert: '\n' }, selection: { anchor: L.to + 1 } }); return false;
    },
    beforeinput(e, view) {
      if (!plain(e, view)) return false;
      if (e.inputType === 'deleteContentBackward') return bsKey(view) || bsUnder(view);
      if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') return enterOver(view);
      const m = view.state.selection.main; if (e.inputType !== 'insertText' || !e.data) return false;
      if (many(view, m) && !/[\r\n]/.test(e.data)) { view.dispatch(view.state.replaceSelection(e.data), { scrollIntoView: true, userEvent: 'input.type' }); return true }
      return typeGuard(view, m.from, m.to, e.data);
    },
  };
  // ... and a tap at a picture's edge puts the cursor under it, where it shows
  const tapUnder = CM.EditorState.transactionFilter.of(tr => {
    if (!PHONE || !tr.selection || tr.docChanged || !tr.isUserEvent('select.pointer')) return tr;
    const m = tr.newSelection.main; if (!m.empty || tr.newSelection.ranges.length > 1) return tr;
    const D = tr.newDoc; let L = D.lineAt(m.head); if (!EMB.test(L.text)) return tr;
    while (L.number < D.lines && EMB.test(L.text)) L = D.line(L.number + 1);
    return EMB.test(L.text) || /^#{1,6} /.test(L.text) ? tr : [tr, { selection: { anchor: L.from }, sequential: true }];
  });
  // what the editors take in (the page adds it to every writing editor)
  function ext() {
    return [
      CM.Prec.highest(CM.EditorView.domEventHandlers(phoneKeys)), tapUnder,
      CM.Prec.highest(CM.keymap.of([{ key: 'Backspace', run: bsKey }])),
      CM.EditorView.inputHandler.of(typeGuard),
      CM.EditorView.updateListener.of(u => { if (S.bs && S.bs.view === u.view && (u.selectionSet || u.docChanged || u.focusChanged)) bsClear() }),
      noteChanges,
    ];
  }

  /* ---------- adding: the gallery (the phone), files (the PC), a paste, a voice note ---------- */
  const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}` };
  // a file (from a paste, a drop, the file picker) kept beside the journal: pictures as before (img-…), videos as vid-…
  async function attachFile(f) {
    if (/^image\//.test(f.type)) return imgRef(f);
    if (!/^video\//.test(f.type)) return '';
    try {
      const ext = (((f.name || '').match(/\.([a-z0-9]{2,5})$/i) || [])[1] || (f.type.split('/')[1] || 'mp4').replace('quicktime', 'mov')).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (J.host && J.host.attach) { const buf = new Uint8Array(await f.arrayBuffer()); return await J.host.attach(`vid-${stamp()}-${Math.random().toString(36).slice(2, 6)}.${ext}`, buf) }
      return await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f) });
    } catch (x) { toast('The video could not be added: ' + (x.message || x)); return '' }
  }
  // new files' lines: after a group (target), else under the cursor's line (a new group if they are pictures or videos)
  function insert(view, refs, o) {
    o = o || {}; refs = refs.filter(Boolean); if (!view || !refs.length) return;
    const txt = refs.map(r => typeof r === 'string' ? `![](${r})` : `![${r.alt || ''}](${r.ref})`).join('\n');
    const D = view.state.doc, g = o.src ? groupOfSrc(D, o.src) : null;
    if (g) { view.dispatch({ changes: { from: g.to, insert: '\n' + txt }, userEvent: 'input.paste' }); return }
    const p = view.state.selection.main.head, L = D.lineAt(p), ins = (L.text.trim() ? '\n' : '') + txt + '\n';
    view.dispatch({ changes: { from: L.to, insert: ins }, selection: { anchor: L.to + ins.length }, scrollIntoView: true, userEvent: 'input.paste' });
    if (!o.quiet) view.focus();
  }
  const journalView = () => (typeof activeView === 'function' && activeView()) || J.view;
  // the phone's files came in (its picker, its clipboard, the keyboard): put where they were asked for
  function mediaIn(o) {
    if (!o) return; if (o.err) toast(o.err);
    const refs = (o.refs || []).filter(Boolean); if (!refs.length) { if (o.cancel || o.err) S.target = null; return }
    const t = S.target && Date.now() - S.target.at < 30 * 60e3 ? S.target : null; S.target = null;
    const v = (t && t.view && t.view.dom.isConnected ? t.view : null) || journalView(); if (!v) return;
    insert(v, refs, { src: t && t.src });
    if (refs.length > 1) tell(`${refs.length} added: a group to swipe through`);
  }
  function add(view, el) {
    const g = el ? here(view, el) : null, src = g ? g.items[g.items.length - 1].src : null;
    const h = host();
    if (h && h.pick) { S.target = { view, src, at: Date.now() }; h.pick(); return }
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*,video/*'; i.multiple = true;
    i.addEventListener('change', async () => { const refs = []; for (const f of i.files) refs.push(await attachFile(f)); insert(view, refs, { src }) });
    i.click();
  }
  // a paste with pictures or videos in it (several at once make a group); with nothing the page can read, the phone's own
  // clipboard is asked (a picture copied in another app)
  function paste(e, v) {
    const dt = e.clipboardData, fs = [...((dt && dt.files) || [])].filter(f => /^(image|video)\//.test(f.type));
    if (fs.length) { e.preventDefault(); e.stopPropagation(); (async () => { const refs = []; for (const f of fs) refs.push(await attachFile(f)); insert(v, refs) })(); return true }
    const h = host(), txt = dt && (dt.getData('text/plain') || dt.getData('text/html'));
    if (h && !txt && S.clip) { e.preventDefault(); S.target = { view: v, src: null, at: Date.now() }; h.clipIn(); return true }
    return false;
  }
  function clipIn() { const h = host(); if (!h) return; S.target = { view: journalView(), src: null, at: Date.now() }; h.clipIn() }
  // the phone's clipboard holds a picture or a video (or no longer does): the bar's Paste shows (or goes)
  function clipHas(on) { S.clip = !!on; document.body.classList.toggle('jm-clip', S.clip) }

  /* ---------- the phone's videos: their first frame and length, asked of the phone once ---------- */
  function askInfo(src) {
    const h = host(); if (!h || !h.info || S.asked.has(src) || /^(data:|https?:|blob:)/.test(src)) return;
    S.asked.add(src); h.info(pathOf(src));
  }
  function info(path, o) {
    if (!o) return; const src = [...S.asked].find(s => pathOf(s) === path) || enc(path);
    metaSet(src, { ...(o.th ? { th: o.th } : {}), ...(o.ms ? { ms: o.ms } : {}), ...(o.w ? { w: o.w, h: o.h } : {}) });
    for (const it of document.querySelectorAll(`.jmgi.vid[data-src="${CSS.escape(src)}"]`)) {
      const im = it.querySelector('.jmpo'); if (im && o.th) im.src = srcUrl(enc(o.th)) + '?' + (o.v || '');
      const du = it.querySelector('.jmdu'); if (du && o.ms) du.textContent = fmt(o.ms);
    }
    for (const el of document.querySelectorAll(`.jmv[data-src="${CSS.escape(src)}"]`)) vDraw(el);
  }

  /* ---------- voice notes: a player in the text (the phone plays them itself, on with the screen off) ---------- */
  const V = { src: null, ms: 0, dur: 0, playing: false, a: null, t: 0, at: 0 };
  const AU = () => J.host && J.host.au;
  const vName = (src, alt) => {
    const m = /voice-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})/.exec(String(src));
    const a = String(alt || '').trim();
    return (a && !/^voice note$/i.test(a) ? a : 'Voice note') + (m ? ` · ${m[4]}:${m[5]}` : '');
  };
  function voiceEl(view, src, alt) {
    const el = document.createElement('span'); el.className = 'jmv'; el.dataset.src = src;
    el.innerHTML = `<button type="button" class="jmvp" aria-label="Play">${PLAY}</button><span class="jmvm"><span class="jmvn">${esc(vName(src, alt))}</span><span class="jmvb"><i></i></span></span><span class="jmvt"></span>`;
    el.addEventListener('mousedown', e => e.preventDefault());
    el.addEventListener('click', e => {
      e.preventDefault();
      if (e.target.closest('.jmvp')) { vToggle(src, alt); return }
      const b = e.target.closest('.jmvb'); if (b) { const r = b.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); vSeek(src, alt, f) }
    });
    el.addEventListener('contextmenu', e => { e.preventDefault(); voiceMenu(view, el, src, alt, e.clientX, e.clientY) });
    let lt = 0; el.addEventListener('touchstart', e => { const t = e.touches[0]; clearTimeout(lt); lt = setTimeout(() => voiceMenu(view, el, src, alt, t.clientX, t.clientY + 10), 520) }, { passive: true });
    el.addEventListener('touchmove', () => clearTimeout(lt), { passive: true }); el.addEventListener('touchend', () => clearTimeout(lt), { passive: true });
    vDraw(el); if (!(metaOf(src) || {}).ms) vProbe(src);
    return el;
  }
  function voiceMenu(view, el, src, alt, x, y) {
    menuAt(x, y, [
      { t: V.src === src && V.playing ? 'Pause it' : 'Play it', fn: () => vToggle(src, alt) },
      { t: 'From the start', fn: () => vSeek(src, alt, 0) },
      '-',
      { t: 'Delete the voice note', danger: true, fn: () => { let pos; try { pos = view.posAtDOM(el) } catch (x) { return } const D = view.state.doc, L = D.lineAt(pos), whole = EMB.test(L.text); if (V.src === src) vStop(); view.dispatch({ changes: whole ? { from: L.from, to: Math.min(D.length, L.to + 1) } : { from: pos, to: pos + D.sliceString(pos, L.to).indexOf(')') + 1 }, userEvent: 'delete' }); toast('Voice note deleted', { t: 'Undo', fn: () => undo(view) }) } },
    ]);
  }
  const vDur = src => (V.src === src && V.dur) || ((metaOf(src) || {}).ms || 0);
  function vNow() { if (!V.playing) return V.ms; const t = V.ms + (performance.now() - V.at); return V.dur ? Math.min(t, V.dur) : t }
  function vDraw(el) {
    const src = el.dataset.src, me = V.src === src, d = vDur(src), ms = me ? vNow() : 0;
    el.classList.toggle('on', me && V.playing);
    const b = el.querySelector('.jmvp'); const want = me && V.playing ? 'pause' : 'play'; if (b.dataset.s !== want) { b.dataset.s = want; b.innerHTML = want === 'pause' ? PAUSE : PLAY; b.setAttribute('aria-label', want === 'pause' ? 'Pause' : 'Play') }
    el.querySelector('.jmvb i').style.width = (d ? Math.min(100, ms / d * 100) : 0) + '%';
    el.querySelector('.jmvt').textContent = me && (V.playing || ms > 0) ? `${fmt(ms)}${d ? ' / ' + fmt(d) : ''}` : d ? fmt(d) : '';
  }
  const vAll = () => { for (const el of document.querySelectorAll('.jmv')) vDraw(el) };
  function vTick() { cancelAnimationFrame(V.t); if (!V.playing) { vAll(); return } const go = () => { vAll(); if (V.playing) V.t = requestAnimationFrame(() => setTimeout(go, 200)) }; go() }
  // the phone's player says what it does (window.jAu, shared with transcript pages)
  function auState(s) {
    if (!s) return;
    if (!s.path || !V.src || s.path !== pathOf(V.src)) { if (V.src && V.playing) { V.playing = false; vTick() } return }
    V.playing = !!s.playing; V.ms = +s.ms || 0; V.at = performance.now(); if (s.dur > 0) { V.dur = +s.dur; metaSet(V.src, { ms: V.dur }) }
    if (s.ev === 'end') { V.ms = 0; V.playing = false } if (s.ev === 'err') { V.playing = false; toast('The voice note could not be played' + (s.err ? ': ' + s.err : '')) }
    vTick();
  }
  function vSub(src) { const m = /voice-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})/.exec(String(src)); return m ? `${longDate(`${m[1]}-${m[2]}-${m[3]}`)}, ${m[4]}:${m[5]}` : '' }
  function vToggle(src, alt) {
    if (V.src === src && V.playing) { vPause(); return }
    vPlay(src, alt, null);
  }
  function vPlay(src, alt, ms) {
    const au = AU();
    if (V.src !== src) { if (V.a) V.a.pause(); V.src = src; V.ms = 0; V.dur = (metaOf(src) || {}).ms || 0 }
    if (au) { V.playing = true; V.at = performance.now(); if (ms != null) V.ms = ms; au.open(pathOf(src), 'voice:' + pathOf(src), vName(src, alt).replace(/ · .*/, ''), vSub(src), ms == null ? -1 : ms, true); vTick(); return }
    if (!V.a) {
      V.a = new Audio(); V.a.preload = 'auto';
      const sync = () => { V.ms = V.a.currentTime * 1000; V.at = performance.now(); V.playing = !V.a.paused && !V.a.ended; if (isFinite(V.a.duration) && V.a.duration > 0) V.dur = V.a.duration * 1000; vTick() };
      for (const ev of ['play', 'pause', 'seeked', 'loadedmetadata', 'timeupdate']) V.a.addEventListener(ev, sync);
      V.a.addEventListener('ended', () => { V.ms = 0; V.playing = false; vTick() });
      V.a.addEventListener('error', () => { V.playing = false; vTick(); toast('The voice note could not be played') });
    }
    const url = srcUrl(src); if (V.a.dataset.src !== src) { V.a.src = url; V.a.dataset.src = src }
    if (ms != null) V.a.currentTime = ms / 1000;
    V.a.play().catch(() => { });
  }
  function vPause() { const au = AU(); if (au && V.src) au.pause(); else if (V.a) V.a.pause(); V.ms = vNow(); V.playing = false; vTick() }
  function vStop() { vPause(); if (AU()) AU().close(); V.src = null; vAll() }
  function vSeek(src, alt, f) {
    const d = vDur(src); if (!d && f > 0) { vPlay(src, alt, null); return }
    const ms = Math.round(f * d);
    if (V.src === src) { const au = AU(); if (au) { au.seek(ms); V.ms = ms; V.at = performance.now(); vTick() } else if (V.a) V.a.currentTime = ms / 1000; if (!V.playing) vPlay(src, alt, ms); return }
    vPlay(src, alt, ms);
  }
  // a voice note's length, before it is played: the phone asks itself; the PC reads the file's start
  const probeQ = []; let probing = false;
  function vProbe(src) {
    if (/^(data:|blob:)/.test(src) && !/^data:audio/.test(src)) return;
    if (host()) { askInfo(src); return }
    if (probeQ.includes(src)) return; probeQ.push(src); if (!probing) probeNext();
  }
  function probeNext() {
    const src = probeQ.shift(); if (!src) { probing = false; return } probing = true;
    const a = new Audio(); a.preload = 'metadata'; let done = false;
    const fin = () => { if (done) return; done = true; if (isFinite(a.duration) && a.duration > 0) { metaSet(src, { ms: Math.round(a.duration * 1000) }); for (const el of document.querySelectorAll(`.jmv[data-src="${CSS.escape(src)}"]`)) vDraw(el) } a.removeAttribute('src'); a.load(); setTimeout(probeNext, 30) };
    a.addEventListener('loadedmetadata', fin); a.addEventListener('error', fin); setTimeout(fin, 4000); a.src = srcUrl(src);
  }

  /* ---------- recording a voice note (the phone): a sheet over the bar while it records ---------- */
  function recEl() {
    let el = $('#jmrec'); if (el) return el;
    el = document.createElement('div'); el.id = 'jmrec'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Recording a voice note');
    el.innerHTML = `<div class="jmrbox"><i class="jmrdot"></i><div class="jmrm"><b>Recording</b><span class="jmrt">0:00</span></div><span class="jmrl"><i></i></span>`
      + `<button type="button" class="jmrx">Cancel</button><button type="button" class="jmrok">Done</button></div>`;
    el.addEventListener('mousedown', e => e.preventDefault());
    el.querySelector('.jmrx').addEventListener('click', () => recStop(false));
    el.querySelector('.jmrok').addEventListener('click', () => recStop(true));
    document.body.append(el); return el;
  }
  function rec() {
    const h = host(); if (!h || !h.recStart) { toast('Voice notes are recorded on the phone'); return }
    if (S.rec) { recStop(true); return }
    if (V.playing) vPause();
    S.target = { view: journalView(), src: null, at: Date.now() };
    h.recStart();                                     // the phone answers through jRec (it may ask for the microphone first)
  }
  function recStop(keep) { const h = host(); if (h && S.rec) h.recStop(!!keep); if (!keep) recShow(false) }
  function recShow(on) {
    const el = recEl(); el.classList.toggle('on', !!on); document.body.classList.toggle('jm-rec', !!on);
    clearInterval(S.recT);
    if (on) { const t0 = Date.now(); S.recT = setInterval(() => { el.querySelector('.jmrt').textContent = fmt(Date.now() - t0); const h = host(); const lv = h && h.recLevel ? h.recLevel() : 0; el.querySelector('.jmrl i').style.transform = `scaleX(${Math.max(.04, Math.min(1, lv))})` }, 90) }
  }
  function recState(o) {
    if (!o) return;
    if (o.state === 'on') { S.rec = true; recShow(true); return }
    S.rec = null; recShow(false);
    if (o.state === 'done' && o.ref) { if (o.ms) metaSet(enc(o.ref), { ms: o.ms }); mediaIn({ refs: [{ ref: o.ref, alt: 'Voice note' }] }); if (o.why === 'left') toast('The recording stopped when you left Journal, and is kept'); return }
    if (o.state === 'denied') { toast('Journal needs the microphone for voice notes: allow it in Android’s settings'); return }
    if (o.state === 'err') toast('The voice note could not be recorded' + (o.e ? ': ' + o.e : ''));
  }

  /* ---------- the phone's writing bar: undo and redo always in reach; two fingers tap to undo, three to redo ---------- */
  function phoneUndo() {
    let tp = null;
    document.addEventListener('touchstart', e => {
      if (!(e.target.closest && e.target.closest('.cm-editor')) || e.target.closest('.jmg,.jmv,.jmp,.jmip')) { tp = null; return }
      if (e.touches.length >= 2) { if (!tp) tp = { t: performance.now(), n: 0, pts: new Map(), moved: false }; tp.n = Math.max(tp.n, e.touches.length); for (const t of e.touches) if (!tp.pts.has(t.identifier)) tp.pts.set(t.identifier, [t.clientX, t.clientY]) }
    }, { passive: true, capture: true });
    document.addEventListener('touchmove', e => { if (!tp) return; for (const t of e.touches) { const p = tp.pts.get(t.identifier); if (p && Math.hypot(t.clientX - p[0], t.clientY - p[1]) > 14) tp.moved = true } }, { passive: true, capture: true });
    document.addEventListener('touchend', e => {
      if (!tp || e.touches.length) return; const g = tp; tp = null;
      if (g.moved || performance.now() - g.t > 350) return;
      const v = journalView(); if (!v) return;
      const ok = (g.n >= 3 ? redo : undo)(v); if (!ok) tell(g.n >= 3 ? 'Nothing to redo' : 'Nothing to undo');
    }, { passive: true, capture: true });
    document.addEventListener('touchcancel', () => { tp = null }, { passive: true, capture: true });
  }

  // the bar made simple (user, 2026-12-24: "make the whole UI much simpler, bigger buttons and systems for important things"):
  // one row of big named buttons for what is used most (Undo, Redo, Section, Media, Voice, Paste when a picture is copied),
  // and More, which shows every other writing tool (none of them gone) in a row above it
  function simpleBar() {
    const kb = $('#kb'); if (!kb || kb.classList.contains('kb2')) return;
    const MAIN = { undo: 'Undo', redo: 'Redo', sec: 'Section', pic: 'Media', rec: 'Voice', paste: 'Paste' };
    const row = document.createElement('div'); row.className = 'kbmain';
    const more = document.createElement('div'); more.className = 'kbmore'; more.setAttribute('role', 'toolbar'); more.setAttribute('aria-label', 'More writing tools');
    for (const c of [...kb.children]) {
      if (c.tagName === 'BUTTON' && MAIN[c.dataset.k]) row.append(c);
      else if (c.tagName === 'BUTTON') more.append(c);
      else if (c.tagName === 'I' && !c.classList.contains('kbfix') && more.lastElementChild && more.lastElementChild.tagName === 'BUTTON') more.append(c);
      else c.remove();
    }
    for (const k of ['undo', 'redo', 'sec', 'pic', 'rec', 'paste']) { const b = row.querySelector(`[data-k=${k}]`); if (b) row.append(b) }
    const sb = row.querySelector('[data-k=sec]'); if (sb) sb.innerHTML = `<span class="kbsd"><i style="--sc:var(--c-g)"></i><i style="--sc:var(--c-b)"></i><i style="--sc:var(--c-o)"></i></span>`;
    const pb = row.querySelector('[data-k=paste]'); if (pb) pb.innerHTML = svgI('<rect x="3.5" y="2.8" width="9" height="11" rx="1.8"/><path d="M6 2.8h4v2H6z"/><circle cx="7" cy="8.3" r="1"/><path d="M4 12.3l2.6-2.4 1.8 1.6 1.4-1.2 2.6 2.2"/>', 18);
    for (const b of row.querySelectorAll('button')) { const l = document.createElement('span'); l.className = 'kbl'; l.textContent = MAIN[b.dataset.k]; b.append(l) }
    const mb = document.createElement('button'); mb.type = 'button'; mb.dataset.k = 'more'; mb.title = 'More writing tools'; mb.setAttribute('aria-label', 'More writing tools'); mb.setAttribute('aria-expanded', 'false');
    mb.innerHTML = svgI('<circle cx="3.5" cy="8" r="1.1" fill="currentColor"/><circle cx="8" cy="8" r="1.1" fill="currentColor"/><circle cx="12.5" cy="8" r="1.1" fill="currentColor"/>', 18) + '<span class="kbl">More</span>';
    mb.addEventListener('click', () => { const on = !document.body.classList.contains('kb-more'); document.body.classList.toggle('kb-more', on); mb.classList.toggle('on', on); mb.setAttribute('aria-expanded', String(on)); try { localStorage.setItem('journal.kbmore', on ? '1' : '') } catch (x) { } });
    row.append(mb);
    kb.append(more, row); kb.classList.add('kb2');
    try { if (localStorage.getItem('journal.kbmore')) { document.body.classList.add('kb-more'); mb.classList.add('on'); mb.setAttribute('aria-expanded', 'true') } } catch (x) { }
  }

  /* ---------- the look ---------- */
  const CSSX = `
#jview{position:fixed;inset:0;z-index:96;display:none;background:#000;color:#fff;user-select:none;-webkit-user-select:none}#jview.on{display:block}
#jview .jvs{position:absolute;inset:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior:contain}#jview .jvs::-webkit-scrollbar{display:none}
#jview .jvi{position:relative;flex:0 0 100%;height:100%;scroll-snap-align:center;scroll-snap-stop:always;display:grid;place-items:center}
#jview .jvi img{max-width:100%;max-height:100%;object-fit:contain;display:block}
#jview .jvn{width:60%;aspect-ratio:16/9;background:var(--pp92,#222);border-radius:8px}
#jview .jvp{position:absolute;left:50%;top:50%;width:72px;height:72px;margin:-36px 0 0 -36px;border:0;border-radius:50%;background:var(--pp93,#000a);color:#fff;display:grid;place-items:center}#jview .jvp svg{width:30px;height:30px}
#jview .jvt{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;justify-content:space-between;padding:env(safe-area-inset-top) 6px 0 16px;height:56px;background:linear-gradient(var(--pp93,#000a),transparent);pointer-events:none}
#jview .jvc{font:600 14px var(--font);color:var(--pp94,#ddd);flex:1}body.jm-view #menu{z-index:98}#jview.nomenu .jvm,#jview.noadd .jva{display:none}
#jview .jvb{pointer-events:auto;width:48px;height:48px;border:0;border-radius:50%;background:transparent;color:#fff;display:grid;place-items:center}#jview .jvb:active{background:var(--pp95,#ffffff22)}
#jview .jvg{position:absolute;top:50%;width:48px;height:72px;margin-top:-36px;border:0;border-radius:10px;background:var(--pp96,#0006);color:#fff;font:400 34px/1 var(--font);display:grid;place-items:center;cursor:pointer;opacity:.7}
#jview .jvg[data-d="-1"]{left:10px}#jview .jvg[data-d="1"]{right:10px}#jview .jvg:hover{opacity:1}
body.phone #jview .jvg,#jview.one .jvg{display:none}
#jview .jvcap{position:absolute;left:0;right:0;bottom:0;padding:28px 18px calc(16px + env(safe-area-inset-bottom));background:linear-gradient(transparent,var(--pp97,#000c));font:15px/1.4 var(--font);color:var(--pp98,#eee);display:flex;flex-direction:column;gap:3px}#jview .jvcap.none{display:none}
#jview .jvcap b{font-weight:650}#jview .jvcap span{color:var(--pp99,#bbb)}
/* the space above and below is a clear border, not margin: CodeMirror measures a block's height without its margins, so a margin
   left every line below a group a little off (where a tap lands, the day boxes). The corners' heights take in the
   border, so the inside keeps its round 12px corners. */
.ed .jmg{--gh:min(62vh,400px);position:relative;display:block;margin:0;border:solid transparent;border-width:6px 0 8px;background-clip:padding-box;border-radius:12px 12px 12px 12px / 18px 18px 20px 20px;background-color:var(--pp28,#ffffff08);overflow:hidden;user-select:none;-webkit-user-select:none}
.ed .jmgs{display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;height:var(--gh)}
.ed .jmgs::-webkit-scrollbar{display:none}
.ed .jmgi{position:relative;flex:0 0 100%;height:100%;scroll-snap-align:center;scroll-snap-stop:always;display:grid;place-items:center;background:var(--pp100,#0000001f)}
.ed .jmgi img,.ed .jmgi video{display:block;max-width:100%;max-height:100%;object-fit:contain;border-radius:0}
.ed .jmgi video{width:100%;height:100%;background:#000}
.ed .jmg.one{--gh:min(56vh,360px)}
.ed .jmgi.vid{background:#000;cursor:pointer}
.ed .jmbad{display:none;position:absolute;inset:0;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:var(--pp101,#111);color:var(--muted);font:13px var(--font)}
.ed .jmgi.bad .jmbad{display:flex}.ed .jmbad button{border:0;border-radius:8px;padding:7px 12px;background:var(--accent);color:var(--pp73,#141414);font:600 13px var(--font);cursor:pointer}
.ed .jmgi .jmpo{width:100%;height:100%;object-fit:contain}
.ed .jmgi .jmpo:not([src]){visibility:hidden}
.ed .jmpl{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;display:grid;place-items:center;background:var(--pp93,#000a);color:#fff;box-shadow:0 2px 14px var(--pp27,#0008);pointer-events:none}
.ed .jmpl svg{width:22px;height:22px;margin-left:3px}
.ed .jmdu{position:absolute;right:10px;bottom:10px;padding:2px 7px;border-radius:6px;background:var(--pp102,#000b);color:#fff;font:600 11.5px var(--mono);pointer-events:none}.ed .jmdu:empty{display:none}
.ed .jmgd{position:absolute;left:0;right:0;top:calc(var(--gh) - 15px);display:flex;justify-content:center;gap:6px;pointer-events:none}
.ed .jmgd i{width:6px;height:6px;border-radius:50%;background:var(--pp103,#ffffff70);box-shadow:0 0 3px var(--pp25,#000a);transition:transform .15s,background .15s}.ed .jmgd i.on{background:#fff;transform:scale(1.25)}
.ed .jmgc{position:absolute;left:10px;top:9px;padding:2px 8px;border-radius:2em;background:var(--pp93,#000a);color:#fff;font:600 11px var(--mono);pointer-events:none}
.ed .jmga{position:absolute;right:8px;top:8px;width:32px;height:32px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:var(--pp93,#000a);color:#fff;cursor:pointer;opacity:.85}
.ed .jmga:hover,.ed .jmga:active{opacity:1;background:color-mix(in srgb,var(--accent) 60%,#000)}
.ed .jmgp{position:absolute;top:calc(var(--gh) / 2 - 18px);width:36px;height:36px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:var(--pp93,#000a);color:#fff;cursor:pointer;opacity:0;transition:opacity .15s}
.ed .jmgl{left:8px}.ed .jmgr{right:8px}.ed .jmg:hover .jmgp{opacity:.85}.ed .jmg.at0 .jmgl,.ed .jmg.atn .jmgr{display:none}
body.phone .ed .jmgp{display:none}
body.phone .ed .jmg{margin:0 -6px}body.phone .ed .jmg{--gh:min(52vh,330px)}body.phone .ed .jmg.one{--gh:min(46vh,290px)}
.ed .jmv{display:inline-flex;align-items:center;gap:10px;width:min(100%,420px);margin:3px 0;padding:6px 12px 6px 6px;border-radius:2em;background:color-mix(in srgb,var(--accent) 12%,var(--pp41,#ffffff06));vertical-align:middle;user-select:none;-webkit-user-select:none;cursor:default}
.ed .jmv .jmvp{flex:none;width:34px;height:34px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:var(--accent);color:var(--pp73,#141414);cursor:pointer}
.ed .jmv .jmvp svg{width:16px;height:16px}.ed .jmv .jmvp[data-s=play] svg{margin-left:2px}
.ed .jmv .jmvm{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
.ed .jmv .jmvn{font:600 12.5px/1.2 var(--font);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ed .jmv .jmvb{position:relative;display:block;height:5px;border-radius:3px;background:var(--pp4,#ffffff1c);cursor:pointer}
.ed .jmv .jmvb::before{content:'';position:absolute;inset:-9px 0}
.ed .jmv .jmvb i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:var(--accent)}
.ed .jmv .jmvt{flex:none;font:500 11.5px var(--mono);color:var(--muted);min-width:34px;text-align:right}
.ed .jmv.on{background:color-mix(in srgb,var(--accent) 20%,var(--pp28,#ffffff08))}
#jmrec{position:fixed;left:0;right:0;bottom:0;z-index:66;display:none;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:var(--pp76,#262626);border-top:1px solid var(--pp12,#3a3a3a);box-shadow:0 -8px 30px var(--pp30,#0009)}
#jmrec.on{display:block}
#jmrec .jmrbox{display:flex;align-items:center;gap:12px}
#jmrec .jmrdot{flex:none;width:12px;height:12px;border-radius:50%;background:#fb464c;animation:jmrb 1.2s ease-in-out infinite}
@keyframes jmrb{50%{opacity:.35}}
#jmrec .jmrm{display:flex;flex-direction:column;gap:1px;min-width:74px}#jmrec .jmrm b{font:600 14px var(--font);color:var(--ink)}#jmrec .jmrt{font:500 13px var(--mono);color:var(--muted)}
#jmrec .jmrl{flex:1;height:6px;border-radius:3px;background:var(--pp16,#ffffff14);overflow:hidden}#jmrec .jmrl i{display:block;height:100%;background:#fb464c;transform-origin:left;transform:scaleX(.04);transition:transform 90ms linear}
#jmrec button{flex:none;height:40px;padding:0 14px;border:0;border-radius:10px;font:600 14px var(--font);cursor:pointer}
#jmrec .jmrx{background:transparent;color:var(--muted)}#jmrec .jmrok{background:var(--accent);color:var(--pp73,#141414)}
body.phone.k-journal #kb.kb2,body.phone.k-note #kb.kb2{height:auto;flex-direction:column;align-items:stretch;padding:0;overflow:visible}
body.phone #kb.kb2 .kbmain{display:flex;align-items:stretch;height:60px;padding:2px 4px calc(2px + env(safe-area-inset-bottom))}
body.phone #kb.kb2 .kbmain button{flex:1 1 0;min-width:44px;height:56px;padding:0 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-radius:12px;color:var(--ink)}
body.phone #kb.kb2 .kbmain button svg{width:22px;height:22px}
body.phone #kb.kb2 .kbmain .kbl{font:600 10.5px/1 var(--font);letter-spacing:.01em;color:var(--muted);white-space:nowrap}
body.phone #kb.kb2 .kbmain button:active{background:var(--pp18,#ffffff1a)}
body.phone #kb.kb2 .kbmain [data-k=sec] .kbsd{display:inline-flex;gap:3px;height:22px;align-items:center}body.phone #kb.kb2 .kbmain [data-k=sec] .kbsd i{display:block;width:8px;height:8px;margin:0;border-radius:50%;background:var(--sc)}
body.phone #kb.kb2 .kbmain [data-k=rec] svg{color:#ff8a8e}
body.phone #kb.kb2 .kbmain [data-k=paste]{display:none;background:color-mix(in srgb,var(--accent) 22%,transparent)}body.phone.jm-clip #kb.kb2 .kbmain [data-k=paste]{display:flex}
body.phone #kb.kb2 .kbmain [data-k=more].on{background:var(--pp16,#ffffff14)}
body.phone #kb.kb2 .kbmore{display:none;align-items:center;height:50px;padding:0 4px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;border-bottom:1px solid var(--line)}
body.phone #kb.kb2 .kbmore::-webkit-scrollbar{display:none}
body.phone.kb-more #kb.kb2 .kbmore{display:flex}
body.phone #kb.kb2 .kbmore button{flex:none;min-width:46px;height:44px}
body.phone.k-journal #main,body.phone.k-note #main{padding-bottom:60px}body.phone.kb-more.k-journal #main,body.phone.kb-more.k-note #main{padding-bottom:110px}
body.phone #toast{bottom:78px}body.phone.kb-more #toast{bottom:128px}
body.phone #jgo{bottom:74px}body.phone.kb-more #jgo{bottom:124px}
body.jm-rec #kb{visibility:hidden}
.ed .jmp{position:relative;display:block;margin:6px 0 8px;user-select:none;-webkit-user-select:none;--mh:min(70vh,640px)}
body.phone .ed .jmp{--mh:62vh}
.ed .jmpi{position:relative;display:block;max-width:100%;border-radius:8px;overflow:hidden;background:var(--pp28,#ffffff08)}
.ed .jmpi.sized{width:min(100%,var(--w),calc(var(--mh) * var(--r)));aspect-ratio:var(--r)}
.ed .jmpi img{display:block;max-width:100%;max-height:var(--mh);border-radius:8px}
.ed .jmpi.sized img{width:100%;height:100%;max-height:none;object-fit:contain}
.ed .jmpi:not(.sized){display:inline-block;min-width:120px;min-height:80px;vertical-align:top}
.ed .jmp.bad .jmpi{display:grid;place-items:center;width:200px;height:120px;aspect-ratio:auto}.ed .jmp.bad .jmpi img{display:none}
.ed .jmp.bad .jmpi::after{content:'This picture is missing';font:13px var(--font);color:var(--muted)}
.ed .jmmo{position:absolute;top:8px;width:32px;height:32px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:var(--pp93,#000a);color:#fff;cursor:pointer;opacity:.85;transition:opacity .15s}
.ed .jmmo:active{background:color-mix(in srgb,var(--accent) 60%,#000)}
.ed .jmp .jmmo{right:8px}
.ed .jmg .jmmo{right:46px}
body:not(.phone) .ed .jmmo{opacity:0}body:not(.phone) .ed .jmp:hover .jmmo,body:not(.phone) .ed .jmg:hover .jmmo{opacity:.85}
.ed .jmip{position:relative;display:inline-block;max-width:100%;vertical-align:top;margin:4px 0}
.ed .jmip img{display:block;max-width:100%;max-height:min(70vh,640px);border-radius:6px}.ed .jmip .jmmo{right:6px;top:6px;width:28px;height:28px}
.ed .jmip.bad{min-width:160px;min-height:60px;background:var(--pp29,#ffffff0a);border-radius:6px}.ed .jmip.bad img{display:none}
body:not(.phone) .ed .jmip:hover .jmmo{opacity:.85}
.ed .jmcap{display:block;padding:7px 2px 1px;cursor:pointer}.ed .jmcap.none{display:none}
.ed .jmg .jmcap{padding:8px 12px 10px}
.ed .jmcap b{display:block;font:600 15px/1.35 var(--font);color:var(--ink)}
.ed .jmcap span{display:block;margin-top:2px;font:14px/1.45 var(--font);color:var(--muted);white-space:pre-wrap;overflow-wrap:anywhere}
.ed .jmsel,.ed .jmp.jmsel .jmpi{outline:2.5px solid var(--accent);outline-offset:2px}.ed .jmp.jmsel{outline:0}
.ed .jmg.jmsel{outline:0}.ed .jmg.jmsel::after{content:'';position:absolute;inset:0;border:2.5px solid var(--accent);border-radius:12px;pointer-events:none;z-index:4}
#jmcapm{position:fixed;inset:0;z-index:88;display:none;background:var(--pp46,#0009);align-items:flex-start;justify-content:center;padding-top:calc(16*var(--vvh,1vh))}
#jmcapm.on{display:flex}
#jmcapm .jmcb{width:min(460px,calc(100vw - 24px));display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:12px;background:var(--bg3,var(--pp104,#2a2a2a));box-shadow:0 0 0 1px var(--pp2,#444),0 16px 40px var(--pp105,#000b)}
#jmcapm .jmch{display:flex;align-items:center;gap:10px}#jmcapm .jmch b{font:600 15px var(--font);color:var(--ink)}
#jmcapm .jmct{width:44px;height:44px;border-radius:6px;object-fit:cover;background:var(--pp14,#ffffff10)}#jmcapm .jmct:not([src]){visibility:hidden}
#jmcapm input,#jmcapm textarea{width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid var(--pp2,#444);border-radius:8px;background:var(--bg,var(--pp106,#1e1e1e));color:var(--ink);font:15px/1.4 var(--font);outline:0;resize:none}
#jmcapm input:focus,#jmcapm textarea:focus{border-color:var(--accent)}
#jmcapm .jmcf{display:flex;justify-content:flex-end;gap:8px}
#jmcapm button{height:38px;padding:0 16px;border:0;border-radius:9px;font:600 14px var(--font);cursor:pointer}
#jmcapm .jmcx{background:transparent;color:var(--muted)}#jmcapm .jmcok{background:var(--accent);color:var(--pp73,#141414)}
body.phone #jmcapm{align-items:flex-end;padding:0}
body.phone #jmcapm .jmcb{width:100%;border-radius:16px 16px 0 0;padding:16px 14px calc(12px + env(safe-area-inset-bottom));box-shadow:0 -10px 30px var(--pp25,#000a)}
body.phone #jmcapm input,body.phone #jmcapm textarea{font-size:16px}
body.phone #jmcapm button{height:44px;padding:0 20px;font-size:15px}
`;

  /* ---------- the phone's opening (1.13.0, user: "make the start smooth and quick, when it opens it like glitches, make a
     smooth transition to the app"): the phone keeps its cover (the app's splash) up until the journal is in place, where
     you go on writing, with the pictures in view drawn; then it fades into it. Told once; the phone gives up waiting by itself. */
  function ready() {
    if (S.ready || !(J.host && J.host.ready)) return;
    const send = () => { if (S.ready) return; S.ready = true; try { J.host.ready() } catch (x) { } };
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const col = document.querySelector('#col'), r = col && col.getBoundingClientRect();
      const wait = r ? [...document.querySelectorAll('#col .cm-editor img')].filter(im => { if (im.complete) return false; const b = im.getBoundingClientRect(); return b.bottom > r.top && b.top < r.bottom }) : [];
      if (!wait.length) { send(); return }
      let left = wait.length; const one = () => { if (--left <= 0) requestAnimationFrame(send) };
      for (const im of wait) { im.addEventListener('load', one, { once: true }); im.addEventListener('error', one, { once: true }) }
      setTimeout(send, 280);
    }));
  }

  /* ---------- the start (called by the page's boot) ---------- */
  function init() {
    if (S.inited) return; S.inited = true;
    const st = document.createElement('style'); st.id = 'jmediacss'; st.textContent = CSSX; document.head.append(st);
    // the phone's player: voice notes follow it too (transcript pages keep theirs)
    const ja = window.jAu; window.jAu = s => { try { if (ja) ja(s) } catch (x) { console.warn(x) } try { auState(s) } catch (x) { console.warn('voice', x) } };
    const js = window.jAuShow; window.jAuShow = () => { const s = AU() && AU().state(); if (s && s.page && String(s.page).startsWith('voice:')) { if (typeof toJournalTab === 'function') toJournalTab(); else if (T.cur !== T.list[0]) tabAct(T.list[0], { focus: false }); return } if (js) js() };
    // Back: the title sheet closes; a voice note being recorded stops and is kept (1.14.0: Back sent Journal away instead)
    const jb = window.jBack; window.jBack = () => { if (vwOn() && typeof menuOn === 'function' && menuOn()) { menuOff(); return true } if (vwClose()) return true; if (capOn()) { capClose(); return true } if (S.rec) { recStop(true); return true } return jb ? jb() : false };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && capOn()) { e.preventDefault(); capClose() } });
    if (PHONE) {
      phoneUndo(); simpleBar();
      const h = host(); if (h && h.clipHas) { const chk = () => { try { clipHas(h.clipHas()) } catch (x) { } }; chk(); addEventListener('focus', chk); document.addEventListener('visibilitychange', () => { if (!document.hidden) chk() }) }
    }
  }

  return { init, ready, img, deco, ext, paste, add, insert, mediaIn, info, clipHas, clipIn, rec, recState, scan, scanAll, kind, landed, landedIndex, attachFile, lineOf, EMB, capEdit, S, V };
})();
// the phone talking back (MainActivity): files brought in, a video's first frame, the clipboard, the recorder
window.jMediaIn = o => JMED.mediaIn(o);
window.jMediaInfo = (path, o) => JMED.info(path, o);
window.jClipMedia = on => JMED.clipHas(on);
window.jRec = o => JMED.recState(o);
