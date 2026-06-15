import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ProtectedRoute, GuestRoute } from './components/ProtectedRoute';
import EyeBlinkMonitor from './components/EyeBlinkMonitor';
import AIChatbot from './components/AIChatbot';
import IntroVideo from './components/IntroVideo';

// Auth pages
import Login          from './pages/auth/Login';
import Register       from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';

// User pages
import Overview      from './pages/user/Overview';
import UserDashboard from './pages/user/Dashboard';
import Predict       from './pages/user/Predict';
import History       from './pages/user/History';
import Reports       from './pages/user/Reports';
import Profile       from './pages/user/Profile';
import Ophthalmologists from './pages/user/Ophthalmologists';

// Admin pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers     from './pages/admin/AdminUsers';
import AdminScans     from './pages/admin/AdminScans';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3500,
              style: {
                background: '#111827',
                color: '#f1f5f9',
                border: '1px solid rgba(99,179,237,0.15)',
                borderRadius: 10,
                fontSize: 14,
              },
              success: { iconTheme: { primary: '#14b8a6', secondary: 'white' } },
              error:   { iconTheme: { primary: '#ef4444',  secondary: 'white' } },
            }}
          />

          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login"          element={<GuestRoute><Login /></GuestRoute>} />
            <Route path="/admin/login"    element={<GuestRoute><Login /></GuestRoute>} />
            <Route path="/register"       element={<GuestRoute><Register /></GuestRoute>} />
            <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />

            {/* User Protected Routes */}
            <Route path="/intro"     element={<ProtectedRoute><IntroVideo /></ProtectedRoute>} />
            <Route path="/overview"  element={<ProtectedRoute><Overview /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><UserDashboard /></ProtectedRoute>} />
            <Route path="/predict"   element={<ProtectedRoute><Predict /></ProtectedRoute>} />
            <Route path="/history"   element={<ProtectedRoute><History /></ProtectedRoute>} />
            <Route path="/reports"   element={<ProtectedRoute><Reports /></ProtectedRoute>} />
            <Route path="/profile"   element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/find-doctors" element={<ProtectedRoute><Ophthalmologists /></ProtectedRoute>} />

            {/* Admin Protected Routes */}
            <Route path="/admin/dashboard" element={<ProtectedRoute adminOnly><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin/users"     element={<ProtectedRoute adminOnly><AdminUsers /></ProtectedRoute>} />
            <Route path="/admin/scans"     element={<ProtectedRoute adminOnly><AdminScans /></ProtectedRoute>} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>

          {/* Global components — shown to logged-in users on all pages */}
          <EyeBlinkMonitor />
          <AIChatbot />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
