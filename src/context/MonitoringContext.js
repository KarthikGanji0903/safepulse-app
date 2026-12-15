import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext.js';
import { useEmergency } from './EmergencyContext.js';
import { dbService } from '../services/dbService.js';
import { nativeSafetyService } from '../services/nativeSafetyService.js';
import { SensorFallDetector } from '../utils/sensorFallDetector.js';
import { VoiceDistressRecognizer, DEFAULT_DISTRESS_KEYWORDS } from '../utils/voiceRecognizer.js';
import { soundEffects } from '../utils/soundEffects.js';

const MonitoringContext = createContext(null);

export function MonitoringProvider({ children }) {
  const { currentUser } = useAuth();
  const { triggerEmergency, emergencyStatus } = useEmergency();

  const [isMonitoringActive, setIsMonitoringActive] = useState(false);
  const [fallDetectionActive, setFallDetectionActive] = useState(false);
  const [voiceDetectionActive, setVoiceDetectionActive] = useState(false);
  const [backgroundGuardActive, setBackgroundGuardActive] = useState(false);
  const [shakeSosEnabled, setShakeSosEnabled] = useState(() => {
    try {
      return localStorage.getItem('safepulse_shake_sos') !== 'false';
    } catch {
      return true;
    }
  });
  const [batteryOptimizationIgnored, setBatteryOptimizationIgnored] = useState(true);

  const [cameraStatus, setCameraStatus] = useState('idle'); // idle, active, denied, unsupported
  const [microphoneStatus, setMicrophoneStatus] = useState('idle'); // idle, listening, denied, unsupported
  const [gpsStatus, setGpsStatus] = useState('idle'); // idle, tracking, denied, unsupported
  const [motionSensorStatus, setMotionSensorStatus] = useState('idle'); // idle, active, active_native, desktop_simulated, denied

  // Real-time acoustic telemetry
  const [voiceVolumeLevel, setVoiceVolumeLevel] = useState(0);
  const [lastDetectedKeyword, setLastDetectedKeyword] = useState(null);
  const [distressKeywords, setDistressKeywords] = useState(DEFAULT_DISTRESS_KEYWORDS);
  const [liveSpeechTranscript, setLiveSpeechTranscript] = useState('');
  const [voiceError, setVoiceError] = useState(null);

  const [activeSessionId, setActiveSessionId] = useState(null);

  const emergencyStatusRef = useRef(emergencyStatus);
  useEffect(() => {
    emergencyStatusRef.current = emergencyStatus;
  }, [emergencyStatus]);

  const currentUserRef = useRef(currentUser);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const sensorFallDetectorRef = useRef(null);
  const voiceRecognizerRef = useRef(null);
  const triggerEmergencyRef = useRef(triggerEmergency);
  useEffect(() => {
    triggerEmergencyRef.current = triggerEmergency;
  }, [triggerEmergency]);

  // Initialize hardware detectors + native background trigger listener
  useEffect(() => {
    // 1. Phone Accelerometer / Capacitor Motion Detector (Fall + 3x Shake-to-SOS)
    sensorFallDetectorRef.current = new SensorFallDetector({
      fallEnabled: true,
      shakeEnabled: shakeSosEnabled,
      onStatusChange: (status) => {
        setMotionSensorStatus(status);
      },
      onFallDetected: (event) => {
        const curStatus = emergencyStatusRef.current;
        if (
          curStatus !== 'COUNTDOWN' &&
          curStatus !== 'CONFIRMED' &&
          curStatus !== 'NOTIFYING'
        ) {
          nativeSafetyService.vibrateEmergency();
          triggerEmergencyRef.current({
            source: event.source || 'Phone Motion Sensor (Fall Detected)',
            type: 'FALL',
            confidence: 0.95,
            metadata: {
              magnitude: event.magnitude,
              timestamp: event.timestamp
            }
          });
        }
      },
      onShakeDetected: (event) => {
        const curStatus = emergencyStatusRef.current;
        if (
          curStatus !== 'COUNTDOWN' &&
          curStatus !== 'CONFIRMED' &&
          curStatus !== 'NOTIFYING'
        ) {
          nativeSafetyService.vibrateEmergency();
          triggerEmergencyRef.current({
            source: event.source || '3x Shake-to-SOS Panic Gesture',
            type: 'MANUAL_SOS',
            confidence: 1.0,
            immediate: true,
            metadata: {
              magnitude: event.magnitude,
              timestamp: event.timestamp
            }
          });
        }
      }
    });

    // 2. Background Acoustic Distress Recognizer with live speech transcript feedback
    voiceRecognizerRef.current = new VoiceDistressRecognizer({
      keywords: distressKeywords,
      onStatusChange: (status) => {
        setMicrophoneStatus(status);
        if (status === 'listening') {
          setVoiceDetectionActive(true);
        } else {
          setVoiceDetectionActive(false);
          setVoiceVolumeLevel(0);
          setLiveSpeechTranscript('');
        }
      },
      onLiveSpeech: (text) => {
        setLiveSpeechTranscript(text);
      },
      onVolumeLevel: (vol) => {
        setVoiceVolumeLevel(vol);
      },
      onError: (err) => {
        setVoiceError(err);
      },
      onKeywordDetected: (event) => {
        setLastDetectedKeyword(event);
        const curStatus = emergencyStatusRef.current;
        if (
          curStatus !== 'COUNTDOWN' &&
          curStatus !== 'CONFIRMED' &&
          curStatus !== 'NOTIFYING'
        ) {
          nativeSafetyService.vibrateEmergency();
          triggerEmergencyRef.current({
            source: event.isSimulated
              ? `Simulated Voice Keyword ("${event.keyword.toUpperCase()}")`
              : `Voice Distress Keyword ("${event.keyword.toUpperCase()}")`,
            type: 'VOICE_DISTRESS',
            confidence: event.confidence || 0.96,
            metadata: {
              keyword: event.keyword,
              isSimulated: event.isSimulated || false,
              transcript: event.transcript || ''
            }
          });
        }
      }
    });

    // 3. Native Android Foreground Service Background Trigger Listener (when screen was locked)
    let bgListenerHandle = null;
    nativeSafetyService.addBackgroundTriggerListener((event) => {
      const curStatus = emergencyStatusRef.current;
      if (
        curStatus !== 'COUNTDOWN' &&
        curStatus !== 'CONFIRMED' &&
        curStatus !== 'NOTIFYING'
      ) {
        nativeSafetyService.vibrateEmergency();
        triggerEmergencyRef.current({
          source: event?.source || '24/7 Background Guard Trigger',
          type: event?.type || 'FALL',
          confidence: 0.98,
          immediate: event?.type === 'MANUAL_SOS',
          metadata: {
            magnitude: event?.magnitude,
            timestamp: event?.timestamp,
            fromBackgroundService: true
          }
        });
      }
    }).then((handle) => {
      bgListenerHandle = handle;
    });

    // Sync initial native background guard state
    nativeSafetyService.getBackgroundGuardStatus().then((st) => {
      if (st?.running) setBackgroundGuardActive(true);
      if (typeof st?.batteryOptimizationIgnored === 'boolean') {
        setBatteryOptimizationIgnored(st.batteryOptimizationIgnored);
      }
    }).catch(() => {});

    return () => {
      if (sensorFallDetectorRef.current) sensorFallDetectorRef.current.stop();
      if (voiceRecognizerRef.current) voiceRecognizerRef.current.stopListening();
      if (bgListenerHandle && bgListenerHandle.remove) bgListenerHandle.remove();
    };
  }, []);

  // Check initial browser permissions
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'camera' }).then(res => {
        if (res.state === 'denied') setCameraStatus('denied');
      }).catch(() => {});

      navigator.permissions.query({ name: 'microphone' }).then(res => {
        if (res.state === 'denied') setMicrophoneStatus('denied');
      }).catch(() => {});

      navigator.permissions.query({ name: 'geolocation' }).then(res => {
        if (res.state === 'denied') setGpsStatus('denied');
      }).catch(() => {});
    }
  }, []);

  // Start 24/7 Native / Background Lockscreen Guard
  const startBackgroundGuard = async (overrideFall = true, overrideShake = shakeSosEnabled) => {
    try {
      const uid = currentUserRef.current?.uid || 'demo_user';
      const contacts = (await dbService.getEmergencyContacts(uid)) || [];
      const userName = currentUserRef.current?.displayName || currentUserRef.current?.email?.split('@')[0] || 'User';

      await nativeSafetyService.startBackgroundGuard({
        contacts,
        userName,
        fallEnabled: overrideFall,
        shakeEnabled: overrideShake,
        autoDispatch: true
      });
      setBackgroundGuardActive(true);
      nativeSafetyService.vibrateSuccess();

      const st = await nativeSafetyService.getBackgroundGuardStatus();
      if (typeof st?.batteryOptimizationIgnored === 'boolean') {
        setBatteryOptimizationIgnored(st.batteryOptimizationIgnored);
      }
      return true;
    } catch (e) {
      console.warn('Start Background Guard error:', e);
      return false;
    }
  };

  const stopBackgroundGuard = async () => {
    await nativeSafetyService.stopBackgroundGuard();
    setBackgroundGuardActive(false);
  };

  const toggleBackgroundGuard = async (forceState) => {
    const next = typeof forceState === 'boolean' ? forceState : !backgroundGuardActive;
    if (next) {
      if (!fallDetectionActive && sensorFallDetectorRef.current) {
        setFallDetectionActive(true);
        setIsMonitoringActive(true);
        await sensorFallDetectorRef.current.start();
      }
      await startBackgroundGuard(true, shakeSosEnabled);
    } else {
      await stopBackgroundGuard();
    }
  };

  const toggleShakeSos = (forceState) => {
    const next = typeof forceState === 'boolean' ? forceState : !shakeSosEnabled;
    setShakeSosEnabled(next);
    try {
      localStorage.setItem('safepulse_shake_sos', String(next));
    } catch {}
    if (sensorFallDetectorRef.current) {
      sensorFallDetectorRef.current.setCapabilities({ shakeEnabled: next });
    }
    if (backgroundGuardActive) {
      startBackgroundGuard(fallDetectionActive, next);
    }
  };

  const requestBatteryExemption = async () => {
    const res = await nativeSafetyService.requestBatteryOptimizationExemption();
    if (typeof res?.batteryOptimizationIgnored === 'boolean') {
      setBatteryOptimizationIgnored(res.batteryOptimizationIgnored);
    }
    return res;
  };

  // Master Global Monitoring Start (Motion sensor + Mic + 24/7 Background Guard)
  const startGlobalMonitoring = async () => {
    setIsMonitoringActive(true);
    setFallDetectionActive(true);
    setVoiceDetectionActive(true);
    setVoiceError(null);

    soundEffects.playMonitoringArmedNotification();

    const sessionId = 'SES-' + Date.now();
    setActiveSessionId(sessionId);

    if (sensorFallDetectorRef.current) {
      await sensorFallDetectorRef.current.start();
    }

    if (voiceRecognizerRef.current) {
      try {
        await voiceRecognizerRef.current.startListening();
      } catch (err) {
        console.warn('Background microphone listening start:', err);
      }
    }

    await startBackgroundGuard(true, shakeSosEnabled);

    if (currentUser?.uid) {
      try {
        dbService.recordDetectionEvent(currentUser.uid, {
          type: 'MONITORING_SESSION_START',
          sessionId,
          status: 'ACTIVE'
        });
      } catch (e) {}
    }
  };

  // Master Global Monitoring Stop
  const stopGlobalMonitoring = async () => {
    setIsMonitoringActive(false);
    setFallDetectionActive(false);
    setVoiceDetectionActive(false);
    setVoiceVolumeLevel(0);

    if (sensorFallDetectorRef.current) {
      await sensorFallDetectorRef.current.stop();
    }

    if (voiceRecognizerRef.current) {
      voiceRecognizerRef.current.stopListening();
    }

    await stopBackgroundGuard();

    if (currentUser?.uid && activeSessionId) {
      try {
        dbService.recordDetectionEvent(currentUser.uid, {
          type: 'MONITORING_SESSION_STOP',
          sessionId: activeSessionId,
          status: 'STOPPED'
        });
      } catch (e) {}
    }
    setActiveSessionId(null);
  };

  const startVoiceMonitoring = async () => {
    setVoiceError(null);
    soundEffects.playMonitoringArmedNotification();
    if (voiceRecognizerRef.current) {
      try {
        await voiceRecognizerRef.current.startListening();
        setVoiceDetectionActive(true);
      } catch (e) {
        setVoiceError(e.message || 'Microphone error');
      }
    }
  };

  const stopVoiceMonitoring = () => {
    if (voiceRecognizerRef.current) {
      voiceRecognizerRef.current.stopListening();
      setVoiceDetectionActive(false);
      setVoiceVolumeLevel(0);
    }
  };

  const addDistressKeyword = (kw) => {
    const clean = kw.trim().toLowerCase();
    if (clean && !distressKeywords.includes(clean)) {
      const updated = [...distressKeywords, clean];
      setDistressKeywords(updated);
      if (voiceRecognizerRef.current) {
        voiceRecognizerRef.current.setKeywords(updated);
      }
    }
  };

  const removeDistressKeyword = (kwToRemove) => {
    const updated = distressKeywords.filter(k => k !== kwToRemove);
    setDistressKeywords(updated);
    if (voiceRecognizerRef.current) {
      voiceRecognizerRef.current.setKeywords(updated);
    }
  };

  const toggleFallDetection = (forceState) => {
    setFallDetectionActive(prev => {
      const next = typeof forceState === 'boolean' ? forceState : !prev;
      if (next) {
        setIsMonitoringActive(true);
        if (sensorFallDetectorRef.current) sensorFallDetectorRef.current.start();
      } else {
        if (sensorFallDetectorRef.current) sensorFallDetectorRef.current.stop();
      }
      return next;
    });
  };

  const toggleVoiceDetection = (forceState) => {
    setVoiceDetectionActive(prev => {
      const next = typeof forceState === 'boolean' ? forceState : !prev;
      if (next) {
        startVoiceMonitoring();
      } else {
        stopVoiceMonitoring();
      }
      return next;
    });
  };

  const simulateSensorFall = () => {
    if (sensorFallDetectorRef.current) {
      sensorFallDetectorRef.current.simulateFall();
    }
  };

  const simulateShakeSos = () => {
    if (sensorFallDetectorRef.current) {
      sensorFallDetectorRef.current.simulateShake();
    }
  };

  const simulateVoiceDistress = (keyword = 'help me') => {
    const curStatus = emergencyStatusRef.current;
    if (curStatus !== 'COUNTDOWN' && curStatus !== 'CONFIRMED' && curStatus !== 'NOTIFYING') {
      triggerEmergency({
        source: `Voice Distress Keyword ("${keyword.toUpperCase()}")`,
        type: 'VOICE_DISTRESS',
        confidence: 0.98,
        metadata: { keyword, transcript: keyword, autoCamera: true }
      });
    }
  };

  const value = {
    isMonitoringActive,
    fallDetectionActive,
    voiceDetectionActive,
    backgroundGuardActive,
    shakeSosEnabled,
    batteryOptimizationIgnored,
    nativePlatform: nativeSafetyService.getPlatform(),
    isNativeApp: nativeSafetyService.isNative(),
    cameraStatus,
    setCameraStatus,
    microphoneStatus,
    setMicrophoneStatus,
    gpsStatus,
    setGpsStatus,
    motionSensorStatus,
    voiceVolumeLevel,
    lastDetectedKeyword,
    distressKeywords,
    liveSpeechTranscript,
    voiceError,
    startGlobalMonitoring,
    stopGlobalMonitoring,
    startBackgroundGuard,
    stopBackgroundGuard,
    toggleBackgroundGuard,
    toggleShakeSos,
    requestBatteryExemption,
    startVoiceMonitoring,
    stopVoiceMonitoring,
    addDistressKeyword,
    removeDistressKeyword,
    toggleFallDetection,
    toggleVoiceDetection,
    simulateSensorFall,
    simulateShakeSos,
    simulateVoiceDistress,
    isVoiceSupported: voiceRecognizerRef.current?.isSupported ?? true
  };

  return (
    <MonitoringContext.Provider value={value}>
      {children}
    </MonitoringContext.Provider>
  );
}

export function useMonitoring() {
  const context = useContext(MonitoringContext);
  if (!context) {
    throw new Error('useMonitoring must be used within an MonitoringProvider');
  }
  return context;
}
