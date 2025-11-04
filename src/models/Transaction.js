import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  from: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  to: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  amount: { type: Number, required: true },
  type: { type: String, enum: ['transfer', 'topup', 'withdrawal', 'bill'], default: 'transfer' },
  status: { type: String, enum: ['pending', 'completed', 'failed'], default: 'pending' },
  metadata: { type: Object },
}, { timestamps: true });

export default mongoose.model('Transaction', transactionSchema);

/*
  Lightweight placeholder Transaction model to satisfy controller imports.
  Replace with full implementation as needed.
*/
