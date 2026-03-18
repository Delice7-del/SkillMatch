const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { protect, requireOwnership } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');

const router = express.Router();

// Set up multer storage for portfolio uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, '../uploads/portfolio'));
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});
const upload = multer({ storage });
const fs = require('fs');

// Ensure uploads/portfolio directory exists
const uploadDir = path.join(__dirname, '../uploads/portfolio');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// @route   GET /api/users
// @desc    Get all users with filters
// @access  Public
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      skills,
      location,
      experience,
      title
    } = req.query;

    const query = { isActive: true };

    // Search functionality
    if (search) {
      query.$text = { $search: search };
    }

    // Skills filter
    if (skills) {
      const skillArray = skills.split(',').map(s => s.trim());
      query['skills.name'] = { $in: skillArray };
    }

    // Location filter
    if (location) {
      query.$or = [
        { 'location.city': { $regex: location, $options: 'i' } },
        { 'location.state': { $regex: location, $options: 'i' } },
        { 'location.country': { $regex: location, $options: 'i' } }
      ];
    }

    // Experience filter
    if (experience) {
      query.experience = { $gte: parseInt(experience) };
    }

    // Title filter
    if (title) {
      query.title = { $regex: title, $options: 'i' };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const users = await User.find(query)
      .select('firstName lastName title profileImage bio location skills experience hourlyRate')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(query);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          current: parseInt(page),
          total: Math.ceil(total / parseInt(limit)),
          hasNext: skip + users.length < total,
          hasPrev: parseInt(page) > 1
        }
      }
    });
  } catch (error) {
    console.error('Users fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching users'
    });
  }
});

// @route   GET /api/users/:id
// @desc    Get user by ID
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('firstName lastName title profileImage bio location skills experience hourlyRate createdAt');

    if (!user || !user.isActive) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: { user }
    });
  } catch (error) {
    console.error('User fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching user'
    });
  }
});

// @route   PUT /api/users/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', [
  protect,
  body('firstName').optional().trim().isLength({ min: 2, max: 50 }),
  body('lastName').optional().trim().isLength({ min: 2, max: 50 }),
  body('title').optional().trim().isLength({ max: 100 }),
  body('bio').optional().trim().isLength({ max: 500 }),
  body('location.city').optional().trim(),
  body('location.state').optional().trim(),
  body('location.country').optional().trim(),
  body('hourlyRate').optional().isNumeric().isFloat({ min: 0 }),
  body('experience').optional().isNumeric().isFloat({ min: 0 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const updates = req.body;
    const allowedUpdates = [
      'firstName', 'lastName', 'title', 'bio', 'location', 'hourlyRate', 'experience'
    ];
    
    const filteredUpdates = {};
    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        filteredUpdates[field] = updates[field];
      }
    });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      filteredUpdates,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: user.getPublicProfile()
      }
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating profile'
    });
  }
});

// @route   POST /api/users/skills
// @desc    Add skill to user profile
// @access  Private
router.post('/skills', [
  protect,
  body('name').trim().notEmpty().withMessage('Skill name is required'),
  body('level').isIn(['Beginner', 'Intermediate', 'Advanced', 'Expert']),
  body('yearsOfExperience').isNumeric().isFloat({ min: 0 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { name, level, yearsOfExperience } = req.body;
    
    await req.user.addSkill({
      name,
      level,
      yearsOfExperience: parseFloat(yearsOfExperience)
    });

    res.json({
      success: true,
      message: 'Skill added successfully',
      data: {
        user: req.user.getPublicProfile()
      }
    });
  } catch (error) {
    console.error('Skill addition error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while adding skill'
    });
  }
});

// @route   PUT /api/users/skills/:skillId
// @desc    Update user skill
// @access  Private
router.put('/skills/:skillId', [
  protect,
  body('level').optional().isIn(['Beginner', 'Intermediate', 'Advanced', 'Expert']),
  body('yearsOfExperience').optional().isNumeric().isFloat({ min: 0 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { skillId } = req.params;
    const updates = req.body;

    const skillIndex = req.user.skills.findIndex(
      skill => skill._id.toString() === skillId
    );

    if (skillIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Skill not found'
      });
    }

    // Update skill
    Object.keys(updates).forEach(key => {
      if (updates[key] !== undefined) {
        req.user.skills[skillIndex][key] = updates[key];
      }
    });

    await req.user.save();

    res.json({
      success: true,
      message: 'Skill updated successfully',
      data: {
        user: req.user.getPublicProfile()
      }
    });
  } catch (error) {
    console.error('Skill update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating skill'
    });
  }
});

// @route   DELETE /api/users/skills/:skillName
// @desc    Remove skill from user profile
// @access  Private
router.delete('/skills/:skillName', protect, async (req, res) => {
  try {
    const { skillName } = req.params;
    
    await req.user.removeSkill(skillName);

    res.json({
      success: true,
      message: 'Skill removed successfully',
      data: {
        user: req.user.getPublicProfile()
      }
    });
  } catch (error) {
    console.error('Skill removal error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while removing skill'
    });
  }
});

// @route   GET /api/users/search/skills
// @desc    Search users by skills
// @access  Public
router.get('/search/skills', async (req, res) => {
  try {
    const { skills, limit = 10 } = req.query;
    
    if (!skills) {
      return res.status(400).json({
        success: false,
        message: 'Skills parameter is required'
      });
    }

    const skillArray = skills.split(',').map(s => s.trim());
    
    const users = await User.find({
      'skills.name': { $in: skillArray },
      isActive: true
    })
    .select('firstName lastName title profileImage skills')
    .limit(parseInt(limit))
    .sort({ 'skills.length': -1 });

    res.json({
      success: true,
      data: { users }
    });
  } catch (error) {
    console.error('Skills search error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while searching users by skills'
    });
  }
});

// @route   POST /api/users/portfolio
// @desc    Add a portfolio item (file or link)
// @access  Private
router.post('/portfolio', protect, upload.single('file'), async (req, res) => {
  try {
    const { type, title, description, url } = req.body;
    let portfolioItem = { type, title, description };
    if (type === 'link') {
      if (!url) return res.status(400).json({ success: false, message: 'URL is required for link type.' });
      portfolioItem.url = url;
    } else {
      if (!req.file) return res.status(400).json({ success: false, message: 'File is required for this type.' });
      portfolioItem.url = '/uploads/portfolio/' + req.file.filename;
    }
    req.user.portfolio.push(portfolioItem);
    await req.user.save();
    res.status(201).json({ success: true, message: 'Portfolio item added.', data: { portfolio: req.user.portfolio } });
  } catch (error) {
    console.error('Portfolio upload error:', error);
    res.status(500).json({ success: false, message: 'Server error while uploading portfolio item.' });
  }
});

// @route   GET /api/users/portfolio
// @desc    Get all portfolio items for current user
// @access  Private
router.get('/portfolio', protect, async (req, res) => {
  try {
    res.json({ success: true, data: { portfolio: req.user.portfolio } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while fetching portfolio.' });
  }
});

// @route   DELETE /api/users/portfolio/:itemId
// @desc    Delete a portfolio item
// @access  Private
router.delete('/portfolio/:itemId', protect, async (req, res) => {
  try {
    const { itemId } = req.params;
    const item = req.user.portfolio.id(itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Portfolio item not found.' });
    // If file, remove from disk
    if (item.type !== 'link' && item.url) {
      const filePath = path.join(__dirname, '../', item.url);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    item.remove();
    await req.user.save();
    res.json({ success: true, message: 'Portfolio item deleted.', data: { portfolio: req.user.portfolio } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while deleting portfolio item.' });
  }
});

// @route   POST /api/users/:id/endorsements
// @desc    Endorse a user for a skill
// @access  Private
router.post('/:id/endorsements', protect, [
  body('skill').trim().notEmpty().withMessage('Skill is required'),
  body('message').optional().trim().isLength({ max: 300 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    const { skill, message } = req.body;
    const user = await User.findById(req.params.id);
    if (!user || !user.isActive) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    // Prevent self-endorsement
    if (user._id.equals(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot endorse yourself.' });
    }
    // Prevent duplicate endorsement for same skill from same user
    const already = user.endorsements.find(e => e.from.equals(req.user._id) && e.skill === skill);
    if (already) {
      return res.status(400).json({ success: false, message: 'You have already endorsed this user for this skill.' });
    }
    user.endorsements.push({ from: req.user._id, skill, message });
    await user.save();
    res.status(201).json({ success: true, message: 'Endorsement added.', data: { endorsements: user.endorsements } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while adding endorsement.' });
  }
});

// @route   GET /api/users/:id/endorsements
// @desc    List all endorsements for a user
// @access  Public
router.get('/:id/endorsements', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).populate('endorsements.from', 'firstName lastName profileImage');
    if (!user || !user.isActive) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, data: { endorsements: user.endorsements } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while fetching endorsements.' });
  }
});

// @route   DELETE /api/users/:id/endorsements/:endorsementId
// @desc    Remove an endorsement
// @access  Private (only the endorser or the user can remove)
router.delete('/:id/endorsements/:endorsementId', protect, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || !user.isActive) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    const endorsement = user.endorsements.id(req.params.endorsementId);
    if (!endorsement) {
      return res.status(404).json({ success: false, message: 'Endorsement not found' });
    }
    // Only the endorser or the user can remove
    if (!endorsement.from.equals(req.user._id) && !user._id.equals(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Not authorized to remove this endorsement.' });
    }
    endorsement.remove();
    await user.save();
    res.json({ success: true, message: 'Endorsement removed.', data: { endorsements: user.endorsements } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while removing endorsement.' });
  }
});

// @route   POST /api/users/saved-jobs/:jobId
// @desc    Save a job
// @access  Private
router.post('/saved-jobs/:jobId', protect, async (req, res) => {
  try {
    const { jobId } = req.params;
    if (req.user.savedJobs.includes(jobId)) {
      return res.status(400).json({ success: false, message: 'Job already saved.' });
    }
    req.user.savedJobs.push(jobId);
    await req.user.save();
    res.status(201).json({ success: true, message: 'Job saved.', data: { savedJobs: req.user.savedJobs } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while saving job.' });
  }
});

// @route   DELETE /api/users/saved-jobs/:jobId
// @desc    Remove a saved job
// @access  Private
router.delete('/saved-jobs/:jobId', protect, async (req, res) => {
  try {
    const { jobId } = req.params;
    req.user.savedJobs = req.user.savedJobs.filter(j => j.toString() !== jobId);
    await req.user.save();
    res.json({ success: true, message: 'Job removed from saved.', data: { savedJobs: req.user.savedJobs } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while removing saved job.' });
  }
});

// @route   GET /api/users/saved-jobs
// @desc    List all saved jobs for the current user
// @access  Private
router.get('/saved-jobs', protect, async (req, res) => {
  try {
    await req.user.populate('savedJobs');
    res.json({ success: true, data: { savedJobs: req.user.savedJobs } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while fetching saved jobs.' });
  }
});

module.exports = router;

