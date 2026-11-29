# Stage G.1 — Live camera and integration debugging

The running application is now connected to the actual Stage E/F backend. Native browser camera preview and real HTTP frame uploads were exercised successfully. This is not a claim that supported real gestures were accepted: observed classifier outputs were below threshold or no-hand, and no deliberate supported sign sequence was demonstrated.

## Root causes and fixes

1. **Stale running Flask implementation.** PID 25295 served port 5002 from the correct repository but had been started before Stage E/F changes. Actual `GET /health` returned 404. React intentionally checks readiness before requesting a camera, so Start could not reach getUserMedia. After a hash-verified backup and process/cwd/command verification, only this Python process received SIGTERM. It exited normally; the same Python interpreter started the existing `app.py` from `/Users/ayushtiwari/signsetu_dataset/signsetu-dataset`. New PID: **61709**. `/health` now returns 200 with production RF, 42 features, threshold 0.80 and matching artifact hashes. Stage F session fields are present in live responses.
2. **First-frame timeout during lazy inference initialization.** The first real browser run reached camera capture and `/predict`, but initialization/processing took approximately 10 seconds; the frontend's 5-second timeout stopped the camera while Flask eventually returned 200. The client now allows a bounded **20-second first prediction** per started/replaced session and displays “Preparing recognition…”. Successful first-frame completion returns subsequent requests to the existing **5-second** timeout. No retries, threshold changes, alternate model or fabricated results were introduced.

No incorrect endpoint, HTTP method, session header or CORS mismatch was found after activation. Actual browser preflights and uploads worked. The dev API URL resolves from `http://localhost:5175` to `http://localhost:5002`. No `VITE_SIGNSETU_API_URL`, `FLASK_APP`, `FLASK_ENV`, `FLASK_DEBUG` or `PORT` override was set in the inspected processes. Unrelated environment values/secrets were not recorded.

## Files changed

Modified only:

- `src/detection/api.js`: per-request timeout override and configurable initial-prediction timeout, default 20 seconds. Normal timeout remains 5 seconds.
- `src/detection/controller.js`: warm-up flag reset on start/session replacement, first-frame status, warm-up option on the first prediction, normal timeout after success.

Created:

- `tests/warmup-g1.test.mjs`: initial versus normal timeout, bounded warm-up failure, one-time controller warm-up behaviour.
- `tests/live-integration-g1.mjs`: local Chrome/native-camera and software-camera tests against the **real running Flask API**, with no mocked prediction responses.
- `reports/stage-g1-v1/STAGE_G1_REPORT.md`, `verification.json`, `http-checks.json`, `live-browser-before-fix.json`, `live-browser.json`, and copied test/build/lint/runtime evidence logs.

No backend source, Stage B/C/D/E/F artifact, original dataset, model/encoder, threshold, UI layout/style, dependency version or unrelated feature was modified. Existing Stage G files/reports were preserved except the two explicitly listed integration modules.

## Restart and backup

Backup: `/Users/ayushtiwari/signsetu-stage-g1-backups/20261128T192405Z/manifest.json` with byte-for-byte verified copies of all tracked/nonignored source and previous experimental artifacts across the three repositories. `servers-before.txt` records pre-restart processes. Git status was recorded before changes, including existing uncommitted work. Backups cover saved filesystem contents; editor-only unsaved buffers are not available to the shell and were not edited or discarded.

| Process | Before | After | Action |
| --- | --- | --- | --- |
| Active Flask, port 5002 | PID 25295, started Nov 28 22:42:04 local | PID 61709 | Controlled restart of this process only. |
| React/Vite, port 5175 | PID 27581, started Nov 28 22:46:22 local | Same PID/start time | No restart; existing HMR serves the integration fix. |
| Other services / second backend | Not selected | Untouched | No signals or restart commands sent. |

Backend launch uses the previously observed Python executable with `-u app.py`, correct repository cwd, a detached process session and log `/tmp/signsetu-stage-g1-backend.log`. It remains a local Flask development server; no deployment was performed. No server camera was opened by the tests; after activation `/health` reported `camera.opened: false`. The browser's camera is the live capture source.

## Actual endpoint checks

Fourteen additional live HTTP checks passed, including:

| Endpoint | Actual result |
| --- | --- |
| `GET /health` | 200; production model ready, schema 42, threshold 0.80. |
| `OPTIONS /predict` from `http://localhost:5175` | 200; correct Allow-Origin and session/content-type headers. |
| `POST /sessions` | 201; distinct sessions created. |
| `GET /sessions/current` | 200; Stage F IDLE state and session-local sentence. |
| `GET /sentence` | 200; expected isolated empty sentence. |
| `POST /predict` with missing image | 400 with `MISSING_IMAGE`, not a fake prediction. |
| `POST /clear` | 200; only selected session cleared. |
| `DELETE /sessions/current` | 200; test sessions cleaned up. |
| Deleted session lookup | 404; no fallback to another user's state. |

These checks used actual network requests to the running backend, not a Flask test client. The browser separately verified genuine multipart uploads, CORS, MediaPipe/RF processing and Stage F results.

## Native browser-camera results

Local headless Chrome used **native** `navigator.mediaDevices.getUserMedia` for the first part of the final run. It did not substitute a synthetic stream or fake a backend response in this part. A browser-level camera grant was supplied through CDP for the authorized test; OS/device access remained native. Therefore normal manual permission-prompt appearance was not verified.

| Check | Expected | Actual |
| --- | --- | --- |
| Website / secure origin | Detection page loads on a supported origin | Passed at `http://localhost:5175`; `isSecureContext=true`, mediaDevices/getUserMedia available. |
| Camera request | Video-only camera constraints | Native getUserMedia invoked; no camera error. |
| Preview / metadata | Stream attached with usable dimensions | Passed: readyState 4, 640×480, srcObject present. |
| Session workflow | Live Stage F session established before capture | Passed through real `/sessions` and `/sessions/current`. |
| Image uploads | Genuine multipart JPEG receives valid HTTP response | **6 native-camera uploads returned 200.** |
| Inference/stability | Low-confidence/no-hand cannot become a word | 4 `REJECTED_CONFIDENCE` + 2 `NO_HAND`; all Stage F `IDLE`. |
| Accepted real sign | Deliberate supported gesture yields accepted event | **Not verified**; no supported sign sequence was intentionally demonstrated. |
| Recognized nonempty sentence | Accepted event reaches React and sentence API | **Not verified live**; there was no accepted native-camera event. Existing software/contract tests cover this path. |
| Stop / cleanup | Release device and remove session | Passed; native tracks ended after Stop. |

Native-camera request times were approximately **7919, 4961, 1487, 903, 107 and 110 ms**. The 20-second warm-up allowance prevented the first ~7.9-second prediction from prematurely stopping the camera. Subsequent requests completed within 5 seconds in this run, but one was close to that limit. This is evidence of variable processing speed, not a responsive-FPS guarantee. The frontend maintains one request at a time and does not build a frame queue. Longer gaps can reset Stage F evidence; real recognition performance needs later controlled evaluation without weakening the threshold.

A separate second part replaced only the camera source with an in-memory blank canvas stream while keeping the **actual HTTP API, production service, MediaPipe and Stage F responses**. Seven uploads returned genuine `NO_HAND / IDLE` responses (roughly 82–331 ms). Real `/clear`, empty sentence confirmation, fresh session creation, deletion and Stop cleanup succeeded. This part verifies transport/reset behaviour but is explicitly **not physical webcam or hand-sign evidence**.

No camera frames or screenshots were saved. Only status/response/timing metadata was recorded. No training samples were collected.

## Tests, limitations and current usage

- **28/28 automated software/contract tests passed:** existing 25 plus 3 warm-up regressions.
- **14 live HTTP/session/CORS checks passed.**
- Native preview/uploads and software-camera/live-backend clear/cleanup checks passed as detailed above.
- Targeted ESLint passed and production build passed; existing large-bundle warnings remain.
- No model-fitting tests were run. Physical denial/disconnection behaviour was not newly forced in this run; existing mocked lifecycle tests cover those error paths.

Open `http://localhost:5175/detection`, refresh once if an old error remains, then press **Start**. Allow camera access when your browser requests it. Keep the page visible. The first recognition frame can take longer while the service warms up; the UI now reports that preparation instead of failing at five seconds. Show a supported gesture with the full hand in frame; rejected raw labels must not be mistaken for accepted words. Stop releases the camera.

Remaining limitations: native accepted-gesture and nonempty sentence output are not live-verified; latency is variable and sometimes several seconds; the existing 94-sample model and Stage F heuristic defaults are unchanged. Manual browser/OS permission prompt behaviour and other physical devices/browsers were not verified. No claims about improved ML accuracy or dynamic-sign recognition are made.

The requested Stage G integration bugs have been diagnosed and addressed without starting Stage H. Further model/performance work is not silently included in this fix.
