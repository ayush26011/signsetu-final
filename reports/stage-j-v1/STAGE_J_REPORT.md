# Stage J — Production Readiness & Deployment Preparation

**Preparation implemented and tested; not ready for public deployment. Nothing deployed or restarted.**

## Architecture and production selection
React browser captures JPEG frames and uses explicit session IDs. Stage E decodes bounded uploads in memory, validates canonical 42 wrist-relative features and uses the unchanged production RF/encoder with threshold 0.80. Stage F is the sole stability authority; accepted events update per-session sentence state. React deduplicates event IDs, synchronizes sentences and speaks complete accepted labels through native speech. Camera stop/unmount cancels requests and releases tracks. HTTPS is mandatory outside localhost.

Use the active `signsetu_dataset/signsetu-dataset` repository with new `production_wsgi:create_app()` and single-worker Gunicorn. The factory reuses existing modules; it does not modify Stage E/F or import the legacy camera server. Legacy backend remains separate and untouched. Authentication is a separate Node `backend/server.js` plus MongoDB; root frontend `server.js` is not the selected auth entrypoint.

## Minimal changes
- `src/pages/Login.jsx`: replace two hardcoded localhost auth URLs with build-time public API base; retain dev fallback and all UI/behaviour.
- Active ML `.gitignore`: append real environment-file exclusions; preserve pre-existing content/conflict markers.
- New frontend, auth and ML `.env.example` files: placeholders only; real `.env` files unchanged.
- New `production_wsgi.py`: fail-closed explicit HTTPS CORS origins, mandatory session identity on recognition routes, debug disabled, generic unexpected-error JSON, reuse unchanged inference/API modules. Old headerless consumers remain compatible with unchanged development entrypoint; opt-in production deliberately requires sessions.
- New `gunicorn.conf.py`: one process, two threads, no preload/reload, internal bind, logs omit query/session/image data.
- New `tests/test_production.py`: nine production-boundary tests.
- New `deployment/nginx.conf.example` and `deployment/README.md`: same-origin HTTPS routing, optional auth proxy, session-creation rate limit and release gates. Template is not enabled.

No hosting vendor selected. Persistent Linux x86_64/Python 3.11 is the proposed target because MediaPipe has native wheels and session state lives in memory. It must be validated before release. No dependency versions changed.

## Verification
84 backend tests passed (75 regression + 9 new); 29 frontend software tests passed. Production build passed with existing large-chunk warnings. Gunicorn config check and an isolated temporary Gunicorn instance passed real health/session/sentence/delete checks; test process terminated. Health verified original RF, 42 features and 0.80 threshold. This smoke did not access a camera or measure sign accuracy. No Stage D retraining tests were executed.

Four gesture acceptance remains based on the user's prior live demonstration: hello, namaste, help, ok. No fresh physical-camera or mobile HTTPS recognition tests were performed in Stage J. thankyou and the sixth label remain in the unchanged model but outside acceptance scope. Exclusion does not silently remove model outputs.

## Security and deployment blockers
- Frontend npm audit: 15 findings (12 high, 2 moderate, 1 low). Auth npm audit: zero reported findings. Full audit outputs are alongside this report. No automatic fixes applied.
- Python direct pinned-package advisory lookup is not a full transitive audit. `pip check` reports MediaPipe 0.10.9 unsupported on this platform. Current environment has both opencv-python and opencv-contrib-python; requirements instead combine headless with MediaPipe's contrib dependency. A clean one-provider native environment and reproducible dependency lock require separate compatibility validation before deployment.
- Production application detection/auth APIs use same-origin URLs. Bundle scan still finds a React Router localhost URL-parsing fallback and Spline gaussian-splat-compression's loopback constant. No claim that all localhost literals are removed; third-party reachability needs investigation before satisfying strict bundle-cleanliness acceptance. No unrelated animation/library code was modified.
- Nginx is unavailable locally; template/TLS validation is pending. MongoDB/auth production connectivity, mobile browser camera/speech, public load capacity and complete abuse protection are unverified.
- Sessions are bearer identifiers, not authenticated accounts; CORS is not authentication. There is a 128-session cap and 1800-second idle TTL with lazy cleanup. Only one worker/replica is supported; restarts lose state. Additional infrastructure limits must be calibrated before public exposure.
- Local environment secret values were compared to build assets without displaying values; detailed counts are in verification.json. No real environment files changed. This limited scan is not a comprehensive secret-security certification.

## Preservation and server status
All backed-up originals except the two explicitly listed integration/config files match their pre-change hashes. No files were deleted. Production dataset, model and encoder are unchanged. Existing frontend PID 27581 and Flask PID 61709 were not restarted; the new production factory is not activated in them. See verification.json for PID observations, all three Git statuses and artifact hashes. Pre-existing user modifications remain intact.

Backup: `/Users/ayushtiwari/signsetu-stage-j-backups/20261129T053254Z/manifest.json`; all backup file hashes verified. Restore only explicitly changed Stage J files if rollback is needed, never bulk-reset user work. Newly added configuration can remain unused; no production model rollback is necessary.

See `deployment/README.md` for environment variables, exact future launch commands, routing, compatibility limitations and release gates. Stage J stops here; no Stage K or deployment initiated.
