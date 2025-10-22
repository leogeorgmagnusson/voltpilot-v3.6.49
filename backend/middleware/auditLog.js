/**
 * Audit Logging Middleware
 * 
 * Tracks all admin and sensitive actions for:
 * - Compliance (GDPR, SOC2, ISO 27001)
 * - Security monitoring
 * - Forensic analysis
 * - User activity tracking
 */

import { getRequestId } from './requestId.js';

/**
 * Audit log database schema (to be created via migration)
 * 
 * CREATE TABLE audit_logs (
 *   id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
 *   timestamp TIMESTAMP NOT NULL DEFAULT NOW(),
 *   request_id VARCHAR(100),
 *   actor_type VARCHAR(50) NOT NULL,  -- 'user', 'api_key', 'system'
 *   actor_id VARCHAR(100),             -- user ID, API key hash, or 'system'
 *   actor_email VARCHAR(255),
 *   action VARCHAR(100) NOT NULL,      -- 'create', 'update', 'delete', 'view'
 *   resource_type VARCHAR(100) NOT NULL, -- 'station', 'user', 'session', etc.
 *   resource_id VARCHAR(100),
 *   changes JSONB,                     -- Before/after values
 *   metadata JSONB,                    -- Additional context
 *   ip_address INET,
 *   user_agent TEXT,
 *   status VARCHAR(50) NOT NULL,       -- 'success', 'failure', 'partial'
 *   error_message TEXT,
 *   created_at TIMESTAMP DEFAULT NOW()
 * );
 */

/**
 * Audit event types
 */
export const AuditAction = {
  // Authentication
  LOGIN: 'auth.login',
  LOGOUT: 'auth.logout',
  LOGIN_FAILED: 'auth.login_failed',
  PASSWORD_RESET: 'auth.password_reset',
  PASSWORD_CHANGED: 'auth.password_changed',
  
  // User Management
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  USER_DELETED: 'user.deleted',
  USER_ROLE_CHANGED: 'user.role_changed',
  
  // Station Management
  STATION_CREATED: 'station.created',
  STATION_UPDATED: 'station.updated',
  STATION_DELETED: 'station.deleted',
  STATION_CONFIGURED: 'station.configured',
  
  // OCPP Commands (high-value)
  OCPP_REMOTE_START: 'ocpp.remote_start',
  OCPP_REMOTE_STOP: 'ocpp.remote_stop',
  OCPP_RESET: 'ocpp.reset',
  OCPP_UNLOCK: 'ocpp.unlock',
  OCPP_CHANGE_CONFIG: 'ocpp.change_configuration',
  OCPP_UPDATE_FIRMWARE: 'ocpp.update_firmware',
  
  // Session Management
  SESSION_STARTED: 'session.started',
  SESSION_STOPPED: 'session.stopped',
  SESSION_MODIFIED: 'session.modified',
  
  // Tariff & Pricing
  TARIFF_CREATED: 'tariff.created',
  TARIFF_UPDATED: 'tariff.updated',
  TARIFF_DELETED: 'tariff.deleted',
  
  // API Keys
  API_KEY_CREATED: 'api_key.created',
  API_KEY_REVOKED: 'api_key.revoked',
  
  // Webhooks
  WEBHOOK_CREATED: 'webhook.created',
  WEBHOOK_DELETED: 'webhook.deleted',
  
  // Data Export
  DATA_EXPORTED: 'data.exported',
  REPORT_GENERATED: 'report.generated',
};

/**
 * Resource types for audit logging
 */
export const ResourceType = {
  USER: 'user',
  STATION: 'station',
  SESSION: 'session',
  TARIFF: 'tariff',
  API_KEY: 'api_key',
  WEBHOOK: 'webhook',
  CONNECTOR: 'connector',
  SITE: 'site',
  CONFIGURATION: 'configuration',
};

/**
 * In-memory audit log storage (temporary - replace with database)
 * In production, this should write to PostgreSQL
 */
class AuditLogger {
  constructor(dbManager = null) {
    this.logs = []; // Temporary in-memory storage
    this.dbManager = dbManager;
    this.maxMemoryLogs = 1000; // Keep last 1000 logs in memory
  }
  
  /**
   * Log an audit event
   */
  async log(event) {
    const auditEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      ...event,
    };
    
    // Add to in-memory storage
    this.logs.push(auditEntry);
    
    // Trim if too many
    if (this.logs.length > this.maxMemoryLogs) {
      this.logs.shift();
    }
    
    // Write to database if available
    if (this.dbManager) {
      try {
        await this.dbManager.query(`
          INSERT INTO audit_logs (
            request_id, actor_type, actor_id, actor_email, action,
            resource_type, resource_id, changes, metadata, ip_address,
            user_agent, status, error_message
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        `, [
          event.requestId,
          event.actorType,
          event.actorId,
          event.actorEmail,
          event.action,
          event.resourceType,
          event.resourceId,
          JSON.stringify(event.changes || {}),
          JSON.stringify(event.metadata || {}),
          event.ipAddress,
          event.userAgent,
          event.status || 'success',
          event.errorMessage,
        ]);
      } catch (error) {
        console.error('Failed to write audit log to database:', error);
        // Don't throw - audit logging should never break the app
      }
    }
    
    // Log to console in structured format
    if (process.env.AUDIT_LOG_ENABLED !== 'false') {
      const emoji = event.status === 'failure' ? '❌' : '📝';
      console.log(`${emoji} AUDIT: ${event.action} by ${event.actorEmail || event.actorId} on ${event.resourceType}${event.resourceId ? '#' + event.resourceId : ''}`);
    }
    
    return auditEntry;
  }
  
  /**
   * Query audit logs
   */
  async query(filters = {}) {
    // In-memory query (for development)
    let results = [...this.logs];
    
    if (filters.actorId) {
      results = results.filter(log => log.actorId === filters.actorId);
    }
    
    if (filters.action) {
      results = results.filter(log => log.action === filters.action);
    }
    
    if (filters.resourceType) {
      results = results.filter(log => log.resourceType === filters.resourceType);
    }
    
    if (filters.startDate) {
      results = results.filter(log => new Date(log.timestamp) >= new Date(filters.startDate));
    }
    
    if (filters.endDate) {
      results = results.filter(log => new Date(log.timestamp) <= new Date(filters.endDate));
    }
    
    // Sort by timestamp descending
    results.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    // Limit results
    const limit = filters.limit || 100;
    return results.slice(0, limit);
  }
  
  /**
   * Get recent logs
   */
  async getRecent(limit = 50) {
    return this.logs.slice(-limit).reverse();
  }
}

// Singleton instance
export const auditLogger = new AuditLogger();

/**
 * Middleware to automatically log certain actions
 */
export function auditMiddleware(action, resourceType) {
  return async (req, res, next) => {
    // Store original end function
    const originalEnd = res.end;
    
    // Override end to capture response
    res.end = function(...args) {
      // Determine if request was successful
      const status = res.statusCode < 400 ? 'success' : 'failure';
      
      // Create audit log
      auditLogger.log({
        requestId: getRequestId(req),
        actorType: req.user ? 'user' : (req.headers['x-api-key'] ? 'api_key' : 'anonymous'),
        actorId: req.user?.id || req.headers['x-api-key'] || 'anonymous',
        actorEmail: req.user?.email,
        action,
        resourceType,
        resourceId: req.params.id || req.body?.id,
        changes: req.body,
        metadata: {
          method: req.method,
          path: req.path,
          query: req.query,
        },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        status,
        errorMessage: status === 'failure' ? res.statusMessage : null,
      }).catch(err => {
        console.error('Audit logging failed:', err);
      });
      
      // Call original end
      originalEnd.apply(res, args);
    };
    
    next();
  };
}

/**
 * Helper to manually log audit events
 */
export async function logAudit(req, action, resourceType, details = {}) {
  return auditLogger.log({
    requestId: getRequestId(req),
    actorType: req.user ? 'user' : (req.headers['x-api-key'] ? 'api_key' : 'system'),
    actorId: req.user?.id || req.headers['x-api-key'] || 'system',
    actorEmail: req.user?.email,
    action,
    resourceType,
    resourceId: details.resourceId,
    changes: details.changes,
    metadata: details.metadata || {},
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    status: details.status || 'success',
    errorMessage: details.errorMessage,
  });
}

/**
 * Initialize audit logger with database connection
 */
export function initAuditLogger(dbManager) {
  auditLogger.dbManager = dbManager;
  console.log('📝 Audit logger initialized with database connection');
}

export default {
  auditLogger,
  auditMiddleware,
  logAudit,
  initAuditLogger,
  AuditAction,
  ResourceType,
};

