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

export class OCPPReservationManager {
  constructor() {
    this.reservations = new Map()
    this.reservationCounter = 1
    this.initializeDefaultReservations()
  }

  // Initialize with some default reservations for testing
  initializeDefaultReservations() {
    const defaultReservations = [
      {
        id: 1,
        chargePointId: 'SIM-001',
        connectorId: 1,
        expiryDate: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours from now
        idTag: 'USER001',
        parentIdTag: null,
        status: 'Active',
        createdAt: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
        updatedAt: new Date(Date.now() - 30 * 60 * 1000)
      },
      {
        id: 2,
        chargePointId: 'SIM-002',
        connectorId: 2,
        expiryDate: new Date(Date.now() + 4 * 60 * 60 * 1000), // 4 hours from now
        idTag: 'USER002',
        parentIdTag: null,
        status: 'Active',
        createdAt: new Date(Date.now() - 15 * 60 * 1000), // 15 minutes ago
        updatedAt: new Date(Date.now() - 15 * 60 * 1000)
      }
    ]

    defaultReservations.forEach(reservation => {
      this.reservations.set(reservation.id, reservation)
    })

    logger.info('OCPP Reservation Manager initialized with default reservations')
  }

  // Reserve now
  async reserveNow(chargePointId, reserveNowRequest) {
    try {
      const { connectorId, expiryDate, idTag, parentIdTag, reservationId } = reserveNowRequest

      // Validate reservation request
      const validationResult = this.validateReservationRequest(chargePointId, connectorId, expiryDate, idTag)
      if (!validationResult.valid) {
        return {
          status: 'Rejected',
          statusInfo: {
            reason: validationResult.reason
          }
        }
      }

      // Check if connector is available
      const isAvailable = await this.isConnectorAvailable(chargePointId, connectorId)
      if (!isAvailable) {
        return {
          status: 'Rejected',
          statusInfo: {
            reason: 'Connector not available'
          }
        }
      }

      // Create reservation
      const reservation = {
        id: reservationId || this.reservationCounter++,
        chargePointId,
        connectorId,
        expiryDate: new Date(expiryDate),
        idTag,
        parentIdTag: parentIdTag || null,
        status: 'Active',
        createdAt: new Date(),
        updatedAt: new Date()
      }

      this.reservations.set(reservation.id, reservation)

      logger.info(`Reservation created for ${chargePointId} connector ${connectorId}: ${reservation.id}`)

      return {
        status: 'Accepted'
      }
    } catch (error) {
      logger.error(`Error creating reservation for ${chargePointId}:`, error)
      return {
        status: 'Rejected',
        statusInfo: {
          reason: 'Internal error'
        }
      }
    }
  }

  // Cancel reservation
  async cancelReservation(chargePointId, reservationId) {
    try {
      const reservation = this.reservations.get(reservationId)
      
      if (!reservation) {
        return {
          status: 'Rejected',
          statusInfo: {
            reason: 'Reservation not found'
          }
        }
      }

      if (reservation.chargePointId !== chargePointId) {
        return {
          status: 'Rejected',
          statusInfo: {
            reason: 'Reservation does not belong to this charge point'
          }
        }
      }

      if (reservation.status !== 'Active') {
        return {
          status: 'Rejected',
          statusInfo: {
            reason: 'Reservation is not active'
          }
        }
      }

      // Cancel reservation
      reservation.status = 'Cancelled'
      reservation.updatedAt = new Date()

      logger.info(`Reservation cancelled for ${chargePointId}: ${reservationId}`)

      return {
        status: 'Accepted'
      }
    } catch (error) {
      logger.error(`Error cancelling reservation for ${chargePointId}:`, error)
      return {
        status: 'Rejected',
        statusInfo: {
          reason: 'Internal error'
        }
      }
    }
  }

  // Get reservations
  getReservations(chargePointId, connectorId = null) {
    try {
      const reservations = []

      for (const [id, reservation] of this.reservations) {
        if (reservation.chargePointId === chargePointId) {
          if (connectorId === null || reservation.connectorId === connectorId) {
            reservations.push({
              id: reservation.id,
              connectorId: reservation.connectorId,
              expiryDate: reservation.expiryDate.toISOString(),
              idTag: reservation.idTag,
              parentIdTag: reservation.parentIdTag,
              status: reservation.status
            })
          }
        }
      }

      return {
        status: 'Accepted',
        reservations
      }
    } catch (error) {
      logger.error(`Error getting reservations for ${chargePointId}:`, error)
      return {
        status: 'Rejected',
        statusInfo: {
          reason: 'Internal error'
        }
      }
    }
  }

  // Validate reservation request
  validateReservationRequest(chargePointId, connectorId, expiryDate, idTag) {
    try {
      // Check required fields
      if (!chargePointId || !connectorId || !expiryDate || !idTag) {
        return { valid: false, reason: 'Missing required fields' }
      }

      // Validate connector ID
      if (connectorId < 1 || connectorId > 10) {
        return { valid: false, reason: 'Invalid connector ID' }
      }

      // Validate expiry date
      const expiry = new Date(expiryDate)
      const now = new Date()
      const maxExpiry = new Date(now.getTime() + 24 * 60 * 60 * 1000) // 24 hours max

      if (expiry <= now) {
        return { valid: false, reason: 'Expiry date must be in the future' }
      }

      if (expiry > maxExpiry) {
        return { valid: false, reason: 'Expiry date cannot be more than 24 hours in the future' }
      }

      // Validate ID tag
      if (idTag.length < 1 || idTag.length > 20) {
        return { valid: false, reason: 'ID tag must be between 1 and 20 characters' }
      }

      return { valid: true }
    } catch (error) {
      logger.error('Error validating reservation request:', error)
      return { valid: false, reason: 'Validation error' }
    }
  }

  // Check if connector is available
  async isConnectorAvailable(chargePointId, connectorId) {
    try {
      // Check for active reservations
      for (const [id, reservation] of this.reservations) {
        if (reservation.chargePointId === chargePointId && 
            reservation.connectorId === connectorId && 
            reservation.status === 'Active' &&
            reservation.expiryDate > new Date()) {
          return false
        }
      }

      // Check for active transactions (would need to integrate with transaction manager)
      // For now, assume connector is available if no active reservation
      return true
    } catch (error) {
      logger.error('Error checking connector availability:', error)
      return false
    }
  }

  // Get reservation by ID
  getReservation(reservationId) {
    return this.reservations.get(reservationId)
  }

  // Get all reservations for a charge point
  getReservationsForChargePoint(chargePointId) {
    const reservations = []
    for (const [id, reservation] of this.reservations) {
      if (reservation.chargePointId === chargePointId) {
        reservations.push(reservation)
      }
    }
    return reservations
  }

  // Get all reservations (for admin purposes)
  getAllReservations() {
    const reservations = []
    for (const [id, reservation] of this.reservations) {
      reservations.push({
        id,
        ...reservation
      })
    }
    return reservations
  }

  // Get reservation statistics
  getReservationStats() {
    const stats = {
      totalReservations: this.reservations.size,
      activeReservations: 0,
      expiredReservations: 0,
      cancelledReservations: 0,
      reservationsByChargePoint: {},
      reservationsByStatus: {},
      averageReservationDuration: 0
    }

    const now = new Date()
    let totalDuration = 0
    let validReservations = 0

    for (const [id, reservation] of this.reservations) {
      // Count by status
      if (!stats.reservationsByStatus[reservation.status]) {
        stats.reservationsByStatus[reservation.status] = 0
      }
      stats.reservationsByStatus[reservation.status]++

      // Count by charge point
      if (!stats.reservationsByChargePoint[reservation.chargePointId]) {
        stats.reservationsByChargePoint[reservation.chargePointId] = 0
      }
      stats.reservationsByChargePoint[reservation.chargePointId]++

      // Count active/expired
      if (reservation.status === 'Active') {
        if (reservation.expiryDate > now) {
          stats.activeReservations++
        } else {
          stats.expiredReservations++
        }
      } else if (reservation.status === 'Cancelled') {
        stats.cancelledReservations++
      }

      // Calculate average duration
      if (reservation.status === 'Active' || reservation.status === 'Cancelled') {
        const duration = reservation.expiryDate - reservation.createdAt
        totalDuration += duration
        validReservations++
      }
    }

    if (validReservations > 0) {
      stats.averageReservationDuration = totalDuration / validReservations
    }

    return stats
  }

  // Clean up expired reservations
  cleanupExpiredReservations() {
    const now = new Date()
    let cleanedCount = 0

    for (const [id, reservation] of this.reservations) {
      if (reservation.status === 'Active' && reservation.expiryDate <= now) {
        reservation.status = 'Expired'
        reservation.updatedAt = new Date()
        cleanedCount++
      }
    }

    if (cleanedCount > 0) {
      logger.info(`Cleaned up ${cleanedCount} expired reservations`)
    }

    return cleanedCount
  }

  // Create reservation for specific time slot
  createTimeSlotReservation(chargePointId, connectorId, startTime, endTime, idTag, parentIdTag = null) {
    try {
      const start = new Date(startTime)
      const end = new Date(endTime)

      // Validate time slot
      if (start >= end) {
        throw new Error('Start time must be before end time')
      }

      if (start <= new Date()) {
        throw new Error('Start time must be in the future')
      }

      // Check availability for the time slot
      const isAvailable = this.isTimeSlotAvailable(chargePointId, connectorId, start, end)
      if (!isAvailable) {
        throw new Error('Time slot is not available')
      }

      // Create reservation
      const reservation = {
        id: this.reservationCounter++,
        chargePointId,
        connectorId,
        expiryDate: end,
        idTag,
        parentIdTag,
        status: 'Active',
        createdAt: new Date(),
        updatedAt: new Date(),
        startTime: start,
        endTime: end
      }

      this.reservations.set(reservation.id, reservation)

      logger.info(`Time slot reservation created for ${chargePointId} connector ${connectorId}: ${reservation.id}`)

      return reservation
    } catch (error) {
      logger.error('Error creating time slot reservation:', error)
      throw error
    }
  }

  // Check if time slot is available
  isTimeSlotAvailable(chargePointId, connectorId, startTime, endTime) {
    for (const [id, reservation] of this.reservations) {
      if (reservation.chargePointId === chargePointId && 
          reservation.connectorId === connectorId && 
          reservation.status === 'Active') {
        
        const reservationStart = reservation.startTime || reservation.createdAt
        const reservationEnd = reservation.expiryDate

        // Check for overlap
        if (startTime < reservationEnd && endTime > reservationStart) {
          return false
        }
      }
    }
    return true
  }

  // Get available time slots
  getAvailableTimeSlots(chargePointId, connectorId, date, duration = 60) {
    try {
      const targetDate = new Date(date)
      const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate())
      const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000)

      const availableSlots = []
      const slotDuration = duration * 60 * 1000 // Convert minutes to milliseconds

      // Get existing reservations for the day
      const existingReservations = []
      for (const [id, reservation] of this.reservations) {
        if (reservation.chargePointId === chargePointId && 
            reservation.connectorId === connectorId && 
            reservation.status === 'Active') {
          
          const reservationStart = reservation.startTime || reservation.createdAt
          const reservationEnd = reservation.expiryDate

          if (reservationStart < endOfDay && reservationEnd > startOfDay) {
            existingReservations.push({
              start: Math.max(reservationStart, startOfDay),
              end: Math.min(reservationEnd, endOfDay)
            })
          }
        }
      }

      // Sort reservations by start time
      existingReservations.sort((a, b) => a.start - b.start)

      // Find available slots
      let currentTime = startOfDay
      const now = new Date()

      for (const reservation of existingReservations) {
        // Check if there's a gap before this reservation
        if (currentTime < reservation.start) {
          const gapDuration = reservation.start - currentTime
          if (gapDuration >= slotDuration) {
            availableSlots.push({
              start: new Date(currentTime),
              end: new Date(currentTime + slotDuration)
            })
          }
        }
        currentTime = Math.max(currentTime, reservation.end)
      }

      // Check if there's a gap after the last reservation
      if (currentTime < endOfDay) {
        const remainingDuration = endOfDay - currentTime
        if (remainingDuration >= slotDuration) {
          availableSlots.push({
            start: new Date(currentTime),
            end: new Date(currentTime + slotDuration)
          })
        }
      }

      // Filter out slots in the past
      return availableSlots.filter(slot => slot.start > now)
    } catch (error) {
      logger.error('Error getting available time slots:', error)
      return []
    }
  }

  // Update reservation
  updateReservation(reservationId, updates) {
    try {
      const reservation = this.reservations.get(reservationId)
      if (!reservation) {
        throw new Error('Reservation not found')
      }

      // Update allowed fields
      const allowedFields = ['expiryDate', 'idTag', 'parentIdTag', 'status']
      for (const field of allowedFields) {
        if (updates[field] !== undefined) {
          reservation[field] = updates[field]
        }
      }

      reservation.updatedAt = new Date()

      logger.info(`Reservation updated: ${reservationId}`)

      return reservation
    } catch (error) {
      logger.error('Error updating reservation:', error)
      throw error
    }
  }
}

export default OCPPReservationManager


