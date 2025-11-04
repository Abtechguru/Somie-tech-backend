const express = require('express');
const router = express.Router();
const billController = require('../controllers/billController');

router.get('/', billController.listBills);
router.post('/pay', billController.payBill);

module.exports = router;
