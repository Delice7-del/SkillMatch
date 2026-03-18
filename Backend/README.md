# SkillMatch Backend API

Complete backend API for SkillMatch platform with authentication, job management, micro-tasks, certifications, and admin features.

## 🚀 Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Setup environment**
   ```bash
   cp env.example .env
   # Update .env with your configuration
   ```

3. **Start server**
   ```bash
   npm run dev  # Development
   npm start    # Production
   ```

## 📚 API Documentation

- **Swagger Docs**: `http://localhost:5000/api-docs`
- **API Info**: `http://localhost:5000/api`
- **Health Check**: `http://localhost:5000/api/health`

## 🧪 Testing

```bash
npm test              # Run tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```

## 🔧 Features

- ✅ **Authentication** - JWT-based auth with password reset
- ✅ **User Management** - Profiles, skills, portfolio
- ✅ **Job System** - Posting, applications, matching
- ✅ **Micro-Tasks** - Small project management
- ✅ **Certifications** - Quiz and certificate verification
- ✅ **Search** - Advanced multi-criteria search
- ✅ **Admin Panel** - User management and reports
- ✅ **Email Service** - Automated notifications
- ✅ **File Upload** - Cloudinary integration
- ✅ **API Docs** - Complete Swagger documentation
- ✅ **Testing** - Unit and integration tests
- ✅ **Security** - Rate limiting, validation, CORS

## 📁 Structure

```
Backend/
├── config/          # Database config
├── middleware/      # Auth middleware
├── models/          # Database models
├── routes/          # API routes
├── services/        # Email & file services
├── tests/           # Test files
└── server.js        # Main server
```

## 🔐 Authentication

Include JWT token in headers:
```
Authorization: Bearer <token>
```

## 🚀 Production

Set up:
- MongoDB (Atlas recommended)
- Cloudinary for file storage
- Email service (SendGrid/AWS SES)
- Environment variables
- SSL certificate

---

**SkillMatch Backend** - Where Skills Matter Most 🚀 