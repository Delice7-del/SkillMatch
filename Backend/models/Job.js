const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
  // Job Details
  title: {
    type: String,
    required: [true, 'Job title is required'],
    trim: true,
    maxlength: [100, 'Job title cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Job description is required'],
    maxlength: [2000, 'Job description cannot exceed 2000 characters']
  },
  
  // Company Information
  company: {
    name: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true
    },
    logo: String,
    description: String,
    website: String
  },
  
  // Job Requirements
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
    },
    isRequired: {
      type: Boolean,
      default: true
    }
  }],
  
  preferredSkills: [{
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
  
  // Location and Type
  location: {
    type: {
      type: String,
      enum: ['Remote', 'On-site', 'Hybrid'],
      default: 'On-site'
    },
    city: String,
    state: String,
    country: String,
    coordinates: {
      lat: Number,
      lng: Number
    }
  },
  
  // Compensation
  compensation: {
    type: {
      enum: ['Hourly', 'Salary', 'Project-based', 'Negotiable'],
      required: true
    },
    minAmount: {
      type: Number,
      min: 0,
      required: true
    },
    maxAmount: {
      type: Number,
      min: 0
    },
    currency: {
      type: String,
      default: 'USD'
    },
    benefits: [String]
  },
  
  // Job Details
  employmentType: {
    type: String,
    enum: ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship'],
    required: true
  },
  experienceLevel: {
    type: String,
    enum: ['Entry', 'Mid-level', 'Senior', 'Lead', 'Executive'],
    required: true
  },
  duration: {
    type: String,
    enum: ['Permanent', 'Temporary', 'Contract', 'Seasonal'],
    default: 'Permanent'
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
    enum: ['Active', 'Paused', 'Closed', 'Draft'],
    default: 'Active'
  },
  isRemote: {
    type: Boolean,
    default: false
  },
  isUrgent: {
    type: Boolean,
    default: false
  },
  
  // Application Tracking
  applications: [{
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
      enum: ['Applied', 'Under Review', 'Interview', 'Rejected', 'Hired'],
      default: 'Applied'
    },
    coverLetter: String,
    resume: String,
    skillsMatch: {
      type: Number,
      min: 0,
      max: 100,
      default: 0
    }
  }],
  
  // Metrics
  views: {
    type: Number,
    default: 0
  },
  applicationsCount: {
    type: Number,
    default: 0
  },
  
  // Expiry
  expiresAt: {
    type: Date,
    default: function() {
      return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days from now
    }
  }
}, {
  timestamps: true
});

// Virtual for application count
jobSchema.virtual('activeApplicationsCount').get(function() {
  return this.applications.filter(app => 
    ['Applied', 'Under Review', 'Interview'].includes(app.status)
  ).length;
});

// Virtual for days until expiry
jobSchema.virtual('daysUntilExpiry').get(function() {
  const now = new Date();
  const expiry = this.expiresAt;
  const diffTime = expiry - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 0;
});

// Index for search functionality
jobSchema.index({
  title: 'text',
  description: 'text',
  'company.name': 'text',
  'requiredSkills.name': 'text',
  'preferredSkills.name': 'text'
});

// Index for location-based queries
jobSchema.index({ 'location.coordinates': '2dsphere' });

// Pre-save middleware to update application count
jobSchema.pre('save', function(next) {
  this.applicationsCount = this.applications.length;
  next();
});

// Method to add application
jobSchema.methods.addApplication = function(applicationData) {
  // Check if user already applied
  const existingApplication = this.applications.find(
    app => app.applicant.toString() === applicationData.applicant.toString()
  );
  
  if (existingApplication) {
    throw new Error('User has already applied for this job');
  }
  
  this.applications.push(applicationData);
  this.applicationsCount = this.applications.length;
  return this.save();
};

// Method to update application status
jobSchema.methods.updateApplicationStatus = function(applicationId, newStatus) {
  const application = this.applications.id(applicationId);
  if (!application) {
    throw new Error('Application not found');
  }
  
  application.status = newStatus;
  return this.save();
};

// Method to calculate skills match for a user
jobSchema.methods.calculateSkillsMatch = function(userSkills) {
  if (!userSkills || userSkills.length === 0) return 0;
  
  let totalScore = 0;
  let maxScore = 0;
  
  // Calculate score for required skills
  this.requiredSkills.forEach(requiredSkill => {
    maxScore += 100; // Max score for each required skill
    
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
      if (userSkill.yearsOfExperience >= requiredSkill.level === 'Expert' ? 5 : 2) {
        skillScore += 20;
      }
      
      totalScore += Math.min(skillScore, 100);
    }
  });
  
  return maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
};

// Static method to find jobs by skills
jobSchema.statics.findBySkills = function(skillNames, options = {}) {
  const query = {
    status: 'Active',
    expiresAt: { $gt: new Date() }
  };
  
  if (skillNames && skillNames.length > 0) {
    query.$or = [
      { 'requiredSkills.name': { $in: skillNames } },
      { 'preferredSkills.name': { $in: skillNames } }
    ];
  }
  
  return this.find(query)
    .populate('postedBy', 'firstName lastName title company')
    .sort(options.sort || { createdAt: -1 })
    .limit(options.limit || 20);
};

module.exports = mongoose.model('Job', jobSchema);

