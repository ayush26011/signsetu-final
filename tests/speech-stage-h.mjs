// Real React in headless Chrome, software camera and intercepted API only.
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const output = new URL('../reports/stage-h-v1/', import.meta.url);
const profile = await mkdtemp(join(tmpdir(), 'signsetu-stage-h-native-chrome-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
let socket;
const results = [];
const resources=[];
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
  await call('Page.navigate',{url:'http://localhost:5175/detection'});
  async function evaluate(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
  let point;
  for(let i=0;i<100;i++){point=await evaluate(`(()=>{const h=document.querySelector('.detection-page h2');if(!h)return null;const r=h.getBoundingClientRect();return {x:r.x+20,y:r.y+10};})()`);if(point)break;await new Promise(r=>setTimeout(r,100));}
  assert.ok(point);
  await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
  const activation=await evaluate(`({active:navigator.userActivation.isActive,previouslyActive:navigator.userActivation.hasBeenActive})`);
  const speech=await evaluate(`new Promise(resolve=>{const events=[];const u=new SpeechSynthesisUtterance('hello');u.lang='en-US';const timer=setTimeout(()=>{speechSynthesis.cancel();resolve({events,timeout:true});},10000);u.onstart=()=>events.push('start');u.onend=()=>{clearTimeout(timer);resolve({events:[...events,'end'],voices:speechSynthesis.getVoices().length});};u.onerror=e=>{clearTimeout(timer);resolve({events,error:e.error});};speechSynthesis.speak(u);})`);
  const report={activation,speech,camera_opened:false,diagnostic_utterance:'hello',recognized_gesture:false,human_audibility_confirmed:false};
  await writeFile(new URL('native-speech.json',output),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{socket?.close();chrome.kill();chrome.stderr.destroy();chrome.unref();}
