import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, User, CheckCircle, Sun, Moon } from 'lucide-react';
import { authAPI } from '../../services/api';
import { useTheme } from '../../contexts/ThemeContext';
import toast from 'react-hot-toast';

const ROLES = [
  { value: 'USER',   label: 'Patient',   desc: 'Track your own scans'  },
  { value: 'DOCTOR', label: 'Doctor',    desc: 'Analyze patient scans' },
];

export default function Register() {
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const isLight  = theme === 'light';
  const [step, setStep]   = useState(1);
  const [form, setForm]   = useState({ username: '', email: '', password: '', confirm_password: '', role: 'USER' });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors]   = useState({});

  const validate = () => {
    const e = {};
    if (!form.username.trim())       e.username = 'Username required';
    else if (form.username.length < 3) e.username = 'Min 3 characters';
    if (!form.email)                 e.email = 'Email required';
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email';
    if (!form.password)              e.password = 'Password required';
    else if (form.password.length < 6) e.password = 'Min 6 characters';
    if (form.password !== form.confirm_password) e.confirm_password = 'Passwords do not match';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await authAPI.register({ username: form.username, email: form.email, password: form.password, role: form.role });
      setStep(2);
      toast.success('Account created! You can now log in.');
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Registration failed';
      setErrors({ general: msg });
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (step === 2) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)', padding: 24 }}>
        <div className="glass-card" style={{ maxWidth: 420, width: '100%', padding: 48, textAlign: 'center', animation: 'fadeInUp 0.5s ease' }}>
          <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'rgba(20,184,166,0.15)', border: '2px solid var(--accent-teal)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
            <CheckCircle size={36} color="var(--accent-teal)" />
          </div>
          <h2 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 10 }}>Account Created!</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.7, marginBottom: 28 }}>
            Welcome to <strong style={{ color: 'var(--accent-teal)' }}>RetinAI</strong>, {form.username}!<br />
            Your account is ready. Log in to get started.
          </p>
          <button onClick={() => navigate('/login')} className="btn-primary" style={{ width: '100%' }}>
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page" style={{ position: 'relative' }}>
      {/* Theme toggle */}
      <button
        onClick={toggle}
        title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
        style={{
          position: 'fixed', top: 16, right: 16, zIndex: 9999,
          background: isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.1)',
          border: isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.2)',
          borderRadius: 8, padding: '8px 12px', cursor: 'pointer',
          color: isLight ? '#334155' : '#94a3b8',
          display: 'flex', alignItems: 'center', gap: 6,
          fontSize: 13, fontWeight: 500, fontFamily: 'inherit',
          transition: 'all 0.2s',
        }}
      >
        {isLight ? <Moon size={16} /> : <Sun size={16} />}
        {isLight ? 'Dark Mode' : 'Light Mode'}
      </button>
      {/* Left illustration */}
      <div className="auth-illustration" style={{
        background: 'linear-gradient(135deg, #0a0f1e 0%, #0d1f3c 50%, #071a2e 100%)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        padding: '48px 60px', gap: 24, position: 'relative', overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(20,184,166,0.05) 1px,transparent 1px),linear-gradient(90deg,rgba(20,184,166,0.05) 1px,transparent 1px)', backgroundSize: '40px 40px' }} />
        <div style={{ zIndex: 1, textAlign: 'center' }}>
          <div style={{ width: 90, height: 90, borderRadius: '50%', background: 'linear-gradient(135deg,rgba(20,184,166,0.3),rgba(59,130,246,0.3))', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 28px', border: '1px solid rgba(20,184,166,0.3)' }} className="float-animation">
            <Eye size={44} color="#14b8a6" />
          </div>
          <h2 style={{ fontSize: 26, fontWeight: 800, color: 'white', marginBottom: 14 }}>Join RetinAI</h2>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)', lineHeight: 1.7, maxWidth: 300 }}>
            AI-powered retinal disease detection trusted by healthcare professionals.
          </p>
          <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left' }}>
            {['95.5% diagnostic accuracy', 'VGG16 transfer learning model', 'Downloadable reports', 'Instant results in under 2s'].map(f => (
              <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <CheckCircle size={14} color="#14b8a6" />
                <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)' }}>{f}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right form */}
      <div style={{ background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 40px', overflowY: 'auto' }}>
        <div style={{ width: '100%', maxWidth: 420, animation: 'fadeInUp 0.5s ease' }}>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>Create Account</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 28 }}>Start your journey with RetinAI</p>

          {/* Role selector */}
          <div style={{ display: 'flex', gap: 10, marginBottom: 22 }}>
            {ROLES.map(({ value, label, desc }) => (
              <button key={value} type="button" onClick={() => setForm({ ...form, role: value })}
                style={{ flex: 1, padding: '11px 10px', borderRadius: 10, cursor: 'pointer', textAlign: 'left', border: form.role === value ? '1.5px solid var(--accent-teal)' : '1px solid var(--border-glass)', background: form.role === value ? 'rgba(20,184,166,0.08)' : 'rgba(255,255,255,0.03)', transition: 'all 0.2s' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: form.role === value ? 'var(--accent-teal)' : 'var(--text-primary)' }}>{label}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{desc}</div>
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Username</label>
              <div style={{ position: 'relative' }}>
                <User size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }} />
                <input type="text" value={form.username}
                  onChange={e => setForm({ ...form, username: e.target.value })}
                  className={`input-field ${errors.username ? 'error' : ''}`} style={{ paddingLeft: 40 }} placeholder="johndoe" />
              </div>
              {errors.username && <p style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>{errors.username}</p>}
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Email</label>
              <div style={{ position: 'relative' }}>
                <Mail size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }} />
                <input type="email" value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  className={`input-field ${errors.email ? 'error' : ''}`} style={{ paddingLeft: 40 }} placeholder="you@example.com" />
              </div>
              {errors.email && <p style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>{errors.email}</p>}
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }} />
                <input type={showPw ? 'text' : 'password'} value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  className={`input-field ${errors.password ? 'error' : ''}`} style={{ paddingLeft: 40, paddingRight: 42 }} placeholder="Min 6 characters" />
                <button type="button" onClick={() => setShowPw(s => !s)}
                  style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {errors.password && <p style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>{errors.password}</p>}
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Confirm Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }} />
                <input type="password" value={form.confirm_password}
                  onChange={e => setForm({ ...form, confirm_password: e.target.value })}
                  className={`input-field ${errors.confirm_password ? 'error' : ''}`} style={{ paddingLeft: 40 }} placeholder="Repeat password" />
              </div>
              {errors.confirm_password && <p style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>{errors.confirm_password}</p>}
            </div>

            {errors.general && (
              <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#f87171' }}>
                {errors.general}
              </div>
            )}

            <button type="submit" className="btn-primary" disabled={loading} style={{ marginTop: 6 }}>
              {loading
                ? <span style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}><div className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />Creating account...</span>
                : 'Create Account'
              }
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 20, fontSize: 14, color: 'var(--text-muted)' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--accent-teal)', textDecoration: 'none', fontWeight: 600 }}>Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
