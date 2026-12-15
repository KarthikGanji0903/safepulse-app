import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, ShieldCheck, PhoneCall, MapPin, Radio, CheckCircle, Send, MessageSquare, Copy, Check, ExternalLink, Globe } from 'lucide-react';
import { useEmergency } from '../context/EmergencyContext.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { dbService } from '../services/dbService.js';
import { smsService } from '../services/smsService.js';
import { soundEffects } from '../utils/soundEffects.js';
import { getMedicalId, formatMedicalSummary } from '../utils/safetyTools.js';
import { TRANSLATIONS } from '../context/translations/index.js';

export function EmergencyCountdownModal() {
  const {
    emergencyStatus,
    activeIncident,
    countdownRemaining,
    cancelCountdown,
    confirmEmergency,
    resolveEmergency,
    lastKnownLocation
  } = useEmergency();

  const { currentUser } = useAuth();
  const { currentLang, selectedLanguageObj, languages, setLanguage, t } = useLanguage();
  const [contacts, setContacts] = useState([]);
  const [actionFeedback, setActionFeedback] = useState(null);
  const [copiedContactId, setCopiedContactId] = useState(null);
  const hasAutoDispatchedRef = useRef(false);

  // Audible voice warning in user's preferred language whenever countdown begins or finishes
  useEffect(() => {
    if (emergencyStatus === 'COUNTDOWN') {
      const isVoice = activeIncident?.source === 'VOICE_KEYWORD';
      const warningText = isVoice
        ? t('voice_alert_voice_countdown', 'Warning. Distress keyword detected. Starting emergency countdown. Tap cancel if you are safe.')
        : t('voice_alert_fall_countdown', 'Warning. Fall detected. Starting emergency countdown. Tap cancel if you are safe.');
      soundEffects.speakVoice(warningText, selectedLanguageObj?.voiceLang);
    } else if (emergencyStatus === 'CONFIRMED' || emergencyStatus === 'NOTIFYING') {
      soundEffects.speakVoice(
        t('voice_alert_confirmed', 'Emergency confirmed. Calling your emergency contacts with your live location now.'),
        selectedLanguageObj?.voiceLang
      );
    }
  }, [emergencyStatus, currentLang]);

  const handleCancelCountdown = () => {
    soundEffects.speakVoice(
      t('voice_alert_cancelled', 'Emergency alert cancelled. You are safe.'),
      selectedLanguageObj?.voiceLang
    );
    cancelCountdown("User confirmed safe via 'I'm Okay' button");
  };

  useEffect(() => {
    const uid = currentUser?.uid || 'demo_user';
    dbService.getEmergencyContacts(uid).then(list => {
      if (list && list.length > 0) setContacts(list);
    });
  }, [currentUser, emergencyStatus]);

  const mapsLink = lastKnownLocation?.latitude
    ? `https://maps.google.com/?q=${lastKnownLocation.latitude},${lastKnownLocation.longitude}`
    : 'https://maps.google.com';

  const uid = currentUser?.uid || 'demo_user';
  const medicalId = getMedicalId(uid);
  const medicalSummary = formatMedicalSummary(medicalId);

  const alertMessage = smsService.buildEmergencyMessage({
    userName: currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User',
    alertType: activeIncident?.source || 'Fall / Voice Distress Anomaly',
    location: lastKnownLocation,
    time: new Date().toLocaleTimeString(),
    lang: currentLang,
    medicalSummary
  });

  useEffect(() => {
    if ((emergencyStatus === 'CONFIRMED' || emergencyStatus === 'NOTIFYING' || emergencyStatus === 'NOTIFIED') && contacts.length > 0) {
      if (!hasAutoDispatchedRef.current) {
        hasAutoDispatchedRef.current = true;
      }
    } else if (emergencyStatus === 'IDLE' || emergencyStatus === 'RESOLVED') {
      hasAutoDispatchedRef.current = false;
      setActionFeedback(null);
      setCopiedContactId(null);
    }
  }, [emergencyStatus, contacts]);

  if (emergencyStatus === 'IDLE' || emergencyStatus === 'RESOLVED') return null;

  const totalTime = 15;
  const strokeDashoffset = 283 - (283 * (totalTime - countdownRemaining)) / totalTime;

  const primaryContact = contacts.find(c => c.isPrimary) || contacts[0];
  const gatewayConfig = smsService.getGatewayConfig();
  const hasCloudKey = Boolean(gatewayConfig.fast2smsApiKey || (gatewayConfig.twilioAccountSid && gatewayConfig.twilioAuthToken));

  const handleManualCall = async (contact) => {
    if (!contact || !contact.phone) return;
    soundEffects.playPhoneDialTone();
    const config = smsService.getGatewayConfig();

    if (config.twilioAccountSid && config.twilioAuthToken && config.twilioFromNumber && config.enableVoiceCalls !== false) {
      setActionFeedback(`📞 Placing Twilio Cloud Call to ${contact.name} (${contact.phone})...`);
      try {
        const res = await smsService.makeTwilioVoiceCalls(config, [contact], alertMessage);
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

  const handleManualSms = async (contact) => {
    if (!contact || !contact.phone) return;
    soundEffects.playSafeChime();
    const config = smsService.getGatewayConfig();

    if (config.fast2smsApiKey) {
      setActionFeedback(`⏳ Sending real SMS to ${contact.name} via Fast2SMS...`);
      try {
        const res = await smsService.sendViaFast2SMS(config.fast2smsApiKey, [contact], alertMessage);
        if (res.success) {
          setActionFeedback(`✅ Real SMS delivered to ${contact.name} via Fast2SMS!`);
          setTimeout(() => setActionFeedback(null), 5000);
          return;
        }
      } catch (e) {
        console.warn('Fast2SMS single SMS error:', e);
      }
    }

    setActionFeedback(`📱 Opening SMS app for ${contact.name}...`);
    smsService.openNativeSms(contact.phone, alertMessage);
    setTimeout(() => setActionFeedback(null), 4000);
  };

  const handleBroadcastSmsAll = async () => {
    soundEffects.playDispatchedConfirmation();
    const config = smsService.getGatewayConfig();

    if (config.fast2smsApiKey) {
      setActionFeedback(`⏳ Dispatching real SMS to all ${contacts.length} contacts via Fast2SMS...`);
      try {
        const res = await smsService.sendViaFast2SMS(config.fast2smsApiKey, contacts, alertMessage);
        if (res.success) {
          setActionFeedback(`✅ Real SMS delivered to all ${contacts.length} contacts simultaneously via Fast2SMS!`);
          setTimeout(() => setActionFeedback(null), 5000);
          return;
        } else {
          setActionFeedback(`⚠️ Fast2SMS notice: ${res.reason || res.error || 'Opening group SMS app...'}`);
        }
      } catch (err) {
        console.warn('Fast2SMS broadcast error:', err);
      }
    }

    // Direct native group SMS app launch with all contacts pre-filled
    setActionFeedback(`📱 Opening Messages app with all ${contacts.length} contacts in group SMS...`);
    smsService.openNativeMultiSms(contacts, alertMessage);
    setTimeout(() => setActionFeedback(null), 5000);
  };

  const handleWhatsApp = (contact) => {
    if (!contact || !contact.phone) return;
    soundEffects.playSafeChime();
    setActionFeedback(`🟢 Opening WhatsApp for ${contact.name}...`);
    smsService.triggerWhatsAppEmergency({
      phone: contact.phone,
      contactName: contact.name,
      message: alertMessage
    });
    setTimeout(() => setActionFeedback(null), 4000);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/90 backdrop-blur-md overflow-y-auto"
      >
        <motion.div
          initial={{ scale: 0.9, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.9, y: 20 }}
          className="relative w-full max-w-lg p-6 sm:p-8 bg-navy-900 border-2 border-emergency-500 rounded-3xl shadow-glow-red text-center my-8 max-h-[90vh] overflow-y-auto"
        >
          {/* Animated background beacon */}
          <div className="absolute -top-24 -left-24 w-48 h-48 bg-emergency-600/20 rounded-full blur-3xl animate-ping-slow pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-emergency-600/20 rounded-full blur-3xl animate-ping-slow pointer-events-none" />

          {emergencyStatus === 'COUNTDOWN' ? (
            <>
              {/* Header Warning Bar with Preferred Language Switcher */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 mb-3">
                <div className="flex items-center space-x-2 text-emergency-400 text-left">
                  <span className="flex h-3 w-3 relative shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emergency-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emergency-500"></span>
                  </span>
                  <span className="text-xs uppercase font-mono font-bold tracking-widest">
                    {t('modal_sos_detected', 'SOS EMERGENCY TRIGGERED!')}
                  </span>
                </div>

                {/* Live Preferred Language Selector inside Modal */}
                <div className="flex items-center space-x-1 bg-navy-950/90 px-2 py-1 rounded-xl border border-white/10 shrink-0">
                  <Globe className="w-3.5 h-3.5 text-cyan-glow mr-1" />
                  {languages.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setLanguage(l.id);
                        const isVoice = activeIncident?.source === 'VOICE_KEYWORD';
                        const nextWarning = TRANSLATIONS[l.id]?.[isVoice ? 'voice_alert_voice_countdown' : 'voice_alert_fall_countdown']
                          || 'Warning. Emergency detected.';
                        soundEffects.speakVoice(nextWarning, l.voiceLang);
                      }}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${currentLang === l.id
                          ? 'bg-gradient-to-r from-cyan-glow to-electric-500 text-navy-950 shadow-sm'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                    >
                      {l.native}
                    </button>
                  ))}
                </div>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">
                {activeIncident?.source === 'VOICE_KEYWORD'
                  ? t('modal_voice_detected', 'VOICE DISTRESS DETECTED!')
                  : t('modal_fall_detected', 'FALL DETECTED!')}
              </h2>

              <p className="text-slate-300 text-xs sm:text-sm mb-4">
                {t('modal_countdown_msg', 'Sending automated emergency alerts with live GPS coordinates in:')}
              </p>

              {/* Circular Countdown Gauge */}
              <div className="relative w-36 h-36 mx-auto mb-5 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.1)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    stroke="#EF4444"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray="283"
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-1000 ease-linear"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-4xl sm:text-5xl font-mono font-extrabold text-white tracking-tighter">
                    {countdownRemaining}
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    {t('time_sec', 'Seconds')}
                  </span>
                </div>
              </div>

              {/* Target Contacts Preview */}
              {contacts.length > 0 && (
                <div className="bg-navy-950/70 border border-white/10 rounded-2xl p-3 mb-4 text-left">
                  <div className="text-[11px] font-mono uppercase text-slate-400 font-bold mb-1.5 flex items-center justify-between">
                    <span>{t('modal_status_dispatch_title', 'Direct Cloud Broadcast')} ({contacts.length} {t('contacts_title', 'Contacts')}):</span>
                    <span className="text-amber-400 font-mono text-[10px]">{countdownRemaining}s</span>
                  </div>
                  <div className="space-y-1">
                    {contacts.map(c => (
                      <div key={c.id} className="flex items-center justify-between text-xs text-slate-200 py-0.5">
                        <span className="font-semibold">👤 {c.name}</span>
                        <span className="text-cyan-glow font-mono text-[11px]">{c.phone}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Telemetry Snapshot */}
              <div className="bg-navy-950/60 border border-white/10 rounded-xl p-2.5 mb-5 text-left flex items-center justify-between text-xs text-slate-300">
                <div className="flex items-center space-x-2">
                  <MapPin className="w-4 h-4 text-cyan-glow flex-shrink-0" />
                  <span className="truncate">
                    {lastKnownLocation
                      ? `GPS: ${lastKnownLocation.latitude.toFixed(4)}, ${lastKnownLocation.longitude.toFixed(4)}`
                      : t('modal_gps_acquiring', 'Acquiring GPS coordinates...')}
                  </span>
                </div>
                <div className="flex items-center space-x-1 text-slate-400 flex-shrink-0">
                  <Radio className="w-3.5 h-3.5 text-emergency-400 animate-pulse" />
                  <span>{t('modal_armed', 'Armed')}</span>
                </div>
              </div>

              {/* Actions: Cancel vs Fast Trigger */}
              <div className="space-y-3">
                <button
                  onClick={handleCancelCountdown}
                  className="w-full py-4 px-6 bg-gradient-to-r from-safe-500 to-emerald-600 hover:from-safe-400 hover:to-emerald-500 text-white font-bold text-base sm:text-lg rounded-2xl shadow-lg shadow-safe-500/25 transition-all transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <ShieldCheck className="w-6 h-6" />
                  <span>{t('modal_cancel_btn', "I'M OKAY — CANCEL ALERT")} ({countdownRemaining}s)</span>
                </button>

                <button
                  onClick={() => confirmEmergency('Fast Trigger: User skipped countdown for immediate dispatch')}
                  className="w-full py-3.5 px-4 bg-gradient-to-r from-red-600 to-emergency-600 hover:from-red-500 hover:to-emergency-500 text-white font-extrabold text-sm rounded-2xl shadow-glow-red transition-all flex items-center justify-center space-x-2 transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
                >
                  <AlertTriangle className="w-4 h-4" />
                  <span>⚡ {t('modal_confirm_btn', 'SEND ALERTS NOW (IMMEDIATELY)')}</span>
                </button>
              </div>
            </>
          ) : (
            /* Emergency Dispatched / Notified State */
            <div className="space-y-4 text-left">
              <div className="flex items-center justify-center space-x-2 text-rose-400">
                <span className="flex h-3 w-3 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
                </span>
                <span className="text-xs uppercase font-mono font-bold tracking-widest text-center">
                  {t('modal_dispatched_badge', 'EMERGENCY SOS DIRECTLY DISPATCHED')}
                </span>
              </div>

              <div className="text-center">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                  {t('modal_dispatched_heading', 'Alerts Sent Directly to Contacts')}
                </h2>
                <p className="text-slate-300 text-xs mt-1">
                  {t('modal_dispatched_body', 'Automated Phone Calls and Emergency SMS have been directly dispatched to all contacts simultaneously.')}
                </p>
              </div>

              {/* Audio broadcast feedback */}
              <div className="p-2.5 rounded-xl bg-navy-950/80 border border-cyan-500/30 text-cyan-200 text-xs flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Radio className="w-3.5 h-3.5 text-cyan-400 animate-pulse flex-shrink-0" />
                  <span className="text-[11px]">{t('modal_voice_active_speaker', '🎙️ Automated Voice Call Dispatcher active on audio speaker')}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono">{t('modal_hands_free', 'Hands-Free')}</span>
              </div>

              {/* Action feedback toast if user clicked */}
              {actionFeedback && (
                <div className="p-2.5 rounded-xl bg-cyan-950 border border-cyan-400 text-cyan-200 text-xs text-center font-mono animate-fadeIn">
                  {actionFeedback}
                </div>
              )}

              {/* CONTACTS LIST & DISPATCH ACTIONS */}
              <div className="space-y-3 pt-1">
                {/* Quick Dispatch Action Bar */}
                {contacts.length > 0 && (
                  <div className="space-y-2 pb-1">
                    <div className="text-[11px] font-mono uppercase text-slate-400 font-bold flex items-center justify-between">
                      <span>{t('modal_status_dispatch_title', 'Emergency Dispatch Actions:')}</span>
                      <span className="text-cyan-glow font-mono text-[10px]">{contacts.length} Contacts Saved</span>
                    </div>

                    {/* Primary 1-Tap Buttons */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {/* Broadcast SMS to ALL Contacts */}
                      <button
                        type="button"
                        id="broadcast-sms-all-btn"
                        onClick={handleBroadcastSmsAll}
                        className="w-full p-3 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-extrabold text-xs flex items-center space-x-2.5 shadow-lg shadow-blue-500/30 transition-all transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer text-left"
                      >
                        <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                          <MessageSquare className="w-4 h-4 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-extrabold text-white text-xs truncate">
                            {hasCloudKey ? '⚡ Cloud Broadcast SMS' : '📱 1-Tap: Group SMS to All'} ({contacts.length})
                          </div>
                          <div className="text-[10px] text-cyan-200 truncate">
                            {hasCloudKey ? 'Dispatches via Fast2SMS API' : 'Opens Messages app with all 4 contacts & GPS'}
                          </div>
                        </div>
                      </button>

                      {/* Call Main Contact (Akka) */}
                      {primaryContact && (
                        <button
                          type="button"
                          id="call-main-contact-btn"
                          onClick={() => handleManualCall(primaryContact)}
                          className="w-full p-3 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs flex items-center space-x-2.5 shadow-lg shadow-emerald-500/30 transition-all transform hover:scale-[1.01] active:scale-[0.98] cursor-pointer text-left"
                        >
                          <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                            <PhoneCall className="w-4 h-4 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-extrabold text-white text-xs truncate">
                              📞 1-Tap: Call Main Contact
                            </div>
                            <div className="text-[10px] text-emerald-200 truncate">
                              {primaryContact.name} ({primaryContact.phone})
                            </div>
                          </div>
                        </button>
                      )}
                    </div>

                    {/* Browser SIM Notice when no cloud gateway is configured */}
                    {!hasCloudKey && (
                      <div className="p-3 rounded-2xl bg-cyan-950/50 border border-cyan-500/30 text-slate-300 text-[11px] leading-snug space-y-2">
                        <div>
                          <span className="text-cyan-glow font-bold">💡 Why does Chrome open Messages & Phone app?</span>
                          <p className="text-slate-300 mt-0.5">
                            Mobile browsers strictly block websites from silently sending SMS or calling from your SIM without you tapping Send/Call.
                          </p>
                        </div>
                        <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-emerald-300 font-semibold text-[11px]">
                            🚀 To enable 100% automated background sending with 0 clicks:
                          </span>
                          <a
                            href="/settings"
                            className="px-3 py-1 rounded-xl bg-cyan-glow hover:bg-cyan-300 text-navy-950 font-bold text-[11px] shadow-sm transition-all inline-flex items-center space-x-1"
                          >
                            <span>Enable Fast2SMS (Settings)</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Contacts List with clear roles and quick actions */}
                <div className="space-y-2">
                  {contacts.length > 0 ? (
                    contacts.map(c => {
                      const isMain = c.isPrimary || (contacts.filter(item => item.isPrimary).length === 0 && contacts[0]?.id === c.id);
                      return (
                        <div
                          key={c.id}
                          className={`p-3 rounded-2xl bg-navy-950 border ${isMain ? 'border-amber-500/40 shadow-glow-amber' : 'border-white/10'} flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-inner`}
                        >
                          <div>
                            <div className="text-xs font-bold text-white flex items-center space-x-1.5 flex-wrap">
                              <span>👤 {c.name}</span>
                              {isMain && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-mono text-[9px] font-bold">
                                  ⭐ MAIN CONTACT (CALL PRIORITY)
                                </span>
                              )}
                              <span className="text-[10px] text-cyan-glow font-mono">
                                ({c.relationship || t('contacts_relation_family', 'Family Member')})
                              </span>
                            </div>
                            <div className="text-xs text-slate-300 font-mono font-semibold mt-0.5">
                              {c.phone}
                            </div>

                            {/* Status Badges */}
                            <div className="flex items-center space-x-1.5 mt-1 flex-wrap gap-1">
                              {isMain ? (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-bold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                                  <span>📞 Automated Call Target</span>
                                </span>
                              ) : null}
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 font-mono text-[10px] font-bold">
                                <span>📱 Simultaneous SMS Recipient</span>
                              </span>
                            </div>
                          </div>

                          {/* Direct Actions: Call, SMS, WhatsApp */}
                          <div className="flex items-center space-x-1.5 flex-wrap shrink-0">
                            <button
                              type="button"
                              onClick={() => handleManualCall(c)}
                              title={`Call ${c.name}`}
                              className="px-2.5 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-200 text-[11px] font-medium border border-white/10 flex items-center space-x-1 transition-all cursor-pointer active:scale-95"
                            >
                              <PhoneCall className="w-3 h-3 text-emerald-400" />
                              <span>{t('contacts_call_btn', 'Call')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleManualSms(c)}
                              title={`Send SMS to ${c.name}`}
                              className="px-2.5 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-200 text-[11px] font-medium border border-white/10 flex items-center space-x-1 transition-all cursor-pointer active:scale-95"
                            >
                              <MessageSquare className="w-3 h-3 text-cyan-400" />
                              <span>{t('contacts_sms_btn', 'SMS')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleWhatsApp(c)}
                              title={`Send WhatsApp to ${c.name}`}
                              className="px-2 py-1.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 text-[11px] font-medium border border-emerald-500/30 flex items-center space-x-1 transition-all cursor-pointer active:scale-95"
                            >
                              <span>🟢 WA</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-xs text-slate-400 p-3 bg-navy-950 rounded-xl text-center">
                      {t('contacts_empty', 'No emergency contacts found.')}
                    </div>
                  )}
                </div>
              </div>

              {/* Emergency Medical ID Card (Visible for First Responders) */}
              {medicalSummary && (
                <div className="p-3 rounded-2xl bg-rose-950/50 border border-rose-500/40 text-xs space-y-1 text-left">
                  <div className="text-[11px] font-mono uppercase font-bold text-rose-300">
                    🏥 Emergency Medical ID
                  </div>
                  <div className="text-[11px] text-rose-100 leading-relaxed">
                    {medicalSummary}
                  </div>
                </div>
              )}

              {/* Telemetry info */}
              <div className="p-3 rounded-xl bg-navy-950/80 border border-white/5 text-xs font-mono space-y-1.5 text-slate-400">
                <div className="flex justify-between">
                  <span>{t('detail_label_id', 'Incident ID')}:</span>
                  <span className="text-cyan-glow font-bold">{activeIncident?.id || 'INC-LIVE-DISPATCH'}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>{t('location_coordinates_title', 'Live GPS Coordinates')}:</span>
                  {lastKnownLocation ? (
                    <a
                      href={mapsLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-400 hover:underline flex items-center space-x-1"
                    >
                      <span>{lastKnownLocation.latitude.toFixed(4)}, {lastKnownLocation.longitude.toFixed(4)}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-slate-300">{t('location_gps_acquiring', 'Acquiring GPS...')}</span>
                  )}
                </div>
              </div>

              {/* User resolves when safe */}
              <button
                onClick={() => resolveEmergency('Resolved by user from modal')}
                className="w-full py-4 px-6 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-navy-950 font-black text-sm rounded-2xl shadow-lg shadow-emerald-500/25 transition-all text-center transform hover:scale-[1.01] active:scale-[0.99]"
              >
                ✓ {t('modal_rearm_btn', 'Rearm System (Ready State)')}
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
