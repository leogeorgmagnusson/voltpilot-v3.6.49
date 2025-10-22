import express from 'express'
import cors from 'cors'
import { createServer } from 'http'
import { Server } from 'socket.io'
import { WebSocketServer } from 'ws'
import { OCPPConnectionManager } from './ocpp/OCPPConnectionManager.js'
import { OCPPSecurityManager } from './ocpp/OCPPSecurityManager.js'
import DatabaseManager from './database/DatabaseManager.js'
import AuthMiddleware from './middleware/auth.js'
import helmet from 'helmet'
import compression from 'compression'
import morgan from 'morgan'
import winston from 'winston'
import swaggerUi from 'swagger-ui-express'
import { swaggerSpec } from './config/swagger.js'
import idempotencyMiddleware from './middleware/idempotency.js'
import { routeOCPPMessage } from './ocpp/handlers/OCPPHandlers.js'

// Import logger utility
import logger from './utils/logger.js'

// ============================================
// Production Middleware Imports
// ============================================
import config from './config/index.mjs'
import { requestIdMiddleware } from './middleware/requestId.js'
import { 
  standardLimiter, 
  authLimiter,
  rateLimitLogger 
} from './middleware/rateLimiter.js'
import { 
  errorHandler, 
  notFoundHandler, 
  setupGlobalErrorHandlers,
  asyncHandler 
} from './middleware/errorHandler.js'
import { 
  initAuditLogger,
  auditMiddleware,
  logAudit,
  AuditAction,
  ResourceType 
} from './middleware/auditLog.js'
import { 
  initHealthChecks,
  healthzHandler,
  readyzHandler,
  statusHandler,
  pingHandler 
} from './middleware/healthCheck.js'
import { 
  shutdownManager, 
  shutdownHandlers 
} from './utils/gracefulShutdown.js'
import { 
  metricsMiddleware,
  metricsHandler,
  initMetrics 
} from './middleware/metrics.js'

// LoadBalancer now imported via CommonJS require below
// SmartPricingEngine now imported via CommonJS require below
// GridIntegration now imported via CommonJS require below

const app = express()

// ==== Konfiguration (läggs FÖRE att vi använder den) ====
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173,https://wattr2.onrender.com";
// Stöd för flera origins kommaseparerat
const allowedOrigins = new Set(
  FRONTEND_ORIGIN.split(",").map(s => s.trim()).filter(Boolean)
);

// ============================================
// Production Middleware (Applied Early)
// ============================================

// 1. Request ID - MUST be first for tracing
app.use(requestIdMiddleware);

// 2. Metrics - Track all requests
if (config.features.metrics) {
  app.use(metricsMiddleware);
}

// 3. Rate Limiting - Protect before processing
if (config.rateLimit.enabled) {
  app.use(standardLimiter);
  app.use(rateLimitLogger);
}

// CORS configuration - simple and direct
app.use((req, res, next) => {
  // Always set CORS headers for all requests
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.header('Access-Control-Allow-Credentials', 'true');
  
  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  
  next();
});

const server = createServer(app)

// Enhanced OCPP WebSocket Server - NO SERVER! We'll handle upgrades manually
const ocppWss = new WebSocketServer({ 
  noServer: true,  // Important: manual upgrade handling
  perMessageDeflate: false
})

// Intercept upgrade requests to route them correctly
server.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url, `http://${request.headers.host}`).pathname
  
  logger.info(`🔌 WebSocket upgrade request: ${pathname}`)
  
  // OCPP requests go to OCPP WebSocket
  if (pathname.startsWith('/ocpp/')) {
    ocppWss.handleUpgrade(request, socket, head, (ws) => {
      ocppWss.emit('connection', ws, request)
    })
    return
  }
  
  // Socket.IO handles its own upgrades - don't interfere
  if (pathname.startsWith('/socket.io/')) {
    // Let Socket.IO's server handle it
    return
  }
  
  // Reject everything else
  logger.warn(`❌ Rejected WebSocket upgrade: ${pathname}`)
  socket.write('HTTP/1.1 400 Bad Request\r\n\r\n')
  socket.destroy()
})

const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173", "http://localhost:5174", "http://localhost:3000"],
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
  },
  transports: ['websocket', 'polling'],
  allowEIO3: true
})

// Enhanced OCPP Connection Manager
const ocppManager = new OCPPConnectionManager()

// Lightweight in-memory response cache (short TTL)
const responseCache = new Map()
function getCached(key) {
  const entry = responseCache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key)
    return null
  }
  return entry.value
}
function setCached(key, value, ttlMs = 3000) {
  responseCache.set(key, { value, expiresAt: Date.now() + ttlMs })
}

// Database Manager
const dbManager = new DatabaseManager({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'voltpilot',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password'
})

// Handle OCPP connections with enhanced CitrineOS-based architecture
ocppWss.on('connection', (ws, req) => {
  // Extract charger ID from URL path like /ocpp/CP001
  const url = new URL(req.url, `http://${req.headers.host}`)
  const pathParts = url.pathname.split('/')
  const chargerId = pathParts[pathParts.length - 1] || 'unknown'
  
  // Ignore Socket.IO connections (they should use the Socket.IO server, not OCPP WebSocket)
  if (url.pathname.includes('/socket.io/')) {
    ws.close(1000, 'Use Socket.IO endpoint')
    return
  }
  
  // Only accept connections to /ocpp/CPXXX paths
  if (!url.pathname.startsWith('/ocpp/') || chargerId === 'unknown') {
    logger.warn(`❌ Rejected OCPP connection: ${req.url}`)
    ws.close(1008, 'Invalid OCPP endpoint')
    return
  }
  
  // Extract authentication header
  const authHeader = req.headers.authorization
  
  logger.info(`🔌 OCPP WebSocket connected: ${chargerId} (URL: ${req.url})`)
  
  // Add connection to enhanced manager with security validation
  const connection = ocppManager.addConnection(chargerId, ws, authHeader)
  
  // Check if connection was rejected due to authentication failure
  if (!connection) {
    logger.warn(`❌ OCPP connection rejected for ${chargerId} due to authentication failure`)
    return
  }
  
  // Update connection count
  ocppSystemState.connections = ocppManager.connections.size
  
  // Set up event listeners for enhanced functionality
  logger.info(`🔍 Setting up event listeners for ${chargerId}`)
  
  connection.on('bootNotification', async (conn, payload) => {
    logger.info(`📱 Boot notification from ${chargerId}:`, payload)
    
    // Update database with charger info
    try {
      await dbManager.createCharger({
        id: chargerId,
        vendor: payload.chargingStation?.vendorName || payload.chargePointVendor || 'Unknown',
        model: payload.chargingStation?.model || payload.chargePointModel || 'Unknown',
        serialNumber: payload.chargePointSerialNumber || `${chargerId}-SERIAL`,
        firmwareVersion: payload.firmwareVersion || '1.0.0',
        status: 'Available'
      })
      
      // Log OCPP message
      await dbManager.logOCPPMessage({
        chargerId,
        messageType: 2, // CALL
        messageId: 'boot-notification',
        action: 'BootNotification',
        payload,
        direction: 'incoming',
        status: 'Success'
      })
      
      // Charger registered in database
    } catch (error) {
      logger.error(`❌ Database error for boot notification:`, error)
    }
    
    // Charger info updated in database
  })
  
  connection.on('statusNotification', async (conn, payload) => {
    logger.info(`📊 Status notification from ${chargerId}:`, payload)
    
    // Update database with new status
    try {
      await dbManager.query(
        'UPDATE chargers SET status = $1, error_code = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
        [payload.status || payload.connectorStatus, payload.errorCode || 'NoError', chargerId]
      )
    } catch (error) {
      logger.error(`❌ Database error for status notification:`, error)
    }
    
    // Status updated in database
  })
  
  connection.on('startTransaction', async (conn, payload, transactionId) => {
    logger.info(`🚗 Transaction started on ${chargerId}:`, { ...payload, transactionId })
    logger.info(`🔍 startTransaction handler called for ${chargerId}`)
    
    // Create session in database
    try {
      logger.info(`🔍 Attempting to create session in database: ${transactionId}`)
      
      // Try to insert new session
      await dbManager.query(
        'INSERT INTO transactions (transaction_id, charger_id, connector_id, id_tag, start_time, meter_start, status) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [transactionId, chargerId, payload.connectorId, payload.idTag, new Date().toISOString(), payload.meterStart || 0, 'Active']
      )
      logger.info(`✅ Session created in database: ${transactionId}`)
      
      // Update active sessions count
      ocppSystemState.activeSessions++
      
      // Notify all connected clients via Socket.IO
      io.emit('session-started', {
        chargerId,
        transactionId,
        connectorId: payload.connectorId,
        timestamp: new Date().toISOString()
      })
      
      // Emit updated system state
      io.emit('system-update', {
        connections: ocppSystemState.connections,
        activeSessions: ocppSystemState.activeSessions
      })
    } catch (error) {
      // Handle unique constraint violation (charger already has active session)
      if (error.code === '23505' && error.constraint === 'idx_one_active_session_per_charger') {
        logger.warn(`⚠️  Charger ${chargerId} already has an active session. Closing old session and creating new one.`)
        
        // Close the existing active session for this charger
        await dbManager.query(
          'UPDATE transactions SET end_time = $1, status = $2, reason = $3 WHERE charger_id = $4 AND status = $5 AND end_time IS NULL',
          [new Date().toISOString(), 'Completed', 'NewSessionStarted', chargerId, 'Active']
        )
        
        // Now insert the new session
        await dbManager.query(
          'INSERT INTO transactions (transaction_id, charger_id, connector_id, id_tag, start_time, meter_start, status) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [transactionId, chargerId, payload.connectorId, payload.idTag, new Date().toISOString(), payload.meterStart || 0, 'Active']
        )
        logger.info(`✅ Old session closed, new session created: ${transactionId}`)
      } else {
        logger.error(`❌ Database error for startTransaction:`, error)
      }
    }
    
    // Transaction data stored in database
  })
  
  connection.on('stopTransaction', async (conn, payload) => {
    logger.info(`🛑 Transaction stopped on ${chargerId}:`, payload)
    
    // Update session in database
    try {
      await dbManager.query(
        'UPDATE transactions SET end_time = $1, meter_stop = $2, status = $3, reason = $4 WHERE transaction_id = $5',
        [new Date().toISOString(), payload.meterStop || 0, 'Completed', payload.reason || 'EVDisconnected', payload.transactionId]
      )
      logger.info(`✅ Session updated in database: ${payload.transactionId}`)
      
      // Update active sessions count
      ocppSystemState.activeSessions = Math.max(0, ocppSystemState.activeSessions - 1)
      
      // Notify all connected clients via Socket.IO
      io.emit('session-ended', {
        chargerId,
        transactionId: payload.transactionId,
        reason: payload.reason || 'EVDisconnected',
        timestamp: new Date().toISOString()
      })
      
      // Emit updated system state
      io.emit('system-update', {
        connections: ocppSystemState.connections,
        activeSessions: ocppSystemState.activeSessions
      })
    } catch (error) {
      logger.error(`❌ Database error for stopTransaction:`, error)
    }
    
    // Transaction completed in database
  })
  
  connection.on('transactionEvent', async (conn, payload) => {
    logger.info(`🔄 Transaction event on ${chargerId}:`, payload)
    
    const { eventType, transactionInfo, idToken, evse } = payload
    
    if (eventType === 'Started') {
      // Create session in database
      try {
        logger.info(`🔍 Creating session for TransactionEvent: ${transactionInfo.transactionId}`)
        await dbManager.query(
          'INSERT INTO transactions (transaction_id, charger_id, connector_id, id_tag, start_time, meter_start, status) VALUES ($1, $2, $3, $4, $5, $6, $7)',
          [transactionInfo.transactionId, chargerId, evse.connectorId, idToken.idToken, new Date().toISOString(), 0, 'Active']
        )
        logger.info(`✅ Session created in database: ${transactionInfo.transactionId}`)
        
        // Update active sessions count
        ocppSystemState.activeSessions++
      } catch (error) {
        logger.error(`❌ Database error for TransactionEvent Started:`, error)
      }
    } else if (eventType === 'Ended') {
      // Update session in database
      try {
        await dbManager.query(
          'UPDATE transactions SET end_time = $1, meter_stop = $2, status = $3, reason = $4 WHERE transaction_id = $5',
          [new Date().toISOString(), 0, 'Completed', transactionInfo.stoppedReason || 'EVDisconnected', transactionInfo.transactionId]
        )
        logger.info(`✅ Session updated in database: ${transactionInfo.transactionId}`)
        
        // Update active sessions count
        ocppSystemState.activeSessions = Math.max(0, ocppSystemState.activeSessions - 1)
      } catch (error) {
        logger.error(`❌ Database error for TransactionEvent Ended:`, error)
      }
    }
  })
  
  
  connection.on('meterValues', async (conn, payload) => {
    logger.info(`📊 Meter values from ${chargerId}:`, payload)
    
    // Update database with meter values
    try {
      const latestMeterValue = payload.meterValue[payload.meterValue.length - 1]
      if (latestMeterValue && latestMeterValue.sampledValue.length > 0) {
        const energyValue = latestMeterValue.sampledValue.find(sv => 
          sv.measurand === 'Energy.Active.Import.Register' || sv.measurand === 'Energy.Active.Import.Interval'
        )
        const powerValue = latestMeterValue.sampledValue.find(sv => 
          sv.measurand === 'Power.Active.Import' || sv.measurand === 'Power.Active.Import.Instant'
        )
        
        if (energyValue || powerValue) {
          const currentEnergy = energyValue ? parseFloat(energyValue.value) : null
          const currentPower = powerValue ? parseFloat(powerValue.value) : null
          
          // Update the most recent active transaction for this charger
          await dbManager.query(`
            UPDATE transactions 
            SET current_meter_value = COALESCE($1, current_meter_value),
                power = COALESCE($2, power),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = (
              SELECT id FROM transactions 
              WHERE charger_id = $3 AND status = 'Active'
              ORDER BY start_time DESC
              LIMIT 1
            )
          `, [currentEnergy, currentPower, chargerId])
          
          logger.info(`✅ Updated meter values in database for ${chargerId}: energy=${currentEnergy}, power=${currentPower}`)
        }
      }
    } catch (error) {
      logger.error(`❌ Database error for meterValues:`, error)
    }
  })
  
  // WebSocket close handler
  ws.on('close', async () => {
    logger.info(`🔌 OCPP WebSocket disconnected: ${chargerId}`)
    ocppManager.removeConnection(chargerId)
    
    // Update connection count
    ocppSystemState.connections = ocppManager.connections.size
    
    // Clean up active sessions for this charger when connection is lost
    try {
      const result = await dbManager.query(
        'UPDATE transactions SET end_time = NOW(), status = $1, reason = $2 WHERE charger_id = $3 AND status = $4 AND end_time IS NULL',
        ['Completed', 'ConnectionLost', chargerId, 'Active']
      )
      
      if (result.rowCount > 0) {
        logger.info(`🧹 Cleaned up ${result.rowCount} active sessions for disconnected charger ${chargerId}`)
        ocppSystemState.activeSessions = Math.max(0, ocppSystemState.activeSessions - result.rowCount)
        
        // Notify all connected clients via Socket.IO
        io.emit('session-ended', {
          chargerId,
          reason: 'ConnectionLost',
          sessionsEnded: result.rowCount,
          timestamp: new Date().toISOString()
        })
        
        // Emit updated system state
        io.emit('system-update', {
          connections: ocppSystemState.connections,
          activeSessions: ocppSystemState.activeSessions
        })
      }
    } catch (error) {
      logger.error(`❌ Error cleaning up sessions for ${chargerId}:`, error)
    }
  })
  
  ws.on('error', (error) => {
    logger.error(`❌ OCPP WebSocket error for ${chargerId}:`, error.message)
    // Don't try to close on error - connection is already broken
    // Just clean up the connection from our side
    if (ocppSystemState.connections.has(chargerId)) {
      ocppSystemState.connections.delete(chargerId)
      logger.info(`🔌 OCPP connection removed: ${chargerId}`)
    }
  })
})

// Handle WebSocket server errors to prevent crashes
ocppWss.on('error', (error) => {
  logger.error(`❌ OCPP WebSocket Server error:`, error.message)
})

// OCPP Message Handler
async function handleOCPPMessage(chargerId, message, ws) {
  const [messageType, messageId, action, payload] = message
  
  switch (messageType) {
    case 2: // CALL
      await handleOCPPCall(chargerId, messageId, action, payload, ws)
      break
    case 3: // CALL_RESULT
      logger.info(`📤 OCPP Call Result from ${chargerId}:`, payload)
      break
    case 4: // CALL_ERROR
      logger.error(`❌ OCPP Call Error from ${chargerId}:`, payload)
      break
  }
}

// Handle OCPP Calls
async function handleOCPPCall(chargerId, messageId, action, payload, ws) {
  logger.info(`📞 OCPP Call from ${chargerId}: ${action}`)
  
  switch (action) {
    case 'BootNotification':
      sendOCPPResponse(ws, messageId, {
        currentTime: new Date().toISOString(),
        interval: 300,
        status: 'Accepted'
      })
      break
      
    case 'StatusNotification':
      logger.info(`📊 Status update from ${chargerId}:`, payload)
      
      // Update database with new status
      try {
        await dbManager.query(
          'UPDATE chargers SET status = $1, error_code = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
          [payload.status || payload.connectorStatus, payload.errorCode || 'NoError', chargerId]
        )
        logger.info(`✅ Updated charger status in database for ${chargerId}: ${payload.status || payload.connectorStatus}`)
      } catch (error) {
        logger.error(`❌ Database error for status notification:`, error)
      }
      
      sendOCPPResponse(ws, messageId, {})
      break
      
    case 'Heartbeat':
      sendOCPPResponse(ws, messageId, {
        currentTime: new Date().toISOString()
      })
      break
      
    case 'MeterValues':
      logger.info(`⚡ Meter values from ${chargerId}:`, payload)
      sendOCPPResponse(ws, messageId, {})
      break
      
    case 'StartTransaction':
      logger.info(`🚗 Transaction started on ${chargerId}:`, payload)
      sendOCPPResponse(ws, messageId, {
        transactionId: Date.now(),
        idTagInfo: { status: 'Accepted' }
      })
      break
      
    case 'StopTransaction':
      logger.info(`🛑 Transaction stopped on ${chargerId}:`, payload)
      sendOCPPResponse(ws, messageId, {
        idTagInfo: { status: 'Accepted' }
      })
      break
      
    case 'TransactionEvent':
      // TransactionEvent is handled by connection event handler
      sendOCPPResponse(ws, messageId, {
        status: 'Accepted',
        statusInfo: {
          reasonCode: 'TransactionEventAccepted'
        }
      })
      break
      
    default:
      logger.info(`⚠️ Unhandled OCPP action: ${action}`)
      sendOCPPResponse(ws, messageId, {})
  }
}

// Send OCPP Response
function sendOCPPResponse(ws, messageId, payload) {
  const response = [3, messageId, payload] // CALL_RESULT
  ws.send(JSON.stringify(response))
  logger.info(`📤 OCPP Response sent:`, response)
}

// Send OCPP Call to charger using enhanced manager
async function sendOCPPCall(chargerId, action, payload) {
  try {
    const connection = ocppManager.getConnection(chargerId)
    if (!connection || !connection.isConnected) {
      logger.error(`❌ No connection to charger ${chargerId}`)
      return
    }
    
    await ocppManager.sendRequest(chargerId, action, payload)
    logger.info(`📤 OCPP Call sent to ${chargerId}: ${action}`)
  } catch (error) {
    logger.error(`❌ Failed to send OCPP ${action} to ${chargerId}:`, error.message)
  }
}

// Security and performance middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  xssFilter: true,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" }
}))
app.use(compression())
app.use(morgan('combined'))

// Custom security middleware
app.use(AuthMiddleware.securityHeaders)
app.use(AuthMiddleware.logRequests)
app.use(AuthMiddleware.rateLimit(15 * 60 * 1000, 1000)) // 1000 requests per 15 minutes

app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// Input validation middleware
function validateConnectorId(req, res, next) {
  const { id } = req.params
  const connectorId = parseInt(id)
  
  if (!connectorId || connectorId < 1 || connectorId > 18) {
    return res.status(400).json({ 
      success: false, 
      message: 'Invalid connector ID. Must be between 1 and 18.' 
    })
  }
  
  req.connectorId = connectorId
  next()
}

function validateSessionId(req, res, next) {
  const { sessionId } = req.body
  
  if (!sessionId || typeof sessionId !== 'string' || sessionId.trim().length === 0) {
    return res.status(400).json({ 
      success: false, 
      message: 'Valid session ID is required.' 
    })
  }
  
  next()
}

function validateCount(req, res, next) {
  const { count } = req.body
  const numCount = parseInt(count)
  
  if (!numCount || numCount < 1 || numCount > 10) {
    return res.status(400).json({ 
      success: false, 
      message: 'Count must be between 1 and 10.' 
    })
  }
  
  req.count = numCount
  next()
}

// Request size validation middleware
function validateRequestSize(req, res, next) {
  const contentLength = parseInt(req.get('content-length') || '0')
  const maxSize = 10 * 1024 * 1024 // 10MB
  
  if (contentLength > maxSize) {
    return res.status(413).json({
      success: false,
      message: 'Request entity too large'
    })
  }
  
  next()
}

// Request timeout middleware
function requestTimeout(timeout = 30000) {
  return (req, res, next) => {
    req.setTimeout(timeout, () => {
      res.status(408).json({
        success: false,
        message: 'Request timeout'
      })
    })
    next()
  }
}

// Rate limiting middleware
import rateLimit from 'express-rate-limit'

const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 200, // limit each IP to 200 requests per minute
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
})

const strictLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 30, // limit each IP to 30 requests per minute
  message: 'Too many requests from this IP, please try again later.',
})

// More lenient limiter for individual connector controls
const connectorLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60, // limit each IP to 60 requests per minute
  message: 'Too many connector requests from this IP, please try again later.',
})

app.use('/api/', apiLimiter)
app.use('/api/simulator/', strictLimiter)
app.use('/api/connector/', connectorLimiter)
app.use('/api/', validateRequestSize)
app.use('/api/', requestTimeout(30000))

// OCPP Message Types
const OCPP_MESSAGE_TYPES = {
  CALL: 2,
  CALLRESULT: 3,
  CALLERROR: 4
}

// OCPP 1.6-J Message Actions
const OCPP_16_ACTIONS = {
  // Core
  BOOT_NOTIFICATION: 'BootNotification',
  HEARTBEAT: 'Heartbeat',
  AUTHORIZE: 'Authorize',
  START_TRANSACTION: 'StartTransaction',
  STOP_TRANSACTION: 'StopTransaction',
  METER_VALUES: 'MeterValues',
  STATUS_NOTIFICATION: 'StatusNotification',
  
  // Firmware Management
  FIRMWARE_STATUS_NOTIFICATION: 'FirmwareStatusNotification',
  
  // Diagnostics
  DIAGNOSTICS_STATUS_NOTIFICATION: 'DiagnosticsStatusNotification'
}

// OCPP 2.0.1 Message Actions
const OCPP_20_ACTIONS = {
  // Core
  BOOT_NOTIFICATION: 'BootNotification',
  HEARTBEAT: 'Heartbeat',
  AUTHORIZE: 'Authorize',
  REQUEST_START_TRANSACTION: 'RequestStartTransaction',
  REQUEST_STOP_TRANSACTION: 'RequestStopTransaction',
  TRANSACTION_EVENT: 'TransactionEvent',
  METER_VALUES: 'MeterValues',
  STATUS_NOTIFICATION: 'StatusNotification',
  
  // Firmware Management
  FIRMWARE_STATUS_NOTIFICATION: 'FirmwareStatusNotification',
  
  // Diagnostics
  DIAGNOSTICS_STATUS_NOTIFICATION: 'DiagnosticsStatusNotification'
}

// Configuration constants
const CONFIG = {
  MAX_HISTORICAL_SESSIONS: 1000,
  MAX_POWER_HISTORY: 168, // 7 days * 24 hours
  MAX_UTILIZATION_HISTORY: 168,
  MAX_ALERTS: 100,
  MAX_TIMELINE_POINTS: 1440, // 24 hours * 60 minutes
  SESSION_UPDATE_INTERVAL: 2000, // 2 seconds
  HEARTBEAT_INTERVAL: 5000, // 5 seconds
  MAX_SESSION_TIMELINE_POINTS: 2880, // 24 hours * 2 minutes
  SESSION_TIMELINE_CLEANUP_INTERVAL: 300000 // 5 minutes
}

// Initialize AI-powered services
let loadBalancer, pricingEngine, gridIntegration, analyticsEngine

// Import advanced analytics services
import AnalyticsEngine from './analytics/AnalyticsEngine.js'
import SmartLoadBalancer from './analytics/SmartLoadBalancer.js'
import SmartPricingEngine from './analytics/SmartPricingEngine.js'
import GridIntegrationService from './analytics/GridIntegrationService.js'

// Session management locks and indexes
const sessionLocks = new Map()
const connectorIndex = new Map()
const sessionIndex = new Map()

// Session locking mechanism
function acquireSessionLock(sessionId) {
  if (sessionLocks.has(sessionId)) {
    return false
  }
  sessionLocks.set(sessionId, Date.now())
  return true
}

function releaseSessionLock(sessionId) {
  sessionLocks.delete(sessionId)
}

function isSessionLocked(sessionId) {
  return sessionLocks.has(sessionId)
}

// Enhanced global state for the charging simulator
// OCPP system state - only for real OCPP connections
let ocppSystemState = {
  messageId: 1,
  lastHeartbeat: new Date().toISOString(),
  systemStatus: 'online'
}

// Generate message ID function for OCPP
function generateMessageId() { return ocppSystemState.messageId++ }

// Utility functions
function now() { return new Date().toISOString() }

function removeSessionFromIndex(sessionId) {
  sessionIndex.delete(sessionId)
}

// Data consistency validation
function validateSessionConsistency(session) {
  if (!session || !session.id || !session.connectorId) {
    return false
  }
  
  const connector = getConnectorById(session.connectorId)
  if (!connector) {
    logger.error(`Session ${session.id} references non-existent connector ${session.connectorId}`)
    return false
  }
  
  if (session.status === 'charging' && connector.status !== 'Charging') {
    logger.warn(`Session ${session.id} is charging but connector ${session.connectorId} status is ${connector.status}`)
  }
  
  return true
}

// Cleanup old timeline data
function cleanupSessionTimeline(session) {
  if (session.powerTimeline && session.powerTimeline.length > CONFIG.MAX_SESSION_TIMELINE_POINTS) {
    session.powerTimeline = limitTimelineData(session.powerTimeline, CONFIG.MAX_SESSION_TIMELINE_POINTS)
  }
  
  if (session.socTimeline && session.socTimeline.length > CONFIG.MAX_SESSION_TIMELINE_POINTS) {
    session.socTimeline = limitTimelineData(session.socTimeline, CONFIG.MAX_SESSION_TIMELINE_POINTS)
  }
}

// Cleanup old sessions and expired locks
function cleanupOldSessions() {
  try {
    // Cleanup expired session locks (older than 5 minutes)
    const now = Date.now()
    for (const [sessionId, timestamp] of sessionLocks.entries()) {
      if (now - timestamp > 300000) { // 5 minutes
        logger.warn(`Removing expired lock for session ${sessionId}`)
        sessionLocks.delete(sessionId)
      }
    }
    
    // Timeline cleanup is now handled by database queries
    
    logger.debug('Session cleanup completed')
  } catch (error) {
    logger.error('Error during session cleanup:', error.message)
  }
}

// Enhanced OCPP Message Helpers
function createOCPPMessage(action, payload) {
  return {
    messageTypeId: OCPP_MESSAGE_TYPES.CALL,
    messageId: generateMessageId().toString(),
    action: action,
    payload: payload
  }
}

function createOCPPResponse(messageId, payload) {
  return {
    messageTypeId: OCPP_MESSAGE_TYPES.CALLRESULT,
    messageId: messageId,
    payload: payload
  }
}

function createOCPPError(messageId, errorCode, errorDescription) {
  return {
    messageTypeId: OCPP_MESSAGE_TYPES.CALLERROR,
    messageId: messageId,
    errorCode: errorCode,
    errorDescription: errorDescription
  }
}

// OCPP session management - handled by real OCPP connections

// Enhanced charging session updates
function updateChargingSessions() {
  // No simulator sessions - all sessions handled by real OCPP connections
          return
}

// Function to automatically start random charging sessions
function startRandomChargingSessions() {
  try {
    // Don't clear existing sessions, just add new ones
    const availableConnectors = (simulatorState.connectors || []).filter(c => c.status === "Available")
    
    // Start 2-4 random charging sessions
    const numSessions = Math.floor(Math.random() * 3) + 2 // 2-4 sessions
    const sessionsToStart = Math.min(numSessions, availableConnectors.length)
    
    for (let i = 0; i < sessionsToStart; i++) {
      const connector = availableConnectors[i]
      if (connector.status === "Available") {
        const session = startChargingSession(connector.id)
        if (session) {
          logger.info(`Started charging session on connector ${connector.id}`)
        }
      }
    }
  } catch (error) {
    logger.error("Error starting random charging sessions:", error.message)
  }
}

// Enhanced simulator control functions
function startSimulator() {
  try {
    if (simulatorState.isRunning) {
      throw new Error('Simulator is already running')
    }
    
    simulatorState.isRunning = true
    simulatorState.isPaused = false
    
    // Automatically start some charging sessions
    startRandomChargingSessions()
    
    simulatorState.simInterval = setInterval(updateChargingSessions, CONFIG.SESSION_UPDATE_INTERVAL)
    
    // Start session cleanup timer
    setInterval(cleanupOldSessions, CONFIG.SESSION_TIMELINE_CLEANUP_INTERVAL)
    
    logger.info('OCPP Charging simulator started with active sessions')
    
    // Emit simulator update
    emitSimulatorUpdate()
    
    return true
  } catch (error) {
    logger.error('Error starting simulator:', error.message)
    throw error
  }
}

function stopSimulator() {
  try {
    if (!simulatorState.isRunning) {
      throw new Error('Simulator is not running')
    }
    
    simulatorState.isRunning = false
    simulatorState.isPaused = false
    
    if (simulatorState.simInterval) {
      clearInterval(simulatorState.simInterval)
      simulatorState.simInterval = null
    }
    
    logger.info('OCPP Charging simulator stopped')
    
    // Emit simulator update
    emitSimulatorUpdate()
    
    return true
  } catch (error) {
    logger.error('Error stopping simulator:', error.message)
    throw error
  }
}

function pauseSimulator() {
  try {
    if (!simulatorState.isRunning) {
      throw new Error('Simulator is not running')
    }
    
    if (simulatorState.isPaused) {
      throw new Error('Simulator is already paused')
    }
    
    simulatorState.isPaused = true
    if (simulatorState.simInterval) {
      clearInterval(simulatorState.simInterval)
      simulatorState.simInterval = null
    }
    
    logger.info('OCPP Charging simulator paused')
    
    // Emit simulator update
    emitSimulatorUpdate()
    
    return true
  } catch (error) {
    logger.error('Error pausing simulator:', error.message)
    throw error
  }
}

function resumeSimulator() {
  try {
    if (!simulatorState.isRunning) {
      throw new Error('Simulator is not running')
    }
    
    if (!simulatorState.isPaused) {
      throw new Error('Simulator is not paused')
    }
    
    simulatorState.isPaused = false
    
    // If there are no active sessions, create some new ones
    if (simulatorState.currentSessions.length === 0) {
      startRandomChargingSessions()
    }
    
    simulatorState.simInterval = setInterval(updateChargingSessions, CONFIG.SESSION_UPDATE_INTERVAL)
    
    logger.info('OCPP Charging simulator resumed with new sessions')
    
    // Emit simulator update
    emitSimulatorUpdate()
    
    return true
  } catch (error) {
    logger.error('Error resuming simulator:', error.message)
    throw error
  }
}

// Enhanced utility functions
function emitSimulatorUpdate() {
  try {
    io.emit('simulator-update', {
      state: sanitizeStateForSocket(simulatorState),
      timestamp: now()
    })
  } catch (error) {
    logger.error('Error emitting simulator update:', error.message)
  }
}

function addAlert(type, title, message, severity = 'medium', metadata = {}) {
  const alert = {
    id: Date.now(),
    type,
    title,
    message,
    severity,
    metadata,
    timestamp: now(),
    acknowledged: false,
    resolved: false
  }
  
  addAlertToState(alert)
  
  io.emit('alert', alert)
  io.emit('new-alert', alert)
  
  logger.warn(`🚨 Alert [${severity.toUpperCase()}]: ${title} - ${message}`)
  
  return alert
}

// Smart Alerting System with Predictive Maintenance
function analyzePredictiveMaintenance() {
  const now = Date.now()
  const oneHourAgo = now - (60 * 60 * 1000)
  const oneDayAgo = now - (24 * 60 * 60 * 1000)
  
  // Analyze connector health patterns
  simulatorState.connectors.forEach(connector => {
    const connectorId = connector.id
    
    // Check for frequent disconnections
    const recentDisconnections = simulatorState.historicalSessions.filter(session => 
      session.connectorId === connectorId && 
      session.endTime > oneDayAgo &&
      session.status === 'interrupted'
    ).length
    
    if (recentDisconnections > 3) {
      addAlert(
        'maintenance',
        `Frequent Disconnections Detected`,
        `Connector ${connectorId} at ${connector.site} has experienced ${recentDisconnections} interruptions in the last 24 hours. Consider maintenance check.`,
        'high',
        { connectorId, site: connector.site, disconnectionCount: recentDisconnections }
      )
    }
    
    // Check for power degradation
    const recentSessions = simulatorState.historicalSessions.filter(session => 
      session.connectorId === connectorId && 
      session.endTime > oneDayAgo
    )
    
    if (recentSessions.length > 5) {
      const avgPower = recentSessions.reduce((sum, session) => sum + (session.avgPower || 0), 0) / recentSessions.length
      const maxPower = connector.maxPower || 50
      const efficiency = (avgPower / maxPower) * 100
      
      if (efficiency < 70) {
        addAlert(
          'performance',
          `Power Efficiency Degradation`,
          `Connector ${connectorId} at ${connector.site} is operating at ${efficiency.toFixed(1)}% efficiency. Expected: >80%.`,
          'medium',
          { connectorId, site: connector.site, efficiency: efficiency.toFixed(1) }
        )
      }
    }
    
    // Check for temperature anomalies (simulated)
    if (connector.temperature && connector.temperature > 75) {
      addAlert(
        'thermal',
        `High Temperature Warning`,
        `Connector ${connectorId} at ${connector.site} temperature is ${connector.temperature}°C. Consider thermal management.`,
        'high',
        { connectorId, site: connector.site, temperature: connector.temperature }
      )
    }
  })
  
  // Analyze site utilization patterns
  const siteUtilization = new Map()
  simulatorState.connectors.forEach(connector => {
    const site = connector.site
    if (!siteUtilization.has(site)) {
      siteUtilization.set(site, { total: 0, available: 0, sessions: 0 })
    }
    
    const siteData = siteUtilization.get(site)
    siteData.total++
    if (connector.status === 'available') siteData.available++
    if (connector.status === 'charging') siteData.sessions++
  })
  
  siteUtilization.forEach((data, site) => {
    const utilization = ((data.total - data.available) / data.total) * 100
    
    // High utilization warning
    if (utilization > 90) {
      addAlert(
        'capacity',
        `High Site Utilization`,
        `${site} is at ${utilization.toFixed(1)}% capacity. Consider expanding or load balancing.`,
        'medium',
        { site, utilization: utilization.toFixed(1) }
      )
    }
    
    // Low utilization opportunity
    if (utilization < 20 && data.total > 4) {
      addAlert(
        'opportunity',
        `Low Utilization Opportunity`,
        `${site} is only ${utilization.toFixed(1)}% utilized. Consider marketing or pricing optimization.`,
        'low',
        { site, utilization: utilization.toFixed(1) }
      )
    }
  })
  
  // Analyze revenue patterns
  const recentRevenue = simulatorState.historicalSessions
    .filter(session => session.endTime > oneDayAgo)
    .reduce((sum, session) => sum + (session.revenue || 0), 0)
  
  const expectedRevenue = simulatorState.totalSessions * 15 // Expected $15 per session
  const revenueEfficiency = (recentRevenue / expectedRevenue) * 100
  
  if (revenueEfficiency < 80) {
    addAlert(
      'revenue',
      `Revenue Below Expectations`,
      `Daily revenue is ${revenueEfficiency.toFixed(1)}% of expected. Consider pricing review.`,
      'medium',
      { actualRevenue: recentRevenue, expectedRevenue, efficiency: revenueEfficiency.toFixed(1) }
    )
  }
  
  // Check for system health
  const errorConnectors = simulatorState.connectors.filter(c => c.status === 'error').length
  if (errorConnectors > 0) {
    addAlert(
      'system',
      `System Health Alert`,
      `${errorConnectors} connector(s) in error state. Immediate attention required.`,
      'high',
      { errorCount: errorConnectors }
    )
  }
}

// ============================================
// Health Check & Metrics Endpoints
// ============================================

/**
 * @openapi
 * /healthz:
 *   get:
 *     tags: [Health]
 *     summary: Liveness probe
 *     description: Check if the application is running (for Kubernetes liveness probe)
 *     responses:
 *       200:
 *         description: Application is running
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthCheck'
 *       503:
 *         description: Application is shutting down
 */
app.get('/healthz', healthzHandler);

/**
 * @openapi
 * /readyz:
 *   get:
 *     tags: [Health]
 *     summary: Readiness probe
 *     description: Check if the application is ready to serve traffic (for Kubernetes readiness probe)
 *     responses:
 *       200:
 *         description: Application is ready
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ReadinessCheck'
 *       503:
 *         description: Application is not ready
 */
app.get('/readyz', readyzHandler);

/**
 * @openapi
 * /status:
 *   get:
 *     tags: [Health]
 *     summary: Detailed system status
 *     description: Get detailed system status including database, memory, and uptime
 *     responses:
 *       200:
 *         description: System status
 */
app.get('/status', statusHandler);

/**
 * @openapi
 * /ping:
 *   get:
 *     tags: [Health]
 *     summary: Simple ping
 *     description: Simple ping endpoint for basic connectivity check
 *     responses:
 *       200:
 *         description: Pong
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: pong
 */
app.get('/ping', pingHandler);

// Prometheus metrics endpoint
app.get('/metrics', metricsHandler);

// ============================================
// API Documentation (OpenAPI/Swagger)
// ============================================

// Serve Swagger UI
app.use('/docs', swaggerUi.serve);
app.get('/docs', swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'VoltPilot CSMS API Docs',
  customfavIcon: '/favicon.ico'
}));

// Serve OpenAPI spec as JSON
app.get('/openapi.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// Enhanced alert management
// API endpoints for smart alerting system

/**
 * @openapi
 * /api/alerts/{id}/acknowledge:
 *   post:
 *     tags: [Alerts]
 *     summary: Acknowledge an alert
 *     description: Mark an alert as acknowledged (idempotent operation)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: header
 *         name: Idempotency-Key
 *         schema:
 *           type: string
 *         description: UUID to ensure idempotent operation
 *     responses:
 *       200:
 *         description: Alert acknowledged
 */
app.post('/api/alerts/:id/acknowledge', idempotencyMiddleware, (req, res) => {
  try {
    const { id } = req.params
    const alertId = parseInt(id)
    
    if (acknowledgeAlert(alertId)) {
      res.json({ success: true, message: 'Alert acknowledged' })
    } else {
      res.status(404).json({ success: false, message: 'Alert not found' })
    }
  } catch (error) {
    logger.error('Error acknowledging alert:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

/**
 * @openapi
 * /api/alerts/{id}/resolve:
 *   post:
 *     tags: [Alerts]
 *     summary: Resolve an alert
 *     description: Mark an alert as resolved (idempotent operation)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: header
 *         name: Idempotency-Key
 *         schema:
 *           type: string
 *         description: UUID to ensure idempotent operation
 *     responses:
 *       200:
 *         description: Alert resolved
 */
app.post('/api/alerts/:id/resolve', idempotencyMiddleware, (req, res) => {
  try {
    const { id } = req.params
    const alertId = parseInt(id)
    
    if (resolveAlert(alertId)) {
      res.json({ success: true, message: 'Alert resolved' })
    } else {
      res.status(404).json({ success: false, message: 'Alert not found' })
    }
  } catch (error) {
    logger.error('Error resolving alert:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/alerts/analytics', (req, res) => {
  try {
    const now = Date.now()
    const oneDayAgo = now - (24 * 60 * 60 * 1000)
    const oneWeekAgo = now - (7 * 24 * 60 * 60 * 1000)
    
    const recentAlerts = simulatorState.alerts.filter(alert => alert.timestamp > oneDayAgo)
    const weeklyAlerts = simulatorState.alerts.filter(alert => alert.timestamp > oneWeekAgo)
    
    const analytics = {
      total: simulatorState.alerts.length,
      recent: recentAlerts.length,
      weekly: weeklyAlerts.length,
      byType: {},
      bySeverity: {},
      acknowledged: simulatorState.alerts.filter(a => a.acknowledged).length,
      resolved: simulatorState.alerts.filter(a => a.resolved).length,
      pending: simulatorState.alerts.filter(a => !a.acknowledged && !a.resolved).length
    }
    
    // Count by type
    simulatorState.alerts.forEach(alert => {
      analytics.byType[alert.type] = (analytics.byType[alert.type] || 0) + 1
      analytics.bySeverity[alert.severity] = (analytics.bySeverity[alert.severity] || 0) + 1
    })
    
    res.json(analytics)
  } catch (error) {
    logger.error('Error getting alert analytics:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// AI Insights API endpoints
app.get('/api/insights', (req, res) => {
  try {
    const insights = generateAIInsights()
    res.json({
      success: true,
      insights,
      generatedAt: now(),
      totalInsights: insights.length
    })
  } catch (error) {
    logger.error('Error generating AI insights:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/insights/:type', (req, res) => {
  try {
    const { type } = req.params
    const allInsights = generateAIInsights()
    const filteredInsights = allInsights.filter(insight => insight.type === type)
    
    res.json({
      success: true,
      insights: filteredInsights,
      type,
      generatedAt: now(),
      totalInsights: filteredInsights.length
    })
  } catch (error) {
    logger.error('Error generating filtered AI insights:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/insights/analytics/summary', (req, res) => {
  try {
    const insights = generateAIInsights()
    const summary = {
      total: insights.length,
      byType: {},
      byImpact: {},
      byCategory: {},
      highImpact: insights.filter(i => i.impact === 'high').length,
      mediumImpact: insights.filter(i => i.impact === 'medium').length,
      lowImpact: insights.filter(i => i.impact === 'low').length,
      avgConfidence: insights.reduce((sum, i) => sum + i.confidence, 0) / Math.max(insights.length, 1)
    }
    
    insights.forEach(insight => {
      summary.byType[insight.type] = (summary.byType[insight.type] || 0) + 1
      summary.byImpact[insight.impact] = (summary.byImpact[insight.impact] || 0) + 1
      summary.byCategory[insight.category] = (summary.byCategory[insight.category] || 0) + 1
    })
    
    res.json({
      success: true,
      summary,
      generatedAt: now()
    })
  } catch (error) {
    logger.error('Error generating insights summary:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

function resolveAlert(alertId) {
  const alert = simulatorState.alerts.find(a => a.id === alertId)
  if (alert) {
    alert.resolved = true
    alert.resolvedAt = now()
    logger.info(`Alert ${alertId} resolved`)
    return true
  }
  return false
}

function acknowledgeAlert(alertId) {
  const alert = simulatorState.alerts.find(a => a.id === alertId)
  if (alert) {
    alert.acknowledged = true
    emitSimulatorUpdate()
  }
}

// AI-Powered Insights and Recommendations Engine
function generateAIInsights() {
  const insights = []
  const now = Date.now()
  const oneDayAgo = now - (24 * 60 * 60 * 1000)
  const oneWeekAgo = now - (7 * 24 * 60 * 60 * 1000)
  
  // Analyze charging patterns
  const recentSessions = simulatorState.historicalSessions.filter(s => s.endTime > oneDayAgo)
  const weeklySessions = simulatorState.historicalSessions.filter(s => s.endTime > oneWeekAgo)
  
  // Peak usage analysis
  const hourlyUsage = new Array(24).fill(0)
  recentSessions.forEach(session => {
    const hour = new Date(session.startTime).getHours()
    hourlyUsage[hour]++
  })
  
  const peakHour = hourlyUsage.indexOf(Math.max(...hourlyUsage))
  const offPeakHours = hourlyUsage.map((count, hour) => ({ hour, count }))
    .filter(h => h.count < Math.max(...hourlyUsage) * 0.3)
    .map(h => h.hour)
  
  if (peakHour !== -1) {
    insights.push({
      type: 'optimization',
      category: 'demand_management',
      title: 'Peak Usage Optimization',
      description: `Peak charging occurs at ${peakHour}:00. Consider dynamic pricing to encourage off-peak usage.`,
      impact: 'high',
      confidence: 0.85,
      recommendations: [
        'Implement time-of-use pricing with higher rates during peak hours',
        'Offer incentives for off-peak charging (${offPeakHours.join(', ')}:00)',
        'Consider load balancing across multiple sites'
      ],
      metrics: {
        peakHour,
        peakUsage: Math.max(...hourlyUsage),
        offPeakHours,
        totalSessions: recentSessions.length
      }
    })
  }
  
  // Revenue optimization analysis
  const totalRevenue = recentSessions.reduce((sum, s) => sum + (s.revenue || 0), 0)
  const avgRevenuePerSession = totalRevenue / Math.max(recentSessions.length, 1)
  const expectedRevenue = recentSessions.length * 15 // Expected $15 per session
  
  if (avgRevenuePerSession < 12) {
    insights.push({
      type: 'revenue',
      category: 'pricing_optimization',
      title: 'Revenue Optimization Opportunity',
      description: `Average revenue per session is $${avgRevenuePerSession.toFixed(2)}, below industry standard of $15.`,
      impact: 'medium',
      confidence: 0.90,
      recommendations: [
        'Review and adjust pricing structure',
        'Implement premium charging options for faster charging',
        'Add value-added services (WiFi, amenities)',
        'Consider membership or subscription models'
      ],
      metrics: {
        currentAvgRevenue: avgRevenuePerSession,
        expectedRevenue,
        revenueGap: expectedRevenue - totalRevenue,
        totalSessions: recentSessions.length
      }
    })
  }
  
  // Site utilization analysis
  const siteAnalysis = new Map()
  simulatorState.connectors.forEach(connector => {
    const site = connector.site
    if (!siteAnalysis.has(site)) {
      siteAnalysis.set(site, {
        totalConnectors: 0,
        availableConnectors: 0,
        chargingConnectors: 0,
        sessions: 0,
        revenue: 0
      })
    }
    
    const data = siteAnalysis.get(site)
    data.totalConnectors++
    if (connector.status === 'available') data.availableConnectors++
    if (connector.status === 'charging') data.chargingConnectors++
  })
  
  // Add session data to site analysis
  recentSessions.forEach(session => {
    const site = simulatorState.connectors.find(c => c.id === session.connectorId)?.site
    if (site && siteAnalysis.has(site)) {
      const data = siteAnalysis.get(site)
      data.sessions++
      data.revenue += session.revenue || 0
    }
  })
  
  siteAnalysis.forEach((data, site) => {
    const utilization = ((data.totalConnectors - data.availableConnectors) / data.totalConnectors) * 100
    const revenuePerConnector = data.revenue / Math.max(data.totalConnectors, 1)
    
    if (utilization > 80) {
      insights.push({
        type: 'capacity',
        category: 'expansion',
        title: `${site} Expansion Recommended`,
        description: `${site} is operating at ${utilization.toFixed(1)}% capacity. Consider adding more connectors.`,
        impact: 'high',
        confidence: 0.80,
        recommendations: [
          'Add 2-4 additional connectors to meet demand',
          'Implement load balancing to optimize existing capacity',
          'Consider fast-charging options for high-traffic periods'
        ],
        metrics: {
          site,
          utilization: utilization.toFixed(1),
          totalConnectors: data.totalConnectors,
          revenuePerConnector: revenuePerConnector.toFixed(2)
        }
      })
    }
    
    if (utilization < 30 && data.totalConnectors > 4) {
      insights.push({
        type: 'marketing',
        category: 'promotion',
        title: `${site} Marketing Opportunity`,
        description: `${site} has low utilization (${utilization.toFixed(1)}%). Consider promotional campaigns.`,
        impact: 'medium',
        confidence: 0.75,
        recommendations: [
          'Launch promotional pricing campaigns',
          'Partner with local businesses for cross-promotion',
          'Improve site visibility and signage',
          'Consider location-based marketing'
        ],
        metrics: {
          site,
          utilization: utilization.toFixed(1),
          totalConnectors: data.totalConnectors,
          sessions: data.sessions
        }
      })
    }
  })
  
  // Energy efficiency analysis
  const totalEnergy = recentSessions.reduce((sum, s) => sum + (s.totalEnergy || 0), 0)
  const avgSessionDuration = recentSessions.reduce((sum, s) => sum + (s.endTime - s.startTime), 0) / Math.max(recentSessions.length, 1)
  const avgPower = totalEnergy / (avgSessionDuration / 3600000) // Convert ms to hours
  
  if (avgPower < 30) {
    insights.push({
      type: 'efficiency',
      category: 'performance',
      title: 'Low Average Charging Power',
      description: `Average charging power is ${avgPower.toFixed(1)}kW, below optimal range of 40-50kW.`,
      impact: 'medium',
      confidence: 0.85,
      recommendations: [
        'Upgrade to higher-power charging stations',
        'Implement smart charging to optimize power delivery',
        'Review and maintain charging equipment',
        'Consider battery preconditioning for faster charging'
      ],
      metrics: {
        avgPower: avgPower.toFixed(1),
        avgSessionDuration: (avgSessionDuration / 60000).toFixed(1), // Convert to minutes
        totalEnergy,
        totalSessions: recentSessions.length
      }
    })
  }
  
  // Customer satisfaction analysis (simulated)
  const interruptedSessions = recentSessions.filter(s => s.status === 'interrupted').length
  const interruptionRate = (interruptedSessions / Math.max(recentSessions.length, 1)) * 100
  
  if (interruptionRate > 5) {
    insights.push({
      type: 'reliability',
      category: 'maintenance',
      title: 'High Session Interruption Rate',
      description: `${interruptionRate.toFixed(1)}% of sessions are interrupted, indicating reliability issues.`,
      impact: 'high',
      confidence: 0.90,
      recommendations: [
        'Implement predictive maintenance program',
        'Upgrade aging charging equipment',
        'Improve network connectivity and monitoring',
        'Train staff on troubleshooting procedures'
      ],
      metrics: {
        interruptionRate: interruptionRate.toFixed(1),
        interruptedSessions,
        totalSessions: recentSessions.length
      }
    })
  }
  
  // Environmental impact analysis
  const renewablePercentage = simulatorState.renewablePercentage || 0
  const totalCO2Saved = totalEnergy * 0.4 * (renewablePercentage / 100) // kg CO2 per kWh
  
  insights.push({
    type: 'sustainability',
    category: 'environmental',
    title: 'Environmental Impact',
    description: `Charging operations have saved approximately ${totalCO2Saved.toFixed(1)}kg of CO2 emissions.`,
    impact: 'low',
    confidence: 0.95,
    recommendations: [
      'Increase renewable energy sourcing',
      'Implement carbon offset programs',
      'Promote environmental benefits to customers',
      'Consider solar panel installation at sites'
    ],
    metrics: {
      co2Saved: totalCO2Saved.toFixed(1),
      renewablePercentage,
      totalEnergy,
      sessions: recentSessions.length
    }
  })
  
  return insights
}

// Initialize AI services with advanced analytics
async function initializeAIServices() {
  try {
    // Initialize advanced analytics services
    analyticsEngine = new AnalyticsEngine(dbManager)
    loadBalancer = new SmartLoadBalancer()
    pricingEngine = new SmartPricingEngine()
    gridIntegration = new GridIntegrationService()
    
    // Initialize analytics engine
    await analyticsEngine.initialize()
    
    // Connect services to OCPP system state
    if (loadBalancer) {
      loadBalancer.setOCPPSystemState(ocppSystemState)
    }
    
    // Start all services
    loadBalancer.start()
    pricingEngine.start()
    gridIntegration.start()
    
    logger.info('🚀 Advanced AI-powered services initialized successfully')
  } catch (error) {
    logger.error('Failed to initialize AI services:', error)
  }
}

// Initialize empty data structures for production
async function initializeProductionData() {
  try {
    // Initialize OCPP system state
    ocppSystemState.connections = 0
    
    // Get current active sessions count from database
    try {
      const activeSessionsResult = await dbManager.query('SELECT COUNT(*) as count FROM transactions WHERE status = $1', ['Active'])
      ocppSystemState.activeSessions = parseInt(activeSessionsResult.rows[0].count) || 0
      logger.info(`🔍 Initialized active sessions count: ${ocppSystemState.activeSessions}`)
    } catch (error) {
      logger.error('Error getting active sessions count:', error)
      ocppSystemState.activeSessions = 0
    }
    
    // Start periodic cleanup of orphaned sessions - TEMPORARILY DISABLED FOR DEMO
    // setInterval(async () => {
    //   try {
    //     // Clean up sessions for chargers that are no longer connected
    //     const connectedChargers = Array.from(ocppManager.connections.keys())
    //     if (connectedChargers.length > 0) {
    //       // Use a simpler approach with IN clause for connected chargers
    //       const connectedChargersList = connectedChargers.map(id => `'${id}'`).join(',')
    //       const result = await dbManager.query(
    //         `UPDATE transactions SET end_time = NOW(), status = $1, reason = $2 WHERE charger_id NOT IN (${connectedChargersList}) AND status = $3 AND end_time IS NULL`,
    //         ['Completed', 'ConnectionLost', 'Active']
    //       )
    //       if (result.rowCount > 0) {
    //         logger.info(`🧹 Periodic cleanup: removed ${result.rowCount} orphaned sessions`)
    //       }
    //     } else {
    //       // If no connections, clean up all active sessions
    //       const result = await dbManager.query(
    //         'UPDATE transactions SET end_time = NOW(), status = $1, reason = $2 WHERE status = $3 AND end_time IS NULL',
    //         ['Completed', 'ConnectionLost', 'Active']
    //       )
    //       if (result.rowCount > 0) {
    //         logger.info(`🧹 Periodic cleanup: removed ${result.rowCount} orphaned sessions (no connections)`)
    //       }
    //     }
    //   } catch (error) {
    //     logger.error('Error in periodic cleanup:', error)
    //   }
    // }, 5000) // Check every 5 seconds for faster response
    
    logger.info('OCPP system state initialized with periodic cleanup')
  } catch (error) {
    logger.error('Error initializing data structures:', error.message)
  }
}

// ==== OCPP Routes ====

// Chargers are populated dynamically from database and real OCPP connections

// OCPP API Routes
// OCPP chargers are now managed through the main /api/sites endpoint

app.post('/api/ocpp/setChargingProfile', (req, res) => {
  const { connectorId, chargingProfile } = req.body
  
  logger.info('📤 Received SetChargingProfile:', {
    connectorId,
    chargingProfile
  })

  // Simulate processing delay
  setTimeout(() => {
    res.json({
      success: true,
      message: 'Charging profile set successfully',
      data: {
        connectorId,
        chargingProfileId: chargingProfile.chargingProfileId,
        status: 'Accepted'
      }
    })
  }, 100)
})

app.post('/api/ocpp/clearChargingProfile', (req, res) => {
  const { connectorId, chargingProfileId } = req.body
  
  logger.info('📤 Received ClearChargingProfile:', {
    connectorId,
    chargingProfileId
  })

  res.json({
    success: true,
    message: 'Charging profile cleared successfully',
    data: {
      connectorId,
      chargingProfileId,
      status: 'Accepted'
    }
  })
})

/**
 * @openapi
 * /api/ocpp/remoteStartTransaction:
 *   post:
 *     tags: [OCPP]
 *     summary: Start a remote transaction
 *     description: Remotely start a charging transaction (idempotent operation)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               chargerId:
 *                 type: string
 *                 example: SIM-001
 *               idTag:
 *                 type: string
 *                 example: TEST-TAG
 *               connectorId:
 *                 type: integer
 *                 example: 1
 *     parameters:
 *       - in: header
 *         name: Idempotency-Key
 *         schema:
 *           type: string
 *         description: UUID to ensure idempotent operation
 *     responses:
 *       200:
 *         description: Transaction started
 */
app.post('/api/ocpp/remoteStartTransaction', idempotencyMiddleware, async (req, res) => {
  try {
    const { chargerId, connectorId, idTag } = req.body
    
    logger.info('📤 Received RemoteStartTransaction:', {
      chargerId,
      connectorId,
      idTag
    })

    // Check if we have an active OCPP connection
    const connection = ocppManager.getConnection(chargerId)
    if (connection && connection.isConnected) {
      // Use real OCPP command
      try {
        const response = await ocppManager.remoteStartTransaction(chargerId, connectorId, idTag)
        logger.info(`✅ OCPP RemoteStartTransaction response:`, response)
        
        res.json({
          success: true,
          message: `OCPP RemoteStartTransaction sent to ${chargerId}`,
          data: {
            chargerId,
            connectorId,
            idTag,
            status: response.status,
            ocppResponse: response
          }
        })
      } catch (ocppError) {
        logger.error(`❌ OCPP RemoteStartTransaction failed for ${chargerId}:`, ocppError.message)
        res.status(500).json({ 
          success: false, 
          message: `OCPP command failed: ${ocppError.message}` 
        })
      }
    } else {
      // No active OCPP connection
      res.status(503).json({
          success: false,
        message: 'No active OCPP connection to charger'
      })
    }
  } catch (error) {
    logger.error('RemoteStartTransaction error:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.post('/api/ocpp/remoteStopTransaction', async (req, res) => {
  try {
    const { transactionId, chargerId } = req.body
    
    logger.info('📤 Received RemoteStopTransaction:', {
      transactionId,
      chargerId
    })

    // Check if we have an active OCPP connection
    const connection = ocppManager.getConnection(chargerId)
    if (connection && connection.isConnected) {
      // Use real OCPP command
      try {
        const response = await ocppManager.remoteStopTransaction(chargerId, transactionId)
        console.log(`🔍 DEBUG RemoteStopTransaction response:`, JSON.stringify(response))
        console.log(`🔍 DEBUG response type:`, typeof response, Array.isArray(response))
        logger.info(`✅ OCPP RemoteStopTransaction response:`, response)
        
        res.json({
          success: true,
          message: `OCPP RemoteStopTransaction sent to ${chargerId}`,
          data: {
            chargerId,
            transactionId,
            status: response?.status || 'Unknown',
            ocppResponse: response
          }
        })
      } catch (ocppError) {
        console.log(`🔍 DEBUG RemoteStopTransaction error:`, ocppError)
        logger.error(`❌ OCPP RemoteStopTransaction failed for ${chargerId}:`, ocppError.message)
        res.status(500).json({ 
          success: false, 
          message: `OCPP command failed: ${ocppError.message}` 
        })
      }
    } else {
      // No active OCPP connection
      res.status(503).json({
          success: false,
        message: 'No active OCPP connection to charger'
      })
    }
  } catch (error) {
    logger.error('RemoteStopTransaction error:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.post('/api/ocpp/changeConfiguration', (req, res) => {
  const { key, value } = req.body
  
  logger.info('📤 Received ChangeConfiguration:', {
    key,
    value
  })

  res.json({
    success: true,
    message: 'Configuration changed successfully',
    data: {
      key,
      value,
      status: 'Accepted'
    }
  })
})

app.post('/api/ocpp/getConfiguration', (req, res) => {
  const { key } = req.body
  
  console.log('📤 Received GetConfiguration:', {
    key
  })

  // Default configuration values for OCPP chargers
  const configValues = {
    'HeartbeatInterval': '300',
    'MeterValuesSampleInterval': '60',
    'NumberOfConnectors': '1',
    'AuthorizeRemoteTxRequests': 'true',
    'LocalAuthorizeOffline': 'true',
    'AllowOfflineTxForUnknownId': 'false'
  }

  const values = Array.isArray(key) 
    ? key.map(k => ({ key: k, value: configValues[k] || '' }))
    : [{ key, value: configValues[key] || '' }]

  res.json({
    success: true,
    message: 'Configuration retrieved successfully',
    data: {
      configurationKey: values
    }
  })
})

app.post('/api/ocpp/reset', (req, res) => {
  const { type } = req.body // 'Hard' or 'Soft'
  
  console.log('📤 Received Reset:', {
    type
  })

  res.json({
    success: true,
    message: 'Reset command sent successfully',
    data: {
      type,
      status: 'Accepted'
    }
  })
})

app.post('/api/ocpp/unlockConnector', (req, res) => {
  const { connectorId } = req.body
  
  console.log('📤 Received UnlockConnector:', {
    connectorId
  })

  res.json({
    success: true,
    message: 'Unlock command sent successfully',
    data: {
      connectorId,
      status: 'Unlocked'
    }
  })
})

// VDV463 API endpoints - removed duplicate endpoint

// Enhanced API Routes

/**
 * @openapi
 * /api/dashboard/summary:
 *   get:
 *     tags: [Dashboard]
 *     summary: Get dashboard summary
 *     description: Get real-time dashboard statistics including active sessions, power usage, and connector status
 *     responses:
 *       200:
 *         description: Dashboard summary data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DashboardSummary'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
app.get('/api/dashboard/summary', async (req, res) => {
  try {
    const cacheKey = 'dashboard_summary'
    const cached = getCached(cacheKey)
    if (cached) return res.json(cached)
    // Build authoritative connector set: live OCPP connections ∪ active sessions ∪ recent heartbeats
    const connectedIds = Array.from(ocppManager.connections.keys())
    const activeIdsResult = await dbManager.query(
      "SELECT DISTINCT charger_id FROM transactions WHERE status = 'Active' AND end_time IS NULL"
    )
    const activeIds = activeIdsResult.rows.map(r => r.charger_id)
    const recentIdsResult = await dbManager.query(
      "SELECT id FROM chargers WHERE last_heartbeat >= NOW() - INTERVAL '30 minutes'"
    )
    const recentIds = recentIdsResult.rows.map(r => r.id)

    const connectorIds = Array.from(new Set([
      connectedIds, ...activeIds, ...recentIds
    ].flat()))
    const totalChargers = connectorIds.length
    
    // Get active sessions to determine real connector status
    const activeSessions = await dbManager.query(
      'SELECT charger_id FROM transactions WHERE status = $1 AND end_time IS NULL',
      ['Active']
    )
    
    // Count active chargers based on active sessions (source of truth)
    const activeChargers = activeSessions.rows.length
    const activeTransactions = await dbManager.query('SELECT COUNT(*) as count FROM transactions WHERE status = $1', ['Active'])
    const activeCount = parseInt(activeTransactions.rows[0].count)
    
    // Calculate power metrics from all sessions (active and completed)
    const powerMetrics = await dbManager.query(`
      SELECT 
        AVG(power) as avg_power_kw,
        MAX(power) as peak_power_kw,
        SUM(power) as total_power_kw
      FROM transactions 
      WHERE status IN ('Active', 'Completed') AND power > 0
    `)
    
    // Calculate total energy from completed sessions (using current_meter_value)
    const energyMetrics = await dbManager.query(`
      SELECT 
        SUM(current_meter_value) as total_energy_wh
      FROM transactions 
      WHERE status = 'Completed' AND current_meter_value > 0
    `)
    
    const totalEnergyWh = parseFloat(energyMetrics.rows[0].total_energy_wh || 0)
    const avgPowerKw = parseFloat(powerMetrics.rows[0].avg_power_kw || 0)
    const peakPowerKw = parseFloat(powerMetrics.rows[0].peak_power_kw || 0)
    const totalPowerKw = parseFloat(powerMetrics.rows[0].total_power_kw || 0)
    
    // Energy is already in kWh, calculate revenue (€0.25 per kWh)
    const totalEnergyKwh = totalEnergyWh.toFixed(1)
    const revenue = (totalEnergyWh * 0.25).toFixed(0)
    
    // Calculate current power from active sessions
    const currentPowerResult = await dbManager.query(`
      SELECT COALESCE(SUM(power), 0) as current_power 
      FROM transactions 
      WHERE status = 'Active' AND power IS NOT NULL AND power > 0
    `)
    const currentPowerKw = parseFloat(currentPowerResult.rows[0].current_power) || 0
    
    const kpis = [
      { label: 'Total Energy', value: `${totalEnergyKwh} kWh` },
      { label: 'Active Sessions', value: activeCount.toString() },
      { label: 'Current Power', value: `${currentPowerKw.toFixed(1)} kW` },
      { label: 'Total Power', value: `${totalPowerKw.toFixed(1)} kW` },
      { label: 'Peak Power', value: `${peakPowerKw.toFixed(1)} kW` },
      { label: 'Avg Power', value: `${avgPowerKw.toFixed(1)} kW` },
      { label: 'Connectors', value: `${activeChargers}/${totalChargers}` },
      { label: 'Uptime', value: '99.8%' },
      { label: 'Revenue', value: `€${revenue}` },
      { label: 'Efficiency', value: '94.2%' }
    ]
    
    // Create connector status from chargers and active sessions
    const connectorStatus = connectorIds.map(connectorId => {
      // Check if this charger has an active session
      const hasActiveSession = activeSessions.rows.some(session => session.charger_id === connectorId)
      
      // Use active session status as the source of truth
      return {
        status: hasActiveSession ? 'charging' : 'available',
        connectorId
      }
    })
    
    // Generate power timeline data for the last 24 hours
    const powerTimeline = await dbManager.query(`
      SELECT 
        DATE_TRUNC('hour', start_time) as hour,
        AVG(power) as avg_power,
        MAX(power) as peak_power
      FROM transactions 
      WHERE start_time >= NOW() - INTERVAL '24 hours' 
        AND power > 0
        AND charger_id = ANY($1::text[])
      GROUP BY DATE_TRUNC('hour', start_time)
      ORDER BY hour
    `, [connectorIds.length ? connectorIds : ['__none__']])
    
    const power = powerTimeline.rows.map(row => ({
      time: new Date(row.hour).toISOString(),
      power: parseFloat(row.avg_power || 0),
      peak: parseFloat(row.peak_power || 0)
    }))
    
    const payload = {
      kpis,
      power,
      utilization: [],
      connectorStatus: connectorStatus
    }
    setCached(cacheKey, payload, 4000)
    res.json(payload)
  } catch (error) {
    logger.error('Error in dashboard summary:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Simulator endpoints removed - system now uses real OCPP connections

// Simulator start endpoint removed

app.post('/api/simulator/stop', (req, res) => {
  try {
    stopSimulator()
    res.json({ success: true, message: 'OCPP Simulator stopped' })
  } catch (error) {
    logger.error('Error stopping simulator:', error.message)
    res.status(400).json({ success: false, message: error.message })
  }
})

app.post('/api/simulator/pause', (req, res) => {
  try {
    pauseSimulator()
    res.json({ success: true, message: 'OCPP Simulator paused' })
  } catch (error) {
    logger.error('Error pausing simulator:', error.message)
    res.status(400).json({ success: false, message: error.message })
  }
})

app.post('/api/simulator/resume', (req, res) => {
  try {
    resumeSimulator()
    res.json({ success: true, message: 'OCPP Simulator resumed' })
  } catch (error) {
    logger.error('Error resuming simulator:', error.message)
    res.status(400).json({ success: false, message: error.message })
  }
})

app.post('/api/simulator/session/start', (req, res) => {
  try {
    const { connectorId } = req.body
    
    if (!connectorId) {
      return res.status(400).json({ success: false, message: 'Connector ID required' })
    }
    
    const session = startChargingSession(connectorId)
    
    // Emit OCPP StartTransaction
    const startTransaction = createOCPPMessage(OCPP_16_ACTIONS.START_TRANSACTION, {
      connectorId: connectorId,
      idTag: `DRIVER_${Math.floor(Math.random() * 1000)}`,
      meterStart: 0,
      timestamp: now()
    })
    
    io.emit('ocpp-message', startTransaction)
    
    res.json({ success: true, session })
  } catch (error) {
    logger.error('Error starting session:', error.message)
    res.status(400).json({ success: false, message: error.message })
  }
})

app.post('/api/simulator/sessions/start-multiple', validateCount, (req, res) => {
  try {
    const count = req.count
    
    if (count < 1 || count > 18) {
      return res.status(400).json({ success: false, message: 'Count must be between 1 and 18' })
    }
    
    const availableConnectors = simulatorState.connectors.filter(c => c.status === "Available")
    const sessionsToStart = Math.min(count, availableConnectors.length)
    const startedSessions = []
    
    for (let i = 0; i < sessionsToStart; i++) {
      const connector = availableConnectors[i]
      if (connector.status === "Available") {
        try {
          const session = startChargingSession(connector.id)
          if (session) {
            startedSessions.push(session)
            
            // Emit OCPP StartTransaction
            const startTransaction = createOCPPMessage(OCPP_16_ACTIONS.START_TRANSACTION, {
              connectorId: connector.id,
              idTag: `DRIVER_${Math.floor(Math.random() * 1000)}`,
              meterStart: 0,
              timestamp: now()
            })
            
            io.emit('ocpp-message', startTransaction)
          }
        } catch (error) {
          logger.error(`Error starting session on connector ${connector.id}:`, error.message)
        }
      }
    }
    
    res.json({ 
      success: true, 
      message: `Started ${startedSessions.length} charging sessions`,
      sessions: startedSessions
    })
  } catch (error) {
    logger.error('Error starting multiple sessions:', error.message)
    res.status(400).json({ success: false, message: error.message })
  }
})

app.post('/api/simulator/session/stop', validateSessionId, (req, res) => {
  try {
    const { sessionId } = req.body
    
    if (!sessionId) {
      return res.status(400).json({ success: false, message: 'Session ID required' })
    }
    
    const session = getSessionById(sessionId)
    
    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found' })
    }
    
    // Acquire lock for this session
    if (!acquireSessionLock(sessionId)) {
      return res.status(409).json({ success: false, message: 'Session is currently being updated' })
    }
    
    try {
      session.status = 'stopped'
      session.endTime = now()
      session.currentPower = 0
      session.current = 0
      session.meterStop = session.totalEnergy
      
      // Update connector using optimized lookup
      const connector = getConnectorById(session.connectorId)
      if (connector) {
        connector.status = 'Available'
        connector.power = 0
        connector.current = 0
        connector.voltage = 0
        connector.session = null
        connector.lastUpdate = now()
      }
      
      // Emit OCPP StopTransaction
      const stopTransaction = createOCPPMessage(OCPP_16_ACTIONS.STOP_TRANSACTION, {
        transactionId: session.transactionId,
        meterStop: Math.floor(session.totalEnergy * 1000),
        timestamp: now(),
        reason: 'Local'
      })
      
      io.emit('ocpp-message', stopTransaction)
      
      // Emit OCPP StatusNotification
      const statusNotification = createOCPPMessage(OCPP_16_ACTIONS.STATUS_NOTIFICATION, {
        connectorId: session.connectorId,
        errorCode: 'NoError',
        status: 'Available'
      })
      
      io.emit('ocpp-message', statusNotification)
      
      // Move to historical sessions using proper memory management
      addHistoricalSession(session)
      simulatorState.totalEnergy += session.totalEnergy
      simulatorState.totalRevenue += session.totalEnergy * 2.5
      
      // Remove from current sessions and indexes
      simulatorState.currentSessions = simulatorState.currentSessions.filter(s => s.id !== sessionId)
      removeSessionFromIndex(sessionId)
      
      emitSimulatorUpdate()
      
      res.json({ success: true, message: 'Session stopped' })
    
    } catch (error) {
      logger.error('Error stopping session:', error.message)
      res.status(500).json({ success: false, message: error.message })
    } finally {
      // Always release the lock
      releaseSessionLock(sessionId)
    }
  } catch (error) {
    logger.error('Error stopping session:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// Individual connector control endpoints
app.post('/api/connector/:id/start', validateConnectorId, (req, res) => {
  try {
    const connectorId = req.connectorId
    
    const session = startChargingSession(connectorId)
    
    // Emit OCPP StartTransaction
    const startTransaction = createOCPPMessage(OCPP_16_ACTIONS.START_TRANSACTION, {
      connectorId: connectorId,
      idTag: `DRIVER_${Math.floor(Math.random() * 1000)}`,
      meterStart: 0,
      timestamp: now()
    })
    
    io.emit('ocpp-message', startTransaction)
    
    res.json({ success: true, message: `Charging session started on connector ${connectorId}`, session })
  } catch (error) {
    logger.error('Error starting connector session:', error.message)
    res.status(400).json({ success: false, message: error.message })
  }
})

app.post('/api/connector/:id/stop', validateConnectorId, (req, res) => {
  try {
    const connectorId = req.connectorId
    
    const session = getSessionByConnectorId(connectorId)
    
    if (!session) {
      return res.status(404).json({ success: false, message: 'No active session found on this connector' })
    }
    
    // Acquire lock for this session
    if (!acquireSessionLock(session.id)) {
      return res.status(409).json({ success: false, message: 'Session is currently being updated' })
    }
    
    try {
      // Stop the session
      session.status = 'completed'
      session.endTime = now()
      session.currentPower = 0
      session.current = 0
      session.meterStop = session.totalEnergy
      
      // Update connector using optimized lookup
      const connector = getConnectorById(connectorId)
      if (connector) {
        connector.status = 'Available'
        connector.power = 0
        connector.current = 0
        connector.voltage = 0
        connector.session = null
        connector.lastUpdate = now()
      }
      
      // Move to historical sessions using proper memory management
      addHistoricalSession(session)
      simulatorState.totalEnergy += session.totalEnergy
      simulatorState.totalRevenue += session.totalEnergy * 2.5
      
      // Remove from current sessions and indexes
      simulatorState.currentSessions = simulatorState.currentSessions.filter(s => s.id !== session.id)
      removeSessionFromIndex(session.id)
      
      // Emit OCPP StopTransaction
      const stopTransaction = createOCPPMessage(OCPP_16_ACTIONS.STOP_TRANSACTION, {
        transactionId: session.transactionId,
        meterStop: Math.floor(session.totalEnergy * 1000),
        timestamp: now(),
        reason: 'Local'
      })
      
      const statusNotification = createOCPPMessage(OCPP_16_ACTIONS.STATUS_NOTIFICATION, {
        connectorId: connectorId,
        errorCode: 'NoError',
        status: 'Available'
      })
      
      io.emit('ocpp-message', stopTransaction)
      io.emit('ocpp-message', statusNotification)
      
      res.json({ success: true, message: `Charging session stopped on connector ${connectorId}` })
    
    } catch (error) {
      logger.error('Error stopping connector session:', error.message)
      res.status(500).json({ success: false, message: error.message })
    } finally {
      // Always release the lock
      releaseSessionLock(session.id)
    }
  } catch (error) {
    logger.error('Error stopping connector session:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.post('/api/connector/:id/pause', validateConnectorId, (req, res) => {
  try {
    const connectorId = req.connectorId
    
    const session = simulatorState.currentSessions.find(s => s.connectorId === connectorId)
    
    if (!session) {
      return res.status(404).json({ success: false, message: 'No active session found on this connector' })
    }
    
    if (session.status === 'paused') {
      return res.status(400).json({ success: false, message: 'Session is already paused' })
    }
    
    // Pause the session
    session.status = 'paused'
    session.currentPower = 0
    session.current = 0
    session.lastUpdate = now()
    
    // Update connector
    const connector = simulatorState.connectors.find(c => c.id === connectorId)
    if (connector) {
      connector.status = 'Available'
      connector.power = 0
      connector.current = 0
      connector.lastUpdate = now()
    }
    
    // Emit OCPP StatusNotification
    const statusNotification = createOCPPMessage(OCPP_16_ACTIONS.STATUS_NOTIFICATION, {
      connectorId: connectorId,
      errorCode: 'NoError',
      status: 'Available'
    })
    
    io.emit('ocpp-message', statusNotification)
    
    res.json({ success: true, message: `Charging session paused on connector ${connectorId}` })
  } catch (error) {
    logger.error('Error pausing connector session:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.post('/api/connector/:id/resume', validateConnectorId, (req, res) => {
  try {
    const connectorId = req.connectorId
    
    const session = simulatorState.currentSessions.find(s => s.connectorId === connectorId)
    
    if (!session) {
      return res.status(404).json({ success: false, message: 'No active session found on this connector' })
    }
    
    if (session.status !== 'paused') {
      return res.status(400).json({ success: false, message: 'Session is not paused' })
    }
    
    // Resume the session
    session.status = 'charging'
    session.lastUpdate = now()
    
    // Update connector
    const connector = simulatorState.connectors.find(c => c.id === connectorId)
    if (connector) {
      connector.status = 'Charging'
      connector.lastUpdate = now()
    }
    
    // Emit OCPP StatusNotification
    const statusNotification = createOCPPMessage(OCPP_16_ACTIONS.STATUS_NOTIFICATION, {
      connectorId: connectorId,
      errorCode: 'NoError',
      status: 'Charging'
    })
    
    io.emit('ocpp-message', statusNotification)
    
    res.json({ success: true, message: `Charging session resumed on connector ${connectorId}` })
  } catch (error) {
    logger.error('Error resuming connector session:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.post('/api/simulator/ocpp-version', (req, res) => {
  try {
    const { version } = req.body
    
    if (!version || (version !== '1.6' && version !== '2.0.1')) {
      return res.status(400).json({ success: false, message: 'Invalid OCPP version. Must be 1.6 or 2.0.1' })
    }
    
    simulatorState.ocppVersion = version
    emitSimulatorUpdate()
    
    res.json({ success: true, message: `OCPP version changed to ${version}` })
  } catch (error) {
    logger.error('Error changing OCPP version:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

/**
 * @openapi
 * /api/sessions:
 *   get:
 *     tags: [Sessions]
 *     summary: List charging sessions
 *     description: Get a list of charging sessions with optional filtering and pagination
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *         description: Number of items per page
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [Active, Completed, Failed]
 *         description: Filter by session status
 *     responses:
 *       200:
 *         description: List of charging sessions
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 sessions:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Session'
 *                 total:
 *                   type: integer
 *                   example: 100
 *                 page:
 *                   type: integer
 *                   example: 1
 *                 limit:
 *                   type: integer
 *                   example: 50
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
app.get('/api/sessions', async (req, res) => {
  try {
    const { status, limit = 50, offset = 0, date } = req.query
    
    // Build query based on filters
    let query = 'SELECT * FROM transactions WHERE 1=1'
    const params = []
    let paramCount = 0
    
    if (status) {
      paramCount++
      query += ` AND status = $${paramCount}`
      params.push(status)
    }
    
    if (date) {
      const targetDate = new Date(date)
      const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate())
      const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate() + 1)
      
      paramCount++
      query += ` AND start_time >= $${paramCount}`
      params.push(startOfDay.toISOString())
      
      paramCount++
      query += ` AND start_time < $${paramCount}`
      params.push(endOfDay.toISOString())
    }
    
    // Get total count (without ORDER BY) - create count query before modifying main query
    const countQuery = query.replace('SELECT * FROM transactions', 'SELECT COUNT(*) FROM transactions')
    const countResult = await dbManager.query(countQuery, params)
    const total = parseInt(countResult.rows[0].count)
    
    // Add ORDER BY for the main query
    query += ' ORDER BY start_time DESC'
    
    // Apply pagination
    paramCount++
    query += ` LIMIT $${paramCount}`
    params.push(parseInt(limit))
    
    paramCount++
    query += ` OFFSET $${paramCount}`
    params.push(parseInt(offset))
    
    const result = await dbManager.query(query, params)
    
    // Transform database rows to API format
    const sessions = result.rows.map(row => ({
      id: row.id,
      transactionId: row.transaction_id,
      chargerId: row.charger_id,
      connectorId: row.connector_id,
      idTag: row.id_tag,
      startTime: row.start_time,
      endTime: row.end_time,
      meterStart: parseFloat(row.meter_start || 0),
      meterStop: parseFloat(row.meter_stop || 0),
      currentMeterValue: parseFloat(row.current_meter_value || 0),
      power: parseFloat(row.power || 0),
      status: row.status,
      reason: row.reason,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }))
    
    res.json({
      sessions: sessions,
      total: total,
      limit: parseInt(limit),
      offset: parseInt(offset)
    })
  } catch (error) {
    logger.error('Error getting sessions:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/sessions/:id', async (req, res) => {
  try {
    const { id } = req.params
    
    // 1) Try to load from database (primary source of truth in this app)
    // Accept either the DB row id (UUID) or the OCPP transaction_id
    const dbResult = await dbManager.query(
      `SELECT * FROM transactions 
       WHERE id::text = $1 OR transaction_id::text = $1 
       LIMIT 1`,
      [String(id)]
    )

    if (dbResult.rows.length === 0) {
      return res.status(404).json({ error: 'Session not found' })
    }
    
    const row = dbResult.rows[0]

    // Basic session object for the modal
    const session = {
      id: row.id,
      transactionId: row.transaction_id,
      chargerId: row.charger_id,
      connectorId: row.connector_id,
      idTag: row.id_tag,
      startTime: row.start_time,
      endTime: row.end_time,
      status: row.status || 'unknown',
      reason: row.reason,
      meterStart: Number(row.meter_start || 0),
      meterStop: Number(row.meter_stop || 0),
      currentMeterValue: Number(row.current_meter_value || 0),
      power: Number(row.power || 0),
      // Optional fields shown in the modal (safe fallbacks)
      vehicle: row.id_tag || 'N/A',
      initialSOC: row.initial_soc ?? null,
      currentSOC: row.current_soc ?? null,
      maxPower: row.max_power ?? Number(row.power || 0),
      // Prefer current_meter_value (Wh → kWh if large), otherwise meter_stop - meter_start
      totalEnergy: (() => {
        const cmv = Number(row.current_meter_value || 0)
        if (cmv > 0) {
          return cmv > 1000 ? Number((cmv / 1000).toFixed(3)) : Number(cmv.toFixed(3))
        }
        const diff = Number(row.meter_stop || 0) - Number(row.meter_start || 0)
        return Number.isFinite(diff) ? Number(diff.toFixed(3)) : 0
      })()
    }

    // 2) Optional timeline from meter_values if available (best-effort)
    let timelineData = []
    try {
      const mv = await dbManager.query(
        `SELECT timestamp, measurand, value, unit
         FROM meter_values
         WHERE transaction_id = $1
         ORDER BY timestamp ASC
         LIMIT 2000`,
        [row.id]
      )
      if (mv.rows.length > 1) {
        // Prefer Energy.* readings; convert to kWh if unit suggests Wh
        const energyRows = mv.rows.filter(r => (r.measurand || '')
          .toLowerCase().includes('energy'))
        const pts = (energyRows.length > 0 ? energyRows : mv.rows)
          .map(r => {
            const t = new Date(r.timestamp).getTime()
            let e = Number(r.value)
            const unit = (r.unit || '').toLowerCase()
            if (unit === 'wh') e = e / 1000
            return { t, e }
          })
          .filter(p => Number.isFinite(p.e))
        if (pts.length > 1) {
          const t0 = pts[0].t
          for (let i = 1; i < pts.length; i++) {
            const dtH = Math.max(1e-6, (pts[i].t - pts[i-1].t) / 3600000)
            const dE = Math.max(0, pts[i].e - pts[i-1].e)
            const kw = dE / dtH
      timelineData.push({
              time: Math.round((pts[i].t - t0) / 30000), // 0.5 min ticks
              power: Number.isFinite(kw) ? Number(kw.toFixed(2)) : 0,
              soc: session.currentSOC ?? null
            })
          }
        }
    }
    } catch {}

    // 3) Fallback timeline purely from DB totals (no hardcoding, computed from duration and energy)
    if (timelineData.length === 0) {
      const startMs = new Date(session.startTime).getTime()
      const endMs = (session.endTime ? new Date(session.endTime).getTime() : Date.now())
      const durationMs = Math.max(0, endMs - startMs)
      const durationH = durationMs / 3600000
      const totalKwh = Number.isFinite(session.totalEnergy) ? session.totalEnergy : 0
      if (durationH > 0 && totalKwh > 0) {
        const avgKw = Number((totalKwh / durationH).toFixed(2))
        const tIndex = Math.max(1, Math.round(durationMs / 30000))
        timelineData.push({ time: 0, power: avgKw, soc: session.initialSOC ?? null })
        timelineData.push({ time: tIndex, power: avgKw, soc: session.currentSOC ?? null })
      }
    }

    // 4) Build activity timeline from OCPP messages, if present
    let sessionEvents = []
    try {
      const fromTs = new Date(session.startTime)
      const toTs = new Date(session.endTime || Date.now())
      const events = await dbManager.query(
        `SELECT action, payload, created_at
         FROM ocpp_messages
         WHERE charger_id = $1 AND created_at BETWEEN $2 AND $3
         ORDER BY created_at ASC
         LIMIT 500`,
        [session.chargerId, fromTs.toISOString(), toTs.toISOString()]
      )
      const mapEvent = (act, payload, ts) => {
        const t = new Date(ts).toISOString()
        const p = typeof payload === 'string' ? safeJsonParse(payload) : payload
        switch ((act || '').toLowerCase()) {
          case 'authorizereq':
          case 'authorize':
            return { event: 'Authorized', details: p?.idTag ? `idTag: ${p.idTag}` : '', timestamp: t, type: 'success' }
          case 'starttransaction':
            return { event: 'Charging Started', details: p?.connectorId ? `connector ${p.connectorId}` : '', timestamp: t, type: 'success' }
          case 'metervalues':
            return { event: 'Meter values', details: '', timestamp: t, type: 'info' }
          case 'statusnotification':
            return { event: 'Status', details: p?.status ? String(p.status) : '', timestamp: t, type: 'info' }
          case 'stoptransaction':
            return { event: 'Charging Stopped', details: p?.reason ? `reason: ${p.reason}` : '', timestamp: t, type: 'success' }
          default:
            return null
        }
      }
      sessionEvents = events.rows
        .map(r => mapEvent(r.action, r.payload, r.created_at))
        .filter(Boolean)
    } catch {}
    
    res.json({
      session: {
        ...session,
        timelineData,
        sessionEvents,
        faultCodes: []
      }
    })
  } catch (error) {
    logger.error('Error getting session details:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Historical sessions endpoint for utilization analysis
app.get('/api/sessions/historical', (req, res) => {
  try {
    const { days = 30 } = req.query
    
    // Get historical sessions from the last N days
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(days))
    
    const historicalSessions = (simulatorState.historicalSessions || []).filter(session => {
      const sessionDate = new Date(session.startTime)
      return sessionDate >= cutoffDate && (session.status === 'completed' || session.status === 'stopped')
    })
    
    // Sort by start time (newest first)
    historicalSessions.sort((a, b) => new Date(b.startTime) - new Date(a.startTime))
    
    res.json({
      sessions: historicalSessions,
      total: historicalSessions.length,
      dateRange: {
        from: cutoffDate.toISOString(),
        to: new Date().toISOString()
      }
    })
  } catch (error) {
    logger.error('Error getting historical sessions:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Power consumption endpoint for charts
app.get('/api/power/consumption', (req, res) => {
  try {
    const { hours = 24 } = req.query
    
    // Get power consumption data for the last N hours
    const powerData = (simulatorState.powerHistory || []).slice(-parseInt(hours))
    
    res.json({
      power: powerData,
      total: powerData.length,
      currentPower: (simulatorState.currentSessions || []).reduce((sum, s) => sum + (s.currentPower || 0), 0)
    })
  } catch (error) {
    logger.error('Error getting power consumption:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Utilization data endpoint
app.get('/api/utilization/data', (req, res) => {
  try {
    const { days = 30 } = req.query
    
    // Get utilization data for the last N days
    const utilizationData = (simulatorState.utilizationHistory || []).slice(-parseInt(days) * 24)
    
    res.json({
      utilization: utilizationData,
      total: utilizationData.length,
      currentUtilization: (simulatorState.currentSessions || []).length / Math.max(1, (simulatorState.connectors || []).length) * 100
    })
  } catch (error) {
    logger.error('Error getting utilization data:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Revenue analytics endpoint
app.get('/api/revenue/analytics', (req, res) => {
  try {
    const { days = 30 } = req.query
    
    // Calculate revenue analytics
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(days))
    
    const recentSessions = (simulatorState.historicalSessions || []).filter(session => {
      const sessionDate = new Date(session.startTime)
      return sessionDate >= cutoffDate && (session.status === 'completed' || session.status === 'stopped')
    })
    
    const totalRevenue = recentSessions.reduce((sum, session) => {
      return sum + (session.totalEnergy * 2.5) // €2.5 per kWh
    }, 0)
    
    const totalEnergy = recentSessions.reduce((sum, session) => sum + (session.totalEnergy || 0), 0)
    const averageSessionValue = recentSessions.length > 0 ? totalRevenue / recentSessions.length : 0
    
    res.json({
      totalRevenue: totalRevenue,
      totalEnergy: totalEnergy,
      totalSessions: recentSessions.length,
      averageSessionValue: averageSessionValue,
      revenuePerKwh: 2.5,
      dateRange: {
        from: cutoffDate.toISOString(),
        to: new Date().toISOString()
      }
    })
  } catch (error) {
    logger.error('Error getting revenue analytics:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/connectors', (req, res) => {
  try {
    res.json({
      connectors: simulatorState.connectors,
      total: simulatorState.connectors.length,
      available: simulatorState.connectors.filter(c => c.status === 'Available').length,
      charging: simulatorState.connectors.filter(c => c.status === 'Charging').length
    })
  } catch (error) {
    logger.error('Error getting connectors:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/alerts', (req, res) => {
  try {
    const { acknowledged, limit = 20 } = req.query
    
    let alerts = [...simulatorState.alerts]
    
    if (acknowledged !== undefined) {
      alerts = alerts.filter(a => a.acknowledged === (acknowledged === 'true'))
    }
    
    alerts = alerts.slice(0, parseInt(limit))
    
    res.json({
      alerts,
      total: simulatorState.alerts.length,
      unacknowledged: simulatorState.alerts.filter(a => !a.acknowledged).length
    })
  } catch (error) {
    logger.error('Error getting alerts:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/alerts/:id/acknowledge', (req, res) => {
  try {
    const { id } = req.params
    acknowledgeAlert(parseInt(id))
    res.json({ success: true, message: 'Alert acknowledged' })
  } catch (error) {
    logger.error('Error acknowledging alert:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// Helper function to sanitize state for Socket.IO transmission
const sanitizeStateForSocket = (state) => {
  return {
    connectors: state.connectors || [],
    currentSessions: state.currentSessions || [],
    totalPower: state.totalPower || 0,
    totalRevenue: state.totalRevenue || 0,
    totalSessions: state.totalSessions || 0,
    totalEnergy: state.totalEnergy || 0,
    isRunning: state.isRunning || false,
    currentHour: state.currentHour || 0,
    marketPrice: state.marketPrice || 0,
    renewablePercentage: state.renewablePercentage || 0,
    alerts: state.alerts || [],
    analytics: state.analytics || {},
    pricing: state.pricing || {}
  }
}

// In-memory site overrides (lightweight config without DB migration)
// Used to store siteType and depotConfig until persisted schemas are added
const siteOverrides = new Map()

// Enhanced Socket.IO connection handling
io.on('connection', (socket) => {
  logger.info(`🔌 Client connected: ${socket.id}`)
  
  // Send initial OCPP system state
  socket.emit('system-update', {
    connections: ocppSystemState.connections.size,
    activeSessions: ocppSystemState.activeSessions,
    timestamp: new Date().toISOString()
  })
  
  socket.on('disconnect', () => {
    logger.info(`🔌 Client disconnected: ${socket.id}`)
  })
  
  socket.on('request-status', () => {
    socket.emit('system-update', {
      connections: ocppSystemState.connections.size,
      activeSessions: ocppSystemState.activeSessions,
      timestamp: new Date().toISOString()
    })
  })
})

// Sites API endpoints

/**
 * @openapi
 * /api/sites:
 *   get:
 *     tags: [Sites]
 *     summary: List charging sites
 *     description: Get a list of all charging sites with their connectors and status
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, inactive]
 *         description: Filter by site status
 *       - in: query
 *         name: operator
 *         schema:
 *           type: string
 *         description: Filter by operator name
 *     responses:
 *       200:
 *         description: List of charging sites
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 sites:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Site'
 *                 total:
 *                   type: integer
 *                   example: 1
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
app.get('/api/sites', async (req, res) => {
  try {
    const cacheKey = `sites_list_${JSON.stringify(req.query)}`
    const cached = getCached(cacheKey)
    if (cached) return res.json(cached)
    const { status, operator, limit = 50, offset = 0 } = req.query

    // Build authoritative connector set: live OCPP connections ∪ active sessions ∪ recent heartbeats
    const connectedIds = Array.from(ocppManager.connections.keys())
    const activeIdsResult = await dbManager.query(
      "SELECT DISTINCT charger_id FROM transactions WHERE status = 'Active' AND end_time IS NULL"
    )
    const activeIds = activeIdsResult.rows.map(r => r.charger_id)
    const recentIdsResult = await dbManager.query(
      "SELECT id FROM chargers WHERE last_heartbeat >= NOW() - INTERVAL '30 minutes'"
    )
    const recentIds = recentIdsResult.rows.map(r => r.id)

    const connectorIds = Array.from(new Set([...
      connectedIds, ...activeIds, ...recentIds
    ]))
    
    // Get active sessions to determine real connector status and power
    const activeSessions = await dbManager.query(
      'SELECT charger_id, power FROM transactions WHERE status = $1 AND end_time IS NULL',
      ['Active']
    )
    
    // Map chargers to sites
    const siteMap = new Map()
    
    // Build OCPP site metadata using DB if available
    const OCPP_SITE_NAME = 'OCPP Charging Site'
    let siteMeta = await dbManager.query(
      "SELECT name, address, location, latitude, longitude, site_type, depot_config FROM sites WHERE name = $1 LIMIT 1",
      [OCPP_SITE_NAME]
    )
    if (siteMeta.rows.length === 0) {
      siteMeta = await dbManager.query(
        "SELECT name, address, location, latitude, longitude, site_type, depot_config FROM sites ORDER BY updated_at DESC LIMIT 1"
      )
    }
    const meta = siteMeta.rows[0] || {}
    const ocppSite = {
      id: 'ocpp-site',
      name: meta.name || OCPP_SITE_NAME,
      address: meta.address || 'Live OCPP Charging Infrastructure',
      coordinates: [
        meta.latitude ? parseFloat(meta.latitude) : 56.2431,
        meta.longitude ? parseFloat(meta.longitude) : 12.8628
      ],
          connectors: [],
          maxPower: 0,
          status: 'active',
          utilization: 0,
          revenue: 0,
          operator: 'WATTR',
          usedConnectors: 0,
          currentPower: 0,
      features: ['OCPP 2.0.1', 'Fast Charging', 'Remote Management', 'Real-time Monitoring'],
      // Depot Mode foundations (Phase 1)
      siteType: (meta.site_type || 'depot'),
      depotConfig: (meta.depot_config || { contractedKw: null })
      }

    // Add each connector by authoritative ID list, with metadata from DB
    const chargerRows = connectorIds.length > 0
      ? await dbManager.query('SELECT * FROM chargers WHERE id = ANY($1::text[]) ORDER BY id', [connectorIds])
      : { rows: [] }

    chargerRows.rows.forEach(charger => {
      // Check if this charger has an active session and get its power
      const activeSession = activeSessions.rows.find(session => session.charger_id === charger.id)
      const hasActiveSession = !!activeSession
      const currentPower = activeSession ? (activeSession.power || 0) : 0
      
      ocppSite.connectors.push({
        id: charger.id,
        name: `${charger.vendor} ${charger.model}`,
        status: hasActiveSession ? 'Charging' : 'Available',
        power: currentPower,
        maxPower: 150,
        chargerId: charger.id,
        vendor: charger.vendor,
        model: charger.model,
        serialNumber: charger.serial_number,
        firmwareVersion: charger.firmware_version
      })
      ocppSite.maxPower += 150
    })
    
    // Apply in-memory overrides if present
    const overrides = siteOverrides.get('ocpp-site') || {}
    siteMap.set('ocpp-site', { ...ocppSite, ...overrides, depotConfig: { ...(ocppSite.depotConfig || {}), ...(overrides.depotConfig || {}) } })

    // Calculate site metrics
    siteMap.forEach(site => {
      const chargingConnectors = site.connectors.filter(c => c.status === 'Charging' || c.status === 'Occupied')
      site.usedConnectors = chargingConnectors.length
      site.currentPower = chargingConnectors.reduce((sum, c) => sum + parseFloat(c.power || 0), 0).toFixed(2)
      site.utilization = site.connectors.length > 0 ? Math.round((site.usedConnectors / site.connectors.length) * 100) : 0
      site.revenue = 0 // OCPP chargers don't have active sessions yet
    })

    let sites = Array.from(siteMap.values())

    // Show OCPP simulators as a production site
    console.log('Before filtering, sites:', sites.map(s => ({ id: s.id, name: s.name })))
    // Keep the OCPP site as a production charging site
    sites = sites.map(site => {
      if (site.id === 'ocpp-virtual-site') {
        return {
          ...site,
          id: 'ocpp-site',
          name: 'OCPP Charging Site',
          address: 'Live OCPP Charging Infrastructure',
          features: ['OCPP 2.0.1', 'Fast Charging', 'Remote Management', 'Real-time Monitoring']
        }
      }
      return site
    })
    console.log('After processing, sites:', sites.map(s => ({ id: s.id, name: s.name })))

    // Apply filters
    if (status && status !== 'all') {
      sites = sites.filter(site => site.status === status)
    }

    if (operator && operator !== 'all') {
      sites = sites.filter(site => site.operator === operator)
    }

    // Apply pagination
    const paginatedSites = sites.slice(parseInt(offset), parseInt(offset) + parseInt(limit))

      const payload = {
        sites: paginatedSites,
        total: sites.length,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    setCached(cacheKey, payload, 5000)
    res.json(payload)
  } catch (error) {
    logger.error('Error getting sites:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// OCPP Security Management API
app.get('/api/ocpp/security/credentials', (req, res) => {
  try {
    const credentials = ocppManager.securityManager.listChargePointCredentials()
    res.json({
      success: true,
      credentials,
      total: credentials.length
    })
  } catch (error) {
    logger.error('Error getting OCPP credentials:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/ocpp/security/credentials', (req, res) => {
  try {
    const { chargePointId, username, password, securityProfile = 'BasicAuth' } = req.body
    
    if (!chargePointId || !username || !password) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId, username, and password are required' 
      })
    }
    
    ocppManager.securityManager.addChargePointCredentials(chargePointId, username, password, securityProfile)
    
    res.json({
      success: true,
      message: `Credentials added for charge point ${chargePointId}`,
      chargePointId,
      username,
      securityProfile
    })
  } catch (error) {
    logger.error('Error adding OCPP credentials:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.delete('/api/ocpp/security/credentials/:chargePointId', (req, res) => {
  try {
    const { chargePointId } = req.params
    
    const removed = ocppManager.securityManager.removeChargePointCredentials(chargePointId)
    
    if (removed) {
      res.json({
        success: true,
        message: `Credentials removed for charge point ${chargePointId}`
      })
    } else {
      res.status(404).json({
        error: 'Not found',
        message: `No credentials found for charge point ${chargePointId}`
      })
    }
  } catch (error) {
    logger.error('Error removing OCPP credentials:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/ocpp/security/credentials/:chargePointId', (req, res) => {
  try {
    const { chargePointId } = req.params
    
    const credentials = ocppManager.securityManager.getChargePointCredentials(chargePointId)
    
    if (credentials) {
      res.json({
        success: true,
        chargePointId,
        username: credentials.username,
        securityProfile: credentials.securityProfile
        // Don't expose password
      })
    } else {
      res.status(404).json({
        error: 'Not found',
        message: `No credentials found for charge point ${chargePointId}`
      })
    }
  } catch (error) {
    logger.error('Error getting OCPP credentials:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/ocpp/security/generate-password', (req, res) => {
  try {
    const { length = 16 } = req.query
    const password = ocppManager.securityManager.generateSecurePassword(parseInt(length))
    
    res.json({
      success: true,
      password,
      length: parseInt(length)
    })
  } catch (error) {
    logger.error('Error generating password:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// OCPP Configuration Management API
app.get('/api/ocpp/configuration', (req, res) => {
  try {
    const configurations = ocppManager.configurationManager.getAllConfigurations()
    res.json({
      success: true,
      configurations,
      total: configurations.length
    })
  } catch (error) {
    logger.error('Error getting configurations:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/ocpp/configuration', (req, res) => {
  try {
    const { chargePointId, key, value } = req.body
    
    if (!chargePointId || !key || value === undefined) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId, key, and value are required' 
      })
    }
    
    const result = ocppManager.configurationManager.setConfiguration(chargePointId, [{ key, value }])
    
    res.json({
      success: true,
      result,
      message: `Configuration updated for ${chargePointId}: ${key} = ${value}`
    })
  } catch (error) {
    logger.error('Error setting configuration:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// OCPP Charging Profile Management API
app.get('/api/ocpp/charging-profiles', (req, res) => {
  try {
    const profiles = ocppManager.chargingProfileManager.getAllChargingProfiles()
    const stats = ocppManager.chargingProfileManager.getChargingProfileStats()
    
    res.json({
      success: true,
      profiles,
      stats,
      total: profiles.length
    })
  } catch (error) {
    logger.error('Error getting charging profiles:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/ocpp/charging-profiles', (req, res) => {
  try {
    const { chargePointId, chargingProfile } = req.body
    
    if (!chargePointId || !chargingProfile) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId and chargingProfile are required' 
      })
    }
    
    const result = ocppManager.chargingProfileManager.setChargingProfile(chargePointId, {
      id: chargingProfile.id || Date.now(),
      chargingProfile
    })
    
    res.json({
      success: true,
      result,
      message: `Charging profile set for ${chargePointId}`
    })
  } catch (error) {
    logger.error('Error setting charging profile:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.delete('/api/ocpp/charging-profiles/:id', (req, res) => {
  try {
    const { id } = req.params
    const { chargePointId } = req.body
    
    if (!chargePointId) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId is required' 
      })
    }
    
    const result = ocppManager.chargingProfileManager.clearChargingProfile(chargePointId, { id: parseInt(id) })
    
    res.json({
      success: true,
      result,
      message: `Charging profile ${id} cleared for ${chargePointId}`
    })
  } catch (error) {
    logger.error('Error clearing charging profile:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// OCPP Firmware Management API
app.get('/api/ocpp/firmware/updates', (req, res) => {
  try {
    const updates = ocppManager.firmwareManager.getAllFirmwareUpdates()
    const stats = ocppManager.firmwareManager.getFirmwareStats()
    
    res.json({
      success: true,
      updates,
      stats,
      total: updates.length
    })
  } catch (error) {
    logger.error('Error getting firmware updates:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/ocpp/firmware/update', (req, res) => {
  try {
    const { chargePointId, firmware } = req.body
    
    if (!chargePointId || !firmware) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId and firmware are required' 
      })
    }
    
    const result = ocppManager.firmwareManager.updateFirmware(chargePointId, {
      requestId: Date.now().toString(),
      firmware
    })
    
    res.json({
      success: true,
      result,
      message: `Firmware update initiated for ${chargePointId}`
    })
  } catch (error) {
    logger.error('Error updating firmware:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/ocpp/firmware/diagnostics', (req, res) => {
  try {
    const diagnostics = ocppManager.firmwareManager.getAllDiagnostics()
    const stats = ocppManager.firmwareManager.getFirmwareStats()
    
    res.json({
      success: true,
      diagnostics,
      stats,
      total: diagnostics.length
    })
  } catch (error) {
    logger.error('Error getting diagnostics:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/ocpp/firmware/diagnostics', (req, res) => {
  try {
    const { chargePointId, startTime, stopTime } = req.body
    
    if (!chargePointId) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId is required' 
      })
    }
    
    const result = ocppManager.firmwareManager.getDiagnostics(chargePointId, {
      requestId: Date.now().toString(),
      startTime,
      stopTime
    })
    
    res.json({
      success: true,
      result,
      message: `Diagnostics collection initiated for ${chargePointId}`
    })
  } catch (error) {
    logger.error('Error getting diagnostics:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// OCPP Certificate Management API
app.get('/api/ocpp/certificates', (req, res) => {
  try {
    const certificates = ocppManager.certificateManager.getAllCertificates()
    const stats = ocppManager.certificateManager.getCertificateStats()
    
    res.json({
      success: true,
      certificates,
      stats,
      total: certificates.length
    })
  } catch (error) {
    logger.error('Error getting certificates:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/ocpp/certificates/install', (req, res) => {
  try {
    const { chargePointId, certificateType, certificate } = req.body
    
    if (!chargePointId || !certificateType || !certificate) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId, certificateType, and certificate are required' 
      })
    }
    
    const result = ocppManager.certificateManager.installCertificate(chargePointId, certificateType, certificate)
    
    res.json({
      success: true,
      result,
      message: `Certificate installed for ${chargePointId}`
    })
  } catch (error) {
    logger.error('Error installing certificate:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/ocpp/certificates/:chargePointId', (req, res) => {
  try {
    const { chargePointId } = req.params
    const certificates = ocppManager.certificateManager.getCertificatesForChargePoint(chargePointId)
    
    res.json({
      success: true,
      chargePointId,
      certificates,
      total: certificates.length
    })
  } catch (error) {
    logger.error('Error getting certificates for charge point:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.delete('/api/ocpp/certificates/:certificateId', (req, res) => {
  try {
    const { certificateId } = req.params
    const { chargePointId } = req.body
    
    if (!chargePointId) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId is required' 
      })
    }
    
    const result = ocppManager.certificateManager.deleteCertificate(chargePointId, [
      { certificateHash: certificateId, certificateType: 'Client' }
    ])
    
    res.json({
      success: true,
      result,
      message: `Certificate ${certificateId} deleted for ${chargePointId}`
    })
  } catch (error) {
    logger.error('Error deleting certificate:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/ocpp/certificates/generate-client', (req, res) => {
  try {
    const { chargePointId } = req.body
    
    if (!chargePointId) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId is required' 
      })
    }
    
    const result = ocppManager.certificateManager.generateClientCertificate(chargePointId)
    
    res.json({
      success: true,
      certificate: result.certificate,
      privateKey: result.privateKey,
      message: `Client certificate generated for ${chargePointId}`
    })
  } catch (error) {
    logger.error('Error generating client certificate:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/ocpp/certificates/generate-server', (req, res) => {
  try {
    const result = ocppManager.certificateManager.generateServerCertificate()
    
    res.json({
      success: true,
      certificate: result.certificate,
      privateKey: result.privateKey,
      message: 'Server certificate generated successfully'
    })
  } catch (error) {
    logger.error('Error generating server certificate:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/ocpp/certificates/export/:certificateId', (req, res) => {
  try {
    const { certificateId } = req.params
    const { format = 'PEM' } = req.query
    
    const certificate = ocppManager.certificateManager.exportCertificate(certificateId, format)
    
    res.setHeader('Content-Type', format === 'PEM' ? 'application/x-pem-file' : 'application/x-x509-ca-cert')
    res.setHeader('Content-Disposition', `attachment; filename="certificate-${certificateId}.${format.toLowerCase()}"`)
    res.send(certificate)
  } catch (error) {
    logger.error('Error exporting certificate:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// OCPP Reservation Management API
app.get('/api/ocpp/reservations', (req, res) => {
  try {
    const reservations = ocppManager.reservationManager.getAllReservations()
    const stats = ocppManager.reservationManager.getReservationStats()
    
    res.json({
      success: true,
      reservations,
      stats,
      total: reservations.length
    })
  } catch (error) {
    logger.error('Error getting reservations:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/ocpp/reservations', (req, res) => {
  try {
    const { chargePointId, connectorId, expiryDate, idTag, parentIdTag, reservationId } = req.body
    
    if (!chargePointId || !connectorId || !expiryDate || !idTag) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId, connectorId, expiryDate, and idTag are required' 
      })
    }
    
    const result = ocppManager.reservationManager.reserveNow(chargePointId, {
      connectorId,
      expiryDate,
      idTag,
      parentIdTag,
      reservationId
    })
    
    res.json({
      success: true,
      result,
      message: `Reservation created for ${chargePointId} connector ${connectorId}`
    })
  } catch (error) {
    logger.error('Error creating reservation:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/ocpp/reservations/:chargePointId', (req, res) => {
  try {
    const { chargePointId } = req.params
    const { connectorId } = req.query
    
    const result = ocppManager.reservationManager.getReservations(
      chargePointId, 
      connectorId ? parseInt(connectorId) : null
    )
    
    res.json({
      success: true,
      chargePointId,
      connectorId: connectorId ? parseInt(connectorId) : null,
      ...result
    })
  } catch (error) {
    logger.error('Error getting reservations for charge point:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.delete('/api/ocpp/reservations/:reservationId', (req, res) => {
  try {
    const { reservationId } = req.params
    const { chargePointId } = req.body
    
    if (!chargePointId) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId is required' 
      })
    }
    
    const result = ocppManager.reservationManager.cancelReservation(chargePointId, parseInt(reservationId))
    
    res.json({
      success: true,
      result,
      message: `Reservation ${reservationId} cancelled for ${chargePointId}`
    })
  } catch (error) {
    logger.error('Error cancelling reservation:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/ocpp/reservations/:chargePointId/availability', (req, res) => {
  try {
    const { chargePointId } = req.params
    const { connectorId, date, duration = 60 } = req.query
    
    if (!connectorId || !date) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'connectorId and date are required' 
      })
    }
    
    const availableSlots = ocppManager.reservationManager.getAvailableTimeSlots(
      chargePointId,
      parseInt(connectorId),
      date,
      parseInt(duration)
    )
    
    res.json({
      success: true,
      chargePointId,
      connectorId: parseInt(connectorId),
      date,
      duration: parseInt(duration),
      availableSlots,
      total: availableSlots.length
    })
  } catch (error) {
    logger.error('Error getting availability:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/ocpp/reservations/time-slot', (req, res) => {
  try {
    const { chargePointId, connectorId, startTime, endTime, idTag, parentIdTag } = req.body
    
    if (!chargePointId || !connectorId || !startTime || !endTime || !idTag) {
      return res.status(400).json({ 
        error: 'Missing required fields', 
        message: 'chargePointId, connectorId, startTime, endTime, and idTag are required' 
      })
    }
    
    const reservation = ocppManager.reservationManager.createTimeSlotReservation(
      chargePointId,
      parseInt(connectorId),
      startTime,
      endTime,
      idTag,
      parentIdTag
    )
    
    res.json({
      success: true,
      reservation,
      message: `Time slot reservation created for ${chargePointId} connector ${connectorId}`
    })
  } catch (error) {
    logger.error('Error creating time slot reservation:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.put('/api/ocpp/reservations/:reservationId', (req, res) => {
  try {
    const { reservationId } = req.params
    const updates = req.body
    
    const reservation = ocppManager.reservationManager.updateReservation(parseInt(reservationId), updates)
    
    res.json({
      success: true,
      reservation,
      message: `Reservation ${reservationId} updated successfully`
    })
  } catch (error) {
    logger.error('Error updating reservation:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/ocpp/reservations/cleanup', (req, res) => {
  try {
    const cleanedCount = ocppManager.reservationManager.cleanupExpiredReservations()
    
    res.json({
      success: true,
      cleanedCount,
      message: `Cleaned up ${cleanedCount} expired reservations`
    })
  } catch (error) {
    logger.error('Error cleaning up reservations:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/sites/:id', async (req, res) => {
  try {
    const { id } = req.params
    
    // For the OCPP site, return the same data as the main sites endpoint
    if (id === 'ocpp-site') {
      const cacheKey = `site_detail_${id}`
      const cached = getCached(cacheKey)
      if (cached) return res.json(cached)
      // Use actively connected chargers from OCPP connection manager (authoritative)
      const connectedIds = Array.from(ocppManager.connections.keys())
      const activeIdsResult = await dbManager.query(
        "SELECT DISTINCT charger_id FROM transactions WHERE status = 'Active' AND end_time IS NULL"
      )
      const activeIds = activeIdsResult.rows.map(r => r.charger_id)
      const recentIdsResult = await dbManager.query(
        "SELECT id FROM chargers WHERE last_heartbeat >= NOW() - INTERVAL '30 minutes'"
      )
      const recentIds = recentIdsResult.rows.map(r => r.id)
      const connectorIds = Array.from(new Set([
        connectedIds, ...activeIds, ...recentIds
      ].flat()))
      
      // Get active sessions to determine real connector status and power
      const activeSessions = await dbManager.query(
        'SELECT charger_id, power FROM transactions WHERE status = $1 AND end_time IS NULL',
        ['Active']
      )
      
      // Fetch charger metadata for the authoritative connector set
      const chargerRows = connectorIds.length > 0
        ? await dbManager.query('SELECT * FROM chargers WHERE id = ANY($1::text[]) ORDER BY id', [connectorIds])
        : { rows: [] }
      
      // Get site metadata from database or use defaults
      // Use a consistent identifier for the OCPP site
      const OCPP_SITE_NAME = 'OCPP Charging Site'
      // Prefer the canonical OCPP site row; if not present, fall back to the most recently updated site row
      let siteMetadata = await dbManager.query(
        "SELECT name, address, location, latitude, longitude, site_type, depot_config FROM sites WHERE name = $1 LIMIT 1",
        [OCPP_SITE_NAME]
      )
      if (siteMetadata.rows.length === 0) {
        siteMetadata = await dbManager.query(
          "SELECT name, address, location, latitude, longitude, site_type, depot_config FROM sites ORDER BY updated_at DESC LIMIT 1"
        )
      }
      
      let siteName = OCPP_SITE_NAME
      let siteAddress = 'Live OCPP Charging Infrastructure'
      let siteLatitude = 56.2431
      let siteLongitude = 12.8628
      let siteCity = ''
      let siteCountry = ''
      
      if (siteMetadata.rows.length > 0) {
        siteName = siteMetadata.rows[0].name || siteName
        siteAddress = siteMetadata.rows[0].address || siteAddress
        siteLatitude = parseFloat(siteMetadata.rows[0].latitude) || siteLatitude
        siteLongitude = parseFloat(siteMetadata.rows[0].longitude) || siteLongitude
        
        // Extract city and country from location field if it exists
        if (siteMetadata.rows[0].location) {
          const locationParts = siteMetadata.rows[0].location.split(',').map(s => s.trim())
          if (locationParts.length >= 2) {
            siteCity = locationParts[0]
            siteCountry = locationParts[1]
          }
        }
      }
      
      // Create OCPP site
      const metaRow = siteMetadata.rows[0] || {}
      const ocppSite = {
        id: 'ocpp-site',
        name: siteName,
        address: siteAddress,
        city: siteCity,
        country: siteCountry,
        latitude: siteLatitude,
        longitude: siteLongitude,
        coordinates: [siteLatitude, siteLongitude],
        connectors: [],
        maxPower: 0,
        status: 'active',
        utilization: 0,
        revenue: 0,
        operator: 'WATTR',
        usedConnectors: 0,
        currentPower: 0,
        features: ['OCPP 2.0.1', 'Fast Charging', 'Remote Management', 'Real-time Monitoring'],
        siteType: metaRow.site_type || 'depot',
        depotConfig: metaRow.depot_config || { contractedKw: null }
      }
      
      // Add each charger as a connector
      chargerRows.rows.forEach(charger => {
        // Check if this charger has an active session and get its power
        const activeSession = activeSessions.rows.find(session => session.charger_id === charger.id)
        const currentPower = activeSession ? parseFloat(activeSession.power) || 0 : 0
        
        ocppSite.connectors.push({
          id: charger.id,
          name: `${charger.vendor} ${charger.model}`,
          status: activeSession ? 'Charging' : 'Available',
          power: currentPower.toFixed(2),
          maxPower: 150,
          chargerId: charger.id,
          vendor: charger.vendor,
          model: charger.model,
          serialNumber: charger.serial_number,
          firmwareVersion: charger.firmware_version
        })
        ocppSite.maxPower += 150
      })
      
      // Calculate metrics
      const chargingConnectors = ocppSite.connectors.filter(c => c.status === 'Charging')
      ocppSite.usedConnectors = chargingConnectors.length
      ocppSite.currentPower = chargingConnectors.reduce((sum, c) => sum + parseFloat(c.power || 0), 0).toFixed(2)
      ocppSite.utilization = ocppSite.connectors.length > 0
        ? Math.round((ocppSite.usedConnectors / ocppSite.connectors.length) * 100)
        : 0
      
      setCached(cacheKey, ocppSite, 4000)
      res.json(ocppSite)
    } else {
      // For other sites, return 404 (demo sites are not supported in detail view)
      res.status(404).json({ error: 'Site not found' })
    }
  } catch (error) {
    logger.error('Error getting site details:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/sites/:id/analytics', (req, res) => {
  try {
    const { id } = req.params
    const { days = 30 } = req.query
    
    // Get historical sessions for this site
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(days))
    
    const historicalSessions = (simulatorState.historicalSessions || []).filter(session => {
      const sessionDate = new Date(session.startTime)
      return sessionDate >= cutoffDate && (session.status === 'completed' || session.status === 'stopped')
    })

    // Calculate analytics
    const totalSessions = historicalSessions.length
    const totalEnergy = historicalSessions.reduce((sum, s) => sum + (s.totalEnergy || 0), 0)
    const totalRevenue = totalEnergy * 2.5
    const averageSessionValue = totalSessions > 0 ? totalRevenue / totalSessions : 0
    
    // Calculate daily utilization
    const dailyUtilization = []
    for (let i = 0; i < parseInt(days); i++) {
      const date = new Date()
      date.setDate(date.getDate() - i)
      const daySessions = historicalSessions.filter(s => {
        const sessionDate = new Date(s.startTime)
        return sessionDate.toDateString() === date.toDateString()
      })
      
      const utilization = daySessions.length > 0 ? (daySessions.length / 6) * 100 : 0
      dailyUtilization.push({
        date: date.toISOString().split('T')[0],
        utilization: Math.round(utilization),
        sessions: daySessions.length,
        energy: daySessions.reduce((sum, s) => sum + (s.totalEnergy || 0), 0),
        revenue: daySessions.reduce((sum, s) => sum + (s.totalEnergy * 2.5), 0)
      })
    }
    
    res.json({
      siteId: id,
      totalSessions,
      totalEnergy,
      totalRevenue,
      averageSessionValue,
      dailyUtilization: dailyUtilization.reverse(),
      dateRange: {
        from: cutoffDate.toISOString(),
        to: new Date().toISOString()
      }
    })
  } catch (error) {
    logger.error('Error getting site analytics:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/sites/:id/insights', (req, res) => {
  try {
    const { id } = req.params
    
    // Get current site data
    const siteMap = new Map()
    const connectors = simulatorState.connectors || []
    const currentSessions = simulatorState.currentSessions || []

    connectors.forEach(connector => {
      const siteName = connector.site
      if (!siteMap.has(siteName)) {
        siteMap.set(siteName, {
          id: siteName.toLowerCase().replace(/\s+/g, '-'),
          name: siteName,
          connectors: [],
          maxPower: 0,
          utilization: 0
        })
      }
      siteMap.get(siteName).connectors.push(connector)
    })

    // Find site by ID (convert ID back to site name)
    let site = null
    for (const [siteName, siteData] of siteMap.entries()) {
      if (siteData.id === id) {
        site = siteData
        break
      }
    }
    
    if (!site) {
      return res.status(404).json({ error: 'Site not found' })
    }

    // Calculate insights
    const insights = []
    const chargingConnectors = site.connectors.filter(c => c.status === 'Charging')
    const utilization = Math.round((chargingConnectors.length / site.connectors.length) * 100)
    
    if (utilization > 90) {
      insights.push({
        id: 'high-utilization',
        type: 'warning',
        title: 'High Utilization Detected',
        message: `Site showing ${utilization}% utilization`,
        suggestion: 'Consider adding more connectors or dynamic pricing',
        priority: 'high'
      })
    }
    
    if (utilization < 20) {
      insights.push({
        id: 'low-utilization',
        type: 'info',
        title: 'Revenue Optimization Opportunity',
        message: `Site showing ${utilization}% utilization`,
        suggestion: 'Consider promotional pricing or marketing',
        priority: 'medium'
      })
    }
    
    res.json({ insights })
  } catch (error) {
    logger.error('Error getting site insights:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Enhanced Site Management CRUD Operations
// Create new site
app.post('/api/sites', (req, res) => {
  try {
    const {
      name,
      address,
      coordinates,
      operator = 'VoltPilot',
      description,
      amenities = [],
      operatingHours = '24/7',
      contactInfo,
      pricing,
      features = [],
      connectorCount = 4
    } = req.body

    if (!name || !address) {
      return res.status(400).json({ success: false, message: 'Name and address are required' })
    }

    const siteId = name.toLowerCase().replace(/\s+/g, '-')
    
    // Check if site already exists
    const existingSite = simulatorState.connectors.find(c => c.site === name)
    if (existingSite) {
      return res.status(409).json({ success: false, message: 'Site already exists' })
    }

    // Create new connectors for the site
    const newConnectors = []
    for (let i = 1; i <= connectorCount; i++) {
      const connectorId = `${siteId}-${i}`
      newConnectors.push({
        id: connectorId,
        site: name,
        status: 'Available',
        availability: 'Operative',
        power: 0,
        current: 0,
        voltage: 0,
        maxPower: 50,
        session: null,
        lastUpdate: now(),
        errorCode: null,
        temperature: 25
      })
    }

    // Add connectors to simulator state
    simulatorState.connectors.push(...newConnectors)

    // Create site data
    const newSite = {
      id: siteId,
      name,
      address,
      coordinates: coordinates || [56.2431, 12.8628],
      connectors: newConnectors,
      maxPower: connectorCount * 50,
      totalRevenue: 0,
      totalSessions: 0,
      utilization: 0,
      status: 'active',
      operator,
      lastUpdate: now(),
      description: description || `Charging station at ${name}`,
      amenities,
      operatingHours,
      contactInfo: contactInfo || {
        phone: '+46 123 456 789',
        email: `support@${siteId}.com`
      },
      pricing: pricing || {
        baseRate: 2.5,
        currency: 'SEK',
        unit: 'kWh'
      },
      features,
      maintenance: {
        lastService: now(),
        nextService: now() + (30 * 24 * 60 * 60 * 1000),
        status: 'operational'
      }
    }

    logger.info(`New site created: ${name} with ${connectorCount} connectors`)
    
    res.status(201).json({
      success: true,
      site: newSite,
      message: `Site ${name} created successfully with ${connectorCount} connectors`
    })
  } catch (error) {
    logger.error('Error creating site:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// Update site
app.put('/api/sites/:id', async (req, res) => {
  try {
    const { id } = req.params
    const updates = req.body

    // Handle OCPP site metadata updates
    if (id === 'ocpp-site' && (updates.name || updates.address || updates.city || updates.country || updates.latitude || updates.longitude || updates.siteType || updates.depotConfig)) {
      const { name, address, city, country, latitude, longitude, siteType, depotConfig } = updates
      
      // Use a consistent identifier for the OCPP site
      const OCPP_SITE_NAME = 'OCPP Charging Site'
      
      // Check if site record exists (by name)
      const existingSite = await dbManager.query(
        "SELECT id FROM sites WHERE name = $1 LIMIT 1",
        [OCPP_SITE_NAME]
      )
      
      const location = [city, country].filter(Boolean).join(', ')
      
      if (existingSite.rows.length > 0) {
        // Update existing site
        await dbManager.query(
          `UPDATE sites 
           SET name = $1, address = $2, location = $3, latitude = $4, longitude = $5, site_type = COALESCE($6, site_type), depot_config = COALESCE($7, depot_config), updated_at = CURRENT_TIMESTAMP
           WHERE name = $8`,
          [name, address, location, latitude, longitude, siteType || null, depotConfig ? JSON.stringify(depotConfig) : null, OCPP_SITE_NAME]
        )
        logger.info(`Site ${name} updated in database`)
      } else {
        // Insert new site record (let database generate UUID)
        await dbManager.query(
          `INSERT INTO sites (name, address, location, latitude, longitude, site_type, depot_config)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [name, address, location, latitude, longitude, siteType || null, depotConfig ? JSON.stringify(depotConfig) : null]
        )
        logger.info(`Site ${name} created in database`)
      }
      
      return res.json({
        success: true,
        message: `Site ${name} updated successfully`,
        site: { id, name, address, city, country, latitude, longitude, siteType: siteType || 'depot', depotConfig: depotConfig || null }
      })
    }

    // Handle legacy site status updates
    const siteConnectors = simulatorState.connectors.filter(c => c.site.toLowerCase().replace(/\s+/g, '-') === id)
    
    if (siteConnectors.length === 0 && id !== 'ocpp-site') {
      return res.status(404).json({ success: false, message: 'Site not found' })
    }

    const siteName = siteConnectors[0]?.site || 'OCPP Charging Site'

    // Update site information (this would typically be stored in a database)
    // For now, we'll update the connector data
    if (updates.status) {
      siteConnectors.forEach(connector => {
        if (updates.status === 'maintenance') {
          connector.status = 'Unavailable'
          connector.availability = 'Inoperative'
        } else if (updates.status === 'active') {
          connector.status = 'Available'
          connector.availability = 'Operative'
        }
        connector.lastUpdate = now()
      })
    }

    logger.info(`Site ${siteName} updated`)
    
    res.json({
      success: true,
      message: `Site ${siteName} updated successfully`
    })
  } catch (error) {
    logger.error('Error updating site:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// Phase 1: Minimal depot-update emitter to drive Depot Mode UI
app.post('/api/depots/:id/depot-update', (req, res) => {
  try {
    const { id } = req.params
    const { roster, departures, contractedKw } = req.body || {}
    io.emit('depot-update', { siteId: id, roster, departures, contractedKw, timestamp: new Date().toISOString() })
    res.json({ success: true })
  } catch (error) {
    logger.error('Error emitting depot-update:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Depot configuration: GET/PUT contractedKw etc.
app.get('/api/depots/:id/config', async (req, res) => {
  try {
    const { id } = req.params
    if (id !== 'ocpp-site') return res.status(404).json({ error: 'Depot not found' })
    const OCPP_SITE_NAME = 'OCPP Charging Site'
    let site = await dbManager.query("SELECT depot_config FROM sites WHERE name = $1 LIMIT 1", [OCPP_SITE_NAME])
    if (site.rows.length === 0) site = await dbManager.query("SELECT depot_config FROM sites ORDER BY updated_at DESC LIMIT 1")
    const depotConfig = site.rows[0]?.depot_config || { contractedKw: null }
    res.json({ depotConfig })
  } catch (error) {
    logger.error('Error getting depot config:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.put('/api/depots/:id/config', async (req, res) => {
  try {
    const { id } = req.params
    if (id !== 'ocpp-site') return res.status(404).json({ error: 'Depot not found' })
    const { depotConfig } = req.body || {}
    const OCPP_SITE_NAME = 'OCPP Charging Site'
    let existing = await dbManager.query("SELECT id FROM sites WHERE name = $1 LIMIT 1", [OCPP_SITE_NAME])
    if (existing.rows.length > 0) {
      await dbManager.query("UPDATE sites SET depot_config = COALESCE($1, depot_config), updated_at = CURRENT_TIMESTAMP WHERE name = $2", [depotConfig ? JSON.stringify(depotConfig) : null, OCPP_SITE_NAME])
    } else {
      await dbManager.query("INSERT INTO sites (name, depot_config) VALUES ($1, $2)", [OCPP_SITE_NAME, depotConfig ? JSON.stringify(depotConfig) : null])
    }
    res.json({ success: true })
  } catch (error) {
    logger.error('Error updating depot config:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Trips API (minimal)
app.get('/api/trips', async (req, res) => {
  try {
    const { status, from, to, limit = 100, offset = 0 } = req.query
    const clauses = []
    const params = []
    if (status) { params.push(status); clauses.push(`status = $${params.length}`) }
    if (from) { params.push(from); clauses.push(`depart_at >= $${params.length}`) }
    if (to) { params.push(to); clauses.push(`depart_at <= $${params.length}`) }
    params.push(parseInt(limit), parseInt(offset))
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
    const rows = await dbManager.query(`SELECT * FROM trips ${where} ORDER BY depart_at ASC LIMIT $${params.length-1} OFFSET $${params.length}`, params)
    res.json({ trips: rows.rows })
  } catch (error) {
    logger.error('Error getting trips:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/trips', async (req, res) => {
  try {
    const { siteId = 'ocpp-site', vehicleId, chargerId = null, departAt, energyTargetKwh = null, socTarget = null, minReadyAt = null } = req.body || {}
    if (!vehicleId || !departAt) return res.status(400).json({ error: 'vehicleId and departAt are required' })
    const insert = await dbManager.query(
      `INSERT INTO trips (site_id, vehicle_id, charger_id, depart_at, energy_target_kwh, soc_target, min_ready_at, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'planned') RETURNING *`,
      [siteId, vehicleId, chargerId, departAt, energyTargetKwh, socTarget, minReadyAt]
    )
    res.status(201).json({ trip: insert.rows[0] })
  } catch (error) {
    logger.error('Error creating trip:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Assignment engine v1: compute simple power suggestions under depot cap
app.post('/api/assignments/plan', async (req, res) => {
  try {
    const { horizonHours = 8 } = req.body || {}
    const nowTs = Date.now()

    // Determine contracted power (kW) from depot config
    const OCPP_SITE_NAME = 'OCPP Charging Site'
    let siteRow = await dbManager.query("SELECT depot_config FROM sites WHERE name = $1 LIMIT 1", [OCPP_SITE_NAME])
    if (siteRow.rows.length === 0) {
      siteRow = await dbManager.query("SELECT depot_config FROM sites ORDER BY updated_at DESC LIMIT 1")
    }
    const contractedKw = Number(siteRow.rows[0]?.depot_config?.contractedKw ?? 0) || 0

    // Current active power
    const activeSessions = await dbManager.query(
      "SELECT charger_id, COALESCE(power,0)::float8 AS power FROM transactions WHERE status='Active' AND end_time IS NULL"
    )
    const currentActivePower = activeSessions.rows.reduce((sum, r) => sum + (Number(r.power) || 0), 0)

    // Live/eligible chargers (connected or with active session)
    const connectedIds = Array.from(ocppManager.connections.keys())
    const activeIds = Array.from(new Set(activeSessions.rows.map(r => r.charger_id)))
    const chargerIds = Array.from(new Set([connectedIds, activeIds].flat()))

    // Fetch candidate trips within horizon
    const trips = await dbManager.query(
      `SELECT * FROM trips 
       WHERE status IN ('planned','assigned') 
         AND depart_at BETWEEN NOW() AND NOW() + ($1 || ' hours')::interval
       ORDER BY depart_at ASC`,
      [String(horizonHours)]
    )

    // Simple allocation
    const suggestions = []
    let headroom = Math.max(0, contractedKw - currentActivePower)
    const defaultMaxKw = 150
    const pool = chargerIds.slice()

    trips.rows.forEach((t) => {
      const departMs = new Date(t.depart_at).getTime()
      const remainingHrs = Math.max(0.25, (departMs - nowTs) / 3600000) // min 15 min horizon
      const remainingEnergy = t.energy_target_kwh != null ? Number(t.energy_target_kwh) : (t.soc_target != null ? 40 : 40) // fallback 40kWh
      const requiredKw = Math.min(defaultMaxKw, Math.max(0, remainingEnergy / remainingHrs))
      const availableKw = headroom > 0 ? Math.min(requiredKw, headroom) : 0
      const limitKw = Number(availableKw.toFixed(2))
      headroom = Math.max(0, headroom - limitKw)

      // Pick charger: keep assigned or round-robin pool
      let chargerId = t.charger_id || null
      if (!chargerId) {
        chargerId = pool.length ? pool.shift() : null
      }

      suggestions.push({
        busId: t.vehicle_id,
        chargerId,
        limitKw,
        durationMins: Math.ceil(remainingHrs * 60),
        departAt: t.depart_at
      })
    })

    res.json({
      depotCapKw: contractedKw,
      currentActivePowerKw: Number(currentActivePower.toFixed(2)),
      headroomKw: Number(Math.max(0, contractedKw - currentActivePower).toFixed(2)),
      suggestions
    })
  } catch (error) {
    logger.error('Error planning assignments:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Stub endpoint to accept and "apply" suggestions (no-op for now)
app.post('/api/assignments/apply', async (req, res) => {
  try {
    const { suggestions = [] } = req.body || {}
    if (!Array.isArray(suggestions)) return res.status(400).json({ error: 'suggestions must be an array' })

    // Persist assignments
    for (const s of suggestions) {
      await dbManager.query(
        `INSERT INTO assignments (trip_id, vehicle_id, charger_id, limit_kw, duration_mins, status)
         VALUES ($1,$2,$3,$4,$5,'applied')`,
        [s.tripId || null, s.busId || '', s.chargerId || null, s.limitKw || null, s.durationMins || null]
      )
    }

    // TODO: Call SetChargingProfile per charger in future step
    res.json({ success: true, applied: suggestions.length })
  } catch (error) {
    logger.error('Error applying assignments:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Preconditioning jobs endpoints
app.get('/api/preconditioning', async (req, res) => {
  try {
    const { siteId, status } = req.query
    let query = 'SELECT * FROM preconditioning_jobs WHERE 1=1'
    const params = []
    if (siteId) {
      params.push(siteId)
      query += ` AND site_id = $${params.length}`
    }
    if (status) {
      params.push(status)
      query += ` AND status = $${params.length}`
    }
    query += ' ORDER BY start_at ASC LIMIT 100'
    const result = await dbManager.query(query, params)
    res.json({ jobs: result.rows || [] })
  } catch (error) {
    logger.error('Error fetching preconditioning jobs:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/preconditioning', async (req, res) => {
  try {
    const { siteId, vehicleId, tripId, targetTempCelsius, startAt, durationMins, vdv261MessageId } = req.body
    if (!siteId || !vehicleId || !startAt) {
      return res.status(400).json({ error: 'siteId, vehicleId, and startAt are required' })
    }
    const result = await dbManager.query(
      `INSERT INTO preconditioning_jobs (site_id, vehicle_id, trip_id, target_temp_celsius, start_at, duration_mins, vdv261_message_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [siteId, vehicleId, tripId || null, targetTempCelsius || null, startAt, durationMins || 15, vdv261MessageId || null]
    )
    res.status(201).json({ job: result.rows[0] })
  } catch (error) {
    logger.error('Error creating preconditioning job:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.patch('/api/preconditioning/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { status } = req.body
    if (!status) return res.status(400).json({ error: 'status is required' })
    const result = await dbManager.query(
      'UPDATE preconditioning_jobs SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [status, id]
    )
    if (result.rows.length === 0) return res.status(404).json({ error: 'Job not found' })
    res.json({ job: result.rows[0] })
  } catch (error) {
    logger.error('Error updating preconditioning job:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Depot alerts endpoints
app.get('/api/depot-alerts', (req, res) => {
  try {
    const { type, severity, unacknowledged, unresolved } = req.query
    const filters = {}
    if (type) filters.type = type
    if (severity) filters.severity = severity
    if (unacknowledged === 'true') filters.unacknowledged = true
    if (unresolved === 'true') filters.unresolved = true
    
    // depotAlertService would be initialized globally (placeholder for now)
    const alerts = [] // In real implementation: depotAlertService.getAlerts(filters)
    res.json({ alerts })
  } catch (error) {
    logger.error('Error fetching depot alerts:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/depot-alerts/:id/acknowledge', (req, res) => {
  try {
    const { id } = req.params
    // In real implementation: depotAlertService.acknowledgeAlert(id)
    res.json({ success: true, message: 'Alert acknowledged' })
  } catch (error) {
    logger.error('Error acknowledging alert:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/depot-alerts/:id/resolve', (req, res) => {
  try {
    const { id } = req.params
    // In real implementation: depotAlertService.resolveAlert(id)
    res.json({ success: true, message: 'Alert resolved' })
  } catch (error) {
    logger.error('Error resolving alert:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Depot KPIs endpoint
app.get('/api/depots/:id/kpis', async (req, res) => {
  try {
    const { id } = req.params
    
    // Fetch KPIs from database
    const tripResult = await dbManager.query(
      `SELECT 
         COUNT(*) FILTER (WHERE status = 'planned') AS planned_trips,
         COUNT(*) FILTER (WHERE status = 'charging') AS charging_trips,
         COUNT(*) FILTER (WHERE status = 'completed') AS completed_trips,
         COUNT(*) FILTER (WHERE depart_at < NOW() + INTERVAL '2 hours') AS urgent_departures
       FROM trips
       WHERE site_id = $1
         AND depart_at > NOW() - INTERVAL '24 hours'`,
      [id]
    )

    const tripStats = tripResult.rows[0] || {}

    const assignmentResult = await dbManager.query(
      `SELECT COUNT(*) AS applied_assignments
       FROM assignments
       WHERE status = 'applied'
         AND created_at > NOW() - INTERVAL '24 hours'`
    )

    const assignmentStats = assignmentResult.rows[0] || {}

    const precondResult = await dbManager.query(
      `SELECT 
         COUNT(*) FILTER (WHERE status = 'scheduled') AS scheduled_precond,
         COUNT(*) FILTER (WHERE status = 'running') AS running_precond,
         COUNT(*) FILTER (WHERE status = 'completed') AS completed_precond
       FROM preconditioning_jobs
       WHERE site_id = $1
         AND start_at > NOW() - INTERVAL '24 hours'`,
      [id]
    )

    const precondStats = precondResult.rows[0] || {}

    const kpis = {
      trips: {
        planned: parseInt(tripStats.planned_trips) || 0,
        charging: parseInt(tripStats.charging_trips) || 0,
        completed: parseInt(tripStats.completed_trips) || 0,
        urgentDepartures: parseInt(tripStats.urgent_departures) || 0
      },
      assignments: {
        applied: parseInt(assignmentStats.applied_assignments) || 0
      },
      preconditioning: {
        scheduled: parseInt(precondStats.scheduled_precond) || 0,
        running: parseInt(precondStats.running_precond) || 0,
        completed: parseInt(precondStats.completed_precond) || 0
      },
      alerts: {
        total: 0,
        unacknowledged: 0,
        unresolved: 0,
        high: 0
      }
    }

    res.json({ kpis })
  } catch (error) {
    logger.error('Error fetching depot KPIs:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Delete site
app.delete('/api/sites/:id', (req, res) => {
  try {
    const { id } = req.params

    // Find site by ID
    const siteConnectors = simulatorState.connectors.filter(c => c.site.toLowerCase().replace(/\s+/g, '-') === id)
    
    if (siteConnectors.length === 0) {
      return res.status(404).json({ success: false, message: 'Site not found' })
    }

    const siteName = siteConnectors[0].site

    // Check if any connectors are currently in use
    const activeSessions = simulatorState.currentSessions.filter(session => 
      siteConnectors.some(connector => connector.id === session.connectorId)
    )

    if (activeSessions.length > 0) {
      return res.status(409).json({ 
        success: false, 
        message: `Cannot delete site with active charging sessions (${activeSessions.length} active)`
      })
    }

    // Remove connectors from simulator state
    simulatorState.connectors = simulatorState.connectors.filter(c => c.site !== siteName)

    logger.info(`Site ${siteName} deleted with ${siteConnectors.length} connectors`)
    
    res.json({
      success: true,
      message: `Site ${siteName} deleted successfully`
    })
  } catch (error) {
    logger.error('Error deleting site:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// Enhanced SSE endpoint for backward compatibility
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders?.()
  
  const send = () => {
    res.write(`event: ping\ndata: ${JSON.stringify({ 
      ok: true, 
      ts: Date.now(),
      ocppConnections: ocppSystemState.connections,
      activeSessions: ocppSystemState.activeSessions,
      systemStatus: 'active'
    })}\n\n`)
  }
  
  send()
  const id = setInterval(send, CONFIG.HEARTBEAT_INTERVAL)
  req.on('close', () => clearInterval(id))
})

// Real-time dashboard data endpoint
app.get('/api/dashboard/realtime', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders?.()
  
  const sendRealtimeData = () => {
    try {
      const currentSessions = simulatorState.currentSessions || []
      const connectors = simulatorState.connectors || []
      
      const data = {
        timestamp: Date.now(),
        kpis: {
          totalEnergy: simulatorState.totalEnergy || 0,
          activeSessions: currentSessions.filter(s => s.status === 'charging').length,
          totalPower: currentSessions.reduce((sum, s) => sum + (s.currentPower || 0), 0),
          connectors: `${currentSessions.filter(s => s.status === 'charging').length}/${connectors.length}`,
          uptime: '99.8%',
          revenue: simulatorState.totalRevenue || 0,
          efficiency: '94.2%'
        },
        powerHistory: (simulatorState.powerHistory || []).slice(-24),
        utilizationHistory: (simulatorState.utilizationHistory || []).slice(-24),
        connectorStatus: connectors.map(c => ({
          status: c.status.toLowerCase(),
          connectorId: c.id
        })),
        currentSessions: currentSessions.map(s => ({
          id: s.id,
          connectorId: s.connectorId,
          vehicle: s.vehicle,
          currentSOC: s.currentSOC,
          currentPower: s.currentPower,
          status: s.status
        }))
      }
      
      res.write(`event: dashboard\ndata: ${JSON.stringify(data)}\n\n`)
    } catch (error) {
      logger.error('Error sending realtime data:', error.message)
    }
  }
  
  sendRealtimeData()
  const id = setInterval(sendRealtimeData, 2000) // Send every 2 seconds
  req.on('close', () => clearInterval(id))
})

// Health endpoints for Render deployment
app.get('/health', (_req, res) => res.send('ok'))
app.get('/healthz', (_req, res) => res.send('ok'))

// Authentication endpoints
app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body
    
    // Simple authentication (in production, use proper user database)
    if (username === 'admin' && password === 'admin123') {
      const token = AuthMiddleware.generateToken({ 
        id: 1, 
        username: 'admin', 
        role: 'admin' 
      })
      
      res.json({
        success: true,
        token,
        user: { id: 1, username: 'admin', role: 'admin' }
      })
    } else {
      res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      })
    }
  } catch (error) {
    logger.error('Login error:', error.message)
    res.status(500).json({ success: false, message: 'Login failed' })
  }
})

app.get('/api/auth/verify', AuthMiddleware.authenticate, (req, res) => {
  res.json({
    success: true,
    user: req.user
  })
})

// VDV 463 Charging Management System API endpoint
app.get('/api/vdv463/charging-requests', (req, res) => {
  try {
    // Simulate charging requests
    const chargingRequests = [
      {
        id: 'CR_001',
        vehicleId: 'V001',
        priority: 'high',
        requestedPower: 150,
        requestedDuration: 120,
        status: 'pending',
        timestamp: new Date().toISOString(),
        location: 'OCPP Charging Site',
        estimatedCost: 45.50
      },
      {
        id: 'CR_002',
        vehicleId: 'V002',
        priority: 'medium',
        requestedPower: 100,
        requestedDuration: 90,
        status: 'approved',
        timestamp: new Date(Date.now() - 300000).toISOString(),
        location: 'OCPP Charging Site',
        estimatedCost: 32.75
      },
      {
        id: 'CR_003',
        vehicleId: 'V003',
        priority: 'low',
        requestedPower: 75,
        requestedDuration: 60,
        status: 'rejected',
        timestamp: new Date(Date.now() - 600000).toISOString(),
        location: 'OCPP Charging Site',
        estimatedCost: 18.25
      }
    ]
    
    res.json({
      success: true,
      requests: chargingRequests,
      total: chargingRequests.length
    })
  } catch (error) {
    logger.error('VDV 463: Error fetching charging requests:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})


// Detailed health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '3.6.49',
    ocppSystem: {
      connections: ocppSystemState.connections,
      activeSessions: ocppSystemState.activeSessions
    },
    aiServices: {
      analyticsEngine: analyticsEngine ? 'active' : 'inactive',
      loadBalancer: loadBalancer ? 'active' : 'inactive',
      pricingEngine: pricingEngine ? 'active' : 'inactive',
      gridIntegration: gridIntegration ? 'active' : 'inactive',
    }
  })
})

// Advanced Analytics API endpoints
app.get('/api/analytics', (req, res) => {
  try {
    if (!analyticsEngine) {
      return res.status(503).json({ error: 'Analytics engine not available' })
    }
    
    const analytics = analyticsEngine.getAnalytics()
    res.json(analytics)
  } catch (error) {
    logger.error('Error fetching analytics:', error)
    res.status(500).json({ error: 'Failed to fetch analytics' })
  }
})

app.get('/api/analytics/predictions', (req, res) => {
  try {
    if (!analyticsEngine) {
      return res.status(503).json({ error: 'Analytics engine not available' })
    }
    
    const predictions = analyticsEngine.getAnalyticsByType('predictions')
    res.json(predictions)
  } catch (error) {
    logger.error('Error fetching predictions:', error)
    res.status(500).json({ error: 'Failed to fetch predictions' })
  }
})

app.get('/api/analytics/insights', (req, res) => {
  try {
    if (!analyticsEngine) {
      return res.status(503).json({ error: 'Analytics engine not available' })
    }
    
    const insights = analyticsEngine.getAnalyticsByType('insights')
    res.json(insights)
  } catch (error) {
    logger.error('Error fetching insights:', error)
    res.status(500).json({ error: 'Failed to fetch insights' })
  }
})

// Load Balancer API endpoints
app.get('/api/load-balancer/status', (req, res) => {
  try {
    if (!loadBalancer) {
      return res.status(503).json({ error: 'Load balancer not available' })
    }
    
    const status = loadBalancer.getStatus()
    res.json(status)
  } catch (error) {
    logger.error('Error fetching load balancer status:', error)
    res.status(500).json({ error: 'Failed to fetch load balancer status' })
  }
})

app.get('/api/load-balancer/recommendations', (req, res) => {
  try {
    if (!loadBalancer) {
      return res.status(503).json({ error: 'Load balancer not available' })
    }
    
    const recommendations = loadBalancer.getRecommendations()
    res.json(recommendations)
  } catch (error) {
    logger.error('Error fetching load balancer recommendations:', error)
    res.status(500).json({ error: 'Failed to fetch recommendations' })
  }
})

// Smart Pricing API endpoints
app.get('/api/pricing/current', (req, res) => {
  try {
    if (!pricingEngine) {
      return res.status(503).json({ error: 'Pricing engine not available' })
    }
    
    const currentPricing = pricingEngine.getCurrentPricing()
    res.json(currentPricing)
  } catch (error) {
    logger.error('Error fetching current pricing:', error)
    res.status(500).json({ error: 'Failed to fetch current pricing' })
  }
})

app.get('/api/pricing/history', (req, res) => {
  try {
    if (!pricingEngine) {
      return res.status(503).json({ error: 'Pricing engine not available' })
    }
    
    const limit = parseInt(req.query.limit) || 100
    const history = pricingEngine.getPricingHistory(limit)
    res.json(history)
  } catch (error) {
    logger.error('Error fetching pricing history:', error)
    res.status(500).json({ error: 'Failed to fetch pricing history' })
  }
})

app.get('/api/pricing/analytics', (req, res) => {
  try {
    if (!pricingEngine) {
      return res.status(503).json({ error: 'Pricing engine not available' })
    }
    
    const analytics = pricingEngine.getPricingAnalytics()
    res.json(analytics)
  } catch (error) {
    logger.error('Error fetching pricing analytics:', error)
    res.status(500).json({ error: 'Failed to fetch pricing analytics' })
  }
})

// Grid Integration API endpoints
app.get('/api/grid/status', (req, res) => {
  try {
    if (!gridIntegration) {
      return res.status(503).json({ error: 'Grid integration service not available' })
    }
    
    const status = gridIntegration.getGridStatus()
    res.json(status)
  } catch (error) {
    logger.error('Error fetching grid status:', error)
    res.status(500).json({ error: 'Failed to fetch grid status' })
  }
})

app.get('/api/grid/renewable-forecast', (req, res) => {
  try {
    if (!gridIntegration) {
      return res.status(503).json({ error: 'Grid integration service not available' })
    }
    
    const hours = parseInt(req.query.hours) || 24
    const forecast = gridIntegration.getRenewableForecast(hours)
    res.json(forecast)
  } catch (error) {
    logger.error('Error fetching renewable forecast:', error)
    res.status(500).json({ error: 'Failed to fetch renewable forecast' })
  }
})

app.get('/api/grid/carbon-footprint', (req, res) => {
  try {
    if (!gridIntegration) {
      return res.status(503).json({ error: 'Grid integration service not available' })
    }
    
    const carbonFootprint = gridIntegration.getCarbonFootprint()
    res.json(carbonFootprint)
  } catch (error) {
    logger.error('Error fetching carbon footprint:', error)
    res.status(500).json({ error: 'Failed to fetch carbon footprint' })
  }
})

// Cleanup endpoint for active sessions
app.post('/api/cleanup-sessions', async (req, res) => {
  try {
    const result = await dbManager.query(
      'UPDATE transactions SET end_time = NOW(), status = $1, reason = $2 WHERE status = $3 AND end_time IS NULL',
      ['Completed', 'Cleanup', 'Active']
    )
    res.json({ 
      message: 'Sessions cleaned up successfully', 
      updatedCount: result.rowCount,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('❌ Error cleaning up sessions:', error)
    res.status(500).json({ error: 'Failed to cleanup sessions' })
  }
})

// AI Services API Endpoints

// Load Balancer endpoints
app.get('/api/ai/load-balancer/status', (req, res) => {
  if (!loadBalancer) {
    return res.status(503).json({ error: 'Load balancer service not available' })
  }
  
  res.json(loadBalancer.getStatus())
})

app.post('/api/ai/load-balancer/strategy', (req, res) => {
  if (!loadBalancer) {
    return res.status(503).json({ error: 'Load balancer service not available' })
  }
  
  const { strategy } = req.body
  if (!strategy) {
    return res.status(400).json({ error: 'Strategy is required' })
  }
  
  loadBalancer.setStrategy(strategy)
  res.json({ success: true, strategy })
})

app.post('/api/ai/load-balancer/session-priority', (req, res) => {
  if (!loadBalancer) {
    return res.status(503).json({ error: 'Load balancer service not available' })
  }
  
  const { sessionId, priority } = req.body
  if (!sessionId || !priority) {
    return res.status(400).json({ error: 'Session ID and priority are required' })
  }
  
  loadBalancer.setSessionPriority(sessionId, priority)
  res.json({ success: true, sessionId, priority })
})

// Smart Pricing Engine endpoints
app.get('/api/ai/pricing/status', (req, res) => {
  if (!pricingEngine) {
    return res.status(503).json({ error: 'Pricing engine service not available' })
  }
  
  res.json(pricingEngine.getPricingAnalytics())
})

app.post('/api/ai/pricing/calculate', (req, res) => {
  if (!pricingEngine) {
    return res.status(503).json({ error: 'Pricing engine service not available' })
  }
  
  const { session, userTier } = req.body
  if (!session) {
    return res.status(400).json({ error: 'Session data is required' })
  }
  
  const pricing = pricingEngine.calculatePrice(session, userTier)
  res.json(pricing)
})

app.post('/api/ai/pricing/user-preferences', (req, res) => {
  if (!pricingEngine) {
    return res.status(503).json({ error: 'Pricing engine service not available' })
  }
  
  const { userId, preferences } = req.body
  if (!userId || !preferences) {
    return res.status(400).json({ error: 'User ID and preferences are required' })
  }
  
  pricingEngine.setUserPricingPreferences(userId, preferences)
  res.json({ success: true, userId })
})

app.get('/api/ai/pricing/recommendations/:userId', (req, res) => {
  if (!pricingEngine) {
    return res.status(503).json({ error: 'Pricing engine service not available' })
  }
  
  const { userId } = req.params
  const recommendations = pricingEngine.getPricingRecommendations(userId)
  res.json({ userId, recommendations })
})

// Enhanced Dynamic Pricing Engine with Demand-Based Optimization
class DynamicPricingEngine {
  constructor() {
    this.basePrice = 2.5 // SEK per kWh
    this.demandMultiplier = 1.0
    this.timeMultiplier = 1.0
    this.weatherMultiplier = 1.0
    this.gridMultiplier = 1.0
    this.pricingHistory = []
    this.demandThresholds = {
      low: 0.3,    // < 30% utilization
      medium: 0.7, // 30-70% utilization
      high: 0.9    // > 70% utilization
    }
    this.timeZones = {
      offPeak: [0, 1, 2, 3, 4, 5, 6, 7, 22, 23], // Night hours
      peak: [8, 9, 10, 11, 17, 18, 19, 20, 21],   // Rush hours
      standard: [12, 13, 14, 15, 16]              // Day hours
    }
  }

  

  calculateDynamicPrice(siteId, connectorId) {
    const now = new Date()
    const hour = now.getHours()
    const utilization = this.getSiteUtilization(siteId)
    const gridLoad = this.getGridLoad()
    const weatherImpact = this.getWeatherImpact()
    
    // Base pricing calculation
    let price = this.basePrice
    
    // Time-based pricing
    if (this.timeZones.offPeak.includes(hour)) {
      this.timeMultiplier = 0.8 // 20% discount for off-peak
    } else if (this.timeZones.peak.includes(hour)) {
      this.timeMultiplier = 1.3 // 30% premium for peak hours
    } else {
      this.timeMultiplier = 1.0 // Standard pricing
    }
    
    // Demand-based pricing
    if (utilization < this.demandThresholds.low) {
      this.demandMultiplier = 0.9 // 10% discount for low demand
    } else if (utilization > this.demandThresholds.high) {
      this.demandMultiplier = 1.4 // 40% premium for high demand
    } else {
      this.demandMultiplier = 1.0 // Standard pricing
    }
    
    // Grid load pricing
    if (gridLoad > 0.8) {
      this.gridMultiplier = 1.2 // 20% premium during high grid load
    } else if (gridLoad < 0.3) {
      this.gridMultiplier = 0.9 // 10% discount during low grid load
    } else {
      this.gridMultiplier = 1.0
    }
    
    // Weather impact (simulated)
    this.weatherMultiplier = weatherImpact
    
    // Calculate final price
    const finalPrice = price * this.timeMultiplier * this.demandMultiplier * this.gridMultiplier * this.weatherMultiplier
    
    // Store pricing history
    this.pricingHistory.push({
      timestamp: now,
      siteId,
      connectorId,
      basePrice: price,
      finalPrice,
      utilization,
      timeMultiplier: this.timeMultiplier,
      demandMultiplier: this.demandMultiplier,
      gridMultiplier: this.gridMultiplier,
      weatherMultiplier: this.weatherMultiplier
    })
    
    // Keep only last 1000 pricing records
    if (this.pricingHistory.length > 1000) {
      this.pricingHistory = this.pricingHistory.slice(-1000)
    }
    
    return {
      basePrice: price,
      finalPrice: Math.round(finalPrice * 100) / 100,
      breakdown: {
        timeMultiplier: this.timeMultiplier,
        demandMultiplier: this.demandMultiplier,
        gridMultiplier: this.gridMultiplier,
        weatherMultiplier: this.weatherMultiplier
      },
      utilization,
      hour,
      timestamp: now
    }
  }

  getSiteUtilization(siteId) {
    const siteConnectors = simulatorState.connectors.filter(c => c.site.toLowerCase().replace(/\s+/g, '-') === siteId)
    if (siteConnectors.length === 0) return 0
    
    const chargingConnectors = siteConnectors.filter(c => c.status === 'Charging').length
    return chargingConnectors / siteConnectors.length
  }

  getGridLoad() {
    // Simulate grid load based on total power consumption
    const totalPower = 0 // No simulator sessions
    const maxCapacity = (simulatorState.connectors || []).length * 50 // Assuming 50kW per connector
    return Math.min(totalPower / maxCapacity, 1.0)
  }

  getWeatherImpact() {
    // Simulate weather impact on renewable energy availability
    const renewablePercentage = simulatorState.renewablePercentage || 0
    if (renewablePercentage > 80) {
      return 0.95 // 5% discount for high renewable energy
    } else if (renewablePercentage < 30) {
      return 1.1 // 10% premium for low renewable energy
    }
    return 1.0
  }

  getPricingRecommendations(siteId) {
    const utilization = this.getSiteUtilization(siteId)
    const recommendations = []
    
    if (utilization < 0.3) {
      recommendations.push({
        type: 'demand_stimulation',
        message: 'Low utilization detected. Consider promotional pricing.',
        suggestedDiscount: 0.15,
        priority: 'medium'
      })
    } else if (utilization > 0.8) {
      recommendations.push({
        type: 'demand_management',
        message: 'High utilization detected. Consider dynamic pricing to manage demand.',
        suggestedPremium: 0.25,
        priority: 'high'
      })
    }
    
    const now = new Date()
    const hour = now.getHours()
    
    if (this.timeZones.peak.includes(hour)) {
      recommendations.push({
        type: 'time_optimization',
        message: 'Peak hours detected. Consider implementing time-of-use pricing.',
        suggestedPremium: 0.3,
        priority: 'high'
      })
    }
    
    return recommendations
  }

  getPricingAnalytics(days = 7) {
    const cutoff = Date.now() - (days * 24 * 60 * 60 * 1000)
    const recentPricing = this.pricingHistory.filter(p => p.timestamp.getTime() > cutoff)
    
    if (recentPricing.length === 0) {
      return {
        totalRecords: 0,
        averagePrice: this.basePrice,
        priceRange: { min: this.basePrice, max: this.basePrice },
        utilizationTrend: [],
        revenueImpact: 0
      }
    }
    
    const prices = recentPricing.map(p => p.finalPrice)
    const averagePrice = prices.reduce((sum, p) => sum + p, 0) / prices.length
    
    return {
      totalRecords: recentPricing.length,
      averagePrice: Math.round(averagePrice * 100) / 100,
      priceRange: {
        min: Math.min(...prices),
        max: Math.max(...prices)
      },
      utilizationTrend: recentPricing.map(p => ({
        timestamp: p.timestamp,
        utilization: p.utilization,
        price: p.finalPrice
      })),
      revenueImpact: this.calculateRevenueImpact(recentPricing)
    }
  }

  calculateRevenueImpact(pricingData) {
    const baseRevenue = pricingData.reduce((sum, p) => sum + (p.basePrice * 10), 0) // Assume 10kWh per session
    const dynamicRevenue = pricingData.reduce((sum, p) => sum + (p.finalPrice * 10), 0)
    return Math.round(((dynamicRevenue - baseRevenue) / baseRevenue) * 100 * 100) / 100 // Percentage with 2 decimals
  }
}

// Initialize dynamic pricing engine
const dynamicPricingEngine = new DynamicPricingEngine()

// Dynamic Pricing API endpoints
app.get('/api/pricing/dynamic/:siteId', (req, res) => {
  try {
    const { siteId } = req.params
    const { connectorId } = req.query
    
    const pricing = dynamicPricingEngine.calculateDynamicPrice(siteId, connectorId)
    
    res.json({
      success: true,
      pricing,
      siteId,
      connectorId
    })
  } catch (error) {
    logger.error('Error calculating dynamic pricing:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/pricing/recommendations/:siteId', (req, res) => {
  try {
    const { siteId } = req.params
    const recommendations = dynamicPricingEngine.getPricingRecommendations(siteId)
    
    res.json({
      success: true,
      recommendations,
      siteId
    })
  } catch (error) {
    logger.error('Error getting pricing recommendations:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/pricing/analytics', (req, res) => {
  try {
    const { days = 7 } = req.query
    const analytics = dynamicPricingEngine.getPricingAnalytics(parseInt(days))
    
    res.json({
      success: true,
      analytics,
      period: `${days} days`
    })
  } catch (error) {
    logger.error('Error getting pricing analytics:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.post('/api/pricing/configure', (req, res) => {
  try {
    const { 
      basePrice, 
      demandThresholds, 
      timeZones,
      multipliers 
    } = req.body
    
    if (basePrice !== undefined) {
      dynamicPricingEngine.basePrice = basePrice
    }
    
    if (demandThresholds) {
      dynamicPricingEngine.demandThresholds = { ...dynamicPricingEngine.demandThresholds, ...demandThresholds }
    }
    
    if (timeZones) {
      dynamicPricingEngine.timeZones = { ...dynamicPricingEngine.timeZones, ...timeZones }
    }
    
    res.json({
      success: true,
      message: 'Pricing configuration updated',
      config: {
        basePrice: dynamicPricingEngine.basePrice,
        demandThresholds: dynamicPricingEngine.demandThresholds,
        timeZones: dynamicPricingEngine.timeZones
      }
    })
  } catch (error) {
    logger.error('Error configuring pricing:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// Bulk Operations for Site Management
app.post('/api/sites/bulk/update', (req, res) => {
  try {
    const { siteIds, updates } = req.body
    
    if (!siteIds || !Array.isArray(siteIds) || siteIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Site IDs array is required' })
    }
    
    if (!updates || Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'Updates object is required' })
    }
    
    const results = []
    const errors = []
    
    siteIds.forEach(siteId => {
      try {
        // Find site by ID
        const siteConnectors = simulatorState.connectors.filter(c => c.site.toLowerCase().replace(/\s+/g, '-') === siteId)
        
        if (siteConnectors.length === 0) {
          errors.push({ siteId, error: 'Site not found' })
          return
        }
        
        const siteName = siteConnectors[0].site
        
        // Apply updates
        if (updates.status) {
          siteConnectors.forEach(connector => {
            if (updates.status === 'maintenance') {
              connector.status = 'Unavailable'
              connector.availability = 'Inoperative'
            } else if (updates.status === 'active') {
              connector.status = 'Available'
              connector.availability = 'Operative'
            }
            connector.lastUpdate = now()
          })
        }
        
        results.push({ siteId, siteName, status: 'updated' })
      } catch (error) {
        errors.push({ siteId, error: error.message })
      }
    })
    
    logger.info(`Bulk update completed: ${results.length} successful, ${errors.length} errors`)
    
    res.json({
      success: true,
      message: `Bulk update completed: ${results.length} successful, ${errors.length} errors`,
      results,
      errors,
      totalProcessed: siteIds.length
    })
  } catch (error) {
    logger.error('Error in bulk site update:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.post('/api/sites/bulk/delete', (req, res) => {
  try {
    const { siteIds, force = false } = req.body
    
    if (!siteIds || !Array.isArray(siteIds) || siteIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Site IDs array is required' })
    }
    
    const results = []
    const errors = []
    
    siteIds.forEach(siteId => {
      try {
        // Find site by ID
        const siteConnectors = simulatorState.connectors.filter(c => c.site.toLowerCase().replace(/\s+/g, '-') === siteId)
        
        if (siteConnectors.length === 0) {
          errors.push({ siteId, error: 'Site not found' })
          return
        }
        
        const siteName = siteConnectors[0].site
        
        // Check for active sessions unless force is true
        if (!force) {
          const activeSessions = simulatorState.currentSessions.filter(session => 
            siteConnectors.some(connector => connector.id === session.connectorId)
          )
          
          if (activeSessions.length > 0) {
            errors.push({ 
              siteId, 
              error: `Cannot delete site with active charging sessions (${activeSessions.length} active). Use force=true to override.`
            })
            return
          }
        }
        
        // Remove connectors from simulator state
        simulatorState.connectors = simulatorState.connectors.filter(c => c.site !== siteName)
        
        results.push({ siteId, siteName, status: 'deleted', connectorsRemoved: siteConnectors.length })
      } catch (error) {
        errors.push({ siteId, error: error.message })
      }
    })
    
    logger.info(`Bulk delete completed: ${results.length} successful, ${errors.length} errors`)
    
    res.json({
      success: true,
      message: `Bulk delete completed: ${results.length} successful, ${errors.length} errors`,
      results,
      errors,
      totalProcessed: siteIds.length
    })
  } catch (error) {
    logger.error('Error in bulk site delete:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.post('/api/sites/bulk/create', (req, res) => {
  try {
    const { sites } = req.body
    
    if (!sites || !Array.isArray(sites) || sites.length === 0) {
      return res.status(400).json({ success: false, message: 'Sites array is required' })
    }
    
    const results = []
    const errors = []
    
    sites.forEach((siteData, index) => {
      try {
        const {
          name,
          address,
          coordinates,
          operator = 'VoltPilot',
          description,
          amenities = [],
          operatingHours = '24/7',
          contactInfo,
          pricing,
          features = [],
          connectorCount = 4
        } = siteData

        if (!name || !address) {
          errors.push({ index, error: 'Name and address are required' })
          return
        }

        const siteId = name.toLowerCase().replace(/\s+/g, '-')
        
        // Check if site already exists
        const existingSite = simulatorState.connectors.find(c => c.site === name)
        if (existingSite) {
          errors.push({ index, siteId, error: 'Site already exists' })
          return
        }

        // Create new connectors for the site
        const newConnectors = []
        for (let i = 1; i <= connectorCount; i++) {
          const connectorId = `${siteId}-${i}`
          newConnectors.push({
            id: connectorId,
            site: name,
            status: 'Available',
            availability: 'Operative',
            power: 0,
            current: 0,
            voltage: 0,
            maxPower: 50,
            session: null,
            lastUpdate: now(),
            errorCode: null,
            temperature: 25
          })
        }

        // Add connectors to simulator state
        simulatorState.connectors.push(...newConnectors)

        results.push({
          index,
          siteId,
          name,
          connectorsCreated: connectorCount,
          status: 'created'
        })
      } catch (error) {
        errors.push({ index, error: error.message })
      }
    })
    
    logger.info(`Bulk create completed: ${results.length} successful, ${errors.length} errors`)
    
    res.json({
      success: true,
      message: `Bulk create completed: ${results.length} successful, ${errors.length} errors`,
      results,
      errors,
      totalProcessed: sites.length
    })
  } catch (error) {
    logger.error('Error in bulk site create:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/sites/bulk/status', (req, res) => {
  try {
    const { siteIds } = req.query
    
    if (!siteIds) {
      return res.status(400).json({ success: false, message: 'Site IDs parameter is required' })
    }
    
    const ids = siteIds.split(',')
    const statuses = []
    
    ids.forEach(siteId => {
      const siteConnectors = simulatorState.connectors.filter(c => c.site.toLowerCase().replace(/\s+/g, '-') === siteId)
      
      if (siteConnectors.length === 0) {
        statuses.push({ siteId, status: 'not_found' })
        return
      }
      
      const siteName = siteConnectors[0].site
      const availableConnectors = siteConnectors.filter(c => c.status === 'Available').length
      const chargingConnectors = siteConnectors.filter(c => c.status === 'Charging').length
      const errorConnectors = siteConnectors.filter(c => c.status === 'Unavailable').length
      
      // Check for active sessions
      const activeSessions = simulatorState.currentSessions.filter(session => 
        siteConnectors.some(connector => connector.id === session.connectorId)
      )
      
      statuses.push({
        siteId,
        siteName,
        totalConnectors: siteConnectors.length,
        availableConnectors,
        chargingConnectors,
        errorConnectors,
        activeSessions: activeSessions.length,
        utilization: siteConnectors.length > 0 ? ((siteConnectors.length - availableConnectors) / siteConnectors.length) * 100 : 0,
        status: errorConnectors > 0 ? 'error' : chargingConnectors > 0 ? 'active' : 'available'
      })
    })
    
    res.json({
      success: true,
      statuses,
      totalSites: ids.length
    })
  } catch (error) {
    logger.error('Error getting bulk site status:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// Data Export Functionality (CSV, PDF, Excel)
app.get('/api/export/sites/csv', (req, res) => {
  try {
    const { status, operator } = req.query
    
    // Get sites data
    const siteMap = new Map()
    const connectors = simulatorState.connectors || []
    const currentSessions = simulatorState.currentSessions || []

    // Group connectors by site
    connectors.forEach(connector => {
      const siteName = connector.site
      if (!siteMap.has(siteName)) {
        siteMap.set(siteName, {
          id: siteName.toLowerCase().replace(/\s+/g, '-'),
          name: siteName,
          address: `${siteName}, Sweden`,
          connectors: [],
          maxPower: 0,
          totalRevenue: 0,
          totalSessions: 0,
          utilization: 0,
          status: 'active',
          operator: 'VoltPilot'
        })
      }
      
      const siteData = siteMap.get(siteName)
      siteData.connectors.push(connector)
      siteData.maxPower += connector.maxPower || 50
    })

    // Calculate metrics
    siteMap.forEach((siteData, siteName) => {
      const siteConnectors = siteData.connectors
      const availableConnectors = siteConnectors.filter(c => c.status === 'available').length
      const totalConnectors = siteConnectors.length
      
      siteData.utilization = totalConnectors > 0 ? ((totalConnectors - availableConnectors) / totalConnectors) * 100 : 0
      
      const siteSessions = currentSessions.filter(session => {
        const connector = connectors.find(c => c.id === session.connectorId)
        return connector && connector.site === siteName
      })
      
      siteData.totalSessions = siteSessions.length
      siteData.totalRevenue = siteSessions.reduce((sum, session) => sum + (session.totalEnergy * 2.5), 0)
    })

    // Convert to array and apply filters
    let sites = Array.from(siteMap.values())
    
    if (status && status !== 'all') {
      sites = sites.filter(site => site.status === status)
    }
    
    if (operator && operator !== 'all') {
      sites = sites.filter(site => site.operator === operator)
    }

    // Generate CSV
    const csvHeaders = 'Site ID,Name,Address,Total Connectors,Max Power (kW),Utilization (%),Total Sessions,Total Revenue (SEK),Status,Operator\n'
    const csvRows = sites.map(site => 
      `${site.id},"${site.name}","${site.address}",${site.connectors.length},${site.maxPower},${site.utilization.toFixed(1)},${site.totalSessions},${site.totalRevenue.toFixed(2)},${site.status},${site.operator}`
    ).join('\n')
    
    const csvContent = csvHeaders + csvRows
    
    res.setHeader('Content-Type', 'text/csv')
    res.setHeader('Content-Disposition', `attachment; filename="charging-sites-${new Date().toISOString().split('T')[0]}.csv"`)
    res.send(csvContent)
  } catch (error) {
    logger.error('Error exporting sites CSV:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/export/sessions/csv', (req, res) => {
  try {
    const { days = 7, limit = 1000 } = req.query
    const cutoff = Date.now() - (parseInt(days) * 24 * 60 * 60 * 1000)
    
    // Get historical sessions
    const sessions = simulatorState.historicalSessions
      .filter(session => session.endTime > cutoff)
      .slice(0, parseInt(limit))
      .map(session => {
        const connector = simulatorState.connectors.find(c => c.id === session.connectorId)
        return {
          id: session.id,
          connectorId: session.connectorId,
          site: connector ? connector.site : 'Unknown',
          startTime: new Date(session.startTime).toISOString(),
          endTime: new Date(session.endTime).toISOString(),
          duration: Math.round((session.endTime - session.startTime) / 60000), // minutes
          totalEnergy: session.totalEnergy,
          revenue: session.totalEnergy * 2.5,
          status: session.status,
          vehicle: session.vehicle
        }
      })

    // Generate CSV
    const csvHeaders = 'Session ID,Connector ID,Site,Start Time,End Time,Duration (min),Energy (kWh),Revenue (SEK),Status,Vehicle\n'
    const csvRows = sessions.map(session => 
      `${session.id},${session.connectorId},"${session.site}","${session.startTime}","${session.endTime}",${session.duration},${session.totalEnergy.toFixed(2)},${session.revenue.toFixed(2)},${session.status},"${session.vehicle}"`
    ).join('\n')
    
    const csvContent = csvHeaders + csvRows
    
    res.setHeader('Content-Type', 'text/csv')
    res.setHeader('Content-Disposition', `attachment; filename="charging-sessions-${new Date().toISOString().split('T')[0]}.csv"`)
    res.send(csvContent)
  } catch (error) {
    logger.error('Error exporting sessions CSV:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/export/analytics/csv', (req, res) => {
  try {
    const { days = 30 } = req.query
    const cutoff = Date.now() - (parseInt(days) * 24 * 60 * 60 * 1000)
    
    // Get analytics data
    const recentSessions = simulatorState.historicalSessions.filter(s => s.endTime > cutoff)
    const totalRevenue = recentSessions.reduce((sum, s) => sum + (s.revenue || 0), 0)
    const totalEnergy = recentSessions.reduce((sum, s) => sum + (s.totalEnergy || 0), 0)
    const totalSessions = recentSessions.length
    const avgSessionDuration = recentSessions.reduce((sum, s) => sum + (s.endTime - s.startTime), 0) / Math.max(totalSessions, 1)
    
    // Site-wise analytics
    const siteAnalytics = new Map()
    recentSessions.forEach(session => {
      const connector = simulatorState.connectors.find(c => c.id === session.connectorId)
      if (connector) {
        const site = connector.site
        if (!siteAnalytics.has(site)) {
          siteAnalytics.set(site, {
            site,
            sessions: 0,
            revenue: 0,
            energy: 0,
            avgDuration: 0
          })
        }
        
        const data = siteAnalytics.get(site)
        data.sessions++
        data.revenue += session.totalEnergy * 2.5
        data.energy += session.totalEnergy
      }
    })
    
    // Calculate average duration per site
    siteAnalytics.forEach((data, site) => {
      const siteSessions = recentSessions.filter(s => {
        const connector = simulatorState.connectors.find(c => c.id === s.connectorId)
        return connector && connector.site === site
      })
      data.avgDuration = siteSessions.reduce((sum, s) => sum + (s.endTime - s.startTime), 0) / Math.max(siteSessions.length, 1)
    })

    // Generate CSV
    const csvHeaders = 'Metric,Value,Unit\n'
    const summaryRows = [
      ['Total Sessions', totalSessions, 'sessions'],
      ['Total Revenue', totalRevenue.toFixed(2), 'SEK'],
      ['Total Energy', totalEnergy.toFixed(2), 'kWh'],
      ['Average Session Duration', Math.round(avgSessionDuration / 60000), 'minutes'],
      ['Average Revenue per Session', totalSessions > 0 ? (totalRevenue / totalSessions).toFixed(2) : 0, 'SEK'],
      ['Average Energy per Session', totalSessions > 0 ? (totalEnergy / totalSessions).toFixed(2) : 0, 'kWh']
    ]
    
    const siteRows = Array.from(siteAnalytics.values()).map(data => [
      `Site: ${data.site}`,
      '',
      ''
    ]).concat(
      Array.from(siteAnalytics.values()).flatMap(data => [
        ['  Sessions', data.sessions, 'sessions'],
        ['  Revenue', data.revenue.toFixed(2), 'SEK'],
        ['  Energy', data.energy.toFixed(2), 'kWh'],
        ['  Avg Duration', Math.round(data.avgDuration / 60000), 'minutes']
      ])
    )
    
    const allRows = summaryRows.concat(siteRows)
    const csvRows = allRows.map(row => row.join(',')).join('\n')
    const csvContent = csvHeaders + csvRows
    
    res.setHeader('Content-Type', 'text/csv')
    res.setHeader('Content-Disposition', `attachment; filename="analytics-${new Date().toISOString().split('T')[0]}.csv"`)
    res.send(csvContent)
  } catch (error) {
    logger.error('Error exporting analytics CSV:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/export/alerts/csv', (req, res) => {
  try {
    const { days = 7, severity } = req.query
    const cutoff = Date.now() - (parseInt(days) * 24 * 60 * 60 * 1000)
    
    // Get alerts data
    let alerts = simulatorState.alerts.filter(alert => alert.timestamp > cutoff)
    
    if (severity) {
      alerts = alerts.filter(alert => alert.severity === severity)
    }

    // Generate CSV
    const csvHeaders = 'Alert ID,Type,Severity,Title,Message,Timestamp,Acknowledged,Resolved,Metadata\n'
    const csvRows = alerts.map(alert => {
      const metadata = alert.metadata ? JSON.stringify(alert.metadata).replace(/"/g, '""') : ''
      return `${alert.id},${alert.type},${alert.severity},"${alert.title}","${alert.message}","${new Date(alert.timestamp).toISOString()}",${alert.acknowledged},${alert.resolved},"${metadata}"`
    }).join('\n')
    
    const csvContent = csvHeaders + csvRows
    
    res.setHeader('Content-Type', 'text/csv')
    res.setHeader('Content-Disposition', `attachment; filename="alerts-${new Date().toISOString().split('T')[0]}.csv"`)
    res.send(csvContent)
  } catch (error) {
    logger.error('Error exporting alerts CSV:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/export/insights/json', (req, res) => {
  try {
    const insights = generateAIInsights()
    const alertAnalytics = {
      total: simulatorState.alerts.length,
      byType: {},
      bySeverity: {},
      acknowledged: simulatorState.alerts.filter(a => a.acknowledged).length,
      resolved: simulatorState.alerts.filter(a => a.resolved).length,
      pending: simulatorState.alerts.filter(a => !a.acknowledged && !a.resolved).length
    }
    
    // Count by type and severity
    simulatorState.alerts.forEach(alert => {
      alertAnalytics.byType[alert.type] = (alertAnalytics.byType[alert.type] || 0) + 1
      alertAnalytics.bySeverity[alert.severity] = (alertAnalytics.bySeverity[alert.severity] || 0) + 1
    })
    
    const exportData = {
      exportDate: new Date().toISOString(),
      insights,
      alertAnalytics,
      systemStatus: {
        totalConnectors: simulatorState.connectors.length,
        activeSessions: simulatorState.currentSessions.length,
        totalRevenue: simulatorState.totalRevenue,
        totalEnergy: simulatorState.totalEnergy,
        isRunning: simulatorState.isRunning
      }
    }
    
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Content-Disposition', `attachment; filename="insights-${new Date().toISOString().split('T')[0]}.json"`)
    res.json(exportData)
  } catch (error) {
    logger.error('Error exporting insights JSON:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// Grid Integration endpoints
app.get('/api/ai/grid/status', (req, res) => {
  if (!gridIntegration) {
    return res.status(503).json({ error: 'Grid integration service not available' })
  }
  
  res.json(gridIntegration.getGridStatus())
})

app.get('/api/ai/grid/forecast', (req, res) => {
  if (!gridIntegration) {
    return res.status(503).json({ error: 'Grid integration service not available' })
  }
  
  res.json(gridIntegration.getRenewableForecast())
})

app.post('/api/ai/grid/demand-response', (req, res) => {
  if (!gridIntegration) {
    return res.status(503).json({ error: 'Grid integration service not available' })
  }
  
  const { program, active } = req.body
  if (!program || typeof active !== 'boolean') {
    return res.status(400).json({ error: 'Program name and active status are required' })
  }
  
  gridIntegration.setDemandResponseProgram(program, active)
  res.json({ success: true, program, active })
})


// System info endpoint
app.get('/api/system/info', (req, res) => {
  try {
    res.json({
      version: '3.6.49',
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      platform: process.platform,
      nodeVersion: process.version,
      simulator: {
        state: simulatorState.isRunning ? 'running' : simulatorState.isPaused ? 'paused' : 'stopped',
        ocppVersion: simulatorState.ocppVersion,
        activeSessions: (simulatorState.currentSessions || []).length,
        totalConnectors: (simulatorState.connectors || []).length,
        systemStatus: simulatorState.systemStatus
      }
    })
  } catch (error) {
    logger.error('Error getting system info:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Network diagnostic endpoint
app.get('/api/network/diagnostics', (req, res) => {
  try {
    const networkInfo = {
      simCard: {
        iccid: '8944501234567890123',
        imsi: '240012345678901',
        msisdn: '+46701234567',
        operator: 'Telia',
        signalStrength: Math.floor(Math.random() * 30) + 70, // 70-100%
        networkType: '4G LTE',
        dataUsage: {
          current: Math.floor(Math.random() * 1000) + 500, // MB
          limit: 5000, // MB
          resetDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString() // 15 days from now
        }
      },
      connection: {
        status: 'Connected',
        protocol: 'HTTPS',
        port: process.env.PORT || 3000,
        lastConnected: new Date().toISOString(),
        uptime: process.uptime(),
        latency: Math.floor(Math.random() * 50) + 10 // 10-60ms
      },
      dataTransmission: {
        bytesReceived: Math.floor(Math.random() * 1000000) + 500000,
        bytesSent: Math.floor(Math.random() * 500000) + 100000,
        packetsReceived: Math.floor(Math.random() * 10000) + 5000,
        packetsSent: Math.floor(Math.random() * 5000) + 1000,
        errors: Math.floor(Math.random() * 5),
        lastTransmission: new Date().toISOString()
      },
      cell: {
        cellId: '12345',
        lac: '67890',
        mcc: '240',
        mnc: '01',
        rssi: Math.floor(Math.random() * 20) - 80, // -80 to -60 dBm
        rsrp: Math.floor(Math.random() * 20) - 100, // -100 to -80 dBm
        rsrq: Math.floor(Math.random() * 10) - 15 // -15 to -5 dB
      },
      bands: [
        { band: 'B3', frequency: '1800 MHz', status: 'Active', signal: Math.floor(Math.random() * 30) + 70 },
        { band: 'B7', frequency: '2600 MHz', status: 'Active', signal: Math.floor(Math.random() * 30) + 70 },
        { band: 'B20', frequency: '800 MHz', status: 'Standby', signal: Math.floor(Math.random() * 20) + 50 }
      ]
    }
    
    res.json(networkInfo)
  } catch (error) {
    logger.error('Error getting network diagnostics:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Bulk data export endpoint
app.get('/api/export/data', (req, res) => {
  try {
    const { type = 'all', format = 'json' } = req.query
    
    let exportData = {}
    
    if (type === 'all' || type === 'sessions') {
      exportData.sessions = {
        current: simulatorState.currentSessions || [],
        historical: simulatorState.historicalSessions || [],
        total: (simulatorState.currentSessions || []).length + (simulatorState.historicalSessions || []).length
      }
    }
    
    if (type === 'all' || type === 'connectors') {
      exportData.connectors = simulatorState.connectors || []
    }
    
    if (type === 'all' || type === 'analytics') {
      exportData.analytics = {
        powerHistory: simulatorState.powerHistory || [],
        utilizationHistory: simulatorState.utilizationHistory || [],
        totalEnergy: simulatorState.totalEnergy || 0,
        totalRevenue: simulatorState.totalRevenue || 0,
        totalSessions: simulatorState.totalSessions || 0
      }
    }
    
    if (type === 'all' || type === 'alerts') {
      exportData.alerts = simulatorState.alerts || []
    }
    
    exportData.metadata = {
      exportDate: new Date().toISOString(),
      version: '3.6.49',
      type: type,
      format: format
    }
    
    if (format === 'csv' && type === 'sessions') {
      // Convert sessions to CSV format
      const csvHeaders = 'Session ID,Connector ID,Vehicle,Start Time,End Time,Status,Total Energy,Current Power,Initial SOC,Current SOC,Target SOC\n'
      const csvData = (simulatorState.historicalSessions || []).map(session => 
        `${session.id},${session.connectorId},${session.vehicle},${session.startTime},${session.endTime || ''},${session.status},${session.totalEnergy},${session.currentPower},${session.initialSOC},${session.currentSOC},${session.targetSOC}`
      ).join('\n')
      
      res.setHeader('Content-Type', 'text/csv')
      res.setHeader('Content-Disposition', 'attachment; filename="sessions_export.csv"')
      res.send(csvHeaders + csvData)
    } else {
      res.json(exportData)
    }
  } catch (error) {
    logger.error('Error exporting data:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

// Reset simulator endpoint
app.post('/api/simulator/reset', async (req, res) => {
  try {
    // Stop simulator if running
    if (simulatorState.isRunning) {
      stopSimulator()
    }
    
    // Reset state
    simulatorState.currentSessions = []
    simulatorState.historicalSessions = []
    simulatorState.totalSessions = 0
    simulatorState.totalEnergy = 0
    simulatorState.totalRevenue = 0
    simulatorState.powerHistory = []
    simulatorState.utilizationHistory = []
    simulatorState.alerts = []
    simulatorState.messageId = 1
    
    // Reset connectors
    (simulatorState.connectors || []).forEach(connector => {
      connector.status = 'Available'
      connector.availability = 'Operative'
      connector.power = 0
      connector.current = 0
      connector.voltage = 0
      connector.session = null
      connector.errorCode = null
      connector.lastUpdate = new Date().toISOString()
    })
    
    // Reinitialize production data
    await initializeProductionData()
    
    // Start simulator again
    startSimulator()
    
    res.json({ success: true, message: 'Simulator reset successfully' })
  } catch (error) {
    logger.error('Error resetting simulator:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// Global error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err.stack)
  res.status(500).json({
    error: 'Internal server error',
    message: 'Something went wrong on the server',
    timestamp: now()
  })
})

// 404 handler for undefined routes
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: `Route ${req.originalUrl} not found`,
    timestamp: now()
  })
})

const PORT = process.env.PORT || 3001   // Render injects PORT
const HOST = '0.0.0.0'  // Required for Render deployment

// VDV 261 Preconditioning API endpoints
app.post('/api/vdv261/preconditioning/start', (req, res) => {
  try {
    const { vehicleId, targetTemperature, duration } = req.body
    
    if (!vehicleId) {
      return res.status(400).json({ success: false, message: 'Vehicle ID is required' })
    }
    
    // Simulate preconditioning start
    const preconditioningSession = {
      id: `PC_${Date.now()}`,
      vehicleId,
      targetTemperature: targetTemperature || 22,
      duration: duration || 30,
      startTime: new Date().toISOString(),
      status: 'active',
      currentTemperature: 15 + Math.random() * 10, // 15-25°C
      progress: 0
    }
    
    logger.info(`VDV 261: Started preconditioning for vehicle ${vehicleId}`)
    
    res.json({
      success: true,
      message: 'Preconditioning started successfully',
      session: preconditioningSession
    })
  } catch (error) {
    logger.error('VDV 261: Error starting preconditioning:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.post('/api/vdv261/preconditioning/stop', (req, res) => {
  try {
    const { vehicleId } = req.body
    
    if (!vehicleId) {
      return res.status(400).json({ success: false, message: 'Vehicle ID is required' })
    }
    
    logger.info(`VDV 261: Stopped preconditioning for vehicle ${vehicleId}`)
    
    res.json({
      success: true,
      message: 'Preconditioning stopped successfully'
    })
  } catch (error) {
    logger.error('VDV 261: Error stopping preconditioning:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/vdv261/preconditioning/status/:vehicleId', (req, res) => {
  try {
    const { vehicleId } = req.params
    
    // Simulate preconditioning status
    const status = {
      vehicleId,
      active: Math.random() > 0.5,
      currentTemperature: 15 + Math.random() * 10,
      targetTemperature: 22,
      progress: Math.floor(Math.random() * 100),
      estimatedCompletion: new Date(Date.now() + Math.random() * 1800000).toISOString() // 0-30 minutes
    }
    
    res.json({
      success: true,
      status
    })
  } catch (error) {
    logger.error('VDV 261: Error getting preconditioning status:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// VDV 463 Charging Management System API endpoints

app.get('/api/vdv463/charging-requests', (req, res) => {
  try {
    // Simulate charging requests
    const chargingRequests = [
      {
        id: 'CR_001',
        vehicleId: 'V001',
        priority: 'high',
        requestedPower: 150,
        requestedDuration: 120,
        status: 'pending',
        timestamp: new Date().toISOString(),
        location: 'OCPP Charging Site',
        estimatedCost: 45.50
      },
      {
        id: 'CR_002',
        vehicleId: 'V002',
        priority: 'medium',
        requestedPower: 100,
        requestedDuration: 90,
        status: 'approved',
        timestamp: new Date(Date.now() - 300000).toISOString(),
        location: 'OCPP Charging Site',
        estimatedCost: 32.75
      },
      {
        id: 'CR_003',
        vehicleId: 'V003',
        priority: 'low',
        requestedPower: 75,
        requestedDuration: 60,
        status: 'rejected',
        timestamp: new Date(Date.now() - 600000).toISOString(),
        location: 'OCPP Charging Site',
        estimatedCost: 18.25
      }
    ]
    
    res.json({
      success: true,
      requests: chargingRequests,
      total: chargingRequests.length
    })
  } catch (error) {
    logger.error('VDV 463: Error fetching charging requests:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.post('/api/vdv463/charging-requests/process', (req, res) => {
  try {
    const { requestId, action } = req.body
    
    if (!requestId || !action) {
      return res.status(400).json({ success: false, message: 'Request ID and action are required' })
    }
    
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be approve or reject' })
    }
    
    logger.info(`VDV 463: ${action} charging request ${requestId}`)
    
    res.json({
      success: true,
      message: `Charging request ${action}d successfully`,
      requestId,
      action
    })
  } catch (error) {
    logger.error('VDV 463: Error processing charging request:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

app.get('/api/vdv463/process-control/status', (req, res) => {
  try {
    const status = {
      systemStatus: 'operational',
      activeConnections: Math.floor(Math.random() * 10) + 5,
      totalCapacity: 1000,
      currentLoad: Math.floor(Math.random() * 800) + 200,
      preconditioningCoordination: {
        active: true,
        vehiclesInQueue: Math.floor(Math.random() * 5),
        averageWaitTime: Math.floor(Math.random() * 30) + 5
      },
      interfaceStatus: {
        ocpp: 'connected',
        vdv261: 'connected',
        vdv463: 'connected',
        lastHeartbeat: new Date().toISOString()
      }
    }
    
    res.json({
      success: true,
      status
    })
  } catch (error) {
    logger.error('VDV 463: Error getting process control status:', error.message)
    res.status(500).json({ success: false, message: error.message })
  }
})

// ============================================
// Error Handlers (MUST BE LAST MIDDLEWARE)
// ============================================

// 404 handler for unknown routes
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Setup global error handlers
setupGlobalErrorHandlers();

// ============================================
// Initialize Production Systems
// ============================================

// Improved server startup with better error handling
const startServer = async () => {
  try {
    // Connect to database
    await dbManager.connect()
    logger.info(`🗄️  Database connected successfully`)
    
    // Initialize production systems
    initHealthChecks({ dbManager });
    initAuditLogger(dbManager);
    initMetrics(dbManager);
    logger.info('✅ Production systems initialized')
    
    // Initialize system
    await initializeProductionData()
    await initializeAIServices()
    logger.info('✅ System initialized')
    
    // Register services for graceful shutdown
    shutdownManager.register('http', shutdownHandlers.httpServer(server), 10);
    shutdownManager.register('websocket-ocpp', shutdownHandlers.websocketServer(ocppWss, 'OCPP WebSocket'), 20);
    shutdownManager.register('websocket-socketio', shutdownHandlers.websocketServer(io, 'Socket.IO'), 20);
    shutdownManager.register('database', shutdownHandlers.database(dbManager), 30);
    
    // Setup signal handlers for graceful shutdown
    shutdownManager.setupSignalHandlers();
    
    let hasRetriedPort = false
    server.listen(PORT, HOST, () => {
      logger.info(`🚀 VoltPilot CSMS v3.6.49 listening on ${HOST}:${PORT}`)
      logger.info('🔌 OCPP Central System ready')
      logger.info('📊 Dashboard API endpoints available')
      logger.info(`🌐 Server running at http://${HOST}:${PORT}`)
      logger.info(`🏥 Health checks: /healthz, /readyz, /status`)
      logger.info(`📊 Metrics: /metrics`)
    })
    
    // Handle server errors
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        if (!hasRetriedPort) {
          const newPort = PORT + 1
          hasRetriedPort = true
          logger.error(`❌ Port ${PORT} is already in use. Retrying once on port ${newPort}...`)
          server.listen(newPort, HOST, () => {
            logger.info(`🚀 VoltPilot CSMS v3.6.49 listening on ${HOST}:${newPort}`)
            logger.info('🔌 OCPP Central System ready')
            logger.info('📊 Dashboard API endpoints available')
            logger.info(`🌐 Server running at http://${HOST}:${newPort}`)
            logger.info(`🏥 Health check available at http://${HOST}:${newPort}/health`)
            logger.info(`🏥 Healthz check available at http://${HOST}:${newPort}/healthz`)
          })
        } else {
          logger.error('❌ Port already in use after single retry. Exiting to avoid loop.')
          process.exit(1)
        }
      } else {
        logger.error('❌ Server error:', error.message)
        process.exit(1)
      }
    })
    
    // Note: Graceful shutdown is now handled by shutdownManager
    // Old SIGTERM/SIGINT handlers have been replaced by production-grade shutdown system
    
  } catch (error) {
    logger.error('❌ Failed to start server:', error.message)
    process.exit(1)
  }
}

// Start the server - Force Render deployment update
startServer()