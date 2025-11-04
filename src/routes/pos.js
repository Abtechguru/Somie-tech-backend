import express from 'express';
import posController from '../controllers/posController.js';

const router = express.Router();

router.get('/status', posController.status);
router.post('/process', posController.processPayment);

export default router;
