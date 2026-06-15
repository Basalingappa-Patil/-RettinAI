import React, { useState, useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { predictAPI } from '../../services/api';
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar,
  ResponsiveContainer, Tooltip,
} from 'recharts';
import { Upload, X, Zap, Download, AlertTriangle, CheckCircle, RefreshCw, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';

// ── Image validation helper ────────────────────────────────────────────────────
// Checks if the uploaded image looks like an OCT/medical grayscale scan.
// Returns { valid: bool, reason: string }
async function validateOCTImage(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      // Sample a 100×100 portion from the center
      const sampleSize = 100;
      canvas.width  = sampleSize;
      canvas.height = sampleSize;
      const ctx = canvas.getContext('2d');
      const sx  = Math.max(0, (img.naturalWidth  - sampleSize) / 2);
      const sy  = Math.max(0, (img.naturalHeight - sampleSize) / 2);
      ctx.drawImage(img, sx, sy, sampleSize, sampleSize, 0, 0, sampleSize, sampleSize);
      const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

      let totalR = 0, totalG = 0, totalB = 0;
      let lowSatCount = 0;
      const numPixels = sampleSize * sampleSize;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        totalR += r; totalG += g; totalB += b;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const saturation = max === 0 ? 0 : (max - min) / max;
        if (saturation < 0.25) lowSatCount++;
      }

      const avgR = totalR / numPixels;
      const avgG = totalG / numPixels;
      const avgB = totalB / numPixels;
      // Grayscale-ish images: R≈G≈B within ±35
      const rg   = Math.abs(avgR - avgG);
      const rb   = Math.abs(avgR - avgB);
      const gb   = Math.abs(avgG - avgB);
      const isGrayscale = rg < 35 && rb < 35 && gb < 35;
      // Most pixels have low saturation
      const lowSatFrac = lowSatCount / numPixels;
      const looksGrayscale = isGrayscale || lowSatFrac > 0.72;

      URL.revokeObjectURL(url);

      if (!looksGrayscale) {
        resolve({
          valid:  false,
          reason: '❌ This does not appear to be an OCT retinal scan. Please upload a genuine grayscale OCT eye image. Colorful photos, screenshots, or other documents are not supported.',
        });
      } else {
        resolve({ valid: true, reason: '' });
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ valid: false, reason: 'Could not read the image file. Please try a different image.' });
    };
    img.src = url;
  });
}

const CLASS_INFO = {
  CNV:    { color: '#f87171', bg: 'rgba(239,68,68,0.1)',   icon: '🔴', label: 'Choroidal Neovascularization',
            desc: 'Abnormal blood vessel growth beneath the retina. Urgent ophthalmological review is recommended.',
            precautions: ['Seek immediate ophthalmologist evaluation', 'Anti-VEGF injections may be required', 'Avoid smoking', 'Monitor with Amsler grid daily', 'Protect eyes from UV light'],
            badge: 'badge-cnv' },
  DME:    { color: '#fbbf24', bg: 'rgba(245,158,11,0.1)',  icon: '🟡', label: 'Diabetic Macular Edema',
            desc: 'Fluid accumulation in the macular region due to diabetic retinopathy. Consult a retinal specialist.',
            precautions: ['Maintain strict blood glucose control', 'Control blood pressure (<130/80)', 'Control cholesterol levels', 'Regular dilated eye exams every 6 months', 'Avoid smoking and alcohol'],
            badge: 'badge-dme' },
  DRUSEN: { color: '#a78bfa', bg: 'rgba(139,92,246,0.1)',  icon: '🟣', label: 'Drusen Deposits (AMD)',
            desc: 'Early indicator of Age-Related Macular Degeneration. Schedule regular follow-up eye exams.',
            precautions: ['Annual dilated eye exams', 'AREDS2 supplements (consult doctor)', 'Eat leafy greens and omega-3 rich foods', 'Protect eyes from UV light', 'Avoid smoking'],
            badge: 'badge-drusen' },
  NORMAL: { color: '#4ade80', bg: 'rgba(34,197,94,0.1)',   icon: '🟢', label: 'Normal Retina',
            desc: 'No pathological changes detected. Continue routine annual eye check-ups.',
            precautions: ['Annual dilated eye exams', 'Eat a balanced diet rich in vitamins A, C, E', 'Wear UV-protective sunglasses', 'Follow the 20-20-20 rule for screen use', 'Stay hydrated'],
            badge: 'badge-normal' },
};

function ScanOverlay() {
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(10,15,30,0.88)', borderRadius: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, zIndex: 10 }}>
      <div style={{ position: 'relative', width: 110, height: 110 }}>
        {[1, 2, 3].map(i => (
          <div key={i} style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px solid #14b8a6', opacity: 0.3, animation: `pulse-ring ${i * 0.7}s ease-out infinite`, animationDelay: `${i * 0.2}s` }} />
        ))}
        <div style={{ position: 'absolute', inset: 10, borderRadius: '50%', border: '2px solid #14b8a6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Zap size={30} color="#14b8a6" />
        </div>
        <div className="scan-line" />
      </div>
      <div style={{ textAlign: 'center' }}>
        <p style={{ color: '#14b8a6', fontWeight: 700, fontSize: 16 }}>AI Analysis Running</p>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, marginTop: 4 }}>VGG16 inference in progress...</p>
      </div>
    </div>
  );
}

function ImageCompareSlider({ original, modified }) {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef(null);

  const handleMove = useCallback((clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percentage);
  }, []);

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return;
    handleMove(e.clientX);
  }, [isDragging, handleMove]);

  const handleTouchMove = useCallback((e) => {
    if (!isDragging) return;
    if (e.touches[0]) {
      handleMove(e.touches[0].clientX);
    }
  }, [isDragging, handleMove]);

  React.useEffect(() => {
    const handleMouseUp = () => setIsDragging(false);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('touchend', handleMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onTouchMove={handleTouchMove}
      style={{
        position: 'relative',
        width: '100%',
        height: 300,
        borderRadius: 12,
        overflow: 'hidden',
        cursor: 'ew-resize',
        userSelect: 'none',
        background: '#000',
      }}
    >
      {/* Heatmap Image (Background) */}
      <img
        src={modified}
        alt="Grad-CAM Heatmap"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
          pointerEvents: 'none',
        }}
      />

      {/* Original Image (Foreground, clipped) */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          clipPath: `polygon(0 0, ${sliderPosition}% 0, ${sliderPosition}% 100%, 0 100%)`,
          pointerEvents: 'none',
        }}
      >
        <img
          src={original}
          alt="Original OCT"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
          }}
        />
      </div>

      {/* Slider Bar/Handle */}
      <div
        onMouseDown={(e) => { e.preventDefault(); setIsDragging(true); }}
        onTouchStart={() => setIsDragging(true)}
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: `calc(${sliderPosition}% - 2px)`,
          width: 4,
          background: '#14b8a6',
          boxShadow: '0 0 10px rgba(20,184,166,0.8)',
          cursor: 'ew-resize',
          zIndex: 5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: '#14b8a6',
          border: '3px solid #0f172a',
          boxShadow: '0 0 10px rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          fontWeight: 'bold',
          fontSize: 12,
        }}>
          ⇄
        </div>
      </div>

      {/* Labels */}
      <div style={{ position: 'absolute', bottom: 8, left: 8, background: 'rgba(0,0,0,0.6)', padding: '2px 8px', borderRadius: 4, fontSize: 10, color: '#fff', pointerEvents: 'none', zIndex: 4 }}>
        Original Scan
      </div>
      <div style={{ position: 'absolute', bottom: 8, right: 8, background: 'rgba(0,0,0,0.6)', padding: '2px 8px', borderRadius: 4, fontSize: 10, color: '#fff', pointerEvents: 'none', zIndex: 4 }}>
        AI Grad-CAM
      </div>
    </div>
  );
}

function generateReportText(result, filename) {
  const probs = result.probabilities || {};
  const content = `RETINAAI - MEDICAL DIAGNOSTIC REPORT
=====================================
Generated: ${new Date().toLocaleString()}

PATIENT SCAN: ${filename}

AI DIAGNOSIS
------------
Condition:  ${result.predicted_class}
Confidence: ${(result.confidence * 100).toFixed(1)}%

CLASS PROBABILITIES
-------------------
${Object.entries(probs).map(([k, v]) => `${k.padEnd(8)}: ${(v * 100).toFixed(2)}%`).join('\n')}

CLINICAL NOTE
-------------
${CLASS_INFO[result.predicted_class]?.desc || ''}

PRECAUTIONS
-----------
${(CLASS_INFO[result.predicted_class]?.precautions || []).map(p => `• ${p}`).join('\n')}

---
DISCLAIMER: This AI report is for clinical decision support only.
Always consult a qualified ophthalmologist for medical diagnosis.
RetinaScan AI Platform`.trim();

  const blob = new Blob([content], { type: 'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `RetinaScan_Report_${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Predict() {
  const { user }     = useAuth();
  const { theme }    = useTheme();
  const isLight      = theme === 'light';
  const [file, setFile]             = useState(null);
  const [preview, setPreview]       = useState(null);
  const [result, setResult]         = useState(null);
  const [scanning, setScanning]     = useState(false);
  const [validating, setValidating] = useState(false);
  const [error, setError]           = useState(null);
  const previewUrlRef               = useRef(null);

  const onDrop = useCallback((accepted, rejected) => {
    if (rejected.length) { toast.error('Invalid file. Use JPG or PNG under 10 MB.'); return; }
    const f = accepted[0];
    if (!f) return;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(f);
    previewUrlRef.current = url;
    setFile(f);
    setPreview(url);
    setResult(null);
    setError(null);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/jpeg': [], 'image/png': [], 'image/jpg': [] },
    maxSize: 10 * 1024 * 1024,
    maxFiles: 1,
  });

  const handlePredict = async () => {
    if (!file || !user) return;

    // ── Step 1: Validate the image looks like an OCT scan ──
    setValidating(true);
    setError(null);
    const validation = await validateOCTImage(file);
    setValidating(false);
    if (!validation.valid) {
      setError(validation.reason);
      toast.error('Invalid image — please upload an OCT retinal scan.');
      return;
    }

    // ── Step 2: Run AI prediction ──
    setScanning(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const { data } = await predictAPI.upload(formData);
      setResult(data);
      toast.success(`Analysis complete — ${data.predicted_class} detected!`);
    } catch (err) {
      const msg = err.response?.data?.error || 'Prediction failed. Ensure the ML service is running.';
      setError(msg);
      toast.error(msg);
    } finally {
      setScanning(false);
    }
  };

  const handleClear = () => {
    if (previewUrlRef.current) { URL.revokeObjectURL(previewUrlRef.current); previewUrlRef.current = null; }
    setFile(null); setPreview(null); setResult(null); setError(null);
  };

  const info    = result ? CLASS_INFO[result.predicted_class] : null;
  const probData = result
    ? Object.entries(result.probabilities).map(([name, value]) => ({ name, value: parseFloat((value * 100).toFixed(2)) }))
    : [];
  const confPct = result ? (result.confidence * 100).toFixed(1) : 0;

  return (
    <DashboardLayout title="New Retinal Scan">
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: result ? '1fr 1fr' : '1fr', gap: 24, alignItems: 'start' }}>

          {/* ── Upload Panel ── */}
          <div className="glass-card" style={{ padding: 28 }}>
            <h2 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>Upload OCT Retinal Scan</h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>JPG · JPEG · PNG &nbsp;|&nbsp; Max 10 MB</p>

            {!preview ? (
              <div {...getRootProps()} className={`upload-zone ${isDragActive ? 'dragging' : ''}`}>
                <input {...getInputProps()} />
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 68, height: 68, borderRadius: '50%', background: 'rgba(20,184,166,0.1)', border: '1px solid rgba(20,184,166,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Upload size={30} color="#14b8a6" />
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {isDragActive ? 'Drop it here!' : 'Drag & drop or click to browse'}
                    </p>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>OCT retinal scan image</p>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ position: 'relative' }}>
                {result && result.gradcam_path ? (
                  <ImageCompareSlider original={preview} modified={result.gradcam_path} />
                ) : (
                  <img src={preview} alt="OCT scan preview"
                    style={{ width: '100%', borderRadius: 12, objectFit: 'contain', maxHeight: 300, background: '#000', display: 'block' }} />
                )}
                {scanning && <ScanOverlay />}
                <button onClick={handleClear}
                  style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.7)', border: 'none', borderRadius: '50%', width: 28, height: 28, cursor: 'pointer', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 11 }}>
                  <X size={14} />
                </button>
              </div>
            )}

            {file && (
              <div style={{ marginTop: 12, padding: '9px 13px', background: 'rgba(255,255,255,0.04)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{file.name}</span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 8, flexShrink: 0 }}>{(file.size / 1024).toFixed(0)} KB</span>
              </div>
            )}

            {error && (
              <div style={{ marginTop: 12, padding: '10px 14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, fontSize: 13, color: '#f87171' }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
              <button onClick={handlePredict} disabled={!file || scanning || validating} className="btn-primary"
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                {validating
                  ? <><div className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />Validating image...</>
                  : scanning
                    ? <><div className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />Analyzing...</>
                    : <><Zap size={16} />Run AI Analysis</>}
              </button>
              {result && (
                <>
                  <button onClick={() => { generateReportText(result, file?.name); toast.success('Report downloaded!'); }}
                    className="btn-secondary" title="Download Report"
                    style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '11px 16px' }}>
                    <Download size={15} />
                  </button>
                  <button onClick={handleClear} title="New scan"
                    style={{ padding: '11px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: 10, cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
                    <RefreshCw size={15} />
                  </button>
                </>
              )}
            </div>

            <div style={{ marginTop: 18, padding: '12px 14px', background: 'rgba(20,184,166,0.06)', borderRadius: 10, border: '1px solid rgba(20,184,166,0.15)' }}>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.65 }}>
                🧠 <strong style={{ color: 'var(--accent-teal)' }}>VGG16 Transfer Learning</strong> — Input: 256×256 · VGG16 preprocessing · Softmax → 4 classes: CNV, DME, DRUSEN, NORMAL
              </p>
            </div>
          </div>

          {/* ── Results Panel ── */}
          {result && info && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, animation: 'fadeInUp 0.4s ease' }}>

              {/* Main result card */}
              <div className="glass-card" style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
                  <div style={{ width: 48, height: 48, borderRadius: '50%', background: info.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>
                    {info.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>AI Prediction</p>
                    <p style={{ fontSize: 24, fontWeight: 900, color: info.color, lineHeight: 1.2 }}>{result.predicted_class}</p>
                    <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{info.label}</p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Confidence</p>
                    <p style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>{confPct}%</p>
                  </div>
                </div>

                <div className="confidence-bar-track" style={{ height: 10, marginBottom: 14 }}>
                  <div className="confidence-bar-fill" style={{ width: `${confPct}%`, background: `linear-gradient(90deg, ${info.color}, ${info.color}88)` }} />
                </div>

                <span className={`badge ${info.badge}`} style={{ marginBottom: 12, display: 'inline-flex' }}>{result.predicted_class}</span>

                <div style={{ background: info.bg, border: `1px solid ${info.color}33`, borderRadius: 10, padding: '12px 14px', display: 'flex', gap: 10, marginBottom: 14 }}>
                  {result.predicted_class === 'NORMAL'
                    ? <CheckCircle size={15} color={info.color} style={{ flexShrink: 0, marginTop: 2 }} />
                    : <AlertTriangle size={15} color={info.color} style={{ flexShrink: 0, marginTop: 2 }} />
                  }
                  <p style={{ fontSize: 13, color: info.color, lineHeight: 1.6 }}>{info.desc}</p>
                </div>

                {/* Physician Precautions */}
                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-glass)', borderRadius: 10, padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <MessageSquare size={14} color="var(--accent-teal)" />
                    <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Physician Recommendations</p>
                  </div>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {info.precautions.map((p, i) => (
                      <li key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                        <span style={{ color: 'var(--accent-teal)', fontSize: 13, flexShrink: 0, marginTop: 1 }}>•</span>
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Probability radar */}
              <div className="glass-card" style={{ padding: 20 }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 2 }}>Probability Distribution</h3>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 14 }}>Confidence across all 4 classes</p>
                <ResponsiveContainer width="100%" height={190}>
                  <RadarChart data={probData}>
                    <PolarGrid stroke={isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)'} />
                    <PolarAngleAxis dataKey="name" tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }} />
                    <Radar name="Probability" dataKey="value" stroke="#14b8a6" fill="#14b8a6" fillOpacity={0.25} />
                    <Tooltip formatter={v => [`${v.toFixed(2)}%`, 'Confidence']}
                      contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-glass)', borderRadius: 8, fontSize: 12, color: 'var(--text-primary)' }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>

              {/* Bar breakdown */}
              <div className="glass-card" style={{ padding: 20 }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 14 }}>Class Breakdown</h3>
                {Object.entries({ CNV: '#f87171', DME: '#fbbf24', DRUSEN: '#a78bfa', NORMAL: '#4ade80' }).map(([cls, clr]) => {
                  const pct = ((result.probabilities[cls] || 0) * 100).toFixed(2);
                  return (
                    <div key={cls} style={{ marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>{cls}</span>
                        <span style={{ fontSize: 12, color: clr, fontWeight: 600 }}>{pct}%</span>
                      </div>
                      <div className="confidence-bar-track">
                        <div className="confidence-bar-fill" style={{ width: `${pct}%`, background: clr }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
