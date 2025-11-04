/**
 * Utility class for standardized API responses
 */
export class ApiResponse {
  /**
   * Send a success response
   * @param {object} data - The data to send
   * @param {string} message - Success message
   * @param {number} statusCode - HTTP status code (default: 200)
   */
  static success(data = null, message = 'Success', statusCode = 200) {
    return {
      status: 'success',
      message,
      data,
      statusCode
    };
  }

  /**
   * Send an error response
   * @param {string} message - Error message
   * @param {number} statusCode - HTTP status code (default: 400)
   * @param {object|null} errors - Additional error details
   */
  static error(message = 'Error occurred', statusCode = 400, errors = null) {
    return {
      status: 'error',
      message,
      errors,
      statusCode
    };
  }

  /**
   * Send a paginated response
   * @param {Array} data - The data array to paginate
   * @param {number} page - Current page number
   * @param {number} limit - Items per page
   * @param {number} total - Total number of items
   * @param {string} message - Success message
   */
  static paginate(data, page, limit, total, message = 'Success') {
    return {
      status: 'success',
      message,
      data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }
}

export default ApiResponse;