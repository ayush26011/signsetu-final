export class DetectionError extends Error {
  constructor(message, code = 'CONNECTION') {
    super(message);
    this.name = 'DetectionError';
    this.code = code;
  }
}

export function validateRecognition(data) {
  const r = data?.recognition;
  const states = ['IDLE', 'OBSERVING', 'STABLE', 'ACCEPTED', 'COOLDOWN'];
  if (r?.reason === 'SESSION_ENDED') throw new DetectionError('Recognition session ended. Press Start to reconnect.', 'SESSION');
  if (!r || !states.includes(r.state) || !Number.isSafeInteger(r.event_id) || r.event_id < 0 ||
      !(r.accepted_label === null || (typeof r.accepted_label === 'string' && r.accepted_label.trim())) ||
      (r.accepted_label !== null && (r.state !== 'ACCEPTED' || r.event_id < 1 ||
        data.status !== 'RECOGNIZED' || r.accepted_label !== data.label))) {
    throw new DetectionError('The backend returned an unsupported recognition response.', 'CONTRACT');
  }
  return r;
}

export class DetectionApi {
  constructor({ baseUrl = '', fetchImpl = (...args) => globalThis.fetch(...args), timeoutMs = 12000, initialPredictionTimeoutMs = 30000 } = {}) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.fetch = fetchImpl;
    this.timeoutMs = timeoutMs;
    this.initialPredictionTimeoutMs = initialPredictionTimeoutMs;
  }

  async request(path, { method = 'GET', session, body, signal, timeoutMs = this.timeoutMs } = {}) {
    const abort = new AbortController();
    const cancel = () => abort.abort();
    if (signal?.aborted) cancel();
    signal?.addEventListener('abort', cancel, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; abort.abort(); }, timeoutMs);
    try {
      const res = await this.fetch(this.baseUrl + path, {
        method, body, signal: abort.signal, cache: 'no-store',
        headers: session ? { 'X-SignSetu-Session': session } : {},
      });
      let data;
      try { data = await res.json(); } catch {
        throw new DetectionError('Detection API is unavailable or has not been activated.', 'CONTRACT');
      }
      if (!res.ok) {
        if (data.error_code === 'INVALID_SESSION') throw new DetectionError('Recognition session expired. Press Start to reconnect.', 'SESSION');
        if (res.status === 413) throw new DetectionError('Camera image is too large. Restart detection.', 'IMAGE');
        if ([400, 415, 422].includes(res.status)) throw new DetectionError('The camera frame could not be processed. Restart detection.', 'IMAGE');
        throw new DetectionError('Detection backend is unavailable. Check the connection and press Start.', 'BACKEND');
      }
      return data;
    } catch (error) {
      if (timedOut) throw new DetectionError('Detection request timed out. Press Start to reconnect.', 'TIMEOUT');
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      if (error instanceof DetectionError) throw error;
      throw new DetectionError('Cannot reach the detection backend. Check the connection and press Start.', 'CONNECTION');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }

  async health(signal) {
    const data = await this.request('/health', { signal });
    if (data.status !== 'ok' || data.feature_count !== 42 || data.confidence_threshold !== 0.8 || data.model !== 'production_random_forest') {
      throw new DetectionError('The required production detection backend is not ready.', 'CONTRACT');
    }
  }

  async create(signal) {
    const data = await this.request('/sessions', { method: 'POST', signal });
    if (typeof data.session_id !== 'string' || !data.session_id || data.session_id.length > 128) {
      throw new DetectionError('The backend did not create a valid session.', 'CONTRACT');
    }
    return data.session_id;
  }

  async inspect(session, signal) {
    const data = await this.request('/sessions/current', { session, signal });
    validateRecognition({ recognition: data.recognition });
    if (data.session_id !== session || !Array.isArray(data.sentence)) {
      throw new DetectionError('The session response is incompatible.', 'CONTRACT');
    }
    return data;
  }

  async predict(session, blob, signal, { warmup = false } = {}) {
    if (!blob?.size || blob.size > 2 * 1024 * 1024) throw new DetectionError('The camera produced an empty or oversized frame.', 'IMAGE');
    const body = new FormData();
    body.append('image', blob, 'frame.jpg'); // Browser sets multipart boundary.
    const data = await this.request('/predict', { method: 'POST', session, body, signal, timeoutMs: warmup ? this.initialPredictionTimeoutMs : this.timeoutMs });
    const statuses = ['RECOGNIZED', 'NO_HAND', 'REJECTED_CONFIDENCE', 'REJECTED_QUALITY'];
    if (!statuses.includes(data.status) || !(data.confidence === null ||
        (Number.isFinite(data.confidence) && data.confidence >= 0 && data.confidence <= 1))) {
      throw new DetectionError('The backend returned an invalid prediction.', 'CONTRACT');
    }
    validateRecognition(data);
    return data;
  }

  async sentence(session, signal) {
    const data = await this.request('/sentence', { session, signal });
    if (typeof data.sentence !== 'string') throw new DetectionError('Sentence synchronization failed.', 'CONTRACT');
    return data.sentence;
  }

  async clear(session, signal) {
    const data = await this.request('/clear', { method: 'POST', session, signal });
    if (data.status !== 'cleared') throw new DetectionError('Sentence reset failed.', 'CONTRACT');
  }

  remove(session) {
    return this.request('/sessions/current', { method: 'DELETE', session });
  }
}
