// Express error handler placeholder
module.exports = function errorHandler(err, req, res, next) {
  // Log the error (expand this to use a logger)
  console.error(err && err.stack ? err.stack : err);
  const status = err && err.statusCode ? err.statusCode : 500;
  res.status(status).json({
    error: {
      message: err && err.message ? err.message : 'Internal Server Error'
    }
  });
};
