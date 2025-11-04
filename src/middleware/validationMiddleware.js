import { BILL_PROVIDERS } from '../config/billProviders.js';
import { ApiError } from '../utils/apiError.js';

export const validateRequest = (schema, source = 'body') => {
  return (req, res, next) => {
    const data = req[source];
    const { error, value } = schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.context.key,
        message: detail.message
      }));
      
      throw new ApiError('Validation failed', 400, errors);
    }

    // Update the validated data
    req[source] = value;
    next();
  };
};

export const validateBillProvider = (req, res, next) => {
  const { provider, type } = req.body;

  // Check if provider exists for the given type
  const providerCategory = Object.values(BILL_PROVIDERS).find(category =>
    Object.values(category).some(p => p.code === provider && p.type === type)
  );

  if (!providerCategory) {
    return res.status(400).json({
      success: false,
      message: 'Invalid bill provider for the specified type'
    });
  }

  next();
};

export const checkBillLimits = async (req, res, next) => {
  const { amount, type } = req.body;
  const userId = req.user._id;

  // Daily limit check (you can integrate with your existing limit system)
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dailyTotal = await BillTransaction.aggregate([
    {
      $match: {
        userId,
        status: 'success',
        createdAt: { $gte: today },
        type
      }
    },
    {
      $group: {
        _id: null,
        total: { $sum: '$amount' }
      }
    }
  ]);

  const dailyAmount = dailyTotal[0]?.total || 0;
  const proposedTotal = dailyAmount + amount;

  // Check against limits (configure these as needed)
  const limits = {
    airtime: 100000,
    data: 50000,
    electricity: 200000,
    'cable-tv': 100000,
    default: 100000
  };

  const limit = limits[type] || limits.default;

  if (proposedTotal > limit) {
    return res.status(400).json({
      success: false,
      message: `Daily limit exceeded for ${type}. Limit: ₦${limit.toLocaleString()}`
    });
  }

  next();
};