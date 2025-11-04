// Basic auth middleware placeholder
module.exports = function authMiddleware(req, res, next) {
  const auth = req.headers['authorization'];
  if (!auth) {
    // For now we won't block requests; just attach a placeholder user if present
    req.user = null;
    return next();
  }
  // In a real app verify token here. We'll parse a fake "Bearer <id>" to set req.user
  const parts = auth.split(' ');
  if (parts.length === 2 && parts[0] === 'Bearer') {
    req.user = { id: parts[1] };
  } else {
    req.user = null;
  }
  next();
};
