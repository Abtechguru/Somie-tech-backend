import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Wallet from '../models/Wallet.js';
import { sendEmail } from '../services/emailService.js';
import { sendSMS } from '../services/smsService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import SecurityUtils from '../utils/securityUtils.js';
import logger from '../utils/logger.js';

// Generate JWT Token
const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
    issuer: 'somietech-connect',
    audience: 'somietech-users',
  });
};

// Generate Refresh Token
const signRefreshToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
    issuer: 'somietech-connect',
    audience: 'somietech-users',
  });
};

// Create and send token response
const createSendToken = (user, statusCode, req, res) => {
  const token = signToken(user._id);
  const refreshToken = signRefreshToken(user._id);

  // Cookie options for production
  const cookieOptions = {
    expires: new Date(
      Date.now() + (process.env.JWT_COOKIE_EXPIRES_IN || 7) * 24 * 60 * 60 * 1000
    ),
    httpOnly: true,
    secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
    sameSite: 'strict',
    domain: process.env.NODE_ENV === 'production' ? '.somietech.com' : undefined,
  };

  // Remove password from output
  user.password = undefined;

  // Send tokens in cookies
  res.cookie('jwt', token, cookieOptions);
  res.cookie('refreshToken', refreshToken, {
    ...cookieOptions,
    expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
  });

  // Security: Set CSRF token
  const csrfToken = SecurityUtils.generateSecureToken();
  res.cookie('XSRF-TOKEN', csrfToken, {
    ...cookieOptions,
    httpOnly: false, // Accessible by frontend
  });

  res.status(statusCode).json({
    status: 'success',
    token,
    refreshToken,
    csrfToken,
    data: {
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        emailVerified: user.emailVerified,
        kycStatus: user.kycStatus,
        role: user.role,
        wallet: user.wallet,
        twoFactorEnabled: user.twoFactorEnabled,
      },
    },
  });
};

// User Registration
export const register = asyncHandler(async (req, res, next) => {
  const {
    firstName,
    lastName,
    email,
    phone,
    password,
    confirmPassword,
    acceptTerms,
  } = req.body;

  // Input validation
  if (!firstName || !lastName || !email || !phone || !password) {
    return next(new AppError('All fields are required', 400));
  }

  if (password !== confirmPassword) {
    return next(new AppError('Passwords do not match', 400));
  }

  if (!acceptTerms) {
    return next(new AppError('You must accept the terms and conditions', 400));
  }

  // Validate email format
  if (!SecurityUtils.validateEmail(email)) {
    return next(new AppError('Please provide a valid email address', 400));
  }

  // Validate phone number
  if (!SecurityUtils.validatePhoneNumber(phone)) {
    return next(new AppError('Please provide a valid Nigerian phone number', 400));
  }

  // Validate password strength
  const passwordValidation = SecurityUtils.validatePasswordStrength(password);
  if (!passwordValidation.isValid) {
    return next(new AppError(`Weak password: ${passwordValidation.feedback.join(', ')}`, 400));
  }

  // Check if user already exists
  const existingUser = await User.findOne({
    $or: [{ email: email.toLowerCase() }, { phone: SecurityUtils.formatPhoneNumber(phone) }],
  });

  if (existingUser) {
    return next(new AppError('User with this email or phone already exists', 409));
  }

  // Create user with formatted phone number
  const user = await User.create({
    firstName: SecurityUtils.sanitizeInput(firstName.trim()),
    lastName: SecurityUtils.sanitizeInput(lastName.trim()),
    email: email.toLowerCase().trim(),
    phone: SecurityUtils.formatPhoneNumber(phone),
    password,
  });

  // Create wallet for user
  const wallet = await Wallet.create({
    user: user._id,
    balance: 0,
    ledgerBalance: 0,
  });

  // Update user with wallet reference
  user.wallet = wallet._id;
  await user.save();

  // Generate email verification token
  const verificationToken = user.createEmailVerificationToken();
  await user.save({ validateBeforeSave: false });

  // Send verification email
  const verificationUrl = `${process.env.CLIENT_URL}/verify-email?token=${verificationToken}`;
  
  try {
    await sendEmail({
      email: user.email,
      subject: 'Verify Your Email - Somietech Connect',
      template: 'email-verification',
      data: {
        name: user.firstName,
        verificationUrl,
      },
    });

    logger.info('Verification email sent', { userId: user._id, email: user.email });
  } catch (error) {
    // Don't fail registration if email fails, but log it
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save({ validateBeforeSave: false });
    
    logger.error('Failed to send verification email', { 
      userId: user._id, 
      email: user.email, 
      error: error.message 
    });
  }

  // Send welcome SMS
  try {
    await sendSMS({
      to: user.phone,
      message: `Welcome to Somietech Connect, ${user.firstName}! Your account has been created successfully. Download our app to get started.`,
    });
  } catch (error) {
    logger.error('Failed to send welcome SMS', { 
      userId: user._id, 
      phone: user.phone, 
      error: error.message 
    });
  }

  // Log security event
  logger.security.successfulLogin(user._id, req.ip, req.useragent?.source);

  createSendToken(user, 201, req, res);
});

// User Login
export const login = asyncHandler(async (req, res, next) => {
  const { email, phone, password, twoFactorCode } = req.body;

  // Check credentials
  if ((!email && !phone) || !password) {
    return next(new AppError('Please provide email/phone and password', 400));
  }

  // Build query
  const query = {};
  if (email) query.email = email.toLowerCase();
  if (phone) query.phone = SecurityUtils.formatPhoneNumber(phone);

  // Get user with password and security fields
  const user = await User.findOne(query)
    .select('+password +loginAttempts +lockUntil +twoFactorEnabled +twoFactorSecret')
    .populate('wallet');

  // Check if user exists and password is correct
  const isPasswordCorrect = user && await user.correctPassword(password, user.password);
  
  if (!user || !isPasswordCorrect) {
    // Increment login attempts for existing user
    if (user) {
      await user.incrementLoginAttempts();
      
      // Log failed attempt
      logger.security.failedLogin(email || phone, req.ip, req.useragent?.source);
    }

    return next(new AppError('Incorrect email/phone or password', 401));
  }

  // Check if account is locked
  if (user.isLocked()) {
    logger.security.suspiciousActivity(user._id, req.ip, 'ACCOUNT_LOCKED_ATTEMPT');
    return next(new AppError('Account is temporarily locked due to too many failed login attempts. Please try again later or reset your password.', 423));
  }

  // Check if email is verified
  if (!user.emailVerified) {
    return next(new AppError('Please verify your email address before logging in', 403));
  }

  // Check if account is active
  if (!user.active) {
    return next(new AppError('Your account has been deactivated. Please contact support.', 403));
  }

  // Handle Two-Factor Authentication
  if (user.twoFactorEnabled) {
    if (!twoFactorCode) {
      return res.status(200).json({
        status: 'success',
        message: 'Two-factor authentication required',
        requires2FA: true,
        tempToken: signToken(user._id), // Temporary token for 2FA flow
      });
    }

    // Verify 2FA code (you would integrate with a TOTP library like speakeasy)
    const is2FACodeValid = await verify2FACode(user.twoFactorSecret, twoFactorCode);
    if (!is2FACodeValid) {
      return next(new AppError('Invalid two-factor authentication code', 401));
    }
  }

  // Reset login attempts on successful login
  if (user.loginAttempts > 0) {
    user.loginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();
  }

  // Update last login and login history
  user.lastLogin = new Date();
  user.loginHistory.push({
    ipAddress: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date(),
    location: req.geo?.city || 'Unknown',
  });

  // Keep only last 10 login records
  if (user.loginHistory.length > 10) {
    user.loginHistory = user.loginHistory.slice(-10);
  }

  await user.save();

  // Log successful login
  logger.security.successfulLogin(user._id, req.ip, req.useragent?.source);

  createSendToken(user, 200, req, res);
});

// Verify Email
export const verifyEmail = asyncHandler(async (req, res, next) => {
  const { token } = req.params;

  const hashedToken = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpires: { $gt: Date.now() },
  });

  if (!user) {
    return next(new AppError('Email verification token is invalid or has expired', 400));
  }

  user.emailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  // Send welcome email after verification
  try {
    await sendEmail({
      email: user.email,
      subject: 'Welcome to Somietech Connect!',
      template: 'welcome',
      data: {
        name: user.firstName,
        dashboardUrl: `${process.env.CLIENT_URL}/dashboard`,
      },
    });
  } catch (error) {
    logger.error('Failed to send welcome email', { userId: user._id, error: error.message });
  }

  res.status(200).json({
    status: 'success',
    message: 'Email verified successfully. You can now access all features.',
  });
});

// Resend Verification Email
export const resendVerification = asyncHandler(async (req, res, next) => {
  const { email } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() });
  
  if (!user) {
    // Don't reveal if email exists or not for security
    return res.status(200).json({
      status: 'success',
      message: 'If your email exists in our system, a verification link has been sent.',
    });
  }

  if (user.emailVerified) {
    return next(new AppError('Email is already verified', 400));
  }

  // Check rate limiting for resend attempts
  const lastSent = user.emailVerificationExpires;
  if (lastSent && Date.now() - lastSent.getTime() < 60000) {
    return next(new AppError('Please wait 1 minute before requesting another verification email', 429));
  }

  // Generate new verification token
  const verificationToken = user.createEmailVerificationToken();
  await user.save({ validateBeforeSave: false });

  // Send verification email
  const verificationUrl = `${process.env.CLIENT_URL}/verify-email?token=${verificationToken}`;
  
  try {
    await sendEmail({
      email: user.email,
      subject: 'Verify Your Email - Somietech Connect',
      template: 'email-verification',
      data: {
        name: user.firstName,
        verificationUrl,
      },
    });

    res.status(200).json({
      status: 'success',
      message: 'Verification email sent successfully',
    });
  } catch (error) {
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save({ validateBeforeSave: false });

    logger.error('Failed to resend verification email', { userId: user._id, error: error.message });
    return next(new AppError('There was an error sending the verification email. Please try again later.', 500));
  }
});

// Forgot Password
export const forgotPassword = asyncHandler(async (req, res, next) => {
  const { email } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() });
  
  // Always return success to prevent email enumeration
  if (!user) {
    return res.status(200).json({
      status: 'success',
      message: 'If your email exists in our system, a password reset link has been sent.',
    });
  }

  // Generate reset token
  const resetToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  // Send reset email
  const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${resetToken}`;

  try {
    await sendEmail({
      email: user.email,
      subject: 'Reset Your Password - Somietech Connect',
      template: 'password-reset',
      data: {
        name: user.firstName,
        resetUrl,
        expiryTime: '10 minutes',
      },
    });

    // Log password reset request
    logger.security.suspiciousActivity(user._id, req.ip, 'PASSWORD_RESET_REQUESTED');

    res.status(200).json({
      status: 'success',
      message: 'If your email exists in our system, a password reset link has been sent.',
    });
  } catch (error) {
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save({ validateBeforeSave: false });

    logger.error('Failed to send password reset email', { userId: user._id, error: error.message });
    return next(new AppError('There was an error sending the email. Please try again later.', 500));
  }
});

// Reset Password
export const resetPassword = asyncHandler(async (req, res, next) => {
  const { token } = req.params;
  const { password, confirmPassword } = req.body;

  if (password !== confirmPassword) {
    return next(new AppError('Passwords do not match', 400));
  }

  // Validate password strength
  const passwordValidation = SecurityUtils.validatePasswordStrength(password);
  if (!passwordValidation.isValid) {
    return next(new AppError(`Weak password: ${passwordValidation.feedback.join(', ')}`, 400));
  }

  const hashedToken = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  });

  if (!user) {
    return next(new AppError('Password reset token is invalid or has expired', 400));
  }

  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.passwordChangedAt = Date.now();
  
  // Reset login attempts if account was locked
  user.loginAttempts = 0;
  user.lockUntil = undefined;
  
  await user.save();

  // Send confirmation email
  try {
    await sendEmail({
      email: user.email,
      subject: 'Password Reset Successful - Somietech Connect',
      template: 'password-reset-success',
      data: {
        name: user.firstName,
        loginUrl: `${process.env.CLIENT_URL}/login`,
      },
    });
  } catch (error) {
    logger.error('Failed to send password reset confirmation email', { 
      userId: user._id, 
      error: error.message 
    });
  }

  // Log password reset
  logger.security.suspiciousActivity(user._id, req.ip, 'PASSWORD_RESET_COMPLETED');

  createSendToken(user, 200, req, res);
});

// Change Password
export const changePassword = asyncHandler(async (req, res, next) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;

  if (newPassword !== confirmPassword) {
    return next(new AppError('New passwords do not match', 400));
  }

  // Validate new password strength
  const passwordValidation = SecurityUtils.validatePasswordStrength(newPassword);
  if (!passwordValidation.isValid) {
    return next(new AppError(`Weak password: ${passwordValidation.feedback.join(', ')}`, 400));
  }

  const user = await User.findById(req.user.id).select('+password');

  if (!(await user.correctPassword(currentPassword, user.password))) {
    return next(new AppError('Your current password is incorrect', 401));
  }

  // Prevent password reuse (check last 5 passwords in production)
  if (await user.correctPassword(newPassword, user.password)) {
    return next(new AppError('New password cannot be the same as current password', 400));
  }

  user.password = newPassword;
  user.passwordChangedAt = Date.now();
  await user.save();

  // Send confirmation email
  try {
    await sendEmail({
      email: user.email,
      subject: 'Password Changed - Somietech Connect',
      template: 'password-changed',
      data: {
        name: user.firstName,
        timestamp: new Date().toLocaleString(),
      },
    });
  } catch (error) {
    logger.error('Failed to send password change confirmation email', { 
      userId: user._id, 
      error: error.message 
    });
  }

  // Log password change
  logger.security.suspiciousActivity(user._id, req.ip, 'PASSWORD_CHANGED');

  res.status(200).json({
    status: 'success',
    message: 'Password changed successfully',
  });
});

// Refresh Token
export const refreshToken = asyncHandler(async (req, res, next) => {
  const { refreshToken } = req.cookies;

  if (!refreshToken) {
    return next(new AppError('Refresh token is required', 401));
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    
    const user = await User.findById(decoded.id);
    if (!user) {
      return next(new AppError('User belonging to this token no longer exists', 401));
    }

    if (user.changedPasswordAfter(decoded.iat)) {
      return next(new AppError('User recently changed password. Please log in again.', 401));
    }

    createSendToken(user, 200, req, res);
  } catch (error) {
    return next(new AppError('Invalid refresh token', 401));
  }
});

// Logout
export const logout = (req, res) => {
  res.cookie('jwt', 'loggedout', {
    expires: new Date(Date.now() + 1000),
    httpOnly: true,
  });
  
  res.cookie('refreshToken', 'loggedout', {
    expires: new Date(Date.now() + 1000),
    httpOnly: true,
  });

  res.status(200).json({
    status: 'success',
    message: 'Logged out successfully',
  });
};

// Get Current User
export const getMe = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id)
    .populate('wallet')
    .select('-loginHistory -__v -updatedAt');

  res.status(200).json({
    status: 'success',
    data: {
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        emailVerified: user.emailVerified,
        kycStatus: user.kycStatus,
        role: user.role,
        wallet: user.wallet,
        twoFactorEnabled: user.twoFactorEnabled,
        createdAt: user.createdAt,
      },
    },
  });
});

// Helper function for 2FA verification (placeholder - implement with speakeasy)
const verify2FACode = async (secret, code) => {
  // Implement TOTP verification with speakeasy or similar library
  // For now, return true for demonstration
  return true;
};