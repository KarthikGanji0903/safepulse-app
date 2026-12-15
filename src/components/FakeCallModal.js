import React, { useState, useEffect } from 'react';
import { Phone, PhoneOff, Volume2, MicOff, User } from 'lucide-react';
import { soundEffects } from '../utils/soundEffects.js';
import { formatTimerClock } from '../utils/safetyTools.js';

export function FakeCallModal({ isOpen, onClose, callerName = 'Akka', callerNumber = 'Mobile • Saved Contact' }) {
  const [callState, setCallState] = useState('RINGING'); // 'RINGING' | 'CONNECTED'
  const [elapsedSec, setElapsedSec] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);

  useEffect(() => {
    if (!isOpen) {
      soundEffects.stopFakeCallRingtone();
      setCallState('RINGING');
      setElapsedSec(0);
      return;
    }

    setCallState('RINGING');
    setElapsedSec(0);
    soundEffects.startFakeCallRingtone();

    let vibTimer = null;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([400, 300, 400]);
      vibTimer = setInterval(() => {
        try {
          navigator.vibrate([400, 300, 400]);
        } catch (e) {}
      }, 2200);
    }

    return () => {
      soundEffects.stopFakeCallRingtone();
      if (vibTimer) clearInterval(vibTimer);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(0); } catch (e) {}
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || callState !== 'CONNECTED') return;
    const t = setInterval(() => setElapsedSec(prev => prev + 1), 1000);
    return () => clearInterval(t);
  }, [isOpen, callState]);

  if (!isOpen) return null;

  const handleAnswer = () => {
    soundEffects.stopFakeCallRingtone();
    setCallState('CONNECTED');
    soundEffects.speakVoice('Hey, where are you? Call me back or come outside right now, I am waiting for you.', 'en-US');
  };

  const handleEnd = () => {
    soundEffects.stopFakeCallRingtone();
    soundEffects.stopVoice();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] bg-gradient-to-b from-slate-950 via-navy-950 to-slate-950 flex flex-col justify-between items-center p-8 text-white select-none">
      {/* Top Caller Info */}
      <div className="text-center mt-10 space-y-3">
        <div className="text-xs uppercase tracking-widest text-slate-400 font-mono">
          {callState === 'RINGING' ? 'Incoming Call...' : formatTimerClock(elapsedSec)}
        </div>
        <div className="w-24 h-24 mx-auto rounded-full bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border-2 border-cyan-400/40 flex items-center justify-center shadow-2xl">
          <User className="w-12 h-12 text-cyan-300" />
        </div>
        <h2 className="text-3xl font-bold tracking-tight">{callerName}</h2>
        <p className="text-sm text-slate-400">{callerNumber}</p>
      </div>

      {/* Connected Call Controls */}
      {callState === 'CONNECTED' && (
        <div className="grid grid-cols-2 gap-6 w-full max-w-xs">
          <button
            type="button"
            onClick={() => setMuted(!muted)}
            className={`p-4 rounded-2xl border flex flex-col items-center space-y-1.5 cursor-pointer transition-all ${
              muted ? 'bg-white text-slate-900 border-white' : 'bg-white/10 text-white border-white/15'
            }`}
          >
            <MicOff className="w-6 h-6" />
            <span className="text-xs font-medium">{muted ? 'Muted' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSpeaker(!speaker)}
            className={`p-4 rounded-2xl border flex flex-col items-center space-y-1.5 cursor-pointer transition-all ${
              speaker ? 'bg-white text-slate-900 border-white' : 'bg-white/10 text-white border-white/15'
            }`}
          >
            <Volume2 className="w-6 h-6" />
            <span className="text-xs font-medium">Speaker</span>
          </button>
        </div>
      )}

      {/* Bottom Answer / Decline Buttons */}
      <div className="mb-10 w-full max-w-xs flex items-center justify-around">
        <button
          type="button"
          onClick={handleEnd}
          className="flex flex-col items-center space-y-2 cursor-pointer group"
        >
          <div className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center shadow-lg shadow-red-600/40 transition-transform group-active:scale-95">
            <PhoneOff className="w-7 h-7 text-white" />
          </div>
          <span className="text-xs text-slate-300 font-medium">
            {callState === 'RINGING' ? 'Decline' : 'End Call'}
          </span>
        </button>

        {callState === 'RINGING' && (
          <button
            type="button"
            onClick={handleAnswer}
            className="flex flex-col items-center space-y-2 cursor-pointer group"
          >
            <div className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/40 animate-bounce transition-transform group-active:scale-95">
              <Phone className="w-7 h-7 text-white" />
            </div>
            <span className="text-xs text-slate-300 font-medium">Accept</span>
          </button>
        )}
      </div>
    </div>
  );
}

