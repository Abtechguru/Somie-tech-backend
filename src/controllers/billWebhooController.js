import { BillWebhookService } from '../utils/billWebhook.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export class BillWebhookController {
  constructor() {
    this.webhookService = new BillWebhookService();
  }

  handleProviderWebhook = asyncHandler(async (req, res) => {
    const { provider } = req.params;
    const signature = req.headers['x-signature'] || req.headers['signature'];
    const payload = req.body;

    try {
      const result = await this.webhookService.processProviderWebhook(
        provider,
        payload,
        signature
      );

      const response = this.webhookService.generateWebhookResponse(
        true,
        'Webhook processed successfully'
      );

      res.status(200).json(response);

    } catch (error) {
      console.error(`Webhook error for ${provider}:`, error);

      const response = this.webhookService.generateWebhookResponse(
        false,
        error.message
      );

      res.status(400).json(response);
    }
  });

  handleFailedTransactions = asyncHandler(async (req, res) => {
    // Manual endpoint to retry failed transactions
    const { transactionId } = req.params;

    const transaction = await BillTransaction.findById(transactionId);
    if (!transaction) {
      throw new ApiError(404, 'Transaction not found');
    }

    if (transaction.status !== 'failed') {
      throw new ApiError(400, 'Transaction is not in failed state');
    }

    // Implement retry logic here
    const result = await this.retryFailedTransaction(transaction);

    res.status(200).json(
      new ApiResponse(200, result, 'Transaction retry initiated')
    );
  });

  async retryFailedTransaction(transaction) {
    // Implementation for retrying failed transactions
    // This could involve calling the provider again or manual review
    return { success: true, message: 'Retry process initiated' };
  }
}