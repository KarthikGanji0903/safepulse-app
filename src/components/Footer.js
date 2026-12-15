import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, Lock } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="w-full border-t border-white/10 bg-navy-950 text-slate-400 text-xs py-10 px-4 sm:px-6 lg:px-8 mt-16 sm:mt-24 relative z-10">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
        
        {/* Col 1: Brand & Mission */}
        <div className="space-y-3 md:col-span-1">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-navy-950 font-bold">
              <span className="text-sm select-none leading-none">🚨</span>
            </div>
            <span className="font-extrabold text-white text-base tracking-tight">
              Safe<span className="text-blue-500 font-bold">Pulse</span>
            </span>
          </div>
          <p className="text-slate-400 leading-relaxed text-xs">
            {t('brand_desc')}
          </p>
          <div className="flex items-center space-x-2 text-[11px] text-cyan-400 font-medium">
            <Lock className="w-3.5 h-3.5" />
            <span>{t('footer_privacy_secure', 'Private & Secure • 100% On-Device Sensing')}</span>
          </div>
        </div>

        {/* Col 2: Navigation */}
        <div className="space-y-2">
          <h4 className="font-semibold text-slate-200 text-sm tracking-wide">{t('footer_quick_links')}</h4>
          <ul className="space-y-1.5">
            <li><Link to="/dashboard" className="hover:text-cyan-glow transition-colors">{t('nav_dashboard')}</Link></li>
            <li><Link to="/monitor/fall" className="hover:text-cyan-glow transition-colors">{t('nav_fall_monitor')}</Link></li>
            <li><Link to="/monitor/voice" className="hover:text-cyan-glow transition-colors">{t('nav_voice_monitor')}</Link></li>
            <li><Link to="/contacts" className="hover:text-cyan-glow transition-colors">{t('nav_contacts')}</Link></li>
          </ul>
        </div>

        {/* Col 3: Additional Tools */}
        <div className="space-y-2">
          <h4 className="font-semibold text-slate-200 text-sm tracking-wide">{t('footer_help_history')}</h4>
          <ul className="space-y-1.5">
            <li><Link to="/lost-phone" className="hover:text-cyan-glow transition-colors">{t('nav_lost_phone')}</Link></li>
            <li><Link to="/incidents" className="hover:text-cyan-glow transition-colors">{t('nav_history')}</Link></li>
            <li><Link to="/analytics" className="hover:text-cyan-glow transition-colors">{t('nav_analytics')}</Link></li>
          </ul>
        </div>

        {/* Col 4: Emergency Disclaimer */}
        <div className="space-y-2">
          <h4 className="font-semibold text-slate-200 text-sm tracking-wide">{t('footer_notice_title')}</h4>
          <div className="p-3.5 rounded-xl bg-navy-900 border border-white/5 space-y-2 text-xs text-slate-400">
            <p>
              {t('footer_notice_text')}
            </p>
            <p className="text-slate-300 font-medium">
              {t('footer_notice_highlight')}
            </p>
          </div>
        </div>

      </div>

      {/* Bottom Bar */}
      <div className="max-w-7xl mx-auto pt-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
        <div>
          © {new Date().getFullYear()} {t('footer_rights')}
        </div>
        <div className="text-[11px] text-slate-500">
          {t('footer_tag')}
        </div>
      </div>
    </footer>
  );
}
