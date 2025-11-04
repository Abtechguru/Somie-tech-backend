import Joi from 'joi';

export const billPaymentValidation = Joi.object({
  type: Joi.string()
    .valid('airtime', 'data', 'electricity', 'internet', 'cable-tv', 'water', 'education')
    .required()
    .messages({
      'any.required': 'Bill type is required',
      'any.only': 'Invalid bill type'
    }),

  provider: Joi.string()
    .required()
    .messages({
      'any.required': 'Provider is required'
    }),

  amount: Joi.number()
    .positive()
    .min(50) // Minimum amount
    .max(500000) // Maximum amount
    .required()
    .messages({
      'number.min': 'Amount must be at least ₦50',
      'number.max': 'Amount cannot exceed ₦500,000',
      'number.positive': 'Amount must be positive'
    }),

  recipient: Joi.string()
    .required()
    .messages({
      'any.required': 'Recipient is required'
    }),

  pin: Joi.string()
    .length(4)
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.length': 'PIN must be 4 digits',
      'string.pattern': 'PIN must contain only numbers'
    }),

  customData: Joi.object().optional()
});

export const accountValidation = Joi.object({
  provider: Joi.string().required(),
  accountNumber: Joi.string().required(),
  phone: Joi.string().optional()
});

export const transactionHistoryValidation = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  type: Joi.string().optional(),
  status: Joi.string().optional()
});