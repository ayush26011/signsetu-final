import test from 'node:test';
import assert from 'node:assert/strict';
import { DetectionController } from '../src/detection/controller.js';


test('stop keeps the last synchronized sentence and invalidates pending acceptance', async () => {
  let resolve;
  const pending = new Promise(r => { resolve = r; });
  const spoken = [], removed = [];
  const controller = new DetectionController({
    api: {predict:()=>pending,remove:async s=>removed.push(s),sentence:async()=> 'hello ok'},
    video:{srcObject:{}},canvas:{},speak:label=>spoken.push(label),setTimer:()=>0,clearTimer:()=>{},
  });
  controller.abort=new AbortController();controller.session='test-session';controller.state.running=true;
  controller.state.sentence='hello';controller.capture=async()=>new Blob(['fixture']);
  const frame=controller.tick(0);await new Promise(r=>setImmediate(r));
  controller.stop();
  resolve({status:'RECOGNIZED',label:'ok',confidence:.9,recognition:{state:'ACCEPTED',event_id:2,accepted_label:'ok'}});
  await frame;
  assert.equal(controller.state.sentence,'hello');assert.deepEqual(spoken,[]);
  assert.deepEqual(removed,['test-session']);assert.equal(controller.state.running,false);
});
