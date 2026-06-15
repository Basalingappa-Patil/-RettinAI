require('dotenv').config();
const dns        = require('dns');
dns.setDefaultResultOrder('ipv4first');

const express    = require('express');
const mongoose   = require('mongoose');
const cors       = require('cors');
const rateLimit  = require('express-rate-limit');
const path       = require('path');

const authRoutes        = require('./routes/auth');
const predictionRoutes  = require('./routes/predictions');
const adminRoutes       = require('./routes/admin');
const chatbotRoutes     = require('./routes/chatbot');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({ origin: ['http://localhost:3000', 'http://localhost:5173'], credentials: true }));
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Rate limiting
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200 });
app.use('/api/', limiter);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth',        authRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/admin',       adminRoutes);
app.use('/api/chatbot',     chatbotRoutes);

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// ── MongoDB + Start ───────────────────────────────────────────────────────────
const MONGO_URI = process.env.MONGODB_URI;
const isPlaceholder = !MONGO_URI || MONGO_URI.includes('USERNAME') || MONGO_URI.includes('PASSWORD');

if (isPlaceholder) {
  console.warn('\n⚠️  WARNING: MONGODB_URI is not configured yet or contains a placeholder.');
  console.warn('Backend will start in OFFLINE/DEMO MODE without MongoDB.');
  app.listen(PORT, () => {
    console.log(`\nRetinaScan API running in OFFLINE/DEMO MODE on http://localhost:${PORT}`);
    console.log('Update MONGODB_URI in backend-node/.env to enable full database functionality.\n');
  });
} else {
  mongoose.connect(MONGO_URI)
    .then(async () => {
      console.log('Connected to MongoDB');
      try {
        await seedAdmin();
      } catch (seedErr) {
        console.error('Failed to seed default admin:', seedErr.message);
      }
      app.listen(PORT, () => console.log(`RetinaScan API running on http://localhost:${PORT}`));
    })
    .catch(err => {
      console.error('MongoDB connection failed:', err.message);
      console.warn('⚠️  Falling back to OFFLINE/DEMO MODE...');
      app.listen(PORT, () => console.log(`RetinaScan API running in OFFLINE/DEMO MODE on http://localhost:${PORT}`));
    });
}

// ── Seed default admin ─────────────────────────────────────────────────────────
async function seedAdmin() {
  const User    = require('./models/User');
  const bcrypt  = require('bcryptjs');
  const existing = await User.findOne({ role: 'ADMIN' });
  if (!existing) {
    const hash = await bcrypt.hash('admin123', 10);
    await User.create({
      username:    'admin',
      email:       'admin@retinaai.com',
      password:    hash,
      role:        'ADMIN',
      is_verified: true,
    });
    console.log('Default admin created: admin@retinaai.com / admin123');
  }
}
