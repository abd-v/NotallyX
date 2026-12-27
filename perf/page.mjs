// Inside the app's WebView, over its debugging connection (forwarded to port 9222), with plain CDP: how long a key's work
// takes in the page (30 letters typed as changes to the journal), how long from a key to the next drawn frame, a cursor
// move's work, and the page's own load timings.
import { createRequire } from 'module';
const require = createRequire(process.cwd() + '/'); const WebSocket = require('ws');
const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const t = list.find(p => p.type === 'page' && /journal/.test(p.url)) || list.find(p => p.type === 'page');
if (!t) { console.log('no page', JSON.stringify(list)); process.exit(1) }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, bad) => { ws.on('open', ok); ws.on('error', bad) });
let id = 0; const wait = new Map();
ws.on('message', m => { const d = JSON.parse(m); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id) } });
const send = (method, params) => new Promise(ok => { const i = ++id; wait.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })) });
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : r };
const r = await ev(`(async () => {
  const nav = performance.getEntriesByType('navigation')[0] || {}, paint = performance.getEntriesByType('paint').map(p => [p.name, Math.round(p.startTime)]);
  const v = J.view, out = [], mv = [], fr = []; v.focus();
  const key = () => v.dispatch({ changes: { from: v.state.selection.main.head, insert: 'x' }, selection: { anchor: v.state.selection.main.head + 1 }, userEvent: 'input.type' });
  for (let i = 0; i < 30; i++) { const a = performance.now(); key(); out.push(performance.now() - a) }
  for (let i = 0; i < 20; i++) { await new Promise(r => setTimeout(r, 60)); const a = performance.now(); key(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); fr.push(performance.now() - a) }
  for (let i = 0; i < 30; i++) { const a = performance.now(), h = v.state.selection.main.head; v.dispatch({ selection: { anchor: Math.max(0, h - 1 - (i % 5)) } }); mv.push(performance.now() - a) }
  // how long the page waits when it saves the whole journal (1.17.0 answers at once and writes on the phone's own thread)
  const sv = []; for (let i = 0; i < 6; i++) { const t = v.state.doc.toString(); const a = performance.now(); try { await J.host.save(t) } catch (x) { } sv.push(performance.now() - a); await new Promise(r => setTimeout(r, 400)) }
  const timings = J.host.timingsList ? J.host.timingsList() : null;
  const s = a => a.sort((x, y) => x - y), q = (a, p) => +s(a)[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1);
  return { docKB: Math.round(v.state.doc.length / 1024), keyWorkMedian: q(out, .5), keyWorkP90: q(out, .9), keyToSecondFrameMedian: q(fr, .5), keyToSecondFrameP90: q(fr, .9),
    moveWorkMedian: q(mv, .5), saveWaitMedian: q(sv, .5), saveWaitMax: q(sv, 1), timings, domContentLoaded: Math.round(nav.domContentLoadedEventEnd || 0), load: Math.round(nav.loadEventEnd || 0), paint, ua: navigator.userAgent };
})()`);
console.log(JSON.stringify(r));
ws.close(); process.exit(0);
