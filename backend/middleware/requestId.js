/**
 * Request ID Middleware
 * 
 * Adds unique request IDs to every request for:
 * - Distributed tracing
 * - Log correlation
 * - Debugging across services
 * - Performance monitoring
 */

import { v4 as uuidv4 } from 'uuid';

/**
 * Request ID middleware
 * Adds or uses existing request ID from headers
 */
export function requestIdMiddleware(req, res, next) {
  // Check if request ID already exists in headers (from load balancer, proxy, etc.)
  const existingId = req.headers['x-request-id'] || 
                     req.headers['x-correlation-id'] ||
                     req.headers['request-id'];
  
  // Use existing or generate new UUID
  const requestId = existingId || uuidv4();
  
  // Attach to request object for use in handlers
  req.id = requestId;
  req.requestId = requestId; // Alias for compatibility
  
  // Add to response headers for client tracking
  res.setHeader('X-Request-ID', requestId);
  
  // Store start time for request duration tracking
  req.startTime = Date.now();
  
  // Log request start (with request ID)
  if (process.env.LOG_LEVEL === 'debug') {
    console.log(`🔍 [${requestId}] ${req.method} ${req.path} - Started`);
  }
  
  // Log request completion
  res.on('finish', () => {
    const duration = Date.now() - req.startTime;
    const statusCode = res.statusCode;
    const method = req.method;
    const path = req.path;
    
    // Log level based on status code
    let logLevel = 'info';
    let emoji = '✅';
    
    if (statusCode >= 500) {
      logLevel = 'error';
      emoji = '❌';
    } else if (statusCode >= 400) {
      logLevel = 'warn';
      emoji = '⚠️';
    }
    
    // Structured log entry
    const logEntry = {
      requestId,
      method,
      path,
      statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    };
    
    if (process.env.NODE_ENV === 'development') {
      // Pretty print in development
      console.log(`${emoji} [${requestId}] ${method} ${path} - ${statusCode} (${duration}ms)`);
    } else {
      // JSON in production for log aggregation
      console.log(JSON.stringify({ level: logLevel, ...logEntry }));
    }
  });
  
  next();
}

/**
 * Get request ID from request object or headers
 * Useful in async handlers
 */
export function getRequestId(req) {
  return req.id || req.requestId || req.headers['x-request-id'] || 'unknown';
}

/**
 * Create child logger with request ID
 * For use with structured logging libraries
 */
export function createRequestLogger(req, logger) {
  if (!logger || !logger.child) {
    // Fallback if no logger provided
    return {
      info: (...args) => console.log(`[${req.id}]`, ...args),
      error: (...args) => console.error(`[${req.id}]`, ...args),
      warn: (...args) => console.warn(`[${req.id}]`, ...args),
      debug: (...args) => console.debug(`[${req.id}]`, ...args),
    };
  }
  
  return logger.child({ requestId: req.id });
}

/**
 * Attach request ID to async context
 * For use with AsyncLocalStorage or similar
 */
export class RequestContext {
  constructor() {
    this.contexts = new Map();
  }
  
  set(requestId, data) {
    this.contexts.set(requestId, { ...data, timestamp: Date.now() });
    
    // Clean up old contexts (> 5 minutes)
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
    for (const [id, ctx] of this.contexts.entries()) {
      if (ctx.timestamp < fiveMinutesAgo) {
        this.contexts.delete(id);
      }
    }
  }
  
  get(requestId) {
    return this.contexts.get(requestId);
  }
  
  delete(requestId) {
    this.contexts.delete(requestId);
  }
}

// Singleton instance
export const requestContext = new RequestContext();

/**
 * Middleware to store request context
 */
export function requestContextMiddleware(req, res, next) {
  requestContext.set(req.id, {
    method: req.method,
    path: req.path,
    ip: req.ip,
    user: req.user?.id,
  });
  
  // Clean up on response
  res.on('finish', () => {
    requestContext.delete(req.id);
  });
  
  next();
}

export default requestIdMiddleware;

