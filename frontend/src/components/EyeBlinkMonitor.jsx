/**
 * Premium Browser-based eye blink monitor using MediaPipe Face Mesh.
 * Tracks Eye Aspect Ratio (EAR) in real time to count blinks and detect stare strain.
 * Includes continuous monitoring, an interactive camera feed with face tracking visualizer,
 * a 15-second Eye Health Diagnostic Test, and audio alerts.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  Eye, EyeOff, X, Camera, CameraOff, Play, Settings, 
  Volume2, VolumeX, AlertTriangle, ShieldCheck, Heart, 
  Sparkles, RefreshCw, Maximize2, Minimize2 
} from 'lucide-react';

const DEFAULT_EAR_THRESHOLD = 0.235; // optimal EAR threshold below which eyes are closed
const CONSEC_FRAMES = 1; // frame closed needed to register a blink (maximizes responsiveness)

// MediaPipe landmarks for eyes
const LEFT_EYE = [362, 385, 387, 263, 373, 380];
const RIGHT_EYE = [33, 160, 158, 133, 153, 144];

function euclidean(a, b) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function computeEAR(lm, indices) {
  const p = indices.map(i => lm[i]);
  const vertical1 = euclidean(p[1], p[5]);
  const vertical2 = euclidean(p[2], p[4]);
  const horizontal = euclidean(p[0], p[3]);
  return (vertical1 + vertical2) / (2.0 * horizontal);
}

export default function EyeBlinkMonitor() {
  // References
  const videoRef = useRef(null);
  const compactCanvasRef = useRef(null);
  const expandedCanvasRef = useRef(null);
  const animFrameRef = useRef(null);
  const faceMeshRef = useRef(null);
  const onResultsRef = useRef(null);
  
  // High-frequency/precision state for detection loop
  const detectionStateRef = useRef({
    closedFrames: 0,
    lastBlinkTime: Date.now(),
    alerted: false,
    earBuffer: [], // For auto-calibration
  });

  // User settings and toggles
  const [active, setActive] = useState(false);
  const [earThreshold, setEarThreshold] = useState(DEFAULT_EAR_THRESHOLD);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [alertThreshold, setAlertThreshold] = useState(12); // seconds without blinking before alert

  // Display/mode states
  const [minimized, setMinimized] = useState(true);
  const [visible, setVisible] = useState(true);
  const [viewMode, setViewMode] = useState('compact'); // 'compact' | 'expanded'
  const [showSettings, setShowSettings] = useState(false);

  // Live telemetry states
  const [blinkCount, setBlinkCount] = useState(0);
  const [timeSinceBlink, setTimeSinceBlink] = useState(0);
  const [alerting, setAlerting] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [currentEAR, setCurrentEAR] = useState(0.3);

  // 15-Second Test states
  const [testModeActive, setTestModeActive] = useState(false);
  const [testSecondsLeft, setTestSecondsLeft] = useState(0);
  const [testBlinkCount, setTestBlinkCount] = useState(0);
  const [testResult, setTestResult] = useState(null);

  // Calibration states
  const [calibrating, setCalibrating] = useState(false);
  const [calibrationSeconds, setCalibrationSeconds] = useState(0);

  // Allow the navbar (or any component) to open/expand the monitor globally
  useEffect(() => {
    const handler = () => { setVisible(true); setMinimized(false); };
    window.addEventListener('toggle-blink-monitor', handler);
    return () => window.removeEventListener('toggle-blink-monitor', handler);
  }, []);

  // Web Audio API Synthesized Premium E5/A5 Ambient Double-Chime
  const playAlertSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      
      // Tone 1: Warm ambient E5 chime
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now); // E5 (659.25 Hz)
      
      gain1.gain.setValueAtTime(0.04, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.35);

      // Tone 2: Delayed high soft A5 chime (adds smooth ambient spacing)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880.00, now + 0.08); // A5 (880.00 Hz)

      gain2.gain.setValueAtTime(0, now);
      gain2.gain.setValueAtTime(0.035, now + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.55);
    } catch (e) {
      console.warn("Real-time Audio synthesis failed", e);
    }
  }, [soundEnabled]);

  // Always update the ref with the latest closure on every render
  onResultsRef.current = (results) => {
    const canvas = viewMode === 'compact' ? compactCanvasRef.current : expandedCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const hasFace = !!(results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0);
    setFaceDetected(hasFace);

    if (!hasFace) {
      // Draw background video directly on canvas when no face detected so camera feed stays active
      if (results.image) {
        ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const lm = results.multiFaceLandmarks[0];
    const earL = computeEAR(lm, LEFT_EYE);
    const earR = computeEAR(lm, RIGHT_EYE);
    const ear = (earL + earR) / 2.0;

    setCurrentEAR(ear);

    // Save EAR measurements if calibrating
    if (calibrating) {
      detectionStateRef.current.earBuffer.push(ear);
    }

    // Mirror face mesh drawing
    ctx.save();
    if (results.image) {
      ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
    }

    // Blink detection threshold processing
    const st = detectionStateRef.current;
    const closed = ear < earThreshold;

    if (closed) {
      st.closedFrames++;
    } else {
      if (st.closedFrames >= CONSEC_FRAMES) {
        // Registered a clean blink!
        st.lastBlinkTime = Date.now();
        st.alerted = false;
        setAlerting(false);

        if (testModeActive) {
          setTestBlinkCount(prev => prev + 1);
        } else {
          setBlinkCount(prev => prev + 1);
        }
      }
      st.closedFrames = 0;
    }

    // Draw glowing outlines around the eyes
    if (showLandmarks) {
      const drawEyeContour = (indices, isClosed) => {
        ctx.beginPath();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = isClosed ? '#ef4444' : '#14b8a6'; // Red if closed, neon cyan if open
        ctx.fillStyle = isClosed ? 'rgba(239, 68, 68, 0.25)' : 'rgba(20, 184, 166, 0.1)';
        
        indices.forEach((idx, i) => {
          const pt = lm[idx];
          const x = pt.x * canvas.width;
          const y = pt.y * canvas.height;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
      };

      // Draw outlines for both eyes
      drawEyeContour(LEFT_EYE, closed);
      drawEyeContour(RIGHT_EYE, closed);

      // Draw a subtle focus ring around the face boundaries for visual style
      const drawFaceRing = () => {
        const topHead = lm[10];
        const chin = lm[152];
        const leftCheek = lm[234];
        const rightCheek = lm[454];

        const cx = ((leftCheek.x + rightCheek.x) / 2.0) * canvas.width;
        const cy = ((topHead.y + chin.y) / 2.0) * canvas.height;
        const rx = Math.abs(leftCheek.x - rightCheek.x) * canvas.width * 0.7;
        const ry = Math.abs(topHead.y - chin.y) * canvas.height * 0.6;

        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
        ctx.strokeStyle = 'rgba(20, 184, 166, 0.2)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      };
      drawFaceRing();
    }

    ctx.restore();
  };

  // Continuous monitoring timer (runs every 200ms for perfect reactivity)
  useEffect(() => {
    if (!active) return;
    const interval = setInterval(() => {
      const elapsed = (Date.now() - detectionStateRef.current.lastBlinkTime) / 1000;
      setTimeSinceBlink(Math.floor(elapsed));

      // Auto stare warning alert
      if (faceDetected && elapsed >= alertThreshold && !detectionStateRef.current.alerted && !testModeActive) {
        detectionStateRef.current.alerted = true;
        setAlerting(true);
        playAlertSound();

        // Browser push notification
        if (Notification.permission === 'granted') {
          try {
            new Notification('Blink Reminder! 👁', {
              body: `You haven't blinked for ${alertThreshold} seconds. Protect your eyes from dry strain!`,
              icon: '/favicon.ico',
              silent: true // We play our custom beautiful sound
            });
          } catch (err) {}
        }
      }
    }, 200);

    return () => clearInterval(interval);
  }, [active, alertThreshold, playAlertSound, faceDetected, testModeActive]);

  // 15-Second Diagnostic Test Timer
  useEffect(() => {
    if (!testModeActive) return;
    
    const interval = setInterval(() => {
      setTestSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          finishBlinkTest();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [testModeActive]);

  // Calibration Timer
  useEffect(() => {
    if (!calibrating) return;

    const interval = setInterval(() => {
      setCalibrationSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          finishCalibration();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [calibrating]);

  // Stop Camera & tracking loops
  const stopCamera = useCallback(() => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(t => t.stop());
      videoRef.current.srcObject = null;
    }
    setActive(false);
    setFaceDetected(false);
    setTimeSinceBlink(0);
    setAlerting(false);
    setTestModeActive(false);
    setCalibrating(false);
  }, []);

  // MediaPipe FaceMesh initialization
  function initFaceMesh() {
    if (!window.FaceMesh) return;
    const fm = new window.FaceMesh({
      locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
    });
    fm.setOptions({ 
      maxNumFaces: 1, 
      refineLandmarks: true, 
      minDetectionConfidence: 0.6, 
      minTrackingConfidence: 0.6 
    });
    
    // Dynamic callback ref delegation
    fm.onResults((results) => {
      if (onResultsRef.current) {
        onResultsRef.current(results);
      }
    });
    
    faceMeshRef.current = fm;
  }

  // Load MediaPipe scripts from jsDelivr CDN dynamic loading
  const loadMediaPipe = useCallback(() => {
    return new Promise((resolve, reject) => {
      if (window.FaceMesh) { 
        initFaceMesh(); 
        resolve(); 
        return; 
      }

      const scripts = [
        'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js',
        'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js',
      ];

      let loaded = 0;
      scripts.forEach(src => {
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = () => { 
          loaded++; 
          if (loaded === scripts.length) { 
            setTimeout(() => { 
              initFaceMesh(); 
              resolve(); 
            }, 600); 
          } 
        };
        s.onerror = () => reject(new Error('Failed to load MediaPipe library'));
        document.head.appendChild(s);
      });
    });
  }, []);

  // Start Camera & tracking loops
  const startCamera = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Request camera stream (640x480 user-facing preferred)
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 640, height: 480, facingMode: 'user' } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // Request browser notification permission
      if (Notification.permission === 'default') {
        await Notification.requestPermission();
      }

      // Load/Initialize MediaPipe
      if (!faceMeshRef.current) {
        await loadMediaPipe();
      }

      // Reset runtime telemetry states
      detectionStateRef.current = { closedFrames: 0, lastBlinkTime: Date.now(), alerted: false, earBuffer: [] };
      setBlinkCount(0);
      setActive(true);
      setMinimized(false);
      setTestResult(null);

      // Trigger detection recursive loop
      runDetection();
    } catch (err) {
      console.error(err);
      setError(
        err.name === 'NotAllowedError' 
          ? 'Camera permission denied. Please allow camera access in your browser settings.' 
          : 'Could not connect to webcam. Please ensure it is not used by another application.'
      );
    } finally {
      setLoading(false);
    }
  }, [loadMediaPipe]);

  // Recursively process camera frames
  const runDetection = useCallback(() => {
    if (!faceMeshRef.current || !videoRef.current) return;

    async function detect() {
      if (videoRef.current && videoRef.current.readyState >= 2) {
        try {
          await faceMeshRef.current.send({ image: videoRef.current });
        } catch (e) {}
      }
      animFrameRef.current = requestAnimationFrame(detect);
    }
    detect();
  }, []);

  // Start 15-Second Diagnostic Test
  const startBlinkTest = () => {
    if (!active) return;
    setTestModeActive(true);
    setTestSecondsLeft(15);
    setTestBlinkCount(0);
    setTestResult(null);
    setAlerting(false);
    detectionStateRef.current.lastBlinkTime = Date.now();
  };

  // Evaluate the completed 15-Second Test
  const finishBlinkTest = () => {
    setTestModeActive(false);
    let rating = '';
    let message = '';
    let color = '';

    // Standard blink rate is ~12-15 times per minute, which translates to 3-4 blinks in 15 seconds.
    if (testBlinkCount >= 3) {
      rating = 'Good Health';
      color = '#10b981'; // Green
      message = `Perfect! You blinked ${testBlinkCount} times. Your eyes are well-lubricated. Continue this healthy pattern to safeguard your eyes from digital strain.`;
    } else if (testBlinkCount === 2) {
      rating = 'Moderate Strain';
      color = '#fbbf24'; // Orange
      message = `Blink count slightly low (${testBlinkCount} times). You might experience mild dryness. Try to build a conscious habit to blink whenever reading screens.`;
    } else {
      rating = 'Dry Eye Alert';
      color = '#ef4444'; // Red
      message = `Critical dry eye risk! You only blinked ${testBlinkCount} times. This triggers severe fatigue and strain. Blink frequently and adopt the 20-20-20 rule!`;
    }

    setTestResult({
      rating,
      count: testBlinkCount,
      message,
      color
    });
  };

  // Start 4-Second Auto Calibration
  const startCalibration = () => {
    if (!active) return;
    setCalibrating(true);
    setCalibrationSeconds(4);
    detectionStateRef.current.earBuffer = [];
  };

  // Process and compute automated EAR calibration threshold
  const finishCalibration = () => {
    setCalibrating(false);
    const buffer = detectionStateRef.current.earBuffer;
    if (buffer.length === 0) return;

    // Filter out potential blinks (low values) to get baseline open-eye EAR
    const sorted = [...buffer].sort((a, b) => a - b);
    const upperHalf = sorted.slice(Math.floor(sorted.length * 0.4)); // Keep top 60%
    const averageOpenEAR = upperHalf.reduce((acc, val) => acc + val, 0) / upperHalf.length;

    // A closed eye has an EAR of roughly 79% of the open eye EAR
    const calibratedThreshold = Math.max(0.17, Math.min(0.27, averageOpenEAR * 0.79));
    setEarThreshold(parseFloat(calibratedThreshold.toFixed(3)));
  };

  const dismissAlert = () => {
    detectionStateRef.current.lastBlinkTime = Date.now();
    detectionStateRef.current.alerted = false;
    setAlerting(false);
    setTimeSinceBlink(0);
  };

  const toggleViewMode = () => {
    setViewMode(prev => prev === 'compact' ? 'expanded' : 'compact');
  };

  if (!visible) return null;

  // Determine timer warning color based on severity
  const timerColor = timeSinceBlink >= alertThreshold 
    ? '#ef4444' // critical red
    : timeSinceBlink >= alertThreshold * 0.7 
      ? '#fbbf24' // warning gold
      : '#10b981'; // healthy green

  return (
    <>
      {/* 1. Stare warning alert overlay */}
      {alerting && (
        <div style={{
          position: 'fixed', bottom: 24, right: 400, zIndex: 9999,
          background: 'linear-gradient(135deg, rgba(20, 20, 35, 0.95), rgba(239, 68, 68, 0.95))',
          borderRadius: 16, padding: '20px 24px', maxWidth: 340,
          boxShadow: '0 12px 40px rgba(239, 68, 68, 0.35)',
          animation: 'fadeInUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
          border: '1px solid rgba(255,255,255,0.15)',
          color: 'white',
          backdropFilter: 'blur(20px)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
            <div style={{ 
              width: 38, height: 38, borderRadius: '50%', 
              background: 'rgba(239, 68, 68, 0.2)', 
              display: 'flex', alignItems: 'center', justifyContent: 'center', 
              animation: 'pulse 1.2s infinite' 
            }}>
              <AlertTriangle size={20} color="#ef4444" />
            </div>
            <div>
              <p style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.01em' }}>Stare Alert! 👁</p>
              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)' }}>{timeSinceBlink}s without blinking</p>
            </div>
          </div>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.85)', marginBottom: 14, lineHeight: 1.5 }}>
            You are staring at the screen. Make a conscious choice to blink now to lubricate your eyes.
          </p>
          <button onClick={dismissAlert}
            style={{ 
              width: '100%', padding: '10px 0', 
              background: 'white', border: 'none', 
              borderRadius: 10, color: '#111827', 
              fontSize: 13, fontWeight: 700, cursor: 'pointer',
              transition: 'background 0.2s',
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
            }}
            onMouseEnter={e => e.currentTarget.style.background = '#f3f4f6'}
            onMouseLeave={e => e.currentTarget.style.background = 'white'}>
            Dismiss ✓
          </button>
        </div>
      )}

      {/* 2. Compact widget view OR fully expanded glassmorphic dashboard overlay */}
      {viewMode === 'compact' ? (
        <div style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 9000,
          background: 'rgba(10, 15, 30, 0.95)', backdropFilter: 'blur(25px)',
          border: '1px solid rgba(20, 184, 166, 0.3)', borderRadius: 20,
          boxShadow: '0 12px 36px rgba(0, 0, 0, 0.5)',
          width: minimized ? 'auto' : 360,
          transition: 'all 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
          overflow: 'hidden',
          fontFamily: 'system-ui, -apple-system, sans-serif'
        }}>
          {/* Header */}
          <div style={{ 
            padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10, 
            borderBottom: minimized ? 'none' : '1px solid rgba(255, 255, 255, 0.08)' 
          }}>
            <div style={{ 
              width: 8, height: 8, borderRadius: '50%', 
              background: active ? '#10b981' : '#9ca3af', 
              animation: active ? 'pulse 2s infinite' : 'none' 
            }} />
            {!minimized && (
              <span style={{ fontSize: 13, fontWeight: 700, color: 'white', flex: 1, letterSpacing: '0.02em' }}>
                Blink Monitor
              </span>
            )}
            
            {active && !minimized && (
              <button onClick={toggleViewMode} title="Expand Diagnostics"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#a0aec0', display: 'flex', alignItems: 'center', padding: 4 }}>
                <Maximize2 size={14} />
              </button>
            )}

            <button onClick={() => setMinimized(m => !m)} title={minimized ? "Open panel" : "Minimize panel"}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#14b8a6', display: 'flex', alignItems: 'center', padding: 4 }}>
              {minimized ? <Eye size={16} /> : <Minimize2 size={14} />}
            </button>

            <button onClick={() => { stopCamera(); setViewMode('compact'); setVisible(false); }} title="Close widget"
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#a0aec0', display: 'flex', alignItems: 'center', padding: 4 }}>
              <X size={14} />
            </button>
          </div>

          {/* Minimizable body panel */}
          {!minimized && (
            <div style={{ padding: 18 }}>
              {/* Custom canvas mirror container */}
              {active && (
                <div style={{ 
                  width: '100%', height: 220, borderRadius: 12, overflow: 'hidden', 
                  position: 'relative', marginBottom: 14, border: '1px solid rgba(20,184,166,0.3)',
                  background: 'black', boxShadow: 'inset 0 0 20px rgba(0,0,0,0.8)'
                }}>
                  {/* Realtime HTML5 mirrored camera stream canvas */}
                  <canvas ref={compactCanvasRef} width={360} height={270} style={{ 
                    width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)'
                  }} />
                  
                  {/* Dynamic tracking tag */}
                  <div style={{
                    position: 'absolute', top: 8, left: 8,
                    background: 'rgba(10,15,30,0.8)', padding: '4px 8px', borderRadius: 6,
                    fontSize: 10, color: faceDetected ? '#10b981' : '#ef4444',
                    fontWeight: 700, border: '1px solid rgba(255,255,255,0.08)',
                    zIndex: 10
                  }}>
                    {faceDetected ? '● TRACKING ACTIVE' : '● NO FACE DETECTED'}
                  </div>
                </div>
              )}

              {error && (
                <div style={{ 
                  padding: '10px 12px', background: 'rgba(239,68,68,0.1)', 
                  borderRadius: 8, fontSize: 12, color: '#f87171', marginBottom: 14,
                  border: '1px solid rgba(239,68,68,0.2)' 
                }}>
                  {error}
                </div>
              )}

              {active ? (
                <>
                  {/* Real-time blink metrics */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                    <div style={{ padding: '12px 14px', background: 'rgba(255,255,255,0.03)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.04)' }}>
                      <p style={{ fontSize: 10, color: '#a0aec0', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Blinks</p>
                      <p style={{ fontSize: 26, fontWeight: 800, color: '#14b8a6', margin: 0 }}>{blinkCount}</p>
                    </div>
                    <div style={{ padding: '12px 14px', background: 'rgba(255,255,255,0.03)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.04)' }}>
                      <p style={{ fontSize: 10, color: '#a0aec0', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Stare timer</p>
                      <p style={{ fontSize: 26, fontWeight: 800, color: timerColor, margin: 0 }}>{timeSinceBlink}s</p>
                    </div>
                  </div>

                  {/* Warning progress bar */}
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: 11, color: '#a0aec0' }}>Stare limit</span>
                      <span style={{ fontSize: 11, color: timerColor, fontWeight: 700 }}>{timeSinceBlink}/{alertThreshold}s</span>
                    </div>
                    <div style={{ height: 6, background: 'rgba(255,255,255,0.08)', borderRadius: 3 }}>
                      <div style={{ 
                        height: '100%', width: `${Math.min((timeSinceBlink / alertThreshold) * 100, 100)}%`, 
                        background: timerColor, borderRadius: 3, transition: 'all 0.3s ease' 
                      }} />
                    </div>
                  </div>

                  {/* Settings toggle inside widget */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => setSoundEnabled(!soundEnabled)} 
                        style={{ 
                          background: 'none', border: 'none', cursor: 'pointer', 
                          color: soundEnabled ? '#14b8a6' : '#718096', padding: 4 
                        }}>
                        {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                      </button>
                      <button onClick={() => setShowLandmarks(!showLandmarks)}
                        style={{ 
                          background: 'none', border: 'none', cursor: 'pointer', 
                          color: showLandmarks ? '#14b8a6' : '#718096', padding: 4 
                        }}
                        title="Toggle tracking outlines">
                        <Sparkles size={15} />
                      </button>
                    </div>
                    
                    <button onClick={toggleViewMode}
                      style={{ 
                        background: 'rgba(20,184,166,0.1)', border: '1px solid rgba(20,184,166,0.2)', 
                        borderRadius: 6, color: '#14b8a6', fontSize: 11, padding: '4px 8px', 
                        cursor: 'pointer', fontWeight: 600
                      }}>
                      Full Analyzer →
                    </button>
                  </div>

                  <button onClick={stopCamera}
                    style={{ 
                      width: '100%', padding: '10px 0', background: 'rgba(239,68,68,0.1)', 
                      border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, color: '#f87171', 
                      fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', 
                      alignItems: 'center', justifyContent: 'center', gap: 6 
                    }}>
                    <CameraOff size={14} /> Stop Monitoring
                  </button>
                </>
              ) : (
                <>
                  <p style={{ fontSize: 13, color: '#a0aec0', marginBottom: 16, lineHeight: 1.6, margin: '0 0 16px 0' }}>
                    Webcam eye tracker. Automatically alerts you if you stop blinking to protect eye hydration.
                  </p>
                  <button onClick={startCamera} disabled={loading}
                    style={{ 
                      width: '100%', padding: '12px 0', 
                      background: 'linear-gradient(135deg, #14b8a6, #3b82f6)', 
                      border: 'none', borderRadius: 10, color: 'white', 
                      fontSize: 13, fontWeight: 700, cursor: 'pointer', 
                      display: 'flex', alignItems: 'center', justifyContent: 'center', 
                      gap: 8, boxShadow: '0 4px 14px rgba(20,184,166,0.3)' 
                    }}>
                    {loading ? (
                      <>
                        <div style={{ 
                          width: 14, height: 14, border: '2px solid rgba(255,255,255,0.3)', 
                          borderTopColor: 'white', borderRadius: '50%', animation: 'spin 0.8s linear infinite' 
                        }} />
                        Initializing...
                      </>
                    ) : (
                      <>
                        <Camera size={14} />
                        Start Blink Monitor
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        /* 3. Fully Expanded state-of-the-art diagnostic dashboard overlay */
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
          background: 'rgba(5, 8, 20, 0.85)', backdropFilter: 'blur(30px)',
          zIndex: 9500, display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: 'fadeIn 0.25s ease', fontFamily: 'system-ui, -apple-system, sans-serif'
        }}>
          <div style={{
            background: 'rgba(10, 18, 42, 0.95)', border: '1px solid rgba(20, 184, 166, 0.25)',
            borderRadius: 24, boxShadow: '0 24px 72px rgba(0, 0, 0, 0.7)',
            width: '90%', maxWidth: 880, overflow: 'hidden', color: 'white',
            display: 'flex', flexDirection: 'column'
          }}>
            {/* Expanded Header */}
            <div style={{ 
              padding: '18px 26px', borderBottom: '1px solid rgba(255,255,255,0.06)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              background: 'rgba(255,255,255,0.01)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ 
                  width: 34, height: 34, borderRadius: '50%', background: 'rgba(20,184,166,0.15)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <Eye size={18} color="#14b8a6" />
                </div>
                <div>
                  <h2 style={{ fontSize: 17, fontWeight: 800, margin: 0, letterSpacing: '0.01em' }}>
                    Interactive Eye Blink Monitor & Diagnostics
                  </h2>
                  <p style={{ fontSize: 11, color: '#a0aec0', margin: 0, marginTop: 2 }}>
                    AI computer vision outlines your eyes to diagnose dry strain risk
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={toggleViewMode} title="Return to Compact Widget"
                  style={{ 
                    background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 10, color: '#a0aec0', display: 'flex', alignItems: 'center', 
                    padding: '8px 12px', gap: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600
                  }}>
                  <Minimize2 size={13} /> Compact Widget
                </button>
                <button onClick={() => { stopCamera(); setViewMode('compact'); }}
                  style={{ 
                    background: 'none', border: 'none', cursor: 'pointer', color: '#a0aec0',
                    display: 'flex', alignItems: 'center', padding: 6 
                  }}>
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Main Interactive Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 26, padding: 26 }}>
              {/* Left Column: Webcam Visualizer */}
              <div>
                <div style={{ 
                  width: '100%', aspectRatio: '4/3', borderRadius: 16, overflow: 'hidden',
                  position: 'relative', border: '2px solid rgba(20,184,166,0.35)',
                  background: 'black', boxShadow: '0 8px 30px rgba(0,0,0,0.5)'
                }}>
                  {/* Realtime HTML5 mirrored camera stream canvas */}
                  <canvas ref={expandedCanvasRef} width={640} height={480} style={{ 
                    width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)'
                  }} />

                  {/* Calibration Countdowns */}
                  {calibrating && (
                    <div style={{
                      position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                      background: 'rgba(10,15,30,0.85)', display: 'flex', flexDirection: 'column',
                      alignItems: 'center', justifyContent: 'center', zIndex: 10
                    }}>
                      <RefreshCw size={44} color="#14b8a6" style={{ animation: 'spin 2s linear infinite', marginBottom: 14 }} />
                      <h3 style={{ margin: 0, fontSize: 20 }}>Calibrating Eyes...</h3>
                      <p style={{ color: '#a0aec0', fontSize: 13, marginTop: 4, width: '70%', textAlign: 'center' }}>
                        Look naturally at the camera and open your eyes.
                      </p>
                      <div style={{ fontSize: 32, fontWeight: 900, color: '#14b8a6', marginTop: 12 }}>
                        {calibrationSeconds}s
                      </div>
                    </div>
                  )}

                  {/* Live Status Indicators */}
                  <div style={{
                    position: 'absolute', bottom: 12, left: 12,
                    background: 'rgba(10,15,30,0.85)', padding: '6px 12px', borderRadius: 8,
                    fontSize: 11, color: faceDetected ? '#10b981' : '#ef4444',
                    fontWeight: 700, border: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex', alignItems: 'center', gap: 6,
                    zIndex: 10
                  }}>
                    <span style={{ 
                      display: 'inline-block', width: 6, height: 6, borderRadius: '50%',
                      background: faceDetected ? '#10b981' : '#ef4444',
                      animation: faceDetected ? 'pulse 1.5s infinite' : 'none'
                    }} />
                    {faceDetected ? 'FACE TRACKED' : 'NO FACE DETECTED'}
                  </div>

                  <div style={{
                    position: 'absolute', bottom: 12, right: 12,
                    background: 'rgba(10,15,30,0.85)', padding: '6px 12px', borderRadius: 8,
                    fontSize: 11, color: 'white', fontWeight: 600,
                    border: '1px solid rgba(255,255,255,0.08)',
                    zIndex: 10
                  }}>
                    Live EAR: <strong style={{ color: currentEAR < earThreshold ? '#ef4444' : '#14b8a6' }}>{currentEAR.toFixed(3)}</strong>
                  </div>
                </div>

                {/* Tracking controls */}
                <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                  <button onClick={startCalibration}
                    style={{
                      flex: 1, padding: '10px 0', background: 'rgba(255,255,255,0.06)',
                      border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10,
                      color: 'white', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                    }}>
                    <RefreshCw size={13} />
                    Auto-Calibrate Sensitivity
                  </button>
                  
                  <button onClick={stopCamera}
                    style={{
                      padding: '10px 16px', background: 'rgba(239,68,68,0.1)',
                      border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10,
                      color: '#f87171', fontSize: 12, fontWeight: 700, cursor: 'pointer'
                    }}>
                    Stop Monitor
                  </button>
                </div>
              </div>

              {/* Right Column: Diagnostic Dashboard */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                
                {/* 15-Second Test Panel */}
                <div style={{
                  background: 'linear-gradient(135deg, rgba(20,184,166,0.12), rgba(59,130,246,0.06))',
                  border: '1px solid rgba(20,184,166,0.22)', borderRadius: 16, padding: 18
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Heart size={16} color="#14b8a6" />
                      <span style={{ fontWeight: 800, fontSize: 14 }}>15s Blink Diagnostic Test</span>
                    </div>
                    {testModeActive && (
                      <span style={{ 
                        background: '#ef4444', color: 'white', padding: '3px 8px', 
                        borderRadius: 6, fontSize: 11, fontWeight: 700, animation: 'pulse 1s infinite'
                      }}>
                        TESTING: {testSecondsLeft}s
                      </span>
                    )}
                  </div>

                  {testModeActive ? (
                    <div style={{ textAlign: 'center', padding: '14px 0' }}>
                      <p style={{ color: '#a0aec0', fontSize: 12, margin: '0 0 8px 0' }}>
                        Keep looking naturally at the screen. Blink whenever normal.
                      </p>
                      <div style={{ fontSize: 44, fontWeight: 900, color: '#14b8a6', margin: '4px 0' }}>
                        {testBlinkCount}
                      </div>
                      <p style={{ fontSize: 11, color: '#a0aec0', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Blinks Detected
                      </p>
                    </div>
                  ) : testResult ? (
                    /* Diagnostic Report Output */
                    <div style={{ animation: 'fadeIn 0.3s' }}>
                      <div style={{ 
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '10px 14px', background: `${testResult.color}15`,
                        border: `1px solid ${testResult.color}35`, borderRadius: 10, marginBottom: 10
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <ShieldCheck size={16} color={testResult.color} />
                          <span style={{ fontWeight: 700, fontSize: 13, color: testResult.color }}>
                            {testResult.rating}
                          </span>
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 700 }}>
                          Blinks count: {testResult.count}
                        </span>
                      </div>
                      <p style={{ fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.5, margin: '0 0 14px 0' }}>
                        {testResult.message}
                      </p>
                      <button onClick={startBlinkTest}
                        style={{
                          width: '100%', padding: '10px 0', background: 'rgba(255,255,255,0.06)',
                          border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8,
                          color: 'white', fontSize: 12, fontWeight: 700, cursor: 'pointer'
                        }}>
                        Restart 15-Second Test
                      </button>
                    </div>
                  ) : (
                    <div>
                      <p style={{ fontSize: 12.5, color: '#a0aec0', lineHeight: 1.5, margin: '0 0 14px 0' }}>
                        Run a quick 15-second scientific diagnostic of your eye health. The algorithm tracks your natural blink frequency and flags if you are at risk of Dry Eye Syndrome.
                      </p>
                      <button onClick={startBlinkTest}
                        style={{
                          width: '100%', padding: '11px 0', background: 'linear-gradient(135deg, #14b8a6, #0284c7)',
                          border: 'none', borderRadius: 8, color: 'white', fontSize: 12,
                          fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center',
                          justifyContent: 'center', gap: 6, boxShadow: '0 4px 10px rgba(20,184,166,0.2)'
                        }}>
                        <Play size={12} fill="white" /> Start 15s Diagnostic
                      </button>
                    </div>
                  )}
                </div>

                {/* Session Statistics */}
                <div style={{
                  background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)',
                  borderRadius: 16, padding: 18
                }}>
                  <span style={{ fontWeight: 800, fontSize: 13, display: 'block', marginBottom: 12, textTransform: 'uppercase', color: '#a0aec0', letterSpacing: '0.05em' }}>
                    Session Stats (Continuous Mode)
                  </span>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                    <div style={{ 
                      padding: 14, background: 'rgba(0,0,0,0.15)', borderRadius: 10,
                      border: '1px solid rgba(255,255,255,0.03)'
                    }}>
                      <div style={{ fontSize: 10, color: '#a0aec0', marginBottom: 4 }}>Total Blinks</div>
                      <div style={{ fontSize: 24, fontWeight: 900, color: '#14b8a6' }}>{blinkCount}</div>
                    </div>
                    
                    <div style={{ 
                      padding: 14, background: 'rgba(0,0,0,0.15)', borderRadius: 10,
                      border: '1px solid rgba(255,255,255,0.03)'
                    }}>
                      <div style={{ fontSize: 10, color: '#a0aec0', marginBottom: 4 }}>Average Blink Rate</div>
                      <div style={{ fontSize: 24, fontWeight: 900, color: '#3b82f6' }}>
                        {blinkCount === 0 ? '0' : ((blinkCount / (timeSinceBlink + 1)) * 60).toFixed(1)} <span style={{ fontSize: 11, fontWeight: 400, color: '#a0aec0' }}>/ min</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Settings & Calibrations */}
                <div style={{
                  background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)',
                  borderRadius: 16, padding: 18
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Settings size={15} color="#a0aec0" />
                      <span style={{ fontWeight: 800, fontSize: 13, textTransform: 'uppercase', color: '#a0aec0', letterSpacing: '0.05em' }}>
                        Configurations
                      </span>
                    </div>
                    <button onClick={() => setShowSettings(!showSettings)}
                      style={{ 
                        background: 'none', border: 'none', color: '#14b8a6', 
                        cursor: 'pointer', fontSize: 12, fontWeight: 600 
                      }}>
                      {showSettings ? 'Hide' : 'Configure'}
                    </button>
                  </div>

                  {showSettings ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, animation: 'fadeIn 0.2s' }}>
                      {/* EAR Threshold slider */}
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#a0aec0', marginBottom: 4 }}>
                          <span>Eye Close EAR threshold:</span>
                          <strong style={{ color: '#14b8a6' }}>{earThreshold}</strong>
                        </div>
                        <input type="range" min="0.15" max="0.30" step="0.01" 
                          value={earThreshold} 
                          onChange={(e) => setEarThreshold(parseFloat(e.target.value))}
                          style={{ width: '100%', accentColor: '#14b8a6', cursor: 'pointer' }} />
                        <span style={{ fontSize: 9.5, color: '#cbd5e1', display: 'block', marginTop: 2 }}>
                          *Tip: If the count triggers when eyes are open, slide left. If blinks aren't captured, slide right.
                        </span>
                      </div>

                      {/* Stare alert threshold */}
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#a0aec0', marginBottom: 4 }}>
                          <span>Stare alert threshold:</span>
                          <strong style={{ color: '#fbbf24' }}>{alertThreshold} seconds</strong>
                        </div>
                        <input type="range" min="8" max="25" step="1" 
                          value={alertThreshold} 
                          onChange={(e) => setAlertThreshold(parseInt(e.target.value))}
                          style={{ width: '100%', accentColor: '#fbbf24', cursor: 'pointer' }} />
                      </div>

                      {/* Preference Toggles */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 4 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                          <input type="checkbox" checked={soundEnabled} onChange={() => setSoundEnabled(!soundEnabled)}
                            style={{ accentColor: '#14b8a6' }} />
                          Sound Alerts Chime
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                          <input type="checkbox" checked={showLandmarks} onChange={() => setShowLandmarks(!showLandmarks)}
                            style={{ accentColor: '#14b8a6' }} />
                          Draw Face Outlines
                        </label>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#cbd5e1' }}>
                      <span>Bleep Chime: <strong style={{ color: '#10b981' }}>{soundEnabled ? 'ENABLED' : 'MUTED'}</strong></span>
                      <span>Outlines: <strong style={{ color: '#10b981' }}>{showLandmarks ? 'SHOWN' : 'HIDDEN'}</strong></span>
                      <span>EAR Threshold: <strong style={{ color: '#14b8a6' }}>{earThreshold}</strong></span>
                    </div>
                  )}
                </div>

              </div>
            </div>

            {/* Diagnostics footer info */}
            <div style={{
              padding: '14px 26px', background: 'rgba(0,0,0,0.2)',
              borderTop: '1px solid rgba(255,255,255,0.04)', display: 'flex',
              justifyContent: 'space-between', fontSize: 11, color: '#cbd5e1'
            }}>
              <span>🔒 100% Client-Side Privacy: Video frames are computed locally and never sent to any server.</span>
              <span>Built using Google MediaPipe FaceMesh</span>
            </div>

          </div>
        </div>
      )}

      {/* Persistent, off-screen mirrored HTML5 camera stream element */}
      <video 
        ref={videoRef} 
        style={{ position: 'fixed', top: -9999, left: -9999, width: 640, height: 480, opacity: 0 }} 
        muted 
        playsInline 
      />

      {/* Embedded Spinner Keyframes Styles */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.1); opacity: 0.7; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
    </>
  );
}
