/**
 * Standardized Error Handling Middleware
 * 
 * Implements RFC 7807 (Problem Details for HTTP APIs)
 * Provides consistent error responses across all endpoints
 */

import { getRequestId } from './requestId.js';

/**
 * Standard error class for application errors
 */
export class AppError extends Error {
  constructor(message, statusCode = 500, type = 'about:blank', details = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.type = type;
    this.details = details;
    this.isOperational = true; // Distinguishes from programming errors
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Specific error types for common scenarios
 */
export class ValidationError extends AppError {
  constructor(message, details = {}) {
    super(message, 400, 'validation-error', details);
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'authentication-required');
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends AppError {
  constructor(message = 'Insufficient permissions') {
    super(message, 403, 'insufficient-permissions');
    this.name = 'AuthorizationError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource', identifier = '') {
    const message = identifier 
      ? `${resource} with identifier '${identifier}' not found`
      : `${resource} not found`;
    super(message, 404, 'resource-not-found', { resource, identifier });
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(message, details = {}) {
    super(message, 409, 'resource-conflict', details);
    this.name = 'ConflictError';
  }
}

export class RateLimitError extends AppError {
  constructor(retryAfter = 60) {
    super('Rate limit exceeded', 429, 'rate-limit-exceeded', { retryAfter });
    this.name = 'RateLimitError';
  }
}

export class DatabaseError extends AppError {
  constructor(message = 'Database operation failed', originalError = null) {
    super(message, 500, 'database-error');
    this.name = 'DatabaseError';
    this.originalError = originalError;
  }
}

export class ExternalServiceError extends AppError {
  constructor(service, message = 'External service unavailable') {
    super(message, 503, 'external-service-error', { service });
    this.name = 'ExternalServiceError';
  }
}

/**
 * Format error response according to RFC 7807
 * 
 * @param {Error} error - Error object
 * @param {Object} req - Express request
 * @returns {Object} RFC 7807 problem details object
 */
function formatErrorResponse(error, req) {
  const requestId = getRequestId(req);
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  // Base problem details object
  const problemDetails = {
    type: error.type || 'about:blank',
    title: error.name || 'Internal Server Error',
    status: error.statusCode || 500,
    detail: error.message || 'An unexpected error occurred',
    instance: `${req.method} ${req.path}`,
    requestId,
  };
  
  // Add additional details if available
  if (error.details && Object.keys(error.details).length > 0) {
    problemDetails.errors = error.details;
  }
  
  // Add stack trace in development
  if (isDevelopment && error.stack) {
    problemDetails.stack = error.stack.split('\n');
  }
  
  // Add original error in development (for wrapped errors)
  if (isDevelopment && error.originalError) {
    problemDetails.originalError = {
      message: error.originalError.message,
      stack: error.originalError.stack?.split('\n'),
    };
  }
  
  return problemDetails;
}

/**
 * Log error with appropriate level
 */
function logError(error, req) {
  const requestId = getRequestId(req);
  const statusCode = error.statusCode || 500;
  
  // Determine log level
  let logLevel = 'error';
  let emoji = '❌';
  
  if (statusCode < 500) {
    // Client errors (4xx) are warnings
    logLevel = 'warn';
    emoji = '⚠️';
  }
  
  // Structured log entry
  const logEntry = {
    level: logLevel,
    requestId,
    error: {
      name: error.name,
      message: error.message,
      statusCode,
      type: error.type,
    },
    request: {
      method: req.method,
      path: req.path,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    },
  };
  
  // Add user info if available
  if (req.user) {
    logEntry.user = {
      id: req.user.id,
      email: req.user.email,
      role: req.user.role,
    };
  }
  
  // Add stack trace for server errors
  if (statusCode >= 500 && error.stack) {
    logEntry.stack = error.stack;
  }
  
  if (process.env.NODE_ENV === 'development') {
    // Pretty print in development
    console.log(`${emoji} [${requestId}] ${error.name}: ${error.message}`);
    if (statusCode >= 500 && error.stack) {
      console.error(error.stack);
    }
  } else {
    // JSON in production
    console.log(JSON.stringify(logEntry));
  }
  
  // Send to external error tracking (Sentry, etc.)
  if (statusCode >= 500 && process.env.SENTRY_DSN) {
    // TODO: Integrate with Sentry
    // Sentry.captureException(error, { extra: logEntry });
  }
}

/**
 * Main error handling middleware
 * Must be registered last in middleware chain
 */
export function errorHandler(error, req, res, next) {
  // Log the error
  logError(error, req);
  
  // Format response
  const problemDetails = formatErrorResponse(error, req);
  
  // Set content type to RFC 7807
  res.setHeader('Content-Type', 'application/problem+json; charset=utf-8');
  
  // Send response
  res.status(problemDetails.status).json(problemDetails);
}

/**
 * Async error wrapper
 * Wraps async route handlers to catch errors
 * 
 * @example
 * app.get('/users/:id', asyncHandler(async (req, res) => {
 *   const user = await getUserById(req.params.id);
 *   res.json(user);
 * }));
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * 404 handler for unknown routes
 */
export function notFoundHandler(req, res, next) {
  const error = new NotFoundError('Route', req.path);
  next(error);
}

/**
 * Unhandled rejection and exception handlers
 */
export function setupGlobalErrorHandlers() {
  // Unhandled promise rejections
  process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
    // In production, might want to crash and let process manager restart
    if (process.env.NODE_ENV === 'production') {
      console.error('💥 Shutting down due to unhandled rejection...');
      process.exit(1);
    }
  });
  
  // Uncaught exceptions
  process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);
    // Always exit on uncaught exceptions
    console.error('💥 Shutting down due to uncaught exception...');
    process.exit(1);
  });
  
  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('🔄 SIGTERM received, shutting down gracefully...');
    // Server shutdown will be handled in server.js
  });
  
  process.on('SIGINT', () => {
    console.log('🔄 SIGINT received, shutting down gracefully...');
    process.exit(0);
  });
}

export default {
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  DatabaseError,
  ExternalServiceError,
  errorHandler,
  asyncHandler,
  notFoundHandler,
  setupGlobalErrorHandlers,
};

