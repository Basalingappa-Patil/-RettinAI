const express    = require('express');
const User       = require('../models/User');
const Prediction = require('../models/Prediction');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();
router.use(protect, adminOnly);

// ── GET /api/admin/users/ ──────────────────────────────────────────────────────
router.get('/users/', async (req, res) => {
  try {
    const search = req.query.search || '';
    const role   = req.query.role   || 'ALL';
    const filter = {};
    if (search) filter.$or = [
      { email:    { $regex: search, $options: 'i' } },
      { username: { $regex: search, $options: 'i' } },
    ];
    if (role !== 'ALL') filter.role = role;

    const users = await User.find(filter).select('-password').sort({ createdAt: -1 }).lean();

    // Attach prediction counts
    const ids    = users.map(u => u._id);
    const counts = await Prediction.aggregate([
      { $match: { user: { $in: ids } } },
      { $group: { _id: '$user', count: { $sum: 1 } } },
    ]);
    const countMap = {};
    counts.forEach(c => { countMap[c._id.toString()] = c.count; });

    const result = users.map(u => ({
      id:               u._id,
      username:         u.username,
      email:            u.email,
      role:             u.role,
      is_verified:      u.is_verified,
      is_blocked:       u.is_blocked,
      date_joined:      u.createdAt,
      prediction_count: countMap[u._id.toString()] || 0,
    }));

    res.json({ count: result.length, results: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/users/:id/block/
router.patch('/users/:id/block/', async (req, res) => {
  try {
    const { is_blocked } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { is_blocked }, { new: true }).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ id: user._id, is_blocked: user.is_blocked });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/users/:id/
router.delete('/users/:id/', async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    await Prediction.deleteMany({ user: req.params.id });
    res.json({ message: 'User deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/predictions/
router.get('/predictions/', async (req, res) => {
  try {
    const page     = parseInt(req.query.page)      || 1;
    const pageSize = parseInt(req.query.page_size) || 15;
    const cls      = req.query.class_filter || 'ALL';
    const search   = req.query.search || '';

    const filter = {};
    if (cls !== 'ALL') filter.predicted_class = cls;
    if (search)        filter.original_filename = { $regex: search, $options: 'i' };

    const total   = await Prediction.countDocuments(filter);
    const results = await Prediction.find(filter)
      .populate('user', 'username email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean();

    const normalized = results.map(p => ({
      id:               p._id,
      user_username:    p.user?.username || '—',
      user_email:       p.user?.email    || '—',
      original_filename: p.original_filename,
      predicted_class:  p.predicted_class,
      confidence:       p.confidence,
      probabilities:    p.probabilities,
      is_flagged:       p.is_flagged,
      created_at:       p.createdAt,
    }));

    res.json({ count: total, results: normalized });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/analytics/
router.get('/analytics/', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments({ role: { $ne: 'ADMIN' } });
    const totalPreds = await Prediction.countDocuments();
    const today      = new Date(); today.setHours(0, 0, 0, 0);
    const todayPreds = await Prediction.countDocuments({ createdAt: { $gte: today } });
    const flagged    = await Prediction.countDocuments({ is_flagged: true });

    // Disease distribution
    const distAgg = await Prediction.aggregate([
      { $group: { _id: '$predicted_class', count: { $sum: 1 } } },
    ]);
    const disease_distribution = {};
    distAgg.forEach(d => { disease_distribution[d._id] = d.count; });

    // Last 7 days
    const classes = ['CNV', 'DME', 'DRUSEN', 'NORMAL'];
    const daily   = [];
    for (let i = 6; i >= 0; i--) {
      const d   = new Date(Date.now() - i * 86400000);
      const day = new Date(d); day.setHours(0, 0, 0, 0);
      const end = new Date(day); end.setDate(end.getDate() + 1);
      const preds = await Prediction.find({ createdAt: { $gte: day, $lt: end } }).lean();
      const entry = { date: d.toLocaleDateString('en', { month: 'short', day: 'numeric' }), count: preds.length };
      for (const cls of classes) entry[cls] = preds.filter(p => p.predicted_class === cls).length;
      daily.push(entry);
    }

    // Recent activity
    const recent = await Prediction.find().populate('user', 'email').sort({ createdAt: -1 }).limit(8).lean();
    const recent_activity = recent.map(p => ({
      user:   p.user?.email || 'unknown',
      action: `Prediction — ${p.predicted_class}`,
      ip:     '—',
      time:   new Date(p.createdAt).toLocaleTimeString(),
    }));

    res.json({ total_users: totalUsers, total_predictions: totalPreds, today_predictions: todayPreds,
               flagged, disease_distribution, daily_predictions: daily, recent_activity });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/export/
router.get('/export/', async (req, res) => {
  try {
    const preds = await Prediction.find().populate('user', 'username email').sort({ createdAt: -1 }).lean();
    const rows  = [['ID','User','Email','Prediction','Confidence','CNV','DME','DRUSEN','NORMAL','Date']];
    for (const p of preds) {
      const pr = p.probabilities || {};
      rows.push([
        p._id, p.user?.username||'', p.user?.email||'',
        p.predicted_class, `${(p.confidence * 100).toFixed(1)}%`,
        pr.CNV||0, pr.DME||0, pr.DRUSEN||0, pr.NORMAL||0,
        new Date(p.createdAt).toLocaleString(),
      ]);
    }
    const csv = rows.map(r => r.join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="retinaai_export.csv"');
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
