import Joi from 'joi';
import SecurityUtils from '../utils/securityUtils.js';

// Custom password validation
const passwordValidation = (value, helpers) => {
  const validation = SecurityUtils.validatePasswordStrength(value);
  
  if (!validation.isValid) {
    return helpers.error('any.invalid', {
      message: `Password must contain: ${validation.feedback.join(', ')}`
    });
  }
  
  return value;
};

// Custom phone validation
const phoneValidation = (value, helpers) => {
  if (!SecurityUtils.validatePhoneNumber(value)) {
    return helpers.error('any.invalid', {
      message: 'Please provide a valid Nigerian phone number'
    });
  }
  
  return SecurityUtils.formatPhoneNumber(value);
};

// Custom email validation
const emailValidation = (value, helpers) => {
  if (!SecurityUtils.validateEmail(value)) {
    return helpers.error('any.invalid', {
      message: 'Please provide a valid email address'
    });
  }
  
  return value.toLowerCase().trim();
};

export const registerValidation = Joi.object({
  firstName: Joi.string()
    .trim()
    .min(2)
    .max(50)
    .required()
    .pattern(/^[a-zA-Z\s]+$/)
    .messages({
      'string.pattern.base': 'First name can only contain letters and spaces',
      'string.empty': 'First name is required',
      'string.min': 'First name must be at least 2 characters long',
      'string.max': 'First name cannot exceed 50 characters',
    }),

  lastName: Joi.string()
    .trim()
    .min(2)
    .max(50)
    .required()
    .pattern(/^[a-zA-Z\s]+$/)
    .messages({
      'string.pattern.base': 'Last name can only contain letters and spaces',
      'string.empty': 'Last name is required',
      'string.min': 'Last name must be at least 2 characters long',
      'string.max': 'Last name cannot exceed 50 characters',
    }),

  email: Joi.string()
    .email()
    .required()
    .custom(emailValidation, 'email validation')
    .messages({
      'string.email': 'Please provide a valid email address',
      'string.empty': 'Email is required',
      'any.invalid': '{{#error.message}}',
    }),

  phone: Joi.string()
    .required()
    .custom(phoneValidation, 'phone validation')
    .messages({
      'string.empty': 'Phone number is required',
      'any.invalid': '{{#error.message}}',
    }),

  password: Joi.string()
    .min(8)
    .max(128)
    .required()
    .custom(passwordValidation, 'password validation')
    .messages({
      'string.empty': 'Password is required',
      'string.min': 'Password must be at least 8 characters long',
      'string.max': 'Password cannot exceed 128 characters',
      'any.invalid': '{{#error.message}}',
    }),

  confirmPassword: Joi.string()
    .valid(Joi.ref('password'))
    .required()
    .messages({
      'any.only': 'Passwords do not match',
      'string.empty': 'Please confirm your password',
    }),

  acceptTerms: Joi.boolean()
    .valid(true)
    .required()
    .messages({
      'any.only': 'You must accept the terms and conditions',
    }),
});

export const loginValidation = Joi.object({
  email: Joi.string()
    .email()
    .when('phone', {
      is: Joi.exist(),
      then: Joi.optional(),
      otherwise: Joi.required(),
    })
    .custom(emailValidation, 'email validation')
    .messages({
      'string.email': 'Please provide a valid email address',
      'any.required': 'Email or phone is required',
      'any.invalid': '{{#error.message}}',
    }),

  phone: Joi.string()
    .when('email', {
      is: Joi.exist(),
      then: Joi.optional(),
      otherwise: Joi.required(),
    })
    .custom(phoneValidation, 'phone validation')
    .messages({
      'any.required': 'Email or phone is required',
      'any.invalid': '{{#error.message}}',
    }),

  password: Joi.string()
    .required()
    .messages({
      'string.empty': 'Password is required',
    }),

  twoFactorCode: Joi.string()
    .length(6)
    .pattern(/^\d+$/)
    .optional()
    .messages({
      'string.length': 'Two-factor code must be 6 digits',
      'string.pattern.base': 'Two-factor code must contain only numbers',
    }),
}).xor('email', 'phone'); // Require either email or phone, but not both

export const emailValidationSchema = Joi.object({
  email: Joi.string()
    .email()
    .required()
    .custom(emailValidation, 'email validation')
    .messages({
      'string.email': 'Please provide a valid email address',
      'string.empty': 'Email is required',
      'any.invalid': '{{#error.message}}',
    }),
});

export const resetPasswordValidation = Joi.object({
  password: Joi.string()
    .min(8)
    .max(128)
    .required()
    .custom(passwordValidation, 'password validation')
    .messages({
      'string.empty': 'Password is required',
      'string.min': 'Password must be at least 8 characters long',
      'string.max': 'Password cannot exceed 128 characters',
      'any.invalid': '{{#error.message}}',
    }),

  confirmPassword: Joi.string()
    .valid(Joi.ref('password'))
    .required()
    .messages({
      'any.only': 'Passwords do not match',
      'string.empty': 'Please confirm your password',
    }),
});

export const changePasswordValidation = Joi.object({
  currentPassword: Joi.string()
    .required()
    .messages({
      'string.empty': 'Current password is required',
    }),

  newPassword: Joi.string()
    .min(8)
    .max(128)
    .required()
    .custom(passwordValidation, 'password validation')
    .messages({
      'string.empty': 'New password is required',
      'string.min': 'New password must be at least 8 characters long',
      'string.max': 'New password cannot exceed 128 characters',
      'any.invalid': '{{#error.message}}',
    }),

  confirmPassword: Joi.string()
    .valid(Joi.ref('newPassword'))
    .required()
    .messages({
      'any.only': 'Passwords do not match',
      'string.empty': 'Please confirm your new password',
    }),
});

export const refreshTokenValidation = Joi.object({
  refreshToken: Joi.string()
    .required()
    .messages({
      'string.empty': 'Refresh token is required',
    }),
});

// -------------------------
// Router: expose auth routes
// -------------------------
import express from 'express';
import * as authController from '../controllers/authController.js';

const router = express.Router();

router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/verify/:token', authController.verifyEmail);
router.post('/resend-verification', authController.resendVerification);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password/:token', authController.resetPassword);
router.post('/change-password', authController.changePassword);
router.get('/refresh', authController.refreshToken);
router.post('/logout', authController.logout);
router.get('/me', authController.getMe);

export default router;