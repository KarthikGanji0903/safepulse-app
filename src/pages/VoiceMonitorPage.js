import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Mic,
  MicOff,
  Volume2,
  AlertTriangle,
  Play,
  Square,
  Plus,
  Trash2,
  ShieldAlert,
  CheckCircle2,
  Info,
  Radio,
  Sparkles,
  ExternalLink,
  RotateCcw,
  Lock,
  Smartphone
} from 'lucide-react';
import { useEmergency } from '../context/EmergencyContext.js';
import { useMonitoring } from '../context/MonitoringContext.js';
import { useLanguage } from '../context/LanguageContext.js';

export function VoiceMonitorPage() {
  const { emergencyStatus, resolveEmergency, triggerEmergency } = useEmergency();
  const { t } = useLanguage();
  const {
    voiceDetectionActive,
    microphoneStatus,
    voiceVolumeLevel,
    lastDetectedKeyword,
    distressKeywords,
    liveSpeechTranscript,
    voiceError,
    startVoiceMonitoring,
    stopVoiceMonitoring,
    addDistressKeyword,
    removeDistressKeyword,
    isVoiceSupported
  } = useMonitoring();

  const [newKeywordInput, setNewKeywordInput] = useState('');

  // Auto-start voice listening when visiting Voice Monitor page
  useEffect(() => {
    let timer = null;
    if (!voiceDetectionActive) {
      timer = setTimeout(() => {
        startVoiceMonitoring();
      }, 350);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  const handleAddKeyword = (e) => {
    e.preventDefault();
    if (!newKeywordInput.trim()) return;
    addDistressKeyword(newKeywordInput.trim());
    setNewKeywordInput('');
  };

  const isListening = voiceDetectionActive;
  const volumeLevel = voiceVolumeLevel;

  const isInsecureRemote = typeof window !== 'undefined' &&
    !window.isSecureContext &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  return (
    <div className="space-y-6 pb-12">
      
      {/* Mobile Insecure Origin Warning Banner */}
      {isInsecureRemote && (
        <div className="p-4 rounded-2xl bg-amber-500/20 border border-amber-500/50 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
          <div className="flex items-start space-x-3 text-amber-300 text-xs">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
            <div>
              <div className="font-bold text-amber-200">Mobile Phone Security Alert</div>
              <p className="text-amber-300/90 text-[11px] mt-0.5">
                Phone browsers (Chrome & Safari) automatically block microphone & camera access over plain HTTP ({typeof window !== 'undefined' ? window.location.host : ''}). Switch to the official HTTPS website to enable live voice listening.
              </p>
            </div>
          </div>
          <a
            href="https://safepulse-web-app.web.app/monitor/voice"
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-navy-950 font-bold text-xs shadow-md transition-all whitespace-nowrap cursor-pointer flex items-center space-x-1.5"
          >
            <span>Open Secure HTTPS Site</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Re-Arm banner if previously notified */}
      {emergencyStatus === 'NOTIFIED' && (
        <div className="p-4 rounded-2xl bg-amber-500/20 border border-amber-500/50 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center space-x-2.5 text-amber-300 text-xs font-mono">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
            <span>Alert dispatched to emergency contacts. System is armed and listening.</span>
          </div>
          <button
            onClick={() => resolveEmergency('Reset by user from Voice Monitor')}
            className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-navy-950 font-bold text-xs shadow-sm transition-all whitespace-nowrap cursor-pointer"
          >
            ✓ Re-Arm System (Reset to Ready)
          </button>
        </div>
      )}

      {/* Clean Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          {t('voice_title')}
        </h1>
        <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
          {t('voice_subtitle')}
        </p>
      </div>

      {/* Main Visualizer and Control Center */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Audio Waveform Visualizer & Live Status */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className={`w-2.5 h-2.5 rounded-full ${
                isListening ? 'bg-cyan-glow animate-ping' : 'bg-slate-500'
              }`} />
              <span className="text-xs font-bold text-white tracking-wider">
                {isListening ? t('voice_status_listening') : t('voice_status_off')}
              </span>
            </div>
          </div>

          {/* Central Pulsing Audio Visualizer */}
          <div className="min-h-56 rounded-2xl bg-navy-950 border border-white/5 flex flex-col items-center justify-center p-6 relative overflow-hidden">
            {/* Background Dynamic Soundwave Circles */}
            {isListening && (
              <>
                <motion.div
                  animate={{ scale: [1, 1.15, 1] }}
                  transition={{ repeat: Infinity, duration: 1.2, ease: "easeInOut" }}
                  className="absolute w-36 h-36 rounded-full bg-cyan-glow/15 pointer-events-none"
                />
                <motion.div
                  animate={{ scale: [1, 1.3, 1] }}
                  transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
                  className="absolute w-48 h-48 rounded-full bg-electric-500/10 pointer-events-none"
                />
              </>
            )}

            <div className="relative z-10 text-center w-full max-w-md mx-auto">
              <button
                onClick={isListening ? stopVoiceMonitoring : startVoiceMonitoring}
                className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                  isListening
                    ? 'bg-cyan-glow text-navy-950 shadow-glow-cyan hover:bg-cyan-300'
                    : 'bg-navy-800 text-slate-400 hover:text-white hover:bg-navy-700'
                }`}
                title={isListening ? 'Click to stop listening' : 'Click to start listening'}
              >
                {isListening ? <Mic className="w-8 h-8" /> : <MicOff className="w-8 h-8" />}
              </button>
              
              <div className="mt-3 text-sm font-bold text-white">
                {isListening ? t('voice_status_listening') : t('voice_status_off')}
              </div>

              <div className="mt-3 flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  onClick={isListening ? stopVoiceMonitoring : startVoiceMonitoring}
                  className={`text-xs font-bold px-6 py-2.5 rounded-xl border transition-all cursor-pointer shadow-sm ${
                    isListening
                      ? 'border-emergency-500/40 text-emergency-400 bg-emergency-500/10 hover:bg-emergency-500/20'
                      : 'border-cyan-500/40 text-navy-950 bg-gradient-to-r from-cyan-glow to-electric-500 hover:from-cyan-400 hover:to-electric-400 font-extrabold shadow-glow-cyan'
                  }`}
                >
                  {isListening ? t('voice_btn_stop') : t('voice_btn_start')}
                </button>

                {/* 1-Click Simulated Voice Distress Trigger */}
                <button
                  onClick={() => triggerEmergency({
                    source: 'Voice Distress Simulation (1-Click)',
                    type: 'VOICE_DISTRESS',
                    confidence: 1.0,
                    metadata: { keyword: 'Help me' },
                    immediate: true
                  })}
                  className="text-xs font-extrabold px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-emergency-600 hover:from-red-500 hover:to-emergency-500 text-white shadow-glow-red transition-all cursor-pointer flex items-center space-x-1.5 transform hover:scale-[1.02] active:scale-[0.98]"
                  title="Test voice distress alert immediately with 1 click"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>🚨 1-Click "Help Me" Alert</span>
                </button>
              </div>

              {/* Real-Time Live Transcript Feedback */}
              {isListening && (
                <div className="mt-3.5 px-4 py-2 rounded-xl bg-navy-900/90 border border-cyan-500/30 flex items-center justify-center space-x-2 shadow-inner">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping shrink-0" />
                  <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider shrink-0">Heard:</span>
                  <span className="text-xs font-mono font-bold text-cyan-glow truncate max-w-[240px]">
                    {liveSpeechTranscript ? `"${liveSpeechTranscript}"` : 'Listening... (Speak or spell "Help")'}
                  </span>
                </div>
              )}

              <p className="mt-2 text-[11px] text-slate-400">
                Speak or spell any keyword: <span className="text-cyan-300 font-mono">"Help"</span>, <span className="text-cyan-300 font-mono">"Emergency"</span>, <span className="text-cyan-300 font-mono">"Save me"</span>, <span className="text-cyan-300 font-mono">"SOS"</span>
              </p>

            </div>
          </div>

          {/* Enhanced Error & Phone Permission Help */}
          {voiceError && (
            <div className="p-4 sm:p-5 rounded-2xl bg-emergency-500/10 border border-emergency-500/30 text-emergency-300 text-xs space-y-3.5 shadow-sm">
              <div className="flex items-start space-x-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 text-emergency-400 mt-0.5" />
                <div className="flex-1 font-semibold text-emergency-200 leading-snug">
                  {voiceError}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={startVoiceMonitoring}
                  className="px-3.5 py-1.5 rounded-xl bg-emergency-500/20 hover:bg-emergency-500/30 text-emergency-200 border border-emergency-500/40 text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Request Microphone Again</span>
                </button>

                {isInsecureRemote && (
                  <a
                    href="https://safepulse-web-app.web.app/monitor/voice"
                    className="px-3.5 py-1.5 rounded-xl bg-cyan-glow hover:bg-cyan-300 text-navy-950 font-bold text-xs flex items-center space-x-1.5 transition-all cursor-pointer shadow-sm"
                  >
                    <span>Open Official HTTPS Site</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {/* Easy Mobile Permission Steps */}
              <div className="p-3 rounded-xl bg-navy-950/80 border border-white/10 text-slate-300 space-y-2 text-[11px]">
                <div className="flex items-center space-x-1.5 text-cyan-glow font-bold uppercase tracking-wider text-[10px]">
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>How to unblock on mobile phone:</span>
                </div>
                <div className="space-y-1.5 pl-1 leading-relaxed text-slate-300">
                  <p>
                    <strong className="text-white">Android (Chrome):</strong> Tap the <strong>tune / lock icon (🔒 / 🎚️)</strong> on the left side of the address bar at the top &rarr; Tap <strong>Permissions</strong> &rarr; Set <strong>Microphone</strong> to <strong className="text-emerald-400">Allow</strong> &rarr; Tap "Request Microphone Again".
                  </p>
                  <p>
                    <strong className="text-white">iPhone (Safari):</strong> Tap the <strong>"aA"</strong> icon in the address bar &rarr; Tap <strong>Website Settings</strong> &rarr; Set <strong>Microphone</strong> to <strong className="text-emerald-400">Allow</strong>.
                  </p>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>
                  Voice distress engine continuously monitors for configured emergency keywords: <strong>Help me, Rescue, Save me, Emergency, Need help</strong>.
                </span>
              </div>
            </div>
          )}

          {lastDetectedKeyword && (
            <div className="p-3.5 rounded-xl bg-safe-500/10 border border-safe-500/30 text-safe-400 text-xs flex items-center justify-between">
              <span>Last Recognized Phrase: <strong>"{lastDetectedKeyword.keyword}"</strong></span>
              <span className="font-mono text-[11px] text-slate-400">
                Confidence: {Math.round((lastDetectedKeyword.confidence || 0.95) * 100)}%
              </span>
            </div>
          )}

        </div>

        {/* Right 1 Col: Keyword Configuration & Privacy Disclosure */}
        <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-6">
          <div>
            <h3 className="text-base font-bold text-white">Configured Distress Keywords</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Spoken words normalized & matched in real-time
            </p>
          </div>

          {/* Keyword list */}
          <div className="space-y-2">
            {distressKeywords.map((kw) => (
              <div
                key={kw}
                className="p-2.5 rounded-xl bg-navy-950/70 border border-white/5 flex items-center justify-between text-xs"
              >
                <div className="flex items-center space-x-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-glow" />
                  <span className="font-mono font-semibold text-white uppercase">{kw}</span>
                </div>
                <button
                  onClick={() => removeDistressKeyword(kw)}
                  className="p-1 text-slate-500 hover:text-emergency-400 transition-colors cursor-pointer"
                  title="Remove keyword"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Add custom keyword form */}
          <form onSubmit={handleAddKeyword} className="flex gap-2">
            <input
              type="text"
              value={newKeywordInput}
              onChange={(e) => setNewKeywordInput(e.target.value)}
              placeholder="Add keyword (e.g. SOS)"
              className="flex-1 px-3 py-2 bg-navy-950 border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-cyan-glow text-navy-950 font-bold hover:bg-cyan-400 transition-colors cursor-pointer"
              title="Add"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          {/* Privacy Notice */}
          <div className="p-3.5 rounded-xl bg-navy-950/70 border border-white/5 space-y-2 text-xs text-slate-400">
            <div className="flex items-center space-x-2 text-slate-300 font-semibold">
              <Info className="w-4 h-4 text-cyan-glow" />
              <span>Privacy & Safety</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              The microphone only listens for your configured distress keywords. Your conversations are never recorded, saved, or uploaded.
            </p>
          </div>
        </div>

      </div>

    </div>
  );
}
