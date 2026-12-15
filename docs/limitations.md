# Technical Limitations & Operating Disclosures

This document outlines explicit technical limitations and platform boundaries of the browser-based implementation of **AegisSafe**.

---

## 1. Browser Background Execution Constraints

1. **Tab Throttling & Suspension**:
   - Modern browsers (Chrome, Edge, Safari, Firefox) aggressively throttle or freeze background tabs to preserve battery and memory.
   - Timers (`setInterval`, `setTimeout`) in inactive tabs may throttle from millisecond granularity to 1 second or even pause entirely when the OS suspends the tab.
   - **Recommendation**: During active monitoring, the device screen should be kept awake or the tab maintained in the foreground.

2. **Webcam & Microphone in Inactive Tabs**:
   - Camera frame rendering drops significantly or pauses if the tab loses focus or when mobile devices lock their screens.
   - Web Speech API in background tabs may automatically terminate or lose audio access without an active foreground session.

---

## 2. Operating System & Hardware Boundaries

1. **Lost-Phone Remote Controls**:
   - A pure web application cannot remotely wake up, power on, or bypass lock screens on offline, powered-off, or submerged mobile devices.
   - Remote ringing requires an active network socket and active browser tab; if the phone is offline, the server records the lost status and dispatches coordinates to emergency contacts, but native hardware alarms cannot be forced without a native MDM or OS-level companion service.
   - Remote ringing demonstration in AegisSafe is transparently labelled as an in-browser audio simulation.

2. **Emergency Calling (112 / 911)**:
   - Direct programmatic dialling of public safety answering points (PSAPs) like 112 (India) or 911 (US) without human confirmation is restricted by telecommunications regulations and carrier APIs.
   - The application notifies **user-designated private emergency contacts** via SMS, automated voice alerts, and email rather than auto-dialing government emergency services.

---

## 3. Pose Estimation & Fall Detection Boundaries

1. **Camera Occlusion**:
   - If the subject leaves the camera frame or is obstructed by furniture (e.g. fallen behind a bed or desk), pose estimation confidence drops below threshold.
2. **Lighting Conditions**:
   - Low-light or high-contrast backlighting can cause landmark jitter.
3. **Clinical Disclaimer**:
   - The algorithmic fall detection confidence estimate is an empirical kinematic heuristic and is **not** a clinically certified medical diagnostic device.
