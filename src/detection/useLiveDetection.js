import { useEffect, useRef, useState } from 'react';
import { DetectionApi } from './api.js';
import { DetectionController, initialDetectionState } from './controller.js';

function apiBase() {
  if (import.meta.env.VITE_SIGNSETU_API_URL) return import.meta.env.VITE_SIGNSETU_API_URL;
  // Avoid editing Vite config (which would restart the running dev server).
  if (import.meta.env.DEV) {
    const url = new URL(window.location.origin);
    url.port = '5002';
    return url.origin;
  }
  // Point directly to production Render backend if deployed without reverse proxy
  return 'https://signsetu-model.onrender.com';
}

function getBestVoice() {
  if (!window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || !voices.length) return null;

  // Preferred natural human-like voices (warm, friendly, clear)
  const preferred = [
    'Samantha', 'Karen', 'Moira', 'Tessa', 'Serena', 'Victoria', // High-quality macOS voices
    'Google US English', 'Google UK English Female', // Natural Chrome voices
    'Microsoft Jenny Online', 'Microsoft Aria Online', 'Microsoft Zira' // Edge/Windows natural
  ];

  for (const name of preferred) {
    const found = voices.find(v => v.name.includes(name));
    if (found) return found;
  }

  return voices.find(v => v.lang.startsWith('en')) || voices[0];
}

function speakUtterance(text) {
  if (!text || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume?.();
    const speech = new window.SpeechSynthesisUtterance(text);
    const voice = getBestVoice();
    if (voice) speech.voice = voice;
    speech.lang = voice?.lang || 'en-US';
    speech.rate = 0.95; // Friendly, clear conversational speed
    speech.pitch = 1.05; // Warm, natural human pitch (not deep robotic)
    speech.volume = 1.0;
    window.speechSynthesis.speak(speech);
  } catch (e) {
    console.warn('Speech synthesis error:', e);
  }
}

export default function useLiveDetection() {
  const videoRef = useRef(null);
  const controller = useRef(null);
  const [state, setState] = useState(initialDetectionState);

  useEffect(() => {
    // Ensure voices are loaded in Chromium/Safari
    if (window.speechSynthesis?.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = () => getBestVoice();
    }

    const speak = text => speakUtterance(text);
    const instance = new DetectionController({
      api: new DetectionApi({ baseUrl: apiBase() }), video: videoRef.current,
      canvas: document.createElement('canvas'), onState: setState, speak,
      cancelSpeech: () => window.speechSynthesis?.cancel(),
    });
    controller.current = instance;
    // Stop when leaving the visible page; restarting is an explicit user action.
    const hide = () => { if (document.hidden) instance.stop(); };
    const leave = () => instance.stop();
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
      instance.dispose();
      controller.current = null;
    };
  }, []);

  const speakSentence = () => {
    speakUtterance(state.sentence);
  };
  const copySentence = async () => {
    if (!state.sentence) return;
    try { await navigator.clipboard.writeText(state.sentence); }
    catch { setState(previous => ({ ...previous, error: 'Could not copy text. Clipboard access is unavailable.' })); }
  };
  return { state, videoRef, speakSentence, copySentence,
    start: () => {
      // Warm up / unlock audio speech context on user click
      if (window.speechSynthesis) {
        window.speechSynthesis.resume?.();
        const silent = new window.SpeechSynthesisUtterance('');
        window.speechSynthesis.speak(silent);
      }
      return controller.current?.start();
    }, stop: () => controller.current?.stop(),
    clear: () => controller.current?.clear(), switchCamera: () => controller.current?.switchCamera() };
}
