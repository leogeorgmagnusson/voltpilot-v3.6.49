import crypto from 'crypto'
import winston from 'winston'

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console()
  ]
})

export class OCPPSecurityManager {
  constructor() {
    this.chargePointCredentials = new Map()
    this.securityProfiles = new Map()
    this.certificates = new Map()
    this.initializeDefaultCredentials()
  }

  // Initialize default credentials for development
  initializeDefaultCredentials() {
    // Default credentials for simulators
    const defaultCredentials = [
      { chargePointId: 'SIM-001', username: 'sim001', password: 'voltpilot2024' },
      { chargePointId: 'SIM-002', username: 'sim002', password: 'voltpilot2024' },
      { chargePointId: 'SIM-003', username: 'sim003', password: 'voltpilot2024' },
      { chargePointId: 'SIM-004', username: 'sim004', password: 'voltpilot2024' },
      { chargePointId: 'SIM-005', username: 'sim005', password: 'voltpilot2024' },
      { chargePointId: 'LEGACY-001', username: 'sim16_001', password: 'voltpilot2024' },
      { chargePointId: 'LEGACY-002', username: 'sim16_002', password: 'voltpilot2024' }
    ]

    defaultCredentials.forEach(cred => {
      this.chargePointCredentials.set(cred.chargePointId, {
        username: cred.username,
        password: cred.password,
        securityProfile: 'BasicAuth'
      })
    })

    logger.info('OCPP Security Manager initialized with default credentials')
  }

  // Validate Basic Authentication
  validateBasicAuth(chargePointId, authHeader) {
    try {
      if (!authHeader || !authHeader.startsWith('Basic ')) {
        logger.warn(`Missing or invalid Basic auth header for ${chargePointId}`)
        return false
      }

      const base64Credentials = authHeader.split(' ')[1]
      const credentials = Buffer.from(base64Credentials, 'base64').toString('ascii')
      const [username, password] = credentials.split(':')

      const storedCreds = this.chargePointCredentials.get(chargePointId)
      if (!storedCreds) {
        logger.warn(`No credentials found for charge point ${chargePointId}`)
        return false
      }

      const isValid = username === storedCreds.username && password === storedCreds.password
      
      if (isValid) {
        logger.info(`Successful Basic auth for charge point ${chargePointId}`)
      } else {
        logger.warn(`Failed Basic auth for charge point ${chargePointId}`)
      }

      return isValid
    } catch (error) {
      logger.error(`Error validating Basic auth for ${chargePointId}:`, error)
      return false
    }
  }

  // Add new charge point credentials
  addChargePointCredentials(chargePointId, username, password, securityProfile = 'BasicAuth') {
    this.chargePointCredentials.set(chargePointId, {
      username,
      password,
      securityProfile
    })
    logger.info(`Added credentials for charge point ${chargePointId}`)
  }

  // Remove charge point credentials
  removeChargePointCredentials(chargePointId) {
    const removed = this.chargePointCredentials.delete(chargePointId)
    if (removed) {
      logger.info(`Removed credentials for charge point ${chargePointId}`)
    }
    return removed
  }

  // Get charge point credentials
  getChargePointCredentials(chargePointId) {
    return this.chargePointCredentials.get(chargePointId)
  }

  // List all charge point credentials (for admin purposes)
  listChargePointCredentials() {
    const credentials = []
    for (const [chargePointId, creds] of this.chargePointCredentials) {
      credentials.push({
        chargePointId,
        username: creds.username,
        securityProfile: creds.securityProfile
        // Don't expose passwords
      })
    }
    return credentials
  }

  // Generate secure password
  generateSecurePassword(length = 16) {
    const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*'
    let password = ''
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length))
    }
    return password
  }

  // Validate security profile
  validateSecurityProfile(chargePointId, profile) {
    const validProfiles = ['BasicAuth', 'mTLS', 'None']
    return validProfiles.includes(profile)
  }

  // Get security profile for charge point
  getSecurityProfile(chargePointId) {
    const creds = this.chargePointCredentials.get(chargePointId)
    return creds ? creds.securityProfile : 'None'
  }

  // Certificate management for mTLS implementation
  addCertificate(chargePointId, certificate) {
    this.certificates.set(chargePointId, {
      certificate,
      installedAt: new Date(),
      status: 'installed'
    })
    logger.info(`Added certificate for charge point ${chargePointId}`)
  }

  getCertificate(chargePointId) {
    return this.certificates.get(chargePointId)
  }

  removeCertificate(chargePointId) {
    const removed = this.certificates.delete(chargePointId)
    if (removed) {
      logger.info(`Removed certificate for charge point ${chargePointId}`)
    }
    return removed
  }

  // Security audit log
  logSecurityEvent(event, chargePointId, details = {}) {
    const securityEvent = {
      timestamp: new Date().toISOString(),
      event,
      chargePointId,
      details,
      severity: this.getEventSeverity(event)
    }
    
    logger.info('Security event:', securityEvent)
    return securityEvent
  }

  getEventSeverity(event) {
    const severityMap = {
      'auth_success': 'info',
      'auth_failure': 'warn',
      'certificate_install': 'info',
      'certificate_remove': 'warn',
      'unauthorized_access': 'error',
      'connection_established': 'info',
      'connection_terminated': 'info'
    }
    return severityMap[event] || 'info'
  }
}

export default OCPPSecurityManager
