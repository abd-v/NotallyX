// Journal for Android 1.17.0: the opening's steps, timed on the phone itself, and Settings › Opening times to see them.
// User: "Theres still lag overall, especially in the start." Each opening's steps (the phone's: the app, the WebView, the
// journal read, the page ready, shown, the keyboard; and the page's own: its code, the editor built, the cursor placed) are
// kept for the last 8 openings, with the journal's size, Android's version and how long the last save took. No journal text
// is in them. Loaded once the journal is in place (tools/fast_patch.py).
(() => {
  if (typeof PHONE === 'undefined' || !PHONE || !(J.host && J.host.timings)) return;
  const send = () => {
    try {
      const marks = {}; for (const m of performance.getEntriesByType('mark')) if (/^j-/.test(m.name)) marks[m.name.slice(2)] = Math.round(m.startTime);
      const n = performance.getEntriesByType('navigation')[0]; if (n) { marks.html = Math.round(n.responseEnd); marks.parsed = Math.round(n.domInteractive) }
      const fp = performance.getEntriesByName('first-contentful-paint')[0]; if (fp) marks.paint = Math.round(fp.startTime);
      const v = /Chrome\/(\d+)/.exec(navigator.userAgent);
      J.host.timings(JSON.stringify({ origin: performance.timeOrigin, marks, ua: v ? +v[1] : 0 }));
    } catch (x) { }
  };
  setTimeout(send, 2600);   // after the splash and the keyboard (their steps are the phone's)

  // (1.18.0: the quick opening's steps too: its box shown, the first key typed in it, the page taking over; shown in order)
  const STEPS = [['create', 'App'], ['quick', 'Text shown'], ['web', 'WebView'], ['boot', 'Page code'], ['loaded', 'Journal read'], ['view', 'Editor'], ['opened', 'Cursor placed'], ['ready', 'In place'], ['shown', 'Shown'], ['keyboard-up', 'Keyboard'], ['typed', 'First key'], ['handover', 'Editor took over']];
  const sec = ms => (ms / 1000).toFixed(2);
  function list() { try { return JSON.parse(J.host.timingsList() || '[]') } catch (x) { return [] } }
  function when(t) { const d = new Date(t), now = new Date(), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; return (d.toDateString() === now.toDateString() ? 'Today' : `${d.getDate()} ${MO[d.getMonth()]}`) + ' ' + hm }
  function rows() {
    const L = list(); if (!L.length) return '<div class="lab"><small>None yet: open Journal again and they show here.</small></div>';
    return L.slice(0, 5).map(o => {
      const all = { ...(o.page || {}), ...(o.steps || {}) }, done = all.quick != null ? all.quick : all.shown || all.ready;
      const st = STEPS.filter(([k]) => all[k] != null).sort((a, b) => all[a[0]] - all[b[0]]).map(([k, n]) => `<span>${n} <b>${sec(all[k])}</b></span>`).join('');
      return `<div class="jfo"><div class="jfh">${esc(when(o.at))} · ${o.cold ? 'app started' : 'app was open'}${all.pic != null ? ' · picture' : all.quick != null ? ' · quick' : ''}${done != null ? ` · in view at <b>${sec(done)} s</b>` : ''}</div><div class="jfs">${st}</div></div>`;
    }).join('') + (() => { const o = L[0]; return `<div class="jff">Journal ${o.journalKB} KB · Android ${o.android}${o.ua ? ' · WebView ' + o.ua : ''}${o.saveMs >= 0 ? ' · last save ' + o.saveMs + ' ms' : ''}</div>` })();
  }
  function add() {
    const box = document.querySelector('#set .box'); if (!box || box.querySelector('.jfastset')) return;
    const s = document.createElement('div'); s.className = 'jfastset';
    s.innerHTML = `<h3>Opening times</h3><div class="lab"><small>How long each step of the last openings took, in seconds from the tap. No journal text is in them, so a screenshot of them can be sent to find what is slow.</small></div>${rows()}`;
    box.append(s);
  }
  const sd = window.setDraw; if (typeof sd === 'function' && !sd.jfast) { const w = function () { const r = sd.apply(this, arguments); try { add() } catch (x) { } return r }; w.jfast = true; for (const k of Object.keys(sd)) w[k] = sd[k]; window.setDraw = w }
  const css = document.createElement('style'); css.textContent = `
#set .jfastset .jfo{padding:8px 0;border-top:1px solid var(--line,#333)}
#set .jfastset .jfh{font-size:14px;color:var(--text,#ddd)}
#set .jfastset .jfs{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:4px;font-size:12.5px;color:var(--muted,#999)}
#set .jfastset .jfs b,#set .jfastset .jfh b{color:var(--text,#ddd);font-weight:600}
#set .jfastset .jff{padding:8px 0 4px;font-size:12.5px;color:var(--muted,#999);border-top:1px solid var(--line,#333)}`;
  document.head.append(css);
})();
