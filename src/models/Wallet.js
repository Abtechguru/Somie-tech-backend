import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import SecurityUtils from '../utils/securityUtils.js';

const walletSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
    index: true,
  },
  
  // Balance Information
  balance: {
    type: Number,
    default: 0,
    min: [0, 'Balance cannot be negative'],
    get: (v) => Math.round(v * 100) / 100, // Ensure 2 decimal precision
    set: (v) => Math.round(v * 100) / 100,
  },
  
  ledgerBalance: {
    type: Number,
    default: 0,
    min: [0, 'Ledger balance cannot be negative'],
    get: (v) => Math.round(v * 100) / 100,
    set: (v) => Math.round(v * 100) / 100,
  },
  
  // Currency and Status
  currency: {
    type: String,
    default: 'NGN',
    enum: ['NGN'],
    uppercase: true,
  },
  
  status: {
    type: String,
    enum: ['active', 'suspended', 'frozen', 'under_review'],
    default: 'active',
    index: true,
  },
  
  // Security
  transactionPin: {
    type: String,
    select: false,
    minlength: 4,
    maxlength: 6,
  },
  
  pinAttempts: {
    type: Number,
    default: 0,
    select: false,
  },
  
  pinLockUntil: Date,
  
  // Transaction Limits
  limits: {
    daily: {
      transfer: { type: Number, default: 500000 }, // ₦500,000
      withdrawal: { type: Number, default: 500000 },
      billPayment: { type: Number, default: 1000000 }, // ₦1,000,000
    },
    monthly: {
      transfer: { type: Number, default: 5000000 }, // ₦5,000,000
      withdrawal: { type: Number, default: 5000000 },
      billPayment: { type: Number, default: 10000000 }, // ₦10,000,000
    },
    perTransaction: {
      max: { type: Number, default: 500000 }, // ₦500,000
      min: { type: Number, default: 100 }, // ₦100
    },
  },
  
  // Usage Tracking
  usage: {
    daily: {
      transfer: { type: Number, default: 0 },
      withdrawal: { type: Number, default: 0 },
      billPayment: { type: Number, default: 0 },
      lastReset: { type: Date, default: Date.now },
    },
    monthly: {
      transfer: { type: Number, default: 0 },
      withdrawal: { type: Number, default: 0 },
      billPayment: { type: Number, default: 0 },
      lastReset: { type: Date, default: Date.now },
    },
  },
  
  // Bank Accounts
  bankAccounts: [{
    _id: false,
    bankName: {
      type: String,
      required: true,
      trim: true,
    },
    bankCode: {
      type: String,
      required: true,
    },
    accountNumber: {
      type: String,
      required: true,
      validate: {
        validator: function(v) {
          return /^\d{10}$/.test(v); // Nigerian account numbers are 10 digits
        },
        message: 'Account number must be 10 digits'
      }
    },
    accountName: {
      type: String,
      required: true,
      trim: true,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    verified: {
      type: Boolean,
      default: false,
    },
    verificationReference: String,
    createdAt: {
      type: Date,
      default: Date.now,
    },
  }],
  
  // Security Settings
  security: {
    requirePinForTransactions: { type: Boolean, default: true },
    notifyOnTransaction: { type: Boolean, default: true },
    notifyOnBalanceChange: { type: Boolean, default: true },
    autoLock: { type: Boolean, default: false },
    lastPasswordChange: Date,
  },
  
  // Statistics
  statistics: {
    totalTransactions: { type: Number, default: 0 },
    totalAmountProcessed: { type: Number, default: 0 },
    successfulTransactions: { type: Number, default: 0 },
    failedTransactions: { type: Number, default: 0 },
    lastTransactionDate: Date,
  },

}, {
  timestamps: true,
  toJSON: { 
    virtuals: true,
    getters: true,
    transform: function(doc, ret) {
      // Remove sensitive fields from JSON output
      delete ret.transactionPin;
      delete ret.pinAttempts;
      delete ret.pinLockUntil;
      return ret;
    }
  },
  toObject: { virtuals: true, getters: true },
});

// Indexes for performance
walletSchema.index({ user: 1 });
walletSchema.index({ status: 1 });
walletSchema.index({ 'bankAccounts.accountNumber': 1 });
walletSchema.index({ 'bankAccounts.verified': 1 });
walletSchema.index({ updatedAt: -1 });

// Virtual for available balance
walletSchema.virtual('availableBalance').get(function() {
  return Math.max(0, this.balance);
});

// Virtual for formatted balance
walletSchema.virtual('formattedBalance').get(function() {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: this.currency,
  }).format(this.balance);
});

// Pre-save middleware to handle PIN hashing
walletSchema.pre('save', async function(next) {
  // Hash transaction PIN if modified
  if (this.isModified('transactionPin') && this.transactionPin) {
    this.transactionPin = await bcrypt.hash(this.transactionPin, 12);
  }
  
  // Reset usage counters if needed
  this.resetUsageCounters();
  
  next();
});

// Pre-save middleware to ensure only one default bank account
walletSchema.pre('save', function(next) {
  if (this.bankAccounts && this.bankAccounts.length > 0) {
    const defaultAccounts = this.bankAccounts.filter(acc => acc.isDefault);
    if (defaultAccounts.length > 1) {
      // Reset all to false, set the first one as default
      this.bankAccounts.forEach(acc => acc.isDefault = false);
      this.bankAccounts[0].isDefault = true;
    }
  }
  next();
});

// Instance Methods

// Verify transaction PIN
walletSchema.methods.verifyPin = async function(candidatePin) {
  // Check if PIN is locked
  if (this.pinLockUntil && this.pinLockUntil > Date.now()) {
    const lockTime = Math.ceil((this.pinLockUntil - Date.now()) / (60 * 1000));
    throw new Error(`PIN is locked. Try again in ${lockTime} minutes.`);
  }

  if (!this.transactionPin) {
    throw new Error('Transaction PIN not set');
  }

  const isCorrect = await bcrypt.compare(candidatePin, this.transactionPin);
  
  if (!isCorrect) {
    this.pinAttempts += 1;
    
    // Lock after 5 failed attempts for 30 minutes
    if (this.pinAttempts >= 5) {
      this.pinLockUntil = new Date(Date.now() + 30 * 60 * 1000);
      this.pinAttempts = 0;
      await this.save();
      throw new Error('Too many failed PIN attempts. PIN locked for 30 minutes.');
    }
    
    await this.save();
    const attemptsLeft = 5 - this.pinAttempts;
    throw new Error(`Invalid PIN. ${attemptsLeft} attempt(s) left.`);
  }
  
  // Reset attempts on successful verification
  this.pinAttempts = 0;
  this.pinLockUntil = undefined;
  await this.save();
  
  return true;
};

// Check transaction limits
walletSchema.methods.checkLimits = function(amount, transactionType) {
  const now = new Date();
  this.resetUsageCounters();
  
  const dailyUsage = this.usage.daily[transactionType] || 0;
  const monthlyUsage = this.usage.monthly[transactionType] || 0;
  
  const dailyLimit = this.limits.daily[transactionType];
  const monthlyLimit = this.limits.monthly[transactionType];
  const perTransactionLimit = this.limits.perTransaction;
  
  // Check per transaction limits
  if (amount < perTransactionLimit.min) {
    throw new Error(`Minimum transaction amount is ${this.formatAmount(perTransactionLimit.min)}`);
  }
  
  if (amount > perTransactionLimit.max) {
    throw new Error(`Maximum transaction amount is ${this.formatAmount(perTransactionLimit.max)}`);
  }
  
  // Check daily limits
  if (dailyUsage + amount > dailyLimit) {
    const remaining = dailyLimit - dailyUsage;
    throw new Error(
      `Daily ${transactionType} limit exceeded. ` +
      `Remaining: ${this.formatAmount(remaining)}`
    );
  }
  
  // Check monthly limits
  if (monthlyUsage + amount > monthlyLimit) {
    const remaining = monthlyLimit - monthlyUsage;
    throw new Error(
      `Monthly ${transactionType} limit exceeded. ` +
      `Remaining: ${this.formatAmount(remaining)}`
    );
  }
  
  return true;
};

// Update usage counters
walletSchema.methods.updateUsage = function(amount, transactionType) {
  this.usage.daily[transactionType] += amount;
  this.usage.monthly[transactionType] += amount;
  
  // Update statistics
  this.statistics.totalTransactions += 1;
  this.statistics.totalAmountProcessed += amount;
  this.statistics.successfulTransactions += 1;
  this.statistics.lastTransactionDate = new Date();
};

// Reset usage counters when period changes
walletSchema.methods.resetUsageCounters = function() {
  const now = new Date();
  
  // Reset daily usage if it's a new day
  const lastDailyReset = new Date(this.usage.daily.lastReset);
  if (now.toDateString() !== lastDailyReset.toDateString()) {
    this.usage.daily = {
      transfer: 0,
      withdrawal: 0,
      billPayment: 0,
      lastReset: new Date(now.setHours(0, 0, 0, 0)),
    };
  }
  
  // Reset monthly usage if it's a new month
  const lastMonthlyReset = new Date(this.usage.monthly.lastReset);
  if (now.getMonth() !== lastMonthlyReset.getMonth() || now.getFullYear() !== lastMonthlyReset.getFullYear()) {
    this.usage.monthly = {
      transfer: 0,
      withdrawal: 0,
      billPayment: 0,
      lastReset: new Date(now.getFullYear(), now.getMonth(), 1),
    };
  }
};

// Format amount with currency
walletSchema.methods.formatAmount = function(amount) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: this.currency,
  }).format(amount);
};

// Add bank account with validation
walletSchema.methods.addBankAccount = async function(bankAccountData) {
  // Check if account number already exists
  const existingAccount = this.bankAccounts.find(
    acc => acc.accountNumber === bankAccountData.accountNumber && 
           acc.bankCode === bankAccountData.bankCode
  );
  
  if (existingAccount) {
    throw new Error('Bank account already exists');
  }
  
  // Validate account number format
  if (!/^\d{10}$/.test(bankAccountData.accountNumber)) {
    throw new Error('Account number must be 10 digits');
  }
  
  const newAccount = {
    ...bankAccountData,
    verified: false,
    createdAt: new Date(),
  };
  
  // If this is the first account, set as default
  if (this.bankAccounts.length === 0) {
    newAccount.isDefault = true;
  }
  
  this.bankAccounts.push(newAccount);
  await this.save();
  
  return this.bankAccounts[this.bankAccounts.length - 1];
};

// Remove bank account
walletSchema.methods.removeBankAccount = async function(accountId) {
  const accountIndex = this.bankAccounts.findIndex(acc => acc._id.toString() === accountId);
  
  if (accountIndex === -1) {
    throw new Error('Bank account not found');
  }
  
  const isDefault = this.bankAccounts[accountIndex].isDefault;
  
  // Remove the account
  this.bankAccounts.splice(accountIndex, 1);
  
  // If we removed the default account and there are other accounts, set a new default
  if (isDefault && this.bankAccounts.length > 0) {
    this.bankAccounts[0].isDefault = true;
  }
  
  await this.save();
};

// Set default bank account
walletSchema.methods.setDefaultBankAccount = async function(accountId) {
  this.bankAccounts.forEach(acc => {
    acc.isDefault = acc._id.toString() === accountId;
  });
  
  await this.save();
};

// Verify bank account
walletSchema.methods.verifyBankAccount = async function(accountId, verificationReference) {
  const account = this.bankAccounts.id(accountId);
  
  if (!account) {
    throw new Error('Bank account not found');
  }
  
  account.verified = true;
  account.verificationReference = verificationReference;
  
  await this.save();
};

// Static Methods

// Find wallet by user ID with proper error handling
walletSchema.statics.findByUserId = function(userId) {
  return this.findOne({ user: userId });
};

// Get wallet with user population
walletSchema.statics.findByUserIdWithUser = function(userId) {
  return this.findOne({ user: userId }).populate('user', 'firstName lastName email phone');
};

// Check if wallet has sufficient balance
walletSchema.statics.hasSufficientBalance = async function(userId, amount) {
  const wallet = await this.findOne({ user: userId });
  
  if (!wallet) {
    throw new Error('Wallet not found');
  }
  
  if (wallet.balance < amount) {
    throw new Error(`Insufficient balance. Available: ${wallet.formatAmount(wallet.balance)}`);
  }
  
  return true;
};

// Update wallet balance (atomic operation)
walletSchema.statics.updateBalance = async function(userId, amount, operation = 'add') {
  const update = operation === 'add' 
    ? { $inc: { balance: amount, ledgerBalance: amount } }
    : { $inc: { balance: -amount, ledgerBalance: -amount } };
  
  const wallet = await this.findOneAndUpdate(
    { user: userId },
    update,
    { new: true, runValidators: true }
  );
  
  if (!wallet) {
    throw new Error('Wallet not found');
  }
  
  return wallet;
};

// Get wallet statistics
walletSchema.statics.getWalletStats = async function(userId) {
  const wallet = await this.findOne({ user: userId });
  
  if (!wallet) {
    throw new Error('Wallet not found');
  }
  
  return {
    balance: wallet.balance,
    ledgerBalance: wallet.ledgerBalance,
    currency: wallet.currency,
    status: wallet.status,
    limits: wallet.limits,
    usage: wallet.usage,
    statistics: wallet.statistics,
    bankAccounts: {
      total: wallet.bankAccounts.length,
      verified: wallet.bankAccounts.filter(acc => acc.verified).length,
      hasDefault: wallet.bankAccounts.some(acc => acc.isDefault),
    },
  };
};

export default mongoose.model('Wallet', walletSchema);