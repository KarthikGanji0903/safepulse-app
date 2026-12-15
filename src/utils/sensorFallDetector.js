import { Capacitor } from '@capacitor/core';
import { Motion } from '@capacitor/motion';

/**
 * Smartphone Motion & Accelerometer Detector (Fall Detection + 3x Shake-to-SOS)
 * Uses native @capacitor/motion on Android/iOS builds and falls back to Web DeviceMotionEvent in browsers.
 */
export class SensorFallDetector {
  constructor(options = {}) {
    this.onFallDetected = options.onFallDetected || (() => {});
    this.onShakeDetected = options.onShakeDetected || (() => {});
    this.onStatusChange = options.onStatusChange || (() => {});
    this.fallEnabled = options.fallEnabled !== false;
    this.shakeEnabled = options.shakeEnabled !== false;

    this.isActive = false;
    this.lastFallTime = 0;
    this.recentFreeFallTime = 0;
    this.shakeCount = 0;
    this.firstShakeTime = 0;
    this.lastShakePeakTime = 0;
    this.lastShakeTriggerTime = 0;
    this.nativeAccelHandle = null;

    this.handleMotion = this.handleMotion.bind(this);
    this.processAcceleration = this.processAcceleration.bind(this);
  }

  setCapabilities({ fallEnabled, shakeEnabled }) {
    if (typeof fallEnabled === 'boolean') this.fallEnabled = fallEnabled;
    if (typeof shakeEnabled === 'boolean') this.shakeEnabled = shakeEnabled;
  }

  async start() {
    if (this.isActive) return true;

    // 1. Native iOS/Android Capacitor Motion API
    try {
      if (Capacitor.isNativePlatform()) {
        this.nativeAccelHandle = await Motion.addListener('accel', (event) => {
          const acc = event?.accelerationIncludingGravity || event?.acceleration;
          if (acc) {
            this.processAcceleration(acc.x || 0, acc.y || 0, acc.z || 0);
          }
        });
        this.isActive = true;
        this.onStatusChange('active_native');
        return true;
      }
    } catch (e) {
      console.warn('Capacitor Motion listener fallback:', e);
    }

    // 2. iOS 13+ Safari Browser Permission Model
    if (
      typeof DeviceMotionEvent !== 'undefined' &&
      typeof DeviceMotionEvent.requestPermission === 'function'
    ) {
      try {
        const permission = await DeviceMotionEvent.requestPermission();
        if (permission !== 'granted') {
          this.onStatusChange('denied');
          return false;
        }
      } catch (e) {
        console.warn('DeviceMotion permission request:', e);
      }
    }

    // 3. Browser DeviceMotion Event
    if (typeof window !== 'undefined' && 'ondevicemotion' in window) {
      window.addEventListener('devicemotion', this.handleMotion, true);
      this.isActive = true;
      this.onStatusChange('active');
      return true;
    } else {
      this.isActive = true; // Still allow simulated testing on desktops
      this.onStatusChange('desktop_simulated');
      return true;
    }
  }

  async stop() {
    if (this.nativeAccelHandle) {
      try {
        await this.nativeAccelHandle.remove();
      } catch (e) {}
      this.nativeAccelHandle = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('devicemotion', this.handleMotion, true);
    }
    this.isActive = false;
    this.shakeCount = 0;
    this.onStatusChange('idle');
  }

  handleMotion(event) {
    const acc = event?.accelerationIncludingGravity || event?.acceleration;
    if (!acc) return;
    this.processAcceleration(acc.x || 0, acc.y || 0, acc.z || 0, event.timestamp);
  }

  processAcceleration(x, y, z, customNow = null) {
    // Total G magnitude in m/s^2 (standard resting gravity is ~9.8 m/s^2)
    const magnitude = Math.sqrt(x * x + y * y + z * z);
    const now = typeof customNow === 'number' ? customNow : Date.now();

    // A. Fall Detection: Free-fall dip (< 4.2 m/s^2) followed by impact (> 22.0 m/s^2) or severe shock (> 27.0 m/s^2)
    if (this.fallEnabled) {
      if (magnitude < 4.2) {
        this.recentFreeFallTime = now;
      }

      const isPostFreeFallImpact = (now - this.recentFreeFallTime < 800) && magnitude > 22.0;
      const isSevereImpact = magnitude > 27.0;

      if (isPostFreeFallImpact || isSevereImpact) {
        if (now - this.lastFallTime > 15000) {
          this.lastFallTime = now;
          this.recentFreeFallTime = 0;
          this.onFallDetected({
            magnitude: Math.round(magnitude * 10) / 10,
            timestamp: now,
            source: isPostFreeFallImpact
              ? 'Phone Motion Sensor (Free-Fall & Impact)'
              : 'Phone Motion Sensor (Impact Detected)'
          });
          return;
        }
      }
    }

    // B. 3x Shake-to-SOS Gesture Detection (3 sharp shakes > 21.5 m/s^2 within 2.2s, >= 200ms apart)
    if (this.shakeEnabled && now - this.lastShakeTriggerTime > 15000) {
      if (magnitude > 21.5 && (now - this.lastShakePeakTime > 200)) {
        this.lastShakePeakTime = now;
        if (this.shakeCount === 0 || (now - this.firstShakeTime > 2200)) {
          this.firstShakeTime = now;
          this.shakeCount = 1;
        } else {
          this.shakeCount += 1;
        }

        if (this.shakeCount >= 3) {
          this.shakeCount = 0;
          this.lastShakeTriggerTime = now;
          this.onShakeDetected({
            magnitude: Math.round(magnitude * 10) / 10,
            timestamp: now,
            source: '3x Shake-to-SOS Panic Gesture'
          });
        }
      }
    }
  }

  simulateFall() {
    const now = Date.now();
    this.lastFallTime = now;
    this.onFallDetected({
      magnitude: 26.8,
      timestamp: now,
      source: 'Phone Motion Sensor (Simulated Fall)'
    });
  }

  simulateShake() {
    const now = Date.now();
    this.lastShakeTriggerTime = now;
    this.onShakeDetected({
      magnitude: 24.5,
      timestamp: now,
      source: '3x Shake-to-SOS Panic Gesture (Simulated)'
    });
  }
}
