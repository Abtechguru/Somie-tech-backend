// transactionValidation - validators and middleware for transactions
function validateTransaction(body) {
  const errors = [];
  if (!body) {
    errors.push('Request body missing');
    return errors;
  }
  if (body.amount === null || body.amount === undefined) {errors.push('amount is required');}
  else if (isNaN(Number(body.amount)) || Number(body.amount) <= 0) {errors.push('amount must be a positive number');}
  if (!body.fromWallet) {errors.push('fromWallet is required');}
  if (!body.toWallet) {errors.push('toWallet is required');}
  return errors;
}

function transactionMiddleware(req, res, next) {
  const errs = validateTransaction(req.body);
  if (errs.length) {return res.status(400).json({ errors: errs });}
  next();
}

module.exports = { validateTransaction, transactionMiddleware };
