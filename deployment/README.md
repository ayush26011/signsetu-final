# Stage J deployment preparation (not deployed)

Use a persistent Linux x86_64 host with Python 3.11, Nginx TLS termination, Node for the build/auth API, and MongoDB for authentication. No hosting vendor was selected: persistent processes are required by native MediaPipe and in-memory recognition sessions; edge functions and autoscaled ephemeral workers are unsuitable for this implementation.

## Required topology

HTTPS browser → Nginx → Vite `dist/` static assets; exact `/health`, `/sessions`, `/sessions/current`, `/predict`, `/sentence`, `/clear` routes → active ML `production_wsgi:create_app()` on internal port 8000. `/api/` → existing `backend/server.js` Node authentication service on internal port 5001. Database access stays private. Do not launch the legacy ML repository or root frontend `server.js`. Development `app.py` and its server-owned `/video` camera remain unchanged and are not exposed by this production template.

The opt-in production factory requires explicit session headers on recognition routes. Current Stage G sends these headers. Old headerless API clients must remain on the unchanged development/legacy service; never route them silently to another user's sentence. Image and prediction response contracts reuse Stage E/F unchanged.

## Release gates (must resolve before public deployment)

1. Resolve the npm audit findings with reviewed dependency upgrades and rerun regression/build/security checks. No dependencies were changed in Stage J.
2. Resolve the Python environment reproducibly: original requirements pin opencv-python-headless, but MediaPipe requires opencv-contrib-python. Both own `cv2`. The existing machine also has two OpenCV providers. Select one compatible provider in a separately reviewed dependency change, lock transitive packages, and test native inference on the target Linux host. Current requirements are not a validated clean production lockfile.
3. Validate Nginx configuration, TLS certificates, request limits and mobile Safari/Chrome camera/speech behaviour on the real HTTPS staging host. Nginx is not installed here; template syntax has not been runtime-tested.
4. Add infrastructure-level prediction rate/concurrency limits appropriate to measured capacity. The template limits session creation, not all traffic. CORS is not authentication; anonymous session tokens are bearer credentials. Public abuse resistance/load capacity remain unverified.
5. Configure MongoDB, a unique random JWT secret, private networking, process supervision and monitoring. Full authentication/database production connectivity is not tested here.

## Environment

`.env.example` files contain placeholders only. Never overwrite real `.env` files. Vite `VITE_*` values are public and embedded at build time; no secrets belong there. Blank frontend API bases mean same-origin proxy; for separate origins use explicit HTTPS API URLs and rebuild. Keep `SIGNSETU_ALLOWED_ORIGINS` to comma-separated exact HTTPS origins, without trailing slash. Export ML variables through the service manager: the WSGI entrypoint does not load `.env` automatically. Node authentication reads dotenv and needs `PORT=5001`, `CLIENT_URL`, `MONGODB_URI`, `JWT_SECRET`.

## Commands for a future reviewed release (not executed as deployment)

After dependency remediation in an isolated virtual environment, from the active ML repository:

```sh
export SIGNSETU_ALLOWED_ORIGINS=https://YOUR_DOMAIN
export SIGNSETU_BIND=127.0.0.1:8000
python -m gunicorn --check-config -c gunicorn.conf.py 'production_wsgi:create_app()'
python -m gunicorn -c gunicorn.conf.py 'production_wsgi:create_app()'
```

Use exactly **one worker and one replica**. Two threads share a locked inference pipeline; they do not double inference capacity. Do not use Gunicorn reload or preload. Sessions expire after 1800 seconds of inactivity and cleanup occurs lazily on access/creation; cap is 128 sessions. Restarts lose sentences/recognition state; frontend must create a fresh session. Shared session storage is required before horizontal scaling.

From the frontend, run `npm ci` then `npm run build` after dependency review; serve `dist/` using the Nginx template. Never expose Vite development/preview servers as the production server. From `backend/`, install the reviewed lockfile, configure private environment variables and run `npm start` under supervision. Replace all Nginx placeholders and run `nginx -t` before enabling it. Bind backend ports internally only. This document is preparation, not approval to deploy.

## Verification and rollback

Verify `/health` reports ready, the original RF/encoder hashes and threshold 0.80. Create a session, upload JPEG/PNG using `image` and `X-SignSetu-Session`, inspect accepted events, sentence, speech and camera cleanup using the actual browser. Test four accepted labels: hello, namaste, help, ok. The other two model labels remain intact but outside current acceptance scope; they are not filtered out by this release.

Production factory catches unexpected exceptions with generic JSON errors; logs omit uploaded data and session headers. Images are decoded in memory, never stored. Browser HTTPS and user permission are required. Speech availability and audibility depend on the browser/device.

Rollback preparation: use the verified Stage J backup manifest referenced in the report to restore only Stage J-modified files, checking hashes first. Do not bulk-reset repositories or overwrite pre-existing user work. Production model and encoder need no rollback because they were never replaced. No running process was restarted during Stage J.

References: [Vite environment variables](https://vite.dev/guide/env-and-mode), [Gunicorn settings](https://gunicorn.org/reference/settings/), [MediaPipe 0.10.9 wheels](https://pypi.org/project/mediapipe/0.10.9/), [OpenCV package selection](https://pypi.org/project/opencv-python-headless/).
