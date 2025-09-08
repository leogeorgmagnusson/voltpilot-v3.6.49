import express from 'express'
import cors from 'cors'
import { createServer } from 'http'
import { Server } from 'socket.io'
import helmet from 'helmet'
import compression from 'compression'
import morgan from 'morgan'
import winston from 'winston'
import LoadBalancer from './services/LoadBalancer.js'
import SmartPricingEngine from './services/SmartPricingEngine.js'
import GridIntegration from './services/GridIntegration.js'

// Configure logging
const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'wattr-backend' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
})

// Add console transport for development
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple()
  }))
}

const app = express()

// ==== Konfiguration (läggs FÖRE att vi använder den) ====
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173,https://wattr2.onrender.com";
// Stöd för flera origins kommaseparerat
const allowedOrigins = new Set(
  FRONTEND_ORIGIN.split(",").map(s => s.trim()).filter(Boolean)
);

// CORS configuration - MUST be first middleware
app.use((req, res, next) => {
  const origin = req.headers.origin;
  console.log('=== CORS MIDDLEWARE EXECUTED ===');
  console.log('Request from origin:', origin);
  console.log('Allowed origins:', Array.from(allowedOrigins));
  console.log('Request path:', req.path);
  console.log('Request method:', req.method);
  
  if (allowedOrigins.has(origin)) {
    console.log('CORS: Allowing origin:', origin);
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.header('Access-Control-Allow-Credentials', 'true');
    console.log('CORS headers set for origin:', origin);
  } else if (!origin) {
    // Allow requests without origin (like curl)
    console.log('CORS: Allowing request without origin');
  } else {
    console.log('CORS: Blocking origin:', origin);
  }
  
  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    console.log('OPTIONS request for:', req.path);
    return res.sendStatus(200);
  }
  
  console.log('=== CORS MIDDLEWARE COMPLETED ===');
  next();
});

const server = createServer(app)
const io = new Server(server, {
  cors: {
    origin: true, // Allow all origins for Socket.IO (will be restricted by Express CORS)
    methods: ["GET", "POST", "PUT", "DELETE"]
  }
})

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

// Initialize AI-powered services (will be connected after simulatorState is defined)
let loadBalancer, pricingEngine, gridIntegration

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
let simulatorState = {
  isRunning: false,
  isPaused: false,
  currentSessions: [],
  totalSessions: 0,
  totalEnergy: 0,
  totalRevenue: 0,
  ocppVersion: '1.6', // Default to OCPP 1.6-J
  connectors: [
    // Demo Site 1 - Downtown Mall (Connectors 1-6)
    { id: 1, site: 'Downtown Mall', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 2, site: 'Downtown Mall', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 3, site: 'Downtown Mall', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 4, site: 'Downtown Mall', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 5, site: 'Downtown Mall', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 6, site: 'Downtown Mall', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    
    // Demo Site 2 - Business District (Connectors 7-12)
    { id: 7, site: 'Business District', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 8, site: 'Business District', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 9, site: 'Business District', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 10, site: 'Business District', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 11, site: 'Business District', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 12, site: 'Business District', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    
    // Demo Site 3 - Highway Rest Stop (Connectors 13-18)
    { id: 13, site: 'Highway Rest Stop', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 14, site: 'Highway Rest Stop', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 15, site: 'Highway Rest Stop', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 16, site: 'Highway Rest Stop', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 17, site: 'Highway Rest Stop', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() },
    { id: 18, site: 'Highway Rest Stop', status: 'Available', availability: 'Operative', power: 0, current: 0, voltage: 0, session: null, errorCode: null, lastUpdate: new Date().toISOString() }
  ],
  historicalSessions: [],
  powerHistory: [],
  utilizationHistory: [],
  messageId: 1,
  simInterval: null,
  lastHeartbeat: new Date().toISOString(),
  systemStatus: 'online',
  alerts: []
}

// Initialize indexes
function initializeIndexes() {
  simulatorState.connectors.forEach(connector => {
    connectorIndex.set(connector.id, connector)
  })
}

// Generate message ID function
function generateMessageId() { return simulatorState.messageId++ }

// Enhanced vehicle types for simulation
const vehicleTypes = [
  { name: 'Tesla Model 3', capacity: 75, maxPower: 250, efficiency: 0.95, chargingCurve: 'fast' },
  { name: 'Nissan Leaf', capacity: 62, maxPower: 100, efficiency: 0.93, chargingCurve: 'medium' },
  { name: 'Audi E-Tron', capacity: 95, maxPower: 150, efficiency: 0.94, chargingCurve: 'fast' },
  { name: 'BMW i3', capacity: 42, maxPower: 50, efficiency: 0.92, chargingCurve: 'slow' },
  { name: 'Volkswagen ID.4', capacity: 82, maxPower: 125, efficiency: 0.94, chargingCurve: 'medium' },
  { name: 'Ford Mustang Mach-E', capacity: 88, maxPower: 150, efficiency: 0.93, chargingCurve: 'fast' },
  { name: 'Hyundai Kona', capacity: 64, maxPower: 77, efficiency: 0.93, chargingCurve: 'medium' },
  { name: 'Kia Niro', capacity: 64, maxPower: 77, efficiency: 0.93, chargingCurve: 'medium' }
]

// Enhanced utility functions
function rnd(n) { return Math.round(n * 100) / 100 }
function now() { return new Date().toISOString() }
function randomVehicle() { return vehicleTypes[Math.floor(Math.random() * vehicleTypes.length)] }

// Data management functions to prevent memory leaks
function addHistoricalSession(session) {
  simulatorState.historicalSessions.unshift(session)
  // Keep only the most recent sessions
  if (simulatorState.historicalSessions.length > CONFIG.MAX_HISTORICAL_SESSIONS) {
    simulatorState.historicalSessions = simulatorState.historicalSessions.slice(0, CONFIG.MAX_HISTORICAL_SESSIONS)
  }
}

function addPowerHistoryEntry(entry) {
  simulatorState.powerHistory.push(entry)
  // Keep only recent power history
  if (simulatorState.powerHistory.length > CONFIG.MAX_POWER_HISTORY) {
    simulatorState.powerHistory = simulatorState.powerHistory.slice(-CONFIG.MAX_POWER_HISTORY)
  }
}

function addUtilizationHistoryEntry(entry) {
  simulatorState.utilizationHistory.push(entry)
  // Keep only recent utilization history
  if (simulatorState.utilizationHistory.length > CONFIG.MAX_UTILIZATION_HISTORY) {
    simulatorState.utilizationHistory = simulatorState.utilizationHistory.slice(-CONFIG.MAX_UTILIZATION_HISTORY)
  }
}

function addAlertToState(alert) {
  simulatorState.alerts.unshift(alert)
  // Keep only recent alerts
  if (simulatorState.alerts.length > CONFIG.MAX_ALERTS) {
    simulatorState.alerts = simulatorState.alerts.slice(0, CONFIG.MAX_ALERTS)
  }
}

function limitTimelineData(timeline, maxPoints = CONFIG.MAX_TIMELINE_POINTS) {
  if (timeline.length > maxPoints) {
    // Keep every nth point to maintain data distribution
    const step = Math.ceil(timeline.length / maxPoints)
    return timeline.filter((_, index) => index % step === 0)
  }
  return timeline
}

// Optimized data access functions
function getConnectorById(id) {
  return connectorIndex.get(id)
}

function getSessionById(id) {
  return sessionIndex.get(id)
}

function getSessionByConnectorId(connectorId) {
  return simulatorState.currentSessions.find(s => s.connectorId === connectorId)
}

function addSessionToIndex(session) {
  sessionIndex.set(session.id, session)
}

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
    
    // Cleanup timeline data for all current sessions
    if (simulatorState.currentSessions && Array.isArray(simulatorState.currentSessions)) {
      simulatorState.currentSessions.forEach(session => {
        cleanupSessionTimeline(session)
      })
    }
    
    // Cleanup timeline data for recent historical sessions
    if (simulatorState.historicalSessions && Array.isArray(simulatorState.historicalSessions)) {
      simulatorState.historicalSessions.slice(0, 100).forEach(session => {
        cleanupSessionTimeline(session)
      })
    }
    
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

// Enhanced charging session management
function startChargingSession(connectorId) {
  try {
    const connector = getConnectorById(connectorId)
    if (!connector) {
      throw new Error(`Connector ${connectorId} not found`)
    }
    
    if (connector.status !== 'Available') {
      throw new Error(`Connector ${connectorId} is not available (status: ${connector.status})`)
    }
    
    const vehicle = randomVehicle()
    const initialSOC = Math.floor(20 + Math.random() * 30) // 20-50% initial SOC
    const targetSOC = Math.floor(80 + Math.random() * 20) // 80-100% target SOC
    
    const session = {
      id: `S${Date.now()}_${connectorId}`,
      connectorId: connectorId,
      vehicle: vehicle.name,
      capacity: vehicle.capacity,
      maxPower: vehicle.maxPower,
      initialSOC: initialSOC,
      currentSOC: initialSOC,
      targetSOC: targetSOC,
      startTime: now(),
      lastUpdate: now(),
      status: 'charging',
      totalEnergy: 0,
      currentPower: 0,
      current: 0,
      voltage: 400 + Math.random() * 100,
      transactionId: Math.floor(Math.random() * 1000000),
      meterStart: 0,
      meterStop: 0,
      sessionStartTime: Date.now(),
      chargingCurve: vehicle.chargingCurve,
      estimatedCompletion: null,
      powerTimeline: [],
      socTimeline: [],
      sessionEvents: [
        {
          timestamp: now(),
          event: 'Session Started',
          details: 'Charging session initiated',
          type: 'info'
        },
        {
          timestamp: new Date(Date.now() + Math.random() * 30000).toISOString(),
          event: 'Cable Plugged In',
          details: `[${vehicle.name} ${vehicle.capacity} kWh]`,
          type: 'info'
        },
        {
          timestamp: new Date(Date.now() + 30000 + Math.random() * 30000).toISOString(),
          event: 'Authorized (RFID_TOKEN)',
          details: `After ${Math.floor(Math.random() * 30) + 10} seconds`,
          type: 'success'
        },
        {
          timestamp: new Date(Date.now() + 60000 + Math.random() * 30000).toISOString(),
          event: 'Charging Started',
          details: `${initialSOC}%`,
          type: 'success'
        }
      ],
      faultCodes: []
    }
    
    // Update connector status
    connector.status = 'Charging'
    connector.session = session
    connector.power = 0
    connector.current = 0
    connector.voltage = session.voltage
    connector.lastUpdate = now()
    
    // Add to current sessions and indexes
    simulatorState.currentSessions.push(session)
    addSessionToIndex(session)
    simulatorState.totalSessions++
    
    logger.info(`Started charging session ${session.id} on connector ${connectorId}`)
    
    // Emit OCPP StatusNotification
    const statusNotification = createOCPPMessage(OCPP_16_ACTIONS.STATUS_NOTIFICATION, {
      connectorId: connectorId,
      errorCode: 'NoError',
      status: 'Charging'
    })
    
    io.emit('ocpp-message', statusNotification)
    
    // Emit immediate simulator update
    emitSimulatorUpdate()
    
    return session
  } catch (error) {
    logger.error('Error starting charging session:', error.message)
    throw error
  }
}

// Enhanced charging session updates
function updateChargingSessions() {
  const startTime = Date.now()
  try {
    const currentTime = new Date()
    
    // Create a copy to avoid modification during iteration
    const sessionsToUpdate = [...(simulatorState.currentSessions || [])]
    
    sessionsToUpdate.forEach(session => {
      if (session.status === 'charging') {
        // Acquire lock for this session
        if (!acquireSessionLock(session.id)) {
          logger.warn(`Session ${session.id} is locked, skipping update`)
          return
        }
        
        try {
          // Validate session consistency
          if (!validateSessionConsistency(session)) {
            logger.error(`Session ${session.id} failed consistency check`)
            return
          }
          
          // Calculate charging progress with more realistic timing
        const timeDiff = Math.max(0, (currentTime - new Date(session.lastUpdate)) / 1000) // seconds
        
        if (timeDiff > 0) {
          // Calculate charging power based on vehicle and SOC
          const maxPower = Math.min(session.maxPower, 150) // Cap at 150kW for demo
          let chargingPower = maxPower
          
          // Adjust power based on SOC (slower charging at higher SOC)
          if (session.currentSOC > 80) {
            chargingPower *= 0.5
          } else if (session.currentSOC > 60) {
            chargingPower *= 0.8
          }
          
          // Add some realistic variation
          chargingPower *= (0.9 + Math.random() * 0.2)
          
          // Calculate energy added
          const energyAdded = (chargingPower * timeDiff) / 3600 // kWh
          const newSOC = Math.min(session.targetSOC, session.currentSOC + (energyAdded / session.capacity) * 100)
          
          // Update session
          session.currentPower = rnd(chargingPower)
          session.current = rnd(chargingPower * 1000 / session.voltage)
          session.currentSOC = rnd(newSOC)
          session.totalEnergy = rnd(session.totalEnergy + energyAdded)
          session.lastUpdate = now()
          
          // Record timeline data every 30 seconds
          const sessionDuration = (new Date() - new Date(session.startTime)) / 1000 / 30 // 30-second intervals
          const timeIndex = Math.round(sessionDuration)
          
          // Optimize: Check both timelines once and add data if missing
          const hasPowerData = session.powerTimeline.some(p => p.time === timeIndex)
          const hasSocData = session.socTimeline.some(s => s.time === timeIndex)
          
          if (!hasPowerData) {
            session.powerTimeline.push({
              time: timeIndex,
              power: rnd(chargingPower)
            })
          }
          if (!hasSocData) {
            session.socTimeline.push({
              time: timeIndex,
              soc: rnd(newSOC)
            })
          }
          
          // Update connector using optimized lookup
          const connector = getConnectorById(session.connectorId)
          if (connector) {
            connector.power = session.currentPower
            connector.current = session.current
            connector.lastUpdate = now()
          }
          
          // Cleanup timeline data periodically
          cleanupSessionTimeline(session)
          
          // Check if charging is complete
          if (session.currentSOC >= session.targetSOC) {
            session.status = 'completed'
            session.endTime = now()
            session.currentPower = 0
            session.current = 0
            session.meterStop = session.totalEnergy
            
            // Update connector
            if (connector) {
              connector.status = 'Available'
              connector.power = 0
              connector.current = 0
              connector.voltage = 0
              connector.session = null
              connector.lastUpdate = now()
            }
            
            // Move to historical sessions
            addHistoricalSession(session)
            simulatorState.totalEnergy += session.totalEnergy
            simulatorState.totalRevenue += session.totalEnergy * 2.5
            
            // Remove from current sessions and indexes
            simulatorState.currentSessions = simulatorState.currentSessions.filter(s => s.id !== session.id)
            removeSessionFromIndex(session.id)
            
            logger.info(`Charging session ${session.id} completed on connector ${session.connectorId}`)
            
            // Emit OCPP messages
            const stopTransaction = createOCPPMessage(OCPP_16_ACTIONS.STOP_TRANSACTION, {
              transactionId: session.transactionId,
              meterStop: Math.floor(session.totalEnergy * 1000),
              timestamp: now(),
              reason: 'Local'
            })
            
            const statusNotification = createOCPPMessage(OCPP_16_ACTIONS.STATUS_NOTIFICATION, {
              connectorId: session.connectorId,
              errorCode: 'NoError',
              status: 'Available'
            })
            
            io.emit('ocpp-message', stopTransaction)
            io.emit('ocpp-message', statusNotification)
          }
        }
        
        } catch (error) {
          logger.error(`Error updating session ${session.id}:`, error.message)
        } finally {
          // Always release the lock
          releaseSessionLock(session.id)
        }
      }
    })
    
    // Update power history
    const currentHour = new Date().getHours()
    const totalPower = (simulatorState.currentSessions || []).reduce((sum, s) => sum + (s.currentPower || 0), 0)
    
    const existingPowerEntry = simulatorState.powerHistory.find(p => p.hour === currentHour)
    if (existingPowerEntry) {
      existingPowerEntry.power = totalPower
      existingPowerEntry.timestamp = now()
    } else {
      addPowerHistoryEntry({
        hour: currentHour,
        power: totalPower,
        timestamp: now()
      })
    }
    
    // Update utilization history
    const currentSessionsLength = simulatorState.currentSessions ? simulatorState.currentSessions.length : 0
    const connectorsLength = simulatorState.connectors ? simulatorState.connectors.length : 1
    const utilization = (currentSessionsLength / connectorsLength) * 100
    const existingUtilEntry = simulatorState.utilizationHistory.find(u => u.hour === currentHour)
    if (existingUtilEntry) {
      existingUtilEntry.percent = utilization
      existingUtilEntry.timestamp = now()
    } else {
      addUtilizationHistoryEntry({
        hour: currentHour,
        percent: utilization,
        timestamp: now()
      })
    }
    
    // Keep only last 24 hours of data
    simulatorState.powerHistory = simulatorState.powerHistory.slice(-24)
    simulatorState.utilizationHistory = simulatorState.utilizationHistory.slice(-24)
    
    // Performance monitoring
    const updateTime = Date.now() - startTime
    if (updateTime > 100) { // Log if update takes more than 100ms
      logger.warn(`Session update took ${updateTime}ms for ${sessionsToUpdate.length} sessions`)
    }
    
    // Update heartbeat
    simulatorState.lastHeartbeat = now()
    
  } catch (error) {
    logger.error('Error updating charging sessions:', error.message)
    addAlert('error', 'Session update error', error.message)
  }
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
    // Create a safe copy of the state without circular references
    const safeState = {
      isRunning: simulatorState.isRunning,
      isPaused: simulatorState.isPaused,
      currentSessions: simulatorState.currentSessions.map(s => ({
        id: s.id,
        connectorId: s.connectorId,
        vehicle: s.vehicle,
        capacity: s.capacity,
        maxPower: s.maxPower,
        initialSOC: s.initialSOC,
        currentSOC: s.currentSOC,
        targetSOC: s.targetSOC,
        startTime: s.startTime,
        lastUpdate: s.lastUpdate,
        status: s.status,
        totalEnergy: s.totalEnergy,
        currentPower: s.currentPower,
        current: s.current,
        voltage: s.voltage,
        transactionId: s.transactionId,
        meterStart: s.meterStart,
        meterStop: s.meterStop,
        chargingCurve: s.chargingCurve
      })),
      totalSessions: simulatorState.totalSessions,
      totalEnergy: simulatorState.totalEnergy,
      totalRevenue: simulatorState.totalRevenue,
      ocppVersion: simulatorState.ocppVersion,
      connectors: simulatorState.connectors.map(c => ({
        id: c.id,
        site: c.site,
        status: c.status,
        availability: c.availability,
        power: c.power,
        current: c.current,
        voltage: c.voltage,
        errorCode: c.errorCode,
        lastUpdate: c.lastUpdate
      })),
      historicalSessions: simulatorState.historicalSessions.length,
      powerHistory: simulatorState.powerHistory,
      utilizationHistory: simulatorState.utilizationHistory,
      messageId: simulatorState.messageId,
      lastHeartbeat: simulatorState.lastHeartbeat,
      systemStatus: simulatorState.systemStatus,
      alerts: simulatorState.alerts
    }
    
    io.emit('simulator-update', {
      state: safeState,
      timestamp: now()
    })
  } catch (error) {
    logger.error('Error emitting simulator update:', error.message)
  }
}

function addAlert(type, title, message) {
  const alert = {
    id: Date.now(),
    type,
    title,
    message,
    timestamp: now(),
    acknowledged: false
  }
  
  addAlertToState(alert)
  
  io.emit('alert', alert)
  
  return alert
}

function acknowledgeAlert(alertId) {
  const alert = simulatorState.alerts.find(a => a.id === alertId)
  if (alert) {
    alert.acknowledged = true
    emitSimulatorUpdate()
  }
}

// Initialize AI services after simulatorState is defined
function initializeAIServices() {
  try {
    loadBalancer = new LoadBalancer()
    pricingEngine = new SmartPricingEngine()
    gridIntegration = new GridIntegration()
    
    // Connect services to simulator state
    if (loadBalancer) {
      loadBalancer.setSimulatorState(simulatorState)
    }
    
    logger.info('🚀 AI-powered services initialized successfully')
  } catch (error) {
    logger.error('Failed to initialize AI services:', error)
  }
}

// Enhanced sample data initialization
function initializeSampleData() {
  try {
    // Add some sample power history
    for (let hour = 0; hour < 24; hour++) {
      simulatorState.powerHistory.push({
        hour: hour,
        power: Math.max(0, Math.floor(Math.random() * 100)),
        timestamp: new Date().toISOString()
      })
    }
    
    // Add some sample utilization history
    for (let hour = 0; hour < 24; hour++) {
      simulatorState.utilizationHistory.push({
        hour: hour,
        percent: Math.max(0, Math.min(100, Math.floor(Math.random() * 80) + 20)),
        timestamp: new Date().toISOString()
      })
    }
    
    // Add 30 historical sessions from yesterday for training purposes
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    yesterday.setHours(0, 0, 0, 0) // Start of yesterday
    
    for (let i = 0; i < 30; i++) {
      const vehicle = vehicleTypes[Math.floor(Math.random() * vehicleTypes.length)]
      
      // Create sessions throughout yesterday (24 hours)
      const sessionHour = Math.floor(Math.random() * 24)
      const sessionMinute = Math.floor(Math.random() * 60)
      const startTime = new Date(yesterday)
      startTime.setHours(sessionHour, sessionMinute, 0, 0)
      
      // Session duration between 30 minutes and 4 hours
      const durationMinutes = Math.floor(Math.random() * 210) + 30 // 30-240 minutes
      const endTime = new Date(startTime.getTime() + durationMinutes * 60000)
      
      const totalEnergy = Math.max(0, Math.floor(Math.random() * 40) + 10)
      const initialSOC = Math.max(0, Math.min(100, Math.floor(Math.random() * 30) + 20))
      const finalSOC = Math.min(100, initialSOC + Math.floor(Math.random() * 30) + 20)
      
      // Generate timeline data for historical session
      const powerTimeline = []
      const socTimeline = []
      const sessionEvents = []
      const faultCodes = []
      const sessionDurationMinutes = Math.floor((endTime - startTime) / 60000)
      
      // Generate session events
      const sessionStartTime = new Date(startTime)
      sessionEvents.push({
        timestamp: sessionStartTime.toISOString(),
        event: 'Session Started',
        details: 'Charging session initiated',
        type: 'info'
      })
      
      // Cable plugged in event (within first minute)
      const cablePlugTime = new Date(startTime.getTime() + Math.random() * 60000)
      sessionEvents.push({
        timestamp: cablePlugTime.toISOString(),
        event: 'Cable Plugged In',
        details: `[${vehicle.name} ${vehicle.capacity} kWh]`,
        type: 'info'
      })
      
      // Authorization event (within first 2 minutes)
      const authTime = new Date(startTime.getTime() + (60000 + Math.random() * 60000))
      sessionEvents.push({
        timestamp: authTime.toISOString(),
        event: 'Authorized (RFID_TOKEN)',
        details: `After ${Math.round((authTime - startTime) / 1000)} seconds`,
        type: 'success'
      })
      
      // Charging started event
      const chargingStartTime = new Date(startTime.getTime() + (120000 + Math.random() * 60000))
      sessionEvents.push({
        timestamp: chargingStartTime.toISOString(),
        event: 'Charging Started',
        details: `${initialSOC}%`,
        type: 'success'
      })
      
      // Generate some random fault codes (10% chance)
      if (Math.random() < 0.1) {
        const faultTime = new Date(startTime.getTime() + Math.random() * (endTime - startTime))
        const faultTypes = [
          { code: 'EVCC_001', description: 'Communication timeout with vehicle', severity: 'warning' },
          { code: 'CP_002', description: 'Ground fault detected', severity: 'error' },
          { code: 'OCPP_003', description: 'OCPP connection lost', severity: 'warning' },
          { code: 'TEMP_004', description: 'Temperature sensor fault', severity: 'warning' },
          { code: 'METER_005', description: 'Energy meter calibration error', severity: 'error' }
        ]
        const fault = faultTypes[Math.floor(Math.random() * faultTypes.length)]
        faultCodes.push({
          timestamp: faultTime.toISOString(),
          code: fault.code,
          description: fault.description,
          severity: fault.severity,
          resolved: Math.random() < 0.7 // 70% chance of being resolved
        })
        
        sessionEvents.push({
          timestamp: faultTime.toISOString(),
          event: 'Fault Detected',
          details: `${fault.code}: ${fault.description}`,
          type: fault.severity === 'error' ? 'error' : 'warning'
        })
      }
      
      // Charging ongoing events (every 10-15 minutes)
      for (let i = 0; i < sessionDurationMinutes; i += Math.floor(Math.random() * 5) + 10) {
        const eventTime = new Date(startTime.getTime() + i * 60000)
        const socAtTime = initialSOC + (finalSOC - initialSOC) * (i / sessionDurationMinutes)
        const energyAtTime = (i / sessionDurationMinutes) * totalEnergy
        
        sessionEvents.push({
          timestamp: eventTime.toISOString(),
          event: 'Charging Ongoing',
          details: `${Math.round(socAtTime)}% ${Math.round(socAtTime + 2)}%, +${energyAtTime.toFixed(1)} kWh`,
          type: 'info'
        })
      }
      
      // Session completed event
      sessionEvents.push({
        timestamp: endTime.toISOString(),
        event: 'Session Completed',
        details: `Final SoC: ${finalSOC}%, Total Energy: ${totalEnergy.toFixed(1)} kWh`,
        type: 'success'
      })
      
      // Sort events by timestamp
      sessionEvents.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
      
      for (let minute = 0; minute <= sessionDurationMinutes; minute++) {
        // Simulate realistic charging curve
        let power = Math.min(vehicle.maxPower, 150) * (0.9 + Math.random() * 0.2)
        
        // Reduce power as SOC increases (realistic charging curve)
        const socProgress = minute / sessionDurationMinutes
        if (socProgress > 0.8) {
          power *= 0.5
        } else if (socProgress > 0.6) {
          power *= 0.8
        }
        
        const soc = initialSOC + (finalSOC - initialSOC) * (minute / sessionDurationMinutes)
        
        powerTimeline.push({ time: minute, power: Math.round(power * 100) / 100 })
        socTimeline.push({ time: minute, soc: Math.round(soc * 100) / 100 })
      }
      
      addHistoricalSession({
        id: `HIST_${yesterday.getFullYear()}${(yesterday.getMonth() + 1).toString().padStart(2, '0')}${yesterday.getDate().toString().padStart(2, '0')}_${i.toString().padStart(3, '0')}`,
        connectorId: (i % 8) + 1,
        vehicle: vehicle.name,
        capacity: Math.max(0, vehicle.capacity),
        maxPower: Math.max(0, vehicle.maxPower),
        initialSOC: initialSOC,
        currentSOC: finalSOC,
        targetSOC: Math.min(100, finalSOC + Math.floor(Math.random() * 10)),
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        status: 'completed',
        totalEnergy: totalEnergy,
        currentPower: 0,
        current: 0,
        voltage: Math.max(0, 400 + Math.random() * 100),
        transactionId: Math.floor(Math.random() * 1000000),
        meterStart: 0,
        meterStop: totalEnergy,
        powerTimeline: limitTimelineData(powerTimeline),
        socTimeline: limitTimelineData(socTimeline),
        sessionEvents: sessionEvents,
        faultCodes: faultCodes
      })
      
      simulatorState.totalSessions++
      simulatorState.totalEnergy += totalEnergy
      simulatorState.totalRevenue += totalEnergy * 2.5
    }
    
    logger.info('Sample data initialized successfully with 30 historical sessions')
  } catch (error) {
    logger.error('Error initializing sample data:', error.message)
    addAlert('error', 'Initialization Error', 'Failed to initialize sample data')
  }
}

// Enhanced API Routes
app.get('/api/dashboard/summary', (req, res) => {
  try {
    const activeConnectors = (simulatorState.connectors || []).filter(c => c.status === 'Charging').length
    const totalPower = Math.max(0, (simulatorState.currentSessions || []).reduce((sum, s) => sum + (s.currentPower || 0), 0))
    
    const kpis = [
      { label: 'Total Energy', value: `${Math.max(0, simulatorState.totalEnergy).toFixed(0)} kWh` },
      { label: 'Active Sessions', value: activeConnectors.toString() },
      { label: 'Total Power', value: `${totalPower.toFixed(0)} kW` },
      { label: 'Connectors', value: `${activeConnectors}/${(simulatorState.connectors || []).length}` },
      { label: 'Uptime', value: '99.8%' },
      { label: 'Revenue', value: `€${Math.max(0, simulatorState.totalRevenue).toFixed(0)}` },
      { label: 'Efficiency', value: '94.2%' }
    ]
    
    // Ensure all data is valid before sending
    const safePowerHistory = simulatorState.powerHistory.map(p => ({
      power: Math.max(0, p.power || 0),
      time: `${p.hour.toString().padStart(2, '0')}:00`
    }))
    
    const safeUtilizationHistory = simulatorState.utilizationHistory.map(u => ({
      percent: Math.max(0, Math.min(100, u.percent || 0)),
      time: `${u.hour.toString().padStart(2, '0')}:00`
    }))
    
    const safeConnectorStatus = simulatorState.connectors.map(c => ({
      status: c.status.toLowerCase(),
      connectorId: c.id
    }))
    
    res.json({
      kpis,
      power: safePowerHistory,
      utilization: safeUtilizationHistory,
      connectorStatus: safeConnectorStatus
    })
  } catch (error) {
    logger.error('Error in dashboard summary:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/simulator/status', (req, res) => {
  try {
    res.json({
      isRunning: simulatorState.isRunning,
      isPaused: simulatorState.isPaused,
      ocppVersion: simulatorState.ocppVersion,
      activeSessions: simulatorState.currentSessions.length,
      totalConnectors: simulatorState.connectors.length,
      systemStatus: simulatorState.systemStatus,
      lastHeartbeat: simulatorState.lastHeartbeat,
      currentSessions: simulatorState.currentSessions.map(s => ({
        id: s.id,
        connectorId: s.connectorId,
        vehicle: s.vehicle,
        capacity: s.capacity,
        maxPower: s.maxPower,
        initialSOC: s.initialSOC,
        currentSOC: s.currentSOC,
        targetSOC: s.targetSOC,
        startTime: s.startTime,
        lastUpdate: s.lastUpdate,
        status: s.status,
        totalEnergy: s.totalEnergy,
        currentPower: s.currentPower,
        current: s.current,
        voltage: s.voltage,
        transactionId: s.transactionId,
        meterStart: s.meterStart,
        meterStop: s.meterStop,
        chargingCurve: s.chargingCurve
      })),
      connectors: simulatorState.connectors.map(c => ({
        id: c.id,
        site: c.site,
        status: c.status,
        availability: c.availability,
        power: c.power,
        current: c.current,
        voltage: c.voltage,
        errorCode: c.errorCode,
        lastUpdate: c.lastUpdate
      }))
    })
  } catch (error) {
    logger.error('Error getting simulator status:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.post('/api/simulator/start', (req, res) => {
  try {
    startSimulator()
    res.json({ success: true, message: 'OCPP Simulator started' })
  } catch (error) {
    logger.error('Error starting simulator:', error.message)
    res.status(400).json({ success: false, message: error.message })
  }
})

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

app.get('/api/sessions', (req, res) => {
  try {
    const { status, limit = 50, offset = 0, date } = req.query
    
    let sessions = [...simulatorState.currentSessions, ...simulatorState.historicalSessions]
    
    if (status) {
      sessions = sessions.filter(s => s.status === status)
    }
    
    // Filter by date if provided
    if (date) {
      const targetDate = new Date(date)
      const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate())
      const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate() + 1)
      
      sessions = sessions.filter(s => {
        const sessionDate = new Date(s.startTime)
        return sessionDate >= startOfDay && sessionDate < endOfDay
      })
    }
    
    // Sort by start time (newest first)
    sessions.sort((a, b) => new Date(b.startTime) - new Date(a.startTime))
    
    // Apply pagination
    const paginatedSessions = sessions.slice(parseInt(offset), parseInt(offset) + parseInt(limit))
    
    res.json({
      sessions: paginatedSessions,
      total: sessions.length,
      limit: parseInt(limit),
      offset: parseInt(offset)
    })
  } catch (error) {
    logger.error('Error getting sessions:', error.message)
    res.status(500).json({ error: 'Internal server error', message: error.message })
  }
})

app.get('/api/sessions/:id', (req, res) => {
  try {
    const { id } = req.params
    
    // Search in both current and historical sessions
    const allSessions = [...simulatorState.currentSessions, ...simulatorState.historicalSessions]
    const session = allSessions.find(s => s.id === id)
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' })
    }
    
    // Combine power and SoC timeline data for the graph
    const timelineData = []
    const maxTime = Math.max(
      session.powerTimeline.length > 0 ? Math.max(...session.powerTimeline.map(p => p.time)) : 0,
      session.socTimeline.length > 0 ? Math.max(...session.socTimeline.map(s => s.time)) : 0
    )
    
    // Create combined timeline data
    for (let i = 0; i <= maxTime; i++) {
      const powerEntry = session.powerTimeline.find(p => p.time === i)
      const socEntry = session.socTimeline.find(s => s.time === i)
      
      timelineData.push({
        time: i,
        power: powerEntry ? powerEntry.power : (i === 0 ? 0 : timelineData[i-1]?.power || 0),
        soc: socEntry ? socEntry.soc : (i === 0 ? session.initialSOC : timelineData[i-1]?.soc || session.initialSOC)
      })
    }
    
    res.json({
      session: {
        ...session,
        timelineData,
        sessionEvents: session.sessionEvents || [],
        faultCodes: session.faultCodes || []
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

// Enhanced Socket.IO connection handling
io.on('connection', (socket) => {
  logger.info('Client connected:', socket.id)
  
  // Send initial state
  socket.emit('simulator-update', {
    state: simulatorState,
    timestamp: now()
  })
  
  socket.on('disconnect', () => {
    logger.info('Client disconnected:', socket.id)
  })
  
  socket.on('request-status', () => {
    socket.emit('simulator-update', {
      state: simulatorState,
      timestamp: now()
    })
  })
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
      simulatorRunning: simulatorState.isRunning,
      simulatorPaused: simulatorState.isPaused,
      activeSessions: (simulatorState.currentSessions || []).length,
      ocppVersion: simulatorState.ocppVersion,
      systemStatus: simulatorState.systemStatus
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

// Test CORS endpoint
app.get('/test-cors', (req, res) => {
  console.log('Test CORS endpoint called from origin:', req.headers.origin);
  res.json({ message: 'CORS test', origin: req.headers.origin });
});

// Detailed health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: now(),
    uptime: process.uptime(),
    version: '3.6.49',
    simulator: {
      running: simulatorState.isRunning,
      paused: simulatorState.isPaused,
      activeSessions: simulatorState.currentSessions.length,
      totalSessions: simulatorState.totalSessions
    },
    aiServices: {
      loadBalancer: loadBalancer ? 'active' : 'inactive',
      pricingEngine: pricingEngine ? 'active' : 'inactive',
      gridIntegration: gridIntegration ? 'active' : 'inactive',
    }
  })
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
app.post('/api/simulator/reset', (req, res) => {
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
    
    // Reinitialize sample data
    initializeSampleData()
    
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
        location: 'Downtown Mall',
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
        location: 'Business District',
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
        location: 'Highway Rest Stop',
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

// Improved server startup with better error handling
const startServer = async () => {
  try {
    // Initialize with sample data
    initializeSampleData()
    initializeIndexes()
    initializeAIServices()
    logger.info('✅ Sample data, indexes, and AI services initialized')
    
    server.listen(PORT, HOST, () => {
      logger.info(`🚀 WATTR Backend v3.6.49 listening on ${HOST}:${PORT}`)
      logger.info('🔌 OCPP Charging simulator ready')
      logger.info('📊 Dashboard API endpoints available')
      logger.info('💡 Use POST /api/simulator/start to start the simulator')
      logger.info(`🌐 Server running at http://${HOST}:${PORT}`)
      logger.info(`🏥 Health check available at http://${HOST}:${PORT}/health`)
      logger.info(`🏥 Healthz check available at http://${HOST}:${PORT}/healthz`)
    })
    
    // Handle server errors
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        const newPort = PORT + 1
        logger.error(`❌ Port ${PORT} is already in use. Trying port ${newPort}...`)
        server.listen(newPort, HOST, () => {
          logger.info(`🚀 WATTR Backend v3.6.49 listening on ${HOST}:${newPort}`)
          logger.info('🔌 OCPP Charging simulator ready')
          logger.info('📊 Dashboard API endpoints available')
          logger.info('💡 Use POST /api/simulator/start to start the simulator')
          logger.info(`🌐 Server running at http://${HOST}:${newPort}`)
          logger.info(`🏥 Health check available at http://${HOST}:${newPort}/health`)
          logger.info(`🏥 Healthz check available at http://${HOST}:${newPort}/healthz`)
        })
      } else {
        logger.error('❌ Server error:', error.message)
        process.exit(1)
      }
    })
    
    // Graceful shutdown
    process.on('SIGTERM', () => {
      logger.info('🔄 SIGTERM received, shutting down gracefully...')
      
      // Stop AI services
      if (loadBalancer) {
        loadBalancer.stop()
      }
      if (pricingEngine) {
        pricingEngine.stop()
      }
      if (gridIntegration) {
        gridIntegration.stop()
      }
      
      // Clear intervals
      if (simulatorState.simInterval) {
        clearInterval(simulatorState.simInterval)
        simulatorState.simInterval = null
      }
      
      server.close(() => {
        logger.info('✅ Server closed')
        process.exit(0)
      })
      
      // Force close after 10 seconds
      setTimeout(() => {
        logger.error('❌ Forced shutdown after timeout')
        process.exit(1)
      }, 10000)
    })
    
    process.on('SIGINT', () => {
      logger.info('🔄 SIGINT received, shutting down gracefully...')
      
      // Stop AI services
      if (loadBalancer) {
        loadBalancer.stop()
      }
      if (pricingEngine) {
        pricingEngine.stop()
      }
      if (gridIntegration) {
        gridIntegration.stop()
      }
      
      // Clear intervals
      if (simulatorState.simInterval) {
        clearInterval(simulatorState.simInterval)
        simulatorState.simInterval = null
      }
      
      server.close(() => {
        logger.info('✅ Server closed')
        process.exit(0)
      })
    })
    
    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error)
      process.exit(1)
    })
    
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason)
      process.exit(1)
    })
    
  } catch (error) {
    logger.error('❌ Failed to start server:', error.message)
    process.exit(1)
  }
}

// Start the server - Force Render deployment update
startServer()