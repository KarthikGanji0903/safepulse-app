import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext.js';
import { dbService } from '../services/dbService.js';
import { soundEffects } from '../utils/soundEffects.js';
import { smsService } from '../services/smsService.js';
import { nativeSafetyService } from '../services/nativeSafetyService.js';
import { calculateRemainingSeconds } from '../utils/safetyTools.js';

const EmergencyContext = createContext(null);

export function EmergencyProvider({ children }) {
  const { currentUser } = useAuth();
  const [emergencyStatus, setEmergencyStatus] = useState('IDLE');
  const [activeIncident, setActiveIncident] = useState(null);
  const [countdownRemaining, setCountdownRemaining] = useState(15);
  const [lastKnownLocation, setLastKnownLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);

  // Safety Check-In Timer ("Walk With Me / Auto-SOS Timer")
  const [checkInActive, setCheckInActive] = useState(false);
  const [checkInRemainingSec, setCheckInRemainingSec] = useState(0);
  const [checkInNote, setCheckInNote] = useState('');
  const checkInTargetEndRef = useRef(null);

  const countdownTimerRef = useRef(null);
  const userPreferencesRef = useRef({
    countdownDurationSeconds: 15,
    soundAlarmOnCountdown: true
  });

  // Load preferences and reset active emergency state when active user changes
  useEffect(() => {
    setEmergencyStatus('IDLE');
    setActiveIncident(null);
    setCountdownRemaining(15);
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    soundEffects.stopSirenLoop();
    soundEffects.stopLostPhoneHornLoop();
    smsService.stopVoiceBroadcast();

    if (currentUser?.uid) {
      dbService.getUserPreferences(currentUser.uid).then(prefs => {
        if (prefs) {
          userPreferencesRef.current = prefs;
        }
      });
    }
  }, [currentUser?.uid]);

  // Track location if available
  const captureCurrentLocation = () => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        setLocationError('Geolocation API not supported on this browser.');
        resolve(null);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            altitude: pos.coords.altitude,
            heading: pos.coords.heading,
            speed: pos.coords.speed,
            timestamp: pos.timestamp
          };
          setLastKnownLocation(loc);
          setLocationError(null);
          const uid = currentUser?.uid || 'demo_user';
          dbService.recordLocation(uid, loc);
          resolve(loc);
        },
        (err) => {
          console.warn('Geolocation acquisition error:', err.message);
          setLocationError(err.message);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
      );
    });
  };

  // Trigger emergency workflow
  const triggerEmergency = async ({ source = 'MANUAL_SOS', type = 'MANUAL_SOS', confidence = 1.0, metadata = {}, immediate = false }) => {
    // Prevent re-triggering if already in countdown or active emergency
    if (emergencyStatus === 'COUNTDOWN' || emergencyStatus === 'CONFIRMED' || emergencyStatus === 'NOTIFYING') {
      console.warn('Emergency already active or in countdown phase.');
      return activeIncident;
    }

    // Attempt GPS capture in background
    captureCurrentLocation();

    // Create incident in DB
    const newIncidentData = {
      type,
      source,
      confidence,
      status: immediate ? 'CONFIRMED' : 'COUNTDOWN',
      metadata,
      location: lastKnownLocation || null
    };

    const uid = currentUser?.uid || 'demo_user';
    let incident = null;
    try {
      incident = await dbService.createIncident(uid, newIncidentData);
    } catch {
      incident = { id: 'INC-' + Date.now(), ...newIncidentData };
    }
    setActiveIncident(incident);

    if (immediate) {
      await confirmEmergency('1-Click Direct Emergency Dispatch');
      return incident;
    }

    const duration = 15; // User requirement: 15 seconds constant
    setCountdownRemaining(duration);
    setEmergencyStatus('COUNTDOWN');

    return incident;
  };

  // Cancel Countdown
  const cancelCountdown = async (reason = 'User clicked "I\'m Okay"') => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }

    soundEffects.stopSirenLoop();
    soundEffects.playSafeChime();
    smsService.stopVoiceBroadcast();

    const uid = currentUser?.uid || 'demo_user';
    if (activeIncident) {
      await dbService.updateIncident(uid, activeIncident.id, {
        status: 'CANCELLED',
        cancelledAt: new Date().toISOString(),
        cancellationReason: reason
      });
    }

    setEmergencyStatus('IDLE');
    setActiveIncident(null);
    setCountdownRemaining(15);
  };

  // Confirm Emergency (either countdown expired or manual override / fast trigger)
  const confirmEmergency = async (reason = 'Countdown expired without cancellation') => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }

    setEmergencyStatus('CONFIRMED');
    soundEffects.startSirenLoop();
    soundEffects.playPhoneDialTone();
    nativeSafetyService.vibrateEmergency();

    // Trigger Native Lockscreen / Browser Notification in user's preferred language
    try {
      const prefLang = localStorage.getItem('safepulse_lang_code') || 'en';
      const userName = currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User';
      let notifTitle = '🚨 SAFEPULSE EMERGENCY SOS ALARM!';
      let notifBody = `Emergency alert active for ${userName}! Dispatching alerts to contacts.`;

      if (prefLang === 'te') {
        notifTitle = '🚨 అత్యవసర SOS హెచ్చరిక!';
        notifBody = `${userName} కోసం అత్యవసర హెచ్చరిక సక్రియంగా ఉంది! లైవ్ సేఫ్టీ కన్సోల్‌ని తనిఖీ చేయండి.`;
      } else if (prefLang === 'hi') {
        notifTitle = '🚨 आपातकालीन एसओएस अलार्म!';
        notifBody = `${userName} के लिए आपातकालीन अलर्ट सक्रिय है! लाइव सुरक्षा कंसोल देखें।`;
      } else if (prefLang === 'ta') {
        notifTitle = '🚨 அவசர SOS எச்சரிக்கை!';
        notifBody = `${userName} அவசர எச்சரிக்கை செயலில் உள்ளது! நேரலை பாதுகாப்பு கன்சோலை சரிபார்க்கவும்.`;
      }

      await nativeSafetyService.sendEmergencyNotification({ title: notifTitle, body: notifBody });
    } catch (e) {}

    const location = await captureCurrentLocation();
    const uid = currentUser?.uid || 'demo_user';
    const incidentId = activeIncident?.id || ('INC-' + Date.now());

    if (activeIncident) {
      await dbService.updateIncident(uid, incidentId, {
        status: 'CONFIRMED',
        confirmedAt: new Date().toISOString(),
        confirmationReason: reason,
        location: location || activeIncident.location
      });
    }

    // Direct hands-free dispatch of notifications (zero-touch, zero permissions asked)
    setEmergencyStatus('NOTIFYING');
    const contacts = await dbService.getEmergencyContacts(uid);
    const outcome = await dbService.dispatchEmergencyNotifications(
      uid,
      incidentId,
      { ...(activeIncident || {}), location },
      contacts
    );

    // Audio & voice broadcast announcement
    soundEffects.playDispatchedConfirmation();
    smsService.speakEmergencyVoiceBroadcast({
      userName: currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User',
      alertType: activeIncident?.source || 'Emergency SOS',
      contacts,
      location: location || activeIncident?.location
    });

    setEmergencyStatus(outcome.status || 'NOTIFIED');
    setActiveIncident(prev => prev ? { ...prev, ...outcome, location } : { id: incidentId, ...outcome, location });
  };

  // Resolve emergency incident
  const resolveEmergency = async (notes = 'Resolved by user') => {
    soundEffects.stopSirenLoop();
    soundEffects.playSafeChime();
    smsService.stopVoiceBroadcast();

    const uid = currentUser?.uid || 'demo_user';
    if (activeIncident) {
      await dbService.updateIncident(uid, activeIncident.id, {
        status: 'RESOLVED',
        resolvedAt: new Date().toISOString(),
        notes
      });
    }

    setEmergencyStatus('IDLE');
    setActiveIncident(null);
    setCountdownRemaining(15);
  };

  // Countdown timer effect
  useEffect(() => {
    if (emergencyStatus === 'COUNTDOWN') {
      countdownTimerRef.current = setInterval(() => {
        setCountdownRemaining(prev => {
          if (prev <= 1) {
            clearInterval(countdownTimerRef.current);
            confirmEmergency('Countdown expired (15s elapsed)');
            return 0;
          }

          if (userPreferencesRef.current.soundAlarmOnCountdown) {
            if (prev <= 10) {
              soundEffects.playUrgentTick();
            } else {
              soundEffects.playTick();
            }
          }
          return prev - 1;
        });
      }, 1000);

      return () => {
        if (countdownTimerRef.current) {
          clearInterval(countdownTimerRef.current);
        }
      };
    }
  }, [emergencyStatus]);

  // Safety Check-In Timer controls
  const startCheckInTimer = (minutes = 10, note = 'Safe Walk Check-In') => {
    const durationMs = Math.max(1, minutes) * 60 * 1000;
    const targetEnd = Date.now() + durationMs;
    checkInTargetEndRef.current = targetEnd;
    setCheckInNote(note);
    setCheckInRemainingSec(Math.round(durationMs / 1000));
    setCheckInActive(true);
    soundEffects.playSafeChime();
    nativeSafetyService.vibrateSuccess();
  };

  const extendCheckInTimer = (extraMinutes = 5) => {
    if (!checkInActive || !checkInTargetEndRef.current) return;
    checkInTargetEndRef.current += extraMinutes * 60 * 1000;
    setCheckInRemainingSec(calculateRemainingSeconds(checkInTargetEndRef.current));
    soundEffects.playTick();
  };

  const cancelCheckInTimer = () => {
    checkInTargetEndRef.current = null;
    setCheckInActive(false);
    setCheckInRemainingSec(0);
    setCheckInNote('');
    soundEffects.playSafeChime();
    nativeSafetyService.vibrateSuccess();
  };

  useEffect(() => {
    if (!checkInActive || !checkInTargetEndRef.current) return;
    const interval = setInterval(() => {
      const remaining = calculateRemainingSeconds(checkInTargetEndRef.current);
      setCheckInRemainingSec(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        checkInTargetEndRef.current = null;
        setCheckInActive(false);
        triggerEmergency({
          source: `Safety Check-In Timer Expired (${checkInNote || 'No Response'})`,
          type: 'CHECKIN_TIMEOUT',
          confidence: 1.0,
          immediate: true
        });
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [checkInActive, checkInNote]);

  const value = {
    emergencyStatus,
    activeIncident,
    countdownRemaining,
    lastKnownLocation,
    locationError,
    checkInActive,
    checkInRemainingSec,
    checkInNote,
    startCheckInTimer,
    extendCheckInTimer,
    cancelCheckInTimer,
    triggerEmergency,
    cancelCountdown,
    confirmEmergency,
    resolveEmergency,
    captureCurrentLocation
  };

  return (
    <EmergencyContext.Provider value={value}>
      {children}
    </EmergencyContext.Provider>
  );
}

export function useEmergency() {
  const context = useContext(EmergencyContext);
  if (!context) {
    throw new Error('useEmergency must be used within an EmergencyProvider');
  }
  return context;
}
