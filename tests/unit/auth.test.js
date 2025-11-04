const assert = require('assert');
const { validateLogin } = require('../../src/validations/authValidation');

function run() {
  // valid case
  let errs = validateLogin({ email: 'test@example.com', password: 'secret' });
  assert.strictEqual(errs.length, 0, 'expected no validation errors for valid login');

  // missing fields
  errs = validateLogin({});
  assert.ok(errs.length >= 1, 'expected errors for missing fields');

  console.log('tests/unit/auth.test.js passed');
}

if (require.main === module) {run();}

module.exports = run;
