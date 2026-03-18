const express = require('express');
const { body, query, validationResult } = require('express-validator');
const User = require('../models/User');
const Job = require('../models/Job');
const MicroTask = require('../models/MicroTask');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

/**
 * @swagger
 * /api/search:
 *   get:
 *     summary: Search across users, jobs, and micro-tasks
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *         description: Search query
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [users, jobs, tasks, all]
 *         description: Type of content to search
 *       - in: query
 *         name: skills
 *         schema:
 *           type: string
 *         description: Comma-separated skills to filter by
 *       - in: query
 *         name: location
 *         schema:
 *           type: string
 *         description: Location filter
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Category filter for tasks
 *       - in: query
 *         name: employmentType
 *         schema:
 *           type: string
 *         description: Employment type filter for jobs
 *       - in: query
 *         name: minSalary
 *         schema:
 *           type: number
 *         description: Minimum salary filter
 *       - in: query
 *         name: maxSalary
 *         schema:
 *           type: number
 *         description: Maximum salary filter
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of results per page
 *     responses:
 *       200:
 *         description: Search results
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     users:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/User'
 *                     jobs:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Job'
 *                     tasks:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/MicroTask'
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         limit:
 *                           type: integer
 *                         total:
 *                           type: integer
 *                         pages:
 *                           type: integer
 */
router.get('/', [
  query('q').optional().trim().isLength({ min: 1 }),
  query('type').optional().isIn(['users', 'jobs', 'tasks', 'all']),
  query('skills').optional().trim(),
  query('location').optional().trim(),
  query('category').optional().trim(),
  query('employmentType').optional().isIn(['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship']),
  query('minSalary').optional().isNumeric(),
  query('maxSalary').optional().isNumeric(),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 50 }).toInt()
], optionalAuth, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const {
      q = '',
      type = 'all',
      skills,
      location,
      category,
      employmentType,
      minSalary,
      maxSalary,
      page = 1,
      limit = 10
    } = req.query;

    const skip = (page - 1) * limit;
    const results = {};

    // Build search query
    const searchQuery = q ? {
      $or: [
        { $text: { $search: q } },
        { title: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { firstName: { $regex: q, $options: 'i' } },
        { lastName: { $regex: q, $options: 'i' } },
        { 'company.name': { $regex: q, $options: 'i' } }
      ]
    } : {};

    // Build filters
    const filters = { ...searchQuery };

    if (skills) {
      const skillsArray = skills.split(',').map(s => s.trim());
      filters['skills.name'] = { $in: skillsArray };
    }

    if (location) {
      filters['location.city'] = { $regex: location, $options: 'i' };
    }

    if (category) {
      filters.category = category;
    }

    if (employmentType) {
      filters.employmentType = employmentType;
    }

    if (minSalary || maxSalary) {
      filters['compensation.minAmount'] = {};
      if (minSalary) filters['compensation.minAmount'].$gte = parseFloat(minSalary);
      if (maxSalary) filters['compensation.maxAmount'] = { $lte: parseFloat(maxSalary) };
    }

    // Search users
    if (type === 'all' || type === 'users') {
      const userFilters = { ...filters, isActive: true };
      delete userFilters.category;
      delete userFilters.employmentType;
      delete userFilters['compensation.minAmount'];
      delete userFilters['compensation.maxAmount'];

      const users = await User.find(userFilters)
        .select('-password')
        .populate('skills')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 });

      const totalUsers = await User.countDocuments(userFilters);

      results.users = {
        data: users,
        pagination: {
          page,
          limit,
          total: totalUsers,
          pages: Math.ceil(totalUsers / limit)
        }
      };
    }

    // Search jobs
    if (type === 'all' || type === 'jobs') {
      const jobFilters = { ...filters, status: 'Active' };
      delete jobFilters.category;

      const jobs = await Job.find(jobFilters)
        .populate('postedBy', 'firstName lastName title')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 });

      const totalJobs = await Job.countDocuments(jobFilters);

      results.jobs = {
        data: jobs,
        pagination: {
          page,
          limit,
          total: totalJobs,
          pages: Math.ceil(totalJobs / limit)
        }
      };
    }

    // Search micro-tasks
    if (type === 'all' || type === 'tasks') {
      const taskFilters = { ...filters, status: 'Open' };
      delete taskFilters.employmentType;
      delete taskFilters['compensation.minAmount'];
      delete taskFilters['compensation.maxAmount'];

      const tasks = await MicroTask.find(taskFilters)
        .populate('postedBy', 'firstName lastName title')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 });

      const totalTasks = await MicroTask.countDocuments(taskFilters);

      results.tasks = {
        data: tasks,
        pagination: {
          page,
          limit,
          total: totalTasks,
          pages: Math.ceil(totalTasks / limit)
        }
      };
    }

    res.json({
      success: true,
      message: 'Search completed successfully',
      data: results
    });

  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during search'
    });
  }
});

/**
 * @swagger
 * /api/search/suggestions:
 *   get:
 *     summary: Get search suggestions
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *         required: true
 *         description: Partial search query
 *     responses:
 *       200:
 *         description: Search suggestions
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     skills:
 *                       type: array
 *                       items:
 *                         type: string
 *                     locations:
 *                       type: array
 *                       items:
 *                         type: string
 *                     companies:
 *                       type: array
 *                       items:
 *                         type: string
 */
router.get('/suggestions', [
  query('q').trim().isLength({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { q } = req.query;
    const suggestions = {};

    // Get skill suggestions
    const skills = await User.distinct('skills.name', {
      'skills.name': { $regex: q, $options: 'i' }
    });
    suggestions.skills = skills.slice(0, 5);

    // Get location suggestions
    const locations = await User.distinct('location.city', {
      'location.city': { $regex: q, $options: 'i' }
    });
    suggestions.locations = locations.slice(0, 5);

    // Get company suggestions
    const companies = await Job.distinct('company.name', {
      'company.name': { $regex: q, $options: 'i' }
    });
    suggestions.companies = companies.slice(0, 5);

    res.json({
      success: true,
      data: suggestions
    });

  } catch (error) {
    console.error('Suggestions error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while getting suggestions'
    });
  }
});

module.exports = router; 