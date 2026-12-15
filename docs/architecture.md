# System Architecture & Technical Specification

## 1. System Overview

**AegisSafe (Smart Emergency Detection)** is a distributed client-first safety application combining browser-edge computer vision, speech acoustics keyword matching, geolocation telemetry, and Firebase Cloud backend orchestration.

```
+-----------------------------------------------------------------------------------+
|                                  BROWSER CLIENT                                   |
|                                                                                   |
|  +--------------------+   +-----------------------+   +------------------------+  |
|  | Pose Estimation    |   | Web Speech API        |   | Geolocation API        |  |
|  | Landmark Tracker   |   | Acoustic Keyword Match|   | Accuracy Telemetry     |  |
|  +---------+----------+   +-----------+-----------+   +-----------+------------+  |
|            |                          |                           |               |
|            v                          v                           v               |
|  +-----------------------------------------------------------------------------+  |
|  |                   MODULAR EMERGENCY STATE MACHINE                           |  |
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
|  |                     FIREBASE CLOUD FUNCTIONS (TRIGGER)                      |  |
|  |   - Server-side transition validation                                       |  |
|  |   - Deduplication & Rate Limiting                                           |  |
|  |   - Notification Dispatcher (Twilio SMS / SendGrid Email / Voice / Mock)    |  |
|  |   - Audit Logging & Delivery Verification                                   |  |
|  +-------------------------------------+---------------------------------------+  |
|                                        |                                          |
|                                        v                                          |
|  +-----------------------------------------------------------------------------+  |
|  |                      CONFIGURED EMERGENCY RECIPIENTS                        |  |
|  |        - SMS Delivery        - Voice Alerts        - Email Dispatch         |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
```

---

## 2. Emergency State Machine

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> SUSPECTED: Sudden Fall Detected / Keyword Heard / Manual SOS Initiated
    SUSPECTED --> COUNTDOWN: 30-Second Grace Timer Started
    COUNTDOWN --> IDLE: "I'm Okay" (Cancelled by User)
    COUNTDOWN --> CONFIRMED: Countdown Expires (0s Remaining)
    SUSPECTED --> CONFIRMED: Manual SOS Override
    CONFIRMED --> NOTIFYING: Dispatch Incident to Cloud Backend
    NOTIFYING --> NOTIFIED: All Contacts Successfully Alerted
    NOTIFYING --> PARTIALLY_NOTIFIED: Some Providers Succeeded
    NOTIFYING --> FAILED: Provider Outage / Unreachable
    NOTIFIED --> RESOLVED: Incident Closed & Documented
    PARTIALLY_NOTIFIED --> RESOLVED: Incident Closed & Documented
    FAILED --> RESOLVED: Incident Closed & Documented
```

---

## 3. Modular Fall Detection Algorithm

The fall detection algorithm runs entirely in-browser without sending raw camera video frames to the server:

1. **Pose Landmark Acquisition**:
   - Analyzes Key Landmarks: Left/Right Shoulders (11, 12), Hips (23, 24), Knees (25, 26), and Ankles (27, 28).
2. **Torso Incline Angle**:
   - Vector between Mid-Shoulder and Mid-Hip: $\theta = \arctan2(\Delta y, \Delta x)$.
   - An angle deviation $> 60^\circ$ from vertical indicates potential loss of upright balance.
3. **Bounding Box Aspect Ratio ($W/H$)**:
   - Upright human bounding box: $W/H \approx 0.35 - 0.55$.
   - Recumbent / Fallen posture: $W/H \ge 1.15$.
4. **Vertical Velocity ($V_y$)**:
   - Calculates mid-hip frame-to-frame displacement: $\frac{\Delta y_{hip}}{\Delta t}$.
   - High downward acceleration followed by immediate cessation indicates ground impact.
5. **Temporal Consistency Window**:
   - A fall is only suspected if recumbent posture persists for $> 1.2$ seconds (40 frames at 30 fps), filtering out transient actions (sitting down, picking up an object, tying shoelaces).
6. **False-Positive Mitigation**:
   - Threshold adjustments for sitting vs. lying down.
   - User-customizable sensitivity slider (Low, Medium, High).

---

## 4. Voice Distress Recognition

1. Utilizes the browser's speech recognition engine with continuous speech listening.
2. Normalized acoustic matching against configured distress phrases:
   - `"help"`, `"rescue"`, `"save me"`, `"emergency"`, `"i need help"`.
3. Strips punctuation, trims whitespace, and computes Levenshtein phonetic distance to tolerate variations and accents.
4. Cooldown buffer (minimum 10 seconds) prevents multiple recognition bursts from creating duplicate incidents.

---

## 5. Security & Privacy Guarantees

- **No Video Retention**: Camera frames are processed in volatile canvas memory and discarded immediately. No frames are sent to servers or stored in cookies/localStorage.
- **No Raw Audio Retention**: Audio is analyzed in real time for keywords; raw audio buffers are not recorded or persisted.
- **Explicit Permissions**: Camera, microphone, and location require affirmative user consent with visible indicators in the UI.
