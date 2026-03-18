const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  // Authentication
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long']
  },
  
  // Profile Information
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    maxlength: [50, 'First name cannot exceed 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    maxlength: [50, 'Last name cannot exceed 50 characters']
  },
  profileImage: {
    type: String,
    default: null
  },
  bio: {
    type: String,
    maxlength: [500, 'Bio cannot exceed 500 characters'],
    default: ''
  },
  location: {
    city: String,
    state: String,
    country: String
  },
  
  // Professional Information
  title: {
    type: String,
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  experience: {
    type: Number,
    min: [0, 'Experience cannot be negative'],
    default: 0
  },
  hourlyRate: {
    type: Number,
    min: [0, 'Hourly rate cannot be negative'],
    default: 0
  },
  
  // Skills and Certifications
  skills: [{
    name: {
      type: String,
      required: true,
      trim: true
    },
    level: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced', 'Expert'],
      default: 'Beginner'
    },
    yearsOfExperience: {
      type: Number,
      min: 0,
      default: 0
    },
    verified: {
      type: Boolean,
      default: false
    }
  }],
  
  // Portfolio
  portfolio: [{
    type: {
      type: String, // image, video, document, link
      required: true
    },
    url: {
      type: String,
      required: true
    },
    title: String,
    description: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Endorsements
  endorsements: [{
    from: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    skill: {
      type: String,
      required: true
    },
    message: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Saved Jobs
  savedJobs: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Job'
  }],
  
  // Account Status
  isVerified: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  
  // Preferences
  preferences: {
    jobNotifications: {
      type: Boolean,
      default: true
    },
    microTaskNotifications: {
      type: Boolean,
      default: true
    },
    emailNotifications: {
      type: Boolean,
      default: true
    }
  },
  
  // Password reset fields
  resetPasswordToken: String,
  resetPasswordExpires: Date,
  
  // Timestamps
  lastActive: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for skill count
userSchema.virtual('skillCount').get(function() {
  return this.skills.length;
});

// Index for search functionality
userSchema.index({ 
  firstName: 'text', 
  lastName: 'text', 
  title: 'text', 
  'skills.name': 'text' 
});

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Method to compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Method to get public profile (without sensitive data)
userSchema.methods.getPublicProfile = function() {
  const userObject = this.toObject();
  delete userObject.password;
  delete userObject.email;
  delete userObject.isVerified;
  delete userObject.isActive;
  delete userObject.preferences;
  return userObject;
};

// Method to add skill
userSchema.methods.addSkill = function(skillData) {
  const existingSkillIndex = this.skills.findIndex(
    skill => skill.name.toLowerCase() === skillData.name.toLowerCase()
  );
  
  if (existingSkillIndex > -1) {
    this.skills[existingSkillIndex] = { ...this.skills[existingSkillIndex], ...skillData };
  } else {
    this.skills.push(skillData);
  }
  
  return this.save();
};

// Method to remove skill
userSchema.methods.removeSkill = function(skillName) {
  this.skills = this.skills.filter(
    skill => skill.name.toLowerCase() !== skillName.toLowerCase()
  );
  return this.save();
};

module.exports = mongoose.model('User', userSchema);

