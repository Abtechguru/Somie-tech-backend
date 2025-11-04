import { Router } from 'express';
import { BillController } from '../controllers/billController.js';
import { validateRequest as validate } from '../middleware/validationMiddleware.js';
import { protect as auth } from '../middleware/authMiddleware.js';
import { 
  billPaymentValidation, 
  accountValidation, 
  transactionHistoryValidation 
} from '../validations/billValidation.js';

const router = Router();
const billController = new BillController();

// Apply auth middleware to all routes
router.use(auth);

// Bill payment routes
router.post(
  '/pay',
  validate(billPaymentValidation),
  billController.payBill
);

router.post(
  '/validate-account',
  validate(accountValidation),
  billController.validateAccount
);

// Transaction history routes
router.get(
  '/transactions',
  validate(transactionHistoryValidation, 'query'),
  billController.getTransactions
);

router.get(
  '/transactions/:transactionId',
  billController.getTransaction
);

// Provider routes
router.get(
  '/providers',
  billController.getProviders
);

// Statistics route
router.get(
  '/stats',
  billController.getBillStats
);

export default router;