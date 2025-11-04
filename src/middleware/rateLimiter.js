// Very small in-memory rate limiter (not suitable for production)
// Options: { windowMs: number, max: number }
module.exports = function rateLimiter(options) {
  const windowMs = (options && options.windowMs) || 60000; // 1 minute
  const max = (options && options.max) || 60; // requests per window
  const hits = new Map();

  return function (req, res, next) {
    try {
      const key = req.ip || req.connection.remoteAddress || 'unknown';
      const now = Date.now();
      const entry = hits.get(key) || { count: 0, start: now };
      if (now - entry.start > windowMs) {
        entry.count = 1;
        entry.start = now;
      } else {
        entry.count += 1;
      }
      hits.set(key, entry);
      if (entry.count > max) {
        res.status(429).json({ error: 'Too many requests' });
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
};
