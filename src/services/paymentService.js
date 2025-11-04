const paymentUtils = require('../utils/paymentUtils');

// paymentService: thin wrapper around paymentUtils; integrate real gateways here
async function processPayment(paymentData) {
  // paymentData: { amount, currency, source }
  const result = await paymentUtils.processPayment(paymentData);
  return result;
}

module.exports = { processPayment };
