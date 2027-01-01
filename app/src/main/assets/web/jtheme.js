// Journal for Android 1.25.0: themes (user, 2027-01-02: "How to put it in dark mode", then "Add other themes"). Settings › Theme
// shows the four; a tap switches at once: the page's class (index.html's first script sets it before the page is drawn), the pick
// kept here and in the app (JournalAndroid.setTheme: the bars, the window and the opening's splash take the theme's colours too).
// The colours themselves: tools/themes_patch.py, jthemes.css; Paper and Sepia also take jpaper.css's design.
window.JTHEME = (() => {
  // name, label, and a small sample of it: page, writing, accent
  const L = [['paper', 'Paper', '#faf9f5', '#21201c', '#3150c9'], ['sepia', 'Sepia', '#f4ecd8', '#3b2f20', '#a8532a'],
             ['dark', 'Dark', '#1e1e1e', '#dadada', '#a882ff'], ['black', 'Black', '#000000', '#dadada', '#a882ff']];
  const CLS = { paper: 'paper', sepia: 'paper sepia', dark: '', black: 'black' };
  const cur = () => { const t = document.documentElement.getAttribute('data-theme'); return t in CLS ? t : 'paper' };
  function set(t) {
    if (!(t in CLS)) return;
    const h = document.documentElement, was = cur();
    h.className = CLS[t]; h.setAttribute('data-theme', t);
    try { localStorage.setItem('journal.theme', t) } catch (x) {}
    try { if (window.JournalAndroid && JournalAndroid.setTheme) JournalAndroid.setTheme(t) } catch (x) {}
    for (const b of document.querySelectorAll('#set [data-theme]')) { const on = b.getAttribute('data-theme') === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on) }
    if (was !== t) { try { if (typeof measureAll === 'function') measureAll() } catch (x) {} }
  }
  const row = () => `<h3>Theme</h3><div class="jthemes">${L.map(([k, n, bg, ink, ac]) =>
    `<button type="button" data-theme="${k}" class="${k === cur() ? 'on' : ''}" aria-pressed="${k === cur()}"><span class="jthsw" style="background:${bg};color:${ink}"><b>Aa</b><i style="background:${ac}"></i></span><span class="jthn">${n}</span></button>`).join('')}</div>`;
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('#set [data-theme]') : null;
    if (b) { e.preventDefault(); e.stopPropagation(); set(b.getAttribute('data-theme')) }
  }, true);
  return { set, row, cur, list: L.map(x => x[0]) };
})();
