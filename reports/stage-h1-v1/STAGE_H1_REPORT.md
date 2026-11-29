# Stage H.1 — Hand detection blocker investigation

Status: user-supplied live screenshot now demonstrates accepted output for four registered labels. The earlier NO_HAND observations are limited to the diagnostic frames; a universal hand-detection failure is not supported. No application fix, threshold change or model change has been made.

## Confirmed trace

Browser video is drawn into an unmirrored canvas; CSS mirrors only the preview. The canvas encodes JPEG at quality 0.75. Flask validates/decodes to three-channel uint8 BGR. The production processor flips once and converts BGR to RGB before MediaPipe. An empty `multi_hand_landmarks` list becomes `NO_HAND`; canonical 42-feature extraction and RF inference are not invoked for that frame. Invalid coordinates, quality rejection, decoder errors and graph failures have distinct error/rejection paths and do not silently become `NO_HAND`.

Stage C and E share flip-then-BGR-to-RGB preprocessing. Stage C uses tracking mode and maximum two hands; collection rejects unsuitable multi-hand samples. Stage E uses independent static frames and maximum one hand, avoiding cross-session tracking history. Both specify detection and tracking confidence 0.75, with default model complexity 1. Production classifier acceptance remains 0.80, a different gate after hand detection.

## First controlled diagnostic

The user confirmed availability and readiness for an open-palm diagnostic. Three camera frames were sent to the genuine backend and analyzed transiently in a separate process using production modules. No image file or landmark training row was saved. A first harness attempt failed because multipart wrapping converts a Blob to a File; only the new diagnostic harness's metadata association was corrected. That failed attempt is not counted as a successful pipeline test or an application bug.

Successful trial 1 produced:

- Three valid 640×480 JPEG images, decoded as `[480, 640, 3]`, uint8 BGR.
- Exact SHA-256 agreement between browser raw RGB bytes and lossless PNG decode after BGR→RGB conversion. This establishes pixel/channel integrity for the lossless control.
- JPEG bytes used by the diagnostic matched the browser upload bytes; JPEG versus lossless mean absolute pixel error was approximately 0.28, 1.95 and 1.92 intensity levels.
- Frame 0 was nearly black: mean grayscale 1.63/255, with 99.9997% of pixels below 20. Its transient preview visibly showed severe underexposure; a complete hand could not be confirmed.
- Frames 1 and 2 had mean grayscale 114.19 and 114.62, standard deviation about 73, and much more image detail. A startup exposure transient is confirmed, but it does not explain all subsequent no-hand observations.
- Real API responses: all HTTP 200, `NO_HAND`; the third frame reached a neutral reset. No sign was accepted.
- Production JPEG/mirrored RGB, lossless PNG/mirrored RGB, JPEG/unmirrored RGB, deliberately wrong BGR negative control, and Stage C tracking-mode RGB each returned zero hands on all three diagnostic frames.
- MediaPipe 0.10.9 initialized successfully; no graph exception occurred. No landmark list was available.

These results rule out corrupted upload/decoding, an accidental channel conversion error, or JPEG-only loss as an explanation for these samples. They do not prove that a correctly positioned visible hand was present in the two bright frames, nor prove that MediaPipe can detect every supported pose. Failure in a wrong-color negative control is not evidence that wrong colors are acceptable.

A second three-frame comparison is prepared with a diagnostic-only 2.5-second camera exposure settling wait and a transient view of the final bright frame. It awaits the user's Ready response; the camera is currently released. No production warm-up delay was added on this evidence alone.

## Software assertions executed

Six tests passed: exact one-time mirror and BGR→RGB transformation, lossless decode preservation, corrupt input rejected, invalid landmark count distinguished from no hand, collapsed-hand quality rejection distinguished from no hand, and MediaPipe exceptions surfaced as processing errors.

## Additional evidence and boundaries

Stage G.1's recorded native test previously returned four `REJECTED_CONFIDENCE` outcomes and two `NO_HAND` outcomes. Under the unchanged production service, the former requires valid hand features and RF inference. Thus a permanent universal inability of this pipeline to detect any hand is not supported by the existing evidence. The actual reason for each current no-hand frame still requires a visible-hand positive control.

No six-label acceptance trial can be honestly completed until hand presence/detection is confirmed and the user demonstrates the existing trained gestures. No false predictions, fabricated confidence values, arbitrary threshold reduction or new gestures were introduced.

Backup: `/Users/ayushtiwari/signsetu-stage-h1-backups/20261128T200624Z/manifest.json`. Existing application files and earlier reports remain unchanged. New diagnostic scripts and H.1 metrics are separate. Final verification and readiness conclusions will be completed after the pending controlled comparison or an explicit decision to stop it.


## Updated evidence — user live screenshot, 29 November 2026

The user reports that signs are being recognized easily and supplied a screenshot of `localhost:5175/detection`. Visible sentence output is `ok hello hello help hello namaste`; incremental history shows the sentence growing. The status includes `Accepted: namaste`.

This provides user-supplied visual evidence of accepted output and sentence/history accumulation for **four distinct existing labels: ok, hello, help, namaste**. Given the inspected frontend's accepted-event-only update path, the screenshot is consistent with Stage F acceptance reaching React and sentence construction. It is not a replayed or independently instrumented agent test, and does not establish accuracy across all gestures/users.

The simultaneous `No hand detected / IDLE` status refers to the current frame; `Accepted: namaste` retains the last accepted sign. Those two displays are compatible and are not evidence of a failed recognition pipeline. The screenshot alone does not establish whether the repeated hello tokens followed deliberate neutral/gesture transitions, so duplicate prevention correctness is not inferred from those repetitions.

Correction to the earlier investigation framing: hand detection is **not universally blocked**. All-NO_HAND diagnostic samples were insufficient to generalize to the user's live workflow. The confirmed initial exposure transient remains a sample-specific finding, not a proven explanation for every no-hand frame.

Still unverified from this screenshot: `thankyou` and `fuck off`, exact correspondence between each demonstrated pose and its expected label, confidence scores at acceptance, repeat/neutral timing, and audible speech. No speculative code or threshold fix is warranted on the new evidence. The pending additional camera capture is no longer necessary merely to prove that the pipeline can accept signs; no new camera session was opened for this update.
