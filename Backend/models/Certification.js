const mongoose = require('mongoose');

const certificationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  skill: {
    type: String,
    required: true
  },
  type: {
    type: String, // 'quiz', 'upload', etc.
    required: true
  },
  score: Number, // for quizzes
  certificateUrl: String, // for uploaded certificates
  status: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending'
  },
  issuedBy: String, // 'admin', 'system', 'external', etc.
  issuedAt: {
    type: Date,
    default: Date.now
  },
  meta: {
    type: Object,
    default: {}
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Certification', certificationSchema);





