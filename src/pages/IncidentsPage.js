import React, { useState, useEffect } from 'react';
import {
  History,
  Search,
  Filter,
  Download,
  Flame,
  Mic,
  AlertTriangle,
  Smartphone,
  MapPin,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { dbService } from '../services/dbService.js';
import { formatIncidentDateTime } from '../utils/incidentFormatter.js';

export function IncidentsPage() {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  useEffect(() => {
    async function fetchHistory() {
      if (!currentUser?.uid) {
        setIncidents([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const data = await dbService.getIncidents(currentUser.uid);
        setIncidents(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchHistory();
  }, [currentUser?.uid]);

  // Filter incidents
  const filteredIncidents = incidents.filter(inc => {
    if (selectedType !== 'ALL' && inc.type !== selectedType) return false;
    if (selectedStatus !== 'ALL' && inc.status !== selectedStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = (inc.id || '').toLowerCase().includes(q);
      const matchSource = (inc.source || '').toLowerCase().includes(q);
      if (!matchId && !matchSource) return false;
    }
    return true;
  });

  // Paginate
  const totalPages = Math.ceil(filteredIncidents.length / itemsPerPage) || 1;
  const paginatedItems = filteredIncidents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // CSV Export
  const handleExportCSV = () => {
    if (filteredIncidents.length === 0) return;

    const headers = ['Incident ID', 'Type', 'Status', 'Source', 'Confidence', 'Created At (DD/MM/YYYY)', 'Notification Summary'];
    const rows = filteredIncidents.map(inc => [
      inc.id,
      inc.type,
      inc.status,
      `"${inc.source || ''}"`,
      inc.confidence || 'N/A',
      `"${formatIncidentDateTime(inc.createdAt || inc.timestamp)}"`,
      `"${inc.notificationSummary || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `safepulse_incidents_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header & Export */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            {t('history_title')}
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            {t('history_subtitle')}
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          disabled={filteredIncidents.length === 0}
          className="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 border border-white/10 text-cyan-glow text-xs font-semibold flex items-center space-x-2 transition-all self-start md:self-auto disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          <span>{t('history_export_btn', 'Export Records (CSV)')}</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="p-4 rounded-2xl bg-navy-900/60 border border-white/10 glass-panel flex flex-col md:flex-row md:items-center justify-between gap-4">
        
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder={t('history_search_placeholder', 'Search by ID or detection source...')}
            className="w-full pl-9 pr-4 py-2 bg-navy-950 border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        {/* Dropdowns */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-400">{t('history_col_type', 'Type')}:</span>
            <select
              value={selectedType}
              onChange={(e) => { setSelectedType(e.target.value); setCurrentPage(1); }}
              className="px-3 py-1.5 bg-navy-950 border border-white/10 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">{t('history_filter_all', 'All Types')}</option>
              <option value="FALL">{t('fall_title', 'Fall Detection')}</option>
              <option value="VOICE_DISTRESS">{t('voice_title', 'Voice Distress')}</option>
              <option value="MANUAL_SOS">{t('dash_test_trigger_title', 'Manual SOS')}</option>
              <option value="LOST_PHONE">{t('nav_lost_phone', 'Lost Phone')}</option>
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-400">{t('common_status', 'Status')}:</span>
            <select
              value={selectedStatus}
              onChange={(e) => { setSelectedStatus(e.target.value); setCurrentPage(1); }}
              className="px-3 py-1.5 bg-navy-950 border border-white/10 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">{t('history_filter_all', 'All Statuses')}</option>
              <option value="RESOLVED">{t('history_filter_resolved', 'Resolved')}</option>
              <option value="CANCELLED">{t('history_filter_cancelled', 'Cancelled')}</option>
              <option value="NOTIFIED">{t('history_filter_dispatched', 'Notified')}</option>
              <option value="CONFIRMED">{t('common_confirm', 'Confirmed')}</option>
              <option value="FAILED">{t('common_error', 'Failed')}</option>
            </select>
          </div>
        </div>

      </div>

      {/* Incidents Table */}
      <div className="rounded-3xl bg-navy-900/60 border border-white/10 glass-panel overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-navy-950/80 border-b border-white/10 text-slate-400 uppercase font-mono text-[10px] tracking-wider">
              <tr>
                <th className="py-3.5 px-4">{t('history_col_id', 'Incident ID')}</th>
                <th className="py-3.5 px-4">{t('history_col_type', 'Type')}</th>
                <th className="py-3.5 px-4">{t('detail_label_source', 'Source')}</th>
                <th className="py-3.5 px-4">{t('history_col_date', 'Timestamp')}</th>
                <th className="py-3.5 px-4">{t('nav_location', 'GPS Fix')}</th>
                <th className="py-3.5 px-4">{t('common_status', 'Status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {loading ? (
                <tr>
                  <td colSpan="6" className="text-center py-12 text-slate-400 font-mono">
                    {t('common_loading', 'Loading audit records...')}
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-12 text-slate-400">
                    {t('history_no_incidents', 'No matching incidents found for the selected filter criteria.')}
                  </td>
                </tr>
              ) : (
                paginatedItems.map((inc) => (
                  <tr key={inc.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-cyan-glow">
                      {inc.id}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center space-x-2">
                        {inc.type === 'FALL' ? <Flame className="w-3.5 h-3.5 text-emergency-400" /> :
                         inc.type === 'VOICE_DISTRESS' ? <Mic className="w-3.5 h-3.5 text-electric-400" /> :
                         inc.type === 'LOST_PHONE' ? <Smartphone className="w-3.5 h-3.5 text-cyan-glow" /> :
                         <AlertTriangle className="w-3.5 h-3.5 text-warning-400" />}
                        <span className="font-semibold">{inc.type}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 truncate max-w-[180px]">
                      {inc.source}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]">
                      {formatIncidentDateTime(inc.createdAt || inc.timestamp)}
                    </td>
                    <td className="py-3.5 px-4">
                      {inc.location ? (
                        <span className="inline-flex items-center space-x-1 text-cyan-glow font-mono text-[11px]">
                          <MapPin className="w-3 h-3" />
                          <span>{t('common_active', 'Yes')}</span>
                        </span>
                      ) : (
                        <span className="text-slate-500 font-mono text-[11px]">{t('common_inactive', 'None')}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        inc.status === 'RESOLVED' ? 'bg-safe-500/20 text-safe-400' :
                        inc.status === 'CANCELLED' ? 'bg-navy-800 text-slate-400' :
                        inc.status === 'NOTIFIED' ? 'bg-electric-500/20 text-cyan-glow' :
                        'bg-emergency-500/20 text-emergency-400 animate-pulse'
                      }`}>
                        {inc.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="p-4 bg-navy-950/60 border-t border-white/5 flex items-center justify-between text-xs text-slate-400">
            <div>
              {((currentPage - 1) * itemsPerPage) + 1} - {Math.min(currentPage * itemsPerPage, filteredIncidents.length)} / {filteredIncidents.length}
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg bg-navy-900 border border-white/10 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-mono text-white">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg bg-navy-900 border border-white/10 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
