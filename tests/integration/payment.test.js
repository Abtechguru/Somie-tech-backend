const assert = require('assert');
const { processPayment } = require('../../src/services/paymentService');

(async function run() {
  try {
    const res = await processPayment({ amount: 100, currency: 'USD', source: 'card_abc' });
    assert.ok(res && res.success, 'expected payment to succeed');
    console.log('tests/integration/payment.test.js passed');
    process.exit(0);
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    process.exit(1);
  }
})();
