const User = require('../../models/User');
const bcrypt = require('bcryptjs');

describe('User Model', () => {
  describe('Validation', () => {
    it('should create a valid user', async () => {
      const validUser = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        password: 'password123',
        title: 'Software Developer'
      };

      const user = new User(validUser);
      const savedUser = await user.save();

      expect(savedUser._id).toBeDefined();
      expect(savedUser.firstName).toBe(validUser.firstName);
      expect(savedUser.lastName).toBe(validUser.lastName);
      expect(savedUser.email).toBe(validUser.email);
      expect(savedUser.title).toBe(validUser.title);
      expect(savedUser.isActive).toBe(true);
      expect(savedUser.isVerified).toBe(false);
    });

    it('should require firstName', async () => {
      const userWithoutFirstName = {
        lastName: 'Doe',
        email: 'john@example.com',
        password: 'password123'
      };

      const user = new User(userWithoutFirstName);
      let err;

      try {
        await user.save();
      } catch (error) {
        err = error;
      }

      expect(err).toBeInstanceOf(Error);
      expect(err.errors.firstName).toBeDefined();
    });

    it('should require email', async () => {
      const userWithoutEmail = {
        firstName: 'John',
        lastName: 'Doe',
        password: 'password123'
      };

      const user = new User(userWithoutEmail);
      let err;

      try {
        await user.save();
      } catch (error) {
        err = error;
      }

      expect(err).toBeInstanceOf(Error);
      expect(err.errors.email).toBeDefined();
    });

    it('should require valid email format', async () => {
      const userWithInvalidEmail = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'invalid-email',
        password: 'password123'
      };

      const user = new User(userWithInvalidEmail);
      let err;

      try {
        await user.save();
      } catch (error) {
        err = error;
      }

      expect(err).toBeInstanceOf(Error);
      expect(err.errors.email).toBeDefined();
    });

    it('should require unique email', async () => {
      const userData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        password: 'password123'
      };

      await new User(userData).save();

      const duplicateUser = new User(userData);
      let err;

      try {
        await duplicateUser.save();
      } catch (error) {
        err = error;
      }

      expect(err).toBeInstanceOf(Error);
      expect(err.code).toBe(11000); // MongoDB duplicate key error
    });
  });

  describe('Password Hashing', () => {
    it('should hash password before saving', async () => {
      const userData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        password: 'password123'
      };

      const user = new User(userData);
      await user.save();

      expect(user.password).not.toBe(userData.password);
      expect(user.password).toMatch(/^\$2[aby]\$\d{1,2}\$[./A-Za-z0-9]{53}$/); // bcrypt hash pattern
    });

    it('should compare password correctly', async () => {
      const userData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        password: 'password123'
      };

      const user = new User(userData);
      await user.save();

      const isMatch = await user.comparePassword('password123');
      expect(isMatch).toBe(true);

      const isNotMatch = await user.comparePassword('wrongpassword');
      expect(isNotMatch).toBe(false);
    });
  });

  describe('Virtuals', () => {
    it('should return full name', async () => {
      const userData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        password: 'password123'
      };

      const user = new User(userData);
      await user.save();

      expect(user.fullName).toBe('John Doe');
    });

    it('should return skill count', async () => {
      const userData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        password: 'password123',
        skills: [
          { name: 'JavaScript', level: 'Advanced' },
          { name: 'Python', level: 'Intermediate' }
        ]
      };

      const user = new User(userData);
      await user.save();

      expect(user.skillCount).toBe(2);
    });
  });

  describe('Methods', () => {
    it('should return public profile without password', async () => {
      const userData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        password: 'password123',
        title: 'Software Developer'
      };

      const user = new User(userData);
      await user.save();

      const publicProfile = user.getPublicProfile();

      expect(publicProfile.password).toBeUndefined();
      expect(publicProfile.firstName).toBe(userData.firstName);
      expect(publicProfile.lastName).toBe(userData.lastName);
      expect(publicProfile.email).toBe(userData.email);
      expect(publicProfile.title).toBe(userData.title);
    });
  });
}); 