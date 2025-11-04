import jwt from 'jsonwebtoken';
import { promisify } from 'util';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import logger from '../utils/logger.js';

export const protect = async (req, res, next) => {
  try {
    // 1) Get token from header or cookie
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.jwt) {
      token = req.cookies.jwt;
    }

    if (!token) {
      return next(new AppError('You are not logged in. Please log in to get access.', 401));
    }

    // 2) Verify token
    const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);

    // 3) Check if user still exists
    const currentUser = await User.findById(decoded.id).populate('wallet');
    if (!currentUser) {
      return next(new AppError('The user belonging to this token no longer exists.', 401));
    }

    // 4) Check if user changed password after token was issued
    if (currentUser.changedPasswordAfter(decoded.iat)) {
      return next(new AppError('User recently changed password. Please log in again.', 401));
    }

    // 5) Check if account is active
    if (!currentUser.active) {
      return next(new AppError('Your account has been deactivated. Please contact support.', 403));
    }

    // 6) Check if email is verified
    if (!currentUser.emailVerified) {
      return next(new AppError('Please verify your email address to access this resource.', 403));
    }

    // GRANT ACCESS TO PROTECTED ROUTE
    req.user = currentUser;
    
    // Add user info to response locals for logging
    res.locals.user = {
      id: currentUser._id,
      email: currentUser.email,
      role: currentUser.role,
    };

    next();
  } catch (error) {
    // Handle specific JWT errors
    if (error.name === 'JsonWebTokenError') {
      return next(new AppError('Invalid token. Please log in again.', 401));
    }
    
    if (error.name === 'TokenExpiredError') {
      return next(new AppError('Your token has expired. Please log in again.', 401));
    }

    // Log unexpected errors
    logger.error('Auth middleware error', { error: error.message, stack: error.stack });
    return next(new AppError('Authentication failed. Please try again.', 401));
  }
};

// Restrict to certain roles
export const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      logger.security.suspiciousActivity(
        req.user.id, 
        req.ip, 
        'UNAUTHORIZED_ROLE_ACCESS', 
        { 
          attemptedRole: req.user.role, 
          requiredRoles: roles,
          path: req.path 
        }
      );
      
      return next(new AppError('You do not have permission to perform this action', 403));
    }
    next();
  };
};

// Optional authentication (doesn't throw error if no token)
export const optionalAuth = async (req, res, next) => {
  try {
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.jwt) {
      token = req.cookies.jwt;
    }

    if (token) {
      const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);
      const currentUser = await User.findById(decoded.id);
      
      if (currentUser && !currentUser.changedPasswordAfter(decoded.iat) && currentUser.active && currentUser.emailVerified) {
        req.user = currentUser;
        res.locals.user = {
          id: currentUser._id,
          email: currentUser.email,
          role: currentUser.role,
        };
      }
    }
    
    next();
  } catch (error) {
    // Silently fail for optional auth
    next();
  }
};

// CSRF protection middleware
export const csrfProtection = (req, res, next) => {
  // Skip CSRF for GET, HEAD, OPTIONS requests
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  const csrfToken = req.headers['x-csrf-token'] || req.body._csrf;
  const cookieToken = req.cookies['XSRF-TOKEN'];

  if (!csrfToken || !cookieToken || csrfToken !== cookieToken) {
    logger.security.suspiciousActivity(
      req.user?.id || 'unknown', 
      req.ip, 
      'CSRF_ATTEMPT', 
      { 
        path: req.path,
        method: req.method 
      }
    );
    
    return next(new AppError('CSRF token validation failed', 403));
  }

  next();
};