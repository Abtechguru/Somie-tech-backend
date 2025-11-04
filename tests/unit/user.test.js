const assert = require('assert');
const { validateUser } = require('../../src/validations/userValidation');

function run() {
  let errs = validateUser({ name: 'Alice', email: 'alice@example.com' });
  assert.strictEqual(errs.length, 0, 'expected no validation errors for valid user');

  errs = validateUser({ name: '' });
  assert.ok(errs.length >= 1, 'expected errors for missing/invalid email');

  console.log('tests/unit/user.test.js passed');
}

if (require.main === module) {run();}

module.exports = run;
