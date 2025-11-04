import mongoose from 'mongoose';
import BillTransaction from '../models/BillTransaction.js';
import Wallet from '../models/Wallet.js';
import { WalletService } from './walletService.js';
import { ElectricityProvider } from './providers/electricityProvider.js';
import { AirtimeProvider } from './providers/airtimeProvider.js';
import { BILL_PROVIDERS } from '../config/billProviders.js';
import { BillNotificationService } from '../utils/billNotifications.js';


export class BillService {
  constructor() {
    this.walletService = new WalletService();
    this.providers = this.initializeProviders();
  }

  initializeProviders() {
    const providers = new Map();
    
    // Initialize electricity providers
    Object.values(BILL_PROVIDERS.ELECTRICITY).forEach(provider => {
      providers.set(provider.code, new ElectricityProvider(provider));
    });

    // Initialize airtime providers
    Object.values(BILL_PROVIDERS.AIRTIME).forEach(provider => {
      providers.set(provider.code, new AirtimeProvider(provider));
    });

    return providers;
  }

  async validateTransaction(userId, billData, session) {
    const { type, provider, amount, recipient, pin } = billData;

    // Check wallet balance
    const wallet = await this.walletService.getWallet(userId);
    if (!wallet) {
      throw new Error('Wallet not found');
    }

    // Calculate total amount with fees
    const billProvider = this.providers.get(provider);
    if (!billProvider) {
      throw new Error('Invalid bill provider');
    }

    const fee = billProvider.calculateFee(amount, type);
    const totalAmount = amount + fee;

    if (wallet.balance < totalAmount) {
      throw new Error('Insufficient balance');
    }

    // Verify transaction PIN
    await this.walletService.verifyTransactionPin(userId, pin);

    return { wallet, fee, totalAmount, billProvider };
  }

  async processBillPayment(userId, billData) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { type, provider, amount, recipient, customData } = billData;
      
      // Validate transaction
      const { wallet, fee, totalAmount, billProvider } = await this.validateTransaction(
        userId, billData, session
      );

      // Generate transaction reference
      const reference = billProvider.generateReference();

      // Create bill transaction record
      const billTransaction = new BillTransaction({
        userId,
        walletId: wallet._id,
        type,
        provider,
        amount,
        recipient,
        recipientDetails: new Map(Object.entries(customData || {})),
        reference,
        fee,
        totalAmount,
        pinVerified: true,
        securityLogs: [{
          action: 'BILL_PAYMENT_INITIATED',
          details: `Bill payment initiated for ${type} - ${provider}`
        }]
      });

      // Process wallet debit
      await this.walletService.debitWallet(
        userId,
        totalAmount,
        `Bill payment for ${type} - ${provider}`,
        session
      );

      // Process with bill provider
      const providerResult = await billProvider.makePayment({
        amount,
        recipient,
        reference,
        ...customData
      });

      // Update transaction status
      if (providerResult.success) {
        billTransaction.status = 'success';
        billTransaction.providerReference = providerResult.providerReference;
        billTransaction.metadata = new Map(Object.entries(providerResult));
        
        billTransaction.securityLogs.push({
          action: 'BILL_PAYMENT_COMPLETED',
          details: `Payment completed with reference: ${providerResult.providerReference}`
        });
      } else {
        throw new Error(`Provider payment failed: ${providerResult.message}`);
      }

      await billTransaction.save({ session });
      await session.commitTransaction();

      return {
        success: true,
        transaction: billTransaction,
        providerResponse: providerResult
      };

    } catch (error) {
      await session.abortTransaction();
      
      // Log failed transaction
      if (billTransaction) {
        billTransaction.status = 'failed';
        billTransaction.securityLogs.push({
          action: 'BILL_PAYMENT_FAILED',
          details: error.message
        });
        await billTransaction.save();
      }

      throw error;
    } finally {
      session.endSession();
    }
  }

  async getBillTransactions(userId, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    
    const [transactions, total] = await Promise.all([
      BillTransaction.find({ userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      BillTransaction.countDocuments({ userId })
    ]);

    return {
      transactions,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  async getBillTransaction(userId, transactionId) {
    return BillTransaction.findOne({ _id: transactionId, userId });
  }

  async validateBillAccount(provider, accountNumber, phone = null) {
    const billProvider = this.providers.get(provider);
    if (!billProvider) {
      throw new Error('Invalid bill provider');
    }

    return billProvider.validateAccount(accountNumber, phone);
  }

  async getSupportedProviders(type = null) {
    if (type) {
      return Object.values(BILL_PROVIDERS)
        .flatMap(category => Object.values(category))
        .filter(provider => provider.type === type);
    }
    
    return BILL_PROVIDERS;
  }
}

// Add to BillService constructor
this.notificationService = new BillNotificationService();

// Update processBillPayment method to send notifications
if (providerResult.success) {
  // ... existing success code
  
  // Send success notification
  await this.notificationService.sendBillPaymentSuccess(
    req.user, // You'll need to pass user object
    billTransaction,
    providerResult
  );
}