import mongoose from 'mongoose';

const billTransactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  billType: {
    type: String,
    required: true,
    enum: ['electricity', 'water', 'internet', 'cable', 'other']
  },
  provider: {
    type: String,
    required: true
  },
  accountNumber: {
    type: String,
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  fee: {
    type: Number,
    default: 0
  },
  totalAmount: {
    type: Number,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed'],
    default: 'pending'
  },
  reference: {
    type: String,
    required: true,
    unique: true
  },
  providerReference: {
    type: String,
    sparse: true
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true
});

// Indexes for common queries
billTransactionSchema.index({ user: 1, createdAt: -1 });
billTransactionSchema.index({ reference: 1 }, { unique: true });
billTransactionSchema.index({ status: 1, createdAt: -1 });

// Calculate total amount before saving
billTransactionSchema.pre('save', function(next) {
  if (this.isModified('amount') || this.isModified('fee')) {
    this.totalAmount = this.amount + (this.fee || 0);
  }
  next();
});

export const BillTransaction = mongoose.model('BillTransaction', billTransactionSchema);
export default BillTransaction;