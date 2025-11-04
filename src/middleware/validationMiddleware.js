// Placeholder validation middleware factory
// Usage: const validate = require('./validationMiddleware')((body) => boolean)
module.exports = function validationMiddleware(validator) {
  return function (req, res, next) {
    if (typeof validator !== 'function') return next();
    try {
      const ok = validator(req.body);
      if (!ok) return res.status(400).json({ error: 'Validation failed' });
      return next();
    } catch (err) {
      return next(err);
    }
  };
};
