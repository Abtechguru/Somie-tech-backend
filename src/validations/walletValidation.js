import Joi from 'joi';
import SecurityUtils from '../utils/securityUtils.js';

export const fundWalletValidation = Joi.object({
  amount: Joi.number()
    .min(100)
    .max(5000000)
    .required()
    .messages({
      'number.min': 'Minimum funding amount is ₦100',
      'number.max': 'Maximum funding amount is ₦5,000,000',
      'number.base': 'Amount must be a number',
      'any.required': 'Amount is required',
    }),
    
  paymentMethod: Joi.string()
    .valid('paystack', 'flutterwave', 'bank_transfer')
    .default('paystack')
    .messages({
      'any.only': 'Payment method must be one of: paystack, flutterwave, bank_transfer',
    }),
    
  currency: Joi.string()
    .valid('NGN')
    .uppercase()
    .default('NGN')
    .messages({
      'any.only': 'Currency must be NGN',
    }),
});

export const transferValidation = Joi.object({
  recipientIdentifier: Joi.alternatives()
    .try(
      Joi.string().email().lowercase().trim(),
      Joi.string().custom((value, helpers) => {
        if (!SecurityUtils.validatePhoneNumber(value)) {
          return helpers.error('any.invalid', {
            message: 'Please provide a valid email or Nigerian phone number'
          });
        }
        return SecurityUtils.formatPhoneNumber(value);
      }, 'phone validation')
    )
    .required()
    .messages({
      'alternatives.match': 'Please provide a valid email or Nigerian phone number',
      'any.required': 'Recipient email or phone is required',
      'any.invalid': '{{#error.message}}',
    }),
    
  amount: Joi.number()
    .min(100)
    .max(500000)
    .required()
    .messages({
      'number.min': 'Minimum transfer amount is ₦100',
      'number.max': 'Maximum transfer amount is ₦500,000',
      'number.base': 'Amount must be a number',
      'any.required': 'Amount is required',
    }),
    
  description: Joi.string()
    .max(200)
    .optional()
    .messages({
      'string.max': 'Description cannot exceed 200 characters',
    }),
    
  pin: Joi.string()
    .pattern(/^\d+$/)
    .length(4)
    .optional()
    .messages({
      'string.pattern.base': 'PIN must contain only numbers',
      'string.length': 'PIN must be 4 digits',
    }),
});

export const withdrawalValidation = Joi.object({
  accountId: Joi.string()
    .required()
    .messages({
      'string.empty': 'Bank account ID is required',
    }),
    
  amount: Joi.number()
    .min(1000)
    .max(500000)
    .required()
    .messages({
      'number.min': 'Minimum withdrawal amount is ₦1,000',
      'number.max': 'Maximum withdrawal amount is ₦500,000',
      'number.base': 'Amount must be a number',
      'any.required': 'Amount is required',
    }),
    
  description: Joi.string()
    .max(200)
    .optional()
    .messages({
      'string.max': 'Description cannot exceed 200 characters',
    }),
    
  pin: Joi.string()
    .pattern(/^\d+$/)
    .length(4)
    .required()
    .messages({
      'string.pattern.base': 'PIN must contain only numbers',
      'string.length': 'PIN must be 4 digits',
      'any.required': 'Transaction PIN is required for withdrawals',
    }),
});

export const bankAccountValidation = Joi.object({
  bankCode: Joi.string()
    .required()
    .messages({
      'string.empty': 'Bank code is required',
    }),
    
  accountNumber: Joi.string()
    .pattern(/^\d{10}$/)
    .required()
    .messages({
      'string.pattern.base': 'Account number must be 10 digits',
      'string.empty': 'Account number is required',
    }),
    
  accountName: Joi.string()
    .min(2)
    .max(100)
    .trim()
    .required()
    .messages({
      'string.min': 'Account name must be at least 2 characters',
      'string.max': 'Account name cannot exceed 100 characters',
      'string.empty': 'Account name is required',
    }),
});

export const pinValidation = Joi.object({
  pin: Joi.string()
    .pattern(/^\d+$/)
    .min(4)
    .max(6)
    .required()
    .messages({
      'string.pattern.base': 'PIN must contain only numbers',
      'string.min': 'PIN must be at least 4 digits',
      'string.max': 'PIN cannot exceed 6 digits',
      'any.required': 'PIN is required',
    }),
    
  confirmPin: Joi.string()
    .valid(Joi.ref('pin'))
    .required()
    .messages({
      'any.only': 'PINs do not match',
      'any.required': 'Please confirm your PIN',
    }),
});

export const transactionsQueryValidation = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1)
    .messages({
      'number.min': 'Page must be at least 1',
      'number.base': 'Page must be a number',
    }),
    
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20)
    .messages({
      'number.min': 'Limit must be at least 1',
      'number.max': 'Limit cannot exceed 100',
      'number.base': 'Limit must be a number',
    }),
    
  type: Joi.string()
    .valid(
      'debit', 'credit', 
      'airtime_purchase', 'data_purchase', 'tv_subscription',
      'electricity_bill', 'water_bill', 'wallet_funding',
      'wallet_transfer', 'withdrawal', 'cashback', 'refund'
    )
    .optional()
    .messages({
      'any.only': 'Invalid transaction type',
    }),
    
  status: Joi.string()
    .valid('pending', 'completed', 'failed', 'cancelled', 'reversed')
    .optional()
    .messages({
      'any.only': 'Invalid status',
    }),
    
  startDate: Joi.date()
    .iso()
    .max('now')
    .optional()
    .messages({
      'date.format': 'Start date must be in ISO format',
      'date.max': 'Start date cannot be in the future',
    }),
    
  endDate: Joi.date()
    .iso()
    .min(Joi.ref('startDate'))
    .max('now')
    .optional()
    .messages({
      'date.format': 'End date must be in ISO format',
      'date.min': 'End date cannot be before start date',
      'date.max': 'End date cannot be in the future',
    }),
}).and('startDate', 'endDate');