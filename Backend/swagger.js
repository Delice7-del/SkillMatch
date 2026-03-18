const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'SkillMatch API',
      version: '1.0.0',
      description: 'API documentation for SkillMatch - Where Skills Matter Most',
      contact: {
        name: 'SkillMatch Team',
        email: 'support@skillmatch.com'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      {
        url: 'http://localhost:5000/api',
        description: 'Development server'
      },
      {
        url: 'https://api.skillmatch.com',
        description: 'Production server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            email: { type: 'string', format: 'email' },
            title: { type: 'string' },
            bio: { type: 'string' },
            location: {
              type: 'object',
              properties: {
                city: { type: 'string' },
                state: { type: 'string' },
                country: { type: 'string' }
              }
            },
            skills: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  level: { type: 'string', enum: ['Beginner', 'Intermediate', 'Advanced', 'Expert'] },
                  yearsOfExperience: { type: 'number' },
                  verified: { type: 'boolean' }
                }
              }
            },
            isVerified: { type: 'boolean' },
            isActive: { type: 'boolean' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' }
          }
        },
        Job: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            company: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                logo: { type: 'string' },
                website: { type: 'string' }
              }
            },
            requiredSkills: {
              type: 'array',
              items: { type: 'string' }
            },
            compensation: {
              type: 'object',
              properties: {
                type: { type: 'string', enum: ['Hourly', 'Salary', 'Project-based', 'Negotiable'] },
                minAmount: { type: 'number' },
                maxAmount: { type: 'number' },
                currency: { type: 'string', default: 'USD' }
              }
            },
            employmentType: { type: 'string', enum: ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship'] },
            experienceLevel: { type: 'string', enum: ['Entry', 'Mid-level', 'Senior', 'Lead', 'Executive'] },
            status: { type: 'string', enum: ['Active', 'Paused', 'Closed', 'Draft'] },
            isRemote: { type: 'boolean' },
            postedBy: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' }
          }
        },
        MicroTask: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            requiredSkills: {
              type: 'array',
              items: { type: 'string' }
            },
            category: { type: 'string', enum: ['Development', 'Design', 'Writing', 'Data Entry', 'Research', 'Translation', 'Audio/Video', 'Other'] },
            complexity: { type: 'string', enum: ['Simple', 'Moderate', 'Complex'] },
            estimatedHours: { type: 'number' },
            budget: {
              type: 'object',
              properties: {
                amount: { type: 'number' },
                currency: { type: 'string', default: 'USD' }
              }
            },
            deadline: { type: 'string', format: 'date-time' },
            status: { type: 'string', enum: ['Open', 'In Progress', 'Completed', 'Cancelled'] },
            postedBy: { type: 'string' },
            assignedTo: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' }
          }
        },
        Certification: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            user: { type: 'string' },
            skill: { type: 'string' },
            type: { type: 'string', enum: ['quiz', 'upload'] },
            score: { type: 'number' },
            certificateUrl: { type: 'string' },
            status: { type: 'string', enum: ['pending', 'verified', 'rejected'] },
            issuedBy: { type: 'string' },
            issuedAt: { type: 'string', format: 'date-time' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' }
          }
        },
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string' },
            errors: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  field: { type: 'string' },
                  message: { type: 'string' }
                }
              }
            }
          }
        },
        Success: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string' },
            data: { type: 'object' }
          }
        }
      }
    }
  },
  apis: [
    './routes/*.js',
    './models/*.js'
  ]
};

const specs = swaggerJsdoc(options);

module.exports = specs; 