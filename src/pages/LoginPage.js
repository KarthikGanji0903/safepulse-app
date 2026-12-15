import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, AlertCircle, ArrowRight, Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';

export function LoginPage() {
  const { currentUser, login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  // If already authenticated, redirect straight to intended page or Dashboard
  useEffect(() => {
    if (currentUser) {
      navigate(from, { replace: true });
    }
  }, [currentUser, navigate, from]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorInfo(null);
    setLoading(true);

    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      console.error(err);
      const code = err.code || '';
      const msg = err.message || '';
      const isNotFound = code === 'auth/user-not-found' || 
                         msg.toLowerCase().includes('not found') || 
                         msg.toLowerCase().includes('create an account');
      const isWrongPwd = code === 'auth/wrong-password' || 
                         msg.toLowerCase().includes('password');

      let displayMessage = msg || 'Invalid email or password.';
      if (isNotFound) {
        displayMessage = t('login_user_not_found') || 'No account found with this email. Please create an account first.';
      } else if (isWrongPwd) {
        displayMessage = t('login_wrong_password') || 'Incorrect password. Please verify your password or create a new account.';
      }

      setErrorInfo({
        message: displayMessage,
        isNotFound
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center py-6 px-4">
      {/* Sleek, Compact Sign In Card */}
      <div className="w-full max-w-md p-6 sm:p-8 rounded-3xl bg-navy-900/90 border border-white/10 glass-panel shadow-2xl relative">
        <div className="text-center mb-6">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-blue-600/30 to-cyan-500/20 border border-cyan-400/40 flex items-center justify-center mb-3 shadow-glow-cyan">
            <span className="text-2xl select-none leading-none">🚨</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {t('login_title')} Safe<span className="text-blue-500 font-bold">Pulse</span>
          </h2>
          <p className="text-slate-400 text-xs mt-1.5">
            {t('login_subtitle')}
          </p>
        </div>

        {errorInfo && (
          <div className="mb-5 p-3.5 rounded-2xl bg-emergency-500/15 border border-emergency-500/40 text-emergency-300 text-xs sm:text-sm space-y-2.5">
            <div className="flex items-start space-x-2.5">
              <AlertCircle className="w-4 h-4 text-emergency-400 flex-shrink-0 mt-0.5" />
              <span className="leading-snug">{errorInfo.message}</span>
            </div>
            {errorInfo.isNotFound && (
              <div className="pt-2 border-t border-emergency-500/20 flex justify-end">
                <Link
                  to="/register"
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-gradient-to-r from-cyan-glow to-electric-500 hover:from-cyan-400 hover:to-electric-400 text-navy-950 font-bold text-xs rounded-xl shadow-glow-cyan transition-all"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{t('login_order_create_btn')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" data-lpignore="true" className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-1.5">
              {t('login_email_label')}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                autoComplete="off"
                data-lpignore="true"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="eg: abc@123"
                className="w-full pl-10 pr-3.5 py-2.5 bg-navy-950/90 border border-white/10 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 transition-all"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-200">
                {t('login_password_label')}
              </label>
              <Link to="/forgot-password" className="text-xs text-cyan-400 hover:text-cyan-300 font-medium hover:underline">
                {t('login_forgot_link')}
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                required
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
                data-lpignore="true"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className={`w-full pl-10 pr-10 py-2.5 bg-navy-950/90 border border-white/10 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 transition-all ${
                  showPassword ? '' : 'secure-input-mask'
                }`}
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-3 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-5 bg-gradient-to-r from-cyan-glow to-electric-500 hover:from-cyan-400 hover:to-electric-400 text-navy-950 font-bold text-sm rounded-xl shadow-glow-cyan transition-all transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 flex items-center justify-center space-x-2 mt-3 cursor-pointer"
          >
            <span>{loading ? t('login_loading') : t('login_button')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setEmail('demo@safepulse.org');
              setPassword('Password123!');
            }}
            className="w-full py-2 px-3 bg-white/5 hover:bg-white/10 border border-white/10 text-cyan-300 hover:text-cyan-200 text-xs font-semibold rounded-xl transition-all flex items-center justify-center space-x-1.5 cursor-pointer"
          >
            <span>⚡ Fill Demo Account (demo@safepulse.org)</span>
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-white/5 text-center text-xs text-slate-400">
          {t('login_no_account')}{' '}
          <Link to="/register" className="text-cyan-glow hover:underline font-bold">
            {t('login_create_btn')}
          </Link>
        </div>
      </div>
    </div>
  );
}
