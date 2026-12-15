import { Capacitor, registerPlugin } from '@capacitor/core';
import { Haptics, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';

const BackgroundSafety = registerPlugin('BackgroundSafety');
const DirectTelephony = registerPlugin('DirectTelephony');

let silentAudioCtx = null;
let silentGain = null;
let silentOscillator = null;
let pwaDeferredPrompt = null;

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pwaDeferredPrompt = e;
    window.dispatchEvent(new CustomEvent('safepulse:install-ready'));
  });
}

export const nativeSafetyService = {
  isNative() {
    try {
      return Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  },

  getPlatform() {
    try {
      return Capacitor.getPlatform(); // 'android' | 'ios' | 'web'
    } catch {
      return 'web';
    }
  },

  canPromptPwaInstall() {
    return Boolean(pwaDeferredPrompt);
  },

  async promptPwaInstall() {
    if (!pwaDeferredPrompt) return { outcome: 'unavailable' };
    try {
      pwaDeferredPrompt.prompt();
      const result = await pwaDeferredPrompt.userChoice;
      if (result?.outcome === 'accepted') {
        pwaDeferredPrompt = null;
      }
      return result || { outcome: 'dismissed' };
    } catch (e) {
      return { outcome: 'error', message: e.message };
    }
  },

  async requestAllNativePermissions() {
    const results = {
      platform: this.getPlatform(),
      notifications: 'unknown',
      telephony: null,
      batteryOptimizationIgnored: true
    };

    try {
      if (this.isNative()) {
        const notifPerm = await LocalNotifications.requestPermissions();
        results.notifications = notifPerm?.display || 'prompt';
      } else if (typeof Notification !== 'undefined') {
        results.notifications = await Notification.requestPermission();
      }
    } catch (e) {
      console.warn('Notification permission notice:', e);
    }

    if (this.isNative() && this.getPlatform() === 'android') {
      try {
        results.telephony = await DirectTelephony.requestTelephonyPermissions();
      } catch (e) {
        console.warn('Telephony permission notice:', e);
      }
      try {
        const status = await BackgroundSafety.getBackgroundGuardStatus();
        results.batteryOptimizationIgnored = Boolean(status?.batteryOptimizationIgnored);
      } catch (e) {}
    }

    return results;
  },

  async requestBatteryOptimizationExemption() {
    if (!this.isNative() || this.getPlatform() !== 'android') {
      return { batteryOptimizationIgnored: true };
    }
    try {
      return await BackgroundSafety.requestIgnoreBatteryOptimization();
    } catch (e) {
      console.warn('Battery optimization request notice:', e);
      return { batteryOptimizationIgnored: false };
    }
  },

  async getBackgroundGuardStatus() {
    if (this.isNative() && this.getPlatform() === 'android') {
      try {
        return await BackgroundSafety.getBackgroundGuardStatus();
      } catch (e) {}
    }
    return {
      running: Boolean(silentAudioCtx),
      fallEnabled: true,
      shakeEnabled: true,
      batteryOptimizationIgnored: true
    };
  },

  /**
   * Starts 24/7 lockscreen/background monitoring:
   * - Android Native: Launches Android ForegroundService with WakeLock & hardware Accelerometer (Fall + 3x Shake).
   * - iOS Native & Mobile Web: Requests notification permission & engages silent audio keepalive loop.
   */
  async startBackgroundGuard({
    contacts = [],
    userName = 'User',
    fallEnabled = true,
    shakeEnabled = true,
    autoDispatch = true
  } = {}) {
    const primaryContact = (contacts || []).find(c => c.isPrimary) || (contacts || [])[0];
    const contactPhones = (contacts || []).map(c => (c.phone || '').trim()).filter(Boolean);

    // 1. Native Android Foreground Service
    if (this.isNative() && this.getPlatform() === 'android') {
      try {
        const res = await BackgroundSafety.startBackgroundGuard({
          fallEnabled,
          shakeEnabled,
          autoDispatch,
          userName,
          mainContactPhone: primaryContact?.phone || '',
          contactPhones
        });
        return { success: true, mode: 'android_foreground_service', ...res };
      } catch (e) {
        console.warn('Android ForegroundService notice:', e);
      }
    }

    // 2. iOS Native & Web Guard Notification + Silent Audio Keepalive
    try {
      if (this.isNative()) {
        const perm = await LocalNotifications.requestPermissions();
        if (perm?.display === 'granted') {
          await LocalNotifications.schedule({
            notifications: [
              {
                id: 4001,
                title: 'SafePulse 24/7 Guard Active',
                body: 'Fall Detection & 3x Shake-to-SOS active. Keep SafePulse open or minimized for continuous protection.',
                ongoing: true,
                autoCancel: false
              }
            ]
          });
        }
      }
    } catch (e) {
      console.warn('Local notification schedule notice:', e);
    }

    this.startSilentAudioKeepalive();
    return {
      success: true,
      mode: this.isNative() ? 'ios_background_guard' : 'web_background_guard'
    };
  },

  async stopBackgroundGuard() {
    this.stopSilentAudioKeepalive();

    if (this.isNative() && this.getPlatform() === 'android') {
      try {
        await BackgroundSafety.stopBackgroundGuard();
      } catch (e) {
        console.warn('Stop Android BackgroundGuard notice:', e);
      }
    }

    if (this.isNative()) {
      try {
        await LocalNotifications.cancel({ notifications: [{ id: 4001 }] });
      } catch (e) {}
    }

    return { success: true, running: false };
  },

  /**
   * Keeps WebView/Audio thread active on iOS (with UIBackgroundModes: audio) & mobile browsers
   */
  startSilentAudioKeepalive() {
    if (typeof window === 'undefined') return;
    try {
      if (silentAudioCtx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      silentAudioCtx = new AudioCtx();
      silentOscillator = silentAudioCtx.createOscillator();
      silentGain = silentAudioCtx.createGain();
      silentGain.gain.value = 0.0001; // Near zero silent carrier
      silentOscillator.frequency.value = 20; // Sub-audible
      silentOscillator.connect(silentGain);
      silentGain.connect(silentAudioCtx.destination);
      silentOscillator.start();
    } catch (e) {
      silentAudioCtx = null;
    }
  },

  stopSilentAudioKeepalive() {
    try {
      if (silentOscillator) {
        silentOscillator.stop();
        silentOscillator.disconnect();
        silentOscillator = null;
      }
      if (silentGain) {
        silentGain.disconnect();
        silentGain = null;
      }
      if (silentAudioCtx) {
        silentAudioCtx.close();
        silentAudioCtx = null;
      }
    } catch (e) {}
  },

  async addBackgroundTriggerListener(callback) {
    if (!this.isNative() || this.getPlatform() !== 'android') {
      return { remove: async () => {} };
    }
    try {
      return await BackgroundSafety.addListener('backgroundEmergencyTrigger', callback);
    } catch (e) {
      return { remove: async () => {} };
    }
  },

  async vibrateEmergency() {
    try {
      if (this.isNative()) {
        await Haptics.notification({ type: NotificationType.Error });
        await Haptics.vibrate({ duration: 600 });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([350, 150, 350, 150, 500]);
      }
    } catch (e) {}
  },

  async vibrateSuccess() {
    try {
      if (this.isNative()) {
        await Haptics.notification({ type: NotificationType.Success });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(120);
      }
    } catch (e) {}
  },

  async sendEmergencyNotification({ title, body }) {
    try {
      if (this.isNative()) {
        const perm = await LocalNotifications.checkPermissions();
        if (perm?.display === 'granted') {
          await LocalNotifications.schedule({
            notifications: [
              {
                id: Math.floor(4100 + (Date.now() % 1000)),
                title,
                body,
                sound: 'default'
              }
            ]
          });
        }
        return;
      }
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(title, {
          body,
          icon: '/shield.svg',
          requireInteraction: true
        });
      }
    } catch (e) {}
  }
};

