import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Smartphone,
  AlertTriangle,
  Volume2,
  VolumeX,
  MapPin,
  RefreshCw,
  Clock,
  ShieldAlert,
  CheckCircle2,
  ExternalLink,
  Radio,
  Info,
  Lock,
  Unlock,
  Key,
  KeyRound,
  Eye,
  EyeOff,
  UserX,
  ShieldCheck,
  PhoneCall,
  MessageSquare,
  Send,
  Delete,
  Trash2
} from 'lucide-react';
import { useEmergency } from '../context/EmergencyContext.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { LeafletMap } from '../components/LeafletMap.js';
import { dbService } from '../services/dbService.js';
import { soundEffects } from '../utils/soundEffects.js';
import { smsService } from '../services/smsService.js';

export function LostPhonePage() {
  const { currentUser } = useAuth();
  const { triggerEmergency, emergencyStatus, cancelCountdown, lastKnownLocation, captureCurrentLocation } = useEmergency();
  const { t } = useLanguage();

  const [isRinging, setIsRinging] = useState(false);
  const [deviceStatus, setDeviceStatus] = useState('NORMAL'); // 'NORMAL' | 'LOST_PENDING' | 'LOST_CONFIRMED'
  const [refreshing, setRefreshing] = useState(false);
  const [cachedLocation, setCachedLocation] = useState(null);

  // Lockscreen Password / PIN state (Default: 1234, unique per user account)
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [savedLockscreenPassword, setSavedLockscreenPassword] = useState(() => {
    const uid = currentUser?.uid || 'guest';
    return localStorage.getItem(`safepulse_lockscreen_password_${uid}`) || localStorage.getItem('safepulse_lockscreen_password') || '1234';
  });
  const [enteredPin, setEnteredPin] = useState('');
  const [showPasswordText, setShowPasswordText] = useState(false);
  const [pinError, setPinError] = useState('');
  const [isSettingNewPin, setIsSettingNewPin] = useState(false);
  const [newPinInput, setNewPinInput] = useState('');
  const [intruderAlertSent, setIntruderAlertSent] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [actionFeedback, setActionFeedback] = useState(null);
  const [dispatchResult, setDispatchResult] = useState(null);

  // Load emergency contacts
  useEffect(() => {
    const uid = currentUser?.uid || 'demo_user';
    dbService.getEmergencyContacts(uid).then(list => {
      if (list && list.length > 0) setContacts(list);
    });
  }, [currentUser]);

  // Sync password when user account changes
  useEffect(() => {
    const uid = currentUser?.uid || 'guest';
    const pwd = localStorage.getItem(`safepulse_lockscreen_password_${uid}`) || localStorage.getItem('safepulse_lockscreen_password') || '1234';
    setSavedLockscreenPassword(pwd);
  }, [currentUser?.uid]);

  // Load last known location
  useEffect(() => {
    if (currentUser?.uid) {
      dbService.getLatestLocation(currentUser.uid).then(loc => {
        if (loc) setCachedLocation(loc);
      });
    }
  }, [currentUser, lastKnownLocation]);

  const activeLoc = lastKnownLocation || cachedLocation || {
    latitude: 37.7749,
    longitude: -122.4194,
    accuracy: 9.5,
    timestamp: Date.now() - 3600000,
    recordedAt: new Date(Date.now() - 3600000).toISOString()
  };

  // Clean up sound on unmount
  useEffect(() => {
    return () => {
      soundEffects.stopLostPhoneHornLoop();
    };
  }, []);

  const handleMarkAsLost = async () => {
    setDeviceStatus('LOST_PENDING');
    startContinuousRinging();
    await triggerEmergency({
      source: 'Lost-Phone Protection Alert',
      type: 'LOST_PHONE',
      confidence: 1.0,
      metadata: { device: navigator.userAgent }
    });
  };

  const handleRecovered = () => {
    handleOwnerVerified();
  };

  // Start continuous horn loop and open password prompt
  const startContinuousRinging = () => {
    setIsRinging(true);
    setShowPasswordModal(true);
    setIntruderAlertSent(false);
    setEnteredPin('');
    setPinError('');
    setIsSettingNewPin(false);
    soundEffects.startLostPhoneHornLoop();
  };

  // Owner verified successfully (Horn stops, system disarms)
  const handleOwnerVerified = () => {
    soundEffects.stopLostPhoneHornLoop();
    soundEffects.playSafeChime();
    setIsRinging(false);
    setShowPasswordModal(false);
    setIntruderAlertSent(false);
    setDeviceStatus('NORMAL');
    setEnteredPin('');
    setPinError('');
    setIsSettingNewPin(false);
    cancelCountdown('Phone recovered by verified owner');
  };

  // Validate entered Lock Screen Password
  const handleVerifyPassword = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setPinError('');

    if (!enteredPin.trim()) {
      setPinError('Please enter your lockscreen password or PIN.');
      return;
    }

    if (enteredPin.trim() === savedLockscreenPassword.trim()) {
      handleOwnerVerified();
    } else {
      setPinError('Incorrect password! Alerting emergency contacts.');
      handleIntruderDetected(`Incorrect Lockscreen Password Entered ("${enteredPin}")`);
    }
  };

  // Save customized Lock Screen Password (isolated per user)
  const handleSaveNewPassword = (e) => {
    e.preventDefault();
    if (!newPinInput.trim()) return;
    const uid = currentUser?.uid || 'guest';
    const cleanPin = newPinInput.trim();
    localStorage.setItem(`safepulse_lockscreen_password_${uid}`, cleanPin);
    setSavedLockscreenPassword(cleanPin);
    setIsSettingNewPin(false);
    setNewPinInput('');
    setPinError('✅ Lockscreen password updated successfully!');
    setTimeout(() => setPinError(''), 3000);
  };

  // Handle dial pad button press
  const handlePinDigitPress = (digit) => {
    setPinError('');
    setEnteredPin(prev => prev + digit);
  };

  const handlePinBackspace = () => {
    setEnteredPin(prev => prev.slice(0, -1));
  };

  const primaryContact = contacts.find(c => c.isPrimary) || contacts[0];
  const gatewayConfig = smsService.getGatewayConfig();
  const hasCloudKey = Boolean(gatewayConfig.fast2smsApiKey || (gatewayConfig.twilioAccountSid && gatewayConfig.twilioAuthToken));

  const getIntruderMessage = () => {
    const userName = currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User';
    const mapsUrl = `https://maps.google.com/?q=${activeLoc.latitude},${activeLoc.longitude}`;
    return `🚨 CRITICAL SECURITY INTRUDER ALERT!
User: ${userName}
Trigger: Unauthorized Lockscreen Attempt on Lost Phone!
Entered PIN: "${enteredPin || '****'}"
Live GPS Location: ${mapsUrl}
Please check immediately or call back!`;
  };

  const handleBroadcastIntruderSms = async () => {
    soundEffects.playDispatchedConfirmation();
    const message = getIntruderMessage();
    const config = smsService.getGatewayConfig();

    if (config.fast2smsApiKey) {
      setActionFeedback(`⏳ Dispatching real SMS to all ${contacts.length} contacts via Fast2SMS...`);
      try {
        const res = await smsService.sendViaFast2SMS(config.fast2smsApiKey, contacts, message);
        if (res.success) {
          setActionFeedback(`✅ Real SMS delivered to all ${contacts.length} contacts simultaneously via Fast2SMS!`);
          setTimeout(() => setActionFeedback(null), 5000);
          return;
        } else {
          setActionFeedback(`⚠️ Fast2SMS notice: ${res.reason || res.error || 'Opening Messages app...'}`);
        }
      } catch (err) {
        console.warn('Fast2SMS intruder broadcast error:', err);
      }
    }

    // Direct native group SMS app launch with all contacts pre-filled
    setActionFeedback(`📱 Opening Messages app with all ${contacts.length} contacts in group SMS...`);
    smsService.openNativeMultiSms(contacts, message);
    setTimeout(() => setActionFeedback(null), 5000);
  };

  const handleCallMainContact = async () => {
    const contact = primaryContact;
    if (!contact || !contact.phone) return;
    soundEffects.playPhoneDialTone();
    const config = smsService.getGatewayConfig();

    if (config.twilioAccountSid && config.twilioAuthToken && config.twilioFromNumber && config.enableVoiceCalls !== false) {
      setActionFeedback(`📞 Placing Twilio Cloud Call to ${contact.name} (${contact.phone})...`);
      try {
        const res = await smsService.makeTwilioVoiceCalls(config, [contact], getIntruderMessage());
        if (res.success) {
          setActionFeedback(`✅ Twilio Voice Call placed to ${contact.name}! Mobile phone is ringing.`);
          setTimeout(() => setActionFeedback(null), 5000);
          return;
        }
      } catch (e) {
        console.warn('Twilio voice call error:', e);
      }
    }

    setActionFeedback(`📞 Opening phone dialer to call ${contact.name} (${contact.phone})...`);
    smsService.openNativePhoneDialer(contact.phone);
    setTimeout(() => setActionFeedback(null), 4000);
  };

  const handleWhatsAppAlert = (contact) => {
    const target = contact || primaryContact;
    if (!target || !target.phone) return;
    soundEffects.playSafeChime();
    setActionFeedback(`🟢 Opening WhatsApp for ${target.name}...`);
    smsService.triggerWhatsAppEmergency({
      phone: target.phone,
      contactName: target.name,
      message: getIntruderMessage()
    });
    setTimeout(() => setActionFeedback(null), 4000);
  };

  // Intruder detected: wrong password entered
  const handleIntruderDetected = async (reason = 'Unauthorized Lockscreen Attempt') => {
    setIntruderAlertSent(true);

    try {
      const uid = currentUser?.uid || 'demo_user';
      const contactList = contacts.length > 0 ? contacts : ((await dbService.getEmergencyContacts(uid)) || []);
      const userName = currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User';
      const mapsUrl = `https://maps.google.com/?q=${activeLoc.latitude},${activeLoc.longitude}`;

      const intruderMessage = `🚨 CRITICAL SECURITY INTRUDER ALERT!
Someone entered a wrong lockscreen password on the phone of ${userName}!
Reason: ${reason}
Live GPS Location: ${mapsUrl}
Please check immediately!`;

      // 1. Dispatch to all emergency contacts via gateway
      const res = await smsService.dispatchViaGateway(contactList, intruderMessage, activeLoc);
      setDispatchResult(res);

      // 2. Record security incident in database
      await dbService.createIncident(uid, {
        type: 'LOST_PHONE',
        source: 'Lost Phone Intruder Detection',
        confidence: 0.99,
        status: 'CONFIRMED',
        metadata: {
          reason,
          location: activeLoc
        }
      });

      // 3. Voice broadcast on device
      smsService.speakEmergencyVoiceBroadcast({
        userName,
        alertType: 'Security Intruder Alarm on Lost Phone',
        contacts: contactList,
        location: activeLoc
      });

    } catch (err) {
      console.error('Intruder alert dispatch error:', err);
    }
  };

  const handleRequestLocationUpdate = async () => {
    setRefreshing(true);
    const loc = await captureCurrentLocation();
    if (loc) setCachedLocation(loc);
    setRefreshing(false);
  };

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            {t('lost_title')}
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            {t('lost_subtitle')}
          </p>
        </div>

        {/* Global Device Status Indicator */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-xl bg-navy-900 border border-white/10 text-xs">
            <span className={`w-2.5 h-2.5 rounded-full ${isRinging ? 'bg-emergency-400 animate-ping' : 'bg-safe-400'}`} />
            <span className="font-mono text-slate-300">
              Status: <strong className={isRinging ? 'text-emergency-400' : 'text-safe-400'}>
                {isRinging ? 'ALARM RINGING' : 'SECURE'}
              </strong>
            </span>
          </div>

          {deviceStatus !== 'NORMAL' && (
            <button
              onClick={handleRecovered}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-navy-950 font-bold text-xs shadow-glow-cyan transition-all cursor-pointer"
            >
              Device Recovered
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Left Map + Right Horn Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Live Device Location Map */}
        <div className="lg:col-span-2 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel p-4 flex flex-col space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-2">
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-cyan-glow" />
              <span className="text-xs font-semibold text-white">
                Device Last Known GPS Location
              </span>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={handleRequestLocationUpdate}
                disabled={refreshing}
                className="px-3 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-cyan-glow text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>{refreshing ? 'Updating GPS...' : 'Refresh GPS'}</span>
              </button>

              <a
                href={`https://www.google.com/maps?q=${activeLoc.latitude},${activeLoc.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-cyan-glow hover:underline flex items-center space-x-1 py-1 px-2 rounded-lg hover:bg-cyan-500/10 transition-colors"
              >
                <span>Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="h-[380px] w-full rounded-2xl overflow-hidden">
            <LeafletMap
              latitude={activeLoc.latitude}
              longitude={activeLoc.longitude}
              accuracy={activeLoc.accuracy}
              label="Lost Device Position"
            />
          </div>

          <div className="flex items-center justify-between px-2 pt-1">
            <div className="flex items-center space-x-2 text-xs text-slate-400">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>
                Recorded:{' '}
                <strong className="text-white">
                  {activeLoc.recordedAt ? new Date(activeLoc.recordedAt).toLocaleString() : 'Recent'}
                </strong>
              </span>
            </div>
            <div className="text-[11px] text-slate-400 font-mono">
              Accuracy: ~{Math.round(activeLoc.accuracy || 10)}m
            </div>
          </div>
        </div>

        {/* Right 1 Col: Acoustic Horn & Lockscreen Password Controls */}
        <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-6">
          <div>
            <h3 className="text-base font-bold text-white">Ring Loud Sound</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Horns continuously until owner enters lockscreen password
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-navy-950 border border-white/5 text-center space-y-4">
            <div className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center transition-all ${
              isRinging
                ? 'bg-emergency-500 text-white shadow-glow-red animate-bounce'
                : 'bg-navy-800 text-slate-400'
            }`}>
              {isRinging ? <Volume2 className="w-8 h-8" /> : <VolumeX className="w-8 h-8" />}
            </div>

            <div>
              <div className="text-sm font-bold text-white">
                {isRinging ? 'Continuous Horn Sounding...' : 'Ringer is Off'}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {isRinging
                  ? 'Horn will not stop until verified by lockscreen password.'
                  : 'Tap button below to start non-stop horn.'}
              </p>
            </div>

            {isRinging ? (
              <button
                onClick={() => setShowPasswordModal(true)}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-navy-950 text-xs font-black shadow-glow-cyan transition-all cursor-pointer flex items-center justify-center space-x-2"
              >
                <Lock className="w-4 h-4 text-navy-950" />
                <span>Enter Password to Silence Horn</span>
              </button>
            ) : (
              <button
                onClick={startContinuousRinging}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-glow to-electric-500 text-navy-950 text-xs font-bold shadow-glow-cyan transition-all cursor-pointer flex items-center justify-center space-x-2"
              >
                <Volume2 className="w-4 h-4 text-navy-950" />
                <span>Play Loud Ring Sound</span>
              </button>
            )}
          </div>

          {/* Anti-Theft Protection Notice */}
          <div className="p-4 rounded-2xl bg-navy-950/80 border border-white/5 space-y-2 text-xs text-slate-400">
            <div className="flex items-center space-x-2 text-slate-300 font-semibold">
              <ShieldCheck className="w-4 h-4 text-cyan-glow" />
              <span>Anti-Theft Protection</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              If someone tries to enter a wrong lockscreen password, an emergency intruder alert with live GPS coordinates is dispatched to all your contacts immediately.
            </p>
          </div>

          {/* Lockscreen Security PIN Card */}
          <div className="p-4 rounded-2xl bg-navy-950/80 border border-white/5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-slate-300 font-semibold text-xs">
                <KeyRound className="w-4 h-4 text-cyan-glow" />
                <span>Lockscreen Password</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                Default: 1234
              </span>
            </div>

            {!isSettingNewPin ? (
              <div className="flex items-center justify-between bg-navy-900/80 p-3 rounded-xl border border-white/10 text-xs">
                <div className="space-y-0.5">
                  <span className="text-slate-400 text-[11px] block">Current PIN / Password:</span>
                  <span className="font-mono text-cyan-300 font-bold text-sm tracking-wider">
                    {showPasswordText ? savedLockscreenPassword : '••••'}
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowPasswordText(!showPasswordText)}
                    className="p-1.5 rounded-lg bg-navy-800 text-slate-400 hover:text-white cursor-pointer"
                    title={showPasswordText ? 'Hide PIN' : 'Show PIN'}
                  >
                    {showPasswordText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingNewPin(true);
                      setNewPinInput('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-[11px] font-bold border border-cyan-400/30 transition-all cursor-pointer"
                  >
                    Change PIN
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveNewPassword} className="space-y-2.5 bg-navy-900/80 p-3 rounded-xl border border-cyan-500/30">
                <label className="block text-[11px] font-semibold text-slate-300">
                  Enter New PIN / Password:
                </label>
                <input
                  type="text"
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value)}
                  placeholder="e.g. 1234"
                  className="w-full px-3 py-2 bg-navy-950 border border-cyan-500/50 rounded-lg text-white text-xs font-mono focus:outline-none"
                  autoFocus
                  required
                />
                <div className="flex items-center space-x-2">
                  <button
                    type="submit"
                    className="flex-1 py-1.5 rounded-lg bg-gradient-to-r from-cyan-glow to-electric-500 text-navy-950 font-bold text-[11px] cursor-pointer shadow-glow-cyan"
                  >
                    Save New PIN
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSettingNewPin(false)}
                    className="px-3 py-1.5 rounded-lg bg-navy-800 text-slate-300 font-semibold text-[11px] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

        </div>

      </div>

      {/* FULL-SCREEN LOCKSCREEN PASSWORD VERIFICATION MODAL */}
      <AnimatePresence>
        {showPasswordModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/90 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md p-6 sm:p-8 rounded-3xl bg-navy-900 border-2 border-emergency-500/80 glass-panel shadow-2xl relative z-50 space-y-6"
            >
              
              {/* Horn Alarm Status Bar */}
              <div className="p-3.5 rounded-2xl bg-emergency-600/20 border border-emergency-500/60 flex items-center justify-between text-emergency-300 text-xs font-bold animate-pulse">
                <div className="flex items-center space-x-2">
                  <Volume2 className="w-5 h-5 text-emergency-400 shrink-0" />
                  <span>🚨 CONTINUOUS HORN SOUNDING NON-STOP</span>
                </div>
                <span className="font-mono text-[10px] bg-emergency-500 text-white px-2 py-0.5 rounded">
                  LOCKED
                </span>
              </div>

              {/* Title & Instructions */}
              <div className="text-center space-y-1">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-glow mb-2">
                  <KeyRound className="w-7 h-7 animate-pulse" />
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  Enter Lock Screen Password
                </h2>
                <p className="text-slate-300 text-xs">
                  Enter your lockscreen password or PIN to silence the continuous horn.
                </p>
              </div>

              {/* Intruder Alert Warning Banner (If wrong password entered) */}
              {intruderAlertSent && (
                <div className="p-4 rounded-2xl bg-rose-950/80 border-2 border-rose-500 text-rose-200 text-xs space-y-3 shadow-glow-red text-left">
                  <div className="flex items-center space-x-2 font-bold text-rose-300">
                    <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 animate-bounce" />
                    <span className="text-sm font-extrabold tracking-wide uppercase">
                      SECURITY INTRUDER ALERT TRIGGERED!
                    </span>
                  </div>

                  <p className="leading-relaxed text-[11px] text-slate-200">
                    {hasCloudKey
                      ? '⚡ Cloud Gateway: Live GPS Intruder Alert dispatched to emergency contacts via Fast2SMS / Twilio.'
                      : `Unauthorized password attempt detected! Tap below to immediately alert all ${contacts.length} emergency contacts via Group SMS and call your Main Contact:`}
                  </p>

                  {!hasCloudKey && (
                    <div className="p-2.5 rounded-xl bg-cyan-950/60 border border-cyan-500/30 text-[11px] text-slate-300 flex items-center justify-between gap-2 flex-wrap">
                      <span>🚀 For 100% automated background sending with 0 clicks:</span>
                      <a
                        href="/settings"
                        className="px-2.5 py-1 rounded-lg bg-cyan-glow hover:bg-cyan-300 text-navy-950 font-bold text-[10px] inline-flex items-center space-x-1"
                      >
                        <span>Add Fast2SMS in Settings</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  {/* 1-Tap Direct Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {/* Broadcast SMS to All */}
                    <button
                      type="button"
                      onClick={handleBroadcastIntruderSms}
                      className="p-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-extrabold text-xs flex items-center space-x-2 shadow-md transition-all transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer text-left"
                    >
                      <MessageSquare className="w-4 h-4 text-white shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="font-extrabold text-xs truncate">
                          📱 1-Tap: Group SMS to All ({contacts.length})
                        </div>
                        <div className="text-[10px] text-cyan-200 truncate">
                          Pre-fills live GPS & Intruder alert
                        </div>
                      </div>
                    </button>

                    {/* Call Main Contact */}
                    {primaryContact && (
                      <button
                        type="button"
                        onClick={handleCallMainContact}
                        className="p-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs flex items-center space-x-2 shadow-md transition-all transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer text-left"
                      >
                        <PhoneCall className="w-4 h-4 text-white shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="font-extrabold text-xs truncate">
                            📞 1-Tap: Call Main Contact
                          </div>
                          <div className="text-[10px] text-emerald-200 truncate">
                            {primaryContact.name} ({primaryContact.phone})
                          </div>
                        </div>
                      </button>
                    )}
                  </div>

                  {/* WhatsApp Quick Alert */}
                  {primaryContact && (
                    <button
                      type="button"
                      onClick={() => handleWhatsAppAlert(primaryContact)}
                      className="w-full py-2 px-3 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center space-x-2 transition-all cursor-pointer"
                    >
                      <span>🟢 Send WhatsApp Intruder Alert with GPS to {primaryContact.name}</span>
                    </button>
                  )}

                  {/* Action feedback toast */}
                  {actionFeedback && (
                    <div className="p-2 rounded-xl bg-cyan-950 border border-cyan-400 text-cyan-200 text-xs text-center font-mono">
                      {actionFeedback}
                    </div>
                  )}

                  {/* Contacts Summary */}
                  {contacts.length > 0 && (
                    <div className="pt-1.5 border-t border-rose-500/30 text-[10px] font-mono text-slate-300 flex items-center justify-between flex-wrap gap-1">
                      <span>Main Contact: <strong className="text-amber-300">{primaryContact?.name} ({primaryContact?.phone})</strong></span>
                      <span className="text-cyan-300 font-bold">{contacts.length} Contacts</span>
                    </div>
                  )}
                </div>
              )}

              {pinError && (
                <div className={`p-2.5 rounded-xl text-xs text-center font-medium ${
                  pinError.startsWith('✅')
                    ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                    : 'bg-emergency-500/15 border border-emergency-500/40 text-emergency-300'
                }`}>
                  {pinError}
                </div>
              )}

              {/* Lockscreen Password / PIN Form */}
              <form onSubmit={handleVerifyPassword} className="space-y-4">
                
                {/* Input Field with Eye Toggle */}
                <div className="relative">
                  <input
                    type={showPasswordText ? 'text' : 'password'}
                    value={enteredPin}
                    onChange={(e) => setEnteredPin(e.target.value)}
                    placeholder="Enter PIN (Default: 1234)"
                    className="w-full px-4 py-3 bg-navy-950 border-2 border-cyan-500/40 rounded-xl text-center text-white text-base tracking-widest font-mono focus:outline-none focus:border-cyan-400"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswordText(!showPasswordText)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showPasswordText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Numeric Dial Pad */}
                <div className="grid grid-cols-3 gap-2 max-w-xs mx-auto">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => handlePinDigitPress(digit.toString())}
                      className="py-2.5 rounded-xl bg-navy-950 hover:bg-navy-800 border border-white/10 text-white font-mono font-bold text-sm transition-all cursor-pointer active:scale-95"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setEnteredPin('')}
                    className="py-2.5 rounded-xl bg-navy-950 hover:bg-navy-800 border border-white/10 text-slate-400 text-xs font-semibold cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePinDigitPress('0')}
                    className="py-2.5 rounded-xl bg-navy-950 hover:bg-navy-800 border border-white/10 text-white font-mono font-bold text-sm transition-all cursor-pointer active:scale-95"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={handlePinBackspace}
                    className="py-2.5 rounded-xl bg-navy-950 hover:bg-navy-800 border border-white/10 text-slate-400 flex items-center justify-center cursor-pointer"
                  >
                    <Delete className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-center text-[11px] text-slate-400">
                  Default Password: <span className="font-mono text-cyan-300 font-bold">{savedLockscreenPassword}</span>
                </div>

                {/* Action Buttons */}
                <div className="pt-1">
                  <button
                    type="submit"
                    className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-safe-500 hover:from-emerald-400 hover:to-safe-400 text-navy-950 font-black text-xs shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    <Unlock className="w-4 h-4 text-navy-950" />
                    <span>Unlock & Silence Horn</span>
                  </button>
                </div>
              </form>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
