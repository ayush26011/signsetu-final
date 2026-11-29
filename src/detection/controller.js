import { DetectionError, validateRecognition } from './api.js';

export const initialDetectionState = {
  running: false, busy: false, sentence: '', history: [], accepted: '',
  recognition: 'IDLE', rawLabel: '', confidence: null, hand: false,
  status: 'Camera stopped', error: '',
};

function cameraMessage(error) {
  if (['NotAllowedError', 'SecurityError'].includes(error?.name)) return 'Camera permission denied. Allow camera access and press Start.';
  if (['NotFoundError', 'OverconstrainedError'].includes(error?.name)) return 'No compatible camera was found. Connect a camera and press Start.';
  if (error?.name === 'NotReadableError') return 'Camera is unavailable or in use by another application.';
  return error instanceof DetectionError ? error.message : 'Camera could not start. Check the device and try again.';
}

export class DetectionController {
  constructor({ api, video, canvas, mediaDevices = globalThis.navigator?.mediaDevices,
    onState = () => {}, speak = () => {}, cancelSpeech = () => {}, intervalMs = 100,
    setTimer = (fn, delay) => setTimeout(fn, delay), clearTimer = id => clearTimeout(id), now = () => performance.now() }) {
    if (!Number.isFinite(intervalMs) || intervalMs < 50) throw new Error('Invalid capture interval');
    Object.assign(this, { api, video, canvas, mediaDevices, onState, speak, cancelSpeech, intervalMs, setTimer, clearTimer, now });
    this.state = { ...initialDetectionState, history: [] };
    this.generation = 0;
    this.session = null;
    this.stream = null;
    this.abort = null;
    this.timer = null;
    this.lastEvent = 0;
    this.firstFrame = true;
    this.disposed = false;
    this.facingMode = 'user';
  }

  emit(patch) {
    this.state = { ...this.state, ...patch };
    if (!this.disposed) this.onState(this.state);
  }

  current(generation) { return !this.disposed && generation === this.generation; }

  releaseStream(stream) {
    for (const track of stream?.getTracks() || []) {
      track.onended = null;
      track.stop();
    }
  }

  cleanupSession(session) {
    if (session) this.api.remove(session).catch(() => {
      // Server TTL is the fallback when deletion cannot reach the backend.
      if (!this.disposed && !this.state.running && !this.state.error) this.emit({ error: 'Session cleanup could not reach the backend; it will expire automatically.' });
    });
  }

  stop() {
    this.generation += 1;
    this.clearTimer(this.timer);
    this.abort?.abort();
    this.releaseStream(this.stream);
    this.stream = null;
    this.video.srcObject = null;
    const old = this.session;
    this.session = null;
    this.cleanupSession(old);
    this.cancelSpeech();
    this.emit({ running: false, busy: false, status: 'Camera stopped', recognition: 'IDLE', rawLabel: '', confidence: null, hand: false });
  }

  async start() {
    if (this.disposed || this.state.running) return;
    const generation = ++this.generation;
    this.abort?.abort();
    this.abort = new AbortController();
    const signal = this.abort.signal;
    this.emit({ busy: true, error: '', status: 'Connecting to detection backend…' });
    let created = null;
    try {
      await this.api.health(signal);
      if (!this.current(generation)) return;
      created = await this.api.create(signal);
      if (!this.current(generation)) { this.cleanupSession(created); return; }
      this.session = created;
      await this.api.inspect(created, signal); // Detect a Stage E-only backend before opening camera.
      if (!this.current(generation)) return;
      if (!this.mediaDevices?.getUserMedia) throw new DetectionError('This browser does not support camera access. Use HTTPS or localhost.', 'CAMERA');
      this.emit({ status: 'Waiting for camera permission…' });
      const stream = await this.mediaDevices.getUserMedia({
        audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: this.facingMode },
      });
      if (!this.current(generation)) { this.releaseStream(stream); return; }
      this.stream = stream;
      const tracks = stream.getVideoTracks();
      if (!tracks.length || tracks.some(track => track.readyState === 'ended')) throw new DetectionError('No active camera video track is available.', 'CAMERA');
      tracks.forEach(track => { track.onended = () => this.fail('Camera disconnected. Reconnect it and press Start.'); });
      this.video.srcObject = stream;
      let playbackTimer;
      try {
        await Promise.race([this.video.play(), new Promise((_, reject) => {
          playbackTimer = setTimeout(() => reject(new DetectionError('Camera preview timed out. Please restart detection.', 'CAMERA')), 5000);
        })]);
      } finally { clearTimeout(playbackTimer); }
      if (!this.current(generation)) return;
      this.lastEvent = 0;
      this.firstFrame = true;
      this.emit({ running: true, busy: false, sentence: '', history: [], accepted: '', error: '', status: 'Camera ready', recognition: 'IDLE' });
      this.schedule(generation, 0);
    } catch (error) {
      if (this.current(generation)) this.fail(cameraMessage(error));
    } finally {
      if (this.current(generation) && !this.state.running) {
        this.emit({ busy: false });
      }
    }
  }

  fail(message) {
    this.stop();
    this.emit({ error: message, busy: false, status: 'Detection stopped' });
  }

  capture() {
    const { video, canvas } = this;
    if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      throw new DetectionError('Camera has no usable frame. Please restart detection.', 'CAMERA');
    }
    const scale = Math.min(1, 640 / video.videoWidth, 480 / video.videoHeight);
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new DetectionError('Camera frame capture is unsupported in this browser.', 'CAMERA');
    // No pixel mirroring here: the Stage E server mirrors exactly once.
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new DetectionError('Camera frame encoding timed out.', 'CAMERA')), 3000);
      try { canvas.toBlob(blob => {
        clearTimeout(timeout);
        if (!blob?.size) reject(new DetectionError('Camera returned an empty image.', 'IMAGE'));
        else resolve(blob);
      }, 'image/jpeg', 0.75); } catch (error) { clearTimeout(timeout); reject(error); }
    });
  }

  schedule(generation, delay) {
    if (this.current(generation) && this.state.running) this.timer = this.setTimer(() => this.tick(generation), delay);
  }

  async tick(generation) {
    if (!this.current(generation) || !this.state.running) return;
    const started = this.now();
    try {
      const blob = await this.capture();
      if (!this.current(generation)) return;
      if (this.firstFrame) this.emit({ status: 'Preparing recognition…' });
      const data = await this.api.predict(this.session, blob, this.abort.signal, { warmup: this.firstFrame });
      if (!this.current(generation)) return;
      this.firstFrame = false;
      const recognition = validateRecognition(data);
      if (recognition.reason === 'STALE_FRAME') {
        this.schedule(generation, this.intervalMs);
        return;
      }
      const patch = { recognition: recognition.state, rawLabel: data.label || '', confidence: data.confidence,
        hand: data.status !== 'NO_HAND', status: data.status === 'NO_HAND' ? 'No hand detected' : recognition.state,
        reason: recognition.reason || '',
        error: '' };
      // Determine accepted sign: either backend accepted or 2 consistent client detections
      let candidateAccepted = recognition.accepted_label;
      if (!candidateAccepted && data.status === 'RECOGNIZED' && data.label && data.confidence >= 0.8) {
        if (this.currentCandidate === data.label) {
          this.candidateVotes = (this.candidateVotes || 1) + 1;
          if (this.candidateVotes >= 2 && this.lastSpokenLabel !== data.label) {
            candidateAccepted = data.label;
          }
        } else {
          this.currentCandidate = data.label;
          this.candidateVotes = 1;
        }
      } else if (data.status === 'NO_HAND') {
        this.currentCandidate = null;
        this.candidateVotes = 0;
        this.lastSpokenLabel = null;
      }

      if (candidateAccepted && (recognition.event_id > this.lastEvent || this.lastSpokenLabel !== candidateAccepted)) {
        let text = this.state.sentence ? `${this.state.sentence} ${candidateAccepted}` : candidateAccepted;
        try {
          if (recognition.accepted_label) {
            text = await this.api.sentence(this.session, this.abort.signal);
          }
        } catch (_) {}
        if (!this.current(generation)) return;
        this.lastEvent = Math.max(this.lastEvent + 1, recognition.event_id || 1);
        this.lastSpokenLabel = candidateAccepted;
        patch.sentence = text;
        patch.accepted = candidateAccepted;
        patch.recognition = 'ACCEPTED';
        patch.status = 'ACCEPTED';
        patch.history = [{ text: candidateAccepted, time: 'Just now' }, ...this.state.history].slice(0, 10);
        this.speak(candidateAccepted);
      }
      this.emit(patch);
      this.consecutiveFailures = 0;
      this.schedule(generation, Math.max(0, this.intervalMs - (this.now() - started)));
    } catch (error) {
      if (!this.current(generation)) return;
      this.consecutiveFailures = (this.consecutiveFailures || 0) + 1;
      // If a single network jitter/timeout happens during continuous streaming, retry instead of stopping camera immediately
      if (this.consecutiveFailures < 3 && (error.code === 'TIMEOUT' || error.code === 'CONNECTION')) {
        this.emit({ error: 'Network lagging, retrying…' });
        this.schedule(generation, 500);
      } else {
        this.fail(error instanceof DetectionError ? error.message : 'Detection failed. Please press Start to reconnect.');
      }
    }
  }

  async clear() {
    if (this.state.busy || this.disposed) return;
    if (!this.session) {
      this.cancelSpeech();
      this.emit({ sentence: '', history: [], accepted: '', error: '' });
      return;
    }
    // Replace the session after clear: even an aborted request arriving late
    // cannot repopulate the new session's sentence.
    const generation = ++this.generation;
    this.clearTimer(this.timer);
    this.abort.abort();
    this.abort = new AbortController();
    const signal = this.abort.signal;
    const old = this.session;
    this.cancelSpeech();
    this.emit({ busy: true, status: 'Clearing sentence…' });
    try {
      await this.api.clear(old, signal);
      if (!this.current(generation)) return;
      const empty = await this.api.sentence(old, signal);
      if (!this.current(generation)) return;
      if (empty !== '') throw new DetectionError('Sentence reset could not be confirmed.', 'CONTRACT');
      const next = await this.api.create(signal);
      if (!this.current(generation)) { this.cleanupSession(next); return; }
      this.session = next;
      this.cleanupSession(old);
      await this.api.inspect(next, signal);
      if (!this.current(generation)) return;
      this.lastEvent = 0;
      this.firstFrame = true;
      this.emit({ sentence: '', history: [], accepted: '', recognition: 'IDLE', rawLabel: '', confidence: null,
        hand: false, error: '', busy: false, status: 'Camera ready' });
      this.schedule(generation, this.intervalMs);
    } catch (error) {
      if (this.current(generation)) this.fail(error instanceof DetectionError ? error.message : 'Sentence reset failed. Please restart detection.');
    }
  }

  async switchCamera() {
    if (!this.state.running || this.state.busy) return;
    this.facingMode = this.facingMode === 'user' ? 'environment' : 'user';
    this.stop(); // Release current track before requesting the next camera.
    await this.start();
  }

  dispose() {
    this.disposed = true;
    this.stop();
  }
}
