import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Shield,
  Flame,
  Mic,
  AlertTriangle,
  Smartphone,
  MapPin,
  Clock,
  Radio,
  CheckCircle2,
  XCircle,
  ExternalLink,
  MessageSquare,
  Check,
  Send
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { dbService } from '../services/dbService.js';
import { LeafletMap } from '../components/LeafletMap.js';
import { formatIncidentDateTime } from '../utils/incidentFormatter.js';

export function IncidentDetailPage() {
  const { id } = useParams();
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [isResolving, setIsResolving] = useState(false);

  useEffect(() => {
    async function loadIncident() {
      if (!currentUser?.uid || !id) return;
      try {
        const data = await dbService.getIncidentById(currentUser.uid, id);
        setIncident(data);
        if (data?.notes) setResolutionNotes(data.notes);
      } catch (err) {
        console.error('Failed to load incident detail:', err);
      } finally {
        setLoading(false);
      }
    }
    loadIncident();
  }, [currentUser, id]);

  const handleResolve = async (e) => {
    e.preventDefault();
    if (!currentUser?.uid || !incident) return;
    setIsResolving(true);
    try {
      const updated = await dbService.updateIncident(currentUser.uid, incident.id, {
        status: 'RESOLVED',
        resolvedAt: new Date().toISOString(),
        notes: resolutionNotes || 'Incident resolved and verified by user.'
      });
      setIncident(prev => ({ ...prev, ...updated }));
    } catch (err) {
      console.error(err);
    } finally {
      setIsResolving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-400 font-mono text-xs">
        {t('common_loading', 'Loading...')} {id}...
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="py-20 text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-warning-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">{t('detail_not_found', 'Incident Record Not Found')}</h2>
        <p className="text-slate-400 text-xs">
          {t('detail_not_found_desc', 'The requested incident record does not exist or belongs to another user.')}
        </p>
        <Link
          to="/incidents"
          className="inline-flex items-center space-x-2 px-4 py-2 bg-navy-800 text-cyan-glow text-xs rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('detail_back_btn', 'Back to Incident Log')}</span>
        </Link>
      </div>
    );
  }

  const notifications = incident.notifications || [];

  return (
    <div className="space-y-6 pb-12">
      
      {/* Back button & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/incidents"
            className="inline-flex items-center space-x-1.5 text-xs text-slate-400 hover:text-cyan-glow mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('detail_back_btn', 'Return to Incident History')}</span>
          </Link>
          <div className="flex items-center space-x-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              {t('detail_title', 'Incident')} {incident.id}
            </h1>
            <span className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold ${
              incident.status === 'RESOLVED' ? 'bg-safe-500/20 text-safe-400' :
              incident.status === 'CANCELLED' ? 'bg-navy-800 text-slate-400' :
              'bg-emergency-500/20 text-emergency-400 animate-pulse'
            }`}>
              {incident.status}
            </span>
          </div>
        </div>

        <div className="text-xs font-mono text-slate-400">
          {formatIncidentDateTime(incident.createdAt || incident.timestamp)}
        </div>
      </div>

      {/* Main Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Incident Details & GPS */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Key Parameters Card */}
          <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-4">
            <h3 className="text-base font-bold text-white">{t('detail_card_telemetry', 'Detection Telemetry Breakdown')}</h3>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 font-mono text-xs">
              <div className="p-3 rounded-xl bg-navy-950 border border-white/5">
                <span className="text-slate-400 font-sans block text-[11px]">{t('history_col_type', 'Incident Type')}</span>
                <span className="text-white font-bold">{incident.type}</span>
              </div>

              <div className="p-3 rounded-xl bg-navy-950 border border-white/5">
                <span className="text-slate-400 font-sans block text-[11px]">{t('detail_label_source', 'Detection Source')}</span>
                <span className="text-cyan-glow font-bold truncate block">{incident.source}</span>
              </div>

              <div className="p-3 rounded-xl bg-navy-950 border border-white/5">
                <span className="text-slate-400 font-sans block text-[11px]">{t('fall_status_label', 'Detection Confidence')}</span>
                <span className="text-safe-400 font-bold">
                  {incident.confidence ? `${(incident.confidence * 100).toFixed(0)}%` : 'Manual'}
                </span>
              </div>
            </div>

            {incident.cancellationReason && (
              <div className="p-3 rounded-xl bg-navy-950 border border-white/5 text-xs text-slate-300">
                <strong className="text-slate-400">{t('history_filter_cancelled', 'Cancelled')}:</strong> {incident.cancellationReason}
              </div>
            )}
          </div>

          {/* Location Map (if captured) */}
          <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-cyan-glow" />
                <h3 className="text-base font-bold text-white">{t('nav_location', 'Location')}</h3>
              </div>
              {incident.location && (
                <a
                  href={`https://www.google.com/maps?q=${incident.location.latitude},${incident.location.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-cyan-glow hover:underline flex items-center space-x-1"
                >
                  <span>{t('detail_view_maps', 'Google Maps')}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {incident.location ? (
              <div className="h-72 w-full rounded-2xl overflow-hidden">
                <LeafletMap
                  latitude={incident.location.latitude}
                  longitude={incident.location.longitude}
                  accuracy={incident.location.accuracy || 10}
                  label={`${t('detail_title', 'Incident')} ${incident.id}`}
                />
              </div>
            ) : (
              <div className="py-12 text-center text-slate-400 text-xs bg-navy-950 rounded-2xl border border-white/5">
                {t('location_no_coords', 'No GPS coordinates were captured for this event.')}
              </div>
            )}
          </div>

          {/* Emergency Contact Notification Delivery Log */}
          <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">{t('detail_card_contacts_log', 'Emergency Contact Notification Delivery Log')}</h3>
              <span className="text-xs font-mono text-slate-400">
                {notifications.length} {t('contacts_title', 'Contacts')}
              </span>
            </div>

            {notifications.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                {t('history_no_incidents', 'No notification delivery attempts were logged for this event.')}
              </div>
            ) : (
              <div className="space-y-3">
                {notifications.map((notif, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-navy-950 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-white">{notif.contactName}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-navy-900 text-cyan-glow">
                          {notif.channel}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 font-mono">
                        {notif.recipient} • {notif.provider}
                      </div>
                      {notif.providerMessageId && (
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                          Ref: {notif.providerMessageId}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center space-x-2 self-end sm:self-center">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-safe-500/20 text-safe-400">
                        {notif.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Right 1 Col: Resolution & Closure Action */}
        <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-6 self-start">
          <div>
            <h3 className="text-base font-bold text-white">{t('detail_card_resolution', 'Incident Resolution Action')}</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('detail_resolved_notice', 'Document resolution notes to formally close this security record.')}
            </p>
          </div>

          <form onSubmit={handleResolve} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {t('detail_notes_label', 'Post-Incident Notes / Findings')}
              </label>
              <textarea
                rows={4}
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder={t('detail_notes_placeholder', 'E.g. Verified false alarm; minor slip, user assisted by family.')}
                className="w-full px-3 py-2.5 bg-navy-950 border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <button
              type="submit"
              disabled={isResolving}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-safe-500 to-emerald-600 hover:from-safe-400 hover:to-emerald-500 text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{isResolving ? t('detail_btn_resolving', 'Updating...') : t('detail_btn_resolve', 'Mark Incident as Resolved')}</span>
            </button>
          </form>

          {incident.resolvedAt && (
            <div className="p-3 rounded-xl bg-navy-950 border border-white/5 text-[11px] font-mono text-slate-400">
              {t('detail_resolved_badge', 'Resolved')}: {new Date(incident.resolvedAt).toLocaleString()}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
