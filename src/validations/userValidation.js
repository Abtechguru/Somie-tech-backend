// userValidation - validators and middleware for user endpoints
function validateUser(body) {
  const errors = [];
  if (!body) {
    errors.push('Request body missing');
    return errors;
  }
  if (!body.name) {errors.push('name is required');}
  if (!body.email) {errors.push('email is required');}
  else if (!String(body.email).includes('@')) {errors.push('email must be valid');}
  return errors;
}

function userMiddleware(req, res, next) {
  const errs = validateUser(req.body);
  if (errs.length) {return res.status(400).json({ errors: errs });}
  next();
}

module.exports = { validateUser, userMiddleware };
