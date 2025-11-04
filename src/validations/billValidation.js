// billValidation - validators and middleware for bill operations
function validateBill(body) {
  const errors = [];
  if (!body) {
    errors.push('Request body missing');
    return errors;
  }
  if (body.amount == null) errors.push('amount is required');
  else if (isNaN(Number(body.amount)) || Number(body.amount) <= 0) errors.push('amount must be a positive number');
  if (!body.biller) errors.push('biller is required');
  return errors;
}

function billMiddleware(req, res, next) {
  const errs = validateBill(req.body);
  if (errs.length) return res.status(400).json({ errors: errs });
  next();
}

module.exports = { validateBill, billMiddleware };
