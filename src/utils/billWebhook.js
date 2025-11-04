import crypto from 'crypto';
import BillTransaction from '../models/BillTransaction.js';
import { WalletService } from '../services/walletService.js';

export class BillWebhookService {
  constructor() {
    this.walletService = new WalletService();
  }

  async processProviderWebhook(provider, payload, signature) {
    // Verify webhook signature
    if (!this.verifySignature(provider, payload, signature)) {
      throw new Error('Invalid webhook signature');
    }

    const { reference, status, providerReference, message } = payload;

    // Find transaction
    const transaction = await BillTransaction.findOne({ reference });
    if (!transaction) {
      throw new Error('Transaction not found');
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      if (status === 'success' && transaction.status !== 'success') {
        // Update transaction status
        transaction.status = 'success';
        transaction.providerReference = providerReference;
        transaction.metadata.set('webhookResponse', payload);
        
        transaction.securityLogs.push({
          action: 'WEBHOOK_CONFIRMED',
          details: `Payment confirmed via webhook: ${message}`
        });

      } else if (status === 'failed' && transaction.status === 'pending') {
        // Refund wallet if payment failed
        transaction.status = 'failed';
        
        await this.walletService.creditWallet(
          transaction.userId,
          transaction.totalAmount,
          `Refund for failed bill payment: ${reference}`,
          session
        );

        transaction.securityLogs.push({
          action: 'WEBHOOK_FAILED_REFUNDED',
          details: `Payment failed and wallet refunded: ${message}`
        });
      }

      await transaction.save({ session });
      await session.commitTransaction();

      return { success: true, transaction };

    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  verifySignature(provider, payload, signature) {
    // Implement provider-specific signature verification
    const secret = process.env[`${provider.toUpperCase()}_WEBHOOK_SECRET`];
    if (!secret) return true; // Skip verification if no secret set

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(payload))
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }

  generateWebhookResponse(success, message = '') {
    return {
      success,
      message,
      timestamp: new Date().toISOString()
    };
  }
}