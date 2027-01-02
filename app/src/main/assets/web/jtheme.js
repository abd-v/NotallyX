// Journal for Android 1.25.0: themes (user, 2027-01-02: "How to put it in dark mode", then "Add other themes"). Settings › Theme
// shows them; a tap switches at once: the page's class (index.html's first script sets it before the page is drawn), the pick
// kept here and in the app (JournalAndroid.setTheme: the bars, the window and the opening's splash take the theme's colours too).
// 1.26.0 (user, 2027-01-02: "Add other themes, allow for changing of the darkness"): Mist, Sage, Night and Forest, and Darkness,
// five steps from lighter to darker with the theme as it is in the middle (html data-dk, JournalAndroid.setDark; one for all themes).
// After 1.26.0 (user, 2027-01-02: "Add other more paper like themes, with different fonta"): Book, Typewriter, Notebook and Newsprint,
// each with its own writing font (jthemes.css), shown in its sample.
// The colours themselves: tools/themes_patch.py (jthemes.css) and tools/looks_patch.py (jlooks.css); the light ones also take
// jpaper.css's design.
window.JTHEME = (() => {
  // name, label, and a small sample of it: page, writing, accent (tools/looks_patch.py prints these)
  const L = [['paper', 'Paper', '#faf9f5', '#21201c', '#3150c9'], ['sepia', 'Sepia', '#f4ecd8', '#3b2f20', '#a8532a'],
             ['mist', 'Mist', '#f4fafe', '#15222a', '#1f6f8a'], ['sage', 'Sage', '#f5fbf5', '#1a231a', '#367c54'],
             ['book', 'Book', '#faf1e0', '#241f16', '#8b3a2b', 'Literata'], ['typewriter', 'Typewriter', '#f9f6ef', '#21201e', '#b6342c', 'Courier Prime'],
             ['notebook', 'Notebook', '#fbfdff', '#00213f', '#265cbe', 'Kalam'], ['newsprint', 'Newsprint', '#edece5', '#20201e', '#28486e', 'Newsreader'],
             ['dark', 'Dark', '#1e1e1e', '#dadada', '#a882ff'], ['black', 'Black', '#000000', '#dadada', '#a882ff'],
             ['night', 'Night', '#161e2c', '#d5dae4', '#80a4ff'], ['forest', 'Forest', '#132219', '#d4ddd7', '#78c994']];
  const CLS = { paper: 'paper', sepia: 'paper sepia', mist: 'paper mist', sage: 'paper sage', book: 'paper book', typewriter: 'paper typewriter',
                notebook: 'paper notebook', newsprint: 'paper newsprint', dark: '', black: 'black', night: 'night', forest: 'forest' };
  const DK = ['Lighter', 'Light', 'As it is', 'Dark', 'Darker'];
  const cur = () => { const t = document.documentElement.getAttribute('data-theme'); return t in CLS ? t : 'paper' };
  const dark = () => { const k = +document.documentElement.getAttribute('data-dk') || 0; return k >= -2 && k <= 2 ? k : 0 };
  const redraw = () => { try { if (typeof measureAll === 'function') measureAll() } catch (x) {} };
  function set(t) {
    if (!(t in CLS)) return;
    const h = document.documentElement, was = cur();
    h.className = CLS[t]; h.setAttribute('data-theme', t);
    try { localStorage.setItem('journal.theme', t) } catch (x) {}
    try { if (window.JournalAndroid && JournalAndroid.setTheme) JournalAndroid.setTheme(t) } catch (x) {}
    for (const b of document.querySelectorAll('#set [data-theme]')) { const on = b.getAttribute('data-theme') === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on) }
    if (was !== t) redraw();
  }
  function setDark(k) {
    k = Math.max(-2, Math.min(2, Math.round(+k) || 0));
    const h = document.documentElement, was = dark();
    if (k) h.setAttribute('data-dk', k); else h.removeAttribute('data-dk');
    try { localStorage.setItem('journal.dark', k) } catch (x) {}
    try { if (window.JournalAndroid && JournalAndroid.setDark) JournalAndroid.setDark(k) } catch (x) {}
    for (const b of document.querySelectorAll('#set [data-dk]')) { const on = +b.getAttribute('data-dk') === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on) }
    const n = document.querySelector('#set .jdkn'); if (n) n.textContent = DK[k + 2];
    if (was !== k) redraw();
  }
  // the themes, light ones first, then dark ones; under them the darkness: five stops on a line, the middle one the theme as it is
  const row = () => `<h3>Theme</h3><div class="jthemes">${L.map(([k, n, bg, ink, ac, fo]) =>
    `<button type="button" data-theme="${k}" class="${k === cur() ? 'on' : ''}" aria-pressed="${k === cur()}"><span class="jthsw" style="background:${bg};color:${ink}"><b${fo ? ` style="font-family:'${fo}';font-weight:500"` : ''}>Aa</b><i style="background:${ac}"></i></span><span class="jthn">${n}</span></button>`).join('')}</div>`
    + `<div class="jdk"><div class="jdkh"><span>Darkness</span><span class="jdkn">${DK[dark() + 2]}</span></div><div class="jdks" role="group" aria-label="Darkness">${[-2, -1, 0, 1, 2].map(k =>
      `<button type="button" data-dk="${k}" class="${k === dark() ? 'on' : ''}${k ? '' : ' mid'}" aria-pressed="${k === dark()}" aria-label="${DK[k + 2]}"><i></i></button>`).join('')}</div>`
    + `<div class="jdke"><span>Lighter</span><span>Darker</span></div></div>`;
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target : null; if (!t) return;
    const b = t.closest('#set [data-theme]'), d = t.closest('#set [data-dk]');
    if (b) { e.preventDefault(); e.stopPropagation(); set(b.getAttribute('data-theme')) }
    else if (d) { e.preventDefault(); e.stopPropagation(); setDark(d.getAttribute('data-dk')) }
  }, true);
  return { set, setDark, row, cur, dark, list: L.map(x => x[0]) };
})();
