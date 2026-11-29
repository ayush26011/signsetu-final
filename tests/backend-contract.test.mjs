import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { DetectionApi } from '../src/detection/api.js';

test('frontend API accepts actual Stage E/F Flask test-client contract and one stable event', async () => {
  const trace = JSON.parse(execFileSync('python3', ['-B', new URL('backend_contract.py', import.meta.url).pathname], { encoding: 'utf8', timeout: 120000 }));
  const queue = [...trace];
  const api = new DetectionApi({ fetchImpl: async (path, options) => {
    const actual = queue.shift();
    assert.equal(path, actual.path); assert.equal(options.method, actual.method);
    if (path !== '/health' && path !== '/sessions') assert.ok(options.headers['X-SignSetu-Session']);
    return { ok: actual.status < 400, status: actual.status, json: async () => actual.body };
  } });
  await api.health(); const session = await api.create(); await api.inspect(session);
  const events = [];
  for (let i = 0; i < 5; i++) events.push((await api.predict(session, new Blob(['transport fixture'], { type: 'image/jpeg' }))).recognition);
  assert.deepEqual(events.map(x => x.state), ['OBSERVING','OBSERVING','STABLE','ACCEPTED','COOLDOWN']);
  assert.deepEqual(events.filter(x => x.accepted_label).map(x => x.accepted_label), ['hello']);
  assert.equal(await api.sentence(session), 'hello'); await api.clear(session);
  assert.equal(await api.sentence(session), ''); await api.remove(session); assert.equal(queue.length, 0);
});
