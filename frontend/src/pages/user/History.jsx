import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { predictAPI } from '../../services/api';
import { Search, Filter, Download, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { generatePDFReport } from '../../utils/pdfGenerator';

const CLASS_BADGE = { CNV: 'badge-cnv', DME: 'badge-dme', DRUSEN: 'badge-drusen', NORMAL: 'badge-normal' };

function generateReport(item) {
  try {
    generatePDFReport(item);
  } catch (err) {
    console.error(err);
    toast.error('Failed to generate PDF report');
  }
}

export default function History() {
  const [data, setData]     = useState([]);
  const [total, setTotal]   = useState(0);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [page, setPage]     = useState(1);
  const [loading, setLoading] = useState(true);
  const PAGE_SIZE = 10;

  const load = useCallback(() => {
    setLoading(true);
    predictAPI.getHistory({ page, pageSize: PAGE_SIZE, classFilter: filter, search })
      .then(({ data: res }) => { setData(res.results || []); setTotal(res.count || 0); })
      .catch(() => toast.error('Failed to load history'))
      .finally(() => setLoading(false));
  }, [page, filter, search]);

  useEffect(() => { load(); }, [load]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <DashboardLayout title="Prediction History">
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        {/* Toolbar */}
        <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--border-glass)', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
            <input placeholder="Search by filename..." value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: 8, padding: '8px 12px 8px 32px', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }} />
          </div>
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            <Filter size={14} color="var(--text-muted)" />
            {['ALL', 'CNV', 'DME', 'DRUSEN', 'NORMAL'].map(cls => (
              <button key={cls} onClick={() => { setFilter(cls); setPage(1); }}
                style={{ padding: '6px 12px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, background: filter === cls ? 'var(--accent-teal)' : 'rgba(255,255,255,0.06)', color: filter === cls ? 'white' : 'var(--text-muted)', transition: 'all 0.2s' }}>
                {cls}
              </button>
            ))}
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{total} records</span>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ padding: 48, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : data.length === 0 ? (
          <div style={{ padding: '56px 22px', textAlign: 'center' }}>
            <Eye size={44} color="var(--text-muted)" style={{ margin: '0 auto 14px', display: 'block', opacity: 0.3 }} />
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>No predictions found.</p>
            <Link to="/predict" className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 16, textDecoration: 'none', fontSize: 14 }}>
              Upload your first scan
            </Link>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr><th>#</th><th>Date & Time</th><th>File</th><th>Diagnosis</th><th>Confidence</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {data.map((item, idx) => (
                  <tr key={item.id}>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{(page - 1) * PAGE_SIZE + idx + 1}</td>
                    <td style={{ fontSize: 12 }}>
                      <div>{new Date(item.created_at).toLocaleDateString()}</div>
                      <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>{new Date(item.created_at).toLocaleTimeString()}</div>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.original_filename}</td>
                    <td><span className={`badge ${CLASS_BADGE[item.predicted_class] || ''}`}>{item.predicted_class}</span></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <div className="confidence-bar-track" style={{ width: 60 }}>
                          <div className="confidence-bar-fill" style={{ width: `${(item.confidence * 100).toFixed(0)}%` }} />
                        </div>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{(item.confidence * 100).toFixed(1)}%</span>
                      </div>
                    </td>
                    <td>
                      <button onClick={() => { generateReport(item); toast.success('Report downloaded!'); }}
                        style={{ padding: '5px 10px', background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 6, color: '#a78bfa', fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Download size={12} /> Report
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ padding: '12px 22px', borderTop: '1px solid var(--border-glass)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {Math.min((page - 1) * PAGE_SIZE + 1, total)}–{Math.min(page * PAGE_SIZE, total)} of {total}
            </span>
            <div style={{ display: 'flex', gap: 5 }}>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                style={{ padding: '5px 9px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-glass)', borderRadius: 6, cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', opacity: page === 1 ? 0.4 : 1 }}>
                <ChevronLeft size={14} />
              </button>
              {[...Array(Math.min(totalPages, 5))].map((_, i) => (
                <button key={i + 1} onClick={() => setPage(i + 1)}
                  style={{ padding: '5px 11px', background: page === i + 1 ? 'var(--accent-teal)' : 'rgba(255,255,255,0.06)', border: page === i + 1 ? 'none' : '1px solid var(--border-glass)', borderRadius: 6, cursor: 'pointer', color: page === i + 1 ? 'white' : 'var(--text-secondary)', fontSize: 12, fontWeight: page === i + 1 ? 600 : 400 }}>
                  {i + 1}
                </button>
              ))}
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                style={{ padding: '5px 9px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-glass)', borderRadius: 6, cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', opacity: page === totalPages ? 0.4 : 1 }}>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
