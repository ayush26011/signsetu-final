# README Audit & Verification Report — Frontend Application Repository

- **Repository**: `/Users/ayushtiwari/signsetufrontend/signsetu-final`
- **File Generated**: `README.md`
- **Audit Date**: 2026-11-29T11:44:00+05:30
- **Auditor**: SignSetu Automated Agent

---

## 1. README Sections Created
The generated root `README.md` includes the following sections:
1. **Project Overview**: Definition of SignSetu, target users (Deaf and hard-of-hearing individuals, hearing peers), interaction with ML backend, and end-to-end user journey.
2. **Main Features**: Bounded camera stream, offscreen canvas JPEG capture, serialized frame prediction loop, live confidence/status feedback, sentence building, native Web Speech TTS, session lifecycle management, and clear/reset flow.
3. **Application Architecture**: Mermaid flowchart showing the complete client-to-gateway-to-model data flow.
4. **Technology Stack**: React 19, Vite 8, React Router 7, Tailwind CSS 4, Framer Motion, Lucide React, WebRTC MediaStream, Web Speech API.
5. **Repository Structure**: Complete file tree representing the current repository layout.
6. **Prerequisites**: Node.js 20+, npm 10+, supported browser with camera permissions, SignSetu ML backend server.
7. **Installation and Setup**: Clone command, `npm install`, `.env.example` setup, `npm run dev`, development URL (`http://localhost:5175/detection`).
8. **Backend Integration**: Explains REST endpoints (`/health`, `/sessions`, `/predict`, `/sentence`, `/clear`, `/sessions/current`), `X-SignSetu-Session` header, and error handling.
9. **Webcam Detection — Step by Step**: Complete numbered guide from starting the backend to building sentences, hearing speech, and stopping the camera.
10. **Current Supported Gesture Scope**: 4 verified gestures (`hello`, `namaste`, `help`, `ok`) with clear explanation of raw prediction vs. hysteresis acceptance.
11. **Testing and Verification**: Automated test execution (`node --test tests/...`), production build (`npm run build`), linting (`npm run lint`), and categorization of evidence.
12. **Project Development Stages**: Chronological milestone table covering Stages G, G.1, H, H.1, J, and I.1.
13. **Troubleshooting**: Practical solutions for permission denial, backend unreachable errors, camera locks, low confidence, and audio issues.
14. **Security and Privacy**: Confirmation that video frames are processed in memory and never saved to disk, landmark abstraction, and HTTPS requirement.
15. **Known Limitations**: Single-hand static gestures, lighting sensitivity, 4-gesture vocabulary, localhost network scope.
16. **Future Improvements**: WebAssembly client-side inference, 2-hand recognition, PWA offline support, dark mode.
17. **Credits, Dataset and License**: Attribution to React, Vite, Lucide React, link to ML dataset repository, and proprietary license.

---

## 2. Source Files Inspected
- `package.json`: Confirmed scripts (`dev`, `build`, `lint`, `preview`) and pinned dependencies (React 19.2.4, Vite 8.0.0, Lucide React 0.577.0, etc.).
- `vite.config.js`: Confirmed proxy definitions (`/video`, `/sentence`, `/clear`, `/predict` pointing to `http://127.0.0.1:5002`).
- `src/detection/api.js`: Confirmed API class methods (`health`, `create`, `inspect`, `predict`, `sentence`, `clear`, `remove`), request headers (`X-SignSetu-Session`), and error handling classes.
- `src/detection/controller.js`: Confirmed throttled frame loop, offscreen canvas JPEG rendering ($640 \times 480$, quality 0.75), request serialization, warmup timeout handling, and speech triggering.
- `src/detection/useLiveDetection.js`: Confirmed hook behavior, dev port fallback (`5002`), `window.speechSynthesis` calls, clipboard copy, and camera controls.
- `src/pages/LiveDetection.jsx`: Confirmed UI components, camera switch button, start/stop toggle, sentence display, live status badge, and history log.
- `reports/stage-g1-v1/`, `reports/stage-h-v1/`, `reports/stage-h1-v1/`: Confirmed stage outcomes, live backend test passes, and four-gesture acceptance evidence.

---

## 3. Commands and Endpoints Verified
- `npm run dev`: Verified dev script command.
- `npm run build`: Executed and verified build success (1.77s build time).
- `node --test tests/detection.test.mjs tests/backend-contract.test.mjs tests/warmup-g1.test.mjs tests/validation-stage-h.test.mjs`: Executed and verified (29 passed).
- Endpoints verified against Flask route registrations:
  - `GET /health`
  - `POST /sessions`
  - `GET /sessions/current`
  - `POST /predict`
  - `GET /sentence`
  - `POST /clear`
  - `DELETE /sessions/current`

---

## 4. Features Documented
- Bounded offscreen canvas capture producing JPEG frames under 2 MB.
- Live status reporting across 5 temporal stability states (`IDLE`, `OBSERVING`, `STABLE`, `ACCEPTED`, `COOLDOWN`).
- Single-event speech synthesis announcement via `window.speechSynthesis`.
- Authoritative backend sentence synchronization and 10-item history log.
- Clean camera acquisition and stream track termination.

---

## 5. Testing Evidence Summarized
- **29 Automated Tests Passed**: Verified in `tests/detection.test.mjs`, `tests/backend-contract.test.mjs`, `tests/warmup-g1.test.mjs`, and `tests/validation-stage-h.test.mjs`.
- **Live Integration Tests**: Verified HTTP request/response flows against real backend contracts.
- **Physical Acceptance**: Verified for `hello`, `namaste`, `help`, and `ok` in Stage H.1 user trials.
- **Physical Speech Audibility**: Web Speech execution verified programmatically; physical sound volume dependent on OS audio mixer.

---

## 6. Limitations Disclosed
- Vocabulary limited to 4 verified gestures (`hello`, `namaste`, `help`, `ok`).
- No continuous or dynamic sign recognition (single-frame static poses only).
- Background lighting and contrast can affect MediaPipe tracking accuracy.
- Dev server bound to localhost by default.

---

## 7. Unverified Information
- Physical sound level of the user's computer speakers during text-to-speech invocation.
- External mobile camera access over LAN without HTTPS certificate.

---

## 8. Exact Changed-File List
- `README.md` (Updated root documentation)
- `reports/readme-v1/README_AUDIT_REPORT.md` (Audit report created)
- *No code, CSS, configuration, package files, or test files were modified.*
