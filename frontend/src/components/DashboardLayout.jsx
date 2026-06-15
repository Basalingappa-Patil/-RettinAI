import React from 'react';
import TopNav from './TopNav';
import Footer from './Footer';

export default function DashboardLayout({ children }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <TopNav />
      <div className="main-content">
        <main style={{ padding: '32px 28px' }}>
          {children}
        </main>
        <Footer />
      </div>
    </div>
  );
}
