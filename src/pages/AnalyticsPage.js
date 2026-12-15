import React, { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';
import {
  BarChart2,
  TrendingUp,
  ShieldCheck,
  AlertTriangle,
  Flame,
  Mic,
  PieChart as PieIcon,
  Activity
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { dbService } from '../services/dbService.js';

export function AnalyticsPage() {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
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
    loadData();
  }, [currentUser?.uid]);

  // Compute Aggregations
  // 1. By Type
  const typeCounts = {
    FALL: 0,
    VOICE_DISTRESS: 0,
    MANUAL_SOS: 0,
    LOST_PHONE: 0
  };

  // 2. By Status (Resolution vs Cancellation)
  let resolvedCount = 0;
  let cancelledCount = 0;
  let activeOrConfirmedCount = 0;

  // 3. Notification delivery count
  let deliveredNotifs = 0;
  let failedNotifs = 0;

  incidents.forEach(inc => {
    if (typeCounts[inc.type] !== undefined) {
      typeCounts[inc.type]++;
    } else {
      typeCounts[inc.type] = 1;
    }

    if (inc.status === 'RESOLVED') resolvedCount++;
    else if (inc.status === 'CANCELLED') cancelledCount++;
    else activeOrConfirmedCount++;

    if (inc.notifications && Array.isArray(inc.notifications)) {
      inc.notifications.forEach(n => {
        if (n.status === 'DELIVERED' || n.status === 'SENT') deliveredNotifs++;
        else failedNotifs++;
      });
    }
  });

  const typeData = [
    { name: t('fall_title', 'Fall Detection'), value: typeCounts.FALL || 0, color: '#EF4444' },
    { name: t('voice_title', 'Voice Distress'), value: typeCounts.VOICE_DISTRESS || 0, color: '#3B82F6' },
    { name: t('dash_test_trigger_title', 'Manual SOS'), value: typeCounts.MANUAL_SOS || 0, color: '#F59E0B' },
    { name: t('nav_lost_phone', 'Lost Phone'), value: typeCounts.LOST_PHONE || 0, color: '#00F0FF' }
  ].filter(d => d.value > 0);

  const statusData = [
    { name: t('history_filter_resolved', 'Resolved'), count: resolvedCount, fill: '#10B981' },
    { name: t('history_filter_cancelled', 'Cancelled'), count: cancelledCount, fill: '#64748B' },
    { name: t('history_filter_dispatched', 'Active / Notified'), count: activeOrConfirmedCount, fill: '#EF4444' }
  ];

  // Time Series (group by date)
  const timelineMap = {};
  incidents.forEach(inc => {
    let d = new Date(inc.createdAt || inc.timestamp);
    if (isNaN(d.getTime())) d = new Date();
    const dateKey = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    timelineMap[dateKey] = (timelineMap[dateKey] || 0) + 1;
  });

  const timelineData = Object.keys(timelineMap).map(key => ({
    date: key,
    incidents: timelineMap[key]
  }));

  const totalIncidents = incidents.length;
  const resolutionRate = totalIncidents > 0 ? Math.round(((resolvedCount + cancelledCount) / totalIncidents) * 100) : 100;

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
          {t('analytics_title')}
        </h1>
        <p className="text-slate-400 text-xs sm:text-sm mt-1">
          {t('analytics_subtitle')}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-navy-900/60 border border-white/10 glass-panel">
          <span className="text-xs text-slate-400 font-semibold">{t('analytics_total_events', 'Total Alerts')}</span>
          <div className="text-2xl font-mono font-bold text-white mt-1">{totalIncidents}</div>
          <div className="text-[11px] text-slate-400 mt-1">{t('history_title', 'Recorded events')}</div>
        </div>

        <div className="p-5 rounded-2xl bg-navy-900/60 border border-white/10 glass-panel">
          <span className="text-xs text-slate-400 font-semibold">{t('analytics_avg_response', 'Safety Rate')}</span>
          <div className="text-2xl font-mono font-bold text-safe-400 mt-1">{resolutionRate}%</div>
          <div className="text-[11px] text-slate-400 mt-1">{t('analytics_avg_time_desc', 'Safely cleared or closed')}</div>
        </div>

        <div className="p-5 rounded-2xl bg-navy-900/60 border border-white/10 glass-panel">
          <span className="text-xs text-slate-400 font-semibold">{t('history_filter_cancelled', 'Cancelled Alerts')}</span>
          <div className="text-2xl font-mono font-bold text-slate-200 mt-1">{cancelledCount}</div>
          <div className="text-[11px] text-slate-400 mt-1">{t('history_cancelled_badge', 'False alarms avoided')}</div>
        </div>

        <div className="p-5 rounded-2xl bg-navy-900/60 border border-white/10 glass-panel">
          <span className="text-xs text-slate-400 font-semibold">{t('analytics_guardians_ready', 'Notifications Sent')}</span>
          <div className="text-2xl font-mono font-bold text-cyan-glow mt-1">{deliveredNotifs}</div>
          <div className="text-[11px] text-slate-400 mt-1">{t('analytics_readiness_desc', 'SMS and calls delivered')}</div>
        </div>
      </div>

      {/* Charts Grid */}
      {loading ? (
        <div className="py-20 text-center text-slate-400 font-mono text-xs">
          {t('common_loading', 'Loading safety summary...')}
        </div>
      ) : totalIncidents === 0 ? (
        <div className="py-20 text-center rounded-3xl bg-navy-900/40 border border-white/5 p-8">
          <ShieldCheck className="w-12 h-12 mx-auto text-safe-400 mb-2" />
          <h3 className="text-base font-bold text-white">{t('history_no_incidents', 'No Alerts Recorded Yet')}</h3>
          <p className="text-slate-400 text-xs mt-1">
            {t('analytics_readiness_desc', 'Charts will appear here once emergency events, falls, or voice keywords are recorded.')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Chart 1: Incidents by Type */}
          <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">{t('analytics_chart_sensor', 'Incidents by Anomaly Type')}</h3>
              <PieIcon className="w-4 h-4 text-cyan-glow" />
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={typeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {typeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0B0F19', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '0.75rem', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Resolution vs Cancellation */}
          <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">{t('analytics_chart_timeline', 'Resolution & Cancellation Outcomes')}</h3>
              <BarChart2 className="w-4 h-4 text-electric-400" />
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData}>
                  <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0B0F19', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '0.75rem', fontSize: '12px' }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {statusData.map((entry, idx) => (
                      <Cell key={`bar-${idx}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 3: Incident Timeline Stream */}
          <div className="lg:col-span-2 p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">{t('analytics_chart_timeline', 'Incident Timeline Frequency')}</h3>
              <TrendingUp className="w-4 h-4 text-safe-400" />
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timelineData}>
                  <defs>
                    <linearGradient id="colorIncidents" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00F0FF" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#00F0FF" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0B0F19', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '0.75rem', fontSize: '12px' }}
                  />
                  <Area type="monotone" dataKey="incidents" stroke="#00F0FF" fillOpacity={1} fill="url(#colorIncidents)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
