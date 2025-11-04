import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { BillController } from '../src/controllers/billController.js';

describe('BillController', () => {
  let billController;
  let mockReq;
  let mockRes;

  beforeEach(() => {
    billController = new BillController();
    
    mockReq = {
      user: { _id: 'user123', name: 'Test User' },
      body: {},
      query: {},
      params: {}
    };

    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  describe('payBill', () => {
    it('should process bill payment and return success', async () => {
      mockReq.body = {
        type: 'airtime',
        provider: 'MTN',
        amount: 1000,
        recipient: '07012345678',
        pin: '1234'
      };

      // Mock bill service
      billController.billService.processBillPayment = jest.fn().mockResolvedValue({
        success: true,
        transaction: { _id: 'txn123', status: 'success' },
        providerResponse: { reference: 'prov123' }
      });

      await billController.payBill(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Bill payment processed successfully'
        })
      );
    });
  });

  describe('getTransactions', () => {
    it('should return transaction history with pagination', async () => {
      mockReq.query = { page: 1, limit: 10 };
      
      const mockResult = {
        transactions: [{ _id: 'txn1' }, { _id: 'txn2' }],
        pagination: { page: 1, limit: 10, total: 2, pages: 1 }
      };

      billController.billService.getBillTransactions = jest.fn().mockResolvedValue(mockResult);

      await billController.getTransactions(mockReq, mockRes);

      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: mockResult
        })
      );
    });
  });
});