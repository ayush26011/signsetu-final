import { motion as Motion } from 'framer-motion';
import { Camera, SwitchCamera, StopCircle, RefreshCcw, Volume2, Copy, History } from 'lucide-react';
import useLiveDetection from '../detection/useLiveDetection';

export default function LiveDetection() {
  const { state, videoRef, start, stop, clear, switchCamera, speakSentence, copySentence } = useLiveDetection();
  const isDetecting = state.running;
  const sentence = state.sentence || 'Waiting for signs...';
  const historyLog = state.history;

  return (
    <div className="detection-page" style={{ height: 'calc(100vh - 120px)', display: 'flex', gap: '1.5rem' }}>
      <Motion.div
        className="glass-card"
        style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
      >
        <div style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--glass-border)' }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Camera color="var(--color-primary)" /> AI Live Detection
          </h2>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn btn-secondary" style={{ padding: '0.5rem' }} disabled={!isDetecting || state.busy} onClick={switchCamera} aria-label="Switch camera">
              <SwitchCamera size={18} />
            </button>
            <button
              className={`btn ${isDetecting ? 'btn-primary' : 'btn-secondary'}`}
              onClick={isDetecting || state.busy ? stop : start}
              aria-label={isDetecting || state.busy ? 'Stop camera' : 'Start camera'}
              style={{ background: isDetecting ? '#FF3B30' : '', borderColor: isDetecting ? '#FF3B30' : '' }}
            >
              {isDetecting || state.busy ? <><StopCircle size={18} /> Stop</> : <><Camera size={18} /> Start</>}
            </button>
          </div>
        </div>

        <div style={{ flex: 1, background: '#1C1C1E', position: 'relative', overflow: 'hidden', margin: '1.5rem', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {isDetecting && <div className="ai-scanning-line"></div>}

          <video
            ref={videoRef}
            muted
            playsInline
            aria-label="Live camera preview"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              borderRadius: '16px',
              transform: 'scaleX(-1)',
              display: isDetecting ? 'block' : 'none'
            }}
          />
          {!isDetecting && (
            <div style={{ color: 'rgba(255,255,255,0.1)' }}>
              <Camera size={120} />
            </div>
          )}
        </div>

        <div style={{ padding: '0 1.5rem 1.5rem 1.5rem' }}>
          <div style={{ background: 'rgba(79, 62, 52, 0.05)', borderRadius: '16px', padding: '1.25rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1, marginRight: '1rem' }}>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--color-primary)', letterSpacing: '-0.01em', minHeight: '2rem' }}>
                {sentence}
              </div>

              {/* Status and Telemetry Badges */}
              <div role={state.error ? 'alert' : 'status'} aria-live="polite" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.8rem', fontWeight: 500 }}>
                {state.error ? (
                  <span style={{ background: '#FEE2E2', color: '#DC2626', padding: '0.2rem 0.65rem', borderRadius: '20px', border: '1px solid #FCA5A5' }}>
                    ● {state.error}
                  </span>
                ) : (
                  <>
                    <span style={{
                      background: state.running ? '#DCFCE7' : '#F3F4F6',
                      color: state.running ? '#166534' : '#6B7280',
                      padding: '0.2rem 0.65rem', borderRadius: '20px',
                      display: 'inline-flex', alignItems: 'center', gap: '0.35rem'
                    }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: state.running ? '#22C55E' : '#9CA3AF' }} />
                      {state.running ? 'Live' : 'Camera Stopped'}
                    </span>

                    {state.running && (
                      <span style={{
                        background: state.hand ? '#E0F2FE' : '#FEF3C7',
                        color: state.hand ? '#0369A1' : '#B45309',
                        padding: '0.2rem 0.65rem', borderRadius: '20px'
                      }}>
                        {state.hand ? '✋ Hand Detected' : '🔍 Searching Hand…'}
                      </span>
                    )}

                    {state.rawLabel && (
                      <span style={{ background: '#F5F3FF', color: '#6D28D9', padding: '0.2rem 0.65rem', borderRadius: '20px', border: '1px solid #DDD6FE' }}>
                        Gesture: <strong>{state.rawLabel}</strong>
                        {state.confidence !== null && (
                          <span style={{ marginLeft: '0.35rem', color: '#7C3AED' }}>
                            ({Math.round(state.confidence * 100)}% accuracy)
                          </span>
                        )}
                      </span>
                    )}

                    {state.accepted && (
                      <span style={{ background: '#ECFDF5', color: '#047857', padding: '0.2rem 0.65rem', borderRadius: '20px', border: '1px solid #A7F3D0', fontWeight: 600 }}>
                        ✓ Accepted: {state.accepted}
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <button className="icon-btn" onClick={speakSentence} disabled={!state.sentence} aria-label="Speak sentence" title="Speak Sentence"><Volume2 size={20} /></button>
              <button className="icon-btn" onClick={copySentence} disabled={!state.sentence} aria-label="Copy sentence" title="Copy Sentence"><Copy size={20} /></button>
              <button className="icon-btn" onClick={clear} disabled={state.busy} aria-label="Clear sentence" title="Clear Sentence"><RefreshCcw size={20} /></button>
            </div>
          </div>
        </div>
      </Motion.div>

      <Motion.div
        className="glass-card"
        style={{ width: '320px', display: 'flex', flexDirection: 'column' }}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
      >
        <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--glass-border)' }}>
          <h3 style={{ margin: 0, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <History size={20} /> History
          </h3>
        </div>
        <div style={{ padding: '1rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {historyLog.length > 0 ? historyLog.map((item, i) => (
            <div key={i} style={{ padding: '0.75rem 1rem', background: '#FFF', borderRadius: '8px', borderLeft: i === 0 ? '4px solid var(--color-secondary)' : '4px solid rgba(79,62,52,0.2)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{item.time}</div>
              <div style={{ fontWeight: 600 }}>{item.text}</div>
            </div>
          )) : (
            <div style={{ color: 'var(--color-text-muted)' }}>No detection history yet.</div>
          )}
        </div>
      </Motion.div>

      <style>{`
        .ai-scanning-line {
          position: absolute; top: 0; left: 0; width: 100%; height: 4px;
          background: linear-gradient(90deg, transparent, #00FF88, transparent);
          box-shadow: 0 0 10px #00FF88;
          animation: scanDown 3s linear infinite; z-index: 10; opacity: 0.8;
        }
        @keyframes scanDown {
          0% { top: 0; opacity: 0; }
          10% { opacity: 0.8; }
          90% { opacity: 0.8; }
          100% { top: 100%; opacity: 0; }
        }
      `}</style>
    </div>
  );
}