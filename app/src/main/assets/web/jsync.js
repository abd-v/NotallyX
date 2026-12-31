// Journal sync (PC 1.4.0, phone 1.9.0; PC 1.5.0, phone 1.11.0: quicker, its state on the right, where you last wrote goes across;
// PC 1.6.0, phone 1.12.0: videos and voice notes added in Journal travel as pictures do): the PC's and the phone's journals kept the same through a folder that Syncthing
// shares between them. Each device writes only its own file there (<Label>-<id>.jsync: all its writing as text, which
// pictures it has, and which of them it has put in files/<id>/ for the others to take), so Syncthing never has two
// devices changing one file. Each device reads the others' files and merges what changed since it last merged them
// (kept in the vault's .sync/base-<id>.json): the journal entry by entry, a note line by line, a canvas card by card.
// Something changed on both sides is kept from both; nothing is overwritten. Deleted things go to the vault's .trash.
// The host gives J.host.sync: info, on, pick, off, ls, read, write, put, take, del (jhost.js / jhost-android.js).
'use strict';
const JSY = (() => {
  /* ---------- line diffs (Myers), three-way merges ---------- */
  const CAP = 1500;  // edit distance past which a diff stops being minimal (its memory grows as CAP²)
  // hunks turning a into b (arrays of ints): [{a0,a1,b0,b1}], a[a0..a1) becomes b[b0..b1); null past the cap
  function myers(a, b, cap) {
    const n = a.length, m = b.length, max = n + m; if (!max) return [];
    const off = max + 1, v = new Int32Array(2 * max + 3), trace = []; let D = -1;
    outer: for (let d = 0; d <= max; d++) {
      if (d > cap) return null;
      const t = new Int32Array(2 * d + 3); for (let k = -d - 1; k <= d + 1; k++) t[k + d + 1] = v[off + k]; trace.push(t);
      for (let k = -d; k <= d; k += 2) {
        let x = (k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])) ? v[off + k + 1] : v[off + k - 1] + 1, y = x - k;
        while (x < n && y < m && a[x] === b[y]) { x++; y++ }
        v[off + k] = x; if (x >= n && y >= m) { D = d; break outer }
      }
    }
    const moves = []; let x = n, y = m;
    for (let d = D; d > 0; d--) {
      const t = trace[d], g = k => t[k + d + 1], k = x - y, down = k === -d || (k !== d && g(k - 1) < g(k + 1));
      const pk = down ? k + 1 : k - 1, px = g(pk), py = px - pk, sx = down ? px : px + 1;
      while (x > sx) { x--; y-- }
      moves.push(down ? ['i', px, py] : ['d', px, py]); x = px; y = py;
    }
    moves.reverse();
    const H = []; let cur = null;
    for (const [op, mx, my] of moves) {
      if (cur && cur.a1 === mx && cur.b1 === my) { if (op === 'd') cur.a1++; else cur.b1++ }
      else { if (cur) H.push(cur); cur = { a0: mx, a1: mx + (op === 'd' ? 1 : 0), b0: my, b1: my + (op === 'i' ? 1 : 0) } }
    }
    if (cur) H.push(cur); return H;
  }
  function diff(A, B) {  // arrays of lines
    let s = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++;
    let e = 0; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
    const a = A.slice(s, A.length - e), b = B.slice(s, B.length - e); if (!a.length && !b.length) return [];
    const ids = new Map(), id = x => { let v = ids.get(x); if (v === undefined) { v = ids.size; ids.set(x, v) } return v };
    const h = myers(a.map(id), b.map(id), CAP) || [{ a0: 0, a1: a.length, b0: 0, b1: b.length }];
    return h.map(x => ({ a0: x.a0 + s, a1: x.a1 + s, b0: x.b0 + s, b1: x.b1 + s }));
  }
  // three-way merge of lines: what each side changed from the base. Where both changed the same place differently, the
  // one that already holds the other's lines wins; else both are kept, the PC's lines first on both devices (theirsFirst),
  // so the two come to the same text and later merges change nothing
  const subseq = (a, b) => { let i = 0; for (const x of b) if (i < a.length && x === a[i]) i++; return i === a.length };   // a inside b, in order
  function merge3(base, mine, theirs, theirsFirst) {
    const A = diff(base, mine), B = diff(base, theirs), out = [];
    let i = 0, ia = 0, ib = 0, conflicts = 0;
    const side = (hs, s, e, lines) => { const r = []; let k = s; for (const h of hs) { while (k < h.a0) r.push(base[k++]); r.push(...lines.slice(h.b0, h.b1)); k = h.a1 } while (k < e) r.push(base[k++]); return r };
    const ins = h => h.a0 === h.a1;
    while (ia < A.length || ib < B.length) {
      const ha = A[ia], hb = B[ib], gA = [], gB = [];
      if (!hb || (ha && (ha.a0 < hb.a0 || (ha.a0 === hb.a0 && ins(ha) && !ins(hb))))) gA.push(A[ia++]);
      else if (!ha || hb.a0 < ha.a0 || (ha.a0 === hb.a0 && ins(hb) && !ins(ha))) gB.push(B[ib++]);
      else { gA.push(A[ia++]); gB.push(B[ib++]) }
      const s = (gA[0] || gB[0]).a0; let e = Math.max(...[...gA, ...gB].map(h => h.a1));
      for (let grew = true; grew;) { grew = false;
        while (ia < A.length && A[ia].a0 < e) { gA.push(A[ia]); e = Math.max(e, A[ia].a1); ia++; grew = true }
        while (ib < B.length && B[ib].a0 < e) { gB.push(B[ib]); e = Math.max(e, B[ib].a1); ib++; grew = true } }
      while (i < s) out.push(base[i++]);
      const vm = side(gA, s, e, mine), vt = side(gB, s, e, theirs);
      if (!gB.length || vm.join('\n') === vt.join('\n')) out.push(...vm);
      else if (!gA.length) out.push(...vt);
      else if (subseq(vm, vt)) out.push(...vt);
      else if (subseq(vt, vm)) out.push(...vm);
      else { conflicts++; const [p, q] = theirsFirst ? [vt, vm] : [vm, vt], have = new Set(p); out.push(...p, ...q.filter(l => l.trim() !== '' && !have.has(l))) }
      i = e;
    }
    while (i < base.length) out.push(base[i++]);
    return { lines: out, conflicts };
  }
  const mergeLines = (b, m, t, tf) => merge3((b || '').split('\n'), m.split('\n'), t.split('\n'), tf).lines.join('\n');

  /* ---------- the journal: entry by entry ---------- */
  const HEADRE = /^## (\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}:\d{2}))?(?:\s+\{([a-z])\})?(?:\s+(.*?))?\s*$/;
  function jParse(text) {
    const L = text.split('\n'), at = []; for (let i = 0; i < L.length; i++) if (L[i].startsWith('## ') && HEADRE.test(L[i])) at.push(i);
    const head = L.slice(0, at.length ? at[0] : L.length), list = [], seen = {};
    for (let k = 0; k < at.length; k++) { const m = HEADRE.exec(L[at[k]]), base = m[1] + ' ' + (m[2] || ''), n = seen[base] = (seen[base] || 0) + 1;
      list.push({ key: n > 1 ? base + '#' + n : base, date: m[1], time: m[2] || '', lines: L.slice(at[k], k + 1 < at.length ? at[k + 1] : L.length) }) }
    return { head, list };
  }
  const tpad = t => (t || '').padStart(5, '0');
  // where an entry from the other device goes: the PC has the newest first; the phone has a day's entries in the order written
  const before = (x, y, phone) => x.date !== y.date ? x.date > y.date : phone ? tpad(x.time) < tpad(y.time) : tpad(x.time) > tpad(y.time);
  // entries are known by their date and time (## 2026-12-21 14:05; the phone's day pages have only the date); this
  // device's order is kept, entries new from the other go in by date
  function jMerge(b, m, t, phone, tf) {
    const B = jParse(b || ''), M = jParse(m), T = jParse(t), J = x => x && x.lines.join('\n');
    const bm = new Map(B.list.map(e => [e.key, e])), mm = new Map(M.list.map(e => [e.key, e])), tm = new Map(T.list.map(e => [e.key, e]));
    let n = 0; const res = [];
    for (const e of M.list) {
      const be = bm.get(e.key), te = tm.get(e.key), mj = J(e), bj = J(be), tj = J(te);
      if (tj === bj || tj === mj) { res.push(e); continue }
      n++;
      if (mj === bj) { if (te) res.push({ ...e, lines: te.lines }); continue }   // changed or deleted there only
      if (!te) { res.push(e); continue }                                           // deleted there, changed here: kept
      res.push({ ...e, lines: merge3(be ? be.lines : [], e.lines, te.lines, tf).lines });
    }
    for (const te of T.list) {
      if (mm.has(te.key)) continue;
      const be = bm.get(te.key); if (be && J(be) === J(te)) continue;             // deleted here, not changed there
      n++; let i = res.findIndex(x => before(te, x, phone)); if (i < 0) i = res.length;
      const lines = [...te.lines];
      if (i < res.length && lines[lines.length - 1] !== '') lines.push('');         // a blank line before the next entry
      if (i > 0 && i === res.length) { const p = res[i - 1]; if (p.lines[p.lines.length - 1] !== '') res[i - 1] = { ...p, lines: [...p.lines, ''] } }
      res.splice(i, 0, { ...te, lines });
    }
    const out = [...merge3(B.head, M.head, T.head, tf).lines]; for (const e of res) out.push(...e.lines);
    return { text: out.join('\n'), n };
  }

  /* ---------- a canvas: card by card ---------- */
  function cvMerge(b, m, t, label) {
    let B, M, T; try { M = JSON.parse(m || '{}'); T = JSON.parse(t || '{}'); B = b ? JSON.parse(b) : {} } catch (x) { return null }
    const S = o => o && JSON.stringify(o);
    const pick = (key, cards) => {
      const bl = new Map((B[key] || []).map(o => [o.id, o])), ml = new Map((M[key] || []).map(o => [o.id, o])), tl = new Map((T[key] || []).map(o => [o.id, o])), out = [];
      for (const [id, mo] of ml) {
        const bo = bl.get(id), to = tl.get(id);
        if (S(to) === S(bo) || S(to) === S(mo)) out.push(mo);
        else if (S(mo) === S(bo)) { if (to) out.push(to) }
        else { out.push(mo); if (to && cards && to.type === 'text' && to.text !== mo.text) out.push({ ...to, id: id + '-' + String(label).toLowerCase(), x: (+to.x || 0) + 40, y: (+to.y || 0) + 40 }) }
      }
      for (const [id, to] of tl) { if (ml.has(id)) continue; const bo = bl.get(id); if (bo && S(bo) === S(to)) continue; out.push(to) }
      return out;
    };
    const nodes = pick('nodes', true), ids = new Set(nodes.map(x => x.id)), edges = pick('edges', false).filter(e => ids.has(e.fromNode) && ids.has(e.toNode));
    return JSON.stringify({ ...M, nodes, edges }, null, '\t');
  }

  // one file three ways: its new text (null: deleted), or undefined when it stays as it is here
  function merge1(p, b, m, t, o) {
    if (t === b || t === m) return undefined;
    if (p === 'Journal.md') { if (t === undefined) return undefined; const v = jMerge(b, m === undefined ? '' : m, t, o.phone, o.tf).text; return v === m ? undefined : v }
    if (m === b) return t === undefined ? null : t;
    if (t === undefined) return undefined;              // deleted there, changed here: kept
    if (m === undefined) return t;                      // deleted here, changed there: back, with their changes
    if (/\.canvas$/i.test(p)) { const r = cvMerge(b, m, t, o.label || 'other'); return r == null || r === m ? undefined : r }
    const v = mergeLines(b, m, t, o.tf); return v === m ? undefined : v;
  }

  /* ---------- the engine ---------- */
  // files: pictures; videos and voice notes made in Journal (vid-…, voice-…), not a transcript's audio, which stays on its device
  const TXT = /\.(md|canvas)$/i, BIN = /\.(png|jpe?g|gif|webp|svg|bmp)$|(^|\/)(vid|voice)-[^/]*\.(mp4|m4v|mov|webm|3gp|mkv|m4a|aac|mp3|ogg|opus|wav|amr)$/i, DAY = 864e5;
  const SY = { on: false, info: null, busy: false, again: false, edit: 0, wrote: '', prev: undefined, seen: new Map(), bases: new Map(), cache: new Map(),
    last: 0, lastFrom: '', err: '', errShown: '', timer: 0, started: false, log: [] };
  const S = () => J.host && J.host.sync;
  const skip = p => p.split('/').some(s => s.startsWith('.'));
  const myName = () => `${SY.info.label}-${SY.info.id}.jsync`;
  const norm = s => String(s == null ? '' : s).replace(/\r\n?/g, '\n');
  // 1.17.0 (phone) / the next PC build: a document's text, made once for each state of it (each look asked for the whole
  // journal's text three or four times)
  const DS = new WeakMap(), docText = v => { const D = v.state.doc; let s = DS.get(D); if (s === undefined) { s = D.toString(); DS.set(D, s) } return s };

  async function textOf(f) {
    const p = f.p;
    if (p === JMD) return docText(J.view);
    const t = T.list.find(x => x.path === p && x.view); if (t) return docText(t.view);
    if (CV.path === p && CV.loaded) return CV.saved;
    const o = CVS.get(p); if (o && o.loaded) return o.saved;
    const c = SY.cache.get(p); if (c && f.m && c.m === f.m) return c.t;
    const s = norm(await vfs.read(p)); SY.cache.set(p, { m: f.m, t: s }); return s;
  }
  // everything synced that this device has: the writing (as text), the pictures (their sizes), the folders
  async function snap() {
    await saveAll();
    const r = await vfs.list(), files = (r.files || []).filter(f => f && f.p && !skip(f.p)), text = {}, bin = {}, dirs = new Set();
    for (const f of files) {
      if (f.d) continue;
      if (TXT.test(f.p)) { try { text[f.p] = await textOf(f) } catch (x) { } }
      else if (BIN.test(f.p)) bin[f.p] = +f.s >= 0 ? +f.s : -1;
      else continue;
      const a = f.p.split('/'); for (let i = 1; i < a.length; i++) dirs.add(a.slice(0, i).join('/'));
    }
    for (const f of files) if (f.d && !files.some(g => g.p.startsWith(f.p + '/'))) dirs.add(f.p);   // empty folders too
    text[JMD] = docText(J.view);
    return { text, bin, dirs: [...dirs].sort() };
  }

  // a changed document, shown at once: only the lines that differ are replaced, so the cursor and the view stay
  function applyDoc(view, text) {
    const cur = view.state.doc.toString(); if (cur === text) return false;
    const a = cur.split('\n'), b = text.split('\n'), H = diff(a, b), st = [0];
    for (let i = 0; i < a.length; i++) st.push(st[i] + a[i].length + 1);
    const changes = H.map(h => {
      const ins = b.slice(h.b0, h.b1).join('\n');
      if (h.a0 === h.a1) return h.a0 < a.length ? { from: st[h.a0], insert: ins + '\n' } : { from: cur.length, insert: '\n' + ins };
      const from = st[h.a0], to = st[h.a1] - 1;
      if (h.b0 === h.b1) return h.a1 < a.length ? { from, to: to + 1, insert: '' } : { from: Math.max(0, from - 1), to, insert: '' };
      return { from, to, insert: ins };
    });
    const tr = { changes }, AH = CM.Transaction && CM.Transaction.addToHistory; if (AH) tr.annotations = AH.of(false);
    try { view.dispatch(tr) } catch (x) { }
    if (view.state.doc.toString() !== text) view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });   // never wrong
    return true;
  }

  const baseP = id => `.sync/base-${id}.json`;
  async function baseGet(id) {
    if (SY.bases.has(id)) return SY.bases.get(id);
    let b = null; try { b = JSON.parse(await vfs.read(baseP(id))) } catch (x) { }
    SY.bases.set(id, b); return b;
  }
  async function baseSet(id, b) { await vfs.write(baseP(id), JSON.stringify(b)); SY.bases.set(id, b) }
  const stamp = () => { const d = new Date(); return `${dayOf(d)} ${pad(d.getHours())}.${pad(d.getMinutes())}` };
  const altName = (p, label, have) => { const m = /^(.*?)(\.[^./]+)?$/.exec(p); let n = `${m[1]} (${label})${m[2] || ''}`, i = 2; while (have(n)) n = `${m[1]} (${label} ${i++})${m[2] || ''}`; return n };

  // what another device wrote, brought into this one; returns how many things changed here
  async function mergeIn(st) {
    const base = await baseGet(st.id), mine = await snap(), b = base || { text: {}, bin: {}, dirs: [] };
    const o = { phone: !!PHONE, label: st.label || 'other', tf: `${st.label}-${st.id}` < `${SY.info.label}-${SY.info.id}` };
    const th = { text: {}, bin: st.bin || {}, dirs: st.dirs || [] }; for (const [p, v] of Object.entries(st.text || {})) th.text[p] = norm(v);
    if (!base && mine.text[JMD].trim()) try { await vfs.write(`.backups/Journal before syncing with ${o.label} ${stamp()}.md`, mine.text[JMD]) } catch (x) { }
    let n = 0; const gone = [];
    // the writing
    for (const p of new Set([...Object.keys(mine.text), ...Object.keys(b.text), ...Object.keys(th.text)])) {
      if (skip(p) || !TXT.test(p)) continue;
      const bt = b.text[p], tt = th.text[p]; if (tt === bt) continue;
      if (p === JMD) {
        if (tt === undefined) continue;
        const cur = docText(J.view); if (tt === cur) continue;
        const r = jMerge(bt, cur, tt, o.phone, o.tf);
        if (r.text !== cur && applyDoc(J.view, r.text)) { n += r.n || 1; await saveNow(); try { localStorage.removeItem('journal.snap') } catch (x) { } }
        continue;
      }
      const tab = T.list.find(x => x.path === p && x.view), mt = tab ? tab.view.state.doc.toString() : mine.text[p];
      const v = merge1(p, bt, mt, tt, o); if (v === undefined) continue;
      if (v === null) { if (p !== JCV) gone.push(p); continue }
      n++;
      if (tab) { applyDoc(tab.view, v); await noteSaveNow(tab); continue }
      if (p === JCV && H('saveCanvas')) await J.host.saveCanvas(v); else await vfs.write(p, v);
      SY.cache.delete(p);
      const live = CV.path === p ? CV : CVS.get(p);
      if (live) { try { live.data = cvNorm(JSON.parse(v)); live.saved = v; live.loaded = true; live.broken = false } catch (x) { } if (CV.path === p && CV.on) cvDraw() }
    }
    // the pictures: taken from files/<their id>/ once they are there
    const pend = {}, out = new Set(st.out || []);
    const take = async (p, to) => { if (!out.has(p)) return false; try { await S().take(`files/${st.id}/${p}`, to); return true } catch (x) { return false } };
    for (const p of new Set([...Object.keys(mine.bin), ...Object.keys(b.bin), ...Object.keys(th.bin)])) {
      if (skip(p) || !BIN.test(p)) continue;
      const mb = mine.bin[p], bb = b.bin[p], tb = th.bin[p];
      if (tb === bb || tb === mb) continue;
      if (tb === undefined) { if (mb === bb) gone.push(p); continue }               // deleted there (kept if changed here)
      let to = p;
      if (mb !== undefined && mb !== bb) to = altName(p, o.label, q => q in mine.bin);   // both changed it: theirs beside
      else if (mb !== undefined && out.has(p)) { try { await vfs.trash(p) } catch (x) { } } // changed there only: the old one to the trash
      if (await take(p, to)) n++; else pend[p] = bb === undefined ? null : bb;
    }
    // deleted there: to the trash here (its tabs closed first)
    for (const p of gone) {
      n++;
      for (const t of [...T.list]) if (t.path === p) tabClose(t);
      if (CV.path === p) { CV.path = null; CV.loaded = false } CVS.delete(p);
      try { await vfs.trash(p) } catch (x) { }
      SY.cache.delete(p);
    }
    // folders: new ones made; one gone there and empty here goes to the trash
    for (const d of th.dirs) if (!mine.dirs.includes(d) && !b.dirs.includes(d)) { try { await vfs.mkdir(d) } catch (x) { } }
    const gd = b.dirs.filter(d => !th.dirs.includes(d) && mine.dirs.includes(d));
    if (gd.length) { const now = (await vfs.list()).files || []; for (const d of gd.reverse()) if (!now.some(f => f.p.startsWith(d + '/'))) { try { await vfs.trash(d); n++ } catch (x) { } } }
    // what was merged is the base next time (a picture still on its way stays as it was, so it is tried again)
    const nb = { id: st.id, label: st.label, rev: st.rev, made: st.made, text: th.text, bin: { ...th.bin }, dirs: th.dirs, pending: Object.keys(pend).length };
    for (const [p, v] of Object.entries(pend)) { if (v === null) delete nb.bin[p]; else nb.bin[p] = v }
    await baseSet(st.id, nb);
    if (n) await vList();
    return n;
  }

  // this device's own file: all its writing now, and the pictures another device still lacks (put in files/<id>/)
  async function push() {
    const me = SY.info, mine = await snap(), others = [];
    for (const [id, b] of SY.bases) if (b && id !== me.id && Date.now() - (b.made || 0) < 30 * DAY) others.push(b);
    if (SY.prev === undefined) { try { SY.prev = JSON.parse(await S().read(myName()) || 'null') } catch (x) { SY.prev = null } }
    const prev = SY.prev, was = new Map(((prev && prev.out) || []).map(p => [p, prev.bin && prev.bin[p]])), need = [];
    for (const p of Object.keys(mine.bin)) {
      if (!others.some(b => (b.bin || {})[p] !== mine.bin[p])) continue;
      if (was.has(p) && was.get(p) === mine.bin[p]) { need.push(p); continue }
      try { await S().put(p, `files/${me.id}/${p}`); need.push(p) } catch (x) { }
    }
    for (const p of was.keys()) if (!need.includes(p)) { try { await S().del(`files/${me.id}/${p}`) } catch (x) { } }
    const left = window.JSEC ? JSEC.lastw() : null;   // 1.5.0: where you last wrote here, so the other device can open there
    // nothing new since this device's file was written: nothing written (1.17.0: compared piece by piece; the whole journal
    // was turned into JSON twice at every look only to see that)
    if (prev && sameAs(prev, mine, need, left)) return false;
    const st = { 'journal-sync': 1, id: me.id, label: me.label, rev: ((prev && prev.rev) || 0) + 1, made: Date.now(), app: me.app || '', text: mine.text, bin: mine.bin, dirs: mine.dirs, out: need, left };
    await S().write(myName(), JSON.stringify(st));
    SY.prev = st; return true;
  }

  function sameAs(prev, mine, need, left) {
    const J1 = JSON.stringify, a = prev.text || {}, ka = Object.keys(a), kb = Object.keys(mine.text);
    if (ka.length !== kb.length || kb.some(k => a[k] !== mine.text[k])) return false;
    return J1(prev.bin || {}) === J1(mine.bin) && J1(prev.dirs || []) === J1(mine.dirs) && J1(prev.out || []) === J1(need) && J1(prev.left || null) === J1(left || null);
  }

  async function tick(force) {
    if (!SY.on || !J.view) return 0;
    if (SY.busy) { SY.again = true; return 0 }
    SY.busy = true; let got = 0; const from = [];
    try {
      const L = await S().ls('');
      for (const f of L) {
        if (f.d || !/\.jsync$/.test(f.n) || f.n === myName()) continue;
        const was = SY.seen.get(f.n); let st = was && was.m === f.m && was.s === f.s ? was.st : null;
        if (!st) { try { st = JSON.parse(await S().read(f.n)) } catch (x) { continue } SY.seen.set(f.n, { m: f.m, s: f.s, st }) }
        if (!st || st['journal-sync'] !== 1 || !st.id || st.id === SY.info.id) continue;
        if (window.JSEC && st.left) JSEC.peer(st.left, st.label || st.id);
        const base = await baseGet(st.id);
        if (base && base.rev === st.rev && !base.pending && !force) continue;
        const k = await mergeIn(st); got += k; if (k) from.push(st.label || 'another device');
      }
      await push();
      SY.last = Date.now(); SY.err = ''; SY.errShown = '';
      if (window.JSEC) JSEC.afterSync();
      if (got) { SY.lastFrom = from.join(', '); tell(`Synced from ${SY.lastFrom}: ${got} change${got === 1 ? '' : 's'} brought in`) }
    } catch (x) {
      SY.err = String((x && x.message) || x);
      if (SY.err !== SY.errShown) { SY.errShown = SY.err; toast('Sync: ' + SY.err) }
    } finally { SY.busy = false; setRedraw(); badge() }
    if (SY.again) { SY.again = false; setTimeout(() => tick(), 50) }
    return got;
  }
  // every 2.5 s while Journal is in view (30 s when hidden); while you type, it waits for a pause of 1.5 s (up to 20 s)
  function loop() { clearTimeout(SY.timer); if (!SY.on || window.__jsyNoLoop) return; SY.timer = setTimeout(async () => { if (Date.now() - SY.edit < 1500 && Date.now() - SY.lastTry < 20000) { SY.timer = setTimeout(loop, 0); return } SY.lastTry = Date.now(); await tick(); loop() }, document.hidden ? 30000 : Date.now() - SY.edit < 4000 ? 1500 : 2500) }

  async function refresh() {
    if (!S()) return;
    try { SY.info = await S().info() } catch (x) { SY.info = null }
    SY.on = !!(SY.info && SY.info.on && SY.info.id); SY.prev = undefined; SY.seen.clear();
    setRedraw();
    if (SY.on) { await tick(true); loop() } else clearTimeout(SY.timer);
  }

  /* ---------- at the foot of the right section: how the sync is (a click syncs now) ---------- */
  function badge() {
    const foot = $('#side .sj .sf'); if (!foot) return;
    let b = foot.querySelector('.ssy');
    if (!SY.on) { if (b) b.remove(); return }
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'ssy'; foot.insertBefore(b, foot.querySelector('.ss'));
      b.addEventListener('click', async () => { toast('Syncing…'); SY.seen.clear(); const k = await tick(true); if (!k && !SY.err) toast('Synced: nothing new came in') });
      const css = document.createElement('style'); css.textContent = '#side .sf .ssy{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}#side .sf .ssy i{width:7px;height:7px;border-radius:50%;background:#44cf6e}#side .sf .ssy.err i{background:#fb464c}#side .sf .ssy.busy i{background:#e9973f}'; document.head.append(css);
    }
    const I = SY.info, bad = SY.err || (I && I.ok === false), peers = [...SY.bases.values()].filter(Boolean);
    const lastIn = peers.reduce((m, p) => Math.max(m, p.made || 0), 0);
    b.className = 'ssy' + (bad ? ' err' : SY.busy ? ' busy' : '');
    b.innerHTML = `<i></i>${bad ? 'Sync: a problem' : SY.last ? 'Synced ' + hhmm(SY.last) : 'Syncing…'}`;
    b.title = (bad ? (SY.err || 'The folder can’t be reached') + ' · ' : '') + (lastIn ? `${other()[0].toUpperCase() + other().slice(1)} last wrote at ${hhmm(lastIn)}${dayOf(new Date(lastIn)) === dayOf(new Date()) ? '' : ' on ' + dayOf(new Date(lastIn))}` : `Nothing from ${other()} yet`) + ' · a click: sync now';
  }

  /* ---------- Settings › Sync ---------- */
  const other = () => PHONE ? 'your PC' : 'your phone';
  const hhmm = t => t ? `${pad(new Date(t).getHours())}:${pad(new Date(t).getMinutes())}` : '';
  function section() {
    const I = SY.info, on = SY.on; let sm;
    if (!on) sm = PHONE ? 'Off' : `Off. When it is on, Journal keeps its writing in a folder that Syncthing shares with ${other()} and brings in what was written there, so the two journals become one. Nothing is overwritten: what changed on both is kept from both.`;
    else if (I && I.ok === false) sm = `The folder can’t be reached: ${esc(I.folder || '')}${I.err ? ' (' + esc(I.err) + ')' : ''}`;
    else {
      const peers = [...SY.bases.values()].filter(Boolean).map(b => `${esc(b.label || 'another device')} wrote at ${hhmm(b.made)}${dayOf(new Date(b.made || 0)) === dayOf(new Date()) ? '' : ' on ' + esc(dayOf(new Date(b.made || 0)))}`);
      sm = `Folder: ${esc(I.folder || '')}<br>${SY.err ? 'Last try: ' + esc(SY.err) : SY.last ? 'Looked at ' + hhmm(SY.last) + ' · ' + (peers.length ? peers.join(' · ') : `nothing from ${other()} yet`) : 'Starting…'}`;
    }
    const btn = (a, t) => `<button type="button" class="b" data-sy="${a}">${t}</button>`;
    return `<h3>Sync</h3><div class="row jsy"><div class="lab">Sync with ${other()}<small>${sm}</small></div>${on ? btn('now', 'Sync now') + btn('pick', 'Another folder') + btn('off', 'Turn off') : btn('on', 'Turn on')}</div>`;
  }
  function setRedraw() {
    const box = $('#set .box'); if (!box || !$('#set').classList.contains('on')) return;
    const el = box.querySelector('.jsy'); if (!el) return;
    const w = document.createElement('div'); w.innerHTML = section(); el.previousElementSibling.remove(); el.replaceWith(...w.children);
  }
  function hookSettings() {
    // the row's buttons go under its words when there is no room beside them (the phone)
    const css = document.createElement('style'); css.textContent = '#set .row.jsy{flex-wrap:wrap}#set .row.jsy .lab{flex:1 1 220px}'; document.head.append(css);
    const sd = window.setDraw;
    window.setDraw = function () { sd.apply(this, arguments); const box = $('#set .box'); if (!box) return;
      const at = [...box.querySelectorAll('h3')].find(x => /^(Your journal|Windows|Keys)$/.test(x.textContent.trim()));
      const w = document.createElement('div'); w.innerHTML = section(); for (const el of [...w.children]) { if (at) at.before(el); else box.append(el) } };
    $('#set').addEventListener('click', async e => {
      const b = e.target.closest('[data-sy]'); if (!b) return; e.stopPropagation(); const a = b.dataset.sy;
      try {
        if (a === 'now') { toast('Syncing…'); SY.seen.clear(); const k = await tick(true); if (!k && !SY.err) toast('Synced: nothing new came in'); return }
        if (a === 'on') SY.info = await (PHONE ? S().pick() : S().on());
        else if (a === 'pick') SY.info = await S().pick();
        else if (a === 'off') { await saveAll(); if (SY.on) await tick(); SY.info = await S().off(); tell('Sync is off; the journal here stays as it is') }
      } catch (x) { toast('Sync: ' + ((x && x.message) || x)) }
      if (SY.info && SY.info.pending) return;   // the phone's folder picker answers later (jSyncChanged)
      SY.bases.clear(); await refresh();
    }, true);
  }
  function hookLife() {
    // typing: the next sync waits until a pause, so a file is not sent at every word
    const sv = window.saveNow; window.saveNow = function () { if (J.view && docText(J.view) !== J.saved) SY.edit = Date.now(); return sv.apply(this, arguments) };
    const nv = window.noteSaveNow; window.noteSaveNow = function (t) { if (t && t.view && t.view.state.doc.toString() !== t.saved) SY.edit = Date.now(); return nv.apply(this, arguments) };
    // leaving or quitting: what is written goes out first
    for (const n of ['jClose', 'jQuit', 'jAway']) { const f = window[n]; if (typeof f !== 'function') continue;
      window[n] = async function () { if (SY.on) { try { await saveAll(); await tick() } catch (x) { } } return f.apply(this, arguments) } }
    const sh = window.jShown; window.jShown = function () { const r = sh && sh.apply(this, arguments); if (SY.on) setTimeout(() => { tick(); loop() }, 300); return r };
    document.addEventListener('visibilitychange', () => { if (SY.on) { tick(); loop() } });
  }
  function start() {
    if (SY.started || !S()) return; SY.started = true; SY.lastTry = 0;
    hookSettings(); hookLife();
    const sd = window.sideDraw; window.sideDraw = function () { const r = sd.apply(this, arguments); try { badge() } catch (x) { } return r };
    setTimeout(refresh, 300);
  }
  window.jSyncChanged = () => { SY.bases.clear(); refresh() };   // the host: a folder was picked (the phone answers after its picker)
  return { start, tick, refresh, badge, SY, diff, merge3, mergeLines, jMerge, cvMerge, merge1, applyDoc, jParse, snap };
})();
(function wait() { if (typeof J !== 'undefined' && J.view && typeof V !== 'undefined') JSY.start(); else setTimeout(wait, 200) })();
