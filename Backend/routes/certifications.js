const express = require('express');
const { body, validationResult } = require('express-validator');
const Certification = require('../models/Certification');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// Set up multer storage for certificate uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, '../uploads/certificates'));
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});
const upload = multer({ storage });

// Ensure uploads/certificates directory exists
const uploadDir = path.join(__dirname, '../uploads/certificates');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// @route   POST /api/certifications/quiz
// @desc    Take a quiz for a skill (store result)
// @access  Private
router.post('/quiz', protect, [
  body('skill').trim().notEmpty(),
  body('score').isNumeric().isFloat({ min: 0, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    const { skill, score } = req.body;
    const cert = new Certification({
      user: req.user._id,
      skill,
      type: 'quiz',
      score,
      status: score >= 70 ? 'verified' : 'pending',
      issuedBy: 'system'
    });
    await cert.save();
    res.status(201).json({ success: true, message: 'Quiz certification submitted.', data: { certification: cert } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while submitting quiz.' });
  }
});

// @route   POST /api/certifications/upload
// @desc    Upload a certificate file for a skill
// @access  Private
router.post('/upload', protect, upload.single('certificate'), [
  body('skill').trim().notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    if (!req.file) return res.status(400).json({ success: false, message: 'Certificate file is required.' });
    const { skill } = req.body;
    const cert = new Certification({
      user: req.user._id,
      skill,
      type: 'upload',
      certificateUrl: '/uploads/certificates/' + req.file.filename,
      status: 'pending',
      issuedBy: 'external'
    });
    await cert.save();
    res.status(201).json({ success: true, message: 'Certificate uploaded.', data: { certification: cert } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while uploading certificate.' });
  }
});

// @route   GET /api/certifications
// @desc    List all certifications for current user
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const certs = await Certification.find({ user: req.user._id });
    res.json({ success: true, data: { certifications: certs } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while fetching certifications.' });
  }
});

// @route   GET /api/certifications/:userId
// @desc    List certifications for a specific user (public)
// @access  Public
router.get('/:userId', async (req, res) => {
  try {
    const certs = await Certification.find({ user: req.params.userId });
    res.json({ success: true, data: { certifications: certs } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while fetching certifications.' });
  }
});

// @route   PATCH /api/certifications/:id/verify
// @desc    Verify a certification (admin only, for now just allow any authenticated user)
// @access  Private
router.patch('/:id/verify', protect, async (req, res) => {
  try {
    const cert = await Certification.findById(req.params.id);
    if (!cert) return res.status(404).json({ success: false, message: 'Certification not found.' });
    cert.status = 'verified';
    cert.issuedBy = req.user._id;
    await cert.save();
    res.json({ success: true, message: 'Certification verified.', data: { certification: cert } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while verifying certification.' });
  }
});

// @route   DELETE /api/certifications/:id
// @desc    Delete a certification
// @access  Private (owner only)
router.delete('/:id', protect, async (req, res) => {
  try {
    const cert = await Certification.findById(req.params.id);
    if (!cert) return res.status(404).json({ success: false, message: 'Certification not found.' });
    if (!cert.user.equals(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this certification.' });
    }
    // If file, remove from disk
    if (cert.type === 'upload' && cert.certificateUrl) {
      const filePath = path.join(__dirname, '../', cert.certificateUrl);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    await cert.deleteOne();
    res.json({ success: true, message: 'Certification deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while deleting certification.' });
  }
});

module.exports = router;





