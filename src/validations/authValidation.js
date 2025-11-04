// authValidation - simple validators and middleware for auth endpoints
function validateLogin(body) {
  const errors = [];
  if (!body) {
    errors.push('Request body missing');
    return errors;
  }
  if (!body.email) {errors.push('email is required');}
  else if (!String(body.email).includes('@')) {errors.push('email must be valid');}
  if (!body.password) {errors.push('password is required');}
  return errors;
}

function loginMiddleware(req, res, next) {
  const errs = validateLogin(req.body);
  if (errs.length) {return res.status(400).json({ errors: errs });}
  next();
}

module.exports = { validateLogin, loginMiddleware };
