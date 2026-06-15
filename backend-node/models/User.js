const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username:    { type: String, required: true, unique: true, trim: true, minlength: 3 },
  email:       { type: String, required: true, unique: true, lowercase: true, trim: true },
  password:    { type: String, required: true, minlength: 6 },
  role:        { type: String, enum: ['USER', 'DOCTOR', 'ADMIN'], default: 'USER' },
  is_verified: { type: Boolean, default: false },
  is_blocked:  { type: Boolean, default: false },
  full_name:   { type: String, default: '' },
  phone:       { type: String, default: '' },
  bio:         { type: String, default: '' },
  avatar_url:  { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
