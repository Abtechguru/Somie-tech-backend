import express from 'express';
import {
  getWallet,
  fundWallet,
  transferToUser,
  withdrawToBank,
  addBankAccount,
  setTransactionPin,
  getTransactions,
  getWalletStats,
} from '../controllers/walletController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validationMiddleware.js';
import {
  fundWalletValidation,
  transferValidation,
  withdrawalValidation,
  bankAccountValidation,
  pinValidation,
  transactionsQueryValidation,
} from '../validations/walletValidation.js';

const router = express.Router();

// All routes require authentication
router.use(protect);

// Wallet information
router.get('/', getWallet);
router.get('/stats', getWalletStats);
router.get('/transactions', validateRequest(transactionsQueryValidation), getTransactions);

// Funding
router.post('/fund', validateRequest(fundWalletValidation), fundWallet);

// Transfers
router.post('/transfer', validateRequest(transferValidation), transferToUser);

// Withdrawals
router.post('/withdraw', validateRequest(withdrawalValidation), withdrawToBank);

// Bank accounts
router.post('/bank-accounts', validateRequest(bankAccountValidation), addBankAccount);

// Security
router.post('/pin', validateRequest(pinValidation), setTransactionPin);

export default router;