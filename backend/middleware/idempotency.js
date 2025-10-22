/**
 * Idempotency Middleware
 * 
 * Prevents duplicate processing of requests with the same idempotency key.
 * Compliant with Stripe's idempotency implementation.
 * 
 * Usage:
 *   app.post('/api/endpoint', idempotencyMiddleware, handler)
 * 
 * Client sends:
 *   Idempotency-Key: <uuid>
 */

import logger from '../utils/logger.js';

// In-memory cache (use Redis in production for distributed systems)
const idempotencyCache = new Map();
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

// Cleanup old entries every hour
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of idempotencyCache.entries()) {
    if (now - value.timestamp > CACHE_TTL) {
      idempotencyCache.delete(key);
    }
  }
}, 60 * 60 * 1000);

/**
 * Idempotency middleware
 * 
 * Checks for Idempotency-Key header and returns cached response if found.
 * Stores response for future requests with the same key.
 */
export const idempotencyMiddleware = (req, res, next) => {
  // Only apply to POST, PUT, PATCH methods
  if (!['POST', 'PUT', 'PATCH'].includes(req.method)) {
    return next();
  }

  const idempotencyKey = req.headers['idempotency-key'];

  // If no idempotency key provided, continue normally
  if (!idempotencyKey) {
    return next();
  }

  // Validate idempotency key format (should be UUID or similar)
  if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 16) {
    return res.status(400).json({
      type: 'invalid-idempotency-key',
      title: 'Invalid Idempotency Key',
      status: 400,
      detail: 'Idempotency-Key must be at least 16 characters long',
      instance: `${req.method} ${req.path}`,
      requestId: req.id
    });
  }

  // Create cache key (combine with user/tenant for multi-tenant support)
  const cacheKey = `${req.path}:${idempotencyKey}`;

  // Check if we have a cached response
  const cached = idempotencyCache.get(cacheKey);
  if (cached) {
    logger.info(`🔄 Idempotent request detected: ${cacheKey}`, {
      requestId: req.id,
      path: req.path,
      method: req.method,
      idempotencyKey
    });

    // Return cached response
    return res
      .status(cached.statusCode)
      .set('X-Idempotent-Replay', 'true')
      .json(cached.body);
  }

  // Intercept res.json to cache the response
  const originalJson = res.json.bind(res);
  const originalStatus = res.status.bind(res);

  let statusCode = 200;

  // Override status method
  res.status = (code) => {
    statusCode = code;
    return originalStatus(code);
  };

  // Override json method
  res.json = (body) => {
    // Only cache successful responses (2xx)
    if (statusCode >= 200 && statusCode < 300) {
      idempotencyCache.set(cacheKey, {
        statusCode,
        body,
        timestamp: Date.now()
      });

      logger.info(`💾 Cached idempotent response: ${cacheKey}`, {
        requestId: req.id,
        path: req.path,
        method: req.method,
        statusCode,
        idempotencyKey
      });
    }

    return originalJson(body);
  };

  next();
};

/**
 * Clear idempotency cache (for testing)
 */
export const clearIdempotencyCache = () => {
  idempotencyCache.clear();
  logger.info('🧹 Idempotency cache cleared');
};

/**
 * Get cache stats (for monitoring)
 */
export const getIdempotencyCacheStats = () => {
  return {
    size: idempotencyCache.size,
    keys: Array.from(idempotencyCache.keys())
  };
};

export default idempotencyMiddleware;

