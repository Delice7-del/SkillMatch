const express = require('express');
const { body, validationResult } = require('express-validator');
const MicroTask = require('../models/MicroTask');
const { protect, requireOwnership, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/micro-tasks
// @desc    Create a new micro task
// @access  Private
router.post('/', [
  protect,
  body('title').trim().isLength({ min: 5, max: 100 }),
  body('description').trim().isLength({ min: 20, max: 1000 }),
  body('requiredSkills').isArray({ min: 1 }),
  body('category').isIn(['Development', 'Design', 'Writing', 'Data Entry', 'Research', 'Translation', 'Audio/Video', 'Other']),
  body('complexity').isIn(['Simple', 'Moderate', 'Complex']),
  body('estimatedHours').isFloat({ min: 0.5, max: 24 }),
  body('budget.amount').isFloat({ min: 1 }),
  body('deadline').isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const taskData = {
      ...req.body,
      postedBy: req.user._id
    };

    const task = new MicroTask(taskData);
    await task.save();

    res.status(201).json({
      success: true,
      message: 'Micro task posted successfully',
      data: { task }
    });
  } catch (error) {
    console.error('Task creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating task'
    });
  }
});

// @route   GET /api/micro-tasks
// @desc    Get all micro tasks with filters
// @access  Public
router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      skills,
      category,
      complexity,
      minBudget,
      maxBudget,
      urgent
    } = req.query;

    const query = { status: 'Open', expiresAt: { $gt: new Date() } };

    // Search functionality
    if (search) {
      query.$text = { $search: search };
    }

    // Skills filter
    if (skills) {
      const skillArray = skills.split(',').map(s => s.trim());
      query['requiredSkills.name'] = { $in: skillArray };
    }

    // Category filter
    if (category) {
      query.category = category;
    }

    // Complexity filter
    if (complexity) {
      query.complexity = complexity;
    }

    // Budget filter
    if (minBudget || maxBudget) {
      query.budget = {};
      if (minBudget) query.budget.amount = { $gte: parseFloat(minBudget) };
      if (maxBudget) query.budget.amount = { $lte: parseFloat(maxBudget) };
    }

    // Urgent filter
    if (urgent === 'true') {
      query.isUrgent = true;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const tasks = await MicroTask.find(query)
      .populate('postedBy', 'firstName lastName title')
      .sort({ isUrgent: -1, createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await MicroTask.countDocuments(query);

    res.json({
      success: true,
      data: {
        tasks,
        pagination: {
          current: parseInt(page),
          total: Math.ceil(total / parseInt(limit)),
          hasNext: skip + tasks.length < total,
          hasPrev: parseInt(page) > 1
        }
      }
    });
  } catch (error) {
    console.error('Tasks fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching tasks'
    });
  }
});

// @route   GET /api/micro-tasks/urgent
// @desc    Get urgent micro tasks
// @access  Public
router.get('/urgent', async (req, res) => {
  try {
    const urgentTasks = await MicroTask.findUrgent();

    res.json({
      success: true,
      data: { tasks: urgentTasks }
    });
  } catch (error) {
    console.error('Urgent tasks fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching urgent tasks'
    });
  }
});

// @route   GET /api/micro-tasks/:id
// @desc    Get micro task by ID
// @access  Public
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const task = await MicroTask.findById(req.params.id)
      .populate('postedBy', 'firstName lastName title')
      .populate('assignedTo', 'firstName lastName title profileImage')
      .populate('submissions.applicant', 'firstName lastName title profileImage');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    // Increment views
    task.views += 1;
    await task.save();

    res.json({
      success: true,
      data: { task }
    });
  } catch (error) {
    console.error('Task fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching task'
    });
  }
});

// @route   PUT /api/micro-tasks/:id
// @desc    Update micro task
// @access  Private (owner only)
router.put('/:id', requireOwnership('MicroTask'), async (req, res) => {
  try {
    const updates = req.body;
    const allowedUpdates = [
      'title', 'description', 'requiredSkills', 'category', 'complexity',
      'estimatedHours', 'budget', 'deadline', 'deliverables', 'isUrgent'
    ];

    const filteredUpdates = {};
    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        filteredUpdates[field] = updates[field];
      }
    });

    const task = await MicroTask.findByIdAndUpdate(
      req.params.id,
      filteredUpdates,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Task updated successfully',
      data: { task }
    });
  } catch (error) {
    console.error('Task update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating task'
    });
  }
});

// @route   DELETE /api/micro-tasks/:id
// @desc    Delete micro task
// @access  Private (owner only)
router.delete('/:id', requireOwnership('MicroTask'), async (req, res) => {
  try {
    await MicroTask.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Task deleted successfully'
    });
  } catch (error) {
    console.error('Task deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting task'
    });
  }
});

// @route   POST /api/micro-tasks/:id/apply
// @desc    Apply for a micro task
// @access  Private
router.post('/:id/apply', [
  protect,
  body('proposal').trim().isLength({ min: 10, max: 1000 }),
  body('estimatedCompletionTime').isFloat({ min: 0.5, max: 24 }),
  body('price').optional().isFloat({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const task = await MicroTask.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    if (task.status !== 'Open') {
      return res.status(400).json({
        success: false,
        message: 'Task is not accepting applications'
      });
    }

    const submissionData = {
      applicant: req.user._id,
      proposal: req.body.proposal,
      estimatedCompletionTime: req.body.estimatedCompletionTime,
      price: req.body.price || task.budget.amount,
      skillsMatch: task.calculateSkillsMatch(req.user.skills)
    };

    await task.addSubmission(submissionData);

    res.json({
      success: true,
      message: 'Application submitted successfully',
      data: { submission: submissionData }
    });
  } catch (error) {
    console.error('Task application error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error while applying for task'
    });
  }
});

// @route   POST /api/micro-tasks/:id/assign
// @desc    Assign task to an applicant
// @access  Private (owner only)
router.post('/:id/assign', requireOwnership('MicroTask'), async (req, res) => {
  try {
    const { applicantId } = req.body;
    
    if (!applicantId) {
      return res.status(400).json({
        success: false,
        message: 'Applicant ID is required'
      });
    }

    const task = await MicroTask.findById(req.params.id);
    const submission = task.submissions.find(
      sub => sub.applicant.toString() === applicantId
    );

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Application not found'
      });
    }

    // Update submission status
    submission.status = 'Selected';
    
    // Assign task
    await task.assignTask(applicantId);

    res.json({
      success: true,
      message: 'Task assigned successfully',
      data: { task }
    });
  } catch (error) {
    console.error('Task assignment error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error while assigning task'
    });
  }
});

module.exports = router;

