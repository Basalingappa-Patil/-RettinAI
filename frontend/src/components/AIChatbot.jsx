import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MessageSquare, X, Send, Minimize2, Maximize2, Bot, Mic, MicOff } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import API from '../services/api';

function formatMessage(text, isLight) {
  const textColor  = isLight ? '#1e293b' : '#cbd5e1';
  const strongColor = isLight ? '#0f172a' : '#f1f5f9';
  const lines = text.split('\n');
  return lines.map((line, i) => {
    if (line.startsWith('• ')) {
      return (
        <li key={i} style={{ marginLeft: 12, marginBottom: 3, color: textColor, fontSize: 13 }}>
          {formatInline(line.slice(2), strongColor)}
        </li>
      );
    }
    if (line.trim() === '') return <br key={i} />;
    return (
      <p key={i} style={{ margin: '2px 0', fontSize: 13, lineHeight: 1.6, color: textColor }}>
        {formatInline(line, strongColor)}
      </p>
    );
  });
}

function formatInline(text, strongColor) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith('**')
      ? <strong key={i} style={{ color: strongColor }}>{p.slice(2, -2)}</strong>
      : p
  );
}

const QUICK_SUGGESTIONS = [
  'What is CNV?',
  'Tell me about DME',
  'Drusen precautions',
  'Eye health tips',
  'Blink reminder tips',
];

export default function AIChatbot() {
  const { user }  = useAuth();
  const { theme } = useTheme();
  const isLight   = theme === 'light';

  const [open,      setOpen]      = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [messages,  setMessages]  = useState([{
    id:          1,
    role:        'bot',
    text:        'Hello! I\'m your RetinAI Assistant 👁️\n\nI can help you understand retinal conditions (CNV, DME, Drusen), eye health tips, precautions, and answer any questions about your scan results.\n\nHow can I help you today?',
    suggestions: QUICK_SUGGESTIONS,
    time:        new Date(),
  }]);
  const [input,   setInput]   = useState('');
  const [loading, setLoading] = useState(false);
  const [context, setContext] = useState({});
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-US';

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setInput(prev => {
            const trimmed = prev.trim();
            return trimmed ? `${trimmed} ${transcript}` : transcript;
          });
        }
      };

      rec.onerror = (e) => {
        console.error('Speech recognition error', e);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.start();
      } catch (err) {
        console.error('Failed to start speech recognition:', err);
      }
    }
  };

  // Theme-aware colors
  const chatBg     = isLight ? 'rgba(255,255,255,0.98)' : 'rgba(10,15,30,0.97)';
  const headerBg   = isLight
    ? 'linear-gradient(135deg, rgba(20,184,166,0.08), rgba(59,130,246,0.06))'
    : 'linear-gradient(135deg, rgba(20,184,166,0.15), rgba(59,130,246,0.1))';
  const borderColor = isLight ? 'rgba(20,184,166,0.25)' : 'rgba(20,184,166,0.2)';
  const headerBorder = isLight ? '1px solid rgba(20,184,166,0.15)' : '1px solid rgba(255,255,255,0.06)';
  const botMsgBg    = isLight ? 'rgba(0,0,0,0.04)'    : 'rgba(255,255,255,0.06)';
  const botMsgBorder = isLight ? '1px solid rgba(0,0,0,0.08)' : '1px solid rgba(255,255,255,0.08)';
  const inputBg     = isLight ? 'rgba(0,0,0,0.05)'    : 'rgba(255,255,255,0.06)';
  const inputBorder  = isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.1)';
  const inputColor   = isLight ? '#0f172a'             : '#f1f5f9';
  const footerBorder = isLight ? '1px solid rgba(0,0,0,0.07)' : '1px solid rgba(255,255,255,0.06)';
  const timeColor    = isLight ? '#94a3b8'             : '#64748b';
  const closeBtnColor = isLight ? '#475569'            : '#94a3b8';
  const titleColor   = isLight ? '#0f172a'             : '#f1f5f9';
  const footerColor  = isLight ? '#94a3b8'             : '#64748b';
  const suggBg       = isLight ? 'rgba(20,184,166,0.07)' : 'rgba(20,184,166,0.1)';
  const suggBorder   = isLight ? 'rgba(20,184,166,0.3)'  : 'rgba(20,184,166,0.25)';

  useEffect(() => {
    if (open && !minimized) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, minimized]);

  useEffect(() => {
    if (open && !minimized) inputRef.current?.focus();
  }, [open, minimized]);

  // Allow the navbar (or any component) to open/toggle the assistant globally
  useEffect(() => {
    const handler = () => { setOpen((o) => !o); setMinimized(false); };
    window.addEventListener('toggle-chatbot', handler);
    return () => window.removeEventListener('toggle-chatbot', handler);
  }, []);

  const sendMessage = useCallback(async (text) => {
    const msg = text.trim();
    if (!msg) return;

    setMessages(prev => [...prev, { id: Date.now(), role: 'user', text: msg, time: new Date() }]);
    setInput('');
    setLoading(true);

    try {
      const { data } = await API.post('/chatbot/message', { message: msg, context });
      if (data.detected_class) setContext(prev => ({ ...prev, last_condition: data.detected_class }));

      setMessages(prev => [...prev, {
        id:          Date.now() + 1,
        role:        'bot',
        text:        data.response,
        suggestions: data.suggestions || [],
        time:        new Date(),
      }]);

      // -- Anatomy Map highlighting signal dispatch --
      const detected = data.detected_class;
      const lowerMsg = msg.toLowerCase();
      let region = null;
      
      if (detected === 'CNV') region = 'CNV';
      else if (detected === 'DME') region = 'MACULA';
      else if (detected === 'DRUSEN') region = 'RPE';
      else if (detected === 'NORMAL') region = 'RETINA';
      
      if (!region) {
        // Fallback to text parsing
        if (lowerMsg.includes('cornea') || lowerMsg.includes('blink') || lowerMsg.includes('dry') || lowerMsg.includes('tear') || lowerMsg.includes('drop')) {
          region = 'CORNEA';
        } else if (lowerMsg.includes('lens') || lowerMsg.includes('cataract') || lowerMsg.includes('focus') || lowerMsg.includes('pupil')) {
          region = 'LENS';
        } else if (lowerMsg.includes('nerve') || lowerMsg.includes('optic') || lowerMsg.includes('glaucoma')) {
          region = 'OPTIC_NERVE';
        } else if (lowerMsg.includes('vitreous') || lowerMsg.includes('floater')) {
          region = 'VITREOUS';
        } else if (lowerMsg.includes('retina')) {
          region = 'RETINA';
        }
      }
      
      if (region) {
        const event = new CustomEvent('highlight-eye-region', { detail: { region } });
        window.dispatchEvent(event);
      }
    } catch {
      setMessages(prev => [...prev, {
        id:   Date.now() + 1,
        role: 'bot',
        text: 'Sorry, I\'m having trouble connecting right now. Please check your connection and try again.\n\nFor urgent eye concerns, please consult an ophthalmologist directly.',
        time: new Date(),
      }]);
    } finally {
      setLoading(false);
    }
  }, [context]);

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input); }
  };

  if (!user) return null;

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button onClick={() => setOpen(true)}
          title="AI Eye Health Assistant"
          style={{
            position: 'fixed', bottom: 90, right: 24, zIndex: 999,
            width: 52, height: 52, borderRadius: '50%',
            background: 'linear-gradient(135deg, #14b8a6, #3b82f6)',
            border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: isLight
              ? '0 4px 20px rgba(20,184,166,0.35), 0 2px 8px rgba(0,0,0,0.15)'
              : '0 4px 20px rgba(20,184,166,0.4)',
            animation: 'pulse 3s infinite',
          }}>
          <MessageSquare size={22} color="white" />
        </button>
      )}

      {/* Chat window */}
      {open && (
        <div style={{
          position: 'fixed', bottom: 90, right: 24, zIndex: 1001,
          width: 365, borderRadius: 18,
          background: chatBg,
          backdropFilter: 'blur(24px)',
          border: `1px solid ${borderColor}`,
          boxShadow: isLight
            ? '0 20px 60px rgba(0,0,0,0.15), 0 4px 20px rgba(20,184,166,0.1)'
            : '0 20px 60px rgba(0,0,0,0.5)',
          display: 'flex', flexDirection: 'column',
          height: minimized ? 'auto' : 530,
          transition: 'height 0.2s',
          overflow: 'hidden',
        }}>

          {/* Header */}
          <div style={{
            padding: '14px 18px',
            background: headerBg,
            borderBottom: headerBorder,
            display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0,
          }}>
            <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'linear-gradient(135deg, #14b8a6, #3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bot size={17} color="white" />
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: 13, fontWeight: 700, color: titleColor }}>RetinAI Assistant</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80', animation: 'pulse 2s infinite' }} />
                <span style={{ fontSize: 11, color: '#4ade80' }}>Online — Ready to help</span>
              </div>
            </div>
            <button onClick={() => setMinimized(m => !m)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: closeBtnColor, display: 'flex', padding: 4, borderRadius: 4 }}>
              {minimized ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
            </button>
            <button onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: closeBtnColor, display: 'flex', padding: 4, borderRadius: 4 }}>
              <X size={14} />
            </button>
          </div>

          {!minimized && (
            <>
              {/* Messages */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {messages.map(m => (
                  <div key={m.id} style={{ display: 'flex', flexDirection: m.role === 'user' ? 'row-reverse' : 'row', gap: 8, alignItems: 'flex-end' }}>
                    {m.role === 'bot' && (
                      <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'linear-gradient(135deg, #14b8a6, #3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Bot size={12} color="white" />
                      </div>
                    )}
                    <div style={{ maxWidth: '80%' }}>
                      <div style={{
                        padding: '10px 13px',
                        borderRadius: m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                        background: m.role === 'user'
                          ? 'linear-gradient(135deg, #14b8a6, #3b82f6)'
                          : botMsgBg,
                        border: m.role === 'bot' ? botMsgBorder : 'none',
                      }}>
                        {m.role === 'user'
                          ? <p style={{ fontSize: 13, color: 'white', lineHeight: 1.5 }}>{m.text}</p>
                          : <div>{formatMessage(m.text, isLight)}</div>
                        }
                      </div>
                      {m.role === 'bot' && m.suggestions?.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
                          {m.suggestions.map(s => (
                            <button key={s} onClick={() => sendMessage(s)}
                              style={{
                                padding: '4px 10px',
                                background: suggBg,
                                border: `1px solid ${suggBorder}`,
                                borderRadius: 20, fontSize: 11, color: '#14b8a6', cursor: 'pointer', fontWeight: 500,
                              }}>
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                      <p style={{ fontSize: 10, color: timeColor, marginTop: 4, textAlign: m.role === 'user' ? 'right' : 'left' }}>
                        {m.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ))}

                {/* Loading dots */}
                {loading && (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                    <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'linear-gradient(135deg, #14b8a6, #3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Bot size={12} color="white" />
                    </div>
                    <div style={{ padding: '12px 16px', background: botMsgBg, borderRadius: '14px 14px 14px 4px', border: botMsgBorder }}>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {[0, 1, 2].map(i => (
                          <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: '#14b8a6', animation: `chatbounce 1.2s infinite`, animationDelay: `${i * 0.2}s` }} />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <div style={{ padding: '12px 16px', borderTop: footerBorder, flexShrink: 0 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    ref={inputRef}
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={handleKey}
                    placeholder="Ask about eye health, conditions, tips..."
                    style={{
                      flex: 1, background: inputBg, border: inputBorder,
                      borderRadius: 10, padding: '9px 13px',
                      color: inputColor, fontSize: 13, outline: 'none',
                      fontFamily: 'inherit',
                    }}
                  />
                  {recognitionRef.current && (
                    <button
                      onClick={toggleListening}
                      type="button"
                      title={isListening ? "Listening... click to stop" : "Start voice dictation"}
                      style={{
                        width: 36, height: 36, borderRadius: '50%',
                        background: isListening ? 'rgba(239,68,68,0.15)' : (isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'),
                        border: isListening ? '1px solid rgba(239,68,68,0.4)' : inputBorder,
                        cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                        transition: 'all 0.2s',
                        position: 'relative',
                      }}
                    >
                      {isListening ? (
                        <>
                          <div style={{
                            position: 'absolute', inset: -4, borderRadius: '50%',
                            border: '2px solid rgba(239,68,68,0.5)',
                            animation: 'pulse-ring 1.5s infinite'
                          }} />
                          <MicOff size={15} color="#ef4444" />
                        </>
                      ) : (
                        <Mic size={15} color={isLight ? '#475569' : '#94a3b8'} />
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => sendMessage(input)}
                    disabled={!input.trim() || loading}
                    style={{
                      width: 36, height: 36, borderRadius: '50%',
                      background: input.trim() ? 'linear-gradient(135deg, #14b8a6, #3b82f6)' : (isLight ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)'),
                      border: 'none', cursor: input.trim() ? 'pointer' : 'default',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      transition: 'all 0.2s',
                    }}>
                    <Send size={15} color={input.trim() ? 'white' : (isLight ? '#94a3b8' : '#64748b')} />
                  </button>
                </div>
                <p style={{ fontSize: 10, color: footerColor, marginTop: 6, textAlign: 'center' }}>
                  AI assistant · Not a substitute for professional medical advice
                </p>
              </div>
            </>
          )}
        </div>
      )}

      <style>{`
        @keyframes chatbounce {
          0%, 80%, 100% { transform: scale(0.8); opacity: 0.5; }
          40%            { transform: scale(1.2); opacity: 1; }
        }
        @keyframes pulse-ring {
          0% { transform: scale(0.95); opacity: 0.8; }
          50% { transform: scale(1.2); opacity: 0.3; }
          100% { transform: scale(0.95); opacity: 0.8; }
        }
      `}</style>
    </>
  );
}
