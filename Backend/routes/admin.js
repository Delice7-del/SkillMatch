const express = require('express');
const { body, query, validationResult } = require('express-validator');
const User = require('../models/User');
const Job = require('../models/Job');
const MicroTask = require('../models/MicroTask');
const Certification = require('../models/Certification');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

// Admin middleware - require admin role
const requireAdmin = requireRole(['admin']);

router.get('/dashboard', protect, requireAdmin, async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // User statistics
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const verifiedUsers = await User.countDocuments({ isVerified: true });
    const newUsersThisMonth = await User.countDocuments({
      createdAt: { $gte: startOfMonth }
    });

    // Job statistics
    const totalJobs = await Job.countDocuments();
    const activeJobs = await Job.countDocuments({ status: 'Active' });
    const totalApplications = await Job.aggregate([
      { $group: { _id: null, total: { $sum: { $size: '$applications' } } } }
    ]);

    // Task statistics
    const totalTasks = await MicroTask.countDocuments();
    const openTasks = await MicroTask.countDocuments({ status: 'Open' });
    const completedTasks = await MicroTask.countDocuments({ status: 'Completed' });

    // Certification statistics
    const totalCertifications = await Certification.countDocuments();
    const pendingCertifications = await Certification.countDocuments({ status: 'pending' });
    const verifiedCertifications = await Certification.countDocuments({ status: 'verified' });

    const stats = {
      users: {
        total: totalUsers,
        active: activeUsers,
        verified: verifiedUsers,
        newThisMonth: newUsersThisMonth
      },
      jobs: {
        total: totalJobs,
        active: activeJobs,
        applications: totalApplications[0]?.total || 0
      },
      tasks: {
        total: totalTasks,
        open: openTasks,
        completed: completedTasks
      },
      certifications: {
        total: totalCertifications,
        pending: pendingCertifications,
        verified: verifiedCertifications
      }
    };

    res.json({
      success: true,
      data: stats
    });

  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching dashboard data'
    });
  }
});

router.get('/users', protect, requireAdmin, [
  query('status').optional().isIn(['active', 'inactive', 'verified', 'unverified']),
  query('search').optional().trim(),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 50 }).toInt()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { status, search, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    // Build filters
    const filters = {};
    
    if (status === 'active') filters.isActive = true;
    if (status === 'inactive') filters.isActive = false;
    if (status === 'verified') filters.isVerified = true;
    if (status === 'unverified') filters.isVerified = false;
    
    if (search) {
      filters.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(filters)
      .select('-password')
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const total = await User.countDocuments(filters);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Admin users error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching users'
    });
  }
});

router.put('/users/:userId', protect, requireAdmin, [
  body('isActive').optional().isBoolean(),
  body('isVerified').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { userId } = req.params;
    const { isActive, isVerified } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update user status
    if (typeof isActive === 'boolean') user.isActive = isActive;
    if (typeof isVerified === 'boolean') user.isVerified = isVerified;

    await user.save();

    res.json({
      success: true,
      message: 'User updated successfully',
      data: { user: user.getPublicProfile() }
    });

  } catch (error) {
    console.error('Admin user update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating user'
    });
  }
});

router.get('/certifications', protect, requireAdmin, [
  query('status').optional().isIn(['pending', 'verified', 'rejected']),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 50 }).toInt()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { status, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const filters = {};
    if (status) filters.status = status;

    const certifications = await Certification.find(filters)
      .populate('user', 'firstName lastName email')
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const total = await Certification.countDocuments(filters);

    res.json({
      success: true,
      data: {
        certifications,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Admin certifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching certifications'
    });
  }
});

router.put('/certifications/:certId/verify', protect, requireAdmin, [
  body('status').isIn(['verified', 'rejected']),
  body('reason').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { certId } = req.params;
    const { status, reason } = req.body;

    const certification = await Certification.findById(certId)
      .populate('user', 'firstName lastName email');

    if (!certification) {
      return res.status(404).json({
        success: false,
        message: 'Certification not found'
      });
    }

    certification.status = status;
    certification.meta = {
      ...certification.meta,
      adminReview: {
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
        reason: reason || null
      }
    };

    await certification.save();

    // Update user skill verification if certification is verified
    if (status === 'verified') {
      await User.updateOne(
        { 
          _id: certification.user._id,
          'skills.name': certification.skill 
        },
        { 
          $set: { 'skills.$.verified': true } 
        }
      );
    }

    res.json({
      success: true,
      message: `Certification ${status} successfully`,
      data: { certification }
    });

  } catch (error) {
    console.error('Admin certification verify error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating certification'
    });
  }
});

module.exports = router; 