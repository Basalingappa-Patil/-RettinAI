import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Bell, Sun, Moon, Search, Check, Info, AlertTriangle, Activity, X,
  LayoutDashboard, Upload, History, FileText, Settings, Eye, LogOut, Users,
  Sparkles, MapPin
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';

/* ─── Static demo notifications ─── */
const INITIAL_NOTIFICATIONS = [
  {
    id: 1, read: false,
    icon: 'activity', color: '#14b8a6',
    title: 'Scan Analysis Complete',
    body: 'Your latest OCT retinal scan has been processed successfully.',
    time: 'Just now',
  },
  {
    id: 2, read: false,
    icon: 'alert', color: '#f59e0b',
    title: 'Blink Reminder',
    body: 'Remember to blink regularly to keep your eyes hydrated while using screens.',
    time: '5 min ago',
  },
  {
    id: 3, read: true,
    icon: 'info', color: '#3b82f6',
    title: 'Eye Health Tip',
    body: 'Follow the 20-20-20 rule: every 20 min, look 20 ft away for 20 seconds.',
    time: '1 hour ago',
  },
  {
    id: 4, read: true,
    icon: 'check', color: '#22c55e',
    title: 'Profile Updated',
    body: 'Your profile information was saved successfully.',
    time: 'Yesterday',
  },
];

function NotifIcon({ icon, color }) {
  const size = 15;
  const map = {
    activity: <Activity size={size} color={color} />,
    alert:    <AlertTriangle size={size} color={color} />,
    info:     <Info size={size} color={color} />,
    check:    <Check size={size} color={color} />,
  };
  return map[icon] || <Bell size={size} color={color} />;
}

const userLinks = [
  { to: '/overview',   icon: Sparkles,        label: 'Overview'   },
  { to: '/dashboard',  icon: LayoutDashboard, label: 'Dashboard'  },
  { to: '/predict',    icon: Upload,          label: 'New Scan'    },
  { to: '/history',    icon: History,         label: 'My History'  },
  { to: '/find-doctors', icon: MapPin,        label: 'Doctors'     },
  { to: '/reports',    icon: FileText,        label: 'Reports'     },
  { to: '/profile',    icon: Settings,        label: 'Profile'     },
];

const adminLinks = [
  { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard'   },
  { to: '/admin/users',     icon: Users,           label: 'Users'        },
  { to: '/admin/scans',     icon: Eye,             label: 'All Scans'    },
];

export default function TopNav() {
  const { theme, toggle } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [notifOpen, setNotifOpen]         = useState(false);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [searchVal, setSearchVal]         = useState('');
  const [navHidden, setNavHidden]         = useState(false);
  const panelRef = useRef(null);
  const lastScrollRef = useRef(0);

  const unreadCount = notifications.filter(n => !n.read).length;
  const links = user?.role === 'ADMIN' ? adminLinks : userLinks;

  // Close notification panel on click outside
  useEffect(() => {
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Hide the nav on scroll-down, reveal it on scroll-up
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const last = lastScrollRef.current;
      if (y < 90) {
        setNavHidden(false);
      } else if (y > last + 6) {
        setNavHidden(true);
        setNotifOpen(false);
      } else if (y < last - 6) {
        setNavHidden(false);
      }
      lastScrollRef.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const markRead = (id) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const dismiss = (id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header
      className="top-nav"
      style={{
        transform: navHidden ? 'translateY(-160%)' : 'translateY(0)',
        transition: 'transform 0.35s cubic-bezier(0.16,1,0.3,1)',
      }}
    >
      {/* Brand logo on left */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
        <div style={{
          width: 34, height: 34,
          background: 'linear-gradient(135deg, #14b8a6, #3b82f6)',
          borderRadius: 9,
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
        }}>
          <Eye size={18} color="white" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1, letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>RetinAI</span>
          <span className="brand-tagline" style={{ fontSize: 9.5, color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap', letterSpacing: '0.01em' }}>
            {user?.role === 'ADMIN' ? '⚡ ADMIN PANEL' : 'Detect Early. Treat Sooner. See Better.'}
          </span>
        </div>
      </div>

      {/* Tabs navigation in center */}
      <nav className="top-nav-tabs">
        {links.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}
          >
            <Icon size={15} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Right controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, justifyContent: 'flex-end' }}>
        {/* Search bar */}
        <div className="top-nav-search" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: 10 }} />
          <input
            value={searchVal}
            onChange={e => setSearchVal(e.target.value)}
            placeholder="Search scans..."
            style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid var(--border-glass)',
              borderRadius: 20,
              padding: '6px 12px 6px 30px',
              color: 'var(--text-primary)',
              fontSize: 12,
              width: 140,
              outline: 'none',
              transition: 'width 0.2s',
            }}
            onFocus={e => e.target.style.width = '180px'}
            onBlur={e => e.target.style.width = '140px'}
          />
        </div>

        {/* Eye Blink Monitor toggle */}
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('toggle-blink-monitor'))}
          className="nav-icon-btn"
          style={{
            background: 'rgba(59,130,246,0.08)',
            border: '1px solid rgba(59,130,246,0.25)',
            borderRadius: '50%', width: 34, height: 34, cursor: 'pointer',
            color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.2s'
          }}
          title="Eye Blink Monitor"
        >
          <Eye size={16} />
        </button>

        {/* Theme toggle */}
        <button
          onClick={toggle}
          style={{
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid var(--border-glass)',
            borderRadius: '50%', width: 34, height: 34, cursor: 'pointer',
            color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all 0.2s'
          }}
          title="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {/* Notifications */}
        <div ref={panelRef} style={{ position: 'relative' }}>
          <button
            onClick={() => setNotifOpen(o => !o)}
            style={{
              background: notifOpen ? 'rgba(20,184,166,0.1)' : 'rgba(255,255,255,0.04)',
              border: notifOpen ? '1px solid rgba(20,184,166,0.35)' : '1px solid var(--border-glass)',
              borderRadius: '50%', width: 34, height: 34, cursor: 'pointer',
              color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center',
              position: 'relative', transition: 'all 0.2s'
            }}
            title="Notifications"
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute', top: -2, right: -2,
                width: unreadCount > 9 ? 18 : 16,
                height: 16,
                background: '#ef4444',
                borderRadius: 8,
                fontSize: 9, fontWeight: 800,
                color: 'white',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '2px solid var(--bg-card)',
                lineHeight: 1,
              }}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Notification Panel */}
          {notifOpen && (
            <div style={{
              position: 'absolute', top: 'calc(100% + 10px)', right: 0,
              width: 340, zIndex: 200,
              background: 'var(--bg-card)',
              border: '1px solid var(--border-glass)',
              borderRadius: 14,
              boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
              overflow: 'hidden',
              animation: 'fadeInUp 0.18s ease',
            }}>
              {/* Panel Header */}
              <div style={{
                padding: '14px 18px',
                borderBottom: '1px solid var(--border-glass)',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: 'linear-gradient(135deg, rgba(20,184,166,0.08), rgba(59,130,246,0.05))'
              }}>
                <div>
                  <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Notifications</p>
                  {unreadCount > 0 && (
                    <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1, margin: 0 }}>{unreadCount} unread</p>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    style={{
                      background: 'rgba(20,184,166,0.1)', border: '1px solid rgba(20,184,166,0.25)',
                      borderRadius: 6, padding: '4px 10px', cursor: 'pointer',
                      color: 'var(--accent-teal)', fontSize: 11, fontWeight: 600
                    }}
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {/* Notification List */}
              <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: '32px 16px', textAlign: 'center' }}>
                    <Bell size={28} color="var(--text-muted)" style={{ margin: '0 auto 10px', display: 'block', opacity: 0.3 }} />
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>All caught up!</p>
                  </div>
                ) : (
                  notifications.map(n => (
                    <div
                      key={n.id}
                      onClick={() => markRead(n.id)}
                      style={{
                        padding: '12px 18px',
                        borderBottom: '1px solid rgba(255,255,255,0.04)',
                        display: 'flex', gap: 12, alignItems: 'flex-start',
                        cursor: 'pointer',
                        background: n.read ? 'transparent' : 'rgba(20,184,166,0.04)',
                        transition: 'background 0.15s',
                        position: 'relative',
                      }}
                    >
                      {/* Icon */}
                      <div style={{
                        width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
                        background: `${n.color}18`,
                        border: `1px solid ${n.color}30`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}>
                        <NotifIcon icon={n.icon} color={n.color} />
                      </div>

                      {/* Text */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                          <p style={{ fontSize: 13, fontWeight: n.read ? 600 : 700, color: 'var(--text-primary)', margin: 0 }}>
                            {n.title}
                          </p>
                          {!n.read && (
                            <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#14b8a6', flexShrink: 0 }} />
                          )}
                        </div>
                        <p style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5, margin: 0, marginBottom: 3 }}>
                          {n.body}
                        </p>
                        <p style={{ fontSize: 10, color: 'var(--text-muted)', opacity: 0.7, margin: 0 }}>{n.time}</p>
                      </div>

                      {/* Dismiss */}
                      <button
                        onClick={e => { e.stopPropagation(); dismiss(n.id); }}
                        style={{
                          background: 'none', border: 'none', cursor: 'pointer',
                          color: 'var(--text-muted)', padding: 2,
                          display: 'flex', flexShrink: 0, borderRadius: 4,
                          transition: 'color 0.15s'
                        }}
                        title="Dismiss"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              <div style={{
                padding: '10px 18px',
                borderTop: '1px solid var(--border-glass)',
                background: 'rgba(255,255,255,0.01)',
                textAlign: 'center'
              }}>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0 }}>
                  RetinAI · Real-time health monitor
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Sign Out */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            onClick={handleLogout}
            style={{
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              borderRadius: 9999, padding: '0 16px', height: 34, cursor: 'pointer',
              color: '#f87171', display: 'flex', alignItems: 'center', gap: 7,
              fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0,
              transition: 'all 0.2s'
            }}
          >
            <LogOut size={14} />
            <span className="logout-text">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
