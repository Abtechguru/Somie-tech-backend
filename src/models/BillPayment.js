import mongoose from 'mongoose';

const billTransactionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  walletId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Wallet',
    required: true
  },
  type: {
    type: String,
    enum: ['airtime', 'data', 'electricity', 'internet', 'cable-tv', 'water', 'education'],
    required: true
  },
  provider: {
    type: String,
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  recipient: {
    type: String,
    required: true
  },
  recipientDetails: {
    type: Map,
    of: String
  },
  reference: {
    type: String,
    required: true,
    unique: true
  },
  providerReference: {
    type: String
  },
  status: {
    type: String,
    enum: ['pending', 'success', 'failed', 'processing'],
    default: 'pending'
  },
  metadata: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  fee: {
    type: Number,
    default: 0
  },
  totalAmount: {
    type: Number,
    required: true
  },
  pinVerified: {
    type: Boolean,
    default: false
  },
  securityLogs: [{
    action: String,
    timestamp: {
      type: Date,
      default: Date.now
    },
    details: String
  }]
}, {
  timestamps: true
});

// Indexes for performance
billTransactionSchema.index({ userId: 1, createdAt: -1 });
billTransactionSchema.index({ reference: 1 });
billTransactionSchema.index({ status: 1, createdAt: 1 });

export default mongoose.model('BillTransaction', billTransactionSchema);