import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Shield,
  Activity,
  Mic,
  Users,
  MapPin,
  Smartphone,
  History,
  BarChart2,
  Settings,
  Info,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Radio,
  Flame,
  Globe,
  ChevronDown
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useEmergency } from '../context/EmergencyContext.js';
import { useMonitoring } from '../context/MonitoringContext.js';
import { useTheme } from '../context/ThemeContext.js';
import { useLanguage } from '../context/LanguageContext.js';

export function Navbar() {
  const { currentUser, logout, isLiveFirebase } = useAuth();
  const { emergencyStatus } = useEmergency();
  const { isMonitoringActive, fallDetectionActive, voiceDetectionActive } = useMonitoring();
  const { theme, toggleTheme } = useTheme();
  const { currentLang, selectedLanguage, languages, setLanguage, t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  const handleSelectLanguage = (lang) => {
    setLanguage(lang.id);
    setLangDropdownOpen(false);
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (e) {
      console.error('Logout error:', e);
    }
  };

  const navLinks = [
    { name: t('nav_dashboard'), path: '/dashboard', icon: Activity },
    { name: t('nav_fall_monitor'), path: '/monitor/fall', icon: Flame },
    { name: t('nav_voice_monitor'), path: '/monitor/voice', icon: Mic },
    { name: t('nav_contacts'), path: '/contacts', icon: Users },
    { name: t('nav_lost_phone'), path: '/lost-phone', icon: Smartphone },
    { name: t('nav_history'), path: '/incidents', icon: History },
    { name: t('nav_analytics'), path: '/analytics', icon: BarChart2 },
    { name: t('nav_settings'), path: '/settings', icon: Settings }
  ];

  const isDetectionOn = Boolean(isMonitoringActive || fallDetectionActive || voiceDetectionActive);

  // Status Indicator details
  const getStatusBadge = () => {
    if (emergencyStatus === 'CONFIRMED' || emergencyStatus === 'NOTIFYING') {
      return {
        label: t('status_emergency_active'),
        color: 'bg-emergency-500/20 text-emergency-400 border-emergency-500/50',
        dot: 'bg-emergency-500 animate-ping'
      };
    }
    if (emergencyStatus === 'COUNTDOWN') {
      return {
        label: t('status_countdown_active'),
        color: 'bg-warning-500/20 text-warning-400 border-warning-500/50',
        dot: 'bg-warning-500 animate-pulse'
      };
    }
    if (isDetectionOn) {
      return {
        label: t('status_system_on'),
        color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50',
        dot: 'bg-emerald-400 animate-pulse'
      };
    }
    return {
      label: t('status_system_off'),
      color: 'bg-slate-800/60 text-slate-400 border-slate-700/50',
      dot: 'bg-slate-500'
    };
  };

  const status = getStatusBadge();

  return (
    <nav className="sticky top-0 z-40 w-full glass-panel border-b border-white/10 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo & Brand */}
          <div className="flex items-center shrink-0">
            <Link to={currentUser ? '/dashboard' : '/login'} className="flex items-center space-x-2 group shrink-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center shadow-glow-cyan group-hover:scale-105 transition-transform shrink-0">
                <span className="text-sm sm:text-base select-none leading-none">🚨</span>
              </div>
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-white whitespace-nowrap">
                Safe<span className="text-blue-500 font-bold">Pulse</span>
              </span>
            </Link>
          </div>

          {/* Desktop Navigation Links (Only shown when logged in) */}
          {currentUser && (
            <div className="hidden lg:flex items-center space-x-1 xl:space-x-2">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = location.pathname === link.path;
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-electric-600/30 text-cyan-glow border border-cyan-500/30 shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{link.name}</span>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Right Header Actions */}
          <div className="flex items-center space-x-3">
            {/* Realtime Safety Status Badge (Only shown after sign-in from dashboard onwards) */}
            {currentUser && (
              <div className={`hidden sm:flex items-center space-x-2 px-3 py-1 rounded-full border text-xs font-mono font-semibold ${status.color}`}>
                <span className={`w-2 h-2 rounded-full ${status.dot}`} />
                <span>{status.label}</span>
              </div>
            )}

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="p-2 rounded-xl bg-navy-800/80 hover:bg-navy-700 border border-white/10 text-slate-300 hover:text-cyan-glow transition-all cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Languages Dropdown: Priority order is strictly: 1. English, 2. Telugu, 3. Hindi, 4. Tamil */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-navy-800/80 hover:bg-navy-700 border border-white/10 text-slate-200 hover:text-cyan-glow text-xs font-medium transition-all shadow-sm cursor-pointer"
                aria-label="Select Language"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-glow shrink-0" />
                <span className="font-semibold">{selectedLanguage}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${langDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {langDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setLangDropdownOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-44 rounded-2xl bg-navy-900 border border-white/10 shadow-2xl py-1.5 z-50 glass-panel">
                    {languages.map((lang) => (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => handleSelectLanguage(lang)}
                        className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left transition-colors cursor-pointer ${
                          currentLang === lang.id
                            ? 'bg-cyan-500/15 text-cyan-glow font-bold'
                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <span className="font-medium">{lang.name}</span>
                        <span className="text-[11px] text-slate-400 font-normal">{lang.native}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* User Profile / Auth state (When logged in) */}
            {currentUser && (
              <div className="flex items-center space-x-2">
                <Link
                  to="/settings"
                  className="flex flex-col text-right group cursor-pointer"
                  title="Account Settings"
                >
                  <span className="text-xs font-semibold text-slate-200 group-hover:text-cyan-glow transition-colors max-w-[90px] sm:max-w-[140px] truncate">
                    {currentUser.displayName || currentUser.email?.split('@')[0] || 'User'}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {t('nav_protected')}
                  </span>
                </Link>

                <button
                  onClick={handleLogout}
                  title={t('nav_sign_out')}
                  className="p-2 rounded-xl bg-emergency-500/10 hover:bg-emergency-500/25 border border-emergency-500/30 text-emergency-400 hover:text-emergency-300 transition-all cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}



            {/* Mobile Hamburger Button (Only shown when logged in) */}
            {currentUser && (
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-2 rounded-xl bg-navy-800 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5 text-cyan-glow" />}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-white/10 bg-navy-900/95 backdrop-blur-xl px-4 pt-3 pb-6 space-y-2">
          {currentUser ? (
            <>
              <div className="px-3.5 py-2 rounded-xl bg-navy-950/80 border border-white/10 flex items-center justify-between mb-2">
                <span className="text-xs text-slate-400">User:</span>
                <span className="text-xs font-bold text-cyan-400">
                  {currentUser.displayName || currentUser.email?.split('@')[0] || 'User'}
                </span>
              </div>
              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = location.pathname === link.path;
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      isActive
                        ? 'bg-electric-600/30 text-cyan-glow border border-cyan-500/30'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{link.name}</span>
                  </Link>
                );
              })}
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="w-full mt-3 flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl bg-emergency-500/20 text-emergency-400 border border-emergency-500/30 text-sm font-semibold"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('nav_sign_out')}</span>
              </button>
            </>
          ) : (
            <div className="space-y-2 pt-2">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-center py-2.5 text-sm font-medium text-slate-200 bg-navy-800 rounded-xl"
              >
                {t('nav_sign_in')}
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-center py-2.5 text-sm font-bold text-navy-950 bg-cyan-glow rounded-xl"
              >
                {t('nav_register')}
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Touch-Friendly Bottom Bar for Android & iPhone Mobile/Tablet Users */}
      {currentUser && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-navy-950/95 backdrop-blur-xl border-t border-white/10 px-2 py-1.5 flex items-center justify-around shadow-2xl">
          <Link
            to="/dashboard"
            className={`flex flex-col items-center py-1 px-2.5 rounded-xl text-[10px] font-medium transition-all ${
              location.pathname === '/dashboard'
                ? 'text-cyan-glow bg-cyan-500/10'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Activity className="w-4 h-4 mb-0.5" />
            <span>{t('mobile_home')}</span>
          </Link>

          <Link
            to="/monitor/fall"
            className={`flex flex-col items-center py-1 px-2.5 rounded-xl text-[10px] font-medium transition-all ${
              location.pathname === '/monitor/fall'
                ? 'text-cyan-glow bg-cyan-500/10'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Flame className="w-4 h-4 mb-0.5 text-emergency-400" />
            <span>{t('mobile_fall')}</span>
          </Link>

          <Link
            to="/monitor/voice"
            className={`flex flex-col items-center py-1 px-2.5 rounded-xl text-[10px] font-medium transition-all ${
              location.pathname === '/monitor/voice'
                ? 'text-cyan-glow bg-cyan-500/10'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Mic className="w-4 h-4 mb-0.5 text-electric-400" />
            <span>{t('mobile_voice')}</span>
          </Link>

          <Link
            to="/contacts"
            className={`flex flex-col items-center py-1 px-2.5 rounded-xl text-[10px] font-medium transition-all ${
              location.pathname === '/contacts'
                ? 'text-cyan-glow bg-cyan-500/10'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4 mb-0.5" />
            <span>{t('mobile_contacts')}</span>
          </Link>

          <Link
            to="/settings"
            className={`flex flex-col items-center py-1 px-2.5 rounded-xl text-[10px] font-medium transition-all ${
              location.pathname === '/settings'
                ? 'text-cyan-glow bg-cyan-500/10'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4 mb-0.5" />
            <span>{t('mobile_settings')}</span>
          </Link>
        </div>
      )}
    </nav>
  );
}
