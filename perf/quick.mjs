// The quick opening on an Android emulator: one look at the page over its debugging connection (perf/quick.sh calls it after
// each step). Prints one JSON line.   node quick.mjs <package> <label> [words to find]
import { createRequire } from 'module'; import { execSync } from 'child_process';
const require = createRequire(process.cwd() + '/'); const WebSocket = require('ws');
const [PKG, LABEL, ...WORDS] = process.argv.slice(2);
const sh = c => execSync(c, { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
const sleep = ms => new Promise(r => setTimeout(r, ms));
let out = { check: LABEL };
try {
  const pid = sh(`adb shell pidof ${PKG}`).trim(); sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
  const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
  const t = list.find(p => p.type === 'page' && /journal/.test(p.url)) || list.find(p => p.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 64 * 1024 * 1024 }); await new Promise((ok, bad) => { ws.on('open', ok); ws.on('error', bad) });
  let id = 0; const wait = new Map(); ws.on('message', m => { const d = JSON.parse(m); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id) } });
  const send = (method, params) => new Promise(ok => { const i = ++id; wait.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })); setTimeout(() => { if (wait.has(i)) { wait.delete(i); ok({}) } }, 15000) });
  const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${e}})()`, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : null };
  for (let i = 0; i < 30 && (await ev("return typeof J!=='undefined'&&!!(J.booted&&J.view)")) !== true; i++) await sleep(500);
  const words = JSON.stringify(WORDS);
  out = { ...out, ...(await ev(`const v=J.view,D=v.state.doc.toString(),s=v.state.selection.main,W=${words};
    const found=W.map(w=>{let n=0,i=-1;while((i=D.indexOf(w,i+1))>=0)n++;const at=D.indexOf(w);return {w,n,at,around:at>=0?D.slice(Math.max(0,at-50),at+w.length+30):null}});
    return {booted:!!J.booted,head:s.head,focus:v.hasFocus,ih:innerHeight,docLen:D.length,lineAtHead:D.slice(D.lastIndexOf('\\n',s.head-1)+1,s.head).slice(-60),found}`)) };
  ws.close();
} catch (e) { out.error = String(e) }
console.log(JSON.stringify(out)); process.exit(0);
