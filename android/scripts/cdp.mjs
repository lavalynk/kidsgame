// Tiny helper for the Android smoke test: runs JavaScript inside the app's web page
// through the WebView's debugging port (only test builds have one).
//   node cdp.mjs eval "<js expression>"     prints the result as JSON
//   node cdp.mjs errors <seconds>            reloads the page and prints errors seen meanwhile
const PORT = process.env.CDP_PORT || 9222;
const [, , cmd, arg] = process.argv;

async function page() {
  for (let i = 0; i < 20; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const p = list.find(t => t.type === 'page' && /^https:\/\/localhost/.test(t.url)) || list.find(t => t.type === 'page');
      if (p) return p;
    } catch (e) { /* not ready */ }
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error('no page on the debugging port');
}

const p = await page();
const ws = new WebSocket(p.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0;
const waiting = new Map();
const events = [];
ws.onmessage = m => {
  const d = JSON.parse(m.data);
  if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } else if (d.method) events.push(d);
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

if (cmd === 'eval') {
  const r = await send('Runtime.evaluate', { expression: arg, returnByValue: true, awaitPromise: true });
  console.log(JSON.stringify(r.result?.result?.value ?? r.result?.exceptionDetails?.text ?? null));
} else if (cmd === 'errors') {
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Page.reload', { ignoreCache: true });
  await new Promise(r => setTimeout(r, (Number(arg) || 10) * 1000));
  const errs = [];
  for (const e of events) {
    if (e.method === 'Runtime.exceptionThrown') errs.push('exception: ' + (e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text).split('\n')[0]);
    if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') errs.push('console.error: ' + e.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 200));
    if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') errs.push('log: ' + e.params.entry.text.slice(0, 160) + (e.params.entry.url ? ' (' + e.params.entry.url + ')' : ''));
  }
  console.log(JSON.stringify(errs));
}
ws.close();
process.exit(0);
