# SafePulse Mobile App Guide — Google Play Store & Apple App Store

SafePulse has been upgraded from a web-only app into a **cross-platform mobile app (Android + iOS)** powered by **Capacitor 8**, native hardware plugins, and PWA install support.

---

## 1. Mobile Technologies & New Features Added

| Feature | Android Native App | iOS Native App | Web / PWA |
| :--- | :--- | :--- | :--- |
| **App Identity** | `com.safepulse.app` (`SafePulse`) | `com.safepulse.app` (`SafePulse`) | `manifest.json` + `sw.js` |
| **24/7 Lockscreen Guard** | `SafetyForegroundService.java` (`PARTIAL_WAKE_LOCK` + Accelerometer + Lockscreen Notification with **SOS NOW** button) | `UIBackgroundModes` (`audio`, `location`, `fetch`) + Silent Audio Keepalive + Local Notifications | Background audio keepalive + Web Notifications |
| **3x Shake-to-SOS Gesture** | Works even when phone screen is off (`SafetyForegroundService`) | Native `@capacitor/motion` + `SensorFallDetector` | Browser `DeviceMotionEvent` |
| **Zero-Click SIM SMS & Call** | `DirectTelephonyPlugin.java` (`SmsManager` + `Intent.ACTION_CALL`) + Fast2SMS/Twilio | Cloud Dispatch (Fast2SMS / Twilio) + Native Dialer/SMS sheet | Fast2SMS / Twilio or 1-Tap Group SMS |
| **Haptic & Lockscreen Alerts** | `@capacitor/haptics` + `@capacitor/local-notifications` (`PRIORITY_MAX`) | `@capacitor/haptics` + `@capacitor/local-notifications` | Browser `Notification` + `vibrate` |

---

## 2. How to Install & Test Right Now

### Option A: Instant Phone Install via GitHub Actions (No Mac or Android Studio Needed)
Because this repository now includes `.github/workflows/mobile-build.yml`:
1. Push this repo to **GitHub**.
2. Open the **Actions** tab in GitHub.
3. GitHub automatically builds:
   - `app-debug.apk` (download onto your Android phone and tap to install directly!)
   - `app-release.aab` (ready to sign & upload to **Google Play Console**)
   - `SafePulse.xcarchive` (built cleanly on macOS for **Xcode / TestFlight / App Store**)

### Option B: Build Locally on Windows (Android)
1. Install **Android Studio** (includes Android SDK).
2. Run:
   ```bash
   npm run mobile:sync
   npm run android:open
   ```
3. In Android Studio, connect your phone via USB (or click **Build > Generate Signed Bundle / APK** for Google Play Store).

### Option C: Build for Apple App Store (iPhone)
Building a signed `.ipa` for App Store Connect requires **macOS + Xcode** (or a cloud macOS runner like GitHub Actions / Codemagic / Xcode Cloud):
1. On a Mac (or cloud Mac):
   ```bash
   npm install
   npm run mobile:sync
   npx cap open ios
   ```
2. In Xcode, select your **Apple Developer Team**, set Signing & Capabilities (already pre-configured in `ios/App/App/Info.plist`), and click **Product > Archive > Distribute App**.

---

## 3. Important Google Play Store & Apple App Store Review Notes

- **Google Play Store (`SEND_SMS` / `CALL_PHONE` Policy):**
  - Google Play restricts background `SEND_SMS` and `CALL_PHONE` permissions unless your Play Console declaration is approved for an emergency/personal-safety exception.
  - **Best practice for Play Store:** Keep `Fast2SMS` / `Twilio` cloud dispatch enabled for Play Store builds (zero permission rejection risk), OR submit Google's Permissions Declaration Form explaining SafePulse is an emergency distress app.
  - **For Direct `.APK` install (personal / family / testing):** `DirectTelephonyPlugin.java` works immediately out of the box using your SIM card with **0 extra clicks**!
- **Apple App Store:**
  - Apple never permits third-party apps to silently send carrier SMS from your SIM in the background; therefore **0-click background alerts on iPhone always route via Fast2SMS / Twilio** configured in **Settings**.

