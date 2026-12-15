// Web Audio API emergency acoustic synthesizer
let audioCtx = null;

function getAudioContext() {
  if (!audioCtx && typeof window !== 'undefined') {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

export const soundEffects = {
  // Beep tone for countdown timer tick
  playTick() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5

      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch (e) {
      // Audio context may require prior user interaction
    }
  },

  // Urgent double beep for final 10 seconds of countdown
  playUrgentTick() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, ctx.currentTime);

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    } catch (e) {}
  },

  // Emergency Siren Tone when confirmed
  playAlarm() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(950, ctx.currentTime + 0.3);
      osc.frequency.linearRampToValueAtTime(600, ctx.currentTime + 0.6);

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch (e) {}
  },

  // Start continuous emergency alarm siren loop
  startSirenLoop() {
    this.stopSirenLoop();
    this.playAlarm();
    this._sirenTimer = setInterval(() => {
      this.playAlarm();
    }, 650);
  },

  // Stop continuous emergency alarm siren loop
  stopSirenLoop() {
    if (this._sirenTimer) {
      clearInterval(this._sirenTimer);
      this._sirenTimer = null;
    }
  },

  // Continuous horn/siren for lost phone - horns continuously until owner biometric verification
  startLostPhoneHornLoop() {
    this.stopLostPhoneHornLoop();
    this._lostPhoneHornActive = true;

    const playHornPulse = () => {
      if (!this._lostPhoneHornActive) return;
      try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;

        // Dual-frequency piercing loud horn (850Hz & 1150Hz)
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'square';
        osc1.frequency.setValueAtTime(850, now);
        osc2.frequency.setValueAtTime(1150, now);

        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.55);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.55);
        osc2.stop(now + 0.55);
      } catch (e) {}
    };

    playHornPulse();
    this._hornTimer = setInterval(playHornPulse, 680);
  },

  stopLostPhoneHornLoop() {
    this._lostPhoneHornActive = false;
    if (this._hornTimer) {
      clearInterval(this._hornTimer);
      this._hornTimer = null;
    }
  },

  // Positive chime when user clicks "I'm Okay"
  playSafeChime() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.06, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.35);
      });
    } catch (e) {}
  },

  // Telephony DTMF Dialing Tone & Ringback simulation (hands-free audio confirmation)
  playPhoneDialTone() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      
      // Dialing dual-tone beeps (DTMF sequence: 1, 2, 3)
      const dtmfFrequencies = [
        [697, 1209],
        [770, 1336],
        [852, 1477]
      ];

      dtmfFrequencies.forEach(([low, high], idx) => {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.value = low;
        osc2.frequency.value = high;

        const startT = now + idx * 0.12;
        gain.gain.setValueAtTime(0.06, startT);
        gain.gain.exponentialRampToValueAtTime(0.001, startT + 0.09);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(startT);
        osc2.start(startT);
        osc1.stop(startT + 0.09);
        osc2.stop(startT + 0.09);
      });

      // Ringback tone after dialing (440Hz + 480Hz US/Global standard ring tone)
      const ringStart = now + 0.45;
      const ringOsc1 = ctx.createOscillator();
      const ringOsc2 = ctx.createOscillator();
      const ringGain = ctx.createGain();

      ringOsc1.frequency.value = 440;
      ringOsc2.frequency.value = 480;
      ringGain.gain.setValueAtTime(0.04, ringStart);
      ringGain.gain.exponentialRampToValueAtTime(0.001, ringStart + 0.7);

      ringOsc1.connect(ringGain);
      ringOsc2.connect(ringGain);
      ringGain.connect(ctx.destination);

      ringOsc1.start(ringStart);
      ringOsc2.start(ringStart);
      ringOsc1.stop(ringStart + 0.7);
      ringOsc2.stop(ringStart + 0.7);
    } catch (e) {}
  },

  // Two-tone chime confirming successful dispatch to all emergency contacts
  playDispatchedConfirmation() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [880, 1174.66].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.08, now + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.1);
        osc.stop(now + idx * 0.1 + 0.25);
      });
    } catch (e) {}
  },

  // Single pleasant notification sound when Monitoring is turned ON (One-time, no repeated disturbance)
  playMonitoringArmedNotification() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      // High-tech subtle ascending two-tone confirmation chime (523.25Hz -> 783.99Hz / C5 -> G5)
      [523.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0.09, now + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.3);
      });
    } catch (e) {}
  },

  // Spoken voice synthesized alerts (SpeechSynthesis API) in preferred language
  speakVoice(text, targetVoiceLang = null) {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        const lang = targetVoiceLang || localStorage.getItem('safepulse_voice_lang') || 'en-US';
        utterance.lang = lang;

        const voices = window.speechSynthesis.getVoices() || [];
        const langPrefix = lang.split('-')[0].toLowerCase();
        const matchingVoice = voices.find(v => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith(langPrefix))
          || voices.find(v => v.lang && v.lang.toLowerCase().includes(langPrefix));
        if (matchingVoice) {
          utterance.voice = matchingVoice;
        }

        window.speechSynthesis.speak(utterance);
      }
    } catch (e) {
      console.warn('SpeechSynthesis error:', e);
    }
  },

  // Stop active voice utterance
  stopVoice() {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch (e) {}
  },

  // Emergency Horn Sound - 3 powerful, distinct piercing horn blasts (HORN! HORN! HORN!)
  playTripleHorn() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;

      const blastDuration = 0.45; // 450ms per horn blast
      const pauseDuration = 0.22; // 220ms pause between blasts

      for (let i = 0; i < 3; i++) {
        const startTime = ctx.currentTime + i * (blastDuration + pauseDuration);

        // Dual-frequency realistic emergency vehicle horn (420Hz & 510Hz)
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(420, startTime);
        osc2.frequency.setValueAtTime(510, startTime);

        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.35, startTime + 0.04);
        gain.gain.setValueAtTime(0.35, startTime + blastDuration - 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + blastDuration);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(startTime);
        osc2.start(startTime);
        osc1.stop(startTime + blastDuration);
        osc2.stop(startTime + blastDuration);
      }
    } catch (e) {
      console.warn('Horn sound playback error:', e);
    }
  },

  // Realistic mobile ringtone chime loop for Fake Call escape tool
  startFakeCallRingtone() {
    this.stopFakeCallRingtone();
    this._fakeRingActive = true;

    const playRingPattern = () => {
      if (!this._fakeRingActive) return;
      try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const notes = [523.25, 659.25, 783.99, 659.25, 1046.5];
        notes.forEach((freq, idx) => {
          const t = ctx.currentTime + idx * 0.14;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(0.18, t + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.14);
        });
      } catch (e) {}
    };

    playRingPattern();
    this._fakeRingTimer = setInterval(playRingPattern, 2200);
  },

  stopFakeCallRingtone() {
    this._fakeRingActive = false;
    if (this._fakeRingTimer) {
      clearInterval(this._fakeRingTimer);
      this._fakeRingTimer = null;
    }
  }
};
