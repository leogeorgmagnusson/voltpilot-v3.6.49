/**
 * VDV 463 Adapter
 * Normalizes ITCS/BMS messages into VoltPilot depot store
 */

import logger from '../utils/logger.js'

class VDV463Adapter {
  constructor(dbManager = null) {
    this.dbManager = dbManager
    this.messageQueue = []
    this.isProcessing = false
  }

  /**
   * Normalize VDV 463 trip message to VoltPilot format
   * @param {Object} vdvMessage - Raw VDV 463 message (XML or JSON)
   * @returns {Object} Normalized trip object
   */
  normalizeTrip(vdvMessage) {
    try {
      // Support both JSON and XML-like structures
      const trip = vdvMessage.trip || vdvMessage

      const normalized = {
        siteId: this.extractSiteId(trip),
        vehicleId: trip.vehicleId || trip.VehicleId || trip.vehicle_id || null,
        chargerId: trip.chargerId || trip.ChargerId || trip.charger_id || null,
        departAt: this.parseTimestamp(trip.departAt || trip.DepartAt || trip.depart_at),
        energyTargetKwh: this.parseNumber(trip.energyTargetKwh || trip.EnergyTargetKwh || trip.energy_target_kwh),
        socTarget: this.parseNumber(trip.socTarget || trip.SocTarget || trip.soc_target),
        minReadyAt: this.parseTimestamp(trip.minReadyAt || trip.MinReadyAt || trip.min_ready_at),
        status: trip.status || 'planned',
        externalId: trip.externalId || trip.ExternalId || trip.external_id || null
      }

      // Validate required fields
      if (!normalized.vehicleId || !normalized.departAt) {
        throw new Error('Missing required fields: vehicleId and departAt')
      }

      return normalized
    } catch (error) {
      logger.error('Error normalizing VDV 463 trip:', error.message)
      throw error
    }
  }

  /**
   * Normalize VDV 261 preconditioning message to VoltPilot format
   * @param {Object} vdvMessage - Raw VDV 261 message
   * @returns {Object} Normalized preconditioning job object
   */
  normalizePreconditioningJob(vdvMessage) {
    try {
      const job = vdvMessage.preconditioningJob || vdvMessage

      const normalized = {
        siteId: this.extractSiteId(job),
        vehicleId: job.vehicleId || job.VehicleId || job.vehicle_id || null,
        tripId: job.tripId || job.TripId || job.trip_id || null,
        targetTempCelsius: this.parseNumber(job.targetTempCelsius || job.TargetTempCelsius || job.target_temp_celsius),
        startAt: this.parseTimestamp(job.startAt || job.StartAt || job.start_at),
        durationMins: this.parseNumber(job.durationMins || job.DurationMins || job.duration_mins) || 15,
        vdv261MessageId: job.messageId || job.MessageId || job.message_id || null,
        status: job.status || 'scheduled'
      }

      // Validate required fields
      if (!normalized.vehicleId || !normalized.startAt) {
        throw new Error('Missing required fields: vehicleId and startAt')
      }

      return normalized
    } catch (error) {
      logger.error('Error normalizing VDV 261 preconditioning job:', error.message)
      throw error
    }
  }

  /**
   * Extract site ID from message (may be embedded in different fields)
   */
  extractSiteId(message) {
    return message.siteId || message.SiteId || message.site_id || 
           message.depotId || message.DepotId || message.depot_id || 
           'ocpp-site' // default fallback
  }

  /**
   * Parse timestamp to ISO 8601 format
   */
  parseTimestamp(value) {
    if (!value) return null
    try {
      const date = new Date(value)
      if (isNaN(date.getTime())) return null
      return date.toISOString()
    } catch {
      return null
    }
  }

  /**
   * Parse number safely
   */
  parseNumber(value) {
    if (value === null || value === undefined || value === '') return null
    const num = Number(value)
    return isNaN(num) ? null : num
  }

  /**
   * Process and store trip in database
   * @param {Object} vdvMessage - Raw VDV 463 message
   * @returns {Object} Created trip record
   */
  async processTrip(vdvMessage) {
    if (!this.dbManager) {
      throw new Error('Database manager not configured')
    }

    try {
      const normalized = this.normalizeTrip(vdvMessage)

      // Check for duplicate based on externalId
      if (normalized.externalId) {
        const existing = await this.dbManager.query(
          `SELECT id FROM trips WHERE vehicle_id = $1 AND depart_at = $2 LIMIT 1`,
          [normalized.vehicleId, normalized.departAt]
        )
        if (existing.rows.length > 0) {
          logger.info(`Trip already exists for vehicle ${normalized.vehicleId} at ${normalized.departAt}`)
          return existing.rows[0]
        }
      }

      // Insert trip
      const result = await this.dbManager.query(
        `INSERT INTO trips (site_id, vehicle_id, charger_id, depart_at, energy_target_kwh, soc_target, min_ready_at, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          normalized.siteId,
          normalized.vehicleId,
          normalized.chargerId,
          normalized.departAt,
          normalized.energyTargetKwh,
          normalized.socTarget,
          normalized.minReadyAt,
          normalized.status
        ]
      )

      const trip = result.rows[0]
      logger.info(`Created trip ${trip.id} for vehicle ${trip.vehicle_id}`)

      return trip
    } catch (error) {
      logger.error('Error processing VDV 463 trip:', error.message)
      throw error
    }
  }

  /**
   * Process and store preconditioning job in database
   * @param {Object} vdvMessage - Raw VDV 261 message
   * @returns {Object} Created preconditioning job record
   */
  async processPreconditioningJob(vdvMessage) {
    if (!this.dbManager) {
      throw new Error('Database manager not configured')
    }

    try {
      const normalized = this.normalizePreconditioningJob(vdvMessage)

      // Check for duplicate based on vdv261MessageId
      if (normalized.vdv261MessageId) {
        const existing = await this.dbManager.query(
          `SELECT id FROM preconditioning_jobs WHERE vdv261_message_id = $1 LIMIT 1`,
          [normalized.vdv261MessageId]
        )
        if (existing.rows.length > 0) {
          logger.info(`Preconditioning job already exists with message ID ${normalized.vdv261MessageId}`)
          return existing.rows[0]
        }
      }

      // Insert preconditioning job
      const result = await this.dbManager.query(
        `INSERT INTO preconditioning_jobs (site_id, vehicle_id, trip_id, target_temp_celsius, start_at, duration_mins, vdv261_message_id, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          normalized.siteId,
          normalized.vehicleId,
          normalized.tripId,
          normalized.targetTempCelsius,
          normalized.startAt,
          normalized.durationMins,
          normalized.vdv261MessageId,
          normalized.status
        ]
      )

      const job = result.rows[0]
      logger.info(`Created preconditioning job ${job.id} for vehicle ${job.vehicle_id}`)

      return job
    } catch (error) {
      logger.error('Error processing VDV 261 preconditioning job:', error.message)
      throw error
    }
  }

  /**
   * Batch process multiple messages
   * @param {Array} messages - Array of VDV messages
   * @returns {Object} Summary of processed messages
   */
  async batchProcess(messages) {
    const results = {
      trips: { success: 0, failed: 0, errors: [] },
      preconditioningJobs: { success: 0, failed: 0, errors: [] }
    }

    for (const message of messages) {
      try {
        const messageType = message.type || message.Type || 'trip'

        if (messageType === 'trip' || messageType === 'vdv463') {
          await this.processTrip(message)
          results.trips.success++
        } else if (messageType === 'preconditioning' || messageType === 'vdv261') {
          await this.processPreconditioningJob(message)
          results.preconditioningJobs.success++
        } else {
          logger.warn(`Unknown message type: ${messageType}`)
        }
      } catch (error) {
        if (message.type === 'trip' || message.type === 'vdv463') {
          results.trips.failed++
          results.trips.errors.push(error.message)
        } else {
          results.preconditioningJobs.failed++
          results.preconditioningJobs.errors.push(error.message)
        }
      }
    }

    logger.info(`Batch processed ${messages.length} messages: ${results.trips.success} trips, ${results.preconditioningJobs.success} preconditioning jobs`)

    return results
  }

  /**
   * Parse XML message (if ITCS sends XML format)
   * @param {string} xmlString - Raw XML string
   * @returns {Object} Parsed object
   */
  parseXML(xmlString) {
    // Placeholder: In production, use a proper XML parser like 'xml2js'
    // For now, assume JSON format
    try {
      return JSON.parse(xmlString)
    } catch {
      logger.error('XML parsing not implemented, expected JSON format')
      throw new Error('XML parsing not implemented')
    }
  }

  /**
   * Validate message schema
   * @param {Object} message - Normalized message
   * @param {string} type - 'trip' or 'preconditioning'
   * @returns {boolean} True if valid
   */
  validateSchema(message, type) {
    if (type === 'trip') {
      return !!(message.vehicleId && message.departAt)
    } else if (type === 'preconditioning') {
      return !!(message.vehicleId && message.startAt)
    }
    return false
  }
}

export default VDV463Adapter

