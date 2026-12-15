import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  Flame,
  Mic,
  Users,
  MapPin,
  Smartphone,
  Shield,
  ShieldAlert,
  AlertTriangle,
  Play,
  Square,
  CheckCircle2,
  Clock,
  ArrowRight,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Radio,
  Sliders,
  Check,
  AlertCircle,
  Edit3,
  User,
  BarChart2,
  Lock,
  Zap,
  Download,
  PhoneCall,
  Flashlight,
  Timer
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useEmergency } from '../context/EmergencyContext.js';
import { useMonitoring } from '../context/MonitoringContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { dbService } from '../services/dbService.js';
import { nativeSafetyService } from '../services/nativeSafetyService.js';
import { FakeCallModal } from '../components/FakeCallModal.js';
import { SosStrobeController, formatTimerClock } from '../utils/safetyTools.js';
import { formatIncidentDateTime } from '../utils/incidentFormatter.js';

export function DashboardPage() {
  const { currentUser, isLiveFirebase } = useAuth();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';

  const {
    emergencyStatus,
    triggerEmergency,
    resolveEmergency,
    lastKnownLocation,
    captureCurrentLocation,
    locationError,
    checkInActive,
    checkInRemainingSec,
    startCheckInTimer,
    extendCheckInTimer,
    cancelCheckInTimer
  } = useEmergency();

  const [fakeCallOpen, setFakeCallOpen] = useState(false);
  const [primaryCallerName, setPrimaryCallerName] = useState('Akka');
  const [strobeActive, setStrobeActive] = useState(false);
  const [strobeFlashOn, setStrobeFlashOn] = useState(false);
  const strobeControllerRef = useRef(null);

  useEffect(() => {
    strobeControllerRef.current = new SosStrobeController((on) => {
      setStrobeFlashOn(on);
    });
    return () => {
      if (strobeControllerRef.current) strobeControllerRef.current.stop();
    };
  }, []);

  const toggleSosStrobe = async () => {
    if (!strobeControllerRef.current) return;
    if (strobeActive) {
      await strobeControllerRef.current.stop();
      setStrobeActive(false);
    } else {
      setStrobeActive(true);
      await strobeControllerRef.current.start();
    }
  };

  const {
    isMonitoringActive,
    fallDetectionActive,
    voiceDetectionActive,
    backgroundGuardActive,
    shakeSosEnabled,
    batteryOptimizationIgnored,
    nativePlatform,
    isNativeApp,
    cameraStatus,
    microphoneStatus,
    gpsStatus,
    startGlobalMonitoring,
    stopGlobalMonitoring,
    toggleFallDetection,
    toggleVoiceDetection,
    toggleBackgroundGuard,
    toggleShakeSos,
    requestBatteryExemption,
    simulateShakeSos
  } = useMonitoring();

  const [installReady, setInstallReady] = useState(() => nativeSafetyService.canPromptPwaInstall());
  useEffect(() => {
    const onInstallReady = () => setInstallReady(true);
    window.addEventListener('safepulse:install-ready', onInstallReady);
    return () => window.removeEventListener('safepulse:install-ready', onInstallReady);
  }, []);

  const navigate = useNavigate();
  const [contactsCount, setContactsCount] = useState(0);
  const [recentIncidents, setRecentIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locRefreshing, setLocRefreshing] = useState(false);

  const handleTabChange = (tabId) => {
    if (tabId === 'fall') navigate('/monitor/fall');
    else if (tabId === 'voice') navigate('/monitor/voice');
    else if (tabId === 'contacts') navigate('/contacts');
    else if (tabId === 'history') navigate('/incidents');
    else if (tabId === 'summary') navigate('/analytics');
    else {
      navigate('/dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Redirect legacy query tab parameter if present
  useEffect(() => {
    if (activeTab === 'fall') navigate('/monitor/fall', { replace: true });
    else if (activeTab === 'voice') navigate('/monitor/voice', { replace: true });
    else if (activeTab === 'contacts') navigate('/contacts', { replace: true });
    else if (activeTab === 'history') navigate('/incidents', { replace: true });
    else if (activeTab === 'summary') navigate('/analytics', { replace: true });
  }, [activeTab, navigate]);

  // Click Start All Monitoring: activates fall & voice detection in background with one confirmation sound
  const handleStartAll = async () => {
    await startGlobalMonitoring();
  };

  // Fetch live stats from Firestore
  useEffect(() => {
    let isMounted = true;
    async function loadDashboardData() {
      if (!currentUser?.uid) {
        if (isMounted) {
          setContactsCount(0);
          setRecentIncidents([]);
          setLoading(false);
        }
        return;
      }
      try {
        const [contacts, incidents] = await Promise.all([
          dbService.getEmergencyContacts(currentUser.uid),
          dbService.getIncidents(currentUser.uid)
        ]);

        if (isMounted) {
          setContactsCount(contacts.length);
          const primary = contacts.find(c => c.isPrimary) || contacts[0];
          if (primary?.name) setPrimaryCallerName(primary.name);
          setRecentIncidents(incidents.slice(0, 4));
          setLoading(false);
        }
      } catch (err) {
        console.error('Error fetching dashboard stats:', err);
        if (isMounted) setLoading(false);
      }
    }

    loadDashboardData();
    return () => { isMounted = false; };
  }, [currentUser?.uid, emergencyStatus]);

  const handleRefreshLocation = async () => {
    setLocRefreshing(true);
    await captureCurrentLocation();
    setLocRefreshing(false);
  };

  const getStatusBanner = () => {
    if (emergencyStatus === 'CONFIRMED' || emergencyStatus === 'NOTIFYING') {
      return {
        bg: 'bg-emergency-600/30 border-emergency-500 shadow-glow-red animate-pulse',
        text: 'text-emergency-300',
        title: t('status_emergency_active'),
        desc: t('modal_dispatched_desc')
      };
    }
    if (emergencyStatus === 'COUNTDOWN') {
      return {
        bg: 'bg-emergency-500/20 border-emergency-500/60 shadow-glow-red animate-pulse',
        text: 'text-emergency-400',
        title: t('status_countdown_active'),
        desc: t('modal_countdown_msg')
      };
    }
    if (emergencyStatus === 'NOTIFIED') {
      return {
        bg: 'bg-amber-500/20 border-amber-500/50 shadow-sm',
        text: 'text-amber-400',
        title: t('modal_dispatched_title'),
        desc: t('modal_dispatched_desc')
      };
    }
    if (isMonitoringActive) {
      return {
        bg: 'bg-emerald-500/15 border-emerald-500/40 shadow-glow-cyan',
        text: 'text-emerald-300',
        title: t('dash_status_armed'),
        desc: t('dash_status_armed_sub')
      };
    }
    return {
      bg: 'bg-slate-800/40 border-slate-700/50',
      text: 'text-slate-400',
      title: t('dash_status_disarmed'),
      desc: t('dash_status_disarmed_sub')
    };
  };

  const statusBanner = getStatusBanner();

  return (
    <div className="space-y-6 pb-12 transition-all duration-200">
      
      {/* Greeting Header & Master Control */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="text-xs sm:text-sm font-semibold text-cyan-400">
            User: {currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User'}
          </div>
          <div className="mt-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              {t('brand_safe', 'Safe')}{t('brand_pulse', 'Pulse')} {t('fall_title', 'Detection')} {t('nav_dashboard', 'Dashboard')}
            </h1>
          </div>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            {t('brand_desc')}
          </p>
        </div>

        {/* Action Controls: Master Start/Stop */}
        <div className="flex items-center flex-wrap gap-2.5">
          {/* Global Monitoring Master Toggle */}
          {isMonitoringActive ? (
            <button
              onClick={stopGlobalMonitoring}
              className="px-4 py-2 rounded-xl bg-emergency-600/20 hover:bg-emergency-600/30 border border-emergency-500/40 text-emergency-400 hover:text-emergency-300 font-semibold text-xs transition-all flex items-center space-x-2 shadow-sm cursor-pointer"
            >
              <Square className="w-4 h-4 fill-emergency-400" />
              <span>{t('dash_btn_stop_all')}</span>
            </button>
          ) : (
            <button
              onClick={handleStartAll}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-glow to-electric-500 hover:from-cyan-400 hover:to-electric-400 text-navy-950 font-bold text-xs shadow-glow-cyan transition-all flex items-center space-x-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-navy-950" />
              <span>{t('dash_btn_start_all')}</span>
            </button>
          )}
          {/* Direct 1-Click Instant SOS Alert */}
          <button
            onClick={() => triggerEmergency({ source: 'Dashboard 1-Click SOS', type: 'MANUAL_SOS', confidence: 1.0, immediate: true })}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-emergency-600 hover:from-red-500 hover:to-emergency-500 text-white font-extrabold text-xs shadow-glow-red transition-all flex items-center space-x-1.5 cursor-pointer transform hover:scale-[1.02] active:scale-[0.98]"
            title="Immediately send emergency alerts with live GPS on 1 click"
          >
            <ShieldAlert className="w-4 h-4" />
            <span>🚨 1-Click SOS Alert</span>
          </button>
        </div>
      </div>

      <div className="space-y-6">
          {/* Safety Status Banner */}
          <div className={`p-4 sm:p-5 rounded-2xl border ${statusBanner.bg} transition-all`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-3">
                <div className={`p-2 rounded-xl bg-navy-950/80 border border-white/10 ${statusBanner.text}`}>
                  <Activity className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <div className={`font-mono font-bold text-xs tracking-wider ${statusBanner.text}`}>
                    {statusBanner.title}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">{statusBanner.desc}</div>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                {emergencyStatus === 'NOTIFIED' && (
                  <button
                    onClick={() => resolveEmergency('Resolved by user from dashboard banner')}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-navy-950 font-bold text-xs shadow-glow-cyan transition-all flex items-center space-x-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-navy-950" />
                    <span>{t('modal_rearm_btn', 'Re-Arm System (Reset)')}</span>
                  </button>
                )}
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-mono text-slate-400">{t('common_status', 'Status')}:</span>
                  <span className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${isMonitoringActive ? 'bg-cyan-950/70 text-cyan-300 border-cyan-500/40' : 'bg-navy-950 text-slate-400 border-white/10'}`}>
                    {isMonitoringActive ? t('common_active', 'ACTIVE') : t('dash_status_standby', 'STANDBY')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 24/7 Background Lockscreen Guard & 3x Shake-to-SOS Mobile Bar */}
          <div className="p-4 rounded-2xl bg-navy-900/70 border border-cyan-500/25 glass-panel flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start space-x-3">
              <div className={`p-2.5 rounded-xl border shrink-0 ${backgroundGuardActive ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-navy-950 border-white/10 text-cyan-glow'}`}>
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                  <span className="text-xs sm:text-sm font-bold text-white">
                    24/7 Lockscreen Background Guard
                  </span>
                  <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${backgroundGuardActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                    {backgroundGuardActive ? 'ACTIVE ON LOCKSCREEN' : 'STANDBY'}
                  </span>
                  <span className="px-2 py-0.5 rounded-md font-mono text-[10px] bg-cyan-500/15 text-cyan-300 uppercase">
                    {isNativeApp ? `${nativePlatform} APP` : 'MOBILE WEB / PWA'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Keeps Fall Detection & 3x Shake-to-SOS running even when your screen is locked or app is minimized.
                </p>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-2">
              <button
                type="button"
                onClick={() => toggleBackgroundGuard()}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center space-x-1.5 ${
                  backgroundGuardActive
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/30'
                    : 'bg-cyan-glow/15 border-cyan-500/40 text-cyan-glow hover:bg-cyan-glow/25'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{backgroundGuardActive ? '24/7 Guard ON' : 'Enable 24/7 Guard'}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleShakeSos()}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center space-x-1.5 ${
                  shakeSosEnabled
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                    : 'bg-navy-950 border-white/10 text-slate-400 hover:text-white'
                }`}
                title="Shake phone 3 times quickly to trigger instant SOS"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>3x Shake SOS: {shakeSosEnabled ? 'ON' : 'OFF'}</span>
              </button>

              {isNativeApp && nativePlatform === 'android' && !batteryOptimizationIgnored && (
                <button
                  type="button"
                  onClick={requestBatteryExemption}
                  className="px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500/30 text-xs font-bold cursor-pointer"
                >
                  Allow Battery Unrestricted
                </button>
              )}

              {!isNativeApp && installReady && (
                <button
                  type="button"
                  onClick={() => nativeSafetyService.promptPwaInstall()}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-glow to-electric-500 text-navy-950 font-extrabold text-xs shadow-glow-cyan cursor-pointer flex items-center space-x-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Install Phone App</span>
                </button>
              )}

              {!isNativeApp && !installReady && (
                <button
                  type="button"
                  onClick={simulateShakeSos}
                  className="px-3 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 border border-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
                  title="Test 3x Shake-to-SOS alert"
                >
                  Test 3x Shake SOS
                </button>
              )}
            </div>
          </div>

          {/* Personal Safety Toolkit: Safe Walk Check-In Timer, Fake Call Escape & SOS Strobe */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {/* Tool 1: Safe Walk Check-In Timer */}
            <div className={`lg:col-span-2 p-4 rounded-2xl border glass-panel flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              checkInActive ? 'bg-amber-500/15 border-amber-500/50' : 'bg-navy-900/60 border-white/10'
            }`}>
              <div className="flex items-start space-x-3">
                <div className={`p-2.5 rounded-xl border shrink-0 ${checkInActive ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-navy-950 border-white/10 text-cyan-glow'}`}>
                  <Timer className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs sm:text-sm font-bold text-white">
                      Safe Walk Check-In Timer
                    </span>
                    {checkInActive && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/25 text-amber-200 font-mono text-xs font-extrabold">
                        {formatTimerClock(checkInRemainingSec)}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {checkInActive
                      ? 'Tap "I Arrived Safely" before the timer hits 00:00, or SOS alerts send automatically.'
                      : 'Walking alone or in a cab? Set a timer—if you do not check in on time, SOS sends automatically.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-1.5 shrink-0">
                {checkInActive ? (
                  <>
                    <button
                      type="button"
                      onClick={() => extendCheckInTimer(5)}
                      className="px-3 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-700 border border-white/10 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      +5 Min
                    </button>
                    <button
                      type="button"
                      onClick={cancelCheckInTimer}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-navy-950 text-xs font-extrabold cursor-pointer shadow-sm"
                    >
                      ✓ I Arrived Safely
                    </button>
                  </>
                ) : (
                  [5, 10, 15].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => startCheckInTimer(mins, `${mins}-Min Safe Walk`)}
                      className="px-3 py-1.5 rounded-xl bg-navy-950 hover:bg-cyan-glow/20 border border-cyan-500/30 text-cyan-glow text-xs font-bold cursor-pointer transition-all"
                    >
                      {mins} Min
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Tool 2 & 3: Fake Incoming Call + SOS Flashlight Strobe */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFakeCallOpen(true)}
                className="p-3.5 rounded-2xl bg-navy-900/60 hover:bg-navy-800/80 border border-white/10 hover:border-emerald-500/40 glass-panel text-left transition-all cursor-pointer flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-emerald-400 mb-1">
                  <PhoneCall className="w-5 h-5" />
                  <span className="text-[10px] font-mono bg-emerald-500/15 px-1.5 py-0.5 rounded">1-TAP</span>
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Fake Call</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Ring phone to exit safely</div>
                </div>
              </button>

              <button
                type="button"
                onClick={toggleSosStrobe}
                className={`p-3.5 rounded-2xl border glass-panel text-left transition-all cursor-pointer flex flex-col justify-between ${
                  strobeActive
                    ? (strobeFlashOn ? 'bg-white text-navy-950 border-white shadow-2xl' : 'bg-rose-600/30 border-rose-500 text-white')
                    : 'bg-navy-900/60 hover:bg-navy-800/80 border-white/10 hover:border-amber-500/40 text-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <Flashlight className={`w-5 h-5 ${strobeActive && strobeFlashOn ? 'text-navy-950' : 'text-amber-400'}`} />
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    strobeActive ? 'bg-rose-500 text-white' : 'bg-amber-500/15 text-amber-300'
                  }`}>
                    {strobeActive ? 'ACTIVE' : 'SOS'}
                  </span>
                </div>
                <div>
                  <div className={`text-xs font-bold ${strobeActive && strobeFlashOn ? 'text-navy-950' : 'text-white'}`}>
                    {strobeActive ? 'Stop Strobe' : 'SOS Light'}
                  </div>
                  <div className={`text-[10px] mt-0.5 ${strobeActive && strobeFlashOn ? 'text-navy-900' : 'text-slate-400'}`}>
                    Morse flash signal
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Primary KPI Metrics: Compact 2x2 Grid on Mobile, 4-col on Desktop */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            
            {/* Metric 1: Emergency Contacts -> One-tap direct tab */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleTabChange('contacts')}
              className="p-3.5 sm:p-5 rounded-2xl bg-navy-900/60 border border-white/10 hover:border-cyan-500/30 glass-panel transition-all group cursor-pointer"
            >
              <div className="flex items-center justify-between text-slate-400 mb-1.5">
                <span className="text-xs font-semibold">{t('nav_contacts')}</span>
                <Users className="w-4 h-4 text-cyan-glow group-hover:scale-110 transition-transform" />
              </div>
              <div className="text-xl sm:text-2xl font-mono font-bold text-white truncate">
                {contactsCount} {t('nav_protected')}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 flex items-center space-x-1">
                <span className="truncate">{t('dash_card_guardians_desc')}</span>
                <ChevronRight className="w-3 h-3 text-cyan-glow flex-shrink-0" />
              </div>
            </div>

            {/* Metric 2: GPS Location */}
            <div className="p-3.5 sm:p-5 rounded-2xl bg-navy-900/60 border border-white/10 glass-panel">
              <div className="flex items-center justify-between text-slate-400 mb-1.5">
                <span className="text-xs font-semibold">{t('nav_location')}</span>
                <button
                  onClick={handleRefreshLocation}
                  disabled={locRefreshing}
                  title="Refresh GPS"
                  className="p-1 hover:text-cyan-glow transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${locRefreshing ? 'animate-spin text-cyan-glow' : ''}`} />
                </button>
              </div>
              <div className="text-xs sm:text-sm font-mono font-bold text-white truncate">
                {lastKnownLocation
                  ? `${lastKnownLocation.latitude.toFixed(4)}, ${lastKnownLocation.longitude.toFixed(4)}`
                  : t('modal_gps_acquiring', 'Acquiring GPS...')}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 flex items-center space-x-1">
                <MapPin className="w-3 h-3 text-cyan-glow flex-shrink-0" />
                <span className="truncate">
                  {lastKnownLocation
                    ? `${t('detail_label_accuracy', 'Accuracy')}: ~${Math.round(lastKnownLocation.accuracy || 10)}m`
                    : t('location_current_title', 'Live GPS Location')}
                </span>
              </div>
            </div>

            {/* Metric 3: Fall Detection -> One-tap direct tab */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleTabChange('fall')}
              className="p-3.5 sm:p-5 rounded-2xl bg-navy-900/60 border border-white/10 hover:border-cyan-500/30 glass-panel transition-all group cursor-pointer"
            >
              <div className="flex items-center justify-between text-slate-400 mb-1.5">
                <span className="text-xs font-semibold">{t('nav_fall_monitor')}</span>
                <Flame className="w-4 h-4 text-emergency-400 group-hover:scale-110 transition-transform" />
              </div>
              <div className="text-base sm:text-xl font-mono font-bold text-white">
                {fallDetectionActive ? (
                  <span className="text-cyan-glow flex items-center space-x-1">
                    <span className="w-2 h-2 rounded-full bg-cyan-glow animate-ping" />
                    <span>{t('modal_armed', 'ARMED')}</span>
                  </span>
                ) : (
                  <span className="text-slate-400">{t('dash_status_standby', 'STANDBY')}</span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 flex items-center space-x-1">
                <span className="truncate">{t('fall_subtitle')}</span>
                <ChevronRight className="w-3 h-3 text-cyan-glow flex-shrink-0" />
              </div>
            </div>

            {/* Metric 4: Voice Distress -> One-tap direct tab */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleTabChange('voice')}
              className="p-3.5 sm:p-5 rounded-2xl bg-navy-900/60 border border-white/10 hover:border-cyan-500/30 glass-panel transition-all group cursor-pointer"
            >
              <div className="flex items-center justify-between text-slate-400 mb-1.5">
                <span className="text-xs font-semibold">{t('nav_voice_monitor')}</span>
                <Mic className="w-4 h-4 text-electric-400 group-hover:scale-110 transition-transform" />
              </div>
              <div className="text-base sm:text-xl font-mono font-bold text-white">
                {voiceDetectionActive ? (
                  <span className="text-cyan-glow flex items-center space-x-1">
                    <span className="w-2 h-2 rounded-full bg-cyan-glow animate-ping" />
                    <span>{t('voice_status_listening', 'LISTENING')}</span>
                  </span>
                ) : (
                  <span className="text-slate-400">{t('dash_status_standby', 'STANDBY')}</span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 flex items-center space-x-1">
                <span className="truncate">{t('voice_keywords_title')}</span>
                <ChevronRight className="w-3 h-3 text-cyan-glow flex-shrink-0" />
              </div>
            </div>

          </div>

          {/* Quick 3-Step Safety Guide */}
          <div className="p-4 sm:p-5 rounded-2xl bg-navy-900/40 border border-white/5 glass-panel">
            <div className="flex items-center space-x-2 text-cyan-glow text-xs font-bold uppercase tracking-wider mb-3">
              <Shield className="w-4 h-4" />
              <span>{t('landing_workflow_title', 'How SafePulse Protects You')}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-navy-950/60 border border-white/5 space-y-1">
                <div className="font-bold text-white flex items-center space-x-1.5">
                  <span className="w-5 h-5 rounded-full bg-cyan-glow/20 text-cyan-glow text-[11px] font-mono flex items-center justify-center font-bold">1</span>
                  <span>{t('landing_step1_title', 'Turn On Protection')}</span>
                </div>
                <p className="text-slate-400 leading-relaxed text-[11px]">
                  {t('landing_step1_desc', 'Tap "Start All Protection". SafePulse runs quietly in the background while you go about your day.')}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-navy-950/60 border border-white/5 space-y-1">
                <div className="font-bold text-white flex items-center space-x-1.5">
                  <span className="w-5 h-5 rounded-full bg-emergency-500/20 text-emergency-400 text-[11px] font-mono flex items-center justify-center font-bold">2</span>
                  <span>{t('landing_step2_title', 'Detects Falls & Distress')}</span>
                </div>
                <p className="text-slate-400 leading-relaxed text-[11px]">
                  {t('landing_step2_desc', 'If you slip, fall, or say "Help me" or "Emergency", SafePulse senses it right away and sounds an alarm.')}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-navy-950/60 border border-white/5 space-y-1">
                <div className="font-bold text-white flex items-center space-x-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 text-[11px] font-mono flex items-center justify-center font-bold">3</span>
                  <span>{t('landing_step4_title', 'Alerts Your Family')}</span>
                </div>
                <p className="text-slate-400 leading-relaxed text-[11px]">
                  {t('landing_step4_desc', 'If you don\'t cancel within 15 seconds, automated phone calls and SMS with your live GPS location are sent immediately to your family.')}
                </p>
              </div>
            </div>
          </div>

          {/* Recent Incident Feed */}
          <div className="p-5 sm:p-7 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white">{t('dash_recent_alerts')}</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {t('history_subtitle')}
                </p>
              </div>
              <button
                onClick={() => handleTabChange('history')}
                className="text-xs font-semibold text-cyan-glow hover:underline flex items-center space-x-1 cursor-pointer"
              >
                <span>{t('dash_view_all')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentIncidents.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                <Shield className="w-8 h-8 mx-auto text-slate-600 mb-2" />
                <span>{t('dash_no_alerts')}</span>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {recentIncidents.map((inc) => (
                  <div key={inc.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center space-x-3">
                      <div className={`p-2 rounded-xl ${
                        inc.type === 'FALL' ? 'bg-emergency-500/10 text-emergency-400' :
                        inc.type === 'VOICE_DISTRESS' ? 'bg-electric-500/10 text-cyan-glow' :
                        'bg-warning-500/10 text-warning-400'
                      }`}>
                        {inc.type === 'FALL' ? <Flame className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-mono text-xs font-bold text-white">{inc.id}</span>
                          <span className="text-xs text-slate-300 font-semibold">{inc.type}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {inc.source} • {formatIncidentDateTime(inc.createdAt || inc.timestamp)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 self-end sm:self-center">
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                        inc.status === 'RESOLVED' ? 'bg-safe-500/20 text-safe-400' :
                        inc.status === 'CANCELLED' ? 'bg-navy-800 text-slate-400' :
                        'bg-emergency-500/20 text-emergency-400 animate-pulse'
                      }`}>
                        {inc.status}
                      </span>
                      <button
                        onClick={() => handleTabChange('history')}
                        className="p-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 text-slate-300 hover:text-white cursor-pointer"
                        title="View Incident in History"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Safety Operational Disclaimer */}
          <div className="p-4 rounded-2xl bg-navy-950/70 border border-white/5 text-slate-400 text-xs flex items-start space-x-3">
            <AlertCircle className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
            <div className="leading-relaxed text-[11px]">
              <strong>{t('footer_notice_title', 'Notice')}:</strong> {t('footer_notice_text')} {t('footer_notice_highlight')}
            </div>
          </div>
        </div>

      <FakeCallModal
        isOpen={fakeCallOpen}
        onClose={() => setFakeCallOpen(false)}
        callerName={primaryCallerName}
        callerNumber="Mobile • SafePulse Quick Call"
      />
    </div>
  );
}
