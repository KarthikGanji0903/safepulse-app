import React from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  EyeOff,
  Mic,
  MapPin,
  ChevronRight,
  Sparkles,
  AlertTriangle,
  HeartHandshake
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';

export function AboutPage() {
  const { t } = useLanguage();

  const safetyPillars = [
    {
      title: t('about_pillar1_title', 'Real-Time Fall Detection'),
      desc: t('about_pillar1_desc', 'Detects sudden physical slips, drops, and collapses using camera posture tracking and smartphone motion sensors. No extra wearable devices are required.'),
      icon: EyeOff
    },
    {
      title: t('about_pillar2_title', 'Distress Voice Recognition'),
      desc: t('about_pillar2_desc', 'Hands-free voice recognition configured specifically for 5 urgent cries: "Help me", "Rescue", "Save me", "Emergency", and "Need help". No conversational recordings are saved.'),
      icon: Mic
    },
    {
      title: t('about_pillar3_title', '15-Second Safe Window'),
      desc: t('about_pillar3_desc', 'Provides a calm 15-second audible countdown with a one-tap "I\'m Okay" button to prevent accidental false alarms from disturbing your loved ones.'),
      icon: Shield
    },
    {
      title: t('about_pillar4_title', 'Direct Family Alert with Live GPS'),
      desc: t('about_pillar4_desc', 'If unresponsive after 15 seconds, your phone automatically calls and texts your trusted family contacts with your exact live Google Maps location.'),
      icon: MapPin
    }
  ];

  return (
    <div className="space-y-12 pb-16 max-w-4xl mx-auto">
      
      {/* Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full border border-cyan-500/30 bg-navy-900/80 text-cyan-glow text-xs font-mono font-semibold shadow-glow-cyan">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t('about_badge', 'PROJECT SPECIFICATION & PHILOSOPHY')}</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
          {t('about_title', 'SafePulse Detection')}
        </h1>
        <p className="text-cyan-300 font-semibold text-base sm:text-lg max-w-2xl mx-auto">
          {t('about_tagline', 'Everyday Fall Protection & Voice Emergency Safety')}
        </p>
        <p className="text-slate-400 text-sm max-w-2xl mx-auto leading-relaxed">
          {t('about_desc', 'A personal emergency safety system engineered for everyday human protection, false-alarm prevention, and rapid family contact alerting.')}
        </p>
      </div>

      {/* Mission & Problem Statement */}
      <div className="p-8 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-4">
        <div className="flex items-center space-x-2 text-white font-bold text-xl">
          <HeartHandshake className="w-6 h-6 text-cyan-glow" />
          <h2>{t('about_phil_title', 'Human-Centered Safety Philosophy')}</h2>
        </div>
        <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
          {t('about_phil_p1', 'Traditional emergency alert systems depend on bulky wearable pendants or smart watches that people frequently forget to charge or wear. SafePulse Detection solves this by turning any standard smartphone or laptop into an intelligent safety assistant with zero software installation required.')}
        </p>
        <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
          {t('about_phil_p2', 'Crucially, our system prioritizes user dignity and complete privacy: all sensing runs entirely on your own device without recording or uploading any video or audio to external servers. A 15-second audible grace window ensures you always stay in full control.')}
        </p>
      </div>

      {/* Core Safety Pillars */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-white">{t('about_pillars_title', 'How SafePulse Protects You')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {safetyPillars.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <div key={idx} className="p-6 rounded-2xl bg-navy-900/50 border border-white/5 space-y-3 hover:border-cyan-500/20 transition-all">
                <div className="w-10 h-10 rounded-xl bg-cyan-glow/10 border border-cyan-glow/30 flex items-center justify-center text-cyan-glow">
                  <Icon className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-white">{pillar.title}</h4>
                <p className="text-slate-400 text-xs leading-relaxed">{pillar.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Important Disclosures */}
      <div className="p-6 sm:p-8 rounded-3xl bg-navy-900/60 border border-warning-500/30 glass-panel space-y-4">
        <div className="flex items-center space-x-2 text-warning-400">
          <AlertTriangle className="w-5 h-5" />
          <h3 className="text-base font-bold">{t('about_guidelines_title', 'Practical Usage Guidelines')}</h3>
        </div>

        <ul className="space-y-2 text-xs text-slate-300 list-disc list-inside leading-relaxed">
          <li>
            <strong>{t('about_guide_tab_title', 'Keep Tab Open')}:</strong> {t('about_guide_tab_desc', 'For uninterrupted fall detection and voice listening while out or at home, keep the browser tab open.')}
          </li>
          <li>
            <strong>{t('about_guide_routing_title', 'Private Family Routing')}:</strong> {t('about_guide_routing_desc', 'SafePulse Detection notifies your designated trusted family and emergency contacts. It does not replace dialing official emergency numbers (112 or 911) in life-threatening situations.')}
          </li>
          <li>
            <strong>{t('about_guide_privacy_title', '100% Privacy Guarantee')}:</strong> {t('about_guide_privacy_desc', 'No video or audio is ever recorded, stored, or transmitted to any third party. Sensing occurs purely in temporary device memory.')}
          </li>
        </ul>
      </div>

      {/* Call to action */}
      <div className="text-center pt-4">
        <Link
          to="/dashboard"
          className="inline-flex items-center space-x-2 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-glow to-electric-500 text-navy-950 font-bold text-sm shadow-glow-cyan hover:scale-105 transition-all"
        >
          <span>{t('about_btn_dashboard', 'Open Dashboard')}</span>
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>

    </div>
  );
}
