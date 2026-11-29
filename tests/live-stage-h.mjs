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
  await call('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__live = { requests:[], errors:[], cameraCalls:[], tracks:[], drawMs:[], encodeMs:[] };
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(...args){const t=performance.now();const value=draw.apply(this,args);if(args[0] instanceof HTMLVideoElement)__live.drawMs.push(performance.now()-t);return value;};
    const encode=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(callback,...args){const t=performance.now();return encode.call(this,blob=>{__live.encodeMs.push(performance.now()-t);callback(blob);},...args);};
    const fetchOriginal=window.fetch.bind(window);
    window.fetch=async (url,options={})=>{
      const u=new URL(url,location.href);
      if(u.port!=='5002')return fetchOriginal(url,options);
      const entry={path:u.pathname,method:options.method||'GET',started:performance.now()};
      __live.requests.push(entry);
      try{const res=await fetchOriginal(url,options);entry.http=res.status;entry.ms=performance.now()-entry.started;
        try{entry.body=await res.clone().json();}catch{} return res;
      }catch(e){entry.error=e.name+': '+e.message;throw e;}
    };
    window.addEventListener('error',e=>__live.errors.push(e.message));
    if(navigator.mediaDevices?.getUserMedia){
      const native=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async constraints=>{
        __live.cameraCalls.push(constraints);
        try{const stream=await native(constraints);__live.tracks.push(...stream.getTracks());return stream;}
        catch(e){__live.cameraError=e.name+': '+e.message;throw e;}
      };
    }
  ` });
  async function evaluate(expression) {
    const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  }
  async function wait(expression,timeout=15000){
    const end=Date.now()+timeout;
    while(Date.now()<end){if(await evaluate(expression))return true;await new Promise(r=>setTimeout(r,100));}
    return false;
  }
  const click=label=>evaluate(`document.querySelector('button[aria-label="${label}"]').click()`);
  await call('Page.navigate',{url:'http://localhost:5175/detection'});
  assert.ok(await wait(`!!document.querySelector('button[aria-label="Start camera"]')`));
  const environment=await evaluate(`({secure:isSecureContext,mediaDevices:!!navigator.mediaDevices,getUserMedia:typeof navigator.mediaDevices?.getUserMedia,origin:location.origin,visibility:document.visibilityState})`);
  // Authorized camera test: browser-level grant, actual device and OS permission remain native.
  await command('Browser.grantPermissions',{origin:'http://localhost:5175',permissions:['videoCapture']});
  resources.push({phase:'before_native',ps:execFileSync('ps',['-p','61709,27581','-o','pid,pcpu,rss,etime,command'],{encoding:'utf8'})});
  await click('Start camera');
  await wait(`__live.cameraError || (__live.requests.filter(r=>r.path==='/predict'&&r.http===200).length>=20) || !!document.querySelector('[role="alert"]')`,30000);
  const physical=await evaluate(`({drawMs:__live.drawMs,encodeMs:__live.encodeMs,cameraCalls:__live.cameraCalls,error:__live.cameraError||null,preview:{readyState:document.querySelector('video').readyState,width:document.querySelector('video').videoWidth,height:document.querySelector('video').videoHeight,hasStream:!!document.querySelector('video').srcObject},ui:document.querySelector('[role="alert"],[role="status"]')?.textContent,requests:__live.requests,errors:__live.errors})`);
  if(await evaluate(`!!document.querySelector('button[aria-label="Stop camera"]')`))await click('Stop camera');
  await wait(`__live.tracks.every(t=>t.readyState==='ended')`);
  resources.push({phase:'after_native_stop',ps:execFileSync('ps',['-p','61709,27581','-o','pid,pcpu,rss,etime,command'],{encoding:'utf8'})});
  physical.tracksReleased=await evaluate(`__live.tracks.every(t=>t.readyState==='ended')`);
  await wait(`__live.requests.some(r=>r.method==='DELETE'&&r.http===200)`);
  // If native device is unavailable, separately test genuine HTTP/ML using a software blank camera.
  // API responses are NEVER mocked. No fake accepted sign is injected.
  await evaluate(`__live.requests=[];__live.errors=[];__live.tracks=[];
    navigator.mediaDevices.getUserMedia=async()=>{
      const c=document.createElement('canvas');c.width=640;c.height=480;const ctx=c.getContext('2d');
      const paint=()=>{ctx.fillStyle='#777';ctx.fillRect(0,0,640,480);};paint();
      const stream=c.captureStream(10);const timer=setInterval(paint,100);
      stream.getTracks().forEach(t=>{__live.tracks.push(t);const stop=t.stop.bind(t);t.stop=()=>{clearInterval(timer);stop();};});return stream;
    };`);
  await click('Start camera');
  assert.ok(await wait(`__live.requests.filter(r=>r.path==='/predict'&&r.http===200).length>=6`,20000),'Real frame-upload API must succeed');
  const software=await evaluate(`({preview:{readyState:document.querySelector('video').readyState,width:document.querySelector('video').videoWidth,height:document.querySelector('video').videoHeight},requests:__live.requests,errors:__live.errors,ui:document.querySelector('[role="status"]')?.textContent})`);
  await click('Clear sentence');
  assert.ok(await wait(`__live.requests.filter(r=>r.path==='/sessions'&&r.http===201).length===2 && __live.requests.some(r=>r.path==='/clear'&&r.http===200)`));
  await click('Stop camera');
  assert.ok(await wait(`__live.requests.filter(r=>r.method==='DELETE'&&r.http===200).length>=2`));
  software.cleanup=await evaluate(`({tracksReleased:__live.tracks.every(t=>t.readyState==='ended'),requests:__live.requests.filter(r=>r.path!=='/predict'),stopped:!!document.querySelector('button[aria-label="Start camera"]')})`);
  await click('Start camera');
  assert.ok(await wait(`document.querySelector('video').srcObject!==null && __live.requests.filter(r=>r.path==='/predict'&&r.http===200).length>=8`));
  await call('Network.enable');
  await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  const offlineStopped=await wait(`!!document.querySelector('[role="alert"]') && __live.tracks.every(t=>t.readyState==='ended')`);
  await call('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  const oldSessions=await evaluate(`__live.requests.filter(r=>r.path==='/sessions'&&r.body?.session_id).map(r=>r.body.session_id)`);
  // Delete only test-created orphan sessions after reconnect; production users are unaffected.
  for(const id of oldSessions)await evaluate(`fetch('http://localhost:5002/sessions/current',{method:'DELETE',headers:{'X-SignSetu-Session':${JSON.stringify(id)}}}).then(r=>r.status)`);
  await click('Start camera');
  const recovered=await wait(`document.querySelector('video').srcObject!==null && !document.querySelector('[role="alert"]')`);
  await click('Stop camera');
  await wait(`__live.tracks.every(t=>t.readyState==='ended')`);
  const recovery={offlineStopped,recovered,tracksReleased:await evaluate(`__live.tracks.every(t=>t.readyState==='ended')`)};
  // Exercise native speech API independently; this is a diagnostic utterance, not a model event.
  const speech=await evaluate(`new Promise(resolve=>{
    if(!window.speechSynthesis){resolve({supported:false});return;}
    const events=[];const u=new SpeechSynthesisUtterance('hello');u.lang='en-US';
    const timer=setTimeout(()=>{speechSynthesis.cancel();resolve({supported:true,events,timeout:true,voices:speechSynthesis.getVoices().length});},5000);
    u.onstart=()=>events.push('start');u.onend=()=>{clearTimeout(timer);resolve({supported:true,events:[...events,'end'],voices:speechSynthesis.getVoices().length});};
    u.onerror=e=>{clearTimeout(timer);resolve({supported:true,events,error:e.error,voices:speechSynthesis.getVoices().length});};speechSynthesis.speak(u);
  })`);
  const report={recovery,speech,resources,environment,physical,software_camera_real_backend:software,api_mocked:false,frames_saved:false,permission_prompt:'Browser-level camera grant used for automation; OS/device access was not bypassed',accepted_real_sign_verified:false,ground_truth:'Unsupervised observations; no known sign demonstrated or independently labeled',observed_acceptance_count:physical.requests.filter(r=>r.body?.recognition?.accepted_label).length};
  await writeFile(new URL('live-browser.json',output),JSON.stringify(report,null,2));
  console.log(JSON.stringify({environment,physical_error:physical.error,physical_preview:physical.preview,physical_ui:physical.ui,real_uploads:software.requests.filter(r=>r.path==='/predict').map(r=>({http:r.http,status:r.body?.status,state:r.body?.recognition?.state,ms:r.ms})),cleanup:software.cleanup.tracksReleased,accepted_real_sign_verified:report.accepted_real_sign_verified},null,2));
} finally {
  socket?.close();chrome.kill();chrome.stderr.destroy();chrome.unref();
}
