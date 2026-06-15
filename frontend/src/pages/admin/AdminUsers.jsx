import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { adminAPI } from '../../services/api';
import { Search, UserX, Trash2, Shield, CheckCircle, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AdminUsers() {
  const [users, setUsers]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState('');
  const [filter, setFilter]   = useState('ALL');

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (filter !== 'ALL') params.role = filter;
      const { data } = await adminAPI.getUsers(params);
      setUsers(data.results || data);
    } catch { toast.error('Failed to load users'); }
    finally { setLoading(false); }
  }, [search, filter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const toggleBlock = async (id, blocked) => {
    try {
      await adminAPI.blockUser(id, !blocked);
      setUsers((us) => us.map((u) => u.id === id ? { ...u, is_blocked: !blocked } : u));
      toast.success(blocked ? 'User unblocked' : 'User blocked');
    } catch { toast.error('Action failed'); }
  };

  const deleteUser = async (id, username) => {
    if (!window.confirm(`Delete user "${username}"? This cannot be undone.`)) return;
    try {
      await adminAPI.deleteUser(id);
      setUsers((us) => us.filter((u) => u.id !== id));
      toast.success('User deleted');
    } catch { toast.error('Delete failed'); }
  };

  return (
    <DashboardLayout title="User Management">
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        {/* Toolbar */}
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-glass)', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: 8, padding: '9px 12px 9px 34px', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }}
            />
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {['ALL', 'USER', 'DOCTOR', 'ADMIN'].map((r) => (
              <button key={r} onClick={() => setFilter(r)}
                style={{ padding: '6px 12px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, background: filter === r ? 'var(--accent-teal)' : 'rgba(255,255,255,0.06)', color: filter === r ? 'white' : 'var(--text-muted)', transition: 'all 0.2s' }}>
                {r}
              </button>
            ))}
          </div>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{users.length} users</span>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ padding: 48, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th>Scans</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'linear-gradient(135deg, #14b8a6, #3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: 'white', flexShrink: 0 }}>
                          {u.username?.[0]?.toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{u.username}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{ fontSize: 12, fontWeight: 600, color: u.role === 'ADMIN' ? '#a78bfa' : u.role === 'DOCTOR' ? '#14b8a6' : 'var(--text-muted)' }}>
                        {u.role === 'ADMIN' && <Shield size={12} style={{ display: 'inline', marginRight: 4 }} />}
                        {u.role}
                      </span>
                    </td>
                    <td>
                      {u.is_blocked ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#f87171', fontWeight: 600 }}><XCircle size={13} /> Blocked</span>
                      ) : u.is_verified ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#4ade80', fontWeight: 600 }}><CheckCircle size={13} /> Active</span>
                      ) : (
                        <span style={{ fontSize: 12, color: '#fbbf24', fontWeight: 600 }}>⏳ Unverified</span>
                      )}
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{new Date(u.date_joined).toLocaleDateString()}</td>
                    <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{u.prediction_count || 0}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button onClick={() => toggleBlock(u.id, u.is_blocked)}
                          style={{ padding: '5px 10px', borderRadius: 6, border: `1px solid ${u.is_blocked ? 'rgba(34,197,94,0.3)' : 'rgba(245,158,11,0.3)'}`, background: u.is_blocked ? 'rgba(34,197,94,0.08)' : 'rgba(245,158,11,0.08)', color: u.is_blocked ? '#4ade80' : '#fbbf24', fontSize: 12, cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <UserX size={12} />
                          {u.is_blocked ? 'Unblock' : 'Block'}
                        </button>
                        {u.role !== 'ADMIN' && (
                          <button onClick={() => deleteUser(u.id, u.username)} className="btn-danger" style={{ padding: '5px 10px', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Trash2 size={12} /> Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && (
              <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>No users found.</div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
