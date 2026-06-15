import React, { useEffect, useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import Reveal from '../../components/Reveal';
import { useAuth } from '../../contexts/AuthContext';
import { predictAPI } from '../../services/api';
import { Link } from 'react-router-dom';
import { Upload, Eye, TrendingUp, FileText, Clock, Activity, ChevronRight, Zap } from 'lucide-react';

const DISEASE_CONFIG = {
  CNV:    { color: '#f87171', badge: 'badge-cnv'    },
  DME:    { color: '#fbbf24', badge: 'badge-dme'    },
  DRUSEN: { color: '#a78bfa', badge: 'badge-drusen' },
  NORMAL: { color: '#4ade80', badge: 'badge-normal' },
};

function StatCard({ icon: Icon, label, value, color, sub }) {
  return (
    <div className="stat-card glass-card-hover" style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
      <div style={{ width: 48, height: 48, borderRadius: 12, background: `${color}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={22} color={color} />
      </div>
      <div>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
        <p style={{ fontSize: 30, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2, marginTop: 2 }}>{value}</p>
        {sub && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>{sub}</p>}
      </div>
    </div>
  );
}

export default function UserDashboard() {
  const { user } = useAuth();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    predictAPI.getHistory({ pageSize: 50 })
      .then(({ data }) => setHistory(data.results || []))
      .catch(() => setHistory([]))
      .finally(() => setLoading(false));
  }, [user]);

  const total        = history.length;
  const lastScan     = history[0];
  const diseaseCount = history.reduce((acc, h) => { acc[h.predicted_class] = (acc[h.predicted_class] || 0) + 1; return acc; }, {});
  const thisMonth    = history.filter(h => new Date(h.created_at) > new Date(Date.now() - 30 * 86400000)).length;

  return (
    <DashboardLayout title="Dashboard">
      {/* Welcome banner with 3D eye accent */}
      <section className="dashboard-banner glass-card" style={{ overflow: 'hidden', position: 'relative', marginBottom: 24 }}>
        <div style={{ flex: 1, minWidth: 0, position: 'relative', zIndex: 2 }}>
          <h2 style={{ fontSize: 'clamp(20px, 2.6vw, 26px)', fontWeight: 800, color: 'var(--text-primary)' }}>
            Welcome back, <span className="gradient-text-pink">{user?.username}</span>
          </h2>
          <p style={{ color: 'var(--text-muted)', marginTop: 6, fontSize: 14, maxWidth: 460, lineHeight: 1.6 }}>
            AI-powered retinal disease detection · Results in under 2 seconds. Here's a snapshot of your scan activity.
          </p>
          <Link to="/predict" className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, textDecoration: 'none', fontSize: 14, marginTop: 18 }}>
            <Upload size={15} /> New Scan
          </Link>
        </div>
      </section>

      {/* Stats */}
      <Reveal>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px,1fr))', gap: 14, marginBottom: 24 }}>
          <StatCard icon={Eye}        label="Total Scans"    value={loading ? '...' : total}               color="#14b8a6" sub="All time" />
          <StatCard icon={Activity}   label="This Month"     value={loading ? '...' : thisMonth}           color="#3b82f6" sub="Last 30 days" />
          <StatCard icon={TrendingUp} label="Normal Results" value={loading ? '...' : (diseaseCount.NORMAL || 0)} color="#22c55e" sub="Healthy scans" />
          <StatCard icon={FileText}   label="Reports Ready"  value={loading ? '...' : total}               color="#8b5cf6" sub="Download anytime" />
        </div>
      </Reveal>

      <Reveal>
        <div className="dashboard-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 18, alignItems: 'start' }}>
          {/* Recent predictions */}
          <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--border-glass)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Recent Predictions</h3>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Your latest retinal analysis results</p>
              </div>
              <Link to="/history" style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: 'var(--accent-teal)', textDecoration: 'none', fontWeight: 600 }}>
                View All <ChevronRight size={14} />
              </Link>
            </div>

            {loading ? (
              <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
            ) : history.length === 0 ? (
              <div style={{ padding: '52px 22px', textAlign: 'center' }}>
                <Eye size={44} color="var(--text-muted)" style={{ margin: '0 auto 14px', display: 'block', opacity: 0.3 }} />
                <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 16 }}>No scans yet. Start with your first OCT scan.</p>
                <Link to="/predict" className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, textDecoration: 'none', fontSize: 14 }}>
                  <Zap size={14} /> Run First Analysis
                </Link>
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr><th>Date</th><th>File</th><th>Diagnosis</th><th>Confidence</th><th></th></tr>
                </thead>
                <tbody>
                  {history.slice(0, 6).map(h => {
                    const cfg = DISEASE_CONFIG[h.predicted_class] || DISEASE_CONFIG.NORMAL;
                    return (
                      <tr key={h.id}>
                        <td style={{ fontSize: 12 }}>{new Date(h.created_at).toLocaleDateString()}</td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.original_filename}</td>
                        <td><span className={`badge ${cfg.badge}`}>{h.predicted_class}</span></td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <div className="confidence-bar-track" style={{ width: 55 }}>
                              <div className="confidence-bar-fill" style={{ width: `${(h.confidence * 100).toFixed(0)}%` }} />
                            </div>
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{(h.confidence * 100).toFixed(1)}%</span>
                          </div>
                        </td>
                        <td><Link to="/history" style={{ color: 'var(--accent-teal)', fontSize: 12, textDecoration: 'none', fontWeight: 600 }}>View →</Link></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Right column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="glass-card" style={{ padding: 18 }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>Quick Actions</h3>
              {[
                { to: '/predict', icon: Upload,   label: 'Upload New Scan',  color: '#14b8a6' },
                { to: '/history', icon: Clock,    label: 'View History',     color: '#3b82f6' },
                { to: '/reports', icon: FileText, label: 'Download Reports', color: '#8b5cf6' },
              ].map(({ to, icon: Icon, label, color }) => (
                <Link key={to} to={to} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--border-glass)', textDecoration: 'none', color: 'var(--text-secondary)', fontSize: 13, fontWeight: 500, transition: 'color 0.2s' }}
                  onMouseEnter={e => e.currentTarget.style.color = color}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}>
                  <div style={{ width: 30, height: 30, borderRadius: 7, background: `${color}22`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon size={14} color={color} />
                  </div>
                  {label}
                  <ChevronRight size={13} style={{ marginLeft: 'auto', opacity: 0.4 }} />
                </Link>
              ))}
            </div>

            {lastScan && (() => {
              const cfg = DISEASE_CONFIG[lastScan.predicted_class] || DISEASE_CONFIG.NORMAL;
              return (
                <div className="glass-card" style={{ padding: 18 }}>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>Last Scan Result</h3>
                  <div style={{ textAlign: 'center', padding: '10px 0' }}>
                    <div style={{ fontSize: 34, fontWeight: 900, color: cfg.color, marginBottom: 4 }}>{lastScan.predicted_class}</div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
                      {(lastScan.confidence * 100).toFixed(1)}%
                      <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 400, marginLeft: 4 }}>confidence</span>
                    </div>
                    <div className="confidence-bar-track" style={{ height: 5, marginBottom: 10 }}>
                      <div className="confidence-bar-fill" style={{ width: `${(lastScan.confidence * 100).toFixed(0)}%`, background: cfg.color }} />
                    </div>
                    <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{new Date(lastScan.created_at).toLocaleString()}</p>
                  </div>
                </div>
              );
            })()}

            <div className="glass-card" style={{ padding: 18 }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>Detectable Conditions</h3>
              {Object.entries(DISEASE_CONFIG).map(([key, cfg]) => (
                <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <span className={`badge ${cfg.badge}`}>{key}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{diseaseCount[key] || 0} detected</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Reveal>
    </DashboardLayout>
  );
}
