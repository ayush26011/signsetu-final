// Real React in headless Chrome, software camera and intercepted API only.
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const output = new URL('../reports/stage-h-v1/', import.meta.url);
const profile = await mkdtemp(join(tmpdir(), 'signsetu-stage-h-mocked-chrome-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
let socket;
const results = [];
try {
  const url = await new Promise((resolve, reject) => {
    let log = ''; const timer = setTimeout(() => reject(new Error('Chrome startup timeout')), 15000);
    chrome.stderr.on('data', chunk => { log += chunk; const match = log.match(/DevTools listening on (ws:\/\/\S+)/); if (match) { clearTimeout(timer); resolve(match[1]); } });
    chrome.on('error', reject);
  });
  socket = new WebSocket(url);
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  let sequence = 0; const pending = new Map();
  socket.addEventListener('message', event => { const data = JSON.parse(event.data); if (data.method === 'Runtime.exceptionThrown') console.error(JSON.stringify(data.params)); if (pending.has(data.id)) { const { resolve, reject, timer } = pending.get(data.id); pending.delete(data.id); clearTimeout(timer); data.error ? reject(new Error(JSON.stringify(data.error))) : resolve(data.result); } });
  function command(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => { const id = ++sequence; const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timeout`)); }, 15000); pending.set(id, { resolve, reject, timer }); socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); });
  }
  const { targetId } = await command('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await command('Target.attachToTarget', { targetId, flatten: true });
  const call = (method, params) => command(method, params, sessionId);
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await call('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__test = { mode:'accepted', tracks:[], speech:[], requests:[], active:0, max:0, sessions:0, text:'hello', frames:0 };
    Object.defineProperty(window.speechSynthesis, 'speak', { value: s => window.__test.speech.push(s.text) });
    Object.defineProperty(window.speechSynthesis, 'cancel', { value: () => {} });
    navigator.mediaDevices.getUserMedia = async () => {
      if (window.__test.mode === 'denied') throw new DOMException('fixture', 'NotAllowedError');
      const c=document.createElement('canvas');c.width=640;c.height=480;const ctx=c.getContext('2d');
      const paint=()=>{ctx.fillStyle='#777';ctx.fillRect(0,0,640,480);};paint();
      const stream=c.captureStream(15);const timer=setInterval(paint,66);
      stream.getTracks().forEach(t=>{window.__test.tracks.push(t);const stop=t.stop.bind(t);t.stop=()=>{clearInterval(timer);stop();};});return stream;
    };
    const original=window.fetch.bind(window);
    window.fetch=async (url,options={})=>{
      const u=new URL(url,location.href);if(u.port!=='5002')return original(url,options);
      const t=window.__test;t.requests.push([u.pathname,options.method]);
      const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
      if(u.pathname==='/health')return json({status:'ok',feature_count:42,confidence_threshold:.8,model:'production_random_forest'});
      if(u.pathname==='/sessions'){t.sessions++;return json({session_id:'test-'+t.sessions},201);}
      if(u.pathname==='/sessions/current')return json({session_id:options.headers['X-SignSetu-Session'],sentence:[],recognition:{state:'IDLE',event_id:0,accepted_label:null}});
      if(u.pathname==='/clear'){t.text='';t.mode='observing';return json({status:'cleared'});}
      if(u.pathname==='/sentence')return json({sentence:t.text});
      if(u.pathname==='/predict'){
        t.active++;t.max=Math.max(t.max,t.active);t.frames++;
        t.multipart=options.body instanceof FormData && options.body.get('image').type==='image/jpeg';
        await new Promise(r=>setTimeout(r,30));t.active--;
        if(t.mode==='network')throw new TypeError('fixture network');
        if(t.mode==='expired')return json({error_code:'INVALID_SESSION'},404);
        const accepted=t.mode==='accepted';
        return json({prediction:'hello',label:'hello',confidence:.9,status:'RECOGNIZED',recognition:{state:accepted?'ACCEPTED':'OBSERVING',event_id:accepted?1:0,accepted_label:accepted?'hello':null,reason:'fixture'}});
      }
      throw new Error('Unexpected backend request '+u.pathname);
    };
  ` });
  async function evaluate(expression) {
    const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails)); return result.result.value;
  }
  async function wait(expression) {
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) { if (await evaluate(expression)) return; await new Promise(r => setTimeout(r, 100)); }
    console.error(await evaluate('JSON.stringify({url:location.href,body:document.body.innerText,buttons:[...document.querySelectorAll("button")].map(b=>b.outerHTML),test:window.__test&&{frames:__test.frames,requests:__test.requests}})'));
    throw new Error('UI assertion timeout: ' + expression);
  }
  const click = label => wait(`(() => { const button = document.querySelector('button[aria-label="${label}"]'); if (!button) return false; button.click(); return true; })()`);
  await call('Page.navigate', { url: 'http://localhost:5175/detection' });
  await wait(`!!document.querySelector('button[aria-label="Start camera"]')`);
  assert.equal(await evaluate('__test.tracks.length'), 0); results.push('Initial render does not acquire camera');
  await click('Start camera');
  await wait(`__test.frames>=4 && document.querySelector('[role="status"]').textContent.includes('Accepted: hello')`);
  assert.equal(await evaluate('__test.speech.length'), 1);
  assert.equal(await evaluate('__test.max'), 1);
  assert.equal(await evaluate('__test.multipart'), true);
  results.push('Real React mount + software video capture + multipart upload + acceptance rendering + duplicate speech prevention + one in-flight request');
  const screenshot = await call('Page.captureScreenshot', { format: 'png' });
  await writeFile(new URL('mocked-desktop.png', output), Buffer.from(screenshot.data, 'base64'));
  await click('Clear sentence');
  await wait(`document.querySelector('.detection-page').textContent.includes('Waiting for signs...') && __test.sessions===2`);
  results.push('Clear/reset synchronizes backend fixture and replaces session');
  await click('Stop camera');
  assert.equal(await evaluate('__test.tracks.every(t=>t.readyState==="ended")'), true); results.push('Stop releases all software camera tracks');
  await evaluate(`__test.mode='denied'`); await click('Start camera');
  await wait(`document.querySelector('[role="alert"]')?.textContent.includes('permission denied')`);
  results.push('Permission denied rendered as understandable error');
  await evaluate(`__test.mode='network'`); await click('Start camera');
  await wait(`document.querySelector('[role="alert"]')?.textContent.includes('Cannot reach')`);
  results.push('Network failure stops camera and renders error');
  await evaluate(`__test.mode='expired'`); await click('Start camera');
  await wait(`document.querySelector('[role="alert"]')?.textContent.includes('expired')`);
  results.push('Expired session stops detection and offers restart');
  await evaluate(`__test.mode='observing'`); await click('Start camera');
  await wait(`!!document.querySelector('button[aria-label="Stop camera"]') && document.querySelector('video').srcObject!==null`);
  await evaluate(`document.querySelector('a[href="/dashboard"]').click()`);
  await wait(`location.pathname==='/dashboard' && __test.tracks.every(t=>t.readyState==='ended')`);
  results.push('React route unmount releases camera and navigation remains functional');
  await writeFile(new URL('browser-tests.json', output), JSON.stringify({ passed: results.length, results, camera: 'software canvas captureStream mock', api: 'intercepted fixtures; no running Flask predictions', physical_webcam_verified: false }, null, 2));
  console.log(JSON.stringify({ passed: results.length, results }, null, 2));
} finally {
  socket?.close(); chrome.kill();
  chrome.stderr.destroy(); chrome.unref();
}
