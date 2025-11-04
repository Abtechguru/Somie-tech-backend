import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import mongoSanitize from 'express-mongo-sanitize';
import hpp from 'hpp';
import xss from 'xss';
import cookieParser from 'cookie-parser';
import userAgent from 'express-useragent';
import requestIp from 'request-ip';

// Config and utilities
import database from './config/database.js';
import logger from './utils/logger.js';
import errorHandler from './middleware/errorHandler.js';
import requestLogger from './middleware/requestLogger.js';
import rateLimiter from './middleware/rateLimiter.js';

// Import routes (use createRequire to load legacy CommonJS route modules)
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import walletRoutes from './routes/wallet.js';
import transactionRoutes from './routes/transactions.js';
import billRoutes from './routes/bills.js';
import posRoutes from './routes/pos.js';
import adminRoutes from './routes/admin.js';
import vendorRoutes from './routes/vendor.js';



// Initialize express app
const app = express();

// ========================
// SECURITY MIDDLEWARE
// ========================

// Set security headers with Helmet
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ['\'self\''],
      styleSrc: ['\'self\'', '\'unsafe-inline\'', 'https:'],
      scriptSrc: ['\'self\'', '\'unsafe-inline\''],
      imgSrc: ['\'self\'', 'data:', 'https:'],
      connectSrc: ['\'self\'', 'https:'],
      fontSrc: ['\'self\'', 'https:', 'data:'],
      objectSrc: ['\'none\''],
      mediaSrc: ['\'self\''],
      frameSrc: ['\'none\''],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
}));

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [];

    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) {return callback(null, true);}

    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      logger.security.suspiciousActivity('unknown', requestIp.getClientIp({}), 'CORS_VIOLATION', { origin });
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-API-Key'],
  maxAge: 86400, // 24 hours
};

app.use(cors(corsOptions));

// Rate limiting (skip for health checks)
// Create a rate limiter instance
const apiRateLimiter = rateLimiter();
app.use('/api/', (req, res, next) => {
  if (req.path === '/health') {return next();}
  apiRateLimiter(req, res, next);
});

// Trust proxy for rate limiting and IP detection
app.set('trust proxy', 1);

// Body parsing middleware with limits
app.use(express.json({
  limit: '10mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  },
}));
app.use(express.urlencoded({
  extended: true,
  limit: '10mb',
  parameterLimit: 100,
}));
app.use(cookieParser());

// Data sanitization against NoSQL query injection
app.use(mongoSanitize({
  replaceWith: '_',
  onSanitize: ({ key, req }) => {
    logger.security.suspiciousActivity(
      req.user?.id || 'unknown',
      requestIp.getClientIp(req),
      'NOSQL_INJECTION_ATTEMPT',
      { key, path: req.path },
    );
  },
}));

// Data sanitization against XSS
// The `xss-clean` package was removed; use `xss` to provide a lightweight sanitizer
// and apply it to incoming strings in body, query and params.
function xssSanitizeMiddleware(req, _res, next) {
  const filter = (val) => {
    if (typeof val === 'string') {
      return xss(val);
    }
    if (Array.isArray(val)) {
      return val.map(filter);
    }
    if (val && typeof val === 'object') {
      Object.keys(val).forEach((k) => {
        val[k] = filter(val[k]);
      });
      return val;
    }
    return val;
  };

  try {
    if (req.body) {
      filter(req.body);
    }
    if (req.query) {
      filter(req.query);
    }
    if (req.params) {
      filter(req.params);
    }
  } catch (e) {
    // If sanitization fails, log and continue — input validation will catch issues later
    logger.warn('XSS sanitization failure', { error: e && e.message });
  }

  next();
}

app.use(xssSanitizeMiddleware);

// Prevent parameter pollution
app.use(hpp({
  whitelist: [
    'page', 'limit', 'sort', 'fields', 'search', 'status', 'type', 'category',
  ],
}));

// Compression middleware
app.use(compression());

// User agent and IP detection
app.use(userAgent.express());
app.use(requestIp.mw());

// Request logging (skip for health checks)
app.use((req, res, next) => {
  if (req.path === '/health') {return next();}
  requestLogger(req, res, next);
});

// ========================
// HEALTH CHECK ENDPOINT
// ========================

app.get('/health', async (req, res) => {
  const healthCheck = {
    status: 'success',
    message: 'Somietech Connect API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    version: process.env.npm_package_version,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    database: database.healthCheck(),
  };

  res.status(200).json(healthCheck);
});

// ========================
// API ROUTES
// ========================

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/wallet', walletRoutes);
app.use('/api/v1/transactions', transactionRoutes);
app.use('/api/v1/bills', billRoutes);
app.use('/api/v1/pos', posRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/vendor', vendorRoutes);


// ========================
// ERROR HANDLING
// ========================

// 404 handler
app.all('*', (req, res) => {
  logger.warn('Route not found', {
    path: req.originalUrl,
    method: req.method,
    ip: requestIp.getClientIp(req),
    userAgent: req.useragent?.source,
  });

  res.status(404).json({
    status: 'error',
    message: `Route ${req.originalUrl} not found on this server`,
  });
});

// Global error handler
app.use(errorHandler);

// ========================
// SERVER INITIALIZATION
// ========================

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Initialize database connections
    await database.connectMongoDB();
    await database.connectRedis();

    // Start server
    app.listen(PORT, () => {
      logger.info(`🚀 Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
      logger.info(`📊 Health check available at http://localhost:${PORT}/health`);
    });

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('UNCAUGHT EXCEPTION! 💥 Shutting down...', error);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('UNHANDLED REJECTION! 💥 Shutting down...', { reason, promise });
  process.exit(1);
});

// Start the server
startServer();

export default app;