const express    = require('express');
const multer     = require('multer');
const path       = require('path');
const fs         = require('fs');
const axios      = require('axios');
const FormData   = require('form-data');
const Prediction = require('../models/Prediction');
const { protect } = require('../middleware/auth');

const router = express.Router();

// ── File upload config ─────────────────────────────────────────────────────────
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename:    (req, file, cb) => cb(null, `${Date.now()}_${file.originalname.replace(/\s+/g, '_')}`),
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/jpg'];
    cb(null, allowed.includes(file.mimetype));
  },
});

// ── ML Prediction helper ───────────────────────────────────────────────────────
async function runMLPrediction(filePath, filename) {
  const ML_URL = process.env.ML_SERVICE_URL || 'http://localhost:8001';
  try {
    const form = new FormData();
    form.append('image', fs.createReadStream(filePath), filename);
    const { data } = await axios.post(`${ML_URL}/predict`, form, {
      headers: form.getHeaders(),
      timeout: 30000,
    });
    return {
      predicted_class: data.predicted_class,
      confidence:      data.confidence,
      probabilities:   data.probabilities,
      gradcam_path:    data.gradcam_path || '',
      is_heuristic:    data.is_heuristic || false,
      note:            data.note || null,
    };
  } catch (err) {
    // Surface the ML service error directly if it was a validation/client error (4xx)
    if (err.response) {
      const status  = err.response.status;
      const errData = err.response.data || {};
      if (status === 400) {
        // Invalid OCT image — pass the descriptive reason back to the client
        const userMsg = errData.error || 'Invalid image: this does not appear to be an OCT retinal scan.';
        const clientErr = new Error(userMsg);
        clientErr.status = 400;
        throw clientErr;
      }
      throw new Error(errData.error || `ML service returned HTTP ${status}`);
    }
    // Network / connection error — ML service is not running
    throw new Error('ML service is not available. Please ensure the Python ML service is running (python ml_service/app.py).');
  }
}

// ── POST /api/predictions/predict/ ────────────────────────────────────────────
router.post('/predict/', protect, upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Image file required (JPG/PNG)' });

  try {
    const result = await runMLPrediction(req.file.path, req.file.originalname);

    const pred = await Prediction.create({
      user:              req.user._id,
      original_filename: req.file.originalname,
      file_size:         req.file.size,
      image_path:        req.file.filename,
      predicted_class:   result.predicted_class,
      confidence:        result.confidence,
      probabilities:     result.probabilities,
      gradcam_path:      result.gradcam_path,
      is_flagged:        result.predicted_class !== 'NORMAL',
    });

    // Include heuristic note in response if applicable
    const response = pred.toJSON();
    if (result.is_heuristic) response.note = result.note;

    res.json(response);
  } catch (err) {
    // Clean up uploaded file on error
    if (req.file) fs.unlink(req.file.path, () => {});
    const statusCode = err.status === 400 ? 400 : 503;
    res.status(statusCode).json({ error: err.message });
  }
});

// ── GET /api/predictions/history/ ─────────────────────────────────────────────
router.get('/history/', protect, async (req, res) => {
  try {
    const page      = parseInt(req.query.page)      || 1;
    const pageSize  = parseInt(req.query.page_size || req.query.pageSize) || 10;
    const cls       = req.query.classFilter || req.query.class_filter || 'ALL';
    const search    = req.query.search || '';

    const filter = { user: req.user._id };
    if (cls !== 'ALL') filter.predicted_class = cls;
    if (search)        filter.original_filename = { $regex: search, $options: 'i' };

    const total   = await Prediction.countDocuments(filter);
    const results = await Prediction.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean({ virtuals: true });

    // Normalize shape
    const normalized = results.map(p => ({
      id:               p._id,
      original_filename: p.original_filename,
      predicted_class:  p.predicted_class,
      confidence:       p.confidence,
      probabilities:    p.probabilities,
      created_at:       p.createdAt,
      file_size:        p.file_size,
    }));

    res.json({ count: total, results: normalized });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/predictions/:id/ ──────────────────────────────────────────────────
router.get('/:id/', protect, async (req, res) => {
  try {
    const pred = await Prediction.findOne({ _id: req.params.id, user: req.user._id });
    if (!pred) return res.status(404).json({ error: 'Not found' });
    res.json(pred.toJSON());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/predictions/:id/report/ ──────────────────────────────────────────
router.get('/:id/report/', protect, async (req, res) => {
  try {
    const pred = await Prediction.findOne({ _id: req.params.id, user: req.user._id }).populate('user', 'username email');
    if (!pred) return res.status(404).json({ error: 'Not found' });

    const content = buildReportText(pred);
    res.setHeader('Content-Type', 'text/plain');
    res.setHeader('Content-Disposition', `attachment; filename="RetinaScan_${pred.predicted_class}_${pred._id}.txt"`);
    res.send(content);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function buildReportText(pred) {
  const probs = pred.probabilities || {};
  return `RETINAAI - MEDICAL DIAGNOSTIC REPORT
=====================================
Generated: ${new Date().toLocaleString()}
Patient:   ${pred.user?.username || 'Unknown'}

PATIENT SCAN: ${pred.original_filename}

AI DIAGNOSIS
------------
Condition:  ${pred.predicted_class}
Confidence: ${(pred.confidence * 100).toFixed(1)}%

CLASS PROBABILITIES
-------------------
CNV:    ${((probs.CNV    || 0) * 100).toFixed(2)}%
DME:    ${((probs.DME    || 0) * 100).toFixed(2)}%
DRUSEN: ${((probs.DRUSEN || 0) * 100).toFixed(2)}%
NORMAL: ${((probs.NORMAL || 0) * 100).toFixed(2)}%

CLINICAL NOTE
-------------
${CLINICAL_NOTES[pred.predicted_class] || ''}

---
DISCLAIMER: This AI report is for clinical decision support only.
Always consult a qualified ophthalmologist for medical diagnosis.
RetinaScan AI Platform`;
}

const CLINICAL_NOTES = {
  CNV:    'Choroidal Neovascularization detected. Abnormal blood vessel growth beneath the retina. Urgent ophthalmological review is strongly recommended.',
  DME:    'Diabetic Macular Edema detected. Fluid accumulation in the macular region due to diabetic retinopathy. Consult a retinal specialist promptly.',
  DRUSEN: 'Drusen deposits detected — early indicator of Age-Related Macular Degeneration. Schedule regular follow-up eye exams.',
  NORMAL: 'No pathological changes detected. Continue routine annual eye check-ups.',
};

module.exports = router;
