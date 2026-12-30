// Runs a piece of JavaScript in the journal page on the emulator over its debugging connection and prints the answer.
//   node ev.mjs <package> "<js returning a value>"
import { createRequire } from 'module'; import { execSync } from 'child_process';
const require = createRequire(process.cwd() + '/'); const WebSocket = require('ws');
const [PKG, JS] = process.argv.slice(2);
const sh = c => execSync(c, { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
const sleep = ms => new Promise(r => setTimeout(r, ms));
let out;
try {
  const pid = sh(`adb shell pidof ${PKG}`).trim(); sh(`adb forward tcp:9223 localabstract:webview_devtools_remote_${pid}`);
  const list = await (await fetch('http://127.0.0.1:9223/json/list')).json();
  const t = list.find(p => p.type === 'page' && /journal/.test(p.url)) || list.find(p => p.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl, { perMessageDeflate: false }); await new Promise((ok, bad) => { ws.on('open', ok); ws.on('error', bad) });
  let id = 0; const wait = new Map(); ws.on('message', m => { const d = JSON.parse(m); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id) } });
  const send = (method, params) => new Promise(ok => { const i = ++id; wait.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })); setTimeout(() => { if (wait.has(i)) { wait.delete(i); ok({}) } }, 15000) });
  const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${e}})()`, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : (r.result && r.result.exceptionDetails ? 'error: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300) : null) };
  for (let i = 0; i < 30 && (await ev("return typeof J!=='undefined'&&!!(J.booted&&J.view)")) !== true; i++) await sleep(500);
  out = await ev(JS); ws.close();
} catch (e) { out = 'error: ' + e }
console.log(typeof out === 'string' ? out : JSON.stringify(out)); process.exit(0);
