// Touch on a real Android WebView (the emulator): taps, long presses, swipes and the bar, sent with adb as a finger would,
// and what each did read back from the page over its debugging connection. Prints one JSON line per check and takes
// screenshots.   node touch.mjs <package> <out dir> <label>
import { createRequire } from 'module'; import { execSync } from 'child_process'; import fs from 'fs';
const require = createRequire(process.cwd() + '/'); const WebSocket = require('ws');
const [PKG, OUT, LABEL] = process.argv.slice(2);
const sh = c => execSync(c, { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
const adb = c => sh('adb ' + c);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pid = adb(`shell pidof ${PKG}`).trim(); adb(`forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const t = list.find(p => p.type === 'page' && /journal/.test(p.url)) || list.find(p => p.type === 'page');
console.log(JSON.stringify({ check: 'targets', list: list.map(p => [p.type, p.url, p.title]) }));
const ws = new WebSocket(t.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 64 * 1024 * 1024 }); await new Promise((ok, bad) => { ws.on('open', ok); ws.on('error', bad) });
ws.on('close', (c, r) => console.log(JSON.stringify({ check: 'devtools-closed', code: c, reason: String(r) })));
ws.on('error', e => console.log(JSON.stringify({ check: 'devtools-error', e: String(e) })));
let id = 0; const wait = new Map(); ws.on('message', m => { const d = JSON.parse(m); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id) } });
const send = (method, params) => new Promise(ok => { const i = ++id; const tm = setTimeout(() => { if (wait.has(i)) { wait.delete(i); console.log(JSON.stringify({ check: 'no-answer', method, expr: String(params && params.expression).slice(0, 80) })); ok({}) } }, 20000); wait.set(i, d => { clearTimeout(tm); ok(d) }); ws.send(JSON.stringify({ id: i, method, params })) });
await send('Runtime.enable', {});
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) return { err: r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description }; return r.result && r.result.result ? r.result.result.value : r };
let n = 0; const shot = name => { try { sh(`adb exec-out screencap -p > ${OUT}/${LABEL}-${String(++n).padStart(2, '0')}-${name}.png`) } catch (e) { } };
const res = []; const log = (k, o) => { const r = { check: k, ...o }; res.push(r); console.log(JSON.stringify(r)) };
// the page's helpers: state, where a position is drawn, the keyboard (the page is shorter while it is up)
await ev(`window.__tt=[];document.addEventListener('touchstart',e=>{const t=e.touches[0];window.__tt.push([t.clientX,t.clientY,performance.now()])},{capture:true,passive:true});
  window.__st=()=>{const v=J.view,s=v.state.selection.main,D=v.state.doc,L=D.lineAt(s.head);return{head:s.head,anchor:s.anchor,empty:s.empty,line:L.number,col:s.head-L.from,lineText:L.text.slice(0,40),focus:v.hasFocus,ih:innerHeight,vvh:Math.round(visualViewport.height),top:Math.round(document.querySelector('#col').scrollTop),docLen:D.length,menu:!!document.querySelector('#menu.on,.menu.on,#jmmenu.on'),side:!document.body.classList.contains('noside'),nav:!document.body.classList.contains('nonav')}};
  window.__xy=p=>{const c=J.view.coordsAtPos(p);return c&&{x:(c.left+c.right)/2,y:(c.top+c.bottom)/2,top:c.top,bottom:c.bottom}};return 1`);
for (let i = 0; i < 40 && (await ev("return typeof J!=='undefined'&&!!(J.booted&&J.view)")) !== true; i++) await sleep(500);
console.log(JSON.stringify({ check: 'booted', v: await ev("return typeof J!=='undefined'&&!!(J.booted&&J.view)") }));
await sleep(2500);
const dpr = await ev('return devicePixelRatio');
// calibration: a tap at a known spot on the screen, and where the page saw it
const W = 1080, H = 2400;
// (a system dialog, such as "Pixel Launcher isn't responding", can take this tap: then every tap after it lands off by the
// status bar, so dialogs are closed and the tap tried again)
let tt = null;
for (let i = 0; i < 4 && !tt; i++) {
  try { adb('shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS') } catch (e) { } await sleep(i ? 1500 : 300);
  const n0 = await ev('return window.__tt.length'); adb(`shell input tap 540 300`); await sleep(1200);
  tt = await ev(`return window.__tt.length>${n0}?window.__tt[window.__tt.length-1]:null`);
}
const off = tt ? { x: 540 - tt[0] * dpr, y: 300 - tt[1] * dpr } : { x: 0, y: 0 };
log('calibration', { dpr, off, sawTap: !!tt });
const S = () => ev('return __st()');
const tapCss = async (x, y, wait = 1300) => { adb(`shell input tap ${Math.round(off.x + x * dpr)} ${Math.round(off.y + y * dpr)}`); await sleep(wait) };
const pressCss = async (x, y, ms = 900, wait = 1300) => { const X = Math.round(off.x + x * dpr), Y = Math.round(off.y + y * dpr); adb(`shell input swipe ${X} ${Y} ${X} ${Y} ${ms}`); await sleep(wait) };
const swipeCss = async (x1, y1, x2, y2, ms = 250, wait = 1300) => { adb(`shell input swipe ${Math.round(off.x + x1 * dpr)} ${Math.round(off.y + y1 * dpr)} ${Math.round(off.x + x2 * dpr)} ${Math.round(off.y + y2 * dpr)} ${ms}`); await sleep(wait) };
// lines of plain text on screen (not dates, sections, pictures), with a spot in the middle of a word
const targets = () => ev(`const v=J.view,out=[],vh=innerHeight;for(const c of v.contentDOM.querySelectorAll(':scope > .cm-line')){const r=c.getBoundingClientRect();if(r.top<70||r.bottom>vh-140)continue;
  if(c.classList.contains('jh')||c.classList.contains('jsh')||!/[a-z]{4}/.test(c.textContent))continue;const p0=v.posAtDOM(c,0),L=v.state.doc.lineAt(p0),m=/\\b[a-z]{5,}\\b/i.exec(L.text.slice(8));if(!m)continue;
  const p=L.from+8+m.index+2,xy=__xy(p);if(xy&&xy.y>70&&xy.y<vh-140)out.push({p,line:L.number,x:xy.x,y:xy.y})}return out`);
let st0 = await S(); log('opened', st0); shot('opened');
// 1. a tap in the middle of a word (keyboard up): the cursor goes there, the page does not move
let T = await targets();
for (const k of [0, Math.floor(T.length / 2), T.length - 1].filter((v, i, a) => T[v] && a.indexOf(v) === i)) {
  const a = await S(), g = T[k]; await tapCss(g.x, g.y); const b = await S();
  log('tap-word', { want: g.p, wantLine: g.line, got: b.head, gotLine: b.line, off: b.head - g.p, scrolled: b.top - a.top, kbBefore: a.ih, kbAfter: b.ih, focus: b.focus });
}
shot('after-taps');
// 2. the keyboard down (Back), then a tap low on the screen: the keyboard comes up and the cursor stays in sight
adb('shell input keyevent 4'); await sleep(1500); let a = await S(); log('back-hides-keyboard', { ihBefore: st0.ih, ihAfter: a.ih, focus: a.focus, side: a.side, nav: a.nav });
T = await targets(); const low = T.filter(g => g.y > a.ih * .6).pop() || T[T.length - 1];
if (low) { await tapCss(low.x, low.y, 2200); const b = await S(), xy = await ev(`return __xy(${'J.view.state.selection.main.head'})`);
  log('tap-low-keyboard-up', { want: low.p, got: b.head, off: b.head - low.p, ihAfter: b.ih, cursorY: xy && Math.round(xy.y), cursorVisible: !!xy && xy.bottom < b.ih - 50 && xy.top > 0, scrolled: b.top - a.top }); shot('tap-low'); }
// 3. the bar: Undo after typing keeps the keyboard and the cursor
a = await S(); adb('shell input text madeupxyz'); await sleep(1500); const typed = await S();
const ub = await ev(`const b=document.querySelector('#kb [data-k=undo]');if(!b)return null;const r=b.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height}`);
if (ub) { await tapCss(ub.x, ub.y); const b = await S(); log('bar-undo', { typed: typed.docLen - a.docLen, undone: typed.docLen - b.docLen, kbStill: b.ih === typed.ih, focus: b.focus, button: ub }); }
// every bar button's size
log('bar-buttons', { buttons: await ev(`return [...document.querySelectorAll('#kb button')].filter(b=>b.offsetParent).map(b=>{const r=b.getBoundingClientRect();return [b.dataset.k,Math.round(r.width),Math.round(r.height)]})`) });
// 4. a long press on a word: a word is selected (Android's handles), no menu of ours
T = await targets(); if (T[1]) { const g = T[1]; await pressCss(g.x, g.y, 900, 1800); const b = await S(); log('long-press-word', { selected: !b.empty, from: Math.min(b.head, b.anchor), to: Math.max(b.head, b.anchor), want: g.p, menu: b.menu }); shot('long-press');
  await tapCss(g.x, g.y, 1200); }
// 5. a flick up and back: the cursor and keyboard stay as they were
a = await S(); await swipeCss(200, a.ih * .7, 200, a.ih * .3, 220, 1600); let b = await S();
log('scroll-flick', { scrolled: b.top - a.top, headSame: b.head === a.head, kbSame: b.ih === a.ih, selection: !b.empty });
await swipeCss(200, a.ih * .3, 200, a.ih * .7, 220, 1600);
// 6. a slow drag (reading speed): the page follows, nothing selected
a = await S(); await swipeCss(200, a.ih * .65, 200, a.ih * .45, 900, 1600); b = await S();
log('scroll-slow', { scrolled: b.top - a.top, headSame: b.head === a.head, selection: !b.empty });
// 7. sideways swipes on the text (Obsidian opens its side panels this way); started in from the edge, where Android's own
// back gesture is
const closeAll = async () => { await ev(`if(window.JCTL){JCTL.cmdClose&&JCTL.cmdClose(false);JCTL.padClose&&JCTL.padClose(false)}typeof phoneClose==='function'&&phoneClose();return 1`); await sleep(600) };
const trace = () => ev('return window.JCTL&&JCTL.TR?JCTL.TR.slice(-6):null');
a = await S(); await swipeCss(70, a.ih * .5, 340, a.ih * .5, 250, 1500); b = await S(); log('swipe-right', { side: b.side, nav: b.nav, scrolled: b.top - a.top, selection: !b.empty, headSame: b.head === a.head, kbBefore: a.ih, kbAfter: b.ih, focus: b.focus, trace: await trace() }); shot('swipe-right');
await closeAll(); a = await S(); await swipeCss(130, a.ih * .4, 380, a.ih * .4, 250, 1500); b = await S(); log('swipe-right-2', { nav: b.nav, headSame: b.head === a.head, trace: await trace() });
await closeAll(); b = await S(); log('after-close', { side: b.side, nav: b.nav, ih: b.ih });
a = await S(); await swipeCss(340, a.ih * .5, 70, a.ih * .5, 250, 1500); b = await S(); log('swipe-left', { side: b.side, nav: b.nav, selection: !b.empty, headSame: b.head === a.head, trace: await trace() }); shot('swipe-left');
await closeAll();
// a swipe back closes an open panel (1.16.0)
if (await ev('return !!window.JCTL')) {
  // (the panel puts the keyboard down; the swipe waits until it is down, so the page is not resized under the finger)
  await ev('navShow(true);return 1'); await sleep(700); a = await S(); for (let k = 0; k < 10; k++) { await sleep(300); const c = await S(); if (c.ih === a.ih) break; a = c }
  await swipeCss(300, a.ih * .5, 40, a.ih * .5, 250, 1500); b = await S(); log('swipe-closes', { navBefore: a.nav, navAfter: b.nav, trace: await trace() });
  await closeAll();
}
// 8. taps on what is not plain text: a day's date, a section's name, a picture group, the earlier-paragraphs bar
for (const [what, sel] of [['date', '.jh.jday .jdd, .jh.jday .jdate'], ['section-name', '.cm-line.jsh'], ['picture', '.jmg .jmgs'], ['folded-bar', '.jtidy'], ['chips', '.jschips button']]) {
  await ev(`const e=document.querySelector('${sel}');if(e)e.scrollIntoView({block:'center'});return 1`); await sleep(700);
  const g = await ev(`const e=[...document.querySelectorAll('${sel}')].find(x=>{const r=x.getBoundingClientRect();return r.top>70&&r.bottom<innerHeight-140&&r.height>0});if(!e)return null;const r=e.getBoundingClientRect();return{x:r.left+Math.min(60,r.width/2),y:r.top+Math.min(r.height/2,30)}`);
  if (!g) { log('tap-' + what, { onScreen: false }); continue }
  a = await S(); await tapCss(g.x, g.y, 1500); b = await S(); log('tap-' + what, { moved: b.head - a.head, lineFrom: a.line, lineTo: b.line, lineText: b.lineText, scrolled: b.top - a.top, menu: b.menu, kbAfter: b.ih }); shot('tap-' + what);
  if (b.menu) { adb('shell input keyevent 4'); await sleep(1000) }
}
// 9. the 1.16.0 controls, on a real Android WebView (only where the build has them)
if (await ev('return !!window.JCTL')) {
  const kbUpNow = async () => { const st = await S(); return st.ih < 700 };
  const keyAt = k => ev(`const b=document.querySelector('${k}');if(!b)return null;b.scrollIntoView({inline:'center',block:'nearest'});const r=b.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}`);
  // the keyboard up on a word first
  T = await targets(); if (T[2]) await tapCss(T[2].x, T[2].y, 1800);
  // what hides the keyboard on this WebView: the phone's hide alone, then inputmode none alone
  log('kb-bridge', await ev(`return {A: typeof JournalAndroid, hide: typeof (window.JournalAndroid&&JournalAndroid.keyboardHide), hostHide: typeof (J.host&&J.host.keyboardHide), copy: typeof (J.host&&J.host.copyText)}`));
  a = await S(); await ev('J.host.keyboardHide&&J.host.keyboardHide();return 1'); await sleep(1600); b = await S(); log('kb-bridge-hide', { before: a.ih, after: b.ih, hidden: b.ih > a.ih + 100, focus: b.focus });
  await ev('J.host.keyboard();return 1'); await sleep(1600); b = await S(); log('kb-bridge-show', { ih: b.ih });
  a = await S(); await ev(`J.view.contentDOM.setAttribute('inputmode','none');return 1`); await sleep(1600); b = await S(); log('kb-inputmode-none', { before: a.ih, after: b.ih, hidden: b.ih > a.ih + 100, focus: b.focus });
  T = await targets(); if (T[1]) { await tapCss(T[1].x, T[1].y, 1600); const c = await S(); log('kb-inputmode-tap', { ih: c.ih, stillHidden: c.ih > 700, moved: c.head === T[1].p }) }
  await ev(`J.view.contentDOM.removeAttribute('inputmode');J.host.keyboard();return 1`); await sleep(1600); b = await S(); log('kb-inputmode-back', { ih: b.ih, up: b.ih < 700 });
  // which taps bring the keyboard back after the phone hid it: a plain tap on the top bar; one whose touchend is cancelled;
  // one whose touchstart is cancelled; a key of the open cursor pad
  const hideNow = async () => { await ev('J.view.focus();J.host.keyboardHide();return 1'); await sleep(1500); return (await S()).ih };
  const spot = await ev(`const t=document.querySelector('#tabs');const r=t.getBoundingClientRect();return{x:r.right-110,y:r.top+r.height/2}`);
  let h0 = await hideNow(); await tapCss(spot.x, spot.y, 1500); log('tap-plain-after-hide', { hidden: h0, after: (await S()).ih });
  await ev(`window.__te=e=>{if(e.cancelable)e.preventDefault()};document.getElementById('tabs').addEventListener('touchend',__te,{passive:false});return 1`);
  h0 = await hideNow(); await tapCss(spot.x, spot.y, 1500); log('tap-touchend-cancelled', { hidden: h0, after: (await S()).ih });
  await ev(`document.getElementById('tabs').removeEventListener('touchend',__te);document.getElementById('tabs').addEventListener('touchstart',__te,{passive:false});return 1`);
  h0 = await hideNow(); await tapCss(spot.x, spot.y, 1500); log('tap-touchstart-cancelled', { hidden: h0, after: (await S()).ih });
  await ev(`document.getElementById('tabs').removeEventListener('touchstart',__te);return 1`);
  h0 = await hideNow(); await ev('JCTL.padOpen();return 1'); await sleep(1500); const hp = (await S()).ih;
  { const r = await ev(`const b=document.querySelector('#jpad [data-p=r]');const r=b.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}`); await tapCss(r.x, r.y, 1500) }
  log('pad-key-after-hide', { hidden: h0, padOpened: hp, afterKey: (await S()).ih }); await ev('JCTL.padClose(false);return 1');
  // the keyboard lab: what a tool's tap can do to the keyboard. A test spot over the text whose touchstart is cancelled (as the
  // bar's) runs one way of hiding or showing at its lift; the page's height over time and Android's own keyboard log show
  // whether the keyboard went, came back, or never moved, and who asked
  const imeLog = () => { try { return sh(`adb logcat -d -v time`).split('\n').filter(l => /ImeTracker|InputMethodManager|SoftInput|ImeInsets|ImeFocus|IMMS/i.test(l)).slice(-30).map(l => l.slice(19, 230)) } catch (e) { return ['logcat failed ' + e] } };
  await ev(`window.__labMode='';const b=document.createElement('div');b.id='klab';b.style.cssText='position:fixed;right:10px;top:260px;width:90px;height:80px;background:rgba(255,0,0,.25);z-index:99999';document.body.append(b);
    b.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
    b.addEventListener('touchend',()=>{const m=window.__labMode,h=J.host;window.__labRan=m;
      if(m==='hide-now')h.keyboardHide();else if(m==='hide-300')setTimeout(()=>h.keyboardHide(),300);else if(m==='hide-jctl')JCTL.kbHideNow&&JCTL.kbHideNow();
      else if(m==='blur')J.view.contentDOM.blur();else if(m==='show-now')h.keyboard();else if(m==='show-300')setTimeout(()=>h.keyboard(),300);
      else if(m==='focus-show'){J.view.focus();h.keyboard()}},{passive:true});
    window.__ihrec=()=>{const a=[],t0=performance.now();let last=-1;const id=setInterval(()=>{if(innerHeight!==last){last=innerHeight;a.push([Math.round(performance.now()-t0),innerHeight])}},25);setTimeout(()=>clearInterval(id),3200);window.__iha=a;return 1};return 1`);
  const labSpot = await ev(`const r=document.getElementById('klab').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}`);
  const labRun = async (mode, want) => {
    if (want === 'up') { await ev('J.view.focus();J.host.keyboard();return 1'); await sleep(1700) }
    else if (want === 'down-focused') { await ev('J.view.focus();J.host.keyboardHide();return 1'); await sleep(1700) }
    else if (want === 'down-blurred') { await ev('J.view.contentDOM.blur();return 1'); await sleep(1700) }
    const a = await S(); try { sh('adb logcat -c') } catch (e) { }
    await ev(`window.__labMode='${mode}';window.__labRan='';__ihrec();return 1`); await tapCss(labSpot.x, labSpot.y, 3300);
    const b = await S(); log('lab-' + mode, { start: a.ih, end: b.ih, focusEnd: b.focus, ran: await ev('return window.__labRan'), heights: await ev('return window.__iha'), ime: imeLog() });
  };
  if (process.env.LAB) { await labRun('hide-now', 'up'); await labRun('hide-300', 'up'); await labRun('blur', 'up');
  await labRun('show-now', 'down-focused'); await labRun('show-300', 'down-focused'); await labRun('focus-show', 'down-blurred'); }   // (2026-12-26: every way worked from such a tap; the real buttons had never reached the phone)
  await ev(`document.getElementById('klab').remove();return 1`);
  // the same log around the real buttons below
  const realLog = async (name, fn) => { try { sh('adb logcat -c') } catch (e) { } await ev('__ihrec();return 1'); await fn(); log(name + '-diag', { heights: await ev('return window.__iha'), ime: imeLog(), jlog: await ev('return JCTL.LOG.slice(-8)') }) };
  T = await targets(); if (T[2]) await tapCss(T[2].x, T[2].y, 1800);
  if ((await S()).ih > 700) { await ev('J.view.focus();J.host.keyboard();return 1'); await sleep(1700) }
  a = await S();
  // the keyboard button: the keyboard goes, the cursor and focus stay; a tap on the text brings it back
  let k = await keyAt('#kb .kbpin'); await realLog('kb-button-hides', () => tapCss(k.x, k.y, 3000)); b = await S();
  log('kb-button-hides', { ihBefore: a.ih, ihAfter: b.ih, hidden: b.ih > a.ih + 100, headSame: b.head === a.head, focus: b.focus, label: await ev(`return document.querySelector('#kb .kbpin').getAttribute('aria-label')`) }); shot('kb-hidden');
  // with the keyboard down: a tool on the bar (Redo, nothing to redo) leaves it down; a finger along the bar scrolls it
  { const r = await keyAt('#kb [data-k=redo]'); if (r) { await tapCss(r.x, r.y, 1500); log('tool-keeps-keyboard-down', { ih: (await S()).ih, down: (await S()).ih > 700 }) }
    const row = await ev(`const r=document.querySelector('#kb .kbrow');r.scrollLeft=0;const b=r.getBoundingClientRect();return{x:b.left,y:b.top+b.height/2,w:b.width}`); await sleep(300);
    await swipeCss(row.x + row.w - 30, row.y, row.x + 40, row.y, 300, 1500); log('bar-scrolls', { scrollLeft: await ev(`return Math.round(document.querySelector('#kb .kbrow').scrollLeft)`), ih: (await S()).ih });
    await ev(`document.querySelector('#kb .kbrow').scrollLeft=0;return 1`) }
  T = await targets(); if (T[1]) { await tapCss(T[1].x, T[1].y, 1800); const c = await S(); log('tap-brings-keyboard', { ih: c.ih, up: c.ih < b.ih - 100, head: c.head, want: T[1].p, off: c.head - T[1].p }) }
  // the keyboard button again, then itself again: the keyboard comes back
  k = await keyAt('#kb .kbpin'); await realLog('kb-button-again', () => tapCss(k.x, k.y, 3000)); a = await S(); k = await keyAt('#kb .kbpin'); await realLog('kb-button-shows', () => tapCss(k.x, k.y, 3000)); b = await S();
  log('kb-button-shows', { ihHidden: a.ih, ihAfter: b.ih, up: b.ih < a.ih - 100, focus: b.focus });
  // the cursor pad: the keyboard gives way to it; → moves one letter; Word / line, Copy, Paste on the phone's clipboard
  if ((await S()).ih > 700) { await ev('J.view.focus();J.host.keyboard();return 1'); await sleep(1700) }
  a = await S(); k = await keyAt('#kb [data-k=pad]'); await realLog('pad-opens', () => tapCss(k.x, k.y, 3000)); b = await S();
  const padR = await ev(`const p=document.getElementById('jpad');if(!p)return null;const r=p.getBoundingClientRect();return{top:Math.round(r.top),h:Math.round(r.height),shown:getComputedStyle(p).display!=='none'}`);
  log('pad-opens', { pad: padR, ihBefore: a.ih, ihAfter: b.ih, kbGone: b.ih > a.ih + 100, headSame: b.head === a.head, focus: b.focus }); shot('pad');
  const padKey = async (p, wait = 700) => { const r = await ev(`const b=document.querySelector('#jpad [data-p=${p}]');if(!b||!b.offsetWidth)return null;const r=b.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}`); if (r) await tapCss(r.x, r.y, wait); return r };
  a = await S(); await padKey('r'); b = await S(); log('pad-right', { moved: b.head - a.head, ih: b.ih, kbStillGone: b.ih >= a.ih - 20 });
  await padKey('wl'); await padKey('sw'); const sw = await S(); const word = await ev(`const r=J.view.state.selection.main;return J.view.state.sliceDoc(r.from,r.to)`);
  await ev(`window.__pd=[];document.getElementById('jpad').addEventListener('pointerdown',e=>{const b=e.target.closest('[data-p]');__pd.push((b&&b.dataset.p)||e.target.tagName)},true);return 1`);
  await padKey('copy', 400); shot('after-copy'); await sleep(500); await padKey('le'); const before = await ev('return J.view.state.doc.length'); await padKey('paste', 1500); const after = await ev('return J.view.state.doc.length');
  log('pad-paste-taps', { keys: await ev('return __pd'), jlog: await ev('return JCTL.LOG.slice(-6)') });
  { await sleep(4000); const b0 = await ev('return J.view.state.doc.length'); await padKey('paste', 1500); const b1 = await ev('return J.view.state.doc.length'); log('pad-paste-later', { pasted: b1 - b0, keys: await ev('return __pd'), jlog: await ev('return JCTL.LOG.slice(-4)') }); if (b1 > b0) await ev('undo(J.view);return 1') }
  log('pad-copy-paste', { word, chosen: !sw.empty, pasted: after - before, sameLength: after - before === word.length }); shot('pad-pasted');
  log('paste-source', { log: await ev(`return JCTL.LOG.filter(x=>/^paste/.test(x)).slice(-2)`), direct: await ev(`try{return JournalAndroid.pasteText()}catch(e){return 'err '+e}`), web: await ev(`try{return await Promise.race([navigator.clipboard.readText(),new Promise(r=>setTimeout(()=>r('(no answer)'),1500))])}catch(e){return 'err '+e}`),
    clipLog: (() => { try { return sh('adb logcat -d -v brief').split('\n').filter(l => /ClipboardService|clipboard/i.test(l)).slice(-6).map(l => l.slice(0, 200)) } catch (e) { return [] } })() });
  if (after > before) await ev('undo(J.view);return 1');
  // Back closes the pad (the keyboard stays down); the bar's pad button again and Keyboard: the keyboard returns
  adb('shell input keyevent 4'); await sleep(1200); b = await S(); log('pad-back', { padOpen: await ev('return JCTL.pad'), ih: b.ih });
  if (!(await ev('return JCTL.pad'))) { k = await keyAt('#kb [data-k=pad]'); await tapCss(k.x, k.y, 1500) } let pr = null; await realLog('pad-keyboard', async () => { pr = await padKey('done', 3000) }); b = await S(); log('pad-keyboard', { tapped: !!pr, padOpen: await ev('return JCTL.pad'), ih: b.ih, kbUp: b.ih < 700, focus: b.focus });
  await closeAll();
  // pull down at the top: the commands
  await ev(`document.getElementById('col').scrollTop=0;return 1`); await sleep(700); a = await S();
  const y0 = await ev(`return document.getElementById('col').getBoundingClientRect().top+60`);
  await swipeCss(200, y0, 200, y0 + 260, 700, 1600); b = await S();
  const cmd = await ev(`const c=document.getElementById('jcmd');return !!c&&c.classList.contains('on')`); log('pull-down', { open: cmd, scrolledFirst: a.top, ih: b.ih, side: a.side, nav: a.nav, trace: await trace() }); shot('commands');
  if (cmd) { const items = await ev(`return document.querySelectorAll('#jcmd .jci').length`); const foc = await ev(`return document.activeElement===document.querySelector('#jcmd input')`); const len0 = await ev('return J.view.state.doc.length'); adb('shell input text bold'); await sleep(900);
    const first = await ev(`const e=document.querySelector('#jcmd .jci .jcn');return e&&e.textContent`); log('commands-type', { items, first, boxHadFocus: foc, journalUnchanged: (await ev('return J.view.state.doc.length')) === len0, trace: await trace() });
    for (let i = 0; i < 3 && await ev(`return document.getElementById('jcmd').classList.contains('on')`); i++) { adb('shell input keyevent 4'); await sleep(900) }
    log('commands-back', { open: await ev(`return document.getElementById('jcmd').classList.contains('on')`) }) }
  // a long press on a word, then dragging on: more is chosen (Android's selection, with the page's sideways swipes in place)
  await closeAll(); T = await targets(); const g = T[Math.floor(T.length / 2)];
  if (g) { const X = Math.round(off.x + g.x * dpr), Y = Math.round(off.y + g.y * dpr);
    try { adb(`shell input motionevent DOWN ${X} ${Y}`); await sleep(900); for (let i = 1; i <= 6; i++) { adb(`shell input motionevent MOVE ${X + i * 40} ${Y}`); await sleep(60) } adb(`shell input motionevent UP ${X + 240} ${Y}`); await sleep(1200);
      b = await S(); log('long-press-drag', { chosen: Math.abs(b.head - b.anchor), side: b.side, nav: b.nav, trace: await trace() }); shot('long-press-drag') } catch (e) { log('long-press-drag', { err: String(e).slice(0, 120) }) }
    await tapCss(g.x, g.y, 1200) }
} else log('new-controls', { present: false });
fs.writeFileSync(`${OUT}/${LABEL}-touch.json`, JSON.stringify(res, null, 1));
ws.close(); adb('forward --remove tcp:9222'); process.exit(0);
