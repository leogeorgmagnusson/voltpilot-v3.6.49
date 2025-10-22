/**
 * Centralized Configuration Management
 * 
 * All environment variables and configuration settings are defined here.
 * This provides type safety, validation, and a single source of truth.
 */

require('dotenv').config();

/**
 * Validates required environment variables
 * @param {string} key - Environment variable name
 * @param {*} defaultValue - Default value if not set
 * @param {boolean} required - Whether the variable is required
 * @returns {*} The environment variable value or default
 */
function getEnv(key, defaultValue = undefined, required = false) {
  const value = process.env[key];
  
  if (required && !value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  
  return value || defaultValue;
}

/**
 * Parse boolean environment variables
 */
function parseBoolean(value, defaultValue = false) {
  if (value === undefined || value === null) return defaultValue;
  return value === 'true' || value === '1' || value === 'yes';
}

/**
 * Parse integer environment variables
 */
function parseInteger(value, defaultValue) {
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

const config = {
  // ============================================
  // Server Configuration
  // ============================================
  server: {
    port: parseInteger(getEnv('PORT', '3001')),
    host: getEnv('HOST', '0.0.0.0'),
    env: getEnv('NODE_ENV', 'development'),
    isDevelopment: getEnv('NODE_ENV', 'development') === 'development',
    isProduction: getEnv('NODE_ENV') === 'production',
    isTest: getEnv('NODE_ENV') === 'test',
  },

  // ============================================
  // Database Configuration
  // ============================================
  database: {
    host: getEnv('DB_HOST', 'localhost'),
    port: parseInteger(getEnv('DB_PORT', '5432')),
    name: getEnv('DB_NAME', 'voltpilot'),
    user: getEnv('DB_USER', 'postgres'),
    password: getEnv('DB_PASSWORD', 'password'),
    poolMin: parseInteger(getEnv('DB_POOL_MIN', '2')),
    poolMax: parseInteger(getEnv('DB_POOL_MAX', '10')),
    ssl: parseBoolean(getEnv('DB_SSL'), false),
    logging: parseBoolean(getEnv('SQL_LOGGING'), false),
  },

  // ============================================
  // Security & Authentication
  // ============================================
  auth: {
    jwtSecret: getEnv('JWT_SECRET', 'your-super-secret-jwt-key-change-me-in-production', true),
    jwtAccessExpiry: getEnv('JWT_ACCESS_EXPIRY', '15m'),
    jwtRefreshExpiry: getEnv('JWT_REFRESH_EXPIRY', '7d'),
    encryptionKey: getEnv('ENCRYPTION_KEY', 'your-32-byte-encryption-key-here!!'),
    apiKeySalt: getEnv('API_KEY_SALT', 'your-api-key-salt-change-me'),
    bcryptRounds: parseInteger(getEnv('BCRYPT_ROUNDS', '10')),
    disabled: parseBoolean(getEnv('AUTH_DISABLED'), false), // DEV ONLY!
  },

  // ============================================
  // CORS & Frontend
  // ============================================
  cors: {
    origins: getEnv('FRONTEND_ORIGIN', 'http://localhost:5173').split(',').map(o => o.trim()),
    credentials: true,
  },

  // ============================================
  // OCPP Configuration
  // ============================================
  ocpp: {
    pathPrefix: getEnv('OCPP_PATH_PREFIX', '/ocpp'),
    heartbeatInterval: parseInteger(getEnv('OCPP_HEARTBEAT_INTERVAL', '300')),
    connectionTimeout: parseInteger(getEnv('OCPP_CONNECTION_TIMEOUT', '60')),
    ocpp201Enabled: parseBoolean(getEnv('OCPP_2_0_1_ENABLED'), true),
    maxConnections: parseInteger(getEnv('OCPP_MAX_CONNECTIONS', '1000')),
  },

  // ============================================
  // Rate Limiting
  // ============================================
  rateLimit: {
    enabled: parseBoolean(getEnv('RATE_LIMIT_ENABLED'), true),
    windowMs: parseInteger(getEnv('RATE_LIMIT_WINDOW_MS', '60000')),
    maxRequests: parseInteger(getEnv('RATE_LIMIT_MAX_REQUESTS', '100')),
    apiKeyMax: parseInteger(getEnv('RATE_LIMIT_API_KEY_MAX', '1000')),
  },

  // ============================================
  // Logging
  // ============================================
  logging: {
    level: getEnv('LOG_LEVEL', 'info'),
    format: getEnv('LOG_FORMAT', 'json'), // 'json' or 'pretty'
    // PII fields to redact in logs
    redactFields: ['password', 'token', 'authorization', 'apiKey', 'secret'],
  },

  // ============================================
  // Features
  // ============================================
  features: {
    auditLog: parseBoolean(getEnv('AUDIT_LOG_ENABLED'), true),
    webhooks: parseBoolean(getEnv('WEBHOOKS_ENABLED'), true),
    ocpi: parseBoolean(getEnv('OCPI_ENABLED'), false),
    metrics: parseBoolean(getEnv('METRICS_ENABLED'), true),
    jobs: parseBoolean(getEnv('JOBS_ENABLED'), true),
    seedDemoData: parseBoolean(getEnv('SEED_DEMO_DATA'), false),
  },

  // ============================================
  // External Services
  // ============================================
  sentry: {
    dsn: getEnv('SENTRY_DSN'),
    environment: getEnv('NODE_ENV', 'development'),
    enabled: !!getEnv('SENTRY_DSN'),
  },

  // ============================================
  // Webhooks
  // ============================================
  webhooks: {
    retryAttempts: parseInteger(getEnv('WEBHOOK_RETRY_ATTEMPTS', '3')),
    timeout: parseInteger(getEnv('WEBHOOK_TIMEOUT_MS', '5000')),
  },

  // ============================================
  // OCPI
  // ============================================
  ocpi: {
    version: getEnv('OCPI_VERSION', '2.2'),
    token: getEnv('OCPI_TOKEN'),
    endpoint: getEnv('OCPI_ENDPOINT'),
  },

  // ============================================
  // Email & Notifications
  // ============================================
  email: {
    smtp: {
      host: getEnv('SMTP_HOST', 'smtp.gmail.com'),
      port: parseInteger(getEnv('SMTP_PORT', '587')),
      secure: parseBoolean(getEnv('SMTP_SECURE'), false),
      user: getEnv('SMTP_USER'),
      password: getEnv('SMTP_PASSWORD'),
    },
    from: getEnv('ALERT_EMAIL_FROM', 'noreply@voltpilot.com'),
    alertsTo: getEnv('ALERT_EMAIL_TO'),
  },

  // ============================================
  // Storage
  // ============================================
  storage: {
    firmwarePath: getEnv('FIRMWARE_STORAGE_PATH', './storage/firmware'),
    diagnosticsPath: getEnv('DIAGNOSTICS_STORAGE_PATH', './storage/diagnostics'),
  },

  // ============================================
  // Background Jobs
  // ============================================
  jobs: {
    concurrency: parseInteger(getEnv('JOB_CONCURRENCY', '5')),
  },

  // ============================================
  // Production Optimizations
  // ============================================
  optimization: {
    compression: parseBoolean(getEnv('COMPRESSION_ENABLED'), true),
    trustProxy: parseBoolean(getEnv('TRUST_PROXY'), true),
    helmet: parseBoolean(getEnv('HELMET_ENABLED'), true),
  },

  // ============================================
  // Multi-tenancy
  // ============================================
  tenancy: {
    defaultTenantId: getEnv('DEFAULT_TENANT_ID'),
    strictIsolation: parseBoolean(getEnv('STRICT_TENANT_ISOLATION'), true),
  },
};

/**
 * Validate configuration on startup
 */
function validateConfig() {
  const errors = [];

  // Validate JWT secret in production
  if (config.server.isProduction && config.auth.jwtSecret.includes('change-me')) {
    errors.push('JWT_SECRET must be changed in production');
  }

  // Validate encryption key length
  if (config.auth.encryptionKey.length < 32) {
    errors.push('ENCRYPTION_KEY must be at least 32 characters');
  }

  // Validate database connection
  if (!config.database.host || !config.database.name) {
    errors.push('Database configuration is incomplete');
  }

  if (errors.length > 0) {
    console.error('❌ Configuration validation failed:');
    errors.forEach(err => console.error(`  - ${err}`));
    if (config.server.isProduction) {
      throw new Error('Invalid production configuration');
    } else {
      console.warn('⚠️  Running with invalid configuration (development mode)');
    }
  }
}

// Run validation on load
validateConfig();

// Log configuration summary (redacted)
if (config.server.isDevelopment) {
  console.log('📋 Configuration loaded:');
  console.log(`  Environment: ${config.server.env}`);
  console.log(`  Port: ${config.server.port}`);
  console.log(`  Database: ${config.database.host}:${config.database.port}/${config.database.name}`);
  console.log(`  OCPP 2.0.1: ${config.ocpp.ocpp201Enabled ? 'Enabled' : 'Disabled'}`);
  console.log(`  Rate Limiting: ${config.rateLimit.enabled ? 'Enabled' : 'Disabled'}`);
  console.log(`  Audit Logging: ${config.features.auditLog ? 'Enabled' : 'Disabled'}`);
}

module.exports = config;


