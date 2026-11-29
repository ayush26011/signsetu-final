// Real React in headless Chrome, software camera and intercepted API only.
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const output = new URL('../reports/stage-h1-v1/', import.meta.url);
const profile = await mkdtemp(join(tmpdir(), 'signsetu-stage-h1-diagnostic-'));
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
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.__diag={frames:[],tracks:[],errors:[]};
    const native=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=async args=>{const stream=await native(args);__diag.tracks.push(...stream.getTracks());await new Promise(r=>setTimeout(r,2500));return stream;};
    const toBlob=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(callback,...args){
      const width=this.width,height=this.height;const rgba=this.getContext('2d').getImageData(0,0,width,height).data;
      const rgb=new Uint8Array(width*height*3);for(let i=0,j=0;i<rgba.length;i+=4){rgb[j++]=rgba[i];rgb[j++]=rgba[i+1];rgb[j++]=rgba[i+2];}
      const png=this.toDataURL('image/png').split(',')[1];
      const rawHash=crypto.subtle.digest('SHA-256',rgb).then(b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join(''));
      return toBlob.call(this,blob=>{__diag.pendingMetadata={png,rawHash,width,height};callback(blob);},...args);
    };
    const fetchOriginal=fetch.bind(window);
    window.fetch=async (url,options={})=>{
      const path=new URL(url,location.href).pathname;
      if(path!=='/predict')return fetchOriginal(url,options);
      // Only three diagnostic frames. The controller is stopped before a fourth upload.
      if(__diag.frames.length>=3)return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('Cancelled','AbortError')),{once:true}));
      const blob=options.body.get('image');const meta=__diag.pendingMetadata;const buffer=await blob.arrayBuffer();
      const jpeg=btoa(Array.from(new Uint8Array(buffer),b=>String.fromCharCode(b)).join(''));
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),b=>b.toString(16).padStart(2,'0')).join('');
      const record={index:__diag.frames.length,jpeg,png:meta.png,jpeg_sha256:hash,raw_rgb_sha256:await meta.rawHash,metadata:{exposure_settle_wait_ms:2500,width:meta.width,height:meta.height,mime:blob.type,channels:4,canvas_order:'RGBA',preview_css_mirrored:true,canvas_mirrored:false}};
      __diag.frames.push(record);const response=await fetchOriginal(url,options);record.response={http:response.status,body:await response.clone().json()};return response;
    };
  `});
  async function evaluate(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
  async function wait(expression){for(let i=0;i<300;i++){if(await evaluate(expression))return true;await new Promise(r=>setTimeout(r,100));}return false;}
  await call('Page.navigate',{url:'http://localhost:5175/detection'});
  assert.ok(await wait(`!!document.querySelector('button[aria-label="Start camera"]')`));
  await command('Browser.grantPermissions',{origin:'http://localhost:5175',permissions:['videoCapture']});
  await evaluate(`document.querySelector('button[aria-label="Start camera"]').click()`);
  assert.ok(await wait(`__diag.frames.length===3 && __diag.frames.every(x=>x.response) || !!document.querySelector('[role="alert"]')`));
  const frames=await evaluate('__diag.frames');
  const ui=await evaluate(`document.querySelector('[role="alert"],[role="status"]')?.textContent`);
  if(await evaluate(`!!document.querySelector('button[aria-label="Stop camera"]')`))await evaluate(`document.querySelector('button[aria-label="Stop camera"]').click()`);
  assert.ok(await wait(`__diag.tracks.every(t=>t.readyState==='ended')`));
  await new Promise(r=>setTimeout(r,400));
  if(frames.length!==3)throw new Error('Diagnostic capture incomplete: '+ui);
  const metrics=JSON.parse(execFileSync('python3',['-B','tests/diagnose-frame-h1.py'],{input:JSON.stringify(frames),encoding:'utf8',timeout:120000,maxBuffer:4*1024*1024}));
  metrics.ui=ui;metrics.camera_tracks_released=true;metrics.reference='User asked to show an open hand; visual content must be checked before declaring hand present.';
  await writeFile(new URL('diagnostic-frames.json',output),JSON.stringify(metrics,null,2));
  console.log(JSON.stringify({metrics,transient_preview:'data:image/jpeg;base64,'+frames[frames.length-1].jpeg}));
}finally{socket?.close();chrome.kill();chrome.stderr.destroy();chrome.unref();}
