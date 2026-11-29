import test from 'node:test';
import assert from 'node:assert/strict';
import { DetectionApi, DetectionError, validateRecognition } from '../src/detection/api.js';
import { DetectionController } from '../src/detection/controller.js';

const response = (event = 0, label = null, state = label ? 'ACCEPTED' : 'OBSERVING') => ({
  prediction: 'hello', label: label || 'hello', confidence: .9, status: 'RECOGNIZED',
  recognition: { state, event_id: event, accepted_label: label, reason: 'fixture' },
});
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const flush = () => new Promise(resolve => setImmediate(resolve));

function fixture(overrides = {}) {
  const calls = [], speech = [], timers = new Map(); let timerId = 0, sessions = 0;
  const api = {
    health: async () => {}, create: async () => `session-${++sessions}`,
    inspect: async () => {}, remove: async id => { calls.push(['remove', id]); },
    predict: async () => response(), sentence: async () => '', clear: async () => {},
    ...overrides,
  };
  const tracks = [];
  const media = { getUserMedia: async constraints => {
    calls.push(['camera', constraints]);
    const track = { readyState: 'live', stopped: 0, stop() { this.stopped++; this.readyState = 'ended'; } };
    tracks.push(track);
    return { getTracks: () => [track], getVideoTracks: () => [track] };
  } };
  const video = { readyState: 2, videoWidth: 1280, videoHeight: 720, srcObject: null, play: async () => {} };
  const context = { drawImage: (...args) => calls.push(['draw', ...args]) };
  const canvas = { getContext: () => context, toBlob: (callback, mime, quality) => {
    calls.push(['encode', mime, quality]); callback(new Blob(['software fixture'], { type: mime }));
  } };
  const controller = new DetectionController({ api, video, canvas, mediaDevices: media,
    speak: word => speech.push(word), setTimer: fn => { const id = ++timerId; timers.set(id, fn); return id; },
    clearTimer: id => timers.delete(id), now: () => 0 });
  async function next() {
    const [id, fn] = timers.entries().next().value || [];
    assert.ok(fn, 'a frame is scheduled'); timers.delete(id); await fn();
  }
  return { api, controller, video, canvas, media, tracks, calls, speech, timers, next };
}

test('start checks health and session before browser camera; stop releases and deletes', async () => {
  const f = fixture(); await f.controller.start();
  assert.equal(f.controller.state.running, true); assert.equal(f.tracks.length, 1);
  assert.equal(f.video.srcObject.getTracks()[0], f.tracks[0]);
  f.controller.stop(); assert.equal(f.tracks[0].stopped, 1);
  assert.equal(f.video.srcObject, null); assert.equal(f.timers.size, 0);
  assert.deepEqual(f.calls.at(-1), ['remove', 'session-1']);
});

test('dispose/unmount releases resources and prevents further start', async () => {
  const f = fixture(); await f.controller.start(); f.controller.dispose(); await f.controller.start();
  assert.equal(f.tracks.length, 1); assert.equal(f.tracks[0].stopped, 1); assert.equal(f.timers.size, 0);
});

test('camera resolving after unmount is immediately released', async () => {
  const f = fixture(), pending = deferred(); f.media.getUserMedia = () => pending.promise;
  const start = f.controller.start(); await flush(); f.controller.dispose();
  const track = { stopped: 0, stop() { this.stopped++; } };
  pending.resolve({ getTracks: () => [track] }); await start;
  assert.equal(track.stopped, 1); assert.equal(f.video.srcObject, null);
});

test('late session creation after stop is deleted', async () => {
  const pending = deferred(), f = fixture({ create: () => pending.promise });
  const start = f.controller.start(); await flush(); f.controller.stop(); pending.resolve('late'); await start;
  assert.ok(f.calls.some(c => c[0] === 'remove' && c[1] === 'late')); assert.equal(f.tracks.length, 0);
});

test('old backend fails before camera acquisition', async () => {
  const f = fixture({ inspect: async () => { throw new DetectionError('Stage F unavailable'); } });
  await f.controller.start(); assert.equal(f.tracks.length, 0); assert.match(f.controller.state.error, /Stage F/);
});

test('camera permission denied and unsupported camera are explained', async () => {
  for (const name of ['NotAllowedError', 'NotFoundError', 'NotReadableError']) {
    const f = fixture(); f.media.getUserMedia = async () => { throw Object.assign(new Error(), { name }); };
    await f.controller.start(); assert.equal(f.controller.state.running, false); assert.ok(f.controller.state.error);
  }
  const f = fixture(); f.controller.mediaDevices = null; await f.controller.start();
  assert.match(f.controller.state.error, /does not support/);
});

test('camera disconnect stops detection', async () => {
  const f = fixture(); await f.controller.start(); f.tracks[0].onended();
  assert.equal(f.controller.state.running, false); assert.match(f.controller.state.error, /disconnected/);
});

test('switch releases previous camera before acquiring another', async () => {
  const f = fixture(); await f.controller.start(); await f.controller.switchCamera();
  assert.equal(f.tracks.length, 2); assert.equal(f.tracks[0].stopped, 1);
  assert.equal(f.calls.filter(c => c[0] === 'camera')[1][1].video.facingMode, 'environment'); f.controller.dispose();
});

test('bounded JPEG capture does not mirror pixels or call server camera', async () => {
  const f = fixture(); await f.controller.start(); await f.next();
  assert.equal(f.canvas.width, 640); assert.equal(f.canvas.height, 360);
  assert.deepEqual(f.calls.find(c => c[0] === 'encode'), ['encode', 'image/jpeg', .75]); f.controller.dispose();
});

test('only one frame request is scheduled while a request is pending', async () => {
  const pending = deferred(); let count = 0;
  const f = fixture({ predict: () => { count++; return pending.promise; } });
  await f.controller.start(); const tick = f.next(); await flush();
  assert.equal(count, 1); assert.equal(f.timers.size, 0);
  pending.resolve(response()); await tick; assert.equal(f.timers.size, 1); f.controller.dispose();
});

test('raw and stable predictions never append words; accepted event speaks multiword once', async () => {
  let data = response();
  const f = fixture({ predict: async () => data, sentence: async () => 'fuck off' });
  await f.controller.start(); await f.next(); assert.equal(f.controller.state.sentence, '');
  data = response(0, null, 'STABLE'); await f.next(); assert.equal(f.speech.length, 0);
  data = response(1, 'fuck off'); await f.next(); await f.next();
  assert.equal(f.controller.state.sentence, 'fuck off'); assert.deepEqual(f.speech, ['fuck off']);
  assert.equal(f.controller.state.history.length, 1); f.controller.dispose();
});

test('same sign with a new backend event ID is intentionally repeated', async () => {
  let id = 1;
  const f = fixture({ predict: async () => response(id, 'hello'), sentence: async () => id === 1 ? 'hello' : 'hello hello' });
  await f.controller.start(); await f.next(); id = 2; await f.next();
  assert.equal(f.controller.state.sentence, 'hello hello'); assert.deepEqual(f.speech, ['hello', 'hello']); f.controller.dispose();
});

test('rejected prediction and neutral reset do not speak or add text', async () => {
  const f = fixture({ predict: async () => ({ ...response(), status: 'REJECTED_CONFIDENCE', prediction: 'Uncertain', confidence: .6 }) });
  await f.controller.start(); await f.next();
  f.api.predict = async () => ({ ...response(), status: 'NO_HAND', label: null, confidence: 0, recognition: { ...response().recognition, state: 'IDLE', reason: 'NEUTRAL_RESET' } });
  await f.next(); assert.equal(f.controller.state.hand, false); assert.equal(f.speech.length, 0); f.controller.dispose();
});

test('stale response after stop cannot update sentence or speak', async () => {
  const pending = deferred(), f = fixture({ predict: () => pending.promise });
  await f.controller.start(); const tick = f.next(); await flush(); f.controller.stop();
  pending.resolve(response(1, 'hello')); await tick;
  assert.equal(f.controller.state.sentence, ''); assert.equal(f.speech.length, 0); assert.equal(f.timers.size, 0);
});

test('clear confirms backend reset and replaces session without reopening camera', async () => {
  let text = 'hello'; const f = fixture({ predict: async () => response(1, 'hello'), sentence: async () => text, clear: async () => { text = ''; } });
  await f.controller.start(); await f.next(); await f.controller.clear();
  assert.equal(f.controller.state.sentence, ''); assert.equal(f.controller.session, 'session-2');
  assert.equal(f.tracks.length, 1); assert.equal(f.tracks[0].stopped, 0); assert.equal(f.controller.state.history.length, 0); f.controller.dispose();
});

test('clear invalidates old in-flight acceptance', async () => {
  const pending = deferred(), f = fixture({ predict: () => pending.promise });
  await f.controller.start(); const tick = f.next(); await flush(); await f.controller.clear();
  pending.resolve(response(1, 'hello')); await tick;
  assert.equal(f.controller.state.sentence, ''); assert.equal(f.speech.length, 0); f.controller.dispose();
});

test('failed clear does not claim successful reset', async () => {
  const f = fixture({ clear: async () => { throw new DetectionError('Reset unavailable'); } });
  await f.controller.start(); f.controller.emit({ sentence: 'hello' }); await f.controller.clear();
  assert.equal(f.controller.state.sentence, 'hello'); assert.match(f.controller.state.error, /Reset unavailable/);
});

test('network/session failure stops safely; new start uses a fresh session', async () => {
  const f = fixture({ predict: async () => { throw new DetectionError('Session expired. Press Start.', 'SESSION'); } });
  await f.controller.start(); await f.next();
  assert.equal(f.controller.state.running, false); assert.equal(f.tracks[0].stopped, 1);
  await f.controller.start(); assert.equal(f.controller.session, 'session-2'); f.controller.dispose();
});

test('empty video and null encoding fail without upload', async () => {
  for (const mode of ['video', 'blob']) {
    let calls = 0; const f = fixture({ predict: async () => { calls++; return response(); } });
    await f.controller.start();
    if (mode === 'video') f.video.videoWidth = 0; else f.canvas.toBlob = cb => cb(null);
    await f.next(); assert.equal(calls, 0); assert.equal(f.controller.state.running, false);
  }
});

test('API uses multipart image and explicit session header, no manual Content-Type', async () => {
  let request;
  const api = new DetectionApi({ baseUrl: 'http://localhost:5002/', fetchImpl: async (url, options) => {
    request = { url, ...options }; return { ok: true, json: async () => response(1, 'hello') };
  } });
  await api.predict('session', new Blob(['x'], { type: 'image/jpeg' }));
  assert.equal(request.url, 'http://localhost:5002/predict'); assert.equal(request.method, 'POST');
  assert.deepEqual(request.headers, { 'X-SignSetu-Session': 'session' });
  assert.equal(request.body.get('image').name, 'frame.jpg'); assert.equal(request.body.get('image').type, 'image/jpeg');
});

test('API session, sentence, clear and delete contracts', async () => {
  const calls = [];
  const api = new DetectionApi({ fetchImpl: async (path, options) => {
    calls.push([path, options.method, options.headers]);
    const data = path === '/sessions' ? { session_id: 's' } : path === '/sentence' ? { sentence: 'hello hello' } :
      path === '/clear' ? { status: 'cleared' } : { session_id: 's', sentence: [], recognition: response().recognition };
    return { ok: true, json: async () => data };
  } });
  assert.equal(await api.create(), 's'); await api.inspect('s'); assert.equal(await api.sentence('s'), 'hello hello'); await api.clear('s'); await api.remove('s');
  assert.deepEqual(calls.map(c => c.slice(0, 2)), [['/sessions', 'POST'], ['/sessions/current', 'GET'], ['/sentence', 'GET'], ['/clear', 'POST'], ['/sessions/current', 'DELETE']]);
});

test('API timeout and cancellation are distinguished', async () => {
  const fetchImpl = (_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('abort')), { once: true }));
  const api = new DetectionApi({ timeoutMs: 10, fetchImpl });
  await assert.rejects(api.health(), e => e.code === 'TIMEOUT');
  const abort = new AbortController(); const pending = api.health(abort.signal); abort.abort();
  await assert.rejects(pending, e => e.name === 'AbortError');
});

test('API invalid session, network, malformed JSON and HTTP errors are understandable', async () => {
  for (const status of [400, 413, 415, 422, 500, 503]) {
    const api = new DetectionApi({ fetchImpl: async () => ({ ok: false, status, json: async () => ({ error: 'private stack' }) }) });
    await assert.rejects(api.health(), e => e instanceof DetectionError && !e.message.includes('private stack'));
  }
  const api = new DetectionApi({ fetchImpl: async () => ({ ok: false, status: 404, json: async () => ({ error_code: 'INVALID_SESSION' }) }) });
  await assert.rejects(api.sentence('bad'), e => e.code === 'SESSION');
  const bad = new DetectionApi({ fetchImpl: async () => { throw new Error('network detail'); } });
  await assert.rejects(bad.health(), e => e.code === 'CONNECTION');
  const html = new DetectionApi({ fetchImpl: async () => ({ ok: true, json: async () => { throw new Error(); } }) });
  await assert.rejects(html.health(), e => e.code === 'CONTRACT');
});

test('unexpected recognition and ended sessions fail closed', () => {
  for (const bad of [{}, { recognition: { ...response().recognition, accepted_label: 'hello' } },
    { ...response(1, 'hello'), recognition: { ...response(1, 'hello').recognition, event_id: -1 } }]) {
    assert.throws(() => validateRecognition(bad), DetectionError);
  }
  assert.throws(() => validateRecognition({ recognition: { reason: 'SESSION_ENDED' } }), e => e.code === 'SESSION');
});
