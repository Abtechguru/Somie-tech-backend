import { BillService } from '../services/billService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export class BillController {
  constructor() {
    this.billService = new BillService();
  }

  payBill = asyncHandler(async (req, res) => {
    const billData = {
      ...req.body,
      userId: req.user._id
    };

    const result = await this.billService.processBillPayment(req.user._id, billData);
    
    res.status(200).json(
      new ApiResponse(200, {
        transaction: result.transaction,
        providerResponse: result.providerResponse
      }, 'Bill payment processed successfully')
    );
  });

  validateAccount = asyncHandler(async (req, res) => {
    const { provider, accountNumber, phone } = req.body;

    const validation = await this.billService.validateBillAccount(provider, accountNumber, phone);
    
    res.status(200).json(
      new ApiResponse(200, validation, 'Account validation completed')
    );
  });

  getTransactions = asyncHandler(async (req, res) => {
    const { page = 1, limit = 20, type, status } = req.query;
    
    const result = await this.billService.getBillTransactions(
      req.user._id,
      parseInt(page),
      parseInt(limit)
    );

    res.status(200).json(
      new ApiResponse(200, result, 'Bill transactions retrieved successfully')
    );
  });

  getTransaction = asyncHandler(async (req, res) => {
    const { transactionId } = req.params;
    
    const transaction = await this.billService.getBillTransaction(req.user._id, transactionId);
    
    if (!transaction) {
      throw new ApiError(404, 'Transaction not found');
    }

    res.status(200).json(
      new ApiResponse(200, transaction, 'Transaction retrieved successfully')
    );
  });

  getProviders = asyncHandler(async (req, res) => {
    const { type } = req.query;
    
    const providers = await this.billService.getSupportedProviders(type);

    res.status(200).json(
      new ApiResponse(200, providers, 'Providers retrieved successfully')
    );
  });

  getBillStats = asyncHandler(async (req, res) => {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const stats = await BillTransaction.aggregate([
      {
        $match: {
          userId: req.user._id,
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: '$type',
          totalAmount: { $sum: '$amount' },
          totalTransactions: { $sum: 1 },
          successfulTransactions: {
            $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] }
          }
        }
      }
    ]);

    const totalStats = {
      totalSpent: stats.reduce((sum, stat) => sum + stat.totalAmount, 0),
      totalTransactions: stats.reduce((sum, stat) => sum + stat.totalTransactions, 0),
      successfulTransactions: stats.reduce((sum, stat) => sum + stat.successfulTransactions, 0),
      byCategory: stats
    };

    res.status(200).json(
      new ApiResponse(200, totalStats, 'Bill statistics retrieved successfully')
    );
  });
}