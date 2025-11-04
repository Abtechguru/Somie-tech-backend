const assert = require('assert');
const { validateWallet } = require('../../src/validations/walletValidation');

function run() {
  let errs = validateWallet({ userId: 'u1', balance: 100 });
  assert.strictEqual(errs.length, 0, 'expected no validation errors for valid wallet');

  errs = validateWallet({ userId: 'u1', balance: 'not-a-number' });
  assert.ok(errs.length >= 1, 'expected errors for invalid balance');

  console.log('tests/unit/wallet.test.js passed');
}

if (require.main === module) {run();}

module.exports = run;
