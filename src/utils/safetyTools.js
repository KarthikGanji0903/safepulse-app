/**
 * Mobile Safety Tools & Pure Utilities:
 * - Emergency Medical ID storage & SMS formatter
 * - Safety Check-In Timer ("Walk With Me") countdown math
 * - Hardware Flashlight / Screen SOS Morse Strobe controller
 */

export const DEFAULT_MEDICAL_ID = {
  bloodGroup: '',
  allergies: '',
  conditions: '',
  medications: '',
  emergencyNote: ''
};

export function getMedicalId(uid = 'demo_user') {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_MEDICAL_ID };
  try {
    const raw = localStorage.getItem(`safepulse_medical_id_${uid}`);
    if (raw) {
      return { ...DEFAULT_MEDICAL_ID, ...JSON.parse(raw) };
    }
  } catch (e) {}
  return { ...DEFAULT_MEDICAL_ID };
}

export function saveMedicalId(uid = 'demo_user', data = {}) {
  const merged = { ...DEFAULT_MEDICAL_ID, ...data };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(`safepulse_medical_id_${uid}`, JSON.stringify(merged));
    } catch (e) {}
  }
  return merged;
}

export function formatMedicalSummary(medicalId) {
  if (!medicalId || typeof medicalId !== 'object') return '';
  const parts = [];
  if (medicalId.bloodGroup?.trim()) parts.push(`Blood: ${medicalId.bloodGroup.trim()}`);
  if (medicalId.allergies?.trim()) parts.push(`Allergies: ${medicalId.allergies.trim()}`);
  if (medicalId.conditions?.trim()) parts.push(`Conditions: ${medicalId.conditions.trim()}`);
  if (medicalId.medications?.trim()) parts.push(`Meds: ${medicalId.medications.trim()}`);
  if (medicalId.emergencyNote?.trim()) parts.push(`Note: ${medicalId.emergencyNote.trim()}`);
  return parts.join(' | ');
}

export function calculateRemainingSeconds(targetEndMs, nowMs = Date.now()) {
  if (!targetEndMs || typeof targetEndMs !== 'number') return 0;
  return Math.max(0, Math.ceil((targetEndMs - nowMs) / 1000));
}

export function formatTimerClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * SOS Morse Strobe (... --- ...)
 * Uses rear camera torch if supported by Android/browser, plus emits flash state for UI screen strobe fallback.
 */
export class SosStrobeController {
  constructor(onFlashStateChange = () => {}) {
    this.onFlashStateChange = onFlashStateChange;
    this.isActive = false;
    this.track = null;
    this.stream = null;
    this.timer = null;
    this.stepIndex = 0;

    // SOS Morse durations in ms: [isOn, durationMs]
    this.pattern = [
      [true, 180], [false, 150], [true, 180], [false, 150], [true, 180], [false, 350], // S (...)
      [true, 500], [false, 180], [true, 500], [false, 180], [true, 500], [false, 350], // O (---)
      [true, 180], [false, 150], [true, 180], [false, 150], [true, 180], [false, 750]  // S (...)
    ];
  }

  async start() {
    if (this.isActive) return;
    this.isActive = true;
    this.stepIndex = 0;

    // Try acquiring rear camera torch track (non-fatal if unavailable on desktop/iOS web)
    try {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } }
        });
        const videoTrack = this.stream.getVideoTracks()[0];
        const caps = videoTrack?.getCapabilities ? videoTrack.getCapabilities() : {};
        if (caps?.torch) {
          this.track = videoTrack;
        } else {
          // Release unused camera stream if torch is unsupported
          this.stream.getTracks().forEach(t => t.stop());
          this.stream = null;
        }
      }
    } catch (e) {
      this.track = null;
      this.stream = null;
    }

    this._runNextStep();
  }

  async _setTorch(on) {
    this.onFlashStateChange(on);
    if (this.track) {
      try {
        await this.track.applyConstraints({ advanced: [{ torch: Boolean(on) }] });
      } catch (e) {}
    }
  }

  _runNextStep() {
    if (!this.isActive) return;
    const [isOn, duration] = this.pattern[this.stepIndex % this.pattern.length];
    this._setTorch(isOn);
    this.stepIndex = (this.stepIndex + 1) % this.pattern.length;
    this.timer = setTimeout(() => this._runNextStep(), duration);
  }

  async stop() {
    this.isActive = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    await this._setTorch(false);
    if (this.stream) {
      try {
        this.stream.getTracks().forEach(t => t.stop());
      } catch (e) {}
      this.stream = null;
    }
    this.track = null;
    this.onFlashStateChange(false);
  }
}

