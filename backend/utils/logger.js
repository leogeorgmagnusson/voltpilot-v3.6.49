import winston from 'winston'
import config from '../config/index.mjs'

const { combine, timestamp, printf, colorize, errors, json } = winston.format

/**
 * Custom format for console output (human-readable)
 */
const consoleFormat = printf(({ level, message, timestamp, stack, requestId, service, ...metadata }) => {
  let msg = `${timestamp} [${level}]`;
  
  // Add request ID if present (for tracing)
  if (requestId) {
    msg += ` [${requestId.slice(0, 8)}]`;
  }
  
  // Add service name
  if (service) {
    msg += ` [${service}]`;
  }
  
  msg += `: ${message}`;
  
  // Add metadata
  if (Object.keys(metadata).length > 0) {
    msg += ` ${JSON.stringify(metadata)}`;
  }
  
  // Add stack trace for errors
  if (stack) {
    msg += `\n${stack}`;
  }
  
  return msg;
});

/**
 * Production JSON format (for log aggregation)
 */
const productionFormat = combine(
  errors({ stack: true }),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  json()
);

/**
 * Development console format (colored and readable)
 */
const developmentFormat = combine(
  errors({ stack: true }),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  colorize(),
  consoleFormat
);

/**
 * Create logger based on environment
 */
const logger = winston.createLogger({
  level: config.logging.level,
  defaultMeta: {
    service: 'voltpilot-csms',
    environment: config.env,
    version: '3.6.49'
  },
  format: config.env === 'production' ? productionFormat : developmentFormat,
  transports: [
    // Console transport
    new winston.transports.Console({
      format: config.env === 'production' ? productionFormat : developmentFormat
    })
  ],
  // Handle uncaught exceptions and rejections
  exceptionHandlers: [
    new winston.transports.Console({
      format: config.env === 'production' ? productionFormat : developmentFormat
    })
  ],
  rejectionHandlers: [
    new winston.transports.Console({
      format: config.env === 'production' ? productionFormat : developmentFormat
    })
  ]
});

/**
 * Production: Add file transport for error logs
 */
if (config.env === 'production') {
  logger.add(new winston.transports.File({
    filename: 'logs/error.log',
    level: 'error',
    maxsize: 10485760, // 10MB
    maxFiles: 5,
    tailable: true
  }));
  
  logger.add(new winston.transports.File({
    filename: 'logs/combined.log',
    maxsize: 10485760, // 10MB
    maxFiles: 10,
    tailable: true
  }));
}

/**
 * Helper methods for structured logging
 */
logger.logWithContext = (level, message, context = {}) => {
  logger.log(level, message, context);
};

logger.request = (req, message, meta = {}) => {
  logger.info(message, {
    requestId: req.id,
    method: req.method,
    path: req.path,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    ...meta
  });
};

// Override error method for better error logging
const originalError = logger.error.bind(logger);
logger.error = (message, error, meta = {}) => {
  if (error instanceof Error) {
    originalError(message, {
      error: {
        message: error.message,
        stack: error.stack,
        code: error.code
      },
      ...meta
    });
  } else {
    originalError(message, { error, ...meta });
  }
};

export default logger;
