# Stage H — Final end-to-end validation

**Assessment: validation completed with unresolved acceptance blockers; NOT deployment-ready.** Camera, transport, model loading, session processing, recovery and software acceptance-event integration were exercised. This run did not demonstrate any of the six supported signs with known ground truth. Therefore the complete physical sign → accepted event → sentence → speech workflow is **not independently verified**, and the application is not declared fully successful.

No application-source change was required by the findings in this stage. No model was fitted, no training sample collected, no original artifact changed, no server restarted, and no deployment performed.

## Current architecture and audit

React `/detection` uses `useLiveDetection` → `DetectionController` → `DetectionApi`. Start checks live production health and creates/inspects a session, then acquires browser video only. Canvas preserves aspect ratio within 640×480 and encodes JPEG at quality 0.75. The sequential loop permits one in-flight processing cycle, targets a minimum 100 ms interval and drops stale generations. First prediction has a 20-second warm-up allowance; subsequent API requests have 5-second timeouts.

Development API origin is the frontend hostname on port 5002 unless `VITE_SIGNSETU_API_URL` is set. Current React/Vite PID is **27581**, port **5175**. The active Flask PID is **61709**, port **5002**, launched from `signsetu_dataset/signsetu-dataset/app.py`. Their start times remain unchanged throughout Stage H. Live `/health` confirms Stage E/F is active; no stale-process assumption is used.

The designated Flask API validates JPEG/PNG bytes, sizes and dimensions, mirrors once, extracts MediaPipe landmarks, calls Stage C canonical extraction, loads the verified production Random Forest/encoder pair, applies the unchanged 0.80 gate and passes explicit-session outcomes to Stage F. Features are 21 interleaved x/y wrist-relative landmarks, exactly 42 values, schema `signsetu.landmarks.xy-wrist.v1`. They are not scale/rotation normalized or normalized twice. The RF has **300 trees**, six original classes and production `n_jobs=-1`.

Stage F uses a five-prediction window, at least three matching votes/consecutive observations, 0.80 agreement, 0.10 s stable dwell, 0.35 s acceptance cooldown and at least two no-hand observations spanning 0.25 s for neutral reset. History age and maximum frame gap are both 0.75 s. Accepted events alone append session sentence tokens. React consumes monotonically increasing event IDs, fetches the authoritative sentence and speaks the full accepted label without splitting multiword signs. Clear replaces the session after confirmed reset; Stop releases tracks, aborts requests, deletes the session where reachable and retains displayed text.

The second Flask implementation in `signsetudataset/signsetu-dataset-final` was inspected but not launched. It has incompatible global-sentence/cooldown behaviour and is not an interchangeable production endpoint. The retained legacy `/video` path and Learning page still use the older server-camera/global sentence flow; they are outside the new Live Detection session workflow. No server `/video` stream was opened during validation. Session state is process-local, with a 128-entry cap and 1800-second idle TTL; multiworker routing/shared storage remains a deployment consideration.

The frontend route inventory, shared layouts, detector code, both backend entry points, canonical features, production service/encoder, session engine, collection/evaluation documentation and artifacts were inspected. This is an architecture/source audit, not a claim that every unrelated login/payment/community interaction was manually exercised.

## Evidence categories and results

| Category | Executed result | Scope and limits |
| --- | --- | --- |
| Existing backend automated regressions | **75 passed** | Stage B 13, C 11, E 21, F 30; files unchanged. |
| Existing frontend/API regressions | **28 passed** | Stage G/G.1 camera/controller/API/timeout tests and isolated Flask contract test. |
| Additional Stage H software test | **1 passed** | Stop preserves synchronized text and ignores an in-flight acceptance. |
| Mocked browser integration | **8 scenarios passed** | Real React with software camera and mocked API; acceptance display, speech calls, deduplication, reset, errors, unmount. Not physical recognition evidence. |
| Live HTTP checks | **23 passed** | Actual running Flask: health/CORS, independent sessions, invalid images, repeated no-hand uploads, clear/deletion and invalid-session rejection. |
| Native physical camera observations | **20 successful uploads** | Actual getUserMedia/preview and genuine backend responses; all NO_HAND. No known sign was demonstrated. |
| Real transport interruption/recovery | Passed | CDP offline mode in the test browser caused graceful camera stop; restoring connectivity and Start recovered. Server was not stopped. |
| Native speech API | Start/end callbacks after trusted click | Standalone diagnostic utterance `hello`, not a recognized sign; human audibility not confirmed. |
| Production build / targeted lint | Passed | Existing large-bundle warnings remain. |
| Repository-wide lint | **79 errors; not passing** | Pre-existing unrelated findings investigated separately below. |

The **12 Stage D training-dependent tests were skipped** because setup/full experiment execution fits models, which is prohibited. Frozen Stage D artifact integrity was checked by the unchanged Stage E regression and the full backup/hash audit. Skipped tests are not counted as passed. Earlier stage verification writers were not run because they would rewrite protected reports.

## Physical webcam and supported-sign observations

Local headless Chrome used native `navigator.mediaDevices.getUserMedia`, an actual device stream and the running Flask backend. Browser camera permission was granted for automation; OS/device access was not faked. Origin `http://localhost:5175` was a secure context, the page was visible, and mediaDevices/getUserMedia were available. Preview reached readyState **4**, **640×480**, with an attached stream and no native camera error. All **20** uploads received HTTP **200** and genuine `NO_HAND` / Stage F `IDLE`. Tracks ended on Stop.

These were **unsupervised observations**, not labeled gesture trials. A request for live demonstration coordination was made, but no labeled demonstration was supplied during the run. All per-label attempts therefore remain unexecuted:

| Registered label | Controlled demonstrations | Live accepted events in this run | Acceptance assessment |
| --- | --- | --- | --- |
| `fuck off` | 0 | 0 | NOT TESTED with known gesture |
| `hello` | 0 | 0 | NOT TESTED with known gesture |
| `help` | 0 | 0 | NOT TESTED with known gesture |
| `namaste` | 0 | 0 | NOT TESTED with known gesture |
| `ok` | 0 | 0 | NOT TESTED with known gesture |
| `thankyou` | 0 | 0 | NOT TESTED with known gesture |

Zero acceptance here does **not** mean six failed recognition trials or zero accuracy. There was no ground-truth sign to compare. No per-label precision, recall, accuracy, confusion matrix or independent-user generalization can be inferred from these observations. The names alone also do not establish verified static/dynamic gesture definitions.

`NO_HAND` confidence 0.0 is the API's compatibility sentinel, not a Random Forest confidence estimate. In Stage G.1, earlier native frames included low-confidence RF outputs and were correctly rejected; that historical observation is not relabeled as a current Stage H success or correct gesture classification.

Consequently live gesture changes, neutral reset after an accepted sign, intentional repeated signs, nonempty recognized sentence construction and accepted-sign-triggered speech remain **physically unverified**. Their state/interaction logic passed synthetic tests. The gap is missing labeled demonstrations and evidence, not proof that a threshold reduction is needed.

## Workflow coverage

Website loading, real camera acquisition/preview, session creation, JPEG capture/encoding, upload formatting, image decoding, MediaPipe invocation, no-hand handling, Stage F state processing, status rendering and Stop cleanup were verified with actual camera/network/backend activity.

The 42-feature extractor/model pairing and RF inference were verified independently by existing compatibility regressions and read-only profiling on legitimate stored landmark records. The complete image → detected hand → correct supported label → accepted event chain was **not completed in the current native-camera run**, since MediaPipe reported no hand.

Sentence and speech checks:

- Mocked accepted events inserted once; identical event ID did not reinsert or re-speak.
- A new backend event ID allowed intentional repeated words; multiword labels were spoken intact.
- Real API clear confirmed an empty authoritative sentence, replaced the session and cleaned up old state.
- The added Stage H test confirms Stop preserves the last synchronized sentence while rejecting a delayed acceptance.
- React's speech invocation/deduplication passed mocked browser tests. A separate native `SpeechSynthesisUtterance('hello')` emitted start/end callbacks after a trusted CDP click; 199 voices were enumerated. This is not recognized-word evidence or human confirmation of audible output.
- An initial programmatic-click speech probe returned `not-allowed`; repeating with actual trusted input established browser user activation and succeeded. No application speech functionality was weakened or replaced to hide that restriction.

## Actual performance measurements

Measurements below describe the available machine and observed inputs, not guaranteed performance or before/after improvements.

### Native browser session

- Canvas draw/capture median: **0.80 ms** (21 draw calls; one additional discarded/in-progress capture around Stop).
- JPEG encoding median: **36.15 ms** (20 completed encodes), with observed scheduling variability up to **200 ms**.
- Actual API response-header latency: median **49.55 ms**, mean **90.64 ms**, range approximately **28.1–340.1 ms** over 20 successful native uploads. This includes transport and server work; it is not pure model time.
- Effective upload start rate: approximately **5.67 FPS** over the observed session. It did not reach the earlier 8–12 FPS engineering target in this short run.
- Unexpected native upload failures: **0/20**. Expected invalid-request/error tests are not mixed into this rate.
- **Total supported-sign recognition/acceptance latency: not measurable**, because no supported gesture was demonstrated or accepted. API latency must not be presented as sign-acceptance latency.

### Isolated read-only microbenchmarks

These run in a separate process using the existing code/artifacts; production configuration and files are unchanged:

| Operation | Observed timing |
| --- | --- |
| Production pair load | ~97.3 ms |
| Canonical feature extraction | Median ~0.084 ms, 100 iterations |
| RF single-sample inference, production `n_jobs=-1` | Median ~31.43 ms over 18 calls; first ~44.96 ms |
| RF single-sample diagnostic `n_jobs=1` | Median ~12.73 ms over 18 calls |
| MediaPipe initialization | ~108.6 ms |
| MediaPipe blank frame | First ~32.22 ms; warm median ~21.64 ms |
| Stage F synthetic update | Median ~0.0074 ms, 1000 updates |

JPEG decode and RGB conversion timings and full distributions are in `profile.json`. Stored legitimate samples were used for timing only, not model fitting or accuracy estimation. `n_jobs=1` was changed only on an isolated in-memory copy for comparison, then restored; it was never saved, activated or proposed as a proven recognition improvement.

Interpretation: feature extraction and smoothing are small costs in this measurement. RF parallel scheduling has measurable single-frame overhead, while JPEG encoding/browser scheduling and startup/resource conditions also contribute. These millisecond microbenchmarks do **not fully explain** Stage G.1's historical multi-second requests. Live API responses do not expose component timing, so exact attribution inside the running server remains unresolved. Warm no-hand timings cannot predict complex hand-frame or cold-start performance.

Stage F requires three matching observations in a 0.75-second history plus dwell confirmation. For regular arrivals, collecting three samples requires inter-frame spacing of roughly 0.375 seconds or less. Larger spacings can expire evidence even before the 0.75-second gap reset. Thus accepting a slow HTTP request via the warm-up timeout does not guarantee timely stable recognition. Timing defaults were not changed without valid temporal data.

### Resource cleanup

Native tracks ended on Stop, client errors and reconnect cleanup. Disposable sessions were deleted; network-orphaned test sessions were explicitly cleaned up after connectivity returned. Backend `/health` retained `camera.opened=false`; no legacy server-camera stream was opened.

Observed Flask RSS was 75,536 KiB before native activity and 125,584 KiB after Stop; sampled CPU changed from 0.0% to 22.4%. Model/MediaPipe working memory is retained for reuse. These are short process snapshots, not proof of a memory leak or memory-leak absence. Track/session cleanup is verified; long-duration memory stability and concurrent-user load are not certified.

## Error/recovery matrix

| Case | Evidence | Result |
| --- | --- | --- |
| Permission denied | Mocked browser + controller tests | Understandable error, no successful detection shown. Native manual denial not newly forced. |
| Camera unavailable / busy / unsupported | Mocked getUserMedia failures | Safe stopped state and helpful message. Physical unplug/busy-device test not performed. |
| Invalid/empty/corrupt/unsupported/oversized images | Actual HTTP | 400/415/413 as appropriate; no fake prediction. |
| No hand | Native camera + blank software camera with real backend | HTTP 200, NO_HAND/IDLE, no sentence insertion. |
| Low-confidence prediction | Software threshold tests; historical G.1 native observation | Correctly rejected. No fresh Stage H live low-confidence hand frame. |
| Invalid/deleted session | Actual HTTP | 404, no fallback to global/other session. |
| Expired session | Existing injected-clock session tests | State removed and request rejected. Actual 1800-second wall-clock expiry not waited out. |
| Backend unavailable | Mocked fetch/HTTP failures | Safe stop and restart instruction. Backend was not intentionally shut down in Stage H. |
| Network interruption | Real CDP offline transport | Camera stopped, error surfaced, reconnect/Start succeeded. |
| Stale response / stop during processing | Existing tests + added Stage H test | No late sentence/speech update; prior text retained. |
| Repeated frames/events | Actual no-hand uploads + mocked accepted events | No unwanted sentence accumulation; one speech/insertion per accepted event ID. |

## Lint investigation

Repository-wide lint still reports **79** pre-existing errors: 42 `no-unused-vars`, 27 `no-undef`, 5 hook-purity, 3 set-state-in-effect and 2 refresh-export findings. Detection-source targeted lint is clean.

Of the 27 undefined-name findings, 26 are Node/CommonJS globals (`require`, `module`, `process`) flagged by the browser-global ESLint configuration. They are not by themselves evidence of 26 runtime failures. `src/pages/Theme.jsx` also calls `useEffect` without its import; that file is not the current `ThemeCustomization` route. Other findings need scoped review, including JSX/import lint configuration and hook rules. No unrelated file was modified simply to reduce this count. Full lint is explicitly not claimed to pass.

## Files, backup and artifact protection

Verified pre-validation backup: `/Users/ayushtiwari/signsetu-stage-h-backups/20261128T193700Z/manifest.json`. It preserves saved source, pre-existing Git changes, original data/model/encoder and all earlier experiment/report artifacts across the three repositories. Every recorded original file is checked against both its backup and current bytes.

**Existing files modified: none.** New files are Stage H-only test harnesses (`profile-stage-h.py`, `http-stage-h.py`, `browser-stage-h-mocked.mjs`, `live-stage-h.mjs`, `speech-stage-h.mjs`, `validation-stage-h.test.mjs`), `verify_stage_h.py`, and `reports/stage-h-v1/` evidence/reports. No existing Stage B–G.1 tests/reports were overwritten. The mocked desktop screenshot contains a software fixture, not a saved native camera frame. Native frames and landmark samples were not persisted.

Production model, encoder, original CSV, 0.80 threshold, feature ordering and earlier artifacts remain unchanged. No server restart, new development stage, model promotion or deployment occurred.

## Final readiness decision and remaining blockers

**Do not approve final deployment from this evidence.** Required next evidence, under a separately coordinated validation session, is:

1. Known reference gestures for all six registered labels and live demonstrations with recorded expected labels.
2. Correct supported-label acceptance, controlled gesture changes, held-sign duplicate suppression and neutral/repeated-sign behaviour on actual hands.
3. The full accepted-sign → correct sentence → speech path with human audible confirmation.
4. Representative hand-frame latency and stable acceptance despite real timing variability; current no-hand FPS is below the engineering target and prior cold/hand requests were multi-second.

Current live camera/transport success and synthetic acceptance tests do not substitute for those checks. No new training, collection or automatic tuning is authorized or performed. Stage H stops with an honest validation report and explicit blockers rather than declaring the entire recognition application successful.
