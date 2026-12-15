import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Settings,
  Shield,
  Sliders,
  Bell,
  Lock,
  Moon,
  Sun,
  Trash2,
  Download,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Radio,
  Info,
  Database,
  RefreshCw,
  Server,
  Check,
  User,
  Smartphone,
  Key,
  Send,
  PhoneCall,
  MessageSquare,
  ExternalLink,
  AlertCircle,
  Globe,
  Zap,
  ShieldAlert
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useTheme } from '../context/ThemeContext.js';
import { useMonitoring } from '../context/MonitoringContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { dbService } from '../services/dbService.js';
import { smsService } from '../services/smsService.js';
import { nativeSafetyService } from '../services/nativeSafetyService.js';
import { getMedicalId, saveMedicalId } from '../utils/safetyTools.js';

export function SettingsPage() {
  const { currentUser, logout, updateUserProfile } = useAuth();
  const { theme, toggleTheme, setTheme } = useTheme();
  const {
    cameraStatus,
    microphoneStatus,
    gpsStatus,
    backgroundGuardActive,
    shakeSosEnabled,
    batteryOptimizationIgnored,
    nativePlatform,
    isNativeApp,
    toggleBackgroundGuard,
    toggleShakeSos,
    requestBatteryExemption
  } = useMonitoring();
  const [nativePermStatus, setNativePermStatus] = useState(null);
  const { currentLang, languages, setLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const [prefs, setPrefs] = useState({
    fallDetectionEnabled: true,
    voiceRecognitionEnabled: true,
    countdownDurationSeconds: 15,
    sensitivity: 'medium',
    soundAlarmOnCountdown: true,
    notifyViaSms: true,
    notifyViaEmail: true,
    notifyViaVoice: false,
    autoShareGPS: true
  });

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [medicalId, setMedicalId] = useState(() => getMedicalId(currentUser?.uid || 'demo_user'));
  const [medicalSaved, setMedicalSaved] = useState(false);

  useEffect(() => {
    setMedicalId(getMedicalId(currentUser?.uid || 'demo_user'));
  }, [currentUser?.uid]);

  const handleSaveMedicalId = () => {
    saveMedicalId(currentUser?.uid || 'demo_user', medicalId);
    setMedicalSaved(true);
    setTimeout(() => setMedicalSaved(false), 3000);
  };

  // Profile Display Name state (Dynamic, not constant)
  const [profileName, setProfileName] = useState(() => {
    return currentUser?.displayName || currentUser?.email?.split('@')[0] || '';
  });
  const [nameUpdated, setNameUpdated] = useState(false);

  useEffect(() => {
    if (currentUser?.displayName) {
      setProfileName(currentUser.displayName);
    } else if (currentUser?.email) {
      setProfileName(currentUser.email.split('@')[0]);
    }
  }, [currentUser]);

  const handleUpdateProfileName = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!profileName.trim()) return;
    try {
      await updateUserProfile(profileName.trim());
      setNameUpdated(true);
      setTimeout(() => setNameUpdated(false), 3000);
    } catch (err) {
      console.error('Failed to update name:', err);
    }
  };

  // Account deletion modal state
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');

  // Firestore live diagnostic state
  const [firestoreTest, setFirestoreTest] = useState({
    loading: false,
    tested: false,
    result: null
  });

  const handleTestFirestore = async () => {
    setFirestoreTest({ loading: true, tested: false, result: null });
    const res = await dbService.testFirestoreConnection(currentUser?.uid);
    setFirestoreTest({ loading: false, tested: true, result: res });
  };

  // SMS & Phone Call Gateway config state
  const [gatewayConfig, setGatewayConfig] = useState(() => smsService.getGatewayConfig());
  const [gatewaySaved, setGatewaySaved] = useState(false);
  const [gatewayTestResult, setGatewayTestResult] = useState(null);
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [customTestPhone, setCustomTestPhone] = useState('');
  const [singleActionLoading, setSingleActionLoading] = useState(null); // 'call' | 'sms' | 'broadcast' | null

  const handleSaveGateway = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    smsService.saveGatewayConfig(gatewayConfig);
    setGatewaySaved(true);
    setTimeout(() => setGatewaySaved(false), 3000);
  };

  // Load emergency contacts so user can see who will be called/texted
  useEffect(() => {
    if (currentUser?.uid) {
      dbService.getEmergencyContacts(currentUser.uid).then(list => {
        if (list && list.length > 0) {
          setEmergencyContacts(list);
          const primary = list.find(c => c.isPrimary) || list[0];
          if (primary?.phone) {
            setCustomTestPhone(primary.phone);
          }
        }
      });
    }
  }, [currentUser]);

  // Determine current active contact and username
  const targetContact = emergencyContacts.find(c => c.phone === customTestPhone) || emergencyContacts[0];
  const targetUsername = targetContact?.name || (customTestPhone ? 'User' : 'Contact');
  const mainContact = emergencyContacts.find(c => c.isPrimary) || emergencyContacts[0];

  // 1. Test Phone Call to Target
  const handleTestRealCall = async () => {
    const targetPhone = (customTestPhone || emergencyContacts[0]?.phone || '').trim();
    if (!targetPhone) {
      alert('Please enter a phone number to call.');
      return;
    }
    setSingleActionLoading('call');
    setGatewayTestResult(null);
    try {
      const res = await smsService.triggerRealPhoneCall({
        phone: targetPhone,
        contactName: targetUsername,
        config: gatewayConfig
      });
      setGatewayTestResult(res);
    } catch (err) {
      setGatewayTestResult({ success: false, reason: err.message, error: err.message });
    } finally {
      setSingleActionLoading(null);
    }
  };

  // 2. Test SMS to Target
  const handleTestRealSms = async () => {
    const targetPhone = (customTestPhone || emergencyContacts[0]?.phone || '').trim();
    if (!targetPhone) {
      alert('Please enter a phone number to text.');
      return;
    }
    setSingleActionLoading('sms');
    setGatewayTestResult(null);
    try {
      const activeName = currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User';
      const testMsg = `🚨 SafePulse SOS Alert for ${activeName}. Live GPS Location: https://maps.google.com. Please check immediately!`;
      const res = await smsService.triggerRealSms({
        phone: targetPhone,
        message: testMsg,
        contactName: targetUsername,
        config: gatewayConfig
      });
      setGatewayTestResult(res);
    } catch (err) {
      setGatewayTestResult({ success: false, reason: err.message, error: err.message });
    } finally {
      setSingleActionLoading(null);
    }
  };

  // 3. Test 1-Click Multi-Contact Broadcast (Calls Main Contact + SMS to ALL contacts simultaneously)
  const handleTestMultiBroadcast = async () => {
    if (emergencyContacts.length === 0) {
      alert('Please add at least one emergency contact on the Contacts page first.');
      return;
    }
    setSingleActionLoading('broadcast');
    setGatewayTestResult(null);
    try {
      const activeName = currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User';
      const testMsg = `🚨 [SAFEPULSE SOS BROADCAST] Emergency Alert for ${activeName}! Live GPS Coordinates: https://maps.google.com. Automated call placed to main contact (${mainContact?.name || 'Main'}) and SMS sent to all ${emergencyContacts.length} contacts simultaneously.`;
      const res = await smsService.dispatchViaGateway(emergencyContacts, testMsg);
      setGatewayTestResult(res);
    } catch (err) {
      setGatewayTestResult({ success: false, reason: err.message, error: err.message });
    } finally {
      setSingleActionLoading(null);
    }
  };

  useEffect(() => {
    if (currentUser?.uid) {
      dbService.getUserPreferences(currentUser.uid).then(p => {
        if (p) setPrefs(prev => ({ ...prev, ...p }));
      });
    }
  }, [currentUser]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!currentUser?.uid) return;
    setSaving(true);
    try {
      await dbService.saveUserPreferences(currentUser.uid, prefs);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = async () => {
    if (!currentUser?.uid) return;
    const [contacts, incidents, events] = await Promise.all([
      dbService.getEmergencyContacts(currentUser.uid),
      dbService.getIncidents(currentUser.uid),
      dbService.getDetectionEvents(currentUser.uid)
    ]);

    const backup = {
      profile: currentUser,
      preferences: prefs,
      contacts,
      incidents,
      events,
      exportedAt: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `safepulse_user_archive_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmationText !== 'DELETE') return;
    if (!currentUser?.uid) return;

    try {
      await dbService.deleteUserAccountAndData(currentUser.uid);
      await logout();
      navigate('/');
    } catch (e) {
      console.error('Delete error:', e);
    }
  };

  return (
    <div className="space-y-8 pb-12 max-w-4xl mx-auto">
      
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          {t('settings_title', 'Settings')}
        </h1>
        <p className="text-slate-400 text-xs sm:text-sm mt-1">
          {t('settings_subtitle', 'Customize your emergency alerts, countdown time, and notifications.')}
        </p>
      </div>

      {/* Section Language: Choose Interface Language */}
      <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-4">
        <div className="flex items-center space-x-2">
          <Globe className="w-4 h-4 text-cyan-glow" />
          <h3 className="text-sm font-bold text-white">
            {t('settings_language_title', 'App Display Language')}
          </h3>
        </div>
        <p className="text-xs text-slate-400">
          {t('settings_language_desc', 'Switch interface language across all pages (English, Telugu, Hindi, Tamil)')}
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {languages.map((lang) => {
            const isSelected = currentLang === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => setLanguage(lang.id)}
                className={`p-3.5 rounded-2xl border text-center transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-glow-cyan'
                    : 'bg-navy-950/80 border-white/10 text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <div className="text-sm font-bold">{lang.native}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{lang.name.replace('• ', '')}</div>
                {isSelected && (
                  <span className="inline-block mt-1 text-[10px] font-mono text-cyan-glow font-bold uppercase">
                    ✓ {t('common_active', 'Active')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 0: Your Profile (Dynamic Account Profile) */}
      <div className="p-6 rounded-3xl bg-navy-900/60 border border-cyan-500/30 glass-panel space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <User className="w-4 h-4 text-cyan-glow" />
            <h3 className="text-sm font-bold text-white">
              {t('settings_profile_title', 'Your Profile')}
            </h3>
          </div>
          <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
            <Check className="w-3 h-3 text-emerald-400" />
            <span>{t('settings_profile_active', 'Active Account Profile')}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {t('settings_display_name_label', 'Display Name / Greeting Name')}
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="e.g. sai"
                className="w-full px-3.5 py-2.5 bg-navy-950/80 border border-white/10 focus:border-cyan-500 rounded-xl text-xs text-white font-bold focus:outline-none transition-all"
              />
              <button
                type="button"
                onClick={handleUpdateProfileName}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-glow to-electric-500 hover:from-cyan-400 hover:to-electric-400 text-navy-950 font-bold text-xs shrink-0 cursor-pointer shadow-glow-cyan transition-all"
              >
                {nameUpdated ? '✓ ' + t('common_saved', 'Saved') : t('common_save', 'Save')}
              </button>
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5">
              {t('settings_display_name_hint', 'This name is displayed on your dashboard, alerts, and navigation bar.')}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {t('settings_account_email_label', 'Registered Account Email')}
            </label>
            <input
              type="text"
              disabled
              value={currentUser?.email || ''}
              className="w-full px-3.5 py-2.5 bg-navy-950/60 border border-white/5 rounded-xl text-xs text-slate-400 font-mono cursor-not-allowed"
            />
            <p className="text-[10px] text-slate-500 mt-1.5">
              {t('settings_account_email_hint', 'Your authenticated session email.')}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        
        {/* Section 1: Emergency Grace Duration */}
        <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-4">
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-cyan-glow" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              {t('settings_grace_title', 'Emergency Grace Window')}
            </h3>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-2">
              <span className="text-slate-300 font-semibold">{t('settings_grace_desc', 'Cancellation Countdown Duration')}</span>
              <span className="font-mono text-cyan-glow font-bold">
                {prefs.countdownDurationSeconds} {t('time_sec', 'Seconds')}
              </span>
            </div>
            <input
              type="range"
              min="15"
              max="60"
              step="5"
              value={prefs.countdownDurationSeconds}
              onChange={(e) => setPrefs({ ...prefs, countdownDurationSeconds: Number(e.target.value) })}
              className="w-full accent-cyan-400 h-2 bg-navy-950 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
              <span>15s (Strict)</span>
              <span>30s (Default)</span>
              <span>60s (Extended)</span>
            </div>
          </div>

          <div className="flex items-center space-x-3 pt-2">
            <input
              type="checkbox"
              id="soundAlarm"
              checked={prefs.soundAlarmOnCountdown}
              onChange={(e) => setPrefs({ ...prefs, soundAlarmOnCountdown: e.target.checked })}
              className="w-4 h-4 rounded bg-navy-950 border-white/10 text-cyan-glow"
            />
            <label htmlFor="soundAlarm" className="text-xs text-slate-300">
              {t('settings_grace_sound', 'Sound acoustic warning beeps during countdown timer')}
            </label>
          </div>
        </div>

        {/* Section 2: Detection Features & Sensitivity */}
        <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-4">
          <div className="flex items-center space-x-2">
            <Sliders className="w-4 h-4 text-electric-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              {t('settings_features_title', 'Detection Features & Sensitivity')}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-2xl bg-navy-950 border border-white/5 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">{t('fall_title', 'Camera Fall Detection')}</div>
                <div className="text-[10px] text-slate-400">{t('fall_subtitle', 'Watches for sudden falls or collapses')}</div>
              </div>
              <input
                type="checkbox"
                checked={prefs.fallDetectionEnabled}
                onChange={(e) => setPrefs({ ...prefs, fallDetectionEnabled: e.target.checked })}
                className="w-4 h-4 rounded bg-navy-900 border-white/10 text-cyan-glow"
              />
            </div>

            <div className="p-3.5 rounded-2xl bg-navy-950 border border-white/5 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">{t('voice_title', 'Voice Help Detection')}</div>
                <div className="text-[10px] text-slate-400">{t('voice_subtitle', 'Listens for distress words like "Help"')}</div>
              </div>
              <input
                type="checkbox"
                checked={prefs.voiceRecognitionEnabled}
                onChange={(e) => setPrefs({ ...prefs, voiceRecognitionEnabled: e.target.checked })}
                className="w-4 h-4 rounded bg-navy-900 border-white/10 text-cyan-glow"
              />
            </div>
          </div>

          <div className="pt-2">
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {t('settings_sensitivity_title', 'Fall Detection Sensitivity')}
            </label>
            <select
              value={prefs.sensitivity}
              onChange={(e) => setPrefs({ ...prefs, sensitivity: e.target.value })}
              className="w-full px-3 py-2 bg-navy-950 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-cyan-500 font-sans"
            >
              <option value="low">{t('settings_sens_low', 'Low Sensitivity (Detects heavy, sudden falls)')}</option>
              <option value="medium">{t('settings_sens_med', 'Medium Sensitivity (Recommended for general safety)')}</option>
              <option value="high">{t('settings_sens_high', 'High Sensitivity (Elderly care / Quick trigger)')}</option>
            </select>
          </div>
        </div>

        {/* Section 3: Emergency Alert Settings */}
        <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-4">
          <div className="flex items-center space-x-2">
            <Bell className="w-4 h-4 text-warning-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              {t('settings_alert_title', 'Emergency Alert Settings')}
            </h3>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center space-x-3 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.notifyViaSms}
                onChange={(e) => setPrefs({ ...prefs, notifyViaSms: e.target.checked })}
                className="w-4 h-4 rounded bg-navy-950 border-white/10 text-cyan-glow"
              />
              <span>{t('settings_alert_sms', 'Send SMS text messages with live location to emergency contacts')}</span>
            </label>

            <label className="flex items-center space-x-3 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.notifyViaEmail}
                onChange={(e) => setPrefs({ ...prefs, notifyViaEmail: e.target.checked })}
                className="w-4 h-4 rounded bg-navy-950 border-white/10 text-cyan-glow"
              />
              <span>{t('settings_alert_email', 'Send email alerts to emergency contacts')}</span>
            </label>

            <label className="flex items-center space-x-3 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.autoShareGPS}
                onChange={(e) => setPrefs({ ...prefs, autoShareGPS: e.target.checked })}
                className="w-4 h-4 rounded bg-navy-950 border-white/10 text-cyan-glow"
              />
              <span>{t('settings_alert_gps', 'Include live Google Maps location link in all emergency alerts')}</span>
            </label>
          </div>
        </div>

        {/* Section 3A: Mobile App (Play Store / App Store) & 24/7 Background Guard */}
        <div className="p-6 rounded-3xl bg-navy-900/60 border border-cyan-500/30 glass-panel space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <Shield className="w-5 h-5 text-cyan-glow" />
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  Mobile App & 24/7 Lockscreen Guard ({isNativeApp ? `${nativePlatform.toUpperCase()} APP` : 'ANDROID / iOS READY'})
                </h3>
                <p className="text-[11px] text-slate-400">
                  Keep Fall Detection, 3x Shake-to-SOS & Lockscreen SOS notifications running when your phone screen is off
                </p>
              </div>
            </div>
            <span className={`px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold ${backgroundGuardActive ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-navy-950 text-slate-400 border border-white/10'}`}>
              {backgroundGuardActive ? '24/7 GUARD ACTIVE' : 'STANDBY'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => toggleBackgroundGuard()}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                backgroundGuardActive
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                  : 'bg-navy-950 border-white/10 text-slate-200 hover:border-cyan-500/40'
              }`}
            >
              <div>
                <div className="text-xs font-bold">24/7 Lockscreen Background Guard</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {backgroundGuardActive ? 'Running continuously with WakeLock' : 'Tap to activate background protection'}
                </div>
              </div>
              <span className="font-mono text-[11px] font-extrabold">
                {backgroundGuardActive ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleShakeSos()}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                shakeSosEnabled
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                  : 'bg-navy-950 border-white/10 text-slate-200 hover:border-amber-500/40'
              }`}
            >
              <div>
                <div className="text-xs font-bold">3x Rapid Shake-to-SOS</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Shake phone 3 times in pocket to trigger SOS
                </div>
              </div>
              <span className="font-mono text-[11px] font-extrabold">
                {shakeSosEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={async () => {
                const res = await nativeSafetyService.requestAllNativePermissions();
                setNativePermStatus(res);
              }}
              className="px-4 py-2 rounded-xl bg-cyan-glow text-navy-950 font-bold text-xs shadow-glow-cyan hover:bg-cyan-300 transition-all cursor-pointer"
            >
              Grant Phone Permissions (Notifications, SIM SMS, Call)
            </button>

            {isNativeApp && nativePlatform === 'android' && (
              <button
                type="button"
                onClick={requestBatteryExemption}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  batteryOptimizationIgnored
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-500/20 border-rose-500/40 text-rose-300 hover:bg-rose-500/30'
                }`}
              >
                {batteryOptimizationIgnored ? '✓ Battery Optimization Unrestricted' : 'Disable Battery Saver Limit (Android)'}
              </button>
            )}

            {!isNativeApp && nativeSafetyService.canPromptPwaInstall() && (
              <button
                type="button"
                onClick={() => nativeSafetyService.promptPwaInstall()}
                className="px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 border border-cyan-500/40 text-cyan-glow text-xs font-bold flex items-center space-x-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install SafePulse App to Home Screen</span>
              </button>
            )}
          </div>

          {nativePermStatus && (
            <div className="p-2.5 rounded-xl bg-navy-950 border border-cyan-500/30 text-[11px] font-mono text-cyan-200">
              Platform: {nativePermStatus.platform} • Notifications: {nativePermStatus.notifications}
              {nativePermStatus.telephony ? ` • SIM SMS: ${nativePermStatus.telephony.sms} • Call: ${nativePermStatus.telephony.call}` : ''}
            </div>
          )}
        </div>

        {/* Section 3A-2: Emergency Medical ID Card (Shared in SOS & First Responder Screen) */}
        <div className="p-6 rounded-3xl bg-navy-900/60 border border-rose-500/30 glass-panel space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                🏥 Emergency Medical ID Card
              </h3>
              <p className="text-[11px] text-slate-400">
                Shown on your SOS screen for helpers and automatically included in emergency SMS alerts
              </p>
            </div>
            {medicalSaved && (
              <span className="text-emerald-400 font-mono text-xs font-bold flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Medical ID Saved!</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Blood Group:</label>
              <input
                type="text"
                placeholder="e.g. O+, A+, B-"
                value={medicalId.bloodGroup}
                onChange={(e) => setMedicalId({ ...medicalId, bloodGroup: e.target.value })}
                className="w-full px-3 py-2 bg-navy-950 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-rose-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Allergies:</label>
              <input
                type="text"
                placeholder="e.g. Penicillin, Peanuts, None"
                value={medicalId.allergies}
                onChange={(e) => setMedicalId({ ...medicalId, allergies: e.target.value })}
                className="w-full px-3 py-2 bg-navy-950 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-rose-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Medical Conditions:</label>
              <input
                type="text"
                placeholder="e.g. Asthma, Diabetes"
                value={medicalId.conditions}
                onChange={(e) => setMedicalId({ ...medicalId, conditions: e.target.value })}
                className="w-full px-3 py-2 bg-navy-950 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-rose-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">Regular Medications:</label>
              <input
                type="text"
                placeholder="e.g. Inhaler, Insulin"
                value={medicalId.medications}
                onChange={(e) => setMedicalId({ ...medicalId, medications: e.target.value })}
                className="w-full px-3 py-2 bg-navy-950 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-rose-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Emergency Note / Home Landmark:</label>
            <input
              type="text"
              placeholder="e.g. Wear contacts, Emergency doctor number..."
              value={medicalId.emergencyNote}
              onChange={(e) => setMedicalId({ ...medicalId, emergencyNote: e.target.value })}
              className="w-full px-3 py-2 bg-navy-950 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-rose-400"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveMedicalId}
              className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
            >
              Save Medical ID
            </button>
          </div>
        </div>

        {/* Section 3B: 1-Click Automated Phone Call & SMS Carrier Gateway Integration */}
        <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <Smartphone className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  {t('settings_gateway_title', '1-Click Automated Phone Call & SMS Carrier Gateway')}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {t('settings_gateway_sub', 'Enable 100% automated phone calls to your Main Contact and SMS alerts to all contacts at once with 0 popups')}
                </p>
              </div>
            </div>
            {gatewaySaved && (
              <span className="text-emerald-400 font-mono text-xs font-bold flex items-center space-x-1 animate-pulse">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Gateway Settings Saved!</span>
              </span>
            )}
          </div>

          {/* Explanation Banner: How to Enable Zero Popups */}
          <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 space-y-2 text-xs text-slate-300">
            <div className="font-bold text-white flex items-center space-x-2">
              <ShieldAlert className="w-4 h-4 text-cyan-glow shrink-0" />
              <span>Why do mobile browsers show "Open with Phone" and "Continue to Messages"?</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Mobile web browsers (Chrome & Safari on Android and iPhone) strictly sandbox websites. Websites cannot silently dial phone numbers or send SMS from your physical SIM card without asking for confirmation.
            </p>
            <div className="text-[11px] text-cyan-200 font-medium">
              💡 <strong>To make it 100% automated with 1 click and ZERO popups:</strong>
              <ul className="list-disc list-inside mt-1 space-y-0.5 text-slate-300">
                <li><strong>Fast2SMS (India)</strong>: Enter your Fast2SMS API key below. High-priority SMS with live GPS will be sent to ALL your emergency contacts simultaneously with 1 click.</li>
                <li><strong>Twilio (Worldwide)</strong>: Enter your Twilio credentials. SafePulse places an automated voice call to your Main Contact and texts all contacts simultaneously with 0 popups.</li>
                <li><strong>Native Android APK (Capacitor)</strong>: Compile SafePulse as an Android app (.apk) to use your phone's SIM hardware directly without internet or popups!</li>
              </ul>
            </div>
          </div>

          {/* Gateway Provider Selector & API Inputs */}
          <div className="p-4 rounded-2xl bg-navy-950/80 border border-white/5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <label className="block text-xs font-bold text-white mb-1">
                  Cloud Telephony Provider:
                </label>
                <div className="text-[11px] text-slate-400">
                  Select how automated calls and multi-contact SMS are dispatched
                </div>
              </div>
              <select
                value={gatewayConfig.provider}
                onChange={(e) => setGatewayConfig({ ...gatewayConfig, provider: e.target.value })}
                className="px-3.5 py-2 bg-navy-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
              >
                <option value="fast2sms">Fast2SMS (Recommended for India — Multi-Contact SMS)</option>
                <option value="twilio">Twilio (Global Automated Calls & SMS)</option>
                <option value="device">SafePulse In-App Automated Mode (Zero Popups)</option>
              </select>
            </div>

            {/* Fast2SMS API Key Input */}
            <div className="pt-2 border-t border-white/5">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Fast2SMS Authorization API Key (India Multi-SMS Broadcast):
              </label>
              <input
                type="password"
                placeholder="Enter Fast2SMS API Key (from fast2sms.com)"
                value={gatewayConfig.fast2smsApiKey || ''}
                onChange={(e) => setGatewayConfig({ ...gatewayConfig, fast2smsApiKey: e.target.value })}
                className="w-full px-3 py-2 bg-navy-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
              />
              <div className="text-[10px] text-slate-500 mt-1">
                Free & low-cost Indian carrier SMS. Sends live GPS emergency alerts to all saved contacts simultaneously in 1 click.
              </div>
            </div>

            {/* Twilio Credentials Inputs */}
            <div className="space-y-2.5 pt-2 border-t border-white/5">
              <div className="text-[11px] font-semibold text-slate-300">
                Twilio Cloud Telephony (Automated Voice Calls to Main Contact + Worldwide SMS):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Twilio Account SID"
                  value={gatewayConfig.twilioAccountSid || ''}
                  onChange={(e) => setGatewayConfig({ ...gatewayConfig, twilioAccountSid: e.target.value })}
                  className="px-3 py-2 bg-navy-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
                />
                <input
                  type="password"
                  placeholder="Twilio Auth Token"
                  value={gatewayConfig.twilioAuthToken || ''}
                  onChange={(e) => setGatewayConfig({ ...gatewayConfig, twilioAuthToken: e.target.value })}
                  className="px-3 py-2 bg-navy-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
                />
                <input
                  type="text"
                  placeholder="Twilio Phone Number (e.g. +1...)"
                  value={gatewayConfig.twilioFromNumber || ''}
                  onChange={(e) => setGatewayConfig({ ...gatewayConfig, twilioFromNumber: e.target.value })}
                  className="px-3 py-2 bg-navy-900 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleSaveGateway}
                className="px-4 py-2 rounded-xl bg-cyan-glow text-navy-950 font-bold text-xs shadow-glow-cyan hover:bg-cyan-300 transition-all cursor-pointer"
              >
                Save Gateway Settings
              </button>
            </div>
          </div>

          {/* Saved Emergency Contacts Preview */}
          <div className="p-4 rounded-2xl bg-navy-950/80 border border-white/5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
                <User className="w-3.5 h-3.5 text-cyan-glow" />
                <span>{t('nav_contacts', 'Saved Emergency Contacts')} ({emergencyContacts.length}):</span>
              </span>
              <button
                type="button"
                onClick={() => navigate('/contacts')}
                className="text-[11px] text-cyan-glow hover:underline flex items-center space-x-1 cursor-pointer"
              >
                <span>{t('contacts_title', 'Manage Contacts & Set Main')}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            {emergencyContacts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {emergencyContacts.map(c => {
                  const isMain = c.isPrimary || (emergencyContacts.filter(item => item.isPrimary).length === 0 && emergencyContacts[0]?.id === c.id);
                  const isSelected = customTestPhone === c.phone;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setCustomTestPhone(c.phone)}
                      className={`p-2.5 rounded-xl bg-navy-900/90 border cursor-pointer transition-all ${
                        isMain
                          ? 'border-amber-500/50 bg-amber-950/20'
                          : (isSelected ? 'border-cyan-500/60 bg-cyan-950/40 ring-1 ring-cyan-500/30' : 'border-white/5 hover:border-white/20')
                      } flex items-center justify-between text-xs font-mono`}
                    >
                      <div>
                        <div className="font-bold text-white flex items-center space-x-1.5">
                          <span>{c.name}</span>
                          {isMain && (
                            <span className="text-[9px] px-1.5 py-0.2 bg-amber-500/20 text-amber-300 rounded font-sans font-bold">⭐ MAIN CONTACT (Calls)</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {c.phone} {isMain ? '• Receives Automated Phone Call & SMS' : '• Receives SMS with Live GPS'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-slate-400 italic">
                {t('contacts_empty', 'No emergency contacts saved yet.')}
              </div>
            )}
          </div>

          {/* Interactive Live Testing Station */}
          <div className="pt-4 border-t border-white/10 space-y-3.5">
            <div>
              <div className="text-xs font-bold text-white uppercase tracking-wider font-mono flex items-center space-x-1.5">
                <PhoneCall className="w-3.5 h-3.5 text-cyan-glow" />
                <span>{t('dash_test_trigger_title', 'Live Real Dispatch Test Console')}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Test calling the Main Contact and broadcasting SMS to all contacts simultaneously.
              </p>
            </div>

            {/* Test Phone Number Input */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                {t('contacts_phone_label', 'Single Test Target Number')}:
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  placeholder=""
                  value={customTestPhone}
                  onChange={(e) => setCustomTestPhone(e.target.value)}
                  className="flex-1 px-3 py-2 bg-navy-950 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
                />
              </div>
            </div>

            {/* Action Buttons: Call Main Contact, Single SMS, and 1-Click Multi Broadcast */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleTestRealCall}
                disabled={Boolean(singleActionLoading)}
                className="px-3.5 py-3 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                <PhoneCall className="w-4 h-4" />
                <span>{singleActionLoading === 'call' ? t('common_loading', 'Calling...') : `📞 Call ${targetUsername}`}</span>
              </button>

              <button
                type="button"
                onClick={handleTestRealSms}
                disabled={Boolean(singleActionLoading)}
                className="px-3.5 py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                <MessageSquare className="w-4 h-4" />
                <span>{singleActionLoading === 'sms' ? t('common_saving', 'Sending...') : `📱 SMS ${targetUsername}`}</span>
              </button>

              <button
                type="button"
                onClick={handleTestMultiBroadcast}
                disabled={Boolean(singleActionLoading)}
                className="px-3.5 py-3 bg-gradient-to-r from-amber-500 to-emerald-600 hover:from-amber-400 hover:to-emerald-500 text-navy-950 font-black text-xs rounded-2xl shadow-glow-cyan transition-all flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50"
                title="Simulates 1-click emergency alert: Automated call to Main Contact + SMS to ALL contacts simultaneously"
              >
                <Zap className="w-4 h-4 text-navy-950" />
                <span>{singleActionLoading === 'broadcast' ? 'Broadcasting...' : `⚡ Test 1-Click Broadcast (${emergencyContacts.length})`}</span>
              </button>
            </div>

            {/* Test Result Display */}
            {gatewayTestResult && (
              <div className="p-3.5 rounded-2xl bg-navy-950 border border-cyan-500/30 text-xs font-mono space-y-1.5 text-slate-300">
                <div className="flex justify-between items-center text-cyan-glow font-bold">
                  <span>Provider: {gatewayTestResult.provider || 'SafePulse Gateway'}</span>
                  <span>{gatewayTestResult.success ? '✓ SUCCESS' : '⚠️ NOTICE'}</span>
                </div>
                {gatewayTestResult.notes && (
                  <div className="text-[11px] text-slate-400">{gatewayTestResult.notes}</div>
                )}
                {gatewayTestResult.message && (
                  <div className="text-[11px] text-emerald-300">{gatewayTestResult.message}</div>
                )}
                {gatewayTestResult.error && (
                  <div className="text-[11px] text-rose-400">{gatewayTestResult.error}</div>
                )}
                {gatewayTestResult.diagnosticNote && (
                  <div className="text-[10px] text-amber-300">{gatewayTestResult.diagnosticNote}</div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Save button banner */}
        <div className="flex items-center justify-between pt-2">
          {saveSuccess ? (
            <div className="text-safe-400 text-xs font-mono flex items-center space-x-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>{t('settings_save_success', 'Preferences Saved Successfully')}</span>
            </div>
          ) : <div />}

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-glow to-electric-500 hover:from-cyan-400 hover:to-electric-400 text-navy-950 font-bold text-xs shadow-glow-cyan transition-all disabled:opacity-50 cursor-pointer"
          >
            {saving ? t('settings_saving_btn', 'Saving...') : t('settings_save_btn', 'Save All Preferences')}
          </button>
        </div>

      </form>

      {/* Section 5: Secure Cloud Storage & Sync */}
      <div className="p-6 rounded-3xl bg-navy-900/60 border border-emerald-500/30 glass-panel space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <span>{t('settings_cloud_storage_title', 'Secure Cloud Storage & Sync')}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-semibold">
                  {t('common_active', 'CONNECTED & ACTIVE')}
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {t('settings_cloud_storage_desc', 'Automatically backs up your emergency contacts, incidents, and safety settings to the secure cloud.')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTestFirestore}
            disabled={firestoreTest.loading}
            className="px-4 py-2 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center space-x-2 transition-all shadow-sm disabled:opacity-50 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${firestoreTest.loading ? 'animate-spin' : ''}`} />
            <span>{firestoreTest.loading ? t('common_loading', 'Checking Cloud...') : t('settings_cloud_test_btn', 'Test Cloud Connection')}</span>
          </button>
        </div>
      </div>

      {/* Section 6: Data Backup & Account Settings */}
      <div className="p-6 rounded-3xl bg-navy-900/60 border border-emergency-500/20 glass-panel space-y-6">
        <div>
          <h3 className="text-sm font-bold text-emergency-400 uppercase tracking-wider font-mono">
            {t('settings_account_title', 'Download Data & Account Management')}
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {t('settings_account_desc', 'Download a backup of your personal records or permanently delete your account.')}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <div>
            <div className="text-xs font-bold text-white">{t('settings_data_download_title', 'Download Your Data')}</div>
            <div className="text-[11px] text-slate-400">{t('settings_data_download_desc', 'Save a backup copy of your alert history, emergency contacts, and settings.')}</div>
          </div>
          <button
            onClick={handleExportData}
            className="px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-200 text-xs font-semibold flex items-center space-x-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('settings_data_download_btn', 'Download Data')}</span>
          </button>
        </div>

        <div className="pt-4 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-emergency-400">{t('settings_delete_title', 'Delete Account & Clear All Data')}</div>
            <div className="text-[11px] text-slate-400">{t('settings_delete_desc', 'Permanently delete your profile, saved contacts, and past alert records.')}</div>
          </div>
          <button
            onClick={() => setIsDeleting(true)}
            className="px-4 py-2 rounded-xl bg-emergency-600/20 hover:bg-emergency-600/30 border border-emergency-500/40 text-emergency-400 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            {t('settings_delete_btn_prompt', 'Delete Account...')}
          </button>
        </div>
      </div>

      {/* Account Deletion Confirmation Modal */}
      {isDeleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/85 backdrop-blur-sm">
          <div className="w-full max-w-md p-6 rounded-3xl bg-navy-900 border border-emergency-500/40 glass-panel shadow-2xl space-y-4">
            <div className="flex items-center space-x-2 text-emergency-400">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-lg font-bold">{t('settings_delete_modal_title', 'Confirm Account Deletion')}</h3>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {t('settings_delete_modal_warning', 'This action cannot be undone. Your profile, emergency contacts, and all past alert history will be permanently deleted.')}
            </p>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">
                Type <strong className="text-white">DELETE</strong> to confirm:
              </label>
              <input
                type="text"
                value={deleteConfirmationText}
                onChange={(e) => setDeleteConfirmationText(e.target.value)}
                placeholder="DELETE"
                className="w-full px-3 py-2 bg-navy-950 border border-white/10 rounded-xl text-xs text-white font-mono uppercase focus:outline-none focus:border-emergency-500"
              />
            </div>

            <div className="flex justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setIsDeleting(false)}
                className="px-4 py-2 rounded-xl bg-navy-800 text-slate-300 text-xs font-semibold"
              >
                {t('common_cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleteConfirmationText !== 'DELETE'}
                className="px-4 py-2 rounded-xl bg-emergency-600 text-white text-xs font-bold disabled:opacity-40 shadow-glow-red"
              >
                {t('settings_delete_btn', 'Permanently Delete Everything')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Browser Tab Notice */}
      <div className="p-4 rounded-2xl bg-navy-950 border border-white/5 text-slate-400 text-xs flex items-start space-x-3">
        <Info className="w-4 h-4 text-cyan-glow flex-shrink-0 mt-0.5" />
        <div className="text-[11px] leading-relaxed">
          <strong>{t('footer_notice_title', 'Notice')}:</strong> {t('footer_notice_text')}
        </div>
      </div>

    </div>
  );
}
