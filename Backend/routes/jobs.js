const express = require('express');
const { body, validationResult } = require('express-validator');
const Job = require('../models/Job');
const { protect, requireOwnership, optionalAuth } = require('../middleware/auth');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const router = express.Router();

// Set up multer storage for resume uploads
const resumeStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, '../uploads/resumes'));
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});
const uploadResume = multer({ storage: resumeStorage });

// Ensure uploads/resumes directory exists
const resumeDir = path.join(__dirname, '../uploads/resumes');
if (!fs.existsSync(resumeDir)) {
  fs.mkdirSync(resumeDir, { recursive: true });
}

// @route   POST /api/jobs
// @desc    Create a new job posting
// @access  Private
router.post('/', [
  protect,
  body('title').trim().isLength({ min: 5, max: 100 }),
  body('description').trim().isLength({ min: 20, max: 2000 }),
  body('company.name').trim().notEmpty(),
  body('requiredSkills').isArray({ min: 1 }),
  body('compensation.type').isIn(['Hourly', 'Salary', 'Project-based', 'Negotiable']),
  body('compensation.minAmount').isNumeric().isFloat({ min: 0 }),
  body('employmentType').isIn(['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship']),
  body('experienceLevel').isIn(['Entry', 'Mid-level', 'Senior', 'Lead', 'Executive'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const jobData = {
      ...req.body,
      postedBy: req.user._id
    };

    const job = new Job(jobData);
    await job.save();

    res.status(201).json({
      success: true,
      message: 'Job posted successfully',
      data: { job }
    });
  } catch (error) {
    console.error('Job creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating job'
    });
  }
});

// @route   GET /api/jobs
// @desc    Get all jobs with filters
// @access  Public
router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      skills,
      location,
      employmentType,
      experienceLevel,
      minSalary,
      maxSalary,
      remote
    } = req.query;

    const query = { status: 'Active', expiresAt: { $gt: new Date() } };

    // Search functionality
    if (search) {
      query.$text = { $search: search };
    }

    // Skills filter
    if (skills) {
      const skillArray = skills.split(',').map(s => s.trim());
      query.$or = [
        { 'requiredSkills.name': { $in: skillArray } },
        { 'preferredSkills.name': { $in: skillArray } }
      ];
    }

    // Location filter
    if (location) {
      if (location === 'Remote') {
        query['location.type'] = 'Remote';
      } else {
        query.$or = [
          { 'location.city': { $regex: location, $options: 'i' } },
          { 'location.state': { $regex: location, $options: 'i' } },
          { 'location.country': { $regex: location, $options: 'i' } }
        ];
      }
    }

    // Employment type filter
    if (employmentType) {
      query.employmentType = employmentType;
    }

    // Experience level filter
    if (experienceLevel) {
      query.experienceLevel = experienceLevel;
    }

    // Salary filter
    if (minSalary || maxSalary) {
      query.compensation = {};
      if (minSalary) query.compensation.minAmount = { $gte: parseFloat(minSalary) };
      if (maxSalary) query.compensation.maxAmount = { $lte: parseFloat(maxSalary) };
    }

    // Remote filter
    if (remote === 'true') {
      query['location.type'] = 'Remote';
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const jobs = await Job.find(query)
      .populate('postedBy', 'firstName lastName title company')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Job.countDocuments(query);

    res.json({
      success: true,
      data: {
        jobs,
        pagination: {
          current: parseInt(page),
          total: Math.ceil(total / parseInt(limit)),
          hasNext: skip + jobs.length < total,
          hasPrev: parseInt(page) > 1
        }
      }
    });
  } catch (error) {
    console.error('Jobs fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching jobs'
    });
  }
});

// @route   GET /api/jobs/:id
// @desc    Get job by ID
// @access  Public
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const job = await Job.findById(req.params.id)
      .populate('postedBy', 'firstName lastName title company')
      .populate('applications.applicant', 'firstName lastName title profileImage');

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    // Increment views
    job.views += 1;
    await job.save();

    res.json({
      success: true,
      data: { job }
    });
  } catch (error) {
    console.error('Job fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching job'
    });
  }
});

// @route   PUT /api/jobs/:id
// @desc    Update job
// @access  Private (owner only)
router.put('/:id', requireOwnership('Job'), async (req, res) => {
  try {
    const updates = req.body;
    const allowedUpdates = [
      'title', 'description', 'company', 'requiredSkills', 'preferredSkills',
      'location', 'compensation', 'employmentType', 'experienceLevel',
      'status', 'isUrgent', 'deadline'
    ];

    const filteredUpdates = {};
    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        filteredUpdates[field] = updates[field];
      }
    });

    const job = await Job.findByIdAndUpdate(
      req.params.id,
      filteredUpdates,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Job updated successfully',
      data: { job }
    });
  } catch (error) {
    console.error('Job update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating job'
    });
  }
});

// @route   DELETE /api/jobs/:id
// @desc    Delete job
// @access  Private (owner only)
router.delete('/:id', requireOwnership('Job'), async (req, res) => {
  try {
    await Job.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Job deleted successfully'
    });
  } catch (error) {
    console.error('Job deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting job'
    });
  }
});

// @route   POST /api/jobs/:id/apply
// @desc    Apply for a job
// @access  Private
router.post('/:id/apply', protect, uploadResume.single('resumeFile'), [
  body('coverLetter').optional().trim().isLength({ max: 1000 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }
    if (job.status !== 'Active') {
      return res.status(400).json({ success: false, message: 'Job is not accepting applications' });
    }
    // Prevent duplicate application
    if (job.applications.some(app => app.applicant.toString() === req.user._id.toString())) {
      return res.status(400).json({ success: false, message: 'You have already applied for this job.' });
    }
    let resumeUrl = req.body.resume;
    if (req.file) {
      resumeUrl = '/uploads/resumes/' + req.file.filename;
    }
    const applicationData = {
      applicant: req.user._id,
      coverLetter: req.body.coverLetter,
      resume: resumeUrl,
      skillsMatch: job.calculateSkillsMatch(req.user.skills)
    };
    await job.addApplication(applicationData);
    res.json({ success: true, message: 'Application submitted successfully', data: { application: applicationData } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error while applying for job' });
  }
});

// List applications for a job (employer only)
router.get('/:id/applications', requireOwnership('Job'), async (req, res) => {
  try {
    const job = await Job.findById(req.params.id).populate('applications.applicant', 'firstName lastName title profileImage');
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }
    res.json({ success: true, data: { applications: job.applications } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error while fetching applications.' });
  }
});

module.exports = router;

