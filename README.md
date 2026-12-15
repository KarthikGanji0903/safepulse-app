# AegisSafe | Intelligent Emergency Detection Platform

[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)
[![React 19](https://img.shields.io/badge/React-19.3.0-61dafb.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.3.4-646cff.svg)](https://vitejs.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-v13-ffca28.svg)](https://firebase.google.com/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-v3.4-38bdf8.svg)](https://tailwindcss.com/)

An autonomous personal safety application engineered with browser-edge computer vision, acoustic distress keyword recognition, interactive OpenStreetMap geolocation tracking, and trusted Firebase Cloud incident orchestration.

---

## 1. Project Overview & Objectives

**AegisSafe** protects individuals—particularly seniors, lone workers, and vulnerable individuals—against severe unwitnessed accidents and distress events without requiring dedicated hardware wearables:

1. **AI-Based Fall Detection**: Tracks 33 body landmarks across consecutive frames directly inside the browser using MediaPipe Pose. Detects torso angle deviations, collapsed recumbent postures, and kinematic drop velocities.
2. **Acoustic Distress Matching**: Continuously listens for critical emergency phrases (*"Help"*, *"Rescue"*, *"Save me"*, *"Emergency"*, *"I need help"*) using normalized client-side speech recognition.
3. **30-Second False-Positive Grace Window**: When an anomaly is suspected, a 30-second audio-visual countdown is triggered with a prominent **"I'm Okay — Cancel Alert"** button to eliminate false alarms.
4. **Interactive GPS Cartography**: Pinpoints exact latitude, longitude, and accuracy radius using Leaflet and OpenStreetMap.
5. **Guardian Notification Dispatch**: Escalates confirmed incidents to configured private emergency contacts via SMS, voice calls, and email through Firebase Cloud Functions.
6. **Lost-Phone Assistance**: Broadcasts last-known authorized coordinates and activates a client-side acoustic locator siren.

---

## 2. Technology Stack & Mandatory Constraints

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Development Environment** | Google Antigravity IDE | Project creation, terminal operations, debugging |
| **Frontend Framework** | React 19 (Pure JavaScript `.js` files) | Component rendering & reactive UI state |
| **Bundler** | Vite 8 + Rolldown | High-speed ESM compilation & dev server |
| **Styling** | Vanilla Tailwind CSS (Dark Navy & Electric Cyan) | Design tokens, glassmorphism, responsive grids |
| **Motion** | Framer Motion | Fluid state transitions & beacon animations |
| **Icons** | Lucide React | Modern visual iconography |
| **Navigation** | React Router v7 | Protected routing & navigation workflows |
| **Cartography** | Leaflet & OpenStreetMap | Satellite positioning & incident mapping |
| **Telemetry Analytics** | Recharts | Incident volume, type distributions & ratios |
| **Vision AI** | MediaPipe Tasks Vision (`@mediapipe/tasks-vision`) | In-browser 33-point pose landmark estimation |
| **Voice AI** | Web Speech API & Web Audio API | Speech acoustics & synthesized emergency sirens |
| **Backend Platform** | Firebase Cloud Platform | Identity, database, security rules & functions |

> **Strict Architectural Rules**:
> - Pure JavaScript only (`.js` files). No `.jsx` or `.tsx` files.
> - No Django, Flask, or separate custom backend servers.
> - No MySQL or Docker containers.
> - Client-edge privacy: Zero remote video storage; audio and video are processed exclusively in volatile browser memory.

---

## 3. System Architecture

```
+-----------------------------------------------------------------------------------+
|                                  BROWSER CLIENT                                   |
|                                                                                   |
|  +--------------------+   +-----------------------+   +------------------------+  |
|  | MediaPipe Vision   |   | Web Speech Acoustics  |   | Geolocation API        |  |
|  | Pose Landmarker    |   | Keyword Normalizer    |   | Accuracy Telemetry     |  |
|  +---------+----------+   +-----------+-----------+   +-----------+------------+  |
|            |                          |                           |               |
|            +--------------------------+---------------------------+               |
|                                       |                                           |
|                                       v                                           |
|  +-----------------------------------------------------------------------------+  |
|  |                   REUSABLE EMERGENCY STATE MACHINE                          |  |
|  |      IDLE -> SUSPECTED -> COUNTDOWN (30s) -> CONFIRMED -> NOTIFYING         |  |
|  +-------------------------------------+---------------------------------------+  |
|                                        |                                          |
|                          Cancellation  |  Auto-Confirmation                      |
|                         "I'm Okay"     |  on 0s Expiration                       |
+----------------------------------------+------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
|                             FIREBASE CLOUD BACKEND                                |
|                                                                                   |
|  +---------------------+   +----------------------+   +------------------------+  |
|  | Firebase Auth       |   | Cloud Firestore      |   | Cloud Storage          |  |
|  | Token Verification  |   | Security Rules Gated |   | Encrypted Vault        |  |
|  +---------------------+   +-----------+----------+   +------------------------+  |
|                                        |                                          |
|                                        v                                          |
|  +-----------------------------------------------------------------------------+  |
|  |                     FIREBASE CLOUD FUNCTIONS                                |  |
|  |   - Server-side transition validation                                       |  |
|  |   - Deduplication & Idempotency Check                                      |  |
|  |   - Multi-Channel Dispatch (Twilio SMS / SendGrid Email / Voice / Sandbox)  |  |
|  |   - Audit Logging & Delivery Verification                                   |  |
|  +-------------------------------------+---------------------------------------+  |
|                                        |                                          |
|                                        v                                          |
|  +-----------------------------------------------------------------------------+  |
|  |                      CONFIGURED GUARDIAN CONTACTS                           |  |
|  |        - SMS Delivery        - Voice Alerts        - Email Dispatch         |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
```

---

## 4. Local Environment Setup & Startup

### Step 1: Open Terminal in Google Antigravity IDE (Windows PowerShell)

Ensure Node.js v18+ is installed on your system:

```powershell
node -v
npm.cmd -v
```

### Step 2: Install Project Dependencies

```powershell
npm.cmd install
```

### Step 3: Run the Automated Test Suite

```powershell
npm.cmd test
```

### Step 4: Launch the Local Development Server

```powershell
npm.cmd run dev
```

The application is live at:
- 🌐 **Live Web Application**: **`https://safepulse-web-app.web.app/`**
- 💻 **Local Development**: **`http://localhost:3000/`** (or `http://localhost:3001/`)

---

## 5. Instant Evaluation: Resilient Sandbox Mode vs Live Firebase

AegisSafe contains a built-in **Resilient Local Sandbox**:
- **Without `.env` configured**: The application launches immediately in local sandbox mode with an included pilot account (`demo@aegissafe.internal` / `Password123!`) and seeded emergency contacts.
- **With `.env` configured**: The application connects to your live Firebase project (Authentication, Cloud Firestore, Cloud Functions).

### Pre-Configured Demo Credentials:
- **Email**: `demo@aegissafe.internal`
- **Password**: `Password123!`
- *(Or use the **"One-Click Demo Login"** button on the Login page)*

---

## 6. Firebase Project Configuration Guide

To connect the application to your live Firebase Cloud environment:

### Step 1: Create a Firebase Project
1. Navigate to the [Firebase Console](https://console.firebase.google.com).
2. Click **Add project** and name it `aegissafe-prod`.
3. Disable Google Analytics (optional) and create the project.

### Step 2: Configure Firebase Authentication
1. In the left sidebar, navigate to **Build** > **Authentication**.
2. Click **Get Started** > Select **Email/Password** > Enable and click **Save**.

### Step 3: Create Cloud Firestore Database
1. In the left sidebar, navigate to **Build** > **Firestore Database**.
2. Click **Create database** > Select **Production mode**.
3. Choose your nearest Cloud region (e.g., `asia-south1` or `us-central1`).

### Step 4: Configure Environment Variables
Copy `.env.example` to `.env` in the project root:

```powershell
Copy-Item .env.example .env
```

Populate `.env` with your web application credentials from Firebase Project Settings:

```ini
VITE_FIREBASE_API_KEY=AIzaSyYourActualKeyHere
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abcdef123456
VITE_FIREBASE_MEASUREMENT_ID=G-XXXXXXXXXX
```

### Step 5: Deploy Security Rules & Indexes via Firebase CLI

```powershell
# Install Firebase Tools globally (if not present)
npm.cmd install -g firebase-tools

# Authenticate with Google
firebase login

# Connect local workspace to your project
firebase use --add

# Deploy Firestore Security Rules & Indexes
firebase deploy --only firestore
```

### Step 6: Deploy Cloud Functions (Blaze Plan Required)

> **Note**: Firebase Cloud Functions require the **Blaze (Pay as you go)** plan. Free Spark plan projects can evaluate functions using the local Firebase Emulator Suite or the built-in Sandbox Gateway.

```powershell
cd functions
npm.cmd install
cd ..

# Deploy server-side emergency validation function
firebase deploy --only functions
```

---

## 7. Application Routes & Page Directory

| Path | Page Name | Access | Key Capabilities |
| :--- | :--- | :--- | :--- |
| `/` | Landing Page | Public | Interactive hero, feature showcase, architecture breakdown |
| `/register` | Registration Page | Public | User creation, validation, live backend badge |
| `/login` | Login Page | Public | Email/password sign-in + One-Click Demo Access |
| `/forgot-password` | Forgot Password | Public | Password reset recovery link dispatch |
| `/dashboard` | Master Dashboard | Protected | Real-time monitoring status, hold-to-activate SOS, sensors matrix |
| `/monitor/fall` | Fall Detection Monitor | Protected | Live webcam pose estimation, synthetic simulator, HUD metrics |
| `/monitor/voice` | Voice Distress Monitor | Protected | Speech recognition, sound visualizer, keyword simulator |
| `/contacts` | Emergency Contacts | Protected | Guardian directory, phone validation, test alert dispatch |
| `/location` | GPS Location Map | Protected | Leaflet OpenStreetMap cartography, satellite fix parameters |
| `/lost-phone` | Lost-Phone Locator | Protected | Cached GPS fix, acoustic locator beacon simulation |
| `/incidents` | Incident History | Protected | Filterable audit log, search, pagination, CSV export |
| `/incidents/:id` | Incident Details | Protected | Full incident breakdown, location snapshot, provider log, resolution |
| `/analytics` | Risk Analytics | Protected | Recharts visualizations for incident types, outcomes, and trends |
| `/settings` | Settings & Privacy | Protected | Grace duration slider, sensitivity, theme toggle, account deletion |
| `/about` | About the Project | Public | Architectural pillars, privacy pledge, technical disclosures |
| `*` | 404 Not Found | Public | Route error boundary and return navigation |

---

## 8. Verification & Demonstration Modes

### Testing AI Fall Detection without Falling:
1. Navigate to **Fall Monitor** (`/monitor/fall`).
2. Switch to **Simulated Demo Mode**.
3. Click **Simulate Fall (Collapse)**.
4. The kinematic telemetry updates to `RECUMBENT_COLLAPSED` with a torso inclination of `87°`.
5. After the 1.2s temporal window elapses, the **30-Second Emergency Countdown Modal** appears with audible alert tones.
6. Click **"I'm Okay — Cancel Alert"** to safely abort, or let the timer reach 0 to trigger guardian dispatch!

### Testing Voice Distress Recognition:
1. Navigate to **Voice Monitor** (`/monitor/voice`).
2. Click any phrase button in the **Interactive Keyword Simulator** (*"Simulate 'help'"*, *"Simulate 'emergency'"*).
3. The emergency state machine transitions instantly into the cancellation grace period.

---

## 9. Security & Operational Disclosures

- **Operating Limitations**: Web applications running in background browser tabs are subject to operating system CPU throttling. For optimal protection during vulnerable periods, keep the tab in the foreground.
- **Emergency Service Boundaries**: AegisSafe dispatches notifications exclusively to **user-designated private emergency guardians**. It does not auto-dial public government numbers (e.g. 112 in India or 911 in the USA). In immediate life-threatening danger, contact emergency services directly.
- **Clinical Disclaimer**: Algorithmic fall detection is a kinematic heuristic based on posture geometry; it is not a clinically certified medical device.
