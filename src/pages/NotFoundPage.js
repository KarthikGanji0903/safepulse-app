import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';

export function NotFoundPage() {
  const { t } = useLanguage();

  return (
    <div className="min-h-[70vh] flex items-center justify-center py-16 px-4">
      <div className="text-center max-w-md p-8 rounded-3xl bg-navy-900/70 border border-white/10 glass-panel shadow-2xl space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-emergency-500/10 border border-emergency-500/30 flex items-center justify-center text-emergency-400">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div>
          <span className="text-4xl font-mono font-extrabold text-cyan-glow">404</span>
          <h2 className="text-2xl font-bold text-white mt-1">
            {t('notfound_title', 'Route Not Found')}
          </h2>
          <p className="text-slate-400 text-xs mt-2 leading-relaxed">
            {t('notfound_desc', 'The safety node or telemetry endpoint you requested does not exist or has been relocated.')}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/dashboard"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-glow to-electric-500 text-navy-950 font-bold text-xs shadow-glow-cyan flex items-center justify-center space-x-2"
          >
            <Home className="w-4 h-4" />
            <span>{t('notfound_btn_dashboard', 'Go to Dashboard')}</span>
          </Link>
          <Link
            to="/"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-navy-800 text-slate-300 hover:text-white text-xs font-semibold flex items-center justify-center space-x-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('notfound_btn_home', 'Return Home')}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
