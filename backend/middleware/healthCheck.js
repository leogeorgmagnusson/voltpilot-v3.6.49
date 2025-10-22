/**
 * Health Check Middleware
 * 
 * Provides health and readiness endpoints for:
 * - Kubernetes/Docker orchestration
 * - Load balancer health checks
 * - Monitoring systems
 * - Uptime tracking
 */

/**
 * Health check state
 */
let isShuttingDown = false;
let dbManager = null;

/**
 * Initialize health checks with dependencies
 */
export function initHealthChecks(dependencies = {}) {
  dbManager = dependencies.dbManager;
  console.log('🏥 Health checks initialized');
}

/**
 * Set shutdown state
 */
export function setShuttingDown(state = true) {
  isShuttingDown = state;
  console.log(`🔄 Shutdown state: ${state}`);
}

/**
 * Liveness probe - "Is the application running?"
 * Returns 200 if the process is alive, even if some dependencies are down
 * 
 * Used by: Kubernetes liveness probes, Docker healthchecks
 * 
 * @route GET /healthz
 */
export async function healthzHandler(req, res) {
  // If shutting down, return 503
  if (isShuttingDown) {
    return res.status(503).json({
      status: 'shutting_down',
      message: 'Application is shutting down',
      timestamp: new Date().toISOString(),
    });
  }
  
  // Basic health check - just verify the process is responding
  res.status(200).json({
    status: 'ok',
    message: 'Application is running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
  });
}

/**
 * Readiness probe - "Is the application ready to serve traffic?"
 * Returns 200 only if all critical dependencies are healthy
 * 
 * Used by: Kubernetes readiness probes, Load balancers
 * 
 * @route GET /readyz
 */
export async function readyzHandler(req, res) {
  // If shutting down, return 503
  if (isShuttingDown) {
    return res.status(503).json({
      status: 'not_ready',
      message: 'Application is shutting down',
      checks: {},
      timestamp: new Date().toISOString(),
    });
  }
  
  const checks = {
    database: { status: 'unknown', message: '' },
    memory: { status: 'unknown', message: '' },
    uptime: { status: 'unknown', message: '' },
  };
  
  let allHealthy = true;
  
  // Check 1: Database connection
  if (dbManager) {
    try {
      const result = await dbManager.query('SELECT 1 as health_check');
      if (result && result.rows && result.rows.length > 0) {
        checks.database = {
          status: 'healthy',
          message: 'Database connection is healthy',
          responseTime: 'fast',
        };
      } else {
        checks.database = {
          status: 'unhealthy',
          message: 'Database query returned unexpected result',
        };
        allHealthy = false;
      }
    } catch (error) {
      checks.database = {
        status: 'unhealthy',
        message: `Database connection failed: ${error.message}`,
        error: error.code || 'UNKNOWN',
      };
      allHealthy = false;
    }
  } else {
    checks.database = {
      status: 'not_configured',
      message: 'Database manager not initialized',
    };
    // Don't fail if DB is not configured (might be intentional)
  }
  
  // Check 2: Memory usage
  const memUsage = process.memoryUsage();
  const memUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
  const memTotalMB = Math.round(memUsage.heapTotal / 1024 / 1024);
  const memPercent = Math.round((memUsedMB / memTotalMB) * 100);
  
  if (memPercent < 90) {
    checks.memory = {
      status: 'healthy',
      message: `Memory usage is ${memPercent}%`,
      used: `${memUsedMB} MB`,
      total: `${memTotalMB} MB`,
    };
  } else {
    checks.memory = {
      status: 'warning',
      message: `High memory usage: ${memPercent}%`,
      used: `${memUsedMB} MB`,
      total: `${memTotalMB} MB`,
    };
    // Don't fail on memory warning, just alert
  }
  
  // Check 3: Uptime
  const uptimeSeconds = process.uptime();
  const uptimeMinutes = Math.round(uptimeSeconds / 60);
  
  checks.uptime = {
    status: 'healthy',
    message: `Running for ${uptimeMinutes} minutes`,
    seconds: Math.round(uptimeSeconds),
  };
  
  // Determine overall status
  const status = allHealthy ? 'ready' : 'not_ready';
  const statusCode = allHealthy ? 200 : 503;
  
  res.status(statusCode).json({
    status,
    message: allHealthy ? 'All systems ready' : 'Some systems are unhealthy',
    checks,
    timestamp: new Date().toISOString(),
    uptime: uptimeSeconds,
  });
}

/**
 * Detailed status endpoint for monitoring
 * Returns comprehensive system information
 * 
 * @route GET /status
 */
export async function statusHandler(req, res) {
  const memUsage = process.memoryUsage();
  
  const status = {
    application: {
      name: 'VoltPilot CSMS',
      version: process.env.npm_package_version || '3.6.49',
      environment: process.env.NODE_ENV || 'development',
      nodeVersion: process.version,
    },
    uptime: {
      process: process.uptime(),
      system: require('os').uptime(),
    },
    memory: {
      heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)} MB`,
      heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)} MB`,
      external: `${Math.round(memUsage.external / 1024 / 1024)} MB`,
      rss: `${Math.round(memUsage.rss / 1024 / 1024)} MB`,
    },
    cpu: {
      usage: process.cpuUsage(),
      loadAverage: require('os').loadavg(),
    },
    system: {
      platform: process.platform,
      arch: process.arch,
      cpus: require('os').cpus().length,
      hostname: require('os').hostname(),
      freemem: `${Math.round(require('os').freemem() / 1024 / 1024)} MB`,
      totalmem: `${Math.round(require('os').totalmem() / 1024 / 1024)} MB`,
    },
    timestamp: new Date().toISOString(),
  };
  
  // Add database info if available
  if (dbManager) {
    try {
      const result = await dbManager.query(`
        SELECT 
          (SELECT count(*) FROM chargers) as total_chargers,
          (SELECT count(*) FROM transactions WHERE status = 'Active') as active_sessions,
          (SELECT count(*) FROM audit_logs WHERE timestamp > NOW() - INTERVAL '1 hour') as recent_audit_logs
      `);
      
      if (result.rows && result.rows.length > 0) {
        status.database = {
          status: 'connected',
          statistics: result.rows[0],
        };
      }
    } catch (error) {
      status.database = {
        status: 'error',
        message: error.message,
      };
    }
  }
  
  res.json(status);
}

/**
 * Simple ping endpoint
 * 
 * @route GET /ping
 */
export function pingHandler(req, res) {
  res.status(200).json({
    pong: true,
    timestamp: new Date().toISOString(),
  });
}

export default {
  initHealthChecks,
  setShuttingDown,
  healthzHandler,
  readyzHandler,
  statusHandler,
  pingHandler,
};

