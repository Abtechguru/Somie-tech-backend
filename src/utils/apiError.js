/**
 * Custom Error class for API errors
 * Extends Error to include status code and operational status
 */
export class ApiError extends Error {
  /**
   * Create an API Error
   * @param {string} message - Error message
   * @param {number} statusCode - HTTP status code
   * @param {boolean} isOperational - Whether this is an operational error
   */
  constructor(message, statusCode = 500, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = isOperational;

    // Capture stack trace
    Error.captureStackTrace(this, this.constructor);
  }

  /**
   * Create a 400 Bad Request error
   * @param {string} message - Error message
   */
  static badRequest(message = 'Bad Request') {
    return new ApiError(message, 400);
  }

  /**
   * Create a 401 Unauthorized error
   * @param {string} message - Error message
   */
  static unauthorized(message = 'Unauthorized') {
    return new ApiError(message, 401);
  }

  /**
   * Create a 403 Forbidden error
   * @param {string} message - Error message
   */
  static forbidden(message = 'Forbidden') {
    return new ApiError(message, 403);
  }

  /**
   * Create a 404 Not Found error
   * @param {string} message - Error message
   */
  static notFound(message = 'Resource not found') {
    return new ApiError(message, 404);
  }

  /**
   * Create a 409 Conflict error
   * @param {string} message - Error message
   */
  static conflict(message = 'Conflict') {
    return new ApiError(message, 409);
  }

  /**
   * Create a 422 Unprocessable Entity error
   * @param {string} message - Error message
   */
  static validationError(message = 'Validation failed') {
    return new ApiError(message, 422);
  }

  /**
   * Create a 500 Internal Server Error
   * @param {string} message - Error message
   */
  static internal(message = 'Internal server error') {
    return new ApiError(message, 500, false);
  }
}

export default ApiError;