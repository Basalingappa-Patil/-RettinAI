import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { adminAPI } from '../../services/api';
import { Search, Download } from 'lucide-react';
import toast from 'react-hot-toast';

const CLASS_BADGE = { CNV: 'badge-cnv', DME: 'badge-dme', DRUSEN: 'badge-drusen', NORMAL: 'badge-normal' };

export default function AdminScans() {
  const [data, setData]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState('');
  const [filter, setFilter]   = useState('ALL');
  const [page, setPage]       = useState(1);
  const [total, setTotal]     = useState(0);
  const PAGE_SIZE = 15;

  const fetchScans = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: PAGE_SIZE };
      if (filter !== 'ALL') params.predicted_class = filter;
      if (search) params.search = search;
      const { data: res } = await adminAPI.getAllPredictions(params);
      setData(res.results || res);
      setTotal(res.count || (res.results || res).length);
    } catch { toast.error('Failed to load predictions'); }
    finally { setLoading(false); }
  }, [page, filter, search]);

  useEffect(() => { fetchScans(); }, [fetchScans]);

  const exportCSV = async () => {
    try {
      const { data: blob } = await adminAPI.exportCSV();
      const url = URL.createObjectURL(new Blob([blob], { type: 'text/csv' }));
      const a = document.createElement('a'); a.href = url; a.download = `retinaai_export_${Date.now()}.csv`; a.click();
      toast.success('Export downloaded!');
    } catch { toast.error('Export failed'); }
  };

  return (
    <DashboardLayout title="All Predictions">
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        {/* Toolbar */}
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-glass)', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input placeholder="Search by user or date..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: 8, padding: '9px 12px 9px 34px', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }} />
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {['ALL', 'CNV', 'DME', 'DRUSEN', 'NORMAL'].map((c) => (
              <button key={c} onClick={() => { setFilter(c); setPage(1); }}
                style={{ padding: '6px 12px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, background: filter === c ? 'var(--accent-teal)' : 'rgba(255,255,255,0.06)', color: filter === c ? 'white' : 'var(--text-muted)', transition: 'all 0.2s' }}>
                {c}
              </button>
            ))}
          </div>
          <button onClick={exportCSV} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '8px 16px' }}>
            <Download size={14} /> Export CSV
          </button>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{total} total</span>
        </div>

        {loading ? (
          <div style={{ padding: 48, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr><th>#</th><th>User</th><th>Diagnosis</th><th>Confidence</th><th>Date</th></tr>
              </thead>
              <tbody>
                {data.map((item, idx) => (
                  <tr key={item.id}>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{(page - 1) * PAGE_SIZE + idx + 1}</td>
                    <td>
                      <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{item.user_username}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.user_email}</div>
                    </td>
                    <td><span className={`badge ${CLASS_BADGE[item.predicted_class] || ''}`}>{item.predicted_class}</span></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="confidence-bar-track" style={{ width: 70 }}>
                          <div className="confidence-bar-fill" style={{ width: `${(item.confidence * 100).toFixed(0)}%` }} />
                        </div>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{(item.confidence * 100).toFixed(1)}%</span>
                      </div>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {new Date(item.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.length === 0 && (
              <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>No predictions found.</div>
            )}
          </div>
        )}

        {/* Pagination */}
        {Math.ceil(total / PAGE_SIZE) > 1 && (
          <div style={{ padding: '14px 24px', borderTop: '1px solid var(--border-glass)', display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
            {[...Array(Math.min(Math.ceil(total / PAGE_SIZE), 5))].map((_, i) => (
              <button key={i+1} onClick={() => setPage(i+1)}
                style={{ padding: '6px 12px', background: page === i+1 ? 'var(--accent-teal)' : 'rgba(255,255,255,0.06)', border: page === i+1 ? 'none' : '1px solid var(--border-glass)', borderRadius: 6, cursor: 'pointer', color: page === i+1 ? 'white' : 'var(--text-secondary)', fontSize: 13 }}>
                {i+1}
              </button>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
