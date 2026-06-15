import React, { useEffect, useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { predictAPI } from '../../services/api';
import { Download, FileText, Eye, X, CheckCircle, AlertTriangle, Info, Activity } from 'lucide-react';
import toast from 'react-hot-toast';
import { generatePDFReport } from '../../utils/pdfGenerator';

const CLASS_BADGE = { CNV: 'badge-cnv', DME: 'badge-dme', DRUSEN: 'badge-drusen', NORMAL: 'badge-normal' };

const CLINICAL_NOTES = {
  CNV:    'Choroidal Neovascularization detected. Abnormal blood vessel growth beneath the retina. Urgent ophthalmological review is strongly recommended.',
  DME:    'Diabetic Macular Edema detected. Fluid accumulation in the macular region due to diabetic retinopathy. Consult a retinal specialist promptly.',
  DRUSEN: 'Drusen deposits detected — early indicator of Age-Related Macular Degeneration. Schedule regular follow-up eye exams.',
  NORMAL: 'No pathological changes detected. Continue routine annual eye check-ups.',
};

const CLASS_COLORS = {
  CNV:    { main: '#ef4444', bg: 'rgba(239,68,68,0.1)',    border: 'rgba(239,68,68,0.3)' },
  DME:    { main: '#f59e0b', bg: 'rgba(245,158,11,0.1)',   border: 'rgba(245,158,11,0.3)' },
  DRUSEN: { main: '#8b5cf6', bg: 'rgba(139,92,246,0.1)',   border: 'rgba(139,92,246,0.3)' },
  NORMAL: { main: '#22c55e', bg: 'rgba(34,197,94,0.1)',    border: 'rgba(34,197,94,0.3)' },
};

const CLASS_ICONS = {
  CNV:    <AlertTriangle size={22} />,
  DME:    <AlertTriangle size={22} />,
  DRUSEN: <Info size={22} />,
  NORMAL: <CheckCircle size={22} />,
};

export default function Reports() {
  const [data, setData]         = useState([]);
  const [loading, setLoading]   = useState(true);
  const [viewItem, setViewItem] = useState(null); // For view modal

  useEffect(() => {
    predictAPI.getHistory({ page_size: 50 })
      .then(({ data: res }) => setData(res.results || res))
      .catch(() => toast.error('Failed to load reports'))
      .finally(() => setLoading(false));
  }, []);

  const handleDownload = async (item) => {
    try {
      toast.loading('Generating clinical PDF report...', { id: 'dl' });
      generatePDFReport(item);
      toast.success('Report PDF downloaded!', { id: 'dl' });
    } catch (err) {
      console.error(err);
      toast.error('Download failed', { id: 'dl' });
    }
  };

  return (
    <DashboardLayout title="My Reports">

      {/* Header Banner */}
      <div style={{ marginBottom: 24 }}>
        <div style={{
          background: 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(59,130,246,0.1))',
          border: '1px solid rgba(139,92,246,0.2)', borderRadius: 14,
          padding: '20px 24px', display: 'flex', alignItems: 'center', gap: 16
        }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(139,92,246,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FileText size={24} color="#a78bfa" />
          </div>
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>Medical Diagnostic Reports</h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              View or download detailed AI diagnostic reports including scan classification, probability breakdown, and clinical notes.
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 60, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
      ) : data.length === 0 ? (
        <div className="glass-card" style={{ padding: '60px 24px', textAlign: 'center' }}>
          <FileText size={48} color="var(--text-muted)" style={{ margin: '0 auto 16px', display: 'block', opacity: 0.3 }} />
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>No reports yet. Upload a scan to get started.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {data.map((item) => {
            const badge  = CLASS_BADGE[item.predicted_class] || '';
            const colors = CLASS_COLORS[item.predicted_class] || CLASS_COLORS.NORMAL;
            return (
              <div key={item.id} className="glass-card glass-card-hover" style={{ padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 10,
                    background: colors.bg, border: `1px solid ${colors.border}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: colors.main
                  }}>
                    {CLASS_ICONS[item.predicted_class] || <FileText size={22} />}
                  </div>
                  <span className={`badge ${badge}`}>{item.predicted_class}</span>
                </div>

                <h4 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
                  Retinal Scan Report
                </h4>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                  📁 {item.original_filename || 'scan.jpg'}
                </p>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                  🕒 {new Date(item.created_at).toLocaleString()}
                </p>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
                  Confidence: <strong style={{ color: colors.main }}>{(item.confidence * 100).toFixed(1)}%</strong>
                </p>

                {/* Probability mini bars */}
                {item.probabilities && (
                  <div style={{ marginBottom: 14 }}>
                    {Object.entries(item.probabilities).map(([cls, prob]) => {
                      const c = CLASS_COLORS[cls] || CLASS_COLORS.NORMAL;
                      return (
                        <div key={cls} style={{ marginBottom: 5 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>{cls}</span>
                            <span style={{ fontSize: 10, color: c.main, fontWeight: 700 }}>{(prob * 100).toFixed(1)}%</span>
                          </div>
                          <div style={{ height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 2 }}>
                            <div style={{ height: '100%', width: `${prob * 100}%`, background: c.main, borderRadius: 2, transition: 'width 1s ease' }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => handleDownload(item)}
                    className="btn-primary"
                    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, padding: '9px 0' }}
                  >
                    <Download size={13} /> Download
                  </button>
                  <button
                    onClick={() => setViewItem(item)}
                    style={{
                      padding: '9px 14px', background: 'rgba(139,92,246,0.12)',
                      border: '1px solid rgba(139,92,246,0.3)', borderRadius: 8,
                      cursor: 'pointer', color: '#a78bfa',
                      display: 'flex', alignItems: 'center', gap: 5,
                      fontSize: 12, fontWeight: 600,
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(139,92,246,0.22)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(139,92,246,0.12)'}
                  >
                    <Eye size={13} /> View
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── View Report Modal ─────────────────────────────────────── */}
      {viewItem && (
        <ReportModal item={viewItem} onClose={() => setViewItem(null)} onDownload={handleDownload} />
      )}
    </DashboardLayout>
  );
}

/* ─── Full-screen Report Preview Modal ─────────────────────────── */
function ReportModal({ item, onClose, onDownload }) {
  const probs  = item.probabilities || {};
  const colors = CLASS_COLORS[item.predicted_class] || CLASS_COLORS.NORMAL;

  // Close on Escape key
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ zIndex: 200 }}
    >
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-glass)',
        borderRadius: 20,
        width: '90%', maxWidth: 680,
        maxHeight: '88vh',
        overflow: 'hidden',
        display: 'flex', flexDirection: 'column',
        boxShadow: '0 32px 80px rgba(0,0,0,0.6)',
        animation: 'fadeInUp 0.25s ease'
      }}>

        {/* Modal Header */}
        <div style={{
          padding: '20px 28px',
          borderBottom: '1px solid var(--border-glass)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'linear-gradient(135deg, rgba(139,92,246,0.1), rgba(59,130,246,0.06))'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 12,
              background: colors.bg, border: `1px solid ${colors.border}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: colors.main
            }}>
              <Activity size={22} />
            </div>
            <div>
              <h2 style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-primary)' }}>
                Diagnostic Report
              </h2>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                {item.original_filename || 'Retinal Scan'} · {new Date(item.created_at).toLocaleString()}
              </p>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: 8, padding: 8, cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex' }}>
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ overflowY: 'auto', flex: 1, padding: '24px 28px' }}>

          {/* Diagnosis Banner */}
          <div style={{
            padding: '18px 22px', borderRadius: 14,
            background: colors.bg, border: `1px solid ${colors.border}`,
            marginBottom: 24, display: 'flex', alignItems: 'center', gap: 16
          }}>
            <div style={{ color: colors.main }}>{CLASS_ICONS[item.predicted_class]}</div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: 11, color: colors.main, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 2 }}>
                AI Diagnosis
              </p>
              <p style={{ fontSize: 22, fontWeight: 900, color: colors.main }}>{item.predicted_class}</p>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                Confidence: <strong style={{ color: colors.main }}>{(item.confidence * 100).toFixed(1)}%</strong>
              </p>
            </div>
            <div style={{
              width: 72, height: 72,
              borderRadius: '50%',
              background: `conic-gradient(${colors.main} ${item.confidence * 360}deg, rgba(255,255,255,0.06) 0deg)`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 14, fontWeight: 800, color: colors.main,
              boxShadow: `0 0 16px ${colors.bg}`
            }}>
              {(item.confidence * 100).toFixed(0)}%
            </div>
          </div>

          {/* Probability Breakdown */}
          <div className="glass-card" style={{ padding: '18px 22px', marginBottom: 20 }}>
            <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Activity size={15} color="var(--accent-teal)" /> Class Probability Breakdown
            </h4>
            {['CNV', 'DME', 'DRUSEN', 'NORMAL'].map(cls => {
              const prob = probs[cls] || 0;
              const c = CLASS_COLORS[cls];
              return (
                <div key={cls} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>{cls}</span>
                    <span style={{ fontSize: 13, color: c.main, fontWeight: 700 }}>{(prob * 100).toFixed(2)}%</span>
                  </div>
                  <div style={{ height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 4 }}>
                    <div style={{
                      height: '100%', width: `${prob * 100}%`,
                      background: `linear-gradient(90deg, ${c.main}cc, ${c.main})`,
                      borderRadius: 4, transition: 'width 1s ease',
                      boxShadow: `0 0 6px ${c.main}44`
                    }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Clinical Note */}
          <div className="glass-card" style={{ padding: '18px 22px', marginBottom: 20, border: `1px solid ${colors.border}` }}>
            <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileText size={15} color={colors.main} /> Clinical Note
            </h4>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
              {CLINICAL_NOTES[item.predicted_class]}
            </p>
          </div>

          {/* Disclaimer */}
          <div style={{
            padding: '12px 16px', borderRadius: 10,
            background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)',
            fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.6
          }}>
            ⚠️ <strong>Disclaimer:</strong> This AI report is for clinical decision support only.
            Always consult a qualified ophthalmologist for medical diagnosis.
          </div>
        </div>

        {/* Modal Footer */}
        <div style={{
          padding: '16px 28px',
          borderTop: '1px solid var(--border-glass)',
          display: 'flex', gap: 10, justifyContent: 'flex-end',
          background: 'rgba(255,255,255,0.01)'
        }}>
          <button onClick={onClose} className="btn-secondary" style={{ padding: '10px 22px', fontSize: 13 }}>
            Close
          </button>
          <button onClick={() => onDownload(item)} className="btn-primary" style={{ padding: '10px 22px', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Download size={14} /> Download Report
          </button>
        </div>
      </div>
    </div>
  );
}
