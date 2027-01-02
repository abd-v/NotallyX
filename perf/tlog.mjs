// Phone 1.27.0's timeline sections on a phone of today: typed in with Gboard's own keys (words composed, corrected, glided,
// picked over the keyboard), as cur.mjs does. Each line begun in a timeline section must get its time at its front once, the
// letters where they were typed, the cursor at the end of what was typed (user, 2027-01-02).   node tlog.mjs <package> <out> <label>
import { createRequire } from 'module'; import { execSync } from 'child_process';
const require = createRequire(process.cwd() + '/'); const WebSocket = require('ws');
const [PKG, OUT, LABEL] = process.argv.slice(2);
const sh = c => execSync(c, { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 27 }).toString(), adb = c => sh('adb ' + c), sleep = ms => new Promise(r => setTimeout(r, ms));
const pid = adb(`shell pidof ${PKG}`).trim(); adb(`forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
const list = await (await fetch('http://127.0.0.1:9222/json/list')).json(), t = list.find(p => p.type === 'page' && /journal/.test(p.url)) || list.find(p => p.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 64 * 1024 * 1024 }); await new Promise((ok, bad) => { ws.on('open', ok); ws.on('error', bad) });
let id = 0; const wait = new Map(); ws.on('message', m => { const d = JSON.parse(m); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id) } });
const send = (method, params) => new Promise(ok => { const i = ++id; wait.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })); setTimeout(() => { if (wait.has(i)) { wait.delete(i); ok({}) } }, 20000) });
const ev = async expression => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) return { err: JSON.stringify(r.result.exceptionDetails).slice(0, 300) }; return r.result && r.result.result ? r.result.result.value : null };
let n = 0; const shot = name => { try { sh(`adb exec-out screencap -p > ${OUT}/${LABEL}-c${String(++n).padStart(2, '0')}-${name}.png`) } catch (e) { } };
let good = 0, bad = 0; const log = o => console.log(JSON.stringify(o)), ok = (c, k, o) => { if (c) good++; else bad++; log({ ok: !!c, check: k, ...(o || {}) }) };
for (let i = 0; i < 40 && (await ev("return typeof J!=='undefined'&&!!(J.booted&&J.view)")) !== true; i++) await sleep(500);
await sleep(2500);
const dpr = await ev('return devicePixelRatio'), [SW, SH] = adb('shell wm size').match(/Override size: (\d+)x(\d+)/)?.slice(1).map(Number) || [1080, 2400], den = +(adb('shell wm density').match(/Override density: (\d+)/) || [0, 420])[1] / 160;
await ev(`window.__tt=[];document.addEventListener('touchstart',e=>{const t=e.touches[0];__tt.push([t.clientX,t.clientY])},{capture:true,passive:true});window.__er=[];addEventListener('error',e=>__er.push(e.message));window.__ed=[];
  {const L=(k,e)=>{if(__ed.length>3000)__ed.shift();__ed.push(Math.round(performance.now())+' '+k+' '+(e||''))};const el=J.view.contentDOM;for(const k of ['beforeinput','input','compositionstart','compositionend','focus','blur'])el.addEventListener(k,e=>L(k,(e.inputType||'')+' '+JSON.stringify(e.data||'')),true);
   const ec=el.editContext;if(ec)for(const k of ['textupdate','compositionstart','compositionend'])ec.addEventListener(k,e=>L('ec '+k,k==='textupdate'?JSON.stringify(e.text)+' '+e.updateRangeStart+'-'+e.updateRangeEnd+' sel '+e.selectionStart+'-'+e.selectionEnd:''));
   document.addEventListener('selectionchange',()=>{const s=getSelection();L('sel',J.view.state.selection.main.head+' dom '+(s.focusNode?J.view.contentDOM.contains(s.focusNode)?J.view.posAtDOM(s.focusNode,s.focusOffset):'out':'none'))})}return 1`);
// what the page, and the keyboard, hold as the cursor
const S = async () => { const s = await ev(`const v=J.view,m=v.state.selection.main,D=v.state.doc,L=D.lineAt(m.head),c=v.coordsAtPos(m.head),cu=[...document.querySelectorAll('.cm-cursor-primary')].map(e=>{const r=e.getBoundingClientRect();return[Math.round(r.left),Math.round(r.top),Math.round(r.height),getComputedStyle(e).visibility,getComputedStyle(e.parentElement).opacity]}),s=getSelection(),kb=document.getElementById('kb').getBoundingClientRect();
  return{head:m.head,anchor:m.anchor,line:L.number,col:m.head-L.from,text:L.text.slice(Math.max(0,m.head-L.from-24),m.head-L.from)+'|'+L.text.slice(m.head-L.from,m.head-L.from+16),len:D.length,focus:v.hasFocus,ec:!!v.contentDOM.editContext,at:c&&[Math.round(c.left),Math.round(c.top),Math.round(c.bottom)],cu,dom:s.focusNode&&v.contentDOM.contains(s.focusNode)?v.posAtDOM(s.focusNode,s.focusOffset):null,dr:(()=>{try{if(!s.rangeCount)return null;const r=s.getRangeAt(0).cloneRange(),q=r.getClientRects();if(q.length)return[Math.round(q[q.length-1].left),Math.round(q[q.length-1].top)];const n=s.focusNode.nodeType===1?(s.focusNode.childNodes[s.focusOffset]||s.focusNode):s.focusNode.parentElement,b=(n.nodeType===1?n:n.parentElement).getBoundingClientRect();return[Math.round(b.left),Math.round(b.top),'box']}catch(e){return String(e)}})(),act:document.activeElement===v.contentDOM,ih:innerHeight,bar:Math.round(kb.top),top:Math.round(document.getElementById('col').scrollTop),comp:v.composing}`);
  return s };
const ime = () => { try { const d = adb('shell dumpsys input_method'); const a = d.match(/mCursorSelStart=(-?\d+)[^\n]*/) || d.match(/mCursorSel[^\n]*/); return a ? a[0].slice(0, 120) : null } catch (e) { return null } };
// where the page is on the screen
let tt = null; for (let i = 0; i < 4 && !tt; i++) { const n0 = await ev('return __tt.length'); adb(`shell input tap ${SW / 2 | 0} 760`); await sleep(1400); tt = await ev(`return __tt[${n0}]||null`) }
const off = tt ? { x: (SW / 2 | 0) - tt[0] * dpr, y: 760 - tt[1] * dpr } : { x: 0, y: 0 }; log({ check: 'set up', dpr, off, SW, SH, den, tt, ua: await ev('return navigator.userAgent') });
const X = x => Math.round(off.x + x * dpr), Y = y => Math.round(off.y + y * dpr);
const tap = async (x, y, w = 1100) => { adb(`shell input tap ${X(x)} ${Y(y)}`); await sleep(w) }, press = async (x, y, ms = 800, w = 1200) => { adb(`shell input swipe ${X(x)} ${Y(y)} ${X(x)} ${Y(y)} ${ms}`); await sleep(w) }, swipe = async (x1, y1, x2, y2, ms, w = 1400) => { adb(`shell input swipe ${X(x1)} ${Y(y1)} ${X(x2)} ${Y(y2)} ${ms}`); await sleep(w) };
// Gboard's keys, in dp from the bottom of the screen (read off its screenshots)
const ROWS = [['qwertyuiop', .05, 260], ['asdfghjkl', .1, 202], ['zxcvbnm', .2, 142]], KEY = c => { if (c === ' ') return [.53, 85]; if (c === '\n') return [.925, 85]; if (c === '\b') return [.925, 142]; if (c === '.') return [.785, 85]; for (const [k, x0, y] of ROWS) { const i = k.indexOf(c); if (i >= 0) return [x0 + i * .1, y] } return [.53, 85] };
const keys = async (s, gap = 90) => { const cmd = [...s].map(c => { const [x, y] = KEY(c); return `input tap ${Math.round(x * SW)} ${Math.round(SH - y * den)}` }).join(gap ? `; sleep ${gap / 1000}; ` : '; '); adb(`shell "${cmd}"`); await sleep(700) };
const near = s => s.at && s.act && s.dom === s.head && (!Array.isArray(s.dr) || s.dr[2] || (Math.abs(s.dr[0] - s.at[0]) <= 2 && Math.abs(s.dr[1] - s.at[1]) <= 8));
const inView = s => s.at && s.at[1] >= 0 && s.at[2] <= Math.min(s.ih, s.bar) + 1;
const seen = async (k, more) => { const s = await S(); ok(near(s), k + ': the cursor is drawn where it is', { at: s.at, dr: s.dr, head: s.head, dom: s.dom }); ok(inView(s), k + ': it is in view, above the bar', { at: s.at, ih: s.ih, bar: s.bar }); log({ check: k + ': state', ...s, cu: undefined, ime: ime(), ...(more || {}) }); return s };
const edlog = async k => log({ check: 'events: ' + k, e: await ev('const a=__ed.slice();__ed.length=0;return a') });
const put = async (js) => { await ev(js); await sleep(900) };
// the place of a position on the screen, scrolled to the middle
const place = async (find, add = 0) => { await ev(`const v=J.view,i=v.state.doc.toString().indexOf(${JSON.stringify(find)})+${add};v.dispatch({effects:EditorView.scrollIntoView(i,{y:'center'})});return i`); await sleep(900); return ev(`const v=J.view,i=v.state.doc.toString().indexOf(${JSON.stringify(find)})+${add},c=v.coordsAtPos(i,1);return{i,x:c.left,y:(c.top+c.bottom)/2}`) };
const front = async () => { const f = (() => { try { return adb('shell dumpsys window | grep mCurrentFocus') } catch (e) { return '' } })(); if (f && !f.includes(PKG)) { log({ check: 'another app in front', f: f.trim().slice(0, 160) }); adb('shell input keyevent 4'); await sleep(1200); if (!adb('shell dumpsys window | grep mCurrentFocus').includes(PKG)) { adb(`shell am start -n ${PKG}/.MainActivity`); await sleep(2500) } } };
const STRIP = async at => { adb(`shell input tap ${Math.round(at * SW)} ${Math.round(SH - 314 * den)}`); await sleep(1000) };
const step = async (k, f) => { try { await front(); await f() } catch (e) { bad++; log({ ok: false, check: k + ': stopped', e: String(e).slice(0, 200) }) } await edlog(k) };
const btn = async q => { const r = await ev(`const e=document.querySelector(${JSON.stringify(q)});if(!e)return null;const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]`); if (!r) throw new Error('no ' + q); return r };
const line = () => ev(`const v=J.view,D=v.state.doc,L=D.lineAt(v.state.selection.main.head);return{t:L.text,atEnd:v.state.selection.main.head===L.to,head:v.state.selection.main.head,sec:(()=>{const s=JSEC.sectionAt(D,L.from);return s?s.raw:null})()}`);
// where the page is moved, and by whom: the page's scroll (more than 20 px at once), each transaction that asks to scroll, the keyboard's
// height as the page has it, and the controls' own log (kb, page back)
await ev(`const col=document.getElementById('col'),L=m=>{if(__ed.length>3000)__ed.shift();__ed.push(Math.round(performance.now())+' '+m)};let last=col.scrollTop;
  col.addEventListener('scroll',()=>{const t=col.scrollTop;if(Math.abs(t-last)>=1)L('SCROLL '+Math.round(last)+'->'+Math.round(t));last=t},{passive:true});
  const v=J.view,d0=v.dispatch.bind(v);v.dispatch=(...a)=>{try{for(const x of a){if(!x)continue;const si=x.scrollIntoView,fx=x.effects?[].concat(x.effects):[];if(si||fx.some(e=>e&&e.value&&e.value.range))L('DISPATCH scroll si='+!!si+' fx='+fx.length+' doc='+!!x.docChanged)}}catch(e){}const r=d0(...a);requestAnimationFrame(()=>{try{const c=v.coordsAtPos(v.state.selection.main.head);L('caret '+(c?Math.round(c.top):'-')+' top '+Math.round(col.scrollTop)+' h '+Math.round(v.contentDOM.offsetHeight))}catch(e){}});return r};
  if(window.JCTL&&JCTL.LOG){const p0=JCTL.LOG.push.bind(JCTL.LOG);JCTL.LOG.push=(...m)=>{L('JCTL '+m.join(' ').slice(0,80));return p0(...m)}}return 1`);
const hasLog = await ev('return !!(window.JTL&&JTL.stampOf)'); log({ check: 'build has timeline sections', hasLog });
const lstep = step;   // every build types the same keys (on a build without timeline sections the time checks fail; what matters is the page)
const STAMP = /^\d{2}:\d{2} /, nearNow = t => { const m = /^(\d{2}):(\d{2})/.exec(t || ''); if (!m) return false; const d = new Date(), a = d.getHours() * 60 + d.getMinutes(), b = +m[1] * 60 + +m[2]; return Math.abs(a - b) <= 3 || Math.abs(a - b) >= 1437 };
// the clock of the emulator and of this runner can differ: the page's own now
const pageNow = async () => ev(`const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')`);
const stamped = (t, now) => { const m = /^(\d{2}):(\d{2}) /.exec(t || ''); if (!m) return false; const [h, n] = now.split(':').map(Number), a = h * 60 + n, b = +m[1] * 60 + +m[2]; return Math.abs(a - b) <= 3 || Math.abs(a - b) >= 1437 };
// a timeline section in today's entry, the cursor at the end of its line, put there by a tap
await ev(`const v=J.view,D=v.state.doc,t=D.toString(),d=new Date(),day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),i=t.indexOf('## '+day);if(i<0)return 0;let j=t.indexOf('\\n## ',i+3);if(j<0)j=t.length;v.dispatch({changes:{from:j,insert:'\\n### {b} \\u25F7 Day log\\n09:40 Made-up coffee\\n### {g} Health & gym\\nMade-up squats.'}});return 1`); await sleep(1500);
await lstep('tap into it', async () => { const p = await place('09:40 Made-up coffee', 20); await tap(p.x + 4, p.y, 1500); const s = await line(); ok(s.t === '09:40 Made-up coffee' && s.atEnd, 'the cursor at the end of the timeline section\'s line', s); shot('log-start') });
// 1. Enter, then words: the time goes in front of the line, once
await lstep('enter and words', async () => { const now = await pageNow(); await keys('\n'); await keys('walked home ', 110); await sleep(1500); const s = await line(); ok(stamped(s.t, now) && /^\d{2}:\d{2} walked home ?$/i.test(s.t), 'Enter and two words: the time at the front, the words as typed', { ...s, now }); ok(s.atEnd, 'the cursor after the last word', s); await seen('log words'); shot('log-words') });
await lstep('more words', async () => { await keys('then lunch', 110); await sleep(1500); const s = await line(); ok(/^\d{2}:\d{2} walked home then lunch$/i.test(s.t), 'more words on the same line: still one time', s); ok(s.atEnd, 'the cursor after them', s); await seen('log more') });
// 2. a word the keyboard corrects
await lstep('corrected', async () => { const now = await pageNow(); await keys('\n'); await keys('teh ', 110); await keys('dog ', 110); await sleep(1500); const s = await line(); ok(stamped(s.t, now) && /^\d{2}:\d{2} (the|teh) dog ?$/i.test(s.t), 'a corrected word on a new line: the time, then the words', { ...s, now }); ok(s.atEnd, 'the cursor after them', s); await seen('log corrected'); shot('log-corrected') });
// 3. a word glided over the keys
await lstep('glide', async () => { const now = await pageNow(); await keys('\n'); const pts = [...'hello'].map(c => { const [x, y] = KEY(c); return [Math.round(x * SW), Math.round(SH - y * den)] }); const mv = []; for (let i = 0; i < pts.length - 1; i++) mv.push(`input swipe ${pts[i][0]} ${pts[i][1]} ${pts[i + 1][0]} ${pts[i + 1][1]} 120`);
  adb(`shell "input motionevent DOWN ${pts[0][0]} ${pts[0][1]}; ${pts.map(p => `input motionevent MOVE ${p[0]} ${p[1]}`).join('; ')}; input motionevent UP ${pts[pts.length - 1][0]} ${pts[pts.length - 1][1]}"`); await sleep(2200); const s = await line(); log({ check: 'glided', ...s }); ok(s.t.trim() === '' || (stamped(s.t, now) && s.t.length > 6), 'a glided word: the time in front (or nothing typed)', { ...s, now }); ok(s.atEnd, 'the cursor after it', s); await seen('log glide') });
// 4. a word picked over the keyboard
await lstep('suggestion', async () => { const now = await pageNow(); await keys('\n'); await keys('tho', 110); await STRIP(.5); await sleep(1500); const s = await line(); ok(stamped(s.t, now) && s.t.length > 7, 'a word picked over the keyboard: the time in front', { ...s, now }); ok(s.atEnd, 'the cursor after it', s); await seen('log suggestion'); shot('log-suggestion') });
// 5. Backspace back to the time, and letters again: the time stays one
await lstep('backspace', async () => { await keys('\b\b\b', 140); await sleep(600); await keys('ab', 110); await sleep(1500); const s = await line(); ok(/^\d{2}:\d{2} \S/.test(s.t) && !/^\d{2}:\d{2} \d{2}:\d{2}/.test(s.t), 'Backspaces, then letters: one time only', s); ok(s.atEnd, 'the cursor after the letters', s) });
// 6. a section that is not a timeline: no time
await lstep('other section', async () => { const p = await place('Made-up squats.', 15); await tap(p.x + 4, p.y, 1500); await keys('\n'); await keys('plank ', 110); await sleep(1500); const s = await line(); ok(/^plank ?$/i.test(s.t), 'a new line in a colour section: no time', s) });
// the whole section as written
log({ check: 'section', text: await ev(`const t=J.view.state.doc.toString(),i=t.indexOf('\\u25F7 Day log');return t.slice(i,t.indexOf('### {g}',i))`) });
// 7. quick typing in a new line
// 7a. the same quick typing with a few words in front, so that in one of them the last word wraps onto a new row: in a plain
// colour section (every build) and in a timeline section
const quickAt = async (k, find, add, pre) => { const p = await place(find, add); await tap(p.x + 4, p.y, 1500); const a = await S(); await keys('\n'); await keys(pre + 'the quick brown fox jumps over the lazy dog', 0); await sleep(2500); const s = await S(), L = await line(); ok(s.at && s.at[1] > 60, k + ': the writing did not jump to the top (cursor ' + (a.at && a.at[1]) + ' -> ' + (s.at && s.at[1]) + ', page ' + a.top + ' -> ' + s.top + ')', { at: s.at, top: s.top, t: L.t }); await edlog(k) };
for (const pre of ['hello you ', 'hello youu ', 'hello youuu ']) await step('quick plain ' + pre.length, async () => { await quickAt('quick plain ' + pre.length, 'Made-up squats.', 15, pre) });
for (const pre of ['', 'a ', 'ab ']) await lstep('quick log ' + pre.length, async () => { await quickAt('quick log ' + pre.length, '09:40 Made-up coffee', 20, pre) });
await lstep('quick', async () => { const p = await place('09:40 Made-up coffee', 20); await tap(p.x + 4, p.y, 1500); const now = await pageNow(); await keys('\n'); await keys('the quick brown fox jumps over the lazy dog', 0); await sleep(2000); const s = await line(); ok(stamped(s.t, now) && /the quick brown fox jumps over the lazy dog$/i.test(s.t), 'typed quickly on a new line: the time, then every letter', { ...s, now }); ok(s.atEnd, 'the cursor after the last letter', s); { const z = await S(); ok(z.at && z.at[1] > 60, 'log quick: the writing did not jump to the top (cursor at ' + (z.at && z.at[1]) + ')', { at: z.at, top: z.top }) } await seen('log quick'); shot('log-quick') });
// 8. a long line typed word by word until it wraps onto a second and third row: the writing must not jump (the cursor moves down
// a row at each wrap, never up), in a plain colour section and, where the build has them, in a timeline section
const wrapIn = async (k, find, add) => { const p = await place(find, add); await tap(p.x + 4, p.y, 1500); await keys('\n'); await sleep(400); const ys = [];
  for (const w of 'the quick brown fox jumps over the lazy dog and then some more made-up words to wrap it twice over'.split(' ')) { await keys(w + ' ', 90); await sleep(350); const s = await S(); ys.push([s.at && s.at[1], s.top, s.col]) }
  await sleep(1500); const s = await S(), L = await line(); ys.push([s.at && s.at[1], s.top, s.col]);
  let up = 0; for (let i = 1; i < ys.length; i++) up = Math.max(up, (ys[i - 1][0] ?? 0) - (ys[i][0] ?? 0));
  ok(up <= 12, k + ': the writing does not jump as the line wraps (largest move up ' + up + ' px)', { ys, t: L.t.slice(-40) }); await seen(k); shot(k.replace(/ /g, '-')) };
await step('wrap plain', async () => { await wrapIn('wrap plain', 'Made-up squats.', 15) });
if (hasLog) await step('wrap log', async () => { await wrapIn('wrap log', '09:40 Made-up coffee', 20) });
// 9. a long line typed quickly (the keys sent as fast as the emulator takes them), so it wraps while keys are still coming
const fastIn = async (k, find, add) => { const p = await place(find, add); await tap(p.x + 4, p.y, 1500); await keys('\n'); await sleep(600); const a = await S();
  await keys('the quick brown fox jumps over the lazy dog and then some more made up words', 0); await sleep(2500); const b = await S(), L = await line();
  const rows = Math.round(((b.at && b.at[1]) - (a.at && a.at[1])) / 24);
  ok(b.at && a.at && b.at[1] >= a.at[1] - 12 && Math.abs(b.top - a.top) < 30, k + ': the writing stays put as a quickly typed line wraps (cursor ' + (a.at && a.at[1]) + ' -> ' + (b.at && b.at[1]) + ', page ' + a.top + ' -> ' + b.top + ')', { a: [a.at, a.top], b: [b.at, b.top], rows, t: L.t.slice(-30) }); await seen(k); shot(k.replace(/ /g, '-')) };
await step('fast plain', async () => { await fastIn('fast plain', 'Made-up squats.', 15) });
if (hasLog) await step('fast log', async () => { await fastIn('fast log', '09:40 Made-up coffee', 20) });
log({ check: 'page errors', e: await ev('return __er') }); log({ check: 'total', good, bad }); ws.close(); process.exit(0);
