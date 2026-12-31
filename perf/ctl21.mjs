// The controls of phone 1.21.0 on a real Android WebView (the emulator), touched with adb as a finger would: the see-through
// bar's taps and swipes, the sheet of tools, the top bar that is there only fully up, the colours, pictures, the panels.
// One JSON line per check, screenshots beside them.   node ctl21.mjs <package> <out dir> <label>
import { createRequire } from 'module'; import { execSync, spawn } from 'child_process'; import fs from 'fs';
const require = createRequire(process.cwd() + '/'); const WebSocket = require('ws');
const [PKG, OUT, LABEL] = process.argv.slice(2);
const sh = c => execSync(c, { stdio: ['ignore', 'pipe', 'ignore'] }).toString(), adb = c => sh('adb ' + c), sleep = ms => new Promise(r => setTimeout(r, ms));
const pid = adb(`shell pidof ${PKG}`).trim(); adb(`forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
const list = await (await fetch('http://127.0.0.1:9222/json/list')).json(), t = list.find(p => p.type === 'page' && /journal/.test(p.url)) || list.find(p => p.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 64 * 1024 * 1024 }); await new Promise((ok, bad) => { ws.on('open', ok); ws.on('error', bad) });
let id = 0; const wait = new Map(); ws.on('message', m => { const d = JSON.parse(m); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id) } });
const send = (method, params) => new Promise(ok => { const i = ++id, tm = setTimeout(() => { if (wait.has(i)) { wait.delete(i); console.log(JSON.stringify({ check: 'no-answer', expr: String(params && params.expression).slice(0, 80) })); ok({}) } }, 20000); wait.set(i, d => { clearTimeout(tm); ok(d) }); ws.send(JSON.stringify({ id: i, method, params })) });
await send('Runtime.enable', {});
const ev = async expression => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) return { err: r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description }; return r.result && r.result.result ? r.result.result.value : r };
let n = 0; const shot = name => { try { sh(`adb exec-out screencap -p > ${OUT}/${LABEL}-${String(++n).padStart(2, '0')}-${name}.png`) } catch (e) { } };
let good = 0, bad = 0; const ok = (c, k, o) => { if (c) good++; else bad++; console.log(JSON.stringify({ ok: !!c, check: k, ...(o || {}) })) };
await ev(`window.__tt=[];document.addEventListener('touchstart',e=>{const t=e.touches[0];window.__tt.push([t.clientX,t.clientY])},{capture:true,passive:true});
  window.__st=()=>{const v=J.view,s=v.state.selection.main,D=v.state.doc,L=D.lineAt(s.head),h=document.getElementById('tabs').parentElement;return{head:s.head,line:L.text.slice(0,50),focus:v.hasFocus,ih:innerHeight,top:Math.round(h.scrollTop),tabs:Math.round(document.getElementById('tabs').getBoundingClientRect().bottom),len:D.length,more:!!document.querySelector('#jmore.on'),col:!!document.querySelector('#jcol.on'),view:!!document.querySelector('#jview.on'),menu:document.querySelector('#menu').style.display==='block',nav:!document.body.classList.contains('nonav'),side:!document.body.classList.contains('noside'),kind:T.cur.kind,toast:document.querySelector('#toast').classList.contains('on')?document.querySelector('#toast').textContent:''}};return 1`);
for (let i = 0; i < 40 && (await ev("return typeof J!=='undefined'&&!!(J.booted&&J.view)")) !== true; i++) await sleep(500);
await sleep(2500);
const S = () => ev('return __st()'), dpr = await ev('return devicePixelRatio');
const errs = await ev(`window.__er=[];addEventListener('error',e=>__er.push(e.message));return 1`);
let st = await S(); shot('opened'); ok(st.tabs <= 0, 'opens with the top bar away', st);
// where the page is on the screen
let tt = null; for (let i = 0; i < 4 && !tt; i++) { try { adb('shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS') } catch (e) { } await sleep(i ? 1500 : 300); const n0 = await ev('return __tt.length'); adb('shell input tap 540 700'); await sleep(1300); tt = await ev(`return __tt.length>${n0}?__tt[__tt.length-1]:null`) }
const off = tt ? { x: 540 - tt[0] * dpr, y: 700 - tt[1] * dpr } : { x: 0, y: 0 }; console.log(JSON.stringify({ check: 'calibration', dpr, off, sawTap: !!tt }));
const X = x => Math.round(off.x + x * dpr), Y = y => Math.round(off.y + y * dpr);
const tap = async (x, y, w = 1300) => { adb(`shell input tap ${X(x)} ${Y(y)}`); await sleep(w) };
const press = async (x, y, ms = 900, w = 1300) => { adb(`shell input swipe ${X(x)} ${Y(y)} ${X(x)} ${Y(y)} ${ms}`); await sleep(w) };
const swipe = async (x1, y1, x2, y2, ms = 250, w = 1500) => { adb(`shell input swipe ${X(x1)} ${Y(y1)} ${X(x2)} ${Y(y2)} ${ms}`); await sleep(w) };
const at = s => ev(`const b=[...document.querySelectorAll(${JSON.stringify(s)})].find(e=>e.offsetWidth);if(!b)return null;const r=b.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,l:r.left,t:r.top,w:r.width,h:r.height}`);
const tapOn = async (s, w) => { const r = await at(s); if (r) await tap(r.x, r.y, w); return r };
const kbShow = async () => { await ev('J.view.focus();J.host.keyboard();return 1'); await sleep(1800); return (await S()).ih };
const full = Math.max(st.ih, await ev('return screen.height') > 0 ? st.ih : 0); let H = 0;
// 1. the keyboard: up; a swipe down on the bar puts it away and it stays away; a tool then leaves it down; a tap in the text brings it back
let up = await kbShow(); await sleep(500); let k = await at('#kb'); shot('keyboard-up');
await swipe(k.x, k.t + 14, k.x, k.t + 74, 200, 2200); st = await S(); H = st.ih; ok(H > up + 100 && st.focus, 'a swipe down on the bar hides the keyboard', { up, down: H, focus: st.focus }); shot('keyboard-down');
await tapOn('#kb [data-k=redo]', 1500); st = await S(); ok(st.ih > up + 100, 'a tool leaves it down', { ih: st.ih });
await kbShow(); st = await S(); ok(st.ih < H - 100, 'shown again', { ih: st.ih }); up = st.ih;
// 2. the sheet with the finger: followed while it moves, open at the lift, the keyboard as it was
k = await at('#kb'); const y0 = k.y; { const x = X(k.x - 40); adb(`shell input motionevent DOWN ${x} ${Y(y0)}`); for (let i = 1; i <= 6; i++) { adb(`shell input motionevent MOVE ${x} ${Y(y0 - i * 22)}`); await sleep(40) } const a = await at('#jmore .jshb'); shot('sheet-half'); for (let i = 7; i <= 11; i++) { adb(`shell input motionevent MOVE ${x} ${Y(y0 - i * 22)}`); await sleep(40) } const b = await at('#jmore .jshb'); adb(`shell input motionevent UP ${x} ${Y(y0 - 242)}`); await sleep(1200); st = await S(); ok(st.more && a && b && b.t < a.t - 60 && st.ih === up, 'a swipe up on the bar draws up the sheet', { a: a && Math.round(a.t), b: b && Math.round(b.t), ih: st.ih, up }); shot('sheet') }
{ const l0 = st.len; await tapOn('#jmore [data-k=b]', 1500); st = await S(); ok(!st.more && st.len === l0 + 4 && st.ih === up && st.focus, 'Bold from the sheet: done, the sheet gone, the keyboard still up', { len: st.len - l0, ih: st.ih, focus: st.focus }); await tapOn('#kb [data-k=undo]', 1200); st = await S(); ok(st.len === l0, 'Undo', { len: st.len - l0 }) }
await swipe(k.x - 40, k.y, k.x - 40, k.y - 220, 220, 1400); st = await S(); ok(st.more, 'a quick swipe opens it too'); { const s = await at('#jmore .jshb'); await swipe(200, s.t + 14, 200, s.t + 260, 220, 1400); st = await S(); ok(!st.more && st.ih === up, 'pulled down it goes, the keyboard as it was', { ih: st.ih }) }
// 3. the colours: a new section in one of the new colours, typed in
await tapOn('#kb [data-k=sec]', 1400); st = await S(); ok(st.col && st.ih === up, 'Colour opens its sheet', { ih: st.ih }); shot('colours');
await tapOn('#jcol .jcgr [data-c=t]', 1500); st = await S(); ok(!st.col && st.focus && st.ih === up, 'Teal: the cursor is in it, the keyboard still up', { focus: st.focus, ih: st.ih });
adb('shell input text madeupteal'); await sleep(1800); { const s = await ev(`const D=J.view.state.doc.toString(),m=/### \\{t\\} [^\\n]*\\n[^\\n]*/.exec(D);return m&&m[0]`); ok(/madeupteal$/i.test(s || ''), 'typed in the new section', { s }); shot('teal') }
await tapOn('#kb [data-k=sec]', 1400); await tapOn('#jcol .jcin', 1500); st = await S(); ok(st.menu, 'the section\'s own menu', { menu: st.menu }); shot('section-menu'); { const m = await ev(`const b=[...document.querySelectorAll('#menu button')].find(x=>/Take the colour off/.test(x.textContent));if(!b)return null;const r=b.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}`); if (m) await tap(m.x, m.y, 1500); const D = await ev('return J.view.state.doc.toString()'); ok(!/\{t\}/.test(D) && /madeupteal/i.test(D), 'the colour taken off, the writing kept'); shot('plain') }
await tapOn('#kb [data-k=undo]', 900); await tapOn('#kb [data-k=undo]', 900); await tapOn('#kb [data-k=undo]', 900);
// 4. the top bar: scrolled up all the way it is there; a little down it goes
await ev('J.host.keyboardHide();return 1'); await sleep(1800); for (let i = 0; i < 9 && (await S()).top > 0; i++) await swipe(200, 220, 200, 700, 130, 900);
await sleep(700); st = await S(); ok(st.top === 0 && st.tabs === 48, 'fully up: the top bar', { top: st.top, tabs: st.tabs }); shot('fully-up');
await swipe(200, 560, 200, 470, 500, 1500); st = await S(); ok(st.tabs <= 0, 'a little down: gone', { top: st.top, tabs: st.tabs }); shot('a-little-down');
await swipe(200, 400, 200, 520, 300, 1500); st = await S(); ok(st.tabs === 48, 'up again: there', { top: st.top });
await tapOn('#tabs .tm', 1400); st = await S(); ok(st.more, '⋯ opens the sheet'); shot('more'); adb('shell input keyevent 4'); await sleep(1300); st = await S(); ok(!st.more, 'Back closes it');
if (st.top > 0) await ev(`document.getElementById('col').scrollTop=0;return 1`); await sleep(500);
await swipe(200, 200, 200, 470, 700, 1700); ok(await ev(`return !!document.querySelector('#jcmd.on')`), 'pulled down at the top: the commands'); shot('commands'); for (let i = 0; i < 3 && await ev(`return !!document.querySelector('#jcmd.on')`); i++) { adb('shell input keyevent 4'); await sleep(900) }
// 5. the panels by swipes, Settings
await ev('J.host.keyboardHide();return 1'); await sleep(1200); await swipe(70, 420, 340, 420, 250, 1500); st = await S(); ok(st.nav, 'a swipe right: the files'); shot('files'); await swipe(300, 420, 40, 420, 250, 1500); st = await S(); ok(!st.nav, 'and back');
await swipe(340, 420, 70, 420, 250, 1500); st = await S(); ok(st.side, 'a swipe left: calendar and entries'); shot('entries'); await swipe(90, 420, 380, 420, 250, 1500); st = await S(); ok(!st.side, 'and back');
await ev('setOpen();return 1'); await sleep(900); shot('settings'); adb('shell input keyevent 4'); await sleep(1200);
// 6. a picture: large at a tap, its ⋯ and +, swiped on, Back; a long press: the menu, still there after the finger lifts
await ev(`const D=J.view.state.doc.toString(),i=D.indexOf('![');J.view.dispatch({effects:EditorView.scrollIntoView(i,{y:'center'})});return i`); await sleep(1800); { const g = await at('.jmg .jmgs, .jmp .jmpi'); shot('picture');
  if (g) { await tap(g.x, Math.min(g.y, H - 160), 1500); st = await S(); ok(st.view, 'a tap: large'); shot('large'); await swipe(330, 400, 60, 400, 220, 1300); shot('large-next'); await tapOn('#jview .jvm', 1300); st = await S(); ok(st.menu && st.view, 'its ⋯'); shot('large-menu'); adb('shell input keyevent 4'); await sleep(1000); st = await S(); ok(!st.menu && st.view, 'Back: the menu first'); adb('shell input keyevent 4'); await sleep(1200); st = await S(); ok(!st.view, 'then the view');
    const g2 = await at('.jmg .jmgs, .jmp .jmpi'); await press(g2.x, Math.min(g2.y, H - 160), 1000, 1500); st = await S(); ok(st.menu && !st.view, 'a long press: its menu, there after the lift', { menu: st.menu, view: st.view }); shot('picture-menu'); if (st.menu) { adb('shell input keyevent 4'); await sleep(900) } } else ok(false, 'a picture on screen') }
// 7. the next open note by a sideways swipe on the bar
await ev(`await vNewNote('','Made-up note');return 1`); await sleep(1500); shot('note'); await ev('tabAct(T.list[0]);return 1'); await sleep(1500); k = await at('#kb'); await swipe(320, k.y, 100, k.y, 200, 1700); st = await S(); ok(st.kind === 'note', 'a swipe left on the bar: the note', { kind: st.kind }); shot('note-by-swipe');
k = await at('#kb'); await swipe(100, k.y, 320, k.y, 200, 1700); st = await S(); ok(st.kind === 'journal' && (st.top === 0 || st.top >= 48), 'a swipe right: the journal', { kind: st.kind, top: st.top });
// 8. how evenly the page moves under the see-through bar: the time between frames during a flick, with and without its blur
const frames = async () => { await ev(`window.__f=[];let l=performance.now();const s=l;(function g(){const n=performance.now();__f.push(n-l);l=n;if(n-s<1600)requestAnimationFrame(g)})();return 1`); await swipe(200, 620, 200, 180, 160, 1700); return ev(`const a=__f.slice(2).sort((x,y)=>x-y);return {n:a.length,med:Math.round(a[a.length>>1]),p95:Math.round(a[Math.floor(a.length*.95)])}`) };
await ev(`document.getElementById('col').scrollTop=300;return 1`); await sleep(500); const f1 = await frames(); await ev(`document.getElementById('col').scrollTop=300;const s=document.createElement('style');s.id='nob';s.textContent='body.phone #kb.kb3{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}';document.head.append(s);return 1`); await sleep(500); const f2 = await frames(); await ev(`document.getElementById('nob').remove();return 1`); console.log(JSON.stringify({ check: 'frames', blur: f1, noBlur: f2 })); shot('scrolled');
console.log(JSON.stringify({ check: 'page errors', e: await ev('return __er') })); console.log(JSON.stringify({ check: 'total', good, bad }));
ws.close(); adb('forward --remove tcp:9222'); process.exit(0);
