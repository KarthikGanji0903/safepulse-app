import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ChevronRight,
  Shield,
  PhoneCall,
  Sparkles
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';

export function LandingPage() {
  const { t } = useLanguage();

  const workflowSteps = [
    {
      step: '01',
      title: t('landing_step1_title', 'One-Tap Protection'),
      desc: t('landing_step1_desc', 'Tap "Start All Monitoring" before going out. Your phone continuously protects you in your pocket or around your home.')
    },
    {
      step: '02',
      title: t('landing_step2_title', 'Instant Fall & Voice Detection'),
      desc: t('landing_step2_desc', 'If you slip or drop, sensors detect the impact and open the camera. If you cannot reach your phone, speak "Help me" or "Emergency".')
    },
    {
      step: '03',
      title: t('landing_step3_title', '15-Second Safe Window'),
      desc: t('landing_step3_desc', 'Your phone sounds an alarm and gives you 15 seconds. If you are safe, simply tap "I\'m Okay" to turn off the trigger.')
    },
    {
      step: '04',
      title: t('landing_step4_title', 'Direct Emergency Contact Alert'),
      desc: t('landing_step4_desc', 'If you are unresponsive after 15 seconds, automated calls and SMS with your live GPS location are sent immediately to your family.')
    }
  ];

  return (
    <div className="space-y-16 py-8">
      {/* Hero Section */}
      <section className="relative text-center max-w-4xl mx-auto pt-4 pb-4 w-full">
        {/* Safety Badge */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full border border-cyan-500/30 bg-navy-900/90 text-cyan-glow text-xs font-semibold shadow-glow-cyan mb-6"
        >
          <Shield className="w-3.5 h-3.5 text-cyan-400" />
          <span>{t('landing_badge', 'Fall & Voice Emergency Protection')}</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white leading-[1.15]"
        >
          {t('brand_safe', 'Safe')}{t('brand_pulse', 'Pulse')}{' '}
          <span className="bg-gradient-to-r from-cyan-glow via-cyan-400 to-electric-400 bg-clip-text text-transparent">
            {t('fall_title', 'Detection')}
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="mt-6 text-base sm:text-lg text-slate-300 max-w-xl mx-auto leading-relaxed"
        >
          {t('landing_hero_sub', 'Detects falls and distress cries, alerting your emergency contacts with live GPS in 15 seconds.')}
        </motion.p>

        {/* Call to action buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <Link
            to="/dashboard"
            className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-cyan-glow via-cyan-500 to-electric-600 hover:from-cyan-400 hover:to-electric-500 text-navy-950 font-bold text-base shadow-glow-cyan transition-all transform hover:scale-[1.02] flex items-center justify-center space-x-2"
          >
            <span>{t('landing_cta_btn', 'Open Dashboard')}</span>
            <ChevronRight className="w-5 h-5" />
          </Link>
        </motion.div>
      </section>

      {/* Incident Lifecycle Workflow */}
      <section className="p-8 sm:p-12 rounded-3xl bg-navy-900/50 border border-white/10 glass-panel space-y-10 max-w-6xl mx-auto">
        <div className="text-center max-w-xl mx-auto">
          <span className="text-xs font-mono font-bold uppercase tracking-widest text-cyan-glow">
            {t('landing_workflow_badge', 'HUMAN-CENTERED SAFETY WORKFLOW')}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            {t('landing_workflow_title', 'How SafePulse Detection Protects You')}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {workflowSteps.map((s, idx) => (
            <div key={idx} className="relative p-6 rounded-2xl bg-navy-950/70 border border-white/5 space-y-3 hover:border-cyan-500/20 transition-all">
              <span className="text-3xl font-mono font-extrabold text-cyan-glow/50">
                {s.step}
              </span>
              <h4 className="text-base font-bold text-white">{s.title}</h4>
              <p className="text-slate-400 text-xs leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
