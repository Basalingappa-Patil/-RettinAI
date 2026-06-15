import React from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout';
import Reveal from '../../components/Reveal';
import { useAuth } from '../../contexts/AuthContext';
import RadialOrbitalTimeline from '@/components/ui/radial-orbital-timeline';
import heroVideo from '../../assets/video.mp4';
import posterImg from '../../assets/hero.png';
import {
  Eye, Upload, Activity, AlertTriangle, CheckCircle, Sparkles, Zap,
  MessageSquare, ShieldCheck, FileText, ArrowRight, Camera, BrainCircuit,
} from 'lucide-react';

const DISPLAY_FONT = "'Inter Tight', 'Inter', system-ui, sans-serif";

/* ── Eye-condition data for the orbital timeline ── */
const CONDITION_TIMELINE = [
  { id: 1, title: 'Normal', date: 'Healthy', category: 'Baseline', icon: CheckCircle, relatedIds: [5], status: 'completed', energy: 10,
    content: 'No pathological changes detected. A healthy retina with clear macular structure. Routine annual screening is recommended.' },
  { id: 2, title: 'Drusen', date: 'Early AMD', category: 'Early', icon: Sparkles, relatedIds: [3, 5], status: 'pending', energy: 40,
    content: 'Yellow deposits beneath the retina — an early indicator of Age-related Macular Degeneration. Often asymptomatic; monitor regularly.' },
  { id: 3, title: 'DME', date: 'Diabetic', category: 'Monitored', icon: Activity, relatedIds: [2, 4, 5], status: 'in-progress', energy: 70,
    content: 'Diabetic Macular Edema — fluid build-up in the macula from diabetic retinopathy. Requires prompt specialist review and glucose control.' },
  { id: 4, title: 'CNV', date: 'Urgent', category: 'Critical', icon: AlertTriangle, relatedIds: [3, 5], status: 'completed', energy: 95,
    content: 'Choroidal Neovascularization — abnormal vessel growth that can cause rapid vision loss. Urgent anti-VEGF treatment is typically needed.' },
  { id: 5, title: 'VGG16 AI', date: 'Engine', category: 'Model', icon: BrainCircuit, relatedIds: [1, 2, 3, 4], status: 'in-progress', energy: 100,
    content: 'Our transfer-learning VGG16 model classifies each OCT scan into CNV, DME, Drusen, or Normal with ~96% accuracy in under 2 seconds.' },
];

const STATS = [
  { value: '96%',  label: 'Diagnostic accuracy' },
  { value: '4',    label: 'Conditions detected' },
  { value: '< 2s', label: 'Result time' },
  { value: '24/7', label: 'AI availability' },
];

function SectionHeading({ kicker, title, sub }) {
  return (
    <div style={{ marginBottom: 28 }}>
      {kicker && (
        <span style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-coral)' }}>{kicker}</span>
      )}
      <h2 style={{ fontFamily: DISPLAY_FONT, fontSize: 'clamp(28px, 4vw, 45px)', fontWeight: 400, letterSpacing: '-0.02em', lineHeight: 1.1, color: 'var(--text-primary)', marginTop: 8 }}>{title}</h2>
      {sub && <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 10, maxWidth: 560, lineHeight: 1.5 }}>{sub}</p>}
    </div>
  );
}

function FeatureCard({ icon: Icon, title, desc, action, accent }) {
  return (
    <div className="surface-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
      <div style={{ width: 44, height: 44, borderRadius: 11, background: `${accent}1a`, border: `1px solid ${accent}33`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={21} color={accent} />
      </div>
      <div style={{ flex: 1 }}>
        <h3 style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--text-primary)', marginBottom: 5 }}>{title}</h3>
        <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.55 }}>{desc}</p>
      </div>
      {action}
    </div>
  );
}

export default function Overview() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const openBlinkMonitor = () => window.dispatchEvent(new CustomEvent('toggle-blink-monitor'));
  const openChatbot      = () => window.dispatchEvent(new CustomEvent('toggle-chatbot'));

  const ghostBtn = {
    display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 600,
    padding: '13px 22px', borderRadius: 9999, cursor: 'pointer', textDecoration: 'none',
    border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(255,255,255,0.06)', color: '#fff',
    letterSpacing: '-0.01em', transition: 'all 0.2s',
  };
  const cardGhostBtn = {
    display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600,
    padding: '9px 14px', borderRadius: 9999, cursor: 'pointer', textDecoration: 'none',
    border: '1px solid var(--border-glass)', background: 'rgba(255,255,255,0.04)', color: 'var(--text-secondary)',
  };

  return (
    <DashboardLayout>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>

        {/* ── Cinematic full-bleed video hero ── */}
        <section style={{
          position: 'relative', overflow: 'hidden',
          width: '100vw', left: '50%', marginLeft: '-50vw',
          marginTop: -32, marginBottom: 64,
          height: 'calc(100vh - 92px)', minHeight: 480,
        }}>
          <video
            src={heroVideo}
            poster={posterImg}
            autoPlay muted loop playsInline
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
          />
          {/* Dark cinematic scrim for legibility */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(8,12,22,0.45) 0%, rgba(8,12,22,0.25) 45%, rgba(8,12,22,0.85) 100%)' }} />

          <div className="fade-in-up" style={{ position: 'relative', zIndex: 2, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 clamp(20px, 5vw, 60px)' }}>
            <span style={{ fontFamily: 'monospace', fontSize: 12, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.75)', marginBottom: 22 }}>
              AI-Powered Retinal Diagnostics
            </span>
            <h1 style={{ fontFamily: DISPLAY_FONT, fontSize: 'clamp(40px, 7vw, 72px)', fontWeight: 400, letterSpacing: '-0.025em', lineHeight: 1.0, color: '#fff' }}>
              Welcome back,<br />
              <span style={{ color: 'var(--color-coral)' }}>{user?.username || 'Doctor'}</span>.
            </h1>
            <p style={{ fontSize: 'clamp(15px, 1.6vw, 18px)', color: 'rgba(255,255,255,0.72)', lineHeight: 1.5, maxWidth: 520, marginTop: 22 }}>
              Deep-learning OCT analysis that surfaces CNV, DME, Drusen and Normal tissue in seconds — with a live eye-strain monitor and an AI health assistant.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 30 }}>
              <button onClick={() => navigate('/predict')} className="btn-coral">
                Run a New Scan <ArrowRight size={17} />
              </button>
              <button onClick={() => navigate('/dashboard')} style={ghostBtn}
                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.14)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}>
                <Activity size={16} /> Go to Dashboard
              </button>
            </div>
            {/* Trust badge row */}
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 'clamp(14px, 3vw, 30px)', marginTop: 34, fontFamily: 'monospace', fontSize: 12, letterSpacing: '0.06em', color: 'rgba(255,255,255,0.6)' }}>
              <span>96% ACCURACY</span><span>·</span><span>4 CONDITIONS</span><span>·</span><span>&lt; 2S RESULTS</span><span>·</span><span>CLINICAL-GRADE AI</span>
            </div>
          </div>
        </section>

        {/* ── Stats strip ── */}
        <Reveal>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 0, margin: '60px 0', border: '1px solid var(--border-glass)', borderRadius: 16, overflow: 'hidden' }}>
            {STATS.map((s, i) => (
              <div key={s.label} style={{ padding: '26px 22px', textAlign: 'center', borderRight: i < STATS.length - 1 ? '1px solid var(--border-glass)' : 'none' }}>
                <div style={{ fontFamily: DISPLAY_FONT, fontSize: 34, fontWeight: 400, letterSpacing: '-0.02em', color: 'var(--text-primary)', lineHeight: 1 }}>{s.value}</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </Reveal>

        {/* ── Conditions (dynamic orbital timeline) ── */}
        <Reveal>
          <div style={{ textAlign: 'center' }}>
            <span style={{ fontFamily: 'monospace', fontSize: 12, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-coral)' }}>What we detect</span>
            <h2 style={{ fontFamily: DISPLAY_FONT, fontSize: 'clamp(28px, 4vw, 45px)', fontWeight: 400, letterSpacing: '-0.02em', lineHeight: 1.1, color: 'var(--text-primary)', marginTop: 8 }}>Understand the conditions</h2>
            <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 10, maxWidth: 560, margin: '10px auto 0', lineHeight: 1.5 }}>
              Tap any node to explore each retinal condition our AI detects, its severity, and how they relate.
            </p>
          </div>
          <div style={{ position: 'relative', height: 560, borderRadius: 24, overflow: 'hidden', margin: '24px 0 0', background: 'radial-gradient(circle at 50% 50%, rgba(252,95,43,0.08), #0a0f1e)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <RadialOrbitalTimeline timelineData={CONDITION_TIMELINE} />
          </div>
        </Reveal>

        {/* ── Feature cards ── */}
        <div style={{ margin: '60px 0 0' }}>
          <Reveal>
            <SectionHeading kicker="The platform" title="Everything in one place" sub="A complete toolkit for retinal health — diagnosis, monitoring, and guidance." />
          </Reveal>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            {[
              { icon: Zap, accent: '#fc5f2b', title: 'Real-time AI Detection',
                desc: 'Upload an OCT scan and receive an instant VGG16-powered diagnosis with class probabilities and a confidence score.',
                action: <button onClick={() => navigate('/predict')} className="btn-coral" style={{ fontSize: 13, padding: '10px 16px' }}><Upload size={15} /> Run Scan</button> },
              { icon: Eye, accent: '#3b82f6', title: 'Eye Blink Monitor',
                desc: 'A webcam monitor tracks your blink rate and reminds you to blink after 15s of staring to prevent eye strain.',
                action: <button onClick={openBlinkMonitor} style={cardGhostBtn}><Camera size={15} color="#3b82f6" /> Open Monitor</button> },
              { icon: MessageSquare, accent: '#a78bfa', title: 'AI Health Assistant',
                desc: 'Chat with our medical AI about conditions, precautions and your results — with voice input and condition-aware answers.',
                action: <button onClick={openChatbot} style={cardGhostBtn}><MessageSquare size={15} color="#a78bfa" /> Ask Assistant</button> },
              { icon: FileText, accent: '#14b8a6', title: 'Reports & History',
                desc: 'Every scan is saved with a downloadable diagnostic report, physician recommendations, and a searchable history.',
                action: <button onClick={() => navigate('/reports')} style={cardGhostBtn}><FileText size={15} color="#14b8a6" /> View Reports</button> },
            ].map((f, i) => (
              <Reveal key={f.title} delay={i * 80}>
                <FeatureCard {...f} />
              </Reveal>
            ))}
          </div>
        </div>

        {/* ── Closing CTA ── */}
        <Reveal>
          <div style={{ margin: '60px 0 8px', padding: 'clamp(28px, 5vw, 56px)', borderRadius: 24, textAlign: 'center', background: 'linear-gradient(135deg, rgba(252,95,43,0.10), rgba(255,139,100,0.05))', border: '1px solid rgba(252,95,43,0.2)' }}>
            <ShieldCheck size={32} color="var(--color-coral)" style={{ margin: '0 auto 14px' }} />
            <h3 style={{ fontFamily: DISPLAY_FONT, fontSize: 'clamp(24px, 3.4vw, 37px)', fontWeight: 400, letterSpacing: '-0.02em', color: 'var(--text-primary)', marginBottom: 10 }}>Ready to analyze a scan?</h3>
            <p style={{ fontSize: 16, color: 'var(--text-muted)', maxWidth: 480, margin: '0 auto 24px', lineHeight: 1.55 }}>
              Upload an OCT image and get an AI diagnosis with clinical recommendations in under two seconds.
            </p>
            <button onClick={() => navigate('/predict')} className="btn-coral" style={{ margin: '0 auto' }}>
              Start Now <ArrowRight size={17} />
            </button>
          </div>
        </Reveal>
      </div>
    </DashboardLayout>
  );
}
