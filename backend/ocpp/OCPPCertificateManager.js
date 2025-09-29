import winston from 'winston'
import crypto from 'crypto'
import fs from 'fs/promises'
import path from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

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

export class OCPPCertificateManager {
  constructor() {
    this.certificates = new Map()
    this.certificateStorage = './certificates'
    this.caCertificates = new Map()
    this.initializeStorage()
  }

  // Initialize certificate storage
  async initializeStorage() {
    try {
      await fs.mkdir(this.certificateStorage, { recursive: true })
      await fs.mkdir(path.join(this.certificateStorage, 'ca'), { recursive: true })
      await fs.mkdir(path.join(this.certificateStorage, 'client'), { recursive: true })
      await fs.mkdir(path.join(this.certificateStorage, 'server'), { recursive: true })
      
      // Generate CA certificate if it doesn't exist
      await this.generateCACertificate()
      
      logger.info('Certificate storage initialized')
    } catch (error) {
      logger.error('Error initializing certificate storage:', error)
    }
  }

  // Generate CA certificate
  async generateCACertificate() {
    try {
      const caKeyPath = path.join(this.certificateStorage, 'ca', 'ca-key.pem')
      const caCertPath = path.join(this.certificateStorage, 'ca', 'ca-cert.pem')
      
      // Check if CA certificate already exists
      try {
        await fs.access(caCertPath)
        logger.info('CA certificate already exists')
        return
      } catch {
        // CA certificate doesn't exist, generate it
      }

      // Generate CA private key
      const caKeyCommand = `openssl genrsa -out "${caKeyPath}" 4096`
      await execAsync(caKeyCommand)

      // Generate CA certificate
      const caCertCommand = `openssl req -new -x509 -days 3650 -key "${caKeyPath}" -out "${caCertPath}" -subj "/C=SE/ST=Stockholm/L=Stockholm/O=VoltPilot/OU=CSMS/CN=VoltPilot-CA"`
      await execAsync(caCertCommand)

      // Store CA certificate info
      const caCertData = await fs.readFile(caCertPath, 'utf8')
      this.caCertificates.set('VoltPilot-CA', {
        certificate: caCertData,
        privateKey: await fs.readFile(caKeyPath, 'utf8'),
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000), // 10 years
        type: 'CA'
      })

      logger.info('CA certificate generated successfully')
    } catch (error) {
      logger.error('Error generating CA certificate:', error)
    }
  }

  // Install certificate
  async installCertificate(chargePointId, certificateType, certificate) {
    try {
      const certificateId = this.generateCertificateId(certificate)
      
      // Validate certificate
      const validationResult = await this.validateCertificate(certificate)
      if (!validationResult.valid) {
        return {
          status: 'Rejected',
          statusInfo: {
            reason: validationResult.reason
          }
        }
      }

      // Parse certificate information
      const certInfo = await this.parseCertificate(certificate)
      
      // Store certificate
      const certificateData = {
        id: certificateId,
        chargePointId,
        certificateType,
        certificate,
        ...certInfo,
        installedAt: new Date(),
        status: 'Installed'
      }

      this.certificates.set(certificateId, certificateData)

      // Save certificate to file
      const fileName = `${certificateType}_${chargePointId}_${certificateId}.pem`
      const filePath = path.join(this.certificateStorage, certificateType.toLowerCase(), fileName)
      await fs.writeFile(filePath, certificate)

      logger.info(`Certificate installed for ${chargePointId}: ${certificateType} (${certificateId})`)

      return {
        status: 'Accepted',
        certificateId
      }
    } catch (error) {
      logger.error(`Error installing certificate for ${chargePointId}:`, error)
      return {
        status: 'Rejected',
        statusInfo: {
          reason: 'Internal error'
        }
      }
    }
  }

  // Get installed certificate IDs
  async getInstalledCertificateIds(chargePointId, certificateType) {
    try {
      const installedCertificates = []

      for (const [id, cert] of this.certificates) {
        if (cert.chargePointId === chargePointId && 
            (!certificateType || cert.certificateType === certificateType)) {
          installedCertificates.push({
            certificateId: id,
            certificateType: cert.certificateType,
            installedAt: cert.installedAt,
            status: cert.status
          })
        }
      }

      return {
        status: 'Accepted',
        certificateHashData: installedCertificates
      }
    } catch (error) {
      logger.error(`Error getting installed certificates for ${chargePointId}:`, error)
      return {
        status: 'Rejected',
        statusInfo: {
          reason: 'Internal error'
        }
      }
    }
  }

  // Delete certificate
  async deleteCertificate(chargePointId, certificateHashData) {
    try {
      const results = []

      for (const certHash of certificateHashData) {
        const certificateId = certHash.certificateHash
        const certificateType = certHash.certificateType

        if (this.certificates.has(certificateId)) {
          const cert = this.certificates.get(certificateId)
          
          // Delete certificate file
          const fileName = `${certificateType}_${chargePointId}_${certificateId}.pem`
          const filePath = path.join(this.certificateStorage, certificateType.toLowerCase(), fileName)
          
          try {
            await fs.unlink(filePath)
          } catch (error) {
            logger.warn(`Could not delete certificate file: ${filePath}`)
          }

          // Remove from memory
          this.certificates.delete(certificateId)

          results.push({
            certificateHash: certificateId,
            status: 'Accepted'
          })

          logger.info(`Certificate deleted for ${chargePointId}: ${certificateType} (${certificateId})`)
        } else {
          results.push({
            certificateHash: certificateId,
            status: 'NotFound'
          })
        }
      }

      return {
        status: 'Accepted',
        certificateHashData: results
      }
    } catch (error) {
      logger.error(`Error deleting certificates for ${chargePointId}:`, error)
      return {
        status: 'Rejected',
        statusInfo: {
          reason: 'Internal error'
        }
      }
    }
  }

  // Generate certificate ID (hash)
  generateCertificateId(certificate) {
    return crypto.createHash('sha256').update(certificate).digest('hex').substring(0, 16)
  }

  // Validate certificate
  async validateCertificate(certificate) {
    try {
      // Basic PEM format validation
      if (!certificate.includes('-----BEGIN CERTIFICATE-----') || 
          !certificate.includes('-----END CERTIFICATE-----')) {
        return { valid: false, reason: 'Invalid certificate format' }
      }

      // Check certificate expiration
      const certInfo = await this.parseCertificate(certificate)
      if (certInfo.expiresAt && certInfo.expiresAt < new Date()) {
        return { valid: false, reason: 'Certificate has expired' }
      }

      // Check certificate validity period (not too far in the future)
      if (certInfo.validFrom && certInfo.validFrom > new Date(Date.now() + 24 * 60 * 60 * 1000)) {
        return { valid: false, reason: 'Certificate is not yet valid' }
      }

      return { valid: true }
    } catch (error) {
      logger.error('Error validating certificate:', error)
      return { valid: false, reason: 'Certificate validation failed' }
    }
  }

  // Parse certificate information
  async parseCertificate(certificate) {
    try {
      // Use OpenSSL to parse certificate
      const tempFile = path.join(this.certificateStorage, 'temp_cert.pem')
      await fs.writeFile(tempFile, certificate)

      const command = `openssl x509 -in "${tempFile}" -text -noout`
      const { stdout } = await execAsync(command)

      // Clean up temp file
      await fs.unlink(tempFile)

      // Parse certificate information
      const subjectMatch = stdout.match(/Subject: (.+)/)
      const issuerMatch = stdout.match(/Issuer: (.+)/)
      const notBeforeMatch = stdout.match(/Not Before: (.+)/)
      const notAfterMatch = stdout.match(/Not After: (.+)/)
      const serialMatch = stdout.match(/Serial Number:\s*(.+)/)

      return {
        subject: subjectMatch ? subjectMatch[1] : 'Unknown',
        issuer: issuerMatch ? issuerMatch[1] : 'Unknown',
        validFrom: notBeforeMatch ? new Date(notBeforeMatch[1]) : null,
        expiresAt: notAfterMatch ? new Date(notAfterMatch[1]) : null,
        serialNumber: serialMatch ? serialMatch[1].trim() : 'Unknown'
      }
    } catch (error) {
      logger.error('Error parsing certificate:', error)
      return {
        subject: 'Unknown',
        issuer: 'Unknown',
        validFrom: null,
        expiresAt: null,
        serialNumber: 'Unknown'
      }
    }
  }

  // Generate client certificate
  async generateClientCertificate(chargePointId) {
    try {
      const caKeyPath = path.join(this.certificateStorage, 'ca', 'ca-key.pem')
      const caCertPath = path.join(this.certificateStorage, 'ca', 'ca-cert.pem')
      const clientKeyPath = path.join(this.certificateStorage, 'client', `${chargePointId}-key.pem`)
      const clientCsrPath = path.join(this.certificateStorage, 'client', `${chargePointId}.csr`)
      const clientCertPath = path.join(this.certificateStorage, 'client', `${chargePointId}-cert.pem`)

      // Generate client private key
      const keyCommand = `openssl genrsa -out "${clientKeyPath}" 2048`
      await execAsync(keyCommand)

      // Generate certificate signing request
      const csrCommand = `openssl req -new -key "${clientKeyPath}" -out "${clientCsrPath}" -subj "/C=SE/ST=Stockholm/L=Stockholm/O=VoltPilot/OU=CSMS/CN=${chargePointId}"`
      await execAsync(csrCommand)

      // Sign certificate with CA
      const certCommand = `openssl x509 -req -in "${clientCsrPath}" -CA "${caCertPath}" -CAkey "${caKeyPath}" -CAcreateserial -out "${clientCertPath}" -days 365`
      await execAsync(certCommand)

      // Read generated certificate
      const certificate = await fs.readFile(clientCertPath, 'utf8')
      const privateKey = await fs.readFile(clientKeyPath, 'utf8')

      // Clean up CSR file
      await fs.unlink(clientCsrPath)

      logger.info(`Client certificate generated for ${chargePointId}`)

      return {
        certificate,
        privateKey,
        certificatePath: clientCertPath,
        privateKeyPath: clientKeyPath
      }
    } catch (error) {
      logger.error(`Error generating client certificate for ${chargePointId}:`, error)
      throw error
    }
  }

  // Generate server certificate
  async generateServerCertificate() {
    try {
      const caKeyPath = path.join(this.certificateStorage, 'ca', 'ca-key.pem')
      const caCertPath = path.join(this.certificateStorage, 'ca', 'ca-cert.pem')
      const serverKeyPath = path.join(this.certificateStorage, 'server', 'server-key.pem')
      const serverCsrPath = path.join(this.certificateStorage, 'server', 'server.csr')
      const serverCertPath = path.join(this.certificateStorage, 'server', 'server-cert.pem')

      // Generate server private key
      const keyCommand = `openssl genrsa -out "${serverKeyPath}" 2048`
      await execAsync(keyCommand)

      // Generate certificate signing request
      const csrCommand = `openssl req -new -key "${serverKeyPath}" -out "${serverCsrPath}" -subj "/C=SE/ST=Stockholm/L=Stockholm/O=VoltPilot/OU=CSMS/CN=VoltPilot-CSMS"`
      await execAsync(csrCommand)

      // Sign certificate with CA
      const certCommand = `openssl x509 -req -in "${serverCsrPath}" -CA "${caCertPath}" -CAkey "${caKeyPath}" -CAcreateserial -out "${serverCertPath}" -days 365`
      await execAsync(certCommand)

      // Read generated certificate
      const certificate = await fs.readFile(serverCertPath, 'utf8')
      const privateKey = await fs.readFile(serverKeyPath, 'utf8')

      // Clean up CSR file
      await fs.unlink(serverCsrPath)

      logger.info('Server certificate generated successfully')

      return {
        certificate,
        privateKey,
        certificatePath: serverCertPath,
        privateKeyPath: serverKeyPath
      }
    } catch (error) {
      logger.error('Error generating server certificate:', error)
      throw error
    }
  }

  // Get certificate by ID
  getCertificate(certificateId) {
    return this.certificates.get(certificateId)
  }

  // Get all certificates for a charge point
  getCertificatesForChargePoint(chargePointId) {
    const certificates = []
    for (const [id, cert] of this.certificates) {
      if (cert.chargePointId === chargePointId) {
        certificates.push(cert)
      }
    }
    return certificates
  }

  // Get all certificates (for admin purposes)
  getAllCertificates() {
    const certificates = []
    for (const [id, cert] of this.certificates) {
      certificates.push({
        id,
        ...cert
      })
    }
    return certificates
  }

  // Get certificate statistics
  getCertificateStats() {
    const stats = {
      totalCertificates: this.certificates.size,
      certificatesByType: {},
      certificatesByStatus: {},
      expiredCertificates: 0,
      expiringSoon: 0
    }

    const now = new Date()
    const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

    for (const [id, cert] of this.certificates) {
      // Count by type
      if (!stats.certificatesByType[cert.certificateType]) {
        stats.certificatesByType[cert.certificateType] = 0
      }
      stats.certificatesByType[cert.certificateType]++

      // Count by status
      if (!stats.certificatesByStatus[cert.status]) {
        stats.certificatesByStatus[cert.status] = 0
      }
      stats.certificatesByStatus[cert.status]++

      // Check expiration
      if (cert.expiresAt) {
        if (cert.expiresAt < now) {
          stats.expiredCertificates++
        } else if (cert.expiresAt < thirtyDaysFromNow) {
          stats.expiringSoon++
        }
      }
    }

    return stats
  }

  // Export certificate
  async exportCertificate(certificateId, format = 'PEM') {
    try {
      const cert = this.certificates.get(certificateId)
      if (!cert) {
        throw new Error('Certificate not found')
      }

      if (format === 'PEM') {
        return cert.certificate
      } else if (format === 'DER') {
        // Convert PEM to DER
        const tempFile = path.join(this.certificateStorage, 'temp_export.pem')
        await fs.writeFile(tempFile, cert.certificate)
        
        const derCommand = `openssl x509 -in "${tempFile}" -outform DER`
        const { stdout } = await execAsync(derCommand)
        
        await fs.unlink(tempFile)
        return stdout
      }

      throw new Error('Unsupported format')
    } catch (error) {
      logger.error(`Error exporting certificate ${certificateId}:`, error)
      throw error
    }
  }
}

export default OCPPCertificateManager


