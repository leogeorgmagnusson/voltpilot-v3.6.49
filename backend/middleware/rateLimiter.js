/**
 * Rate Limiting Middleware
 * 
 * Implements intelligent rate limiting with:
 * - Per-IP limiting for public endpoints
 * - Per-API-key limiting for authenticated requests
 * - Configurable limits based on endpoint criticality
 * - Redis-compatible (can be upgraded from in-memory)
 */

import rateLimit from 'express-rate-limit';
import config from '../config/index.mjs';

/**
 * Standard rate limiter for public API endpoints
 * Protects against abuse and DDoS
 */
export const standardLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs, // Time window (default: 1 minute)
  max: config.rateLimit.maxRequests,   // Max requests per window (default: 100)
  message: {
    error: 'Too Many Requests',
    message: 'Rate limit exceeded. Please try again later.',
    retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
  },
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false,  // Disable `X-RateLimit-*` headers
  skip: (req) => {
    // Skip rate limiting if disabled in config
    if (!config.rateLimit.enabled) return true;
    
    // Skip for health check endpoints
    if (req.path === '/healthz' || req.path === '/readyz') return true;
    
    return false;
  },
  keyGenerator: (req) => {
    // Use API key if present, otherwise use IP
    const apiKey = req.headers['x-api-key'] || req.headers['authorization'];
    if (apiKey) {
      return `api:${apiKey}`;
    }
    
    // Use forwarded IP if behind proxy, otherwise use socket IP
    return req.ip || req.socket.remoteAddress;
  },
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too Many Requests',
      message: 'Rate limit exceeded. Please slow down your requests.',
      retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
      limit: config.rateLimit.maxRequests,
      window: `${config.rateLimit.windowMs / 1000} seconds`,
    });
  },
});

/**
 * Strict rate limiter for authentication endpoints
 * Prevents brute-force attacks
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,                    // 5 attempts per window
  message: {
    error: 'Too Many Login Attempts',
    message: 'Too many authentication attempts. Please try again later.',
    retryAfter: 900, // 15 minutes in seconds
  },
  skipSuccessfulRequests: true, // Don't count successful logins
  skip: (req) => !config.rateLimit.enabled,
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too Many Login Attempts',
      message: 'Account temporarily locked due to too many failed login attempts.',
      retryAfter: 900,
      hint: 'Wait 15 minutes or use password recovery.',
    });
  },
});

/**
 * Lenient rate limiter for authenticated API requests
 * Higher limits for legitimate API keys
 */
export const apiKeyLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.apiKeyMax, // Higher limit (default: 1000)
  message: {
    error: 'API Rate Limit Exceeded',
    message: 'Your API key has exceeded the rate limit.',
    retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
  },
  skip: (req) => {
    if (!config.rateLimit.enabled) return true;
    
    // Only apply to requests with API keys
    const hasApiKey = req.headers['x-api-key'] || (req.user && req.user.apiKey);
    return !hasApiKey;
  },
  keyGenerator: (req) => {
    const apiKey = req.headers['x-api-key'] || req.user?.apiKey;
    return `apikey:${apiKey}`;
  },
});

/**
 * Custom rate limiter factory for specific endpoints
 * 
 * @param {number} maxRequests - Max requests per window
 * @param {number} windowMs - Time window in milliseconds
 * @returns {Function} Express middleware
 */
export function createRateLimiter(maxRequests, windowMs = config.rateLimit.windowMs) {
  return rateLimit({
    windowMs,
    max: maxRequests,
    message: {
      error: 'Rate Limit Exceeded',
      message: `Too many requests. Maximum ${maxRequests} requests per ${windowMs / 1000} seconds.`,
      retryAfter: Math.ceil(windowMs / 1000),
    },
    skip: (req) => !config.rateLimit.enabled,
    standardHeaders: true,
    legacyHeaders: false,
  });
}

/**
 * Rate limiter for WebSocket connections (OCPP)
 * Prevents connection spam
 */
export const websocketConnectionLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,             // 10 connection attempts per minute per IP
  message: {
    error: 'Too Many Connection Attempts',
    message: 'Too many WebSocket connection attempts. Please slow down.',
  },
  skip: (req) => !config.rateLimit.enabled,
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too Many Connection Attempts',
      message: 'WebSocket connection rate limit exceeded.',
      retryAfter: 60,
    });
  },
});

/**
 * Smart rate limiter that adjusts based on user tier
 * Can be enhanced with database lookups for user tiers
 * 
 * @param {Object} req - Express request
 * @returns {number} Max requests for this user
 */
export function getDynamicLimit(req) {
  // Check if user is authenticated
  if (!req.user) {
    return config.rateLimit.maxRequests; // Default for unauthenticated
  }
  
  // Check user role/tier (can be extended with database lookup)
  const userRole = req.user.role;
  
  switch (userRole) {
    case 'admin':
    case 'owner':
      return config.rateLimit.apiKeyMax * 2; // 2x limit for admins
    case 'operator':
      return config.rateLimit.apiKeyMax;     // Standard API limit
    case 'viewer':
      return config.rateLimit.maxRequests;   // Standard limit
    default:
      return config.rateLimit.maxRequests;   // Default
  }
}

/**
 * Middleware to log rate limit events
 * Useful for monitoring and alerting
 */
export function rateLimitLogger(req, res, next) {
  // Only log if we're close to the limit
  const limit = parseInt(res.getHeader('RateLimit-Limit'));
  const remaining = parseInt(res.getHeader('RateLimit-Remaining'));
  
  if (remaining !== undefined && limit !== undefined) {
    const percentUsed = ((limit - remaining) / limit) * 100;
    
    // Log if > 80% of limit used
    if (percentUsed > 80) {
      const identifier = req.ip || 'unknown';
      console.warn(`⚠️  Rate limit warning: ${identifier} has used ${percentUsed.toFixed(1)}% of limit (${limit - remaining}/${limit})`);
    }
  }
  
  next();
}

export default {
  standardLimiter,
  authLimiter,
  apiKeyLimiter,
  websocketConnectionLimiter,
  createRateLimiter,
  getDynamicLimit,
  rateLimitLogger,
};

