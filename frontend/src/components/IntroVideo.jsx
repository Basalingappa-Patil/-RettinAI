import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import introVideo from '../assets/video.mp4';
import posterImg from '../assets/hero.png';

/**
 * Cinematic intro that plays once right after login, then routes to the
 * landing page. Auto-plays muted (reliable across browsers), can be skipped,
 * and has a safety timeout so the app never gets stuck on the splash.
 */
export default function IntroVideo() {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const doneRef = useRef(false);
  const [fading, setFading] = useState(false);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setFading(true);
    setTimeout(() => navigate('/overview', { replace: true }), 450);
  }, [navigate]);

  useEffect(() => {
    // Safety net: never hang on the splash longer than 16s
    const t = setTimeout(finish, 16000);
    return () => clearTimeout(t);
  }, [finish]);

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 9999, background: '#000',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        opacity: fading ? 0 : 1, transition: 'opacity 0.45s ease',
      }}
    >
      <video
        ref={videoRef}
        src={introVideo}
        poster={posterImg}
        autoPlay
        muted
        playsInline
        onEnded={finish}
        onError={finish}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />

      {/* Cinematic vignette */}
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'radial-gradient(circle at 50% 50%, transparent 45%, rgba(0,0,0,0.55))' }} />

      {/* Brand wordmark */}
      <div style={{ position: 'absolute', top: 28, left: 32, display: 'flex', alignItems: 'center', gap: 10, color: '#fff', letterSpacing: '-0.01em', fontWeight: 700, fontSize: 16 }}>
        <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#fc5f2b', boxShadow: '0 0 14px #fc5f2b' }} />
        RetinAI
      </div>

      {/* Skip */}
      <button
        onClick={finish}
        style={{
          position: 'absolute', bottom: 32, right: 32,
          background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(8px)',
          border: '1px solid rgba(255,255,255,0.25)', color: '#fff',
          borderRadius: 9999, padding: '10px 20px', fontSize: 14, fontWeight: 600,
          cursor: 'pointer', letterSpacing: '-0.01em',
        }}
      >
        Skip intro →
      </button>
    </div>
  );
}
