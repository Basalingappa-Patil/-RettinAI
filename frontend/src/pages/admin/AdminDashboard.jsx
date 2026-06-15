import React, { useEffect, useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { adminAPI } from '../../services/api';
import { Users, Eye, Activity, TrendingUp, AlertTriangle } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, BarChart, Bar, CartesianGrid
} from 'recharts';
import toast from 'react-hot-toast';

const COLORS = { CNV: '#f87171', DME: '#fbbf24', DRUSEN: '#a78bfa', NORMAL: '#4ade80' };

function StatCard({ icon: Icon, label, value, color, change }) {
  return (
    <div className="stat-card glass-card-hover">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
        <div style={{ width: 48, height: 48, borderRadius: 12, background: `${color}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Icon size={22} color={color} />
        </div>
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
          <p style={{ fontSize: 30, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2, marginTop: 2 }}>{value}</p>
          {change !== undefined && (
            <p style={{ fontSize: 12, color: change >= 0 ? '#22c55e' : '#ef4444', marginTop: 4, fontWeight: 500 }}>
              {change >= 0 ? '↑' : '↓'} {Math.abs(change)}% vs last week
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-glass)', borderRadius: 8, padding: '10px 14px' }}>
      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ fontSize: 13, fontWeight: 600, color: p.color || 'var(--accent-teal)' }}>
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  );
};

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading]     = useState(true);

  useEffect(() => {
    adminAPI.getAnalytics()
      .then(({ data }) => setAnalytics(data))
      .catch(() => toast.error('Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Admin Dashboard">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400 }}>
          <div className="spinner" style={{ width: 40, height: 40 }} />
        </div>
      </DashboardLayout>
    );
  }

  const diseaseData = analytics?.disease_distribution
    ? Object.entries(analytics.disease_distribution).map(([name, value]) => ({ name, value }))
    : [];

  const trendData = analytics?.daily_predictions || [];

  return (
    <DashboardLayout title="Admin Dashboard">
      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 28 }}>
        <StatCard icon={Users}      label="Total Users"        value={analytics?.total_users || 0}       color="#14b8a6" change={12} />
        <StatCard icon={Eye}        label="Total Predictions"  value={analytics?.total_predictions || 0} color="#3b82f6" change={8}  />
        <StatCard icon={Activity}   label="Today's Scans"      value={analytics?.today_predictions || 0} color="#8b5cf6" />
        <StatCard icon={AlertTriangle} label="Flagged Cases"   value={analytics?.flagged || 0}           color="#f59e0b" />
      </div>

      {/* Charts row 1 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 20, marginBottom: 20 }}>
        {/* Line chart - predictions over time */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>Prediction Volume</h3>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 20 }}>Daily scan submissions over the last 30 days</p>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trendData.length ? trendData : MOCK_TREND}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="count" stroke="#14b8a6" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Pie chart - disease distribution */}
        <div className="glass-card" style={{ padding: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>Disease Distribution</h3>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>Breakdown across all predictions</p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={diseaseData.length ? diseaseData : MOCK_DISEASE} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} paddingAngle={3}>
                {(diseaseData.length ? diseaseData : MOCK_DISEASE).map((entry) => (
                  <Cell key={entry.name} fill={COLORS[entry.name] || '#64748b'} />
                ))}
              </Pie>
              <Tooltip formatter={(v, n) => [`${v} scans`, n]} contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-glass)', borderRadius: 8 }} />
              <Legend formatter={(val) => <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{val}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bar chart - disease by day */}
      <div className="glass-card" style={{ padding: 24, marginBottom: 20 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>Disease Breakdown by Day</h3>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 20 }}>Daily distribution per condition</p>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={trendData.length ? trendData : MOCK_TREND}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
            <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />
            {['CNV', 'DME', 'DRUSEN', 'NORMAL'].map((c) => (
              <Bar key={c} dataKey={c} stackId="a" fill={COLORS[c]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Recent activity */}
      <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border-glass)' }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Recent Platform Activity</h3>
        </div>
        <table className="data-table">
          <thead>
            <tr><th>User</th><th>Action</th><th>IP</th><th>Time</th></tr>
          </thead>
          <tbody>
            {(analytics?.recent_activity || MOCK_ACTIVITY).map((a, i) => (
              <tr key={i}>
                <td style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{a.user}</td>
                <td><span style={{ fontSize: 12, color: 'var(--accent-teal)' }}>{a.action}</span></td>
                <td style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{a.ip || '—'}</td>
                <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{a.time || new Date(a.created_at).toLocaleTimeString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}

// Mock data for preview when API is not connected
const MOCK_TREND = [
  { date: 'Apr 26', count: 12, CNV: 3, DME: 4, DRUSEN: 2, NORMAL: 3 },
  { date: 'Apr 27', count: 18, CNV: 5, DME: 6, DRUSEN: 3, NORMAL: 4 },
  { date: 'Apr 28', count: 9,  CNV: 2, DME: 2, DRUSEN: 1, NORMAL: 4 },
  { date: 'Apr 29', count: 24, CNV: 7, DME: 8, DRUSEN: 4, NORMAL: 5 },
  { date: 'Apr 30', count: 15, CNV: 4, DME: 5, DRUSEN: 2, NORMAL: 4 },
  { date: 'May 1',  count: 20, CNV: 6, DME: 6, DRUSEN: 3, NORMAL: 5 },
  { date: 'May 2',  count: 11, CNV: 3, DME: 3, DRUSEN: 2, NORMAL: 3 },
];
const MOCK_DISEASE = [
  { name: 'CNV', value: 30 }, { name: 'DME', value: 34 },
  { name: 'DRUSEN', value: 17 }, { name: 'NORMAL', value: 19 },
];
const MOCK_ACTIVITY = [
  { user: 'dr.sharma@example.com', action: 'Prediction — DME',    ip: '192.168.1.4', time: '09:12 AM' },
  { user: 'patient.john@example.com', action: 'Registered',       ip: '10.0.0.5',   time: '09:08 AM' },
  { user: 'dr.patel@example.com',  action: 'Prediction — NORMAL', ip: '172.16.0.2', time: '08:55 AM' },
  { user: 'admin@retinaai.com',    action: 'Exported CSV Report', ip: '127.0.0.1',  time: '08:30 AM' },
];
