import winston from 'winston';
import 'winston-daily-rotate-file';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.prettyPrint()
);

// Security: Redact sensitive information
const redactFormat = winston.format((info) => {
  const sensitiveFields = ['password', 'token', 'authorization', 'cardNumber', 'cvv', 'pin'];
  
  sensitiveFields.forEach(field => {
    if (info[field]) {
      info[field] = '***REDACTED***';
    }
  });
  
  if (info.message && typeof info.message === 'string') {
    sensitiveFields.forEach(field => {
      info.message = info.message.replace(new RegExp(field, 'gi'), '***REDACTED***');
    });
  }
  
  return info;
});

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    redactFormat(),
    logFormat
  ),
  defaultMeta: { service: 'somietech-backend' },
  transports: [
    // Write all logs with importance level of `error` or less to `error.log`
    new winston.transports.DailyRotateFile({
      filename: path.join(__dirname, '../../logs/error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: '20m',
      maxFiles: '30d',
      handleExceptions: true,
      handleRejections: true,
    }),
    
    // Write all logs with importance level of `info` or less to `combined.log`
    new winston.transports.DailyRotateFile({
      filename: path.join(__dirname, '../../logs/combined-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '14d',
    }),
  ],
  exitOnError: false,
});

// Add console transport for non-production environments
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple(),
      winston.format.printf(({ timestamp, level, message, ...meta }) => {
        return `${timestamp} [${level}]: ${message} ${
          Object.keys(meta).length ? JSON.stringify(meta, null, 2) : ''
        }`;
      })
    ),
  }));
}

// Security: Prevent logging of sensitive headers
logger.addFilter((level, message, meta) => {
  if (meta?.req?.headers) {
    const sensitiveHeaders = ['authorization', 'cookie', 'x-api-key'];
    sensitiveHeaders.forEach(header => {
      if (meta.req.headers[header]) {
        meta.req.headers[header] = '***REDACTED***';
      }
    });
  }
  return true;
});

// Create a stream for Morgan HTTP logging
logger.stream = {
  write: (message) => {
    logger.info(message.trim());
  },
};

// Security logging methods
logger.security = {
  suspiciousActivity: (userId, ip, action, details = {}) => {
    logger.warn('Suspicious Activity Detected', {
      type: 'SECURITY_ALERT',
      userId,
      ipAddress: ip,
      action,
      details,
      timestamp: new Date().toISOString(),
    });
  },
  
  failedLogin: (email, ip, userAgent) => {
    logger.warn('Failed Login Attempt', {
      type: 'AUTH_FAILURE',
      email,
      ipAddress: ip,
      userAgent,
      timestamp: new Date().toISOString(),
    });
  },
  
  successfulLogin: (userId, ip, userAgent) => {
    logger.info('Successful Login', {
      type: 'AUTH_SUCCESS',
      userId,
      ipAddress: ip,
      userAgent,
      timestamp: new Date().toISOString(),
    });
  },
  
  transaction: (transactionId, userId, amount, type, status) => {
    logger.info('Transaction Processed', {
      type: 'TRANSACTION',
      transactionId,
      userId,
      amount,
      transactionType: type,
      status,
      timestamp: new Date().toISOString(),
    });
  },
};

export default logger;