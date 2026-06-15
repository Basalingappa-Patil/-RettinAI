const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const crypto  = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const User    = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

function signAccess(id)   { return jwt.sign({ id }, process.env.JWT_SECRET,         { expiresIn: process.env.JWT_EXPIRES_IN   || '15m' }); }
function signRefresh(id)  { return jwt.sign({ id }, process.env.JWT_REFRESH_SECRET,  { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }); }

// POST /api/auth/register/
router.post('/register/', async (req, res) => {
  try {
    const { username, email, password, role = 'USER' } = req.body;
    if (!username || !email || !password)
      return res.status(400).json({ error: 'username, email and password are required' });
    if (password.length < 6)
      return res.status(400).json({ error: 'Password must be at least 6 characters' });

    const exists = await User.findOne({ $or: [{ email: email.toLowerCase() }, { username }] });
    if (exists) {
      if (exists.email === email.toLowerCase())
        return res.status(400).json({ error: 'An account with this email already exists.' });
      return res.status(400).json({ error: 'This username is already taken.' });
    }

    const allowedRoles = ['USER', 'DOCTOR'];
    const finalRole    = allowedRoles.includes(role) ? role : 'USER';
    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({ username, email, password: hash, role: finalRole, is_verified: true });

    res.status(201).json({ message: 'Account created successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/login/
router.post('/login/', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: 'Email and password required' });

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user)
      return res.status(401).json({ error: 'No account found with this email.' });
    if (user.is_blocked)
      return res.status(403).json({ error: 'Your account has been blocked.' });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ error: 'Incorrect password.' });

    const access  = signAccess(user._id);
    const refresh = signRefresh(user._id);

    res.json({
      access,
      refresh,
      user: {
        id:          user._id,
        username:    user.username,
        email:       user.email,
        role:        user.role,
        full_name:   user.full_name,
        is_verified: user.is_verified,
        date_joined: user.createdAt,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/token/refresh/
router.post('/token/refresh/', async (req, res) => {
  const { refresh } = req.body;
  if (!refresh) return res.status(400).json({ error: 'Refresh token required' });
  try {
    const decoded = jwt.verify(refresh, process.env.JWT_REFRESH_SECRET);
    const access  = signAccess(decoded.id);
    res.json({ access });
  } catch {
    res.status(401).json({ error: 'Invalid or expired refresh token' });
  }
});

// GET /api/auth/profile/
router.get('/profile/', protect, async (req, res) => {
  const u = req.user;
  res.json({
    id:          u._id,
    username:    u.username,
    email:       u.email,
    role:        u.role,
    full_name:   u.full_name,
    phone:       u.phone,
    bio:         u.bio,
    is_verified: u.is_verified,
    date_joined: u.createdAt,
  });
});

// PATCH /api/auth/profile/
router.patch('/profile/', protect, async (req, res) => {
  try {
    const { username, full_name, phone, bio } = req.body;
    const updates = {};
    if (username)  updates.username  = username;
    if (full_name !== undefined) updates.full_name = full_name;
    if (phone     !== undefined) updates.phone     = phone;
    if (bio       !== undefined) updates.bio       = bio;

    if (username) {
      const taken = await User.findOne({ username, _id: { $ne: req.user._id } });
      if (taken) return res.status(400).json({ error: 'Username already taken' });
    }

    const updated = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select('-password');
    res.json({ id: updated._id, username: updated.username, email: updated.email, role: updated.role,
               full_name: updated.full_name, phone: updated.phone, bio: updated.bio });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/change-password/
router.post('/change-password/', protect, async (req, res) => {
  try {
    const { old_password, new_password } = req.body;
    const user = await User.findById(req.user._id);
    const ok   = await bcrypt.compare(old_password, user.password);
    if (!ok) return res.status(400).json({ error: 'Current password is incorrect.' });
    if (!new_password || new_password.length < 6)
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    user.password = await bcrypt.hash(new_password, 10);
    await user.save();
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/forgot-password/
router.post('/forgot-password/', async (req, res) => {
  // In production, send email. For now, just confirm receipt.
  res.json({ message: 'If an account exists, a reset link has been sent.' });
});

// POST /api/auth/google/  — Sign in or sign up with a Google ID token
router.post('/google/', async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) return res.status(400).json({ error: 'Missing Google credential' });

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const email = (payload.email || '').toLowerCase();
    if (!email) return res.status(400).json({ error: 'Google account has no email address.' });

    let user = await User.findOne({ email });
    if (!user) {
      // First Google sign-in → create the account
      const base = (payload.name || email.split('@')[0]).replace(/\s+/g, '').slice(0, 20) || 'user';
      let username = base;
      while (await User.findOne({ username })) {
        username = `${base}${Math.floor(1000 + Math.random() * 9000)}`;
      }
      const randomPw = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
      user = await User.create({
        username,
        email,
        password:    randomPw,
        role:        'USER',
        is_verified: true,
        full_name:   payload.name || '',
        avatar_url:  payload.picture || '',
      });
    }

    if (user.is_blocked) return res.status(403).json({ error: 'Your account has been blocked.' });

    res.json({
      access:  signAccess(user._id),
      refresh: signRefresh(user._id),
      user: {
        id:          user._id,
        username:    user.username,
        email:       user.email,
        role:        user.role,
        full_name:   user.full_name,
        is_verified: user.is_verified,
        date_joined: user.createdAt,
      },
    });
  } catch (err) {
    console.error('Google auth error:', err.message);
    res.status(401).json({ error: 'Google sign-in failed. Please try again.' });
  }
});

module.exports = router;
