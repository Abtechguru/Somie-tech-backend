const express = require('express');
const router = express.Router();
const posController = require('../controllers/posController');

router.get('/status', posController.status);
router.post('/process', posController.processPayment);

module.exports = router;
