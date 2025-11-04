// walletValidation - validators and middleware for wallet endpoints
function validateWallet(body) {
  const errors = [];
  if (!body) {
    errors.push('Request body missing');
    return errors;
  }
  if (!body.userId) errors.push('userId is required');
  if (body.balance == null) errors.push('balance is required');
  else if (isNaN(Number(body.balance))) errors.push('balance must be a number');
  return errors;
}

function walletMiddleware(req, res, next) {
  const errs = validateWallet(req.body);
  if (errs.length) return res.status(400).json({ errors: errs });
  next();
}

module.exports = { validateWallet, walletMiddleware };
