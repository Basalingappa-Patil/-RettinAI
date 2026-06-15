const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  original_filename: { type: String, required: true },
  file_size:         { type: Number, default: 0 },
  image_path:        { type: String, default: '' },

  predicted_class:   { type: String, enum: ['CNV', 'DME', 'DRUSEN', 'NORMAL'], required: true },
  confidence:        { type: Number, required: true },
  probabilities:     {
    CNV:    { type: Number, default: 0 },
    DME:    { type: Number, default: 0 },
    DRUSEN: { type: Number, default: 0 },
    NORMAL: { type: Number, default: 0 },
  },

  gradcam_path:  { type: String, default: '' },
  is_flagged:    { type: Boolean, default: false },
  notes:         { type: String, default: '' },
}, { timestamps: true });

// Virtual for API response shape
predictionSchema.set('toJSON', {
  virtuals: true,
  transform(doc, ret) {
    ret.id         = ret._id;
    ret.created_at = ret.createdAt;
    delete ret._id; delete ret.__v; delete ret.createdAt; delete ret.updatedAt;
  },
});

module.exports = mongoose.model('Prediction', predictionSchema);
