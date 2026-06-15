import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, Shield, Sun, Moon, Scan } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { GoogleLogin } from '@react-oauth/google';
import toast from 'react-hot-toast';

/* ─── Animated background particles ─────────────────────────────────────── */
function AnimatedBg({ isLight }) {
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', zIndex: 0, pointerEvents: 'none' }}>
      {/* Gradient orbs */}
      <div style={{
        position: 'absolute', width: 600, height: 600, borderRadius: '50%',
        background: isLight
          ? 'radial-gradient(circle, rgba(20,184,166,0.12) 0%, transparent 70%)'
          : 'radial-gradient(circle, rgba(20,184,166,0.15) 0%, transparent 70%)',
        top: '-20%', left: '-10%',
        animation: 'orb1 12s ease-in-out infinite alternate',
      }} />
      <div style={{
        position: 'absolute', width: 500, height: 500, borderRadius: '50%',
        background: isLight
          ? 'radial-gradient(circle, rgba(59,130,246,0.10) 0%, transparent 70%)'
          : 'radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%)',
        bottom: '-15%', right: '-5%',
        animation: 'orb2 15s ease-in-out infinite alternate',
      }} />
      <div style={{
        position: 'absolute', width: 300, height: 300, borderRadius: '50%',
        background: isLight
          ? 'radial-gradient(circle, rgba(139,92,246,0.07) 0%, transparent 70%)'
          : 'radial-gradient(circle, rgba(139,92,246,0.10) 0%, transparent 70%)',
        top: '40%', right: '20%',
        animation: 'orb3 10s ease-in-out infinite alternate',
      }} />
      {/* Grid lines */}
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: isLight
          ? 'linear-gradient(rgba(20,184,166,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(20,184,166,0.04) 1px, transparent 1px)'
          : 'linear-gradient(rgba(20,184,166,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(20,184,166,0.05) 1px, transparent 1px)',
        backgroundSize: '50px 50px',
      }} />
      <style>{`
        @keyframes orb1 { from { transform: translate(0,0) scale(1); } to { transform: translate(60px,80px) scale(1.15); } }
        @keyframes orb2 { from { transform: translate(0,0) scale(1); } to { transform: translate(-80px,-60px) scale(1.2); } }
        @keyframes orb3 { from { transform: translate(0,0) scale(1); } to { transform: translate(40px,-40px) scale(0.9); } }
      `}</style>
    </div>
  );
}

/* ─── Eye / Logo SVG ─────────────────────────────────────────────────────── */
function EyeLogo({ size = 48, admin = false }) {
  const color = admin ? '#a78bfa' : '#14b8a6';
  return (
    <svg viewBox="0 0 60 60" width={size} height={size}>
      <defs>
        <radialGradient id={`lg${admin ? 'a' : 'u'}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={color} stopOpacity="0.9" />
          <stop offset="100%" stopColor={admin ? '#6d28d9' : '#3b82f6'} stopOpacity="0.6" />
        </radialGradient>
      </defs>
      <ellipse cx="30" cy="30" rx="26" ry="16" fill="none" stroke={color} strokeWidth="1.5" opacity="0.4" />
      <path d="M4 30 Q30 8 56 30 Q30 52 4 30Z" fill="none" stroke={color} strokeWidth="2" opacity="0.85" />
      <circle cx="30" cy="30" r="10" fill={`url(#lg${admin ? 'a' : 'u'})`} opacity="0.7" />
      <circle cx="30" cy="30" r="6" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1" />
      <circle cx="33" cy="27" r="2.5" fill="white" opacity="0.5" />
    </svg>
  );
}

export default function Login() {
  const navigate          = useNavigate();
  const { login, loginWithGoogle } = useAuth();
  const { theme, toggle } = useTheme();
  const isLight           = theme === 'light';
  const isAdmin           = window.location.pathname === '/admin/login';

  const [form,    setForm]    = useState({ email: '', password: '' });
  const [showPw,  setShowPw]  = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors,  setErrors]  = useState({});
  const [focused, setFocused] = useState('');

  const validate = () => {
    const e = {};
    if (!form.email) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email format';
    if (!form.password) e.password = 'Password is required';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const user = await login({ email: form.email, password: form.password });
      if (isAdmin && user.role !== 'ADMIN') {
        toast.error('This account does not have admin access.');
        return;
      }
      toast.success(`Welcome back, ${user.username}! 👋`);
      navigate(user.role === 'ADMIN' ? '/admin/dashboard' : '/intro');
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Login failed';
      setErrors({ general: msg });
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async (credentialResponse) => {
    try {
      const user = await loginWithGoogle(credentialResponse.credential);
      if (isAdmin && user.role !== 'ADMIN') {
        toast.error('This account does not have admin access.');
        return;
      }
      toast.success(`Welcome, ${user.username}! 👋`);
      navigate(user.role === 'ADMIN' ? '/admin/dashboard' : '/intro');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Google sign-in failed.');
    }
  };

  /* ── Shared styles ───────────────────────────────────────────────────────── */
  const cardBg     = isLight ? 'rgba(255,255,255,0.92)' : 'rgba(17,24,39,0.88)';
  const cardBorder = isLight ? '1px solid rgba(20,184,166,0.2)' : '1px solid rgba(20,184,166,0.15)';
  const pageBg     = isLight ? '#f0f7ff' : '#050b18';
  const labelColor = isLight ? '#334155' : '#94a3b8';
  const inputBg    = isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
  const inputBorder = (field) => {
    if (errors[field]) return '1.5px solid #ef4444';
    if (focused === field) return isLight ? '1.5px solid #14b8a6' : '1.5px solid #14b8a6';
    return isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.1)';
  };
  const inputShadow = (field) =>
    focused === field ? '0 0 0 3px rgba(20,184,166,0.15)' : 'none';
  const accentColor = isAdmin ? '#a78bfa' : '#14b8a6';
  const gradientBg  = isAdmin
    ? 'linear-gradient(135deg, #8b5cf6, #6d28d9)'
    : 'linear-gradient(135deg, #14b8a6, #3b82f6)';

  return (
    <div style={{
      minHeight: '100vh', background: pageBg,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      position: 'relative', padding: '24px 16px',
      fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
      transition: 'background 0.3s',
    }}>
      <AnimatedBg isLight={isLight} />

      {/* Theme toggle */}
      <button onClick={toggle} title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
        style={{
          position: 'fixed', top: 20, right: 20, zIndex: 9999,
          background: isLight ? 'rgba(255,255,255,0.9)' : 'rgba(17,24,39,0.9)',
          border: isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.12)',
          borderRadius: 10, padding: '9px 14px', cursor: 'pointer',
          color: isLight ? '#334155' : '#94a3b8',
          display: 'flex', alignItems: 'center', gap: 7,
          fontSize: 13, fontWeight: 500, fontFamily: 'inherit',
          backdropFilter: 'blur(12px)',
          boxShadow: isLight ? '0 2px 12px rgba(0,0,0,0.08)' : '0 2px 12px rgba(0,0,0,0.3)',
          transition: 'all 0.2s',
        }}>
        {isLight ? <Moon size={15} /> : <Sun size={15} />}
        {isLight ? 'Dark Mode' : 'Light Mode'}
      </button>

      {/* ── Centered Card ─────────────────────────────────────────────────── */}
      <div style={{
        position: 'relative', zIndex: 1,
        width: '100%', maxWidth: 460,
        background: cardBg,
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        border: cardBorder,
        borderRadius: 24,
        boxShadow: isLight
          ? '0 20px 60px rgba(0,0,0,0.10), 0 4px 20px rgba(20,184,166,0.08)'
          : '0 20px 60px rgba(0,0,0,0.5), 0 4px 20px rgba(20,184,166,0.1)',
        padding: '44px 44px 36px',
        animation: 'fadeInUp 0.5s ease',
      }}>

        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          {/* Logo bubble */}
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: isAdmin ? 'rgba(139,92,246,0.12)' : 'rgba(20,184,166,0.1)',
            border: isAdmin ? '1px solid rgba(139,92,246,0.3)' : '1px solid rgba(20,184,166,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 18px',
            boxShadow: isAdmin ? '0 0 30px rgba(139,92,246,0.2)' : '0 0 30px rgba(20,184,166,0.15)',
            animation: 'float 4s ease-in-out infinite',
          }}>
            {isAdmin ? <Shield size={32} color="#a78bfa" /> : <EyeLogo size={40} />}
          </div>

          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: isAdmin ? 'rgba(139,92,246,0.1)' : 'rgba(20,184,166,0.08)',
            border: isAdmin ? '1px solid rgba(139,92,246,0.2)' : '1px solid rgba(20,184,166,0.2)',
            borderRadius: 20, padding: '4px 14px', marginBottom: 14,
          }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: accentColor, animation: 'pulse 2s infinite' }} />
            <span style={{ fontSize: 12, fontWeight: 600, color: accentColor, letterSpacing: '0.04em' }}>
              {isAdmin ? 'ADMINISTRATOR ACCESS' : 'RETINAI · EYE DIAGNOSTICS'}
            </span>
          </div>

          <h1 style={{ fontSize: 28, fontWeight: 900, color: isLight ? '#0f172a' : '#f1f5f9', marginBottom: 6, lineHeight: 1.2 }}>
            {isAdmin ? 'Admin Sign In' : 'Welcome Back'}
          </h1>
          <p style={{ fontSize: 14, color: isLight ? '#64748b' : '#64748b', lineHeight: 1.6 }}>
            {isAdmin
              ? 'Sign in to access the admin control panel'
              : 'Sign in to continue to your RetinAI dashboard'}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

          {/* Email */}
          <div>
            <label style={{ fontSize: 13, fontWeight: 600, color: labelColor, display: 'block', marginBottom: 7 }}>
              Email Address
            </label>
            <div style={{ position: 'relative' }}>
              <Mail size={15} color={focused === 'email' ? accentColor : (isLight ? '#94a3b8' : '#64748b')}
                style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', transition: 'color 0.2s' }} />
              <input
                id="login-email"
                type="email"
                value={form.email}
                onChange={e => { setForm({ ...form, email: e.target.value }); setErrors({}); }}
                onFocus={() => setFocused('email')}
                onBlur={() => setFocused('')}
                placeholder="you@example.com"
                autoComplete="email"
                style={{
                  width: '100%', paddingLeft: 42, paddingRight: 16,
                  padding: '13px 16px 13px 42px',
                  background: inputBg,
                  border: inputBorder('email'),
                  borderRadius: 12,
                  color: isLight ? '#0f172a' : '#f1f5f9',
                  fontSize: 14, fontFamily: 'inherit', outline: 'none',
                  boxShadow: inputShadow('email'),
                  transition: 'all 0.2s',
                }}
              />
            </div>
            {errors.email && <p style={{ color: '#ef4444', fontSize: 12, marginTop: 5, display: 'flex', alignItems: 'center', gap: 4 }}>⚠ {errors.email}</p>}
          </div>

          {/* Password */}
          <div>
            <label style={{ fontSize: 13, fontWeight: 600, color: labelColor, display: 'block', marginBottom: 7 }}>
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <Lock size={15} color={focused === 'password' ? accentColor : (isLight ? '#94a3b8' : '#64748b')}
                style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', transition: 'color 0.2s' }} />
              <input
                id="login-password"
                type={showPw ? 'text' : 'password'}
                value={form.password}
                onChange={e => { setForm({ ...form, password: e.target.value }); setErrors({}); }}
                onFocus={() => setFocused('password')}
                onBlur={() => setFocused('')}
                placeholder="••••••••••"
                autoComplete="current-password"
                style={{
                  width: '100%',
                  padding: '13px 46px 13px 42px',
                  background: inputBg,
                  border: inputBorder('password'),
                  borderRadius: 12,
                  color: isLight ? '#0f172a' : '#f1f5f9',
                  fontSize: 14, fontFamily: 'inherit', outline: 'none',
                  boxShadow: inputShadow('password'),
                  transition: 'all 0.2s',
                }}
              />
              <button type="button" onClick={() => setShowPw(s => !s)}
                style={{
                  position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: isLight ? '#94a3b8' : '#64748b', display: 'flex', padding: 2,
                  transition: 'color 0.2s',
                }}>
                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {errors.password && <p style={{ color: '#ef4444', fontSize: 12, marginTop: 5 }}>⚠ {errors.password}</p>}
          </div>

          {/* Forgot password */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -6 }}>
            <Link to="/forgot-password" style={{ fontSize: 13, color: accentColor, textDecoration: 'none', fontWeight: 500 }}>
              Forgot password?
            </Link>
          </div>

          {/* General error */}
          {errors.general && (
            <div style={{
              background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: 10, padding: '12px 16px', fontSize: 13, color: '#f87171',
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              ⚠️ {errors.general}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            id="login-submit"
            disabled={loading}
            style={{
              width: '100%', padding: '14px',
              background: loading ? (isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.08)') : gradientBg,
              color: loading ? (isLight ? '#94a3b8' : '#64748b') : 'white',
              border: 'none', borderRadius: 12, fontSize: 15, fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer', fontFamily: 'inherit',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              boxShadow: loading ? 'none' : (isAdmin ? '0 8px 24px rgba(139,92,246,0.35)' : '0 8px 24px rgba(20,184,166,0.35)'),
              transition: 'all 0.25s',
              transform: 'translateY(0)',
            }}
            onMouseEnter={e => { if (!loading) e.currentTarget.style.transform = 'translateY(-2px)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; }}
          >
            {loading
              ? <><div className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />Signing in...</>
              : isAdmin ? '🛡 Access Admin Panel' : '✦ Sign In'
            }
          </button>
        </form>

        {/* Footer links */}
        <div style={{ marginTop: 28, textAlign: 'center' }}>
          {!isAdmin && (
            <p style={{ fontSize: 14, color: isLight ? '#64748b' : '#64748b', marginBottom: 14 }}>
              Don't have an account?{' '}
              <Link to="/register" style={{ color: accentColor, textDecoration: 'none', fontWeight: 700 }}>
                Create Account
              </Link>
            </p>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
            <div style={{ flex: 1, height: 1, background: isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)' }} />
            <span style={{ fontSize: 11, color: isLight ? '#94a3b8' : '#475569', whiteSpace: 'nowrap' }}>or</span>
            <div style={{ flex: 1, height: 1, background: isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)' }} />
          </div>

          {/* Continue with Google */}
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center' }}>
            <GoogleLogin
              onSuccess={handleGoogle}
              onError={() => toast.error('Google sign-in was cancelled or failed.')}
              theme={isLight ? 'outline' : 'filled_black'}
              size="large"
              shape="pill"
              text="continue_with"
            />
          </div>

          <div style={{ marginTop: 14 }}>
            {!isAdmin
              ? <Link to="/admin/login" style={{ fontSize: 12, color: isLight ? '#94a3b8' : '#475569', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Shield size={11} />Admin Login
                </Link>
              : <Link to="/login" style={{ fontSize: 12, color: isLight ? '#94a3b8' : '#475569', textDecoration: 'none' }}>← User Login</Link>
            }
          </div>
        </div>

        {/* Demo hint */}
        {isAdmin && (
          <div style={{
            marginTop: 24, padding: '12px 16px',
            background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.2)',
            borderRadius: 10, fontSize: 12, color: '#a78bfa',
          }}>
            <strong>Demo:</strong> admin@retinaai.com / admin123
          </div>
        )}
      </div>

      {/* Bottom branding */}
      <div style={{
        position: 'fixed', bottom: 20, left: '50%', transform: 'translateX(-50%)',
        zIndex: 1, display: 'flex', alignItems: 'center', gap: 6,
        fontSize: 11, color: isLight ? '#94a3b8' : '#475569', whiteSpace: 'nowrap',
      }}>
        <Scan size={11} />
        <span>RetinAI — Detect Early. Treat Sooner. See Better.</span>
      </div>
    </div>
  );
}
