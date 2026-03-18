const mongoose = require('mongoose');

const microTaskSchema = new mongoose.Schema({
  // Task Details
  title: {
    type: String,
    required: [true, 'Task title is required'],
    trim: true,
    maxlength: [100, 'Task title cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Task description is required'],
    maxlength: [1000, 'Task description cannot exceed 1000 characters']
  },
  
  // Task Requirements
  requiredSkills: [{
    name: {
      type: String,
      required: true,
      trim: true
    },
    level: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced', 'Expert'],
      required: true
    }
  }],
  
  // Task Details
  category: {
    type: String,
    enum: ['Development', 'Design', 'Writing', 'Data Entry', 'Research', 'Translation', 'Audio/Video', 'Other'],
    required: true
  },
  complexity: {
    type: String,
    enum: ['Simple', 'Moderate', 'Complex'],
    default: 'Simple'
  },
  estimatedHours: {
    type: Number,
    min: [0.5, 'Estimated hours must be at least 0.5'],
    max: [24, 'Estimated hours cannot exceed 24'],
    required: true
  },
  
  // Compensation
  budget: {
    type: {
      enum: ['Fixed', 'Hourly', 'Negotiable'],
      default: 'Fixed'
    },
    amount: {
      type: Number,
      min: [1, 'Budget amount must be at least 1'],
      required: true
    },
    currency: {
      type: String,
      default: 'USD'
    }
  },
  
  // Posted by
  postedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Status and Visibility
  status: {
    type: String,
    enum: ['Open', 'In Progress', 'Completed', 'Cancelled', 'Expired'],
    default: 'Open'
  },
  isUrgent: {
    type: Boolean,
    default: false
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  
  // Assignment and Completion
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  assignedAt: Date,
  startedAt: Date,
  completedAt: Date,
  
  // Deliverables
  deliverables: [{
    name: String,
    description: String,
    required: Boolean,
    fileType: String
  }],
  
  // Submissions
  submissions: [{
    applicant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    appliedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['Applied', 'Selected', 'Rejected'],
      default: 'Applied'
    },
    proposal: String,
    estimatedCompletionTime: Number,
    price: Number,
    skillsMatch: {
      type: Number,
      min: 0,
      max: 100,
      default: 0
    }
  }],
  
  // Files and Attachments
  attachments: [{
    name: String,
    url: String,
    fileType: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Timeline
  deadline: {
    type: Date,
    required: true
  },
  expiresAt: {
    type: Date,
    default: function() {
      return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days from now
    }
  },
  
  // Metrics
  views: {
    type: Number,
    default: 0
  },
  applicationsCount: {
    type: Number,
    default: 0
  },
  
  // Reviews and Ratings
  review: {
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    comment: String,
    reviewedAt: Date
  }
}, {
  timestamps: true
});

// Virtual for days until deadline
microTaskSchema.virtual('daysUntilDeadline').get(function() {
  const now = new Date();
  const deadline = this.deadline;
  const diffTime = deadline - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 0;
});

// Virtual for hourly rate
microTaskSchema.virtual('hourlyRate').get(function() {
  if (this.budget.type === 'Hourly') {
    return this.budget.amount;
  }
  return this.budget.amount / this.estimatedHours;
});

// Virtual for active applications count
microTaskSchema.virtual('activeApplicationsCount').get(function() {
  return this.submissions.filter(sub => 
    ['Applied', 'Selected'].includes(sub.status)
  ).length;
});

// Index for search functionality
microTaskSchema.index({
  title: 'text',
  description: 'text',
  'requiredSkills.name': 'text',
  category: 1
});

// Index for status and category queries
microTaskSchema.index({ status: 1, category: 1, createdAt: -1 });

// Pre-save middleware to update application count
microTaskSchema.pre('save', function(next) {
  this.applicationsCount = this.submissions.length;
  next();
});

// Method to add submission
microTaskSchema.methods.addSubmission = function(submissionData) {
  // Check if user already applied
  const existingSubmission = this.submissions.find(
    sub => sub.applicant.toString() === submissionData.applicant.toString()
  );
  
  if (existingSubmission) {
    throw new Error('User has already applied for this task');
  }
  
  this.submissions.push(submissionData);
  this.applicationsCount = this.submissions.length;
  return this.save();
});

// Method to assign task
microTaskSchema.methods.assignTask = function(userId) {
  if (this.status !== 'Open') {
    throw new Error('Task is not available for assignment');
  }
  
  this.assignedTo = userId;
  this.assignedAt = new Date();
  this.status = 'In Progress';
  return this.save();
};

// Method to complete task
microTaskSchema.methods.completeTask = function() {
  if (this.status !== 'In Progress') {
    throw new Error('Task is not in progress');
  }
  
  this.completedAt = new Date();
  this.status = 'Completed';
  return this.save();
};

// Method to calculate skills match for a user
microTaskSchema.methods.calculateSkillsMatch = function(userSkills) {
  if (!userSkills || userSkills.length === 0) return 0;
  
  let totalScore = 0;
  let maxScore = 0;
  
  this.requiredSkills.forEach(requiredSkill => {
    maxScore += 100;
    
    const userSkill = userSkills.find(skill => 
      skill.name.toLowerCase() === requiredSkill.name.toLowerCase()
    );
    
    if (userSkill) {
      let skillScore = 0;
      
      // Base score for having the skill
      skillScore += 40;
      
      // Score based on level match
      const levelScores = { 'Beginner': 0, 'Intermediate': 20, 'Advanced': 40, 'Expert': 40 };
      skillScore += levelScores[userSkill.level] || 0;
      
      // Score based on experience
      if (userSkill.yearsOfExperience >= 1) {
        skillScore += 20;
      }
      
      totalScore += Math.min(skillScore, 100);
    }
  });
  
  return maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
};

// Static method to find tasks by skills
microTaskSchema.statics.findBySkills = function(skillNames, options = {}) {
  const query = {
    status: 'Open',
    expiresAt: { $gt: new Date() }
  };
  
  if (skillNames && skillNames.length > 0) {
    query['requiredSkills.name'] = { $in: skillNames };
  }
  
  return this.find(query)
    .populate('postedBy', 'firstName lastName title')
    .sort(options.sort || { createdAt: -1 })
    .limit(options.limit || 20);
};

// Static method to find urgent tasks
microTaskSchema.statics.findUrgent = function() {
  return this.find({
    status: 'Open',
    isUrgent: true,
    expiresAt: { $gt: new Date() }
  }).populate('postedBy', 'firstName lastName title');
};

module.exports = mongoose.model('MicroTask', microTaskSchema);

