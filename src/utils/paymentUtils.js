// paymentUtils: placeholder for payment provider integrations
// This file simulates a payment response. Replace with real gateway SDK calls.

async function processPayment({ amount, currency = 'USD', source }) {
  // Simulate async network call and return a fake success response
  await new Promise((r) => setTimeout(r, 200));
  return {
    success: true,
    id: `pay_${Date.now()}`,
    amount,
    currency,
    source,
    status: 'succeeded',
  };
}

module.exports = { processPayment };
