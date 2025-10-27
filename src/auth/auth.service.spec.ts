import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { EmailService } from './services/email.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { User } from '../users/entities/user.entity';

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: UsersService;
  let jwtService: JwtService;
  let emailService: EmailService;

  const mockUser: User = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    email: 'test@example.com',
    password: '$2b$10$hashedpassword',
    name: 'Test User',
    resetToken: null,
    resetTokenExpiry: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockUsersService = {
    create: jest.fn(),
    findByEmail: jest.fn(),
    findById: jest.fn(),
    updateResetToken: jest.fn(),
    updatePassword: jest.fn(),
    findByResetToken: jest.fn(),
  };

  const mockJwtService = {
    sign: jest.fn(),
  };

  const mockEmailService = {
    sendPasswordResetEmail: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    usersService = module.get<UsersService>(UsersService);
    jwtService = module.get<JwtService>(JwtService);
    emailService = module.get<EmailService>(EmailService);

    jest.clearAllMocks();
  });

  describe('register', () => {
    const registerDto: RegisterDto = {
      email: 'newuser@example.com',
      password: 'password123',
      name: 'New User',
    };

    it('should successfully register a new user', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue(mockUser);

      const result = await authService.register(registerDto);

      expect(usersService.findByEmail).toHaveBeenCalledWith(registerDto.email);
      expect(usersService.create).toHaveBeenCalledWith({
        ...registerDto,
        password: expect.any(String),
      });
      expect(result).toEqual(mockUser);
    });

    it('should hash the password before storing', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue(mockUser);

      await authService.register(registerDto);

      const createCall = mockUsersService.create.mock.calls[0][0];
      expect(createCall.password).not.toBe(registerDto.password);
      expect(createCall.password).toMatch(/^\$2b\$/);
    });

    it('should throw ConflictException if email already exists', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);

      await expect(authService.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
      expect(usersService.create).not.toHaveBeenCalled();
    });
  });

  describe('validateUser', () => {
    it('should return user if credentials are valid', async () => {
      const plainPassword = 'password123';
      const hashedPassword = await bcrypt.hash(plainPassword, 10);
      const userWithHashedPassword = { ...mockUser, password: hashedPassword };

      mockUsersService.findByEmail.mockResolvedValue(userWithHashedPassword);

      const result = await authService.validateUser(
        mockUser.email,
        plainPassword,
      );

      expect(result).toEqual(userWithHashedPassword);
      expect(usersService.findByEmail).toHaveBeenCalledWith(mockUser.email);
    });

    it('should return null if user does not exist', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      const result = await authService.validateUser(
        'nonexistent@example.com',
        'password123',
      );

      expect(result).toBeNull();
    });

    it('should return null if password is invalid', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);

      const result = await authService.validateUser(
        mockUser.email,
        'wrongpassword',
      );

      expect(result).toBeNull();
    });
  });

  describe('login', () => {
    const loginDto: LoginDto = {
      email: 'test@example.com',
      password: 'password123',
    };

    it('should return access token for valid credentials', async () => {
      const plainPassword = 'password123';
      const hashedPassword = await bcrypt.hash(plainPassword, 10);
      const userWithHashedPassword = { ...mockUser, password: hashedPassword };

      mockUsersService.findByEmail.mockResolvedValue(userWithHashedPassword);
      mockJwtService.sign.mockReturnValue('jwt-token');

      const result = await authService.login(loginDto);

      expect(result).toEqual({ accessToken: 'jwt-token' });
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        email: mockUser.email,
      });
    });

    it('should throw UnauthorizedException for invalid credentials', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      await expect(authService.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('generateResetToken', () => {
    it('should generate reset token and send email for existing user', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      mockUsersService.updateResetToken.mockResolvedValue(undefined);
      mockEmailService.sendPasswordResetEmail.mockResolvedValue(undefined);

      const result = await authService.generateResetToken(mockUser.email);

      expect(result).toBe('success');
      expect(usersService.findByEmail).toHaveBeenCalledWith(mockUser.email);
      expect(usersService.updateResetToken).toHaveBeenCalledWith(
        mockUser.id,
        expect.any(String),
        expect.any(Date),
      );
      expect(emailService.sendPasswordResetEmail).toHaveBeenCalledWith(
        mockUser.email,
        expect.any(String),
      );
    });

    it('should return success without sending email for non-existent user', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);

      const result = await authService.generateResetToken(
        'nonexistent@example.com',
      );

      expect(result).toBe('success');
      expect(usersService.updateResetToken).not.toHaveBeenCalled();
      expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('should set token expiry to 1 hour from now', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      mockUsersService.updateResetToken.mockResolvedValue(undefined);
      mockEmailService.sendPasswordResetEmail.mockResolvedValue(undefined);

      const beforeCall = new Date();
      await authService.generateResetToken(mockUser.email);
      const afterCall = new Date();

      const updateCall = mockUsersService.updateResetToken.mock.calls[0];
      const expiryDate = updateCall[2];

      const expectedMinExpiry = new Date(beforeCall.getTime() + 60 * 60 * 1000);
      const expectedMaxExpiry = new Date(afterCall.getTime() + 60 * 60 * 1000);

      expect(expiryDate.getTime()).toBeGreaterThanOrEqual(
        expectedMinExpiry.getTime(),
      );
      expect(expiryDate.getTime()).toBeLessThanOrEqual(
        expectedMaxExpiry.getTime(),
      );
    });
  });

  describe('resetPassword', () => {
    const resetToken = 'valid-reset-token';
    const newPassword = 'newpassword123';

    it('should reset password with valid token', async () => {
      const futureExpiry = new Date(Date.now() + 60 * 60 * 1000);
      const userWithToken = {
        ...mockUser,
        resetToken,
        resetTokenExpiry: futureExpiry,
      };

      mockUsersService.findByResetToken.mockResolvedValue(userWithToken);
      mockUsersService.updatePassword.mockResolvedValue(undefined);

      await authService.resetPassword(resetToken, newPassword);

      expect(usersService.findByResetToken).toHaveBeenCalledWith(resetToken);
      expect(usersService.updatePassword).toHaveBeenCalledWith(
        mockUser.id,
        expect.any(String),
      );

      const updateCall = mockUsersService.updatePassword.mock.calls[0];
      const hashedPassword = updateCall[1];
      expect(hashedPassword).toMatch(/^\$2b\$/);
    });

    it('should throw BadRequestException for invalid token', async () => {
      mockUsersService.findByResetToken.mockResolvedValue(null);

      await expect(
        authService.resetPassword('invalid-token', newPassword),
      ).rejects.toThrow(BadRequestException);

      expect(usersService.updatePassword).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException for expired token', async () => {
      const pastExpiry = new Date(Date.now() - 60 * 60 * 1000);
      const userWithExpiredToken = {
        ...mockUser,
        resetToken,
        resetTokenExpiry: pastExpiry,
      };

      mockUsersService.findByResetToken.mockResolvedValue(userWithExpiredToken);

      await expect(
        authService.resetPassword(resetToken, newPassword),
      ).rejects.toThrow(BadRequestException);

      expect(usersService.updatePassword).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if resetTokenExpiry is null', async () => {
      const userWithNullExpiry = {
        ...mockUser,
        resetToken,
        resetTokenExpiry: null,
      };

      mockUsersService.findByResetToken.mockResolvedValue(userWithNullExpiry);

      await expect(
        authService.resetPassword(resetToken, newPassword),
      ).rejects.toThrow(BadRequestException);

      expect(usersService.updatePassword).not.toHaveBeenCalled();
    });
  });
});
