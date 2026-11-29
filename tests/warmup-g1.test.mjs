import test from 'node:test';
import assert from 'node:assert/strict';
import { DetectionApi } from '../src/detection/api.js';
import { DetectionController } from '../src/detection/controller.js';

const result = {status:'NO_HAND',confidence:0,label:null,prediction:'No Hand',recognition:{state:'IDLE',event_id:0,accepted_label:null}};
const blob = new Blob(['software fixture'],{type:'image/jpeg'});
test('first prediction has bounded longer timeout; normal prediction still times out',async()=>{
  const api=new DetectionApi({timeoutMs:10,initialPredictionTimeoutMs:100,fetchImpl:(_url,{signal})=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>resolve({ok:true,json:async()=>result}),35);
    signal.addEventListener('abort',()=>{clearTimeout(timer);reject(new Error('aborted'));},{once:true});
  })});
  assert.equal((await api.predict('test',blob,undefined,{warmup:true})).status,'NO_HAND');
  await assert.rejects(api.predict('test',blob),e=>e.code==='TIMEOUT');
});
test('warm-up also times out rather than waiting indefinitely',async()=>{
  const api=new DetectionApi({initialPredictionTimeoutMs:10,fetchImpl:(_url,{signal})=>new Promise((_resolve,reject)=>{
    signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true});
  })});
  await assert.rejects(api.predict('test',blob,undefined,{warmup:true}),e=>e.code==='TIMEOUT');
});
test('controller requests warm-up once, then uses normal requests',async()=>{
  const options=[];
  const controller=new DetectionController({api:{predict:async(_s,_b,_signal,opt)=>{options.push(opt);return result;},remove:async()=>{}},
    video:{srcObject:null},canvas:{},setTimer:()=>0,clearTimer:()=>{}});
  controller.state.running=true;controller.session='test';controller.abort=new AbortController();controller.capture=async()=>blob;
  await controller.tick(0);await controller.tick(0);
  assert.deepEqual(options,[{warmup:true},{warmup:false}]);controller.dispose();
});
