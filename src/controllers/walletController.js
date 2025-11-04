import Wallet from '../models/Wallet.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import SecurityUtils from '../utils/securityUtils.js';
import { paymentService } from '../services/paymentService.js';
import { sendSMS } from '../services/smsService.js';
import { sendEmail } from '../services/emailService.js';
import logger from '../utils/logger.js';

// Get wallet balance and information
export const getWallet = asyncHandler(async (req, res, next) => {
  const wallet = await Wallet.findByUserIdWithUser(req.user.id);
  
  if (!wallet) {
    return next(new AppError('Wallet not found', 404));
  }

  res.status(200).json({
    status: 'success',
    data: {
      wallet: {
        id: wallet._id,
        balance: wallet.balance,
        ledgerBalance: wallet.ledgerBalance,
        currency: wallet.currency,
        status: wallet.status,
        limits: wallet.limits,
        usage: wallet.usage,
        statistics: wallet.statistics,
        bankAccounts: wallet.bankAccounts,
        security: wallet.security,
        createdAt: wallet.createdAt,
        updatedAt: wallet.updatedAt,
      },
    },
  });
});

// Fund wallet via payment gateway
export const fundWallet = asyncHandler(async (req, res, next) => {
  const { amount, paymentMethod, currency = 'NGN' } = req.body;
  
  // Validate amount
  if (!amount || amount < 100) {
    return next(new AppError('Minimum funding amount is ₦100', 400));
  }
  
  if (amount > 5000000) { // ₦5,000,000 max per transaction
    return next(new AppError('Maximum funding amount is ₦5,000,000', 400));
  }

  // Get user wallet
  const wallet = await Wallet.findByUserId(req.user.id);
  if (!wallet) {
    return next(new AppError('Wallet not found', 404));
  }

  // Check limits
  try {
    wallet.checkLimits(amount, 'transfer');
  } catch (error) {
    return next(new AppError(error.message, 400));
  }

  // Initialize payment with Paystack/Flutterwave
  const paymentData = {
    amount: amount * 100, // Convert to kobo
    email: req.user.email,
    currency: currency.toUpperCase(),
    reference: SecurityUtils.generateTransactionRef('FUND'),
    metadata: {
      userId: req.user.id,
      walletId: wallet._id,
      purpose: 'wallet_funding',
    },
  };

  const paymentResponse = await paymentService.initializePayment(paymentData);

  // Create pending transaction record
  const transaction = await Transaction.create({
    reference: paymentData.reference,
    user: req.user.id,
    type: 'wallet_funding',
    category: 'funding',
    amount: amount,
    fee: 0, // No fee for funding
    totalAmount: amount,
    status: 'pending',
    gateway: {
      name: paymentMethod || 'paystack',
      reference: paymentResponse.reference,
      response: paymentResponse,
    },
    description: `Wallet funding - ${paymentData.reference}`,
    ipAddress: req.ip,
    userAgent: req.get('User-Agent'),
  });

  res.status(200).json({
    status: 'success',
    message: 'Payment initialized successfully',
    data: {
      authorizationUrl: paymentResponse.authorization_url,
      reference: paymentResponse.reference,
      amount: amount,
      currency: currency,
      transaction: {
        id: transaction._id,
        reference: transaction.reference,
        status: transaction.status,
      },
    },
  });
});

// Transfer to another user
export const transferToUser = asyncHandler(async (req, res, next) => {
  const { recipientIdentifier, amount, description, pin } = req.body;
  
  // Validate inputs
  if (!recipientIdentifier || !amount) {
    return next(new AppError('Recipient and amount are required', 400));
  }

  if (amount < 100) {
    return next(new AppError('Minimum transfer amount is ₦100', 400));
  }

  // Verify transaction PIN if required
  const wallet = await Wallet.findByUserId(req.user.id);
  if (!wallet) {
    return next(new AppError('Wallet not found', 404));
  }

  if (wallet.security.requirePinForTransactions) {
    if (!pin) {
      return next(new AppError('Transaction PIN is required', 400));
    }
    
    try {
      await wallet.verifyPin(pin);
    } catch (error) {
      return next(new AppError(error.message, 401));
    }
  }

  // Check limits
  try {
    wallet.checkLimits(amount, 'transfer');
  } catch (error) {
    return next(new AppError(error.message, 400));
  }

  // Check sufficient balance
  if (wallet.balance < amount) {
    return next(new AppError(
      `Insufficient balance. Available: ${wallet.formatAmount(wallet.balance)}`,
      400
    ));
  }

  // Find recipient (by email or phone)
  const recipient = await User.findOne({
    $or: [
      { email: recipientIdentifier.toLowerCase() },
      { phone: SecurityUtils.formatPhoneNumber(recipientIdentifier) },
    ],
    active: true,
    emailVerified: true,
  });

  if (!recipient) {
    return next(new AppError('Recipient not found or account is inactive', 404));
  }

  if (recipient._id.toString() === req.user.id) {
    return next(new AppError('Cannot transfer to your own account', 400));
  }

  // Get recipient's wallet
  const recipientWallet = await Wallet.findByUserId(recipient._id);
  if (!recipientWallet) {
    return next(new AppError('Recipient wallet not found', 404));
  }

  // Start transaction session for atomic operations
  const session = await Wallet.startSession();
  session.startTransaction();

  try {
    // Debit sender
    wallet.balance -= amount;
    wallet.ledgerBalance -= amount;
    wallet.updateUsage(amount, 'transfer');
    await wallet.save({ session });

    // Credit recipient
    recipientWallet.balance += amount;
    recipientWallet.ledgerBalance += amount;
    await recipientWallet.save({ session });

    // Create transaction records
    const transactionRef = SecurityUtils.generateTransactionRef('TRF');
    
    const debitTransaction = await Transaction.create([{
      reference: transactionRef,
      user: req.user.id,
      type: 'debit',
      category: 'transfer',
      amount: amount,
      fee: 0,
      totalAmount: amount,
      status: 'completed',
      previousBalance: wallet.balance + amount, // Balance before transaction
      newBalance: wallet.balance,
      recipient: recipient._id,
      recipientDetails: {
        name: `${recipient.firstName} ${recipient.lastName}`,
        email: recipient.email,
        phone: recipient.phone,
      },
      description: description || `Transfer to ${recipient.firstName} ${recipient.lastName}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      completedAt: new Date(),
    }], { session });

    const creditTransaction = await Transaction.create([{
      reference: transactionRef,
      user: recipient._id,
      type: 'credit',
      category: 'transfer',
      amount: amount,
      fee: 0,
      totalAmount: amount,
      status: 'completed',
      previousBalance: recipientWallet.balance - amount,
      newBalance: recipientWallet.balance,
      sender: req.user.id,
      senderDetails: {
        name: `${req.user.firstName} ${req.user.lastName}`,
        email: req.user.email,
      },
      description: `Transfer from ${req.user.firstName} ${req.user.lastName}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      completedAt: new Date(),
    }], { session });

    // Commit transaction
    await session.commitTransaction();

    // Send notifications
    try {
      // Send SMS to recipient
      await sendSMS({
        to: recipient.phone,
        message: `You received ${wallet.formatAmount(amount)} from ${req.user.firstName} ${req.user.lastName}. New balance: ${recipientWallet.formatAmount(recipientWallet.balance)}`,
      });

      // Send email to sender
      if (wallet.security.notifyOnTransaction) {
        await sendEmail({
          email: req.user.email,
          subject: 'Transfer Successful - Somietech Connect',
          template: 'transfer-success',
          data: {
            name: req.user.firstName,
            amount: wallet.formatAmount(amount),
            recipient: `${recipient.firstName} ${recipient.lastName}`,
            newBalance: wallet.formatAmount(wallet.balance),
            reference: transactionRef,
            timestamp: new Date().toLocaleString(),
          },
        });
      }
    } catch (notificationError) {
      logger.error('Failed to send transfer notifications', {
        userId: req.user.id,
        recipientId: recipient._id,
        error: notificationError.message,
      });
    }

    // Log security event
    logger.security.transaction(
      transactionRef,
      req.user.id,
      amount,
      'transfer',
      'completed'
    );

    res.status(200).json({
      status: 'success',
      message: 'Transfer completed successfully',
      data: {
        transaction: {
          id: debitTransaction[0]._id,
          reference: transactionRef,
          amount: amount,
          recipient: {
            id: recipient._id,
            name: `${recipient.firstName} ${recipient.lastName}`,
            email: recipient.email,
          },
          newBalance: wallet.balance,
          timestamp: new Date(),
        },
      },
    });

  } catch (error) {
    // Abort transaction on error
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
});

// Withdraw to bank account
export const withdrawToBank = asyncHandler(async (req, res, next) => {
  const { accountId, amount, description, pin } = req.body;
  
  // Validate inputs
  if (!accountId || !amount) {
    return next(new AppError('Bank account and amount are required', 400));
  }

  if (amount < 1000) {
    return next(new AppError('Minimum withdrawal amount is ₦1,000', 400));
  }

  // Get wallet and verify PIN
  const wallet = await Wallet.findByUserId(req.user.id);
  if (!wallet) {
    return next(new AppError('Wallet not found', 404));
  }

  if (wallet.security.requirePinForTransactions) {
    if (!pin) {
      return next(new AppError('Transaction PIN is required', 400));
    }
    
    try {
      await wallet.verifyPin(pin);
    } catch (error) {
      return next(new AppError(error.message, 401));
    }
  }

  // Check limits
  try {
    wallet.checkLimits(amount, 'withdrawal');
  } catch (error) {
    return next(new AppError(error.message, 400));
  }

  // Check sufficient balance
  if (wallet.balance < amount) {
    return next(new AppError(
      `Insufficient balance. Available: ${wallet.formatAmount(wallet.balance)}`,
      400
    ));
  }

  // Find bank account
  const bankAccount = wallet.bankAccounts.id(accountId);
  if (!bankAccount) {
    return next(new AppError('Bank account not found', 404));
  }

  if (!bankAccount.verified) {
    return next(new AppError('Bank account must be verified before withdrawal', 400));
  }

  // Calculate withdrawal fee (1.5% or ₦50, whichever is higher)
  const withdrawalFee = Math.max(amount * 0.015, 50);
  const totalAmount = amount + withdrawalFee;

  if (wallet.balance < totalAmount) {
    return next(new AppError(
      `Insufficient balance including fee. Required: ${wallet.formatAmount(totalAmount)}`,
      400
    ));
  }

  // Initialize withdrawal with payment gateway
  const withdrawalData = {
    amount: amount,
    bankCode: bankAccount.bankCode,
    accountNumber: bankAccount.accountNumber,
    accountName: bankAccount.accountName,
    currency: 'NGN',
    reference: SecurityUtils.generateTransactionRef('WDL'),
    narration: description || `Withdrawal to ${bankAccount.bankName}`,
    metadata: {
      userId: req.user.id,
      walletId: wallet._id,
      bankAccountId: accountId,
    },
  };

  const session = await Wallet.startSession();
  session.startTransaction();

  try {
    // Debit wallet including fee
    wallet.balance -= totalAmount;
    wallet.ledgerBalance -= totalAmount;
    wallet.updateUsage(amount, 'withdrawal');
    await wallet.save({ session });

    // Create withdrawal transaction
    const transaction = await Transaction.create([{
      reference: withdrawalData.reference,
      user: req.user.id,
      type: 'withdrawal',
      category: 'withdrawal',
      amount: amount,
      fee: withdrawalFee,
      totalAmount: totalAmount,
      status: 'pending',
      previousBalance: wallet.balance + totalAmount,
      newBalance: wallet.balance,
      recipientDetails: {
        name: bankAccount.accountName,
        accountNumber: bankAccount.accountNumber,
        bank: bankAccount.bankName,
      },
      description: description || `Withdrawal to ${bankAccount.bankName}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    }], { session });

    // Process withdrawal with payment gateway
    const withdrawalResponse = await paymentService.initiateWithdrawal(withdrawalData);

    // Update transaction with gateway response
    transaction[0].gateway = {
      name: 'paystack',
      reference: withdrawalResponse.reference,
      response: withdrawalResponse,
    };
    await transaction[0].save({ session });

    await session.commitTransaction();

    // Send notification
    try {
      await sendEmail({
        email: req.user.email,
        subject: 'Withdrawal Initiated - Somietech Connect',
        template: 'withdrawal-initiated',
        data: {
          name: req.user.firstName,
          amount: wallet.formatAmount(amount),
          fee: wallet.formatAmount(withdrawalFee),
          total: wallet.formatAmount(totalAmount),
          bank: bankAccount.bankName,
          accountNumber: bankAccount.accountNumber,
          reference: withdrawalData.reference,
          estimatedArrival: '24 hours',
          newBalance: wallet.formatAmount(wallet.balance),
        },
      });
    } catch (notificationError) {
      logger.error('Failed to send withdrawal notification', {
        userId: req.user.id,
        error: notificationError.message,
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'Withdrawal initiated successfully',
      data: {
        transaction: {
          id: transaction[0]._id,
          reference: withdrawalData.reference,
          amount: amount,
          fee: withdrawalFee,
          total: totalAmount,
          bank: bankAccount.bankName,
          accountNumber: bankAccount.accountNumber.slice(-4).padStart(bankAccount.accountNumber.length, '*'),
          status: 'pending',
          estimatedArrival: '24 hours',
          newBalance: wallet.balance,
        },
      },
    });

  } catch (error) {
    await session.abortTransaction();
    
    if (error.message.includes('Insufficient balance')) {
      return next(new AppError(error.message, 400));
    }
    
    logger.error('Withdrawal failed', {
      userId: req.user.id,
      amount: amount,
      error: error.message,
    });
    
    return next(new AppError('Withdrawal failed. Please try again.', 500));
  } finally {
    session.endSession();
  }
});

// Add bank account
export const addBankAccount = asyncHandler(async (req, res, next) => {
  const { bankCode, accountNumber, accountName } = req.body;
  
  if (!bankCode || !accountNumber || !accountName) {
    return next(new AppError('Bank code, account number, and account name are required', 400));
  }

  const wallet = await Wallet.findByUserId(req.user.id);
  if (!wallet) {
    return next(new AppError('Wallet not found', 404));
  }

  // Verify account with payment gateway
  const verificationResult = await paymentService.verifyBankAccount({
    bankCode,
    accountNumber,
  });

  if (!verificationResult.verified) {
    return next(new AppError('Bank account verification failed', 400));
  }

  // Add bank account to wallet
  const bankAccount = await wallet.addBankAccount({
    bankName: verificationResult.bankName,
    bankCode,
    accountNumber,
    accountName: verificationResult.accountName,
  });

  res.status(201).json({
    status: 'success',
    message: 'Bank account added successfully',
    data: {
      bankAccount: {
        id: bankAccount._id,
        bankName: bankAccount.bankName,
        accountNumber: bankAccount.accountNumber,
        accountName: bankAccount.accountName,
        isDefault: bankAccount.isDefault,
        verified: bankAccount.verified,
        createdAt: bankAccount.createdAt,
      },
    },
  });
});

// Set transaction PIN
export const setTransactionPin = asyncHandler(async (req, res, next) => {
  const { pin, confirmPin } = req.body;
  
  if (!pin || !confirmPin) {
    return next(new AppError('PIN and confirmation are required', 400));
  }

  if (pin !== confirmPin) {
    return next(new AppError('PINs do not match', 400));
  }

  if (pin.length < 4 || pin.length > 6) {
    return next(new AppError('PIN must be 4-6 digits', 400));
  }

  if (!/^\d+$/.test(pin)) {
    return next(new AppError('PIN must contain only numbers', 400));
  }

  const wallet = await Wallet.findByUserId(req.user.id);
  if (!wallet) {
    return next(new AppError('Wallet not found', 404));
  }

  wallet.transactionPin = pin;
  await wallet.save();

  // Send confirmation
  try {
    await sendEmail({
      email: req.user.email,
      subject: 'Transaction PIN Set - Somietech Connect',
      template: 'pin-set',
      data: {
        name: req.user.firstName,
        timestamp: new Date().toLocaleString(),
      },
    });
  } catch (error) {
    logger.error('Failed to send PIN set notification', {
      userId: req.user.id,
      error: error.message,
    });
  }

  res.status(200).json({
    status: 'success',
    message: 'Transaction PIN set successfully',
  });
});

// Get wallet transactions
export const getTransactions = asyncHandler(async (req, res, next) => {
  const { page = 1, limit = 20, type, status, startDate, endDate } = req.query;
  
  const filters = {};
  if (type) filters.type = type;
  if (status) filters.status = status;
  if (startDate || endDate) {
    filters.createdAt = {};
    if (startDate) filters.createdAt.$gte = new Date(startDate);
    if (endDate) filters.createdAt.$lte = new Date(endDate);
  }

  const transactions = await Transaction.getUserTransactions(
    req.user.id,
    parseInt(page),
    parseInt(limit),
    filters
  );

  const total = await Transaction.countDocuments({ user: req.user.id, ...filters });

  res.status(200).json({
    status: 'success',
    data: {
      transactions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    },
  });
});

// Get wallet statistics
export const getWalletStats = asyncHandler(async (req, res, next) => {
  const wallet = await Wallet.findByUserId(req.user.id);
  if (!wallet) {
    return next(new AppError('Wallet not found', 404));
  }

  const stats = await Wallet.getWalletStats(req.user.id);
  const transactionStats = await Transaction.getUserStats(req.user.id, 'month');

  res.status(200).json({
    status: 'success',
    data: {
      wallet: stats,
      transactions: transactionStats,
    },
  });
});