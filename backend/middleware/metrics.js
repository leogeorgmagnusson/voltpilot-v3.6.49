/**
 * Prometheus Metrics
 * 
 * Exposes application metrics for monitoring:
 * - HTTP request metrics (count, duration, errors)
 * - Database metrics (queries, connections, errors)
 * - OCPP metrics (connections, messages, sessions)
 * - System metrics (memory, CPU)
 * - Business metrics (active sessions, power, revenue)
 */

import promClient from 'prom-client';
import config from '../config/index.mjs';

// Enable default metrics (memory, CPU, etc.)
const register = new promClient.Registry();

// Add default labels to all metrics
register.setDefaultLabels({
  app: 'voltpilot-csms',
  environment: config.server.env,
});

// Collect default metrics (CPU, memory, GC, etc.)
promClient.collectDefaultMetrics({ 
  register,
  prefix: 'voltpilot_',
});

// ============================================
// HTTP Metrics
// ============================================

/**
 * HTTP request duration histogram
 */
export const httpRequestDuration = new promClient.Histogram({
  name: 'voltpilot_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.001, 0.01, 0.1, 0.5, 1, 2, 5, 10], // 1ms to 10s
  registers: [register],
});

/**
 * HTTP request counter
 */
export const httpRequestTotal = new promClient.Counter({
  name: 'voltpilot_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

/**
 * HTTP errors counter
 */
export const httpErrorsTotal = new promClient.Counter({
  name: 'voltpilot_http_errors_total',
  help: 'Total number of HTTP errors',
  labelNames: ['method', 'route', 'status_code', 'error_type'],
  registers: [register],
});

/**
 * Active HTTP requests gauge
 */
export const httpRequestsActive = new promClient.Gauge({
  name: 'voltpilot_http_requests_active',
  help: 'Number of active HTTP requests',
  registers: [register],
});

// ============================================
// Database Metrics
// ============================================

/**
 * Database query duration histogram
 */
export const dbQueryDuration = new promClient.Histogram({
  name: 'voltpilot_db_query_duration_seconds',
  help: 'Duration of database queries in seconds',
  labelNames: ['operation', 'table'],
  buckets: [0.001, 0.01, 0.05, 0.1, 0.5, 1, 2, 5],
  registers: [register],
});

/**
 * Database queries counter
 */
export const dbQueriesTotal = new promClient.Counter({
  name: 'voltpilot_db_queries_total',
  help: 'Total number of database queries',
  labelNames: ['operation', 'table', 'status'],
  registers: [register],
});

/**
 * Database connections gauge
 */
export const dbConnectionsActive = new promClient.Gauge({
  name: 'voltpilot_db_connections_active',
  help: 'Number of active database connections',
  registers: [register],
});

/**
 * Database errors counter
 */
export const dbErrorsTotal = new promClient.Counter({
  name: 'voltpilot_db_errors_total',
  help: 'Total number of database errors',
  labelNames: ['operation', 'error_code'],
  registers: [register],
});

// ============================================
// OCPP Metrics
// ============================================

/**
 * OCPP WebSocket connections gauge
 */
export const ocppConnectionsActive = new promClient.Gauge({
  name: 'voltpilot_ocpp_connections_active',
  help: 'Number of active OCPP WebSocket connections',
  registers: [register],
});

/**
 * OCPP messages counter
 */
export const ocppMessagesTotal = new promClient.Counter({
  name: 'voltpilot_ocpp_messages_total',
  help: 'Total number of OCPP messages',
  labelNames: ['direction', 'action', 'protocol'],
  registers: [register],
});

/**
 * OCPP message duration histogram
 */
export const ocppMessageDuration = new promClient.Histogram({
  name: 'voltpilot_ocpp_message_duration_seconds',
  help: 'Duration of OCPP message processing in seconds',
  labelNames: ['action', 'protocol'],
  buckets: [0.001, 0.01, 0.05, 0.1, 0.5, 1, 2],
  registers: [register],
});

/**
 * OCPP errors counter
 */
export const ocppErrorsTotal = new promClient.Counter({
  name: 'voltpilot_ocpp_errors_total',
  help: 'Total number of OCPP errors',
  labelNames: ['action', 'error_code'],
  registers: [register],
});

// ============================================
// Business Metrics
// ============================================

/**
 * Active charging sessions gauge
 */
export const sessionsActive = new promClient.Gauge({
  name: 'voltpilot_sessions_active',
  help: 'Number of active charging sessions',
  registers: [register],
});

/**
 * Total sessions counter
 */
export const sessionsTotal = new promClient.Counter({
  name: 'voltpilot_sessions_total',
  help: 'Total number of charging sessions',
  labelNames: ['status', 'reason'],
  registers: [register],
});

/**
 * Current power gauge (kW)
 */
export const powerCurrent = new promClient.Gauge({
  name: 'voltpilot_power_current_kw',
  help: 'Current power consumption in kW',
  registers: [register],
});

/**
 * Energy delivered counter (kWh)
 */
export const energyDelivered = new promClient.Counter({
  name: 'voltpilot_energy_delivered_kwh',
  help: 'Total energy delivered in kWh',
  registers: [register],
});

/**
 * Revenue counter
 */
export const revenueTotal = new promClient.Counter({
  name: 'voltpilot_revenue_total',
  help: 'Total revenue generated',
  labelNames: ['currency'],
  registers: [register],
});

/**
 * Available connectors gauge
 */
export const connectorsAvailable = new promClient.Gauge({
  name: 'voltpilot_connectors_available',
  help: 'Number of available connectors',
  registers: [register],
});

/**
 * Total connectors gauge
 */
export const connectorsTotal = new promClient.Gauge({
  name: 'voltpilot_connectors_total',
  help: 'Total number of connectors',
  registers: [register],
});

// ============================================
// Middleware
// ============================================

/**
 * Metrics middleware for HTTP requests
 */
export function metricsMiddleware(req, res, next) {
  if (!config.features.metrics) {
    return next();
  }
  
  // Skip metrics endpoint itself
  if (req.path === '/metrics') {
    return next();
  }
  
  const startTime = Date.now();
  httpRequestsActive.inc();
  
  // Track request completion
  res.on('finish', () => {
    const duration = (Date.now() - startTime) / 1000; // Convert to seconds
    const route = req.route?.path || req.path;
    const method = req.method;
    const statusCode = res.statusCode;
    
    // Update metrics
    httpRequestDuration.observe(
      { method, route, status_code: statusCode },
      duration
    );
    
    httpRequestTotal.inc({
      method,
      route,
      status_code: statusCode,
    });
    
    // Track errors
    if (statusCode >= 400) {
      httpErrorsTotal.inc({
        method,
        route,
        status_code: statusCode,
        error_type: statusCode >= 500 ? 'server_error' : 'client_error',
      });
    }
    
    httpRequestsActive.dec();
  });
  
  next();
}

/**
 * Metrics endpoint handler
 * 
 * @route GET /metrics
 */
export async function metricsHandler(req, res) {
  try {
    res.set('Content-Type', register.contentType);
    const metrics = await register.metrics();
    res.end(metrics);
  } catch (error) {
    console.error('Error generating metrics:', error);
    res.status(500).end('Error generating metrics');
  }
}

/**
 * Update business metrics from database
 * Should be called periodically (e.g., every 30 seconds)
 */
export async function updateBusinessMetrics(dbManager) {
  if (!config.features.metrics || !dbManager) {
    return;
  }
  
  try {
    // Get current statistics
    const stats = await dbManager.query(`
      SELECT 
        COUNT(*) FILTER (WHERE status = 'Active' AND end_time IS NULL) as active_sessions,
        COUNT(*) as total_sessions,
        COALESCE(SUM(power) FILTER (WHERE status = 'Active'), 0) as current_power,
        (SELECT COUNT(*) FROM chargers) as total_chargers
      FROM transactions
    `);
    
    if (stats.rows && stats.rows.length > 0) {
      const data = stats.rows[0];
      
      sessionsActive.set(parseInt(data.active_sessions) || 0);
      powerCurrent.set(parseFloat(data.current_power) || 0);
      connectorsTotal.set(parseInt(data.total_chargers) || 0);
      connectorsAvailable.set(
        (parseInt(data.total_chargers) || 0) - (parseInt(data.active_sessions) || 0)
      );
    }
  } catch (error) {
    console.error('Error updating business metrics:', error);
  }
}

/**
 * Initialize metrics collection
 */
export function initMetrics(dbManager) {
  if (!config.features.metrics) {
    console.log('📊 Metrics collection disabled');
    return;
  }
  
  console.log('📊 Metrics collection initialized');
  
  // Update business metrics every 30 seconds
  setInterval(() => {
    updateBusinessMetrics(dbManager).catch(error => {
      console.error('Error in metrics update interval:', error);
    });
  }, 30000);
  
  // Initial update
  updateBusinessMetrics(dbManager).catch(error => {
    console.error('Error in initial metrics update:', error);
  });
}

export default {
  register,
  metricsMiddleware,
  metricsHandler,
  initMetrics,
  updateBusinessMetrics,
  // Export all metrics for direct access
  httpRequestDuration,
  httpRequestTotal,
  httpErrorsTotal,
  httpRequestsActive,
  dbQueryDuration,
  dbQueriesTotal,
  dbConnectionsActive,
  dbErrorsTotal,
  ocppConnectionsActive,
  ocppMessagesTotal,
  ocppMessageDuration,
  ocppErrorsTotal,
  sessionsActive,
  sessionsTotal,
  powerCurrent,
  energyDelivered,
  revenueTotal,
  connectorsAvailable,
  connectorsTotal,
};

