const nodemailer = require('nodemailer');

// Create transporter
const createTransporter = () => {
  return nodemailer.createTransporter({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

// Email templates
const emailTemplates = {
  welcome: (userName) => ({
    subject: 'Welcome to SkillMatch! 🎉',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #3273dc;">Welcome to SkillMatch!</h2>
        <p>Hi ${userName},</p>
        <p>Thank you for joining SkillMatch - Where Skills Matter Most!</p>
        <p>We're excited to help you showcase your skills and connect with amazing opportunities.</p>
        <p>Get started by:</p>
        <ul>
          <li>Completing your profile</li>
          <li>Adding your skills</li>
          <li>Browsing available jobs and micro-tasks</li>
        </ul>
        <p>Best regards,<br>The SkillMatch Team</p>
      </div>
    `
  }),

  jobApplication: (jobTitle, companyName) => ({
    subject: `Application Received - ${jobTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #3273dc;">Application Received</h2>
        <p>Your application for <strong>${jobTitle}</strong> at <strong>${companyName}</strong> has been received.</p>
        <p>We'll notify you when the employer reviews your application.</p>
        <p>Best regards,<br>The SkillMatch Team</p>
      </div>
    `
  }),

  taskAssigned: (taskTitle, budget) => ({
    subject: `Task Assigned - ${taskTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #3273dc;">Task Assigned!</h2>
        <p>Congratulations! You've been assigned the task: <strong>${taskTitle}</strong></p>
        <p>Budget: $${budget}</p>
        <p>Please review the task details and start working on it.</p>
        <p>Best regards,<br>The SkillMatch Team</p>
      </div>
    `
  }),

  passwordReset: (resetLink) => ({
    subject: 'Password Reset Request',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #3273dc;">Password Reset</h2>
        <p>You requested a password reset for your SkillMatch account.</p>
        <p>Click the link below to reset your password:</p>
        <a href="${resetLink}" style="background-color: #3273dc; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">Reset Password</a>
        <p>If you didn't request this, please ignore this email.</p>
        <p>Best regards,<br>The SkillMatch Team</p>
      </div>
    `
  }),

  certificationVerified: (skillName) => ({
    subject: `Certification Verified - ${skillName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #3273dc;">Certification Verified! 🎉</h2>
        <p>Congratulations! Your <strong>${skillName}</strong> certification has been verified.</p>
        <p>This will help boost your profile visibility and increase your chances of getting hired.</p>
        <p>Best regards,<br>The SkillMatch Team</p>
      </div>
    `
  })
};

// Send email function
const sendEmail = async (to, template, data = {}) => {
  try {
    const transporter = createTransporter();
    const emailContent = emailTemplates[template](data);
    
    const mailOptions = {
      from: `"SkillMatch" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: emailContent.subject,
      html: emailContent.html
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Email sending failed:', error);
    return { success: false, error: error.message };
  }
};

// Specific email functions
const sendWelcomeEmail = async (userEmail, userName) => {
  return await sendEmail(userEmail, 'welcome', userName);
};

const sendJobApplicationEmail = async (userEmail, jobTitle, companyName) => {
  return await sendEmail(userEmail, 'jobApplication', { jobTitle, companyName });
};

const sendTaskAssignedEmail = async (userEmail, taskTitle, budget) => {
  return await sendEmail(userEmail, 'taskAssigned', { taskTitle, budget });
};

const sendPasswordResetEmail = async (userEmail, resetLink) => {
  return await sendEmail(userEmail, 'passwordReset', resetLink);
};

const sendCertificationVerifiedEmail = async (userEmail, skillName) => {
  return await sendEmail(userEmail, 'certificationVerified', skillName);
};

module.exports = {
  sendEmail,
  sendWelcomeEmail,
  sendJobApplicationEmail,
  sendTaskAssignedEmail,
  sendPasswordResetEmail,
  sendCertificationVerifiedEmail
}; 