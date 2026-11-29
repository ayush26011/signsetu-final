# SignSetu – Final Frontend Application

Welcome to the **SignSetu Frontend Application** repository. This is the web interface for **SignSetu**, a real-time assistive Indian Sign Language (ISL) communication platform that captures hand gestures through a standard webcam, interacts with a hardened machine learning backend, and translates signs into written text and spoken speech.

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Main Features](#main-features)
3. [Application Architecture](#application-architecture)
4. [Technology Stack](#technology-stack)
5. [Repository Structure](#repository-structure)
6. [Prerequisites](#prerequisites)
7. [Installation and Setup](#installation-and-setup)
8. [Backend Integration](#backend-integration)
9. [Webcam Detection — Step by Step](#webcam-detection--step-by-step)
10. [Current Supported Gesture Scope](#current-supported-gesture-scope)
11. [Testing and Verification](#testing-and-verification)
12. [Project Development Stages](#project-development-stages)
13. [Troubleshooting](#troubleshooting)
14. [Security and Privacy](#security-and-privacy)
15. [Known Limitations](#known-limitations)
16. [Future Improvements](#future-improvements)
17. [Credits, Dataset and License](#credits-dataset-and-license)

---

## Project Overview

### What is SignSetu?
**SignSetu** is a client-side web application built with React and Vite that translates hand sign gestures into speech and text. Designed with accessibility and ease of use in mind, it provides an intuitive visual interface that enables non-signers and signers to communicate seamlessly.

### Purpose and Target Users
- **Deaf & Hard-of-Hearing Individuals**: Communicate naturally using sign language gestures without needing an interpreter present.
- **Hearing Peers & Service Workers**: Receive translated sign language in readable sentences and audible spoken English.
- **Developers & Researchers**: A clean, modular reference implementation for integrating browser-based video capture with MediaPipe and scikit-learn machine learning backends.

### User Journey
1. The user navigates to the detection interface (`/detection`).
2. The user grants browser camera permission and starts the camera preview.
3. The frontend captures lightweight JPEG frames from the camera feed and streams them to the Flask/WSGI ML backend.
4. The backend processes landmarks, evaluates confidence, and applies temporal stability filtering.
5. When a gesture is confirmed stable, the backend updates the session sentence and emits an accepted event.
6. The frontend displays the recognized sign, appends it to the cumulative sentence, adds it to the detection history log, and speaks the word aloud using the browser's native speech synthesis.

---

## Main Features

### Implemented & Verified in Source Code
- **Browser-Managed Camera Lifecycle**:
  - Secure camera acquisition via `navigator.mediaDevices.getUserMedia`.
  - Native video preview element with horizontal mirroring (`transform: scaleX(-1)`) for natural self-viewing.
  - Switch camera button supporting mobile front/environment camera toggling.
  - Automatic stream track release and teardown upon navigation, tab hiding (`visibilitychange`), or manual stop.
- **Bounded Frame Streaming & Throttling**:
  - Offscreen canvas captures bounded JPEG frames ($640 \times 480$ ideal, quality 0.75, $< 2\text{ MB}$).
  - Strictly serialized requests: only one in-flight prediction request is scheduled at any time.
  - Dedicated initial frame warm-up timeout ($20\text{s}$) to allow backend MediaPipe initialization, falling back to $5\text{s}$ per frame.
- **Real-Time Gesture & Stability Display**:
  - Displays live raw label prediction, confidence percentage, hand presence indicator, and stability state (`OBSERVING`, `STABLE`, `ACCEPTED`, `COOLDOWN`).
  - Authoritative backend sentence synchronization.
  - Rolling history log of the last 10 accepted events with timestamps.
- **Text-to-Speech (TTS) Integration**:
  - Native browser `window.speechSynthesis` integration.
  - Automatically speaks newly accepted gestures once without stutter or duplicate speech.
  - Manual buttons to re-speak the entire sentence or copy the sentence text to the clipboard.
- **Session-Based Isolation & Recovery**:
  - Creates dedicated backend sessions via `POST /sessions` with `X-SignSetu-Session` headers.
  - Safe error recovery on network drops, expired sessions, or camera disconnections.
  - Replaces sessions cleanly upon sentence clear (`POST /clear`) to prevent stale in-flight responses from re-populating the UI.

---

## Application Architecture

```mermaid
flowchart TD
    subgraph Browser ["React / Vite Frontend Client"]
        User["User Camera Stream"] --> VideoElem["<video> Preview"]
        VideoElem --> CanvasCapture["Offscreen Canvas (Bounded JPEG)"]
        CanvasCapture --> Controller["DetectionController (Throttled Loop)"]
        Controller --> APIClient["DetectionApi (HTTP Client)"]
        
        APIClient -->|X-SignSetu-Session| SessionMgmt["Session State"]
        APIClient -->|Speech Trigger| WebSpeech["Web Speech API (TTS)"]
        APIClient -->|Sentence / Status| ReactState["useLiveDetection Hook State"]
        ReactState --> LiveDetectionUI["LiveDetection.jsx Page View"]
    end

    subgraph BackendGateway ["Flask / Gunicorn Backend Gateway"]
        APIClient -->|POST /predict (Multipart Image)| FlaskRouter["production_wsgi.py / app.py"]
        FlaskRouter --> ImgProcessor["signsetu_ml.image_input"]
        ImgProcessor --> MediaPipe["MediaPipe Hands (21 Landmarks)"]
        MediaPipe --> FeatureNorm["signsetu_ml.features (42-Wrist Relative)"]
        FeatureNorm --> ModelInference["signsetu_ml.inference (RF 300 Trees)"]
        ModelInference --> StabilityCheck["signsetu_ml.stability (StabilityEngine)"]
        StabilityCheck -->|ACCEPTED Event + Sentence| FlaskRouter
    end
```

### Architectural Responsibilities
- **Frontend Layer**: Captures images, renders preview, tracks UI status, coordinates speech synthesis, and handles graceful network recovery.
- **Gateway Layer**: Manages CORS headers, enforces session authentication, parses multipart form data, and logs errors safely.
- **ML / Stability Layer**: Detects 21 3D hand landmarks, normalizes to wrist coordinates, scores class probabilities, and manages temporal hysteresis (confirmation delay and duplicate cooldown).

---

## Technology Stack

### Frontend Core
- **Framework**: [React 19](https://react.dev/) (`react@^19.2.4`, `react-dom@^19.2.4`)
- **Build Tool & Dev Server**: [Vite 8](https://vitejs.dev/) (`vite@^8.0.0`, `@vitejs/plugin-react@^6.0.0`)
- **Routing**: [React Router 7](https://reactrouter.com/) (`react-router-dom@^7.13.1`)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/) (`tailwindcss@^4.2.1`, `@tailwindcss/postcss@^4.2.1`)
- **Animations & Icons**: [Framer Motion](https://www.framer.com/motion/) (`framer-motion@^12.36.0`), [Lucide React](https://lucide.dev/) (`lucide-react@^0.577.0`), [GSAP](https://gsap.com/) (`gsap@^3.14.2`), [Spline Runtime](https://spline.design/) (`@splinetool/react-spline@^4.1.0`)

### Browser Native APIs
- **Camera Access**: `navigator.mediaDevices.getUserMedia`
- **Frame Rendering**: HTML5 Canvas (`OffscreenCanvas` / `HTMLCanvasElement.toBlob`)
- **Speech Synthesis**: `window.speechSynthesis` / `SpeechSynthesisUtterance`
- **Clipboard**: `navigator.clipboard.writeText`

### Testing & Linting
- **Test Runner**: Node.js Native Test Runner (`node --test`)
- **Linting**: ESLint 9 (`eslint@^9.39.4`)

---

## Repository Structure

```
signsetu-final/
├── README.md                 # This documentation
├── index.html                # Vite application HTML entrypoint
├── package.json              # NPM scripts, dependencies and metadata
├── package-lock.json         # Pinned dependency lockfile
├── postcss.config.js         # PostCSS configuration for Tailwind CSS
├── tailwind.config.js        # Tailwind CSS theme configuration
├── vite.config.js            # Vite configuration with backend proxy definitions
├── eslint.config.js          # ESLint flat configuration
├── .env.example              # Public build-time environment variable templates
├── backend/                  # Node.js authentication microservice
│   ├── .env.example          # Auth microservice environment templates
│   ├── package.json          # Node auth dependencies (Express, Mongoose, JWT)
│   ├── server.js             # Auth server entrypoint (port 5001)
│   ├── models/               # MongoDB models (User.js)
│   └── routes/               # Express auth routes (auth.js)
├── deployment/               # Production deployment templates & guide
│   ├── README.md             # Production setup guide (Linux, Gunicorn, Nginx)
│   └── nginx.conf.example    # Reverse proxy template with TLS & WebSocket support
├── reports/                  # Verification audit reports across all stages
│   ├── stage-g-v1/           # Frontend camera acquisition & linting reports
│   ├── stage-g1-v1/          # Live backend HTTP check & browser test reports
│   ├── stage-h-v1/           # Native speech, profile & browser test reports
│   ├── stage-h1-v1/          # 4-gesture acceptance evidence report
│   ├── stage-j-v1/           # Production build, bundle scan & security audits
│   ├── stage-i1-v1/          # Complete repository integration preparation report
│   └── readme-v1/            # README audit report
├── src/                      # Frontend source code
│   ├── App.jsx               # Main React application route structure
│   ├── main.jsx              # React DOM mounting entrypoint
│   ├── index.css             # Global CSS styles
│   ├── modals.css            # Modal styling
│   ├── assets/               # Static video assets and illustrations
│   ├── components/           # UI layout and interactive components
│   │   ├── layout/Navbar.jsx
│   │   └── layout/Footer.jsx
│   ├── context/              # React Context providers (UserContext, NotificationContext)
│   ├── detection/            # Core detection engine & API client
│   │   ├── api.js            # HTTP client for REST recognition API
│   │   ├── controller.js     # Throttled camera loop, stream release & event dispatch
│   │   └── useLiveDetection.js # Custom React hook bridging controller and UI
│   └── pages/                # Page views
│       ├── Home.jsx
│       ├── LiveDetection.jsx # Live camera detection interface
│       ├── Login.jsx         # User login / signup page
│       ├── About.jsx
│       └── ...
├── tests/                    # Frontend unit and integration test suite
│   ├── backend-contract.test.mjs  # Tests API client contract against mock backend
│   ├── detection.test.mjs         # Tests controller lifecycle, throttling & speech
│   ├── warmup-g1.test.mjs         # Tests initial frame timeout behavior
│   └── validation-stage-h.test.mjs# Tests sentence synchronization & event isolation
├── verify_stage_g.py         # Python verification script for Stage G
└── verify_stage_h.py         # Python verification script for Stage H
```

---

## Prerequisites

Before setting up the frontend, ensure your environment meets the following requirements:
- **Node.js**: `v20.x` or later (tested on Node v20/v22).
- **Package Manager**: `npm` v10+ (included with Node.js).
- **Webcam**: Built-in laptop webcam or USB camera.
- **Supported Browser**: Chrome, Edge, Safari, or Firefox with WebRTC (`getUserMedia`) and Web Speech API support.
- **SignSetu ML Backend**: The Python Flask/WSGI backend running locally on port `5002` (development) or served via reverse proxy (production).

---

## Installation and Setup

### Step 1: Clone the Repository
```bash
git clone https://github.com/ayush26011/signsetu-final.git
cd signsetu-final
```

### Step 2: Install Node Dependencies
```bash
npm install
```

### Step 3: Configure Environment Variables
Copy the example environment file:
```bash
cp .env.example .env
```
In development, leaving `VITE_SIGNSETU_API_URL` blank will cause the frontend to automatically connect to `http://localhost:5002`.

### Step 4: Start the Frontend Development Server
```bash
npm run dev
```
The terminal will display the local development URL:
```
  VITE v8.0.0  ready in 240 ms

  ➜  Local:   http://localhost:5175/
  ➜  Network: use --host to expose
```

### Step 5: Open the Application
Navigate to the live detection page in your browser:
```
http://localhost:5175/detection
```

### Step 6: Stopping the Server
To stop the Vite development server, press `Ctrl + C` in the terminal.

---

## Backend Integration

The frontend communicates with the SignSetu Machine Learning Backend over HTTP/REST.

### Development Proxy vs. Direct URL
- **Development Mode**: By default, `useLiveDetection.js` detects `import.meta.env.DEV` and directs requests to `http://localhost:5002`. Additionally, `vite.config.js` configures proxy forwarding for `/predict`, `/sentence`, `/clear`, and `/video`.
- **Production Mode**: Build the application using `npm run build`. In production, set `VITE_SIGNSETU_API_URL` to your public API gateway domain or use a reverse proxy (e.g., Nginx) that routes `/predict` and `/sessions` to the backend.

### Backend Endpoints Used by the Frontend

| Endpoint | Method | Header | Description |
| :--- | :--- | :--- | :--- |
| `/health` | `GET` | None | Verifies that backend model (`sign_model.pkl`), 42 features, and 0.80 threshold are active. |
| `/sessions` | `POST` | None | Creates a new isolated inference session (`session_id`). |
| `/sessions/current` | `GET` | `X-SignSetu-Session: <id>` | Inspects current session state, sentence array, and stability status. |
| `/predict` | `POST` | `X-SignSetu-Session: <id>` | Uploads a JPEG image frame as multipart form data; returns recognition state. |
| `/sentence` | `GET` | `X-SignSetu-Session: <id>` | Retrieves the authoritative synchronized sentence string. |
| `/clear` | `POST` | `X-SignSetu-Session: <id>` | Clears the session sentence and re-arms the recognition engine. |
| `/sessions/current` | `DELETE`| `X-SignSetu-Session: <id>` | Cleans up and releases session memory on the backend. |

### Error Handling & Disconnection
- If the backend is offline when the user clicks **Start**, the UI displays:
  `"Cannot reach the detection backend. Check the connection and press Start."`
- If a camera frame times out, the controller recovers cleanly without hanging.
- If a session expires on the server (1800s TTL), the user is prompted to reconnect with a fresh session.

---

## Webcam Detection — Step by Step

1. **Start the ML Backend Server**:
   In your separate backend repository:
   ```bash
   python3 app.py
   ```
   Confirm that the server is listening on port `5002`.

2. **Open Detection in Browser**:
   Visit `http://localhost:5175/detection`.

3. **Grant Camera Permissions**:
   Click the **Start** button. When the browser prompts for camera access, click **Allow**.

4. **Observe Video Preview**:
   Your camera feed appears in the main viewport. An animated scanning line indicates that detection is active.

5. **Perform a Sign Gesture**:
   Hold your hand in front of the camera and form one of the supported signs (e.g., `hello` or `namaste`).

6. **Monitor Status & Confidence**:
   - The status bar displays real-time feedback:
     `OBSERVING · Hand detected · Raw: hello (94%)`
   - When held steady, the status shifts to `STABLE` and then `ACCEPTED`.

7. **Review Sentence & Speech**:
   - The word `hello` is appended to the sentence box.
   - The browser automatically speaks *"hello"*.
   - A new entry is added to the **Detection History** sidebar.

8. **Build Multi-Word Sentences**:
   Drop your hand to neutral for approximately 1 second, then show `help`. The sentence updates to:
   `hello help`

9. **Clear Sentence**:
   Click the **Reset** icon (circular arrow) to clear the accumulated sentence and start fresh.

10. **Stop Camera**:
    Click the **Stop** button. The camera stream is immediately released, and the webcam indicator light on your computer turns off.

---

## Current Supported Gesture Scope

The frontend stability client is verified for **four core Indian Sign Language gestures**:

1. **`hello`**: Open palm held upright with fingers extended.
2. **`namaste`**: Palms pressed together or traditional single-hand greeting salute.
3. **`help`**: Flat palm facing upward or supportive fist gesture.
4. **`ok`**: Thumb and index finger touching in an 'O' shape with remaining three fingers upright.

### Prediction vs. Acceptance
- **Raw Prediction**: Every frame generates a raw model classification.
- **Accepted Gesture**: A gesture is only *accepted* into the sentence when:
  1. Prediction confidence is $\ge 0.80$.
  2. The same gesture is sustained across consecutive observation frames.
  3. The gesture is not currently in a duplicate cooldown latch.
- Single noisy frames or rapid transitions are ignored by design.

---

## Testing and Verification

The frontend codebase contains automated tests covering API contracts, stream lifecycles, and event processing.

### Run Automated Unit & Contract Tests
```bash
# Run all core frontend detection tests
node --test tests/detection.test.mjs tests/backend-contract.test.mjs tests/warmup-g1.test.mjs tests/validation-stage-h.test.mjs
```
*Current test status*: **29 tests passing**, 0 failed.

### Run Production Build Verification
```bash
npm run build
```
Confirms that all Vite and Tailwind assets compile without syntax, bundling, or type errors.

### Run Code Linting
```bash
npm run lint
```

### Verification Categories
To ensure honest documentation, test results are separated into distinct verified categories:
- **Automated Contract Tests**: 29 automated tests verifying mock Flask contract handling, stream cleanup, and speech triggers.
- **Live Integration Tests**: Verified HTTP checks against a running local backend (`reports/stage-g1-v1/`).
- **Physical Acceptance Evidence**: 4 gestures verified in user trials (`reports/stage-h1-v1/STAGE_H1_REPORT.md`).
- **Physical Speech Audibility**: Web Speech API execution is verified programmatically; physical sound level depends on the user's local operating system audio settings.

---

## Project Development Stages

| Stage | Milestone | Verified Outcomes |
| :--- | :--- | :--- |
| **Stage G** | Frontend Camera Integration | Clean camera acquisition via `getUserMedia`, frame bounding, offscreen canvas encoding. |
| **Stage G.1** | Live API Contract Verification | Real Flask backend contract validation, health checks, session creation, and warmup timeouts. |
| **Stage H** | End-to-End Browser Validation | Native speech synthesis integration, UI accessibility attributes, multi-camera toggling. |
| **Stage H.1** | Four-Gesture Acceptance Verification | User trials confirming end-to-end acceptance for `hello`, `namaste`, `help`, and `ok`. |
| **Stage J** | Deployment Preparation | Production WSGI configuration, Nginx templates, bundle size audit, CORS policy. |
| **Stage I.1** | Full Repository Integration | Cross-repository dependency mapping, regression suite audit, and integration PR preparation. |

---

## Troubleshooting

### 1. "Camera permission denied"
- **Cause**: Browser or operating system blocked camera access.
- **Solution**: Click the lock icon in your browser's address bar, set **Camera** to *Allow*, and refresh the page. On macOS, check *System Settings > Privacy & Security > Camera* and enable your browser.

### 2. "Cannot reach the detection backend"
- **Cause**: The Flask/WSGI backend server is not running or listening on the expected port.
- **Solution**: Confirm your Python backend is active by visiting `http://localhost:5002/health` in your browser. Ensure the response returns `{"status": "ok"}`.

### 3. "Camera is unavailable or in use by another application"
- **Cause**: Another app (Zoom, Teams, FaceTime) has locked the webcam.
- **Solution**: Close all other video-enabled applications and click **Start** again.

### 4. Gestures Not Registering / Low Confidence
- **Cause**: Poor lighting, hand partially cut off, or non-standard hand position.
- **Solution**: Ensure your hand is centered in the frame with good lighting. Hold the gesture steady for at least 0.5 seconds.

### 5. Speech Output Silent
- **Cause**: System audio muted or browser text-to-speech engine inactive.
- **Solution**: Check your computer's speaker volume. Some Linux installations require `speech-dispatcher` or `espeak` installed.

---

## Security and Privacy

- **Camera Data Never Saved**: Video frames are processed in memory and immediately discarded. The application **does not record, save, or store video files** or photos on disk or in the cloud.
- **Landmark Privacy**: Hand images are converted into abstract geometric landmark coordinates; raw biometric facial data is not captured.
- **Zero Hardcoded Secrets**: All environment variables use public prefixes (`VITE_*`). No API secrets, database passwords, or private keys exist in the frontend bundle.
- **HTTPS Enforced in Production**: Browsers require HTTPS to access camera hardware outside of `localhost`. Production deployments must be secured with TLS certificates.

---

## Known Limitations

1. **Static Gesture Scope**: The current machine learning model recognizes static hand poses. Continuous movement or dynamic phrases (e.g., waving) are not yet supported.
2. **Four Verified Gestures**: Acceptance is currently limited to `hello`, `namaste`, `help`, and `ok`. Legacy labels (`thankyou`) are excluded from active acceptance.
3. **Lighting & Background Sensitivity**: High backlight or low contrast can degrade MediaPipe hand landmark detection accuracy.
4. **Localhost Network Scope**: By default, development servers listen on `localhost` and cannot be accessed from external mobile devices without configuring `--host` and a local HTTPS certificate.

---

## Future Improvements

- Client-side WebAssembly (Wasm) inference to run MediaPipe and ML models directly in the browser without network latency.
- Multi-hand recognition supporting complex two-handed sign language signs.
- Offline Progressive Web App (PWA) support for mobile and desktop use without internet access.
- Dark mode toggle and customizable speech synthesis voices.

---

## Credits, Dataset and License

- **Developed for**: SignSetu Project
- **Frontend Framework**: [React](https://react.dev/) & [Vite](https://vitejs.dev/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **ML / Dataset Repository**: [SignSetu Dataset Repository](https://github.com/ayush26011/signsetu-dataset.git)
- **License**: Private / Proprietary (refer to repository owner for licensing terms).
