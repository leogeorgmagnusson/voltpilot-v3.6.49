/**
 * Authentication Middleware
 * Based on CitrineOS Core security patterns
 */

import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-here';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'your-32-character-encryption-key';

// Rate limiting store
const rateLimitStore = new Map();

export class AuthMiddleware {
  // JWT Token generation
  static generateToken(payload, expiresIn = '24h') {
    return jwt.sign(payload, JWT_SECRET, { expiresIn });
  }

  // JWT Token verification
  static verifyToken(token) {
    try {
      return jwt.verify(token, JWT_SECRET);
    } catch (error) {
      throw new Error('Invalid token');
    }
  }

  // Password hashing
  static hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    return `${salt}:${hash}`;
  }

  // Password verification
  static verifyPassword(password, hashedPassword) {
    const [salt, hash] = hashedPassword.split(':');
    const verifyHash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    return hash === verifyHash;
  }

  // Data encryption
  static encrypt(text) {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipher('aes-256-cbc', ENCRYPTION_KEY);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return iv.toString('hex') + ':' + encrypted;
  }

  // Data decryption
  static decrypt(encryptedText) {
    const textParts = encryptedText.split(':');
    const iv = Buffer.from(textParts.shift(), 'hex');
    const encrypted = textParts.join(':');
    const decipher = crypto.createDecipher('aes-256-cbc', ENCRYPTION_KEY);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  // Rate limiting middleware
  static rateLimit(windowMs = 15 * 60 * 1000, maxRequests = 100) {
    return (req, res, next) => {
      const key = req.ip || req.connection.remoteAddress;
      const now = Date.now();
      const windowStart = now - windowMs;

      // Clean old entries
      if (rateLimitStore.has(key)) {
        const requests = rateLimitStore.get(key).filter(time => time > windowStart);
        rateLimitStore.set(key, requests);
      } else {
        rateLimitStore.set(key, []);
      }

      const requests = rateLimitStore.get(key);
      
      if (requests.length >= maxRequests) {
        return res.status(429).json({
          error: 'Too Many Requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil(windowMs / 1000)
        });
      }

      requests.push(now);
      next();
    };
  }

  // Authentication middleware
  static authenticate(req, res, next) {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'No valid token provided'
      });
    }

    const token = authHeader.substring(7);
    
    try {
      const decoded = AuthMiddleware.verifyToken(token);
      req.user = decoded;
      next();
    } catch (error) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid token'
      });
    }
  }

  // Admin authorization middleware
  static requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Admin access required'
      });
    }
    next();
  }

  // API key validation
  static validateApiKey(apiKey) {
    const validApiKeys = [
      process.env.API_KEY_1,
      process.env.API_KEY_2,
      process.env.API_KEY_3
    ].filter(Boolean);

    return validApiKeys.includes(apiKey);
  }

  // API key middleware
  static requireApiKey(req, res, next) {
    const apiKey = req.headers['x-api-key'] || req.query.apiKey;
    
    if (!apiKey || !AuthMiddleware.validateApiKey(apiKey)) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Valid API key required'
      });
    }
    
    next();
  }

  // Input validation middleware
  static validateInput(schema) {
    return (req, res, next) => {
      try {
        const { error } = schema.validate(req.body);
        if (error) {
          return res.status(400).json({
            error: 'Validation Error',
            message: error.details[0].message
          });
        }
        next();
      } catch (error) {
        return res.status(500).json({
          error: 'Internal Server Error',
          message: 'Input validation failed'
        });
      }
    };
  }

  // CORS security headers
  static securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    next();
  }

  // Request logging middleware
  static logRequests(req, res, next) {
    const start = Date.now();
    const originalSend = res.send;
    
    res.send = function(data) {
      const duration = Date.now() - start;
      console.log(`${req.method} ${req.path} - ${res.statusCode} - ${duration}ms - ${req.ip}`);
      originalSend.call(this, data);
    };
    
    next();
  }
}

export default AuthMiddleware;

