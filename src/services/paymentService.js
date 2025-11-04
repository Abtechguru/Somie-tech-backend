import axios from 'axios';
import SecurityUtils from '../utils/securityUtils.js';
import logger from '../utils/logger.js';

class PaymentService {
  constructor() {
    this.paystack = axios.create({
      baseURL: 'https://api.paystack.co',
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    this.flutterwave = axios.create({
      baseURL: 'https://api.flutterwave.com/v3',
      headers: {
        Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });
  }

  // Initialize payment with Paystack
  async initializePayment(paymentData) {
    try {
      const response = await this.paystack.post('/transaction/initialize', {
        email: paymentData.email,
        amount: paymentData.amount,
        currency: paymentData.currency,
        reference: paymentData.reference,
        metadata: paymentData.metadata,
        callback_url: `${process.env.API_BASE_URL}/api/v1/payment/verify`,
      });

      if (!response.data.status) {
        throw new Error(response.data.message || 'Payment initialization failed');
      }

      return response.data.data;
    } catch (error) {
      logger.error('Paystack payment initialization failed', {
        error: error.response?.data?.message || error.message,
        reference: paymentData.reference,
      });
      throw new Error('Payment initialization failed. Please try again.');
    }
  }

  // Verify payment with Paystack
  async verifyPayment(reference) {
    try {
      const response = await this.paystack.get(`/transaction/verify/${reference}`);

      if (!response.data.status) {
        throw new Error(response.data.message || 'Payment verification failed');
      }

      const { data } = response.data;

      return {
        success: data.status === 'success',
        reference: data.reference,
        amount: data.amount / 100, // Convert from kobo
        currency: data.currency,
        gateway: 'paystack',
        metadata: data.metadata,
        paidAt: data.paid_at,
        customer: {
          email: data.customer.email,
          id: data.customer.id,
        },
      };
    } catch (error) {
      logger.error('Paystack payment verification failed', {
        error: error.response?.data?.message || error.message,
        reference: reference,
      });
      throw new Error('Payment verification failed');
    }
  }

  // Initiate bank withdrawal
  async initiateWithdrawal(withdrawalData) {
    try {
      const response = await this.paystack.post('/transfer', {
        source: 'balance',
        amount: withdrawalData.amount * 100, // Convert to kobo
        recipient: await this.createTransferRecipient(withdrawalData),
        reference: withdrawalData.reference,
        reason: withdrawalData.narration,
      });

      if (!response.data.status) {
        throw new Error(response.data.message || 'Withdrawal initiation failed');
      }

      return response.data.data;
    } catch (error) {
      logger.error('Paystack withdrawal initiation failed', {
        error: error.response?.data?.message || error.message,
        reference: withdrawalData.reference,
      });
      throw new Error('Withdrawal initiation failed. Please try again.');
    }
  }

  // Create transfer recipient
  async createTransferRecipient(withdrawalData) {
    try {
      const response = await this.paystack.post('/transferrecipient', {
        type: 'nuban',
        name: withdrawalData.accountName,
        account_number: withdrawalData.accountNumber,
        bank_code: withdrawalData.bankCode,
        currency: withdrawalData.currency,
      });

      if (!response.data.status) {
        throw new Error(response.data.message || 'Recipient creation failed');
      }

      return response.data.data.recipient_code;
    } catch (error) {
      logger.error('Paystack recipient creation failed', {
        error: error.response?.data?.message || error.message,
        accountNumber: withdrawalData.accountNumber,
      });
      throw new Error('Bank account verification failed');
    }
  }

  // Verify bank account
  async verifyBankAccount(accountData) {
    try {
      const response = await this.paystack.post('/bank/resolve', {
        account_number: accountData.accountNumber,
        bank_code: accountData.bankCode,
      });

      if (!response.data.status) {
        throw new Error(response.data.message || 'Bank account verification failed');
      }

      const { data } = response.data;

      // Get bank name
      const bankResponse = await this.paystack.get('/bank');
      const bank = bankResponse.data.data.find(b => b.code === accountData.bankCode);

      return {
        verified: true,
        accountNumber: data.account_number,
        accountName: data.account_name,
        bankName: bank?.name || 'Unknown Bank',
        bankCode: accountData.bankCode,
      };
    } catch (error) {
      logger.error('Bank account verification failed', {
        error: error.response?.data?.message || error.message,
        accountNumber: accountData.accountNumber,
        bankCode: accountData.bankCode,
      });
      
      return {
        verified: false,
        error: error.response?.data?.message || 'Bank account verification failed',
      };
    }
  }

  // Get list of supported banks
  async getBanks() {
    try {
      const response = await this.paystack.get('/bank?country=nigeria');
      
      if (!response.data.status) {
        throw new Error(response.data.message || 'Failed to fetch banks');
      }

      return response.data.data
        .filter(bank => bank.active)
        .map(bank => ({
          name: bank.name,
          code: bank.code,
          country: bank.country,
          currency: bank.currency,
        }));
    } catch (error) {
      logger.error('Failed to fetch banks', {
        error: error.response?.data?.message || error.message,
      });
      throw new Error('Failed to fetch bank list');
    }
  }

  // Webhook handler for payment notifications
  async handleWebhook(payload, signature) {
    try {
      // Verify webhook signature
      const crypto = await import('crypto');
      const hash = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY)
        .update(JSON.stringify(payload))
        .digest('hex');
      
      if (hash !== signature) {
        throw new Error('Invalid webhook signature');
      }

      const { event, data } = payload;

      switch (event) {
        case 'charge.success':
          return await this.handleSuccessfulCharge(data);
        
        case 'transfer.success':
          return await this.handleSuccessfulTransfer(data);
        
        case 'transfer.failed':
          return await this.handleFailedTransfer(data);
        
        case 'transfer.reversed':
          return await this.handleReversedTransfer(data);
        
        default:
          logger.info('Unhandled webhook event', { event });
          return { processed: false, event };
      }
    } catch (error) {
      logger.error('Webhook processing failed', {
        error: error.message,
        payload: payload,
      });
      throw error;
    }
  }

  async handleSuccessfulCharge(data) {
    // Update transaction status and wallet balance
    logger.info('Successful charge webhook', { reference: data.reference });
    return { processed: true, event: 'charge.success' };
  }

  async handleSuccessfulTransfer(data) {
    // Update withdrawal transaction status
    logger.info('Successful transfer webhook', { reference: data.reference });
    return { processed: true, event: 'transfer.success' };
  }

  async handleFailedTransfer(data) {
    // Reverse wallet deduction for failed withdrawal
    logger.info('Failed transfer webhook', { reference: data.reference });
    return { processed: true, event: 'transfer.failed' };
  }

  async handleReversedTransfer(data) {
    // Handle reversed transfer
    logger.info('Reversed transfer webhook', { reference: data.reference });
    return { processed: true, event: 'transfer.reversed' };
  }
}

// Create singleton instance
export const paymentService = new PaymentService();
export default paymentService;