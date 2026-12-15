import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Mail, AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';

export function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      await resetPassword(email);
      setMessage(t('forgot_success'));
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to send password reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center py-6 px-4">
      <div className="w-full max-w-md p-6 sm:p-8 rounded-3xl bg-navy-900/90 border border-white/10 glass-panel shadow-2xl relative">
        <div className="text-center mb-6">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-blue-600/30 to-cyan-500/20 border border-cyan-400/40 flex items-center justify-center mb-3 shadow-glow-cyan">
            <span className="text-2xl select-none leading-none">🚨</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {t('forgot_title')}
          </h2>
          <p className="text-slate-400 text-xs mt-1.5">
            {t('forgot_subtitle')}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-emergency-500/10 border border-emergency-500/30 text-emergency-400 text-xs sm:text-sm flex items-center space-x-2.5">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="mb-6 p-4 rounded-2xl bg-safe-500/10 border border-safe-500/30 text-safe-400 text-xs sm:text-sm flex items-center space-x-2.5">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" data-lpignore="true" className="space-y-5">
          <div>
            <label className="block text-xs sm:text-sm font-semibold text-slate-200 mb-2">
              {t('forgot_email_label')}
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-slate-400 absolute left-4 top-3.5" />
              <input
                type="email"
                required
                autoComplete="off"
                data-lpignore="true"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="eg: abc@123"
                className="w-full pl-12 pr-4 py-3.5 bg-navy-950/90 border border-white/10 rounded-2xl text-sm sm:text-base text-white placeholder-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 px-6 bg-gradient-to-r from-cyan-glow to-electric-500 hover:from-cyan-400 hover:to-electric-400 text-navy-950 font-extrabold text-sm sm:text-base rounded-2xl shadow-glow-cyan transition-all transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer mt-4"
          >
            <span>{loading ? t('forgot_loading') : t('forgot_button')}</span>
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-slate-400">
          <Link to="/login" className="inline-flex items-center space-x-1.5 text-cyan-glow hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('forgot_back_link')}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
