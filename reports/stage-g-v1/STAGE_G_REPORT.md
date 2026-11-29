# Stage G — React frontend integration

Stage G connects the existing Live Detection page to browser-owned camera capture, Stage E frame inference and Stage F session recognition events. The backend remains the sole stability authority. No model, backend source, earlier stage artifact, threshold, dataset, dependency version or unrelated frontend page was changed. Running servers were not restarted and no deployment was performed.

## Inspection and correct backend

The active backend source is `/Users/ayushtiwari/signsetu_dataset/signsetu-dataset/app.py`, intended port 5002. Stage E supplies multipart `image` uploads and the production RF/encoder; Stage F adds session-local stability, event IDs and accepted-only sentence accumulation. The second backend in `signsetudataset/signsetu-dataset-final` has incompatible prediction/global-sentence semantics and is not used.

The previous Live Detection page displayed server-camera `/video`, polled a global `/sentence` once per second, and split sentences by spaces to speak the last word. That lost multiword labels, suppressed intentional repetitions, did not use browser getUserMedia and had no working camera-switch action. React routes, dashboard layout, theme styles, existing animation and page controls were inspected before integration.

The running Python process still has its previously loaded implementation. A new browser session first checks production `/health`, then creates and inspects a Stage F session before opening a camera. Missing/incompatible APIs stop startup with a clear error, rather than falling back to the old server camera or pretending detection succeeded.

## Files changed

Only one pre-existing source file changed:

- `src/pages/LiveDetection.jsx`: uses the new hook, replaces the MJPEG image with a muted inline video preview, connects existing Start/Stop/Switch/Clear/Speak/Copy controls, and displays recognition/error information within the existing output area.

Created:

- `src/detection/api.js`: timeout/cancellation, upload formatting, session APIs, response validation and safe user-facing errors.
- `src/detection/controller.js`: single browser camera lifecycle, bounded sequential frame capture, session/event handling, sentence synchronization and stale-result protection. No smoothing algorithm.
- `src/detection/useLiveDetection.js`: React mount/unmount integration, visibility/page-exit cleanup, speech and clipboard actions.
- `tests/detection.test.mjs`: mocked camera/API/controller and API boundary tests.
- `tests/backend_contract.py`, `tests/backend-contract.test.mjs`: actual isolated Stage E/F Flask contract generation and JavaScript client validation.
- `tests/browser-detection.mjs`: real React lifecycle tests in local headless Chrome with a software canvas camera and intercepted API responses.
- `verify_stage_g.py`: backup, original-artifact, source-change, test-result and server-status audit.
- `reports/stage-g-v1/`: this report, verification JSON, test/build/lint logs, browser results and a clearly mocked desktop screenshot.

No edits to `vite.config.js`, `package.json`, lockfiles, CSS, shared layouts, navigation, Learning, login, subscription, community, or either Flask repository. Existing backend user modifications are preserved byte-for-byte.

## Frontend-to-backend workflow

1. User presses Start; there is no automatic camera acquisition on mount.
2. Client checks `GET /health` for ready production RF, 42 features and the unchanged 0.80 gate.
3. `POST /sessions` creates a session. `GET /sessions/current` verifies Stage F recognition response compatibility.
4. `getUserMedia` requests video only, ideally 640×480, with user-facing camera preference. The current video track drives the actual preview.
5. Each completed processing cycle schedules the next capture. Default minimum start interval is 100 ms, configurable through `DetectionController.intervalMs` (minimum 50 ms). Slow work reduces throughput instead of building a queue.
6. Canvas preserves aspect ratio within 640×480, encodes JPEG at quality 0.75 and uploads multipart field `image` with `X-SignSetu-Session`.
7. The existing backend performs MediaPipe extraction, production inference and Stage F smoothing. React validates the structured result and displays status, raw label/confidence and last accepted label separately.
8. Only a non-null accepted label with a new event ID updates accepted history/speech. Sentence text is fetched from the same session's `/sentence`, so backend output is authoritative.

Canvas pixels are not mirrored. Only the preview is CSS-mirrored; Stage E mirrors the uploaded pixels once, matching its extractor convention. The browser camera is the only capture source in this page. It never requests `/video` or opens a server camera. Frames stay in memory and are not saved, logged as image data or submitted as training samples.

### Endpoints

| Endpoint | Use |
| --- | --- |
| `GET /health` | Production readiness and schema/threshold check before camera access. |
| `POST /sessions` | New isolated session on Start or successful clear/session replacement. |
| `GET /sessions/current` | Verify session and Stage F recognition contract. |
| `POST /predict` | Sequential JPEG uploads, explicit session header. |
| `GET /sentence` | Authoritative sentence after each new accepted event and confirmation after clear. |
| `POST /clear` | Clear only this session. |
| `DELETE /sessions/current` | Best-effort cleanup on stop, unmount, clear replacement and late session creation. |

Development uses the current hostname on port 5002 directly, relying on existing Flask CORS. This avoids editing Vite configuration, which could auto-restart the running dev server. `VITE_SIGNSETU_API_URL` can specify the detection base URL. Production defaults to same origin; its reverse proxy must forward all documented paths to the correct backend, including `/health` and `/sessions`. HTTPS pages require an HTTPS backend endpoint. No proxy/deployment configuration was changed in this stage.

## Recognition and sentence semantics

React does not count frames, vote on labels, change thresholds, infer neutral states or implement another cooldown. Stage F states and accepted events are used directly. OBSERVING, STABLE, NO_HAND and rejected predictions do not append or speak words. A repeated held-sign event ID cannot insert or speak twice. A later intentional repeated sign with a higher event ID is accepted normally. Multiword labels are passed intact to speech; no string splitting is used.

The last accepted event ID is scoped to the current session. Event consumption waits for sentence synchronization to succeed. History retains the last 10 accepted sentence snapshots; current sentence reflects the backend's bounded six-token output. Empty sentences show the existing waiting placeholder, with Speak/Copy disabled. No UI code fabricates prediction confidence or successful results.

Clear pauses scheduling, aborts the client request, calls session `/clear`, confirms the sentence is empty, then creates a fresh session and retires the old one. Session replacement handles the case where an aborted old upload arrives at the backend after clear: it cannot repopulate the new sentence. The camera stays open during successful clear. UI state clears only after confirmation. A failed clear stops detection and retains the previous displayed text with an error.

Stop releases every video track, removes the preview stream, cancels the next capture/request and pending speech, and deletes the session where reachable. The last displayed sentence remains available for copying. Starting again creates a fresh empty recognition session. Camera switching releases the old camera first and starts a new session; it also starts a fresh sentence. Facing-mode switching is a browser preference and may select the same physical device on hardware with only one camera.

## Lifecycle, errors and stale responses

Each start/reset/stop/unmount changes a generation token. A late frame encoding, API response, session creation or camera permission resolution cannot update a newer run. Late-created sessions are deleted; late camera streams have their tracks stopped immediately. Route unmount, pagehide and hiding the page stop capture. Returning requires an explicit Start action. React StrictMode cleanup was exercised in the real browser.

API requests time out after 5 seconds; JPEG encoding after 3 seconds; preview startup after 5 seconds. Camera permission prompts can remain open until the browser/user resolves them; Stop still invalidates the run. Invalid/empty/oversized frames, unsupported camera APIs, denied permissions, disconnected tracks, unreadable devices, network failure, session expiry, unexpected JSON/contracts and backend failures are presented as understandable errors without stack traces. Backend rejection is displayed as status, not a transport success masquerading as an accepted sign.

Connection/session errors stop the camera and offer Start to reconnect with a fresh session. There is no automatic retry storm or implicit sentence replay. Client abort cannot undo work already received by a server; isolated sessions, generation checks and clear replacement protect the displayed output. If session deletion cannot reach the backend, a cleanup warning is shown where possible and Stage F's existing 1800-second idle TTL is the fallback. If a session creation response is lost, its unknown server-side ID similarly expires by TTL.

## Test results and UI preservation

- **25/25 Node software/contract tests passed.** Camera lifecycle, late permissions/sessions, stop/unmount, switch, bounded capture, single in-flight request, raw/stable rejection, accepted-event deduplication, intentional repetition, multiword speech, neutral handling, stale results, clear synchronization, invalid/session/network errors, timeouts and malformed responses are covered.
- **75/75 existing backend non-training regressions passed unchanged:** 13 Stage B, 11 Stage C, 21 Stage E, 30 Stage F. The 12 Stage D training-dependent tests were not rerun because model training is prohibited; the existing Stage E regression verifies frozen Stage D artifact hashes instead.
- **8/8 real React/headless Chrome scenarios passed**, using a software `canvas.captureStream` camera and intercepted API fixtures. These verify initial stopped render, preview/upload/event display, duplicate speech prevention, request serialization, clear/session replacement, Stop resource release, permission errors, network/session errors and route-unmount navigation cleanup.
- **Production build passed.** Existing large-bundle warnings remain; unrelated code splitting is out of scope.
- **Targeted ESLint passed** for all changed detection source. Repository-wide lint has **79 pre-existing errors remaining**, compared with 81 before work. It is not reported as passing. No earlier frontend test suite or test script existed in package.json.

The Python/JavaScript contract test uses the actual Flask app, session store and Stage F engine in an isolated test client, with production artifact loading and a mocked frame classifier output. It verifies `OBSERVING → OBSERVING → STABLE → ACCEPTED → COOLDOWN`, one acceptance, sentence and clear/delete contracts. It opens no HTTP listener or camera and does not send predictions to the running server. This is protocol/integration verification, not evidence of real-hand accuracy or a live deployed round trip.

Headless Chrome found a native timer binding issue in the first implementation; browser-safe timer/fetch wrappers fixed it before the final passing run. The initial connected browser tool was unavailable due to reauthentication, so verification used a separate temporary local Chrome profile through CDP. The screenshot `mocked-desktop.png` shows software fixture content, not physical webcam or real recognition results. No test mocks are imported into application code.

Existing CSS, theme files, responsive rules, parent layout declarations, motion animations and inline scanning animation remain unchanged. The necessary visual changes are video preview, functional control states, accessible labels and an additional status/error line within the existing output area. Desktop rendering was inspected at 1280×900. Physical-device responsive testing was not executed; existing layout constraints were preserved rather than redesigned.

## Protection, server status and limitations

Verified pre-edit backup: `/Users/ayushtiwari/signsetu-stage-g-backups/20261128T190801Z/manifest.json`. Each recorded file is hash-checked both in the backup and against its current repository counterpart. Only `src/pages/LiveDetection.jsx` may differ among pre-existing files. Both backend trees, original dataset/model/encoder, Stage B/C/D/E/F outputs, frontend dependencies/configuration and unrelated pages remain unchanged. Exact hashes and Git statuses are in `verification.json`.

Python PID 25295 (port 5002) and Vite PID 27581 (port 5175) keep their original start times. Vite can serve source edits through its existing HMR process; that is not a server restart or deployment. The read-only check of its `/health` endpoint returned HTTP **404**, confirming that the required readiness API is not active. The Flask process still requires a later controlled restart to activate Stage E/F. The current frontend correctly fails readiness checks against the old backend rather than opening a second camera pipeline.

**Live end-to-end integration still requires a separately approved controlled backend restart and physical browser-camera testing.** No physical gesture, lighting/user variation, camera permission hardware flow, real network FPS/latency or accuracy is claimed from software fixtures. The existing server process may already own its server camera; it was neither stopped nor accessed by these tests. The unrelated Learning page still has its old camera workflow and is outside Stage G Live Detection scope.

Session state remains process-local and requires suitable routing/shared storage before multiworker deployment. Client request deduplication does not prove model accuracy, and Stage F smoothing cannot turn this single-frame classifier into a dynamic sign-language translator.

## Reproduction and rollback

From the frontend repository:

```sh
node --test tests/detection.test.mjs tests/backend-contract.test.mjs
node tests/browser-detection.mjs
npx eslint src/detection src/pages/LiveDetection.jsx
npm run build
python3 verify_stage_g.py
```

The cross-stack test references the local backend repository and installed Python environment. The browser test requires local Chrome and the existing frontend at port 5175; its camera/API are intercepted. The audit reads saved logs and the machine-specific backup/PIDs. Do not run prior stage verification writers if they would update protected earlier reports.

Rollback restores only `0/src/pages/LiveDetection.jsx` from this stage's backup after checking for later user edits. The new modules can remain unused. No model/data rollback or automatic server action is needed. Do not overwrite unrelated changes with a whole-repository restore.

Stage G stops here. Stage H has not started.
