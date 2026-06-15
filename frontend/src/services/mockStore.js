/**
 * Mock data store — simulates the backend using localStorage.
 * No API calls. Everything works 100% in the browser.
 */

const USERS_KEY  = 'retinaai_users';
const AUTH_KEY   = 'retinaai_auth';
const PREDS_KEY  = 'retinaai_predictions';

// ─── Helpers ──────────────────────────────────────────────────────

function getUsers()   { return JSON.parse(localStorage.getItem(USERS_KEY)  || '[]'); }
function getPreds()   { return JSON.parse(localStorage.getItem(PREDS_KEY)  || '[]'); }
function saveUsers(u) { localStorage.setItem(USERS_KEY, JSON.stringify(u)); }
function savePreds(p) { localStorage.setItem(PREDS_KEY, JSON.stringify(p)); }

function getAuth()    { return JSON.parse(localStorage.getItem(AUTH_KEY)   || 'null'); }
function setAuth(u)   { localStorage.setItem(AUTH_KEY, JSON.stringify(u)); }
function clearAuth()  { localStorage.removeItem(AUTH_KEY); }

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

function hashPassword(pw) {
  // Simple deterministic hash (NOT for production — frontend-only mock)
  let h = 0;
  for (let i = 0; i < pw.length; i++) h = Math.imul(31, h) + pw.charCodeAt(i) | 0;
  return h.toString(16);
}

// Seed a default admin on first load
function seedAdmin() {
  const users = getUsers();
  if (!users.find(u => u.role === 'ADMIN')) {
    users.push({
      id: uuid(),
      username: 'admin',
      email: 'admin@retinaai.com',
      password: hashPassword('admin123'),
      role: 'ADMIN',
      is_verified: true,
      is_blocked: false,
      date_joined: new Date().toISOString(),
    });
    saveUsers(users);
  }
}
seedAdmin();

// ─── Auth Mock ────────────────────────────────────────────────────

export const mockAuth = {
  /** Returns user object on success, throws on failure */
  login(email, password) {
    const users = getUsers();
    const user  = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user)                    throw new Error('No account found with this email.');
    if (user.password !== hashPassword(password)) throw new Error('Incorrect password.');
    if (user.is_blocked)          throw new Error('Your account has been blocked.');
    const session = { ...user, token: uuid() };
    setAuth(session);
    return session;
  },

  register({ username, email, password, role = 'USER' }) {
    const users = getUsers();
    if (users.find(u => u.email.toLowerCase() === email.toLowerCase()))
      throw new Error('An account with this email already exists.');
    if (users.find(u => u.username.toLowerCase() === username.toLowerCase()))
      throw new Error('This username is already taken.');
    const user = {
      id: uuid(),
      username,
      email,
      password: hashPassword(password),
      role,
      is_verified: true,   // auto-verify in mock mode
      is_blocked: false,
      date_joined: new Date().toISOString(),
    };
    users.push(user);
    saveUsers(users);
    return user;
  },

  logout() { clearAuth(); },

  currentUser() { return getAuth(); },

  updateProfile(id, updates) {
    const users = getUsers();
    const idx   = users.findIndex(u => u.id === id);
    if (idx === -1) throw new Error('User not found.');
    Object.assign(users[idx], updates);
    saveUsers(users);
    setAuth({ ...getAuth(), ...updates });
    return users[idx];
  },

  changePassword(id, oldPassword, newPassword) {
    const users = getUsers();
    const user  = users.find(u => u.id === id);
    if (!user) throw new Error('User not found.');
    if (user.password !== hashPassword(oldPassword)) throw new Error('Current password is incorrect.');
    user.password = hashPassword(newPassword);
    saveUsers(users);
  },

  forgotPassword(email) {
    const users = getUsers();
    const user  = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    // In mock mode just simulate success regardless
    return !!user;
  },
};

// ─── Predictions Mock ─────────────────────────────────────────────

const CLASS_NAMES = ['CNV', 'DME', 'DRUSEN', 'NORMAL'];

function mockPredict() {
  // Weighted towards NORMAL to feel realistic
  const weights = [0.15, 0.20, 0.15, 0.50];
  const rand    = Math.random();
  let cumulative = 0;
  let picked     = 3;
  for (let i = 0; i < weights.length; i++) {
    cumulative += weights[i];
    if (rand < cumulative) { picked = i; break; }
  }
  // Generate plausible probabilities
  const raw  = CLASS_NAMES.map(() => Math.random() * 0.08);
  const conf = 0.72 + Math.random() * 0.26;
  raw[picked] = conf;
  const total = raw.reduce((a, b) => a + b, 0);
  const probs = raw.map(v => parseFloat((v / total).toFixed(4)));
  return {
    prediction:    CLASS_NAMES[picked],
    confidence:    parseFloat((probs[picked] * 100).toFixed(1)),
    probabilities: Object.fromEntries(CLASS_NAMES.map((c, i) => [c, probs[i]])),
  };
};

export const mockPredictions = {
  create(userId, file) {
    const result = mockPredict();
    const pred = {
      id:               uuid(),
      user_id:          userId,
      original_filename: file.name,
      file_size:        file.size,
      image_preview:    null,   // set externally from FileReader
      predicted_class:  result.prediction,
      confidence:       result.probabilities[result.prediction],
      probabilities:    result.probabilities,
      created_at:       new Date().toISOString(),
    };
    const all = getPreds();
    all.unshift(pred);
    savePreds(all);
    return pred;
  },

  getForUser(userId, { page = 1, pageSize = 10, classFilter = 'ALL', search = '' } = {}) {
    let preds = getPreds().filter(p => p.user_id === userId);
    if (classFilter !== 'ALL') preds = preds.filter(p => p.predicted_class === classFilter);
    if (search) preds = preds.filter(p => p.original_filename?.toLowerCase().includes(search.toLowerCase()));
    const total   = preds.length;
    const results = preds.slice((page - 1) * pageSize, page * pageSize);
    return { count: total, results };
  },

  getById(id, userId) {
    return getPreds().find(p => p.id === id && p.user_id === userId) || null;
  },

  // Admin — all predictions
  getAll({ page = 1, pageSize = 15, classFilter = 'ALL', search = '' } = {}) {
    let preds = getPreds();
    if (classFilter !== 'ALL') preds = preds.filter(p => p.predicted_class === classFilter);
    if (search) {
      const s = search.toLowerCase();
      preds   = preds.filter(p => p.original_filename?.toLowerCase().includes(s));
    }
    // Enrich with user info
    const users = getUsers();
    preds = preds.map(p => {
      const u = users.find(u => u.id === p.user_id) || {};
      return { ...p, user_username: u.username || '—', user_email: u.email || '—' };
    });
    const total   = preds.length;
    const results = preds.slice((page - 1) * pageSize, page * pageSize);
    return { count: total, results };
  },
};

// ─── Admin Mock ───────────────────────────────────────────────────

export const mockAdmin = {
  getUsers({ search = '', role = 'ALL' } = {}) {
    let users = getUsers();
    if (search) {
      const s = search.toLowerCase();
      users   = users.filter(u => u.email.includes(s) || u.username.toLowerCase().includes(s));
    }
    if (role !== 'ALL') users = users.filter(u => u.role === role);
    // Add prediction count
    const preds = getPreds();
    return users.map(u => ({
      ...u,
      password: undefined,   // never expose hash
      prediction_count: preds.filter(p => p.user_id === u.id).length,
    }));
  },

  blockUser(id, blocked) {
    const users = getUsers();
    const u     = users.find(u => u.id === id);
    if (!u) throw new Error('User not found');
    u.is_blocked = blocked;
    saveUsers(users);
    return u;
  },

  deleteUser(id) {
    const users = getUsers().filter(u => u.id !== id);
    saveUsers(users);
  },

  getAnalytics() {
    const users = getUsers().filter(u => u.role !== 'ADMIN');
    const preds = getPreds();
    const today = new Date().toISOString().slice(0, 10);

    const diseaseDist = {};
    for (const p of preds) diseaseDist[p.predicted_class] = (diseaseDist[p.predicted_class] || 0) + 1;

    // Build last 7 days trend
    const daily = [];
    for (let i = 6; i >= 0; i--) {
      const d    = new Date(Date.now() - i * 86400000);
      const date = d.toISOString().slice(0, 10);
      const dayPreds = preds.filter(p => p.created_at.startsWith(date));
      const entry = { date: d.toLocaleDateString('en', { month: 'short', day: 'numeric' }), count: dayPreds.length };
      for (const cls of CLASS_NAMES) entry[cls] = dayPreds.filter(p => p.predicted_class === cls).length;
      daily.push(entry);
    }

    const recent_activity = preds.slice(0, 8).map(p => {
      const u = getUsers().find(u => u.id === p.user_id) || {};
      return {
        user: u.email || 'unknown',
        action: `Prediction — ${p.predicted_class}`,
        ip: '127.0.0.1',
        time: new Date(p.created_at).toLocaleTimeString(),
      };
    });

    return {
      total_users:        users.length,
      total_predictions:  preds.length,
      today_predictions:  preds.filter(p => p.created_at.startsWith(today)).length,
      flagged:            preds.filter(p => p.predicted_class !== 'NORMAL').length,
      disease_distribution: diseaseDist,
      daily_predictions:  daily,
      recent_activity,
    };
  },

  exportCSV() {
    const preds = getPreds();
    const users = getUsers();
    const rows  = [['ID','User','Email','Prediction','Confidence','CNV','DME','DRUSEN','NORMAL','Date']];
    for (const p of preds) {
      const u  = users.find(u => u.id === p.user_id) || {};
      const pr = p.probabilities || {};
      rows.push([p.id, u.username||'', u.email||'', p.predicted_class, `${(p.confidence*100).toFixed(1)}%`,
        pr.CNV||0, pr.DME||0, pr.DRUSEN||0, pr.NORMAL||0, new Date(p.created_at).toLocaleString()]);
    }
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url; a.download = 'retinaai_export.csv'; a.click();
  },
};
