import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { BillService } from '../src/services/billService.js';
import BillTransaction from '../src/models/BillTransaction.js';
import Wallet from '../src/models/Wallet.js';

// Mock dependencies
jest.mock('../src/models/BillTransaction.js');
jest.mock('../src/models/Wallet.js');

describe('BillService', () => {
  let billService;
  let mockUser;
  let mockWallet;

  beforeEach(() => {
    billService = new BillService();
    mockUser = {
      _id: 'user123',
      email: 'test@example.com',
      name: 'Test User'
    };
    mockWallet = {
      _id: 'wallet123',
      userId: 'user123',
      balance: 10000,
      save: jest.fn()
    };
  });

  describe('processBillPayment', () => {
    it('should process airtime payment successfully', async () => {
      const billData = {
        type: 'airtime',
        provider: 'MTN',
        amount: 1000,
        recipient: '07012345678',
        pin: '1234'
      };

      // Mock wallet service methods
      billService.walletService.getWallet = jest.fn().mockResolvedValue(mockWallet);
      billService.walletService.verifyTransactionPin = jest.fn().mockResolvedValue(true);
      billService.walletService.debitWallet = jest.fn().mockResolvedValue(true);

      const result = await billService.processBillPayment(mockUser._id, billData);

      expect(result.success).toBe(true);
      expect(result.transaction.type).toBe('airtime');
      expect(result.transaction.status).toBe('success');
    });

    it('should throw error for insufficient balance', async () => {
      const billData = {
        type: 'airtime',
        provider: 'MTN',
        amount: 50000, // More than balance
        recipient: '07012345678',
        pin: '1234'
      };

      billService.walletService.getWallet = jest.fn().mockResolvedValue(mockWallet);

      await expect(
        billService.processBillPayment(mockUser._id, billData)
      ).rejects.toThrow('Insufficient balance');
    });
  });

  describe('validateBillAccount', () => {
    it('should validate electricity account', async () => {
      const result = await billService.validateBillAccount('IKEDC', '12345678901');
      
      expect(result.isValid).toBe(true);
      expect(result.type).toBe('electricity');
    });

    it('should return invalid for wrong account format', async () => {
      const result = await billService.validateBillAccount('IKEDC', 'invalid');
      
      expect(result.isValid).toBe(false);
    });
  });
});