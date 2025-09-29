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

export class OCPPChargingProfileManager {
  constructor() {
    this.chargingProfiles = new Map()
    this.activeProfiles = new Map()
    this.initializeDefaultProfiles()
  }

  // Initialize default charging profiles
  initializeDefaultProfiles() {
    // Default charging profiles for different scenarios
    const defaultProfiles = [
      {
        id: 1,
        stackLevel: 0,
        chargingProfilePurpose: 'ChargePointMaxProfile',
        chargingProfileKind: 'Absolute',
        chargingSchedule: {
          id: 1,
          startSchedule: new Date().toISOString(),
          duration: 3600, // 1 hour
          chargingRateUnit: 'W',
          chargingSchedulePeriod: [
            {
              startPeriod: 0,
              limit: 22000 // 22 kW
            }
          ]
        }
      },
      {
        id: 2,
        stackLevel: 1,
        chargingProfilePurpose: 'TxDefaultProfile',
        chargingProfileKind: 'Absolute',
        chargingSchedule: {
          id: 2,
          startSchedule: new Date().toISOString(),
          duration: 7200, // 2 hours
          chargingRateUnit: 'W',
          chargingSchedulePeriod: [
            {
              startPeriod: 0,
              limit: 11000 // 11 kW
            }
          ]
        }
      },
      {
        id: 3,
        stackLevel: 2,
        chargingProfilePurpose: 'TxProfile',
        chargingProfileKind: 'Relative',
        chargingSchedule: {
          id: 3,
          startSchedule: new Date().toISOString(),
          duration: 1800, // 30 minutes
          chargingRateUnit: 'W',
          chargingSchedulePeriod: [
            {
              startPeriod: 0,
              limit: 7000 // 7 kW
            }
          ]
        }
      }
    ]

    defaultProfiles.forEach(profile => {
      this.chargingProfiles.set(profile.id, {
        ...profile,
        createdAt: new Date(),
        updatedAt: new Date()
      })
    })

    logger.info('OCPP Charging Profile Manager initialized with default profiles')
  }

  // Set charging profile
  setChargingProfile(chargePointId, setChargingProfileRequest) {
    try {
      const { id, chargingProfile } = setChargingProfileRequest

      // Validate charging profile
      const validationResult = this.validateChargingProfile(chargingProfile)
      if (!validationResult.valid) {
        return {
          status: 'Rejected',
          statusInfo: {
            reason: validationResult.reason
          }
        }
      }

      // Store the charging profile
      this.chargingProfiles.set(id, {
        ...chargingProfile,
        id,
        chargePointId,
        createdAt: new Date(),
        updatedAt: new Date()
      })

      // Activate profile if it's for current transaction
      if (chargingProfile.chargingProfilePurpose === 'TxProfile') {
        this.activeProfiles.set(chargePointId, id)
      }

      logger.info(`Charging profile set for ${chargePointId}: ID ${id}`)

      return {
        status: 'Accepted'
      }
    } catch (error) {
      logger.error(`Error setting charging profile for ${chargePointId}:`, error)
      return {
        status: 'Rejected',
        statusInfo: {
          reason: 'Internal error'
        }
      }
    }
  }

  // Clear charging profile
  clearChargingProfile(chargePointId, clearChargingProfileRequest) {
    try {
      const { id, chargingProfilePurpose, stackLevel } = clearChargingProfileRequest

      let cleared = false

      if (id) {
        // Clear specific profile by ID
        if (this.chargingProfiles.has(id)) {
          this.chargingProfiles.delete(id)
          cleared = true
        }
      } else if (chargingProfilePurpose && stackLevel !== undefined) {
        // Clear profiles by purpose and stack level
        for (const [profileId, profile] of this.chargingProfiles) {
          if (profile.chargingProfilePurpose === chargingProfilePurpose && 
              profile.stackLevel === stackLevel) {
            this.chargingProfiles.delete(profileId)
            cleared = true
          }
        }
      } else if (chargingProfilePurpose) {
        // Clear all profiles with specific purpose
        for (const [profileId, profile] of this.chargingProfiles) {
          if (profile.chargingProfilePurpose === chargingProfilePurpose) {
            this.chargingProfiles.delete(profileId)
            cleared = true
          }
        }
      }

      // Remove from active profiles if it was active
      if (this.activeProfiles.get(chargePointId) === id) {
        this.activeProfiles.delete(chargePointId)
      }

      logger.info(`Charging profile cleared for ${chargePointId}: ${cleared ? 'Success' : 'Not found'}`)

      return {
        status: cleared ? 'Accepted' : 'Unknown'
      }
    } catch (error) {
      logger.error(`Error clearing charging profile for ${chargePointId}:`, error)
      return {
        status: 'Rejected',
        statusInfo: {
          reason: 'Internal error'
        }
      }
    }
  }

  // Get charging profiles
  getChargingProfiles(chargePointId, request) {
    try {
      const { id, chargingProfilePurpose, stackLevel } = request

      let profiles = []

      if (id) {
        // Get specific profile by ID
        if (this.chargingProfiles.has(id)) {
          profiles = [this.chargingProfiles.get(id)]
        }
      } else {
        // Get profiles based on criteria
        for (const [profileId, profile] of this.chargingProfiles) {
          let include = true

          if (chargingProfilePurpose && profile.chargingProfilePurpose !== chargingProfilePurpose) {
            include = false
          }

          if (stackLevel !== undefined && profile.stackLevel !== stackLevel) {
            include = false
          }

          if (include) {
            profiles.push(profile)
          }
        }
      }

      return {
        status: 'Accepted',
        chargingProfiles: profiles
      }
    } catch (error) {
      logger.error(`Error getting charging profiles for ${chargePointId}:`, error)
      return {
        status: 'Rejected',
        statusInfo: {
          reason: 'Internal error'
        }
      }
    }
  }

  // Validate charging profile
  validateChargingProfile(profile) {
    try {
      // Check required fields
      if (!profile.stackLevel || profile.stackLevel < 0 || profile.stackLevel > 10) {
        return { valid: false, reason: 'Stack level must be between 0 and 10' }
      }

      if (!profile.chargingProfilePurpose || 
          !['ChargePointMaxProfile', 'TxDefaultProfile', 'TxProfile'].includes(profile.chargingProfilePurpose)) {
        return { valid: false, reason: 'Invalid charging profile purpose' }
      }

      if (!profile.chargingProfileKind || 
          !['Absolute', 'Recurring', 'Relative'].includes(profile.chargingProfileKind)) {
        return { valid: false, reason: 'Invalid charging profile kind' }
      }

      if (!profile.chargingSchedule) {
        return { valid: false, reason: 'Charging schedule is required' }
      }

      // Validate charging schedule
      const schedule = profile.chargingSchedule
      if (!schedule.id || schedule.id < 1) {
        return { valid: false, reason: 'Charging schedule ID must be positive' }
      }

      if (!schedule.chargingRateUnit || 
          !['W', 'A'].includes(schedule.chargingRateUnit)) {
        return { valid: false, reason: 'Invalid charging rate unit' }
      }

      if (!schedule.chargingSchedulePeriod || schedule.chargingSchedulePeriod.length === 0) {
        return { valid: false, reason: 'Charging schedule periods are required' }
      }

      // Validate schedule periods
      for (const period of schedule.chargingSchedulePeriod) {
        if (period.startPeriod < 0) {
          return { valid: false, reason: 'Start period must be non-negative' }
        }
        if (period.limit <= 0) {
          return { valid: false, reason: 'Limit must be positive' }
        }
        if (period.numberPhases && (period.numberPhases < 1 || period.numberPhases > 3)) {
          return { valid: false, reason: 'Number of phases must be between 1 and 3' }
        }
      }

      return { valid: true }
    } catch (error) {
      logger.error('Error validating charging profile:', error)
      return { valid: false, reason: 'Validation error' }
    }
  }

  // Get active charging profile for a charge point
  getActiveChargingProfile(chargePointId) {
    const activeProfileId = this.activeProfiles.get(chargePointId)
    if (activeProfileId && this.chargingProfiles.has(activeProfileId)) {
      return this.chargingProfiles.get(activeProfileId)
    }
    return null
  }

  // Calculate effective charging limit
  calculateEffectiveChargingLimit(chargePointId, connectorId, currentTime = new Date()) {
    try {
      const profiles = []
      
      // Get all applicable profiles
      for (const [id, profile] of this.chargingProfiles) {
        if (profile.chargingProfilePurpose === 'ChargePointMaxProfile' ||
            profile.chargingProfilePurpose === 'TxDefaultProfile' ||
            profile.chargingProfilePurpose === 'TxProfile') {
          profiles.push(profile)
        }
      }

      // Sort by stack level (higher stack level takes precedence)
      profiles.sort((a, b) => b.stackLevel - a.stackLevel)

      // Find the most restrictive limit
      let effectiveLimit = null

      for (const profile of profiles) {
        const schedule = profile.chargingSchedule
        const currentLimit = this.getCurrentLimitFromSchedule(schedule, currentTime)
        
        if (currentLimit !== null) {
          if (effectiveLimit === null || currentLimit < effectiveLimit) {
            effectiveLimit = currentLimit
          }
        }
      }

      return effectiveLimit
    } catch (error) {
      logger.error(`Error calculating effective charging limit for ${chargePointId}:`, error)
      return null
    }
  }

  // Get current limit from schedule
  getCurrentLimitFromSchedule(schedule, currentTime) {
    try {
      const startTime = new Date(schedule.startSchedule)
      const elapsed = Math.floor((currentTime - startTime) / 1000) // seconds

      if (schedule.duration && elapsed > schedule.duration) {
        return null // Schedule has expired
      }

      // Find the applicable period
      for (const period of schedule.chargingSchedulePeriod) {
        if (elapsed >= period.startPeriod) {
          return period.limit
        }
      }

      return null
    } catch (error) {
      logger.error('Error getting current limit from schedule:', error)
      return null
    }
  }

  // Create dynamic charging profile
  createDynamicProfile(chargePointId, maxPower, duration, purpose = 'TxProfile') {
    const profile = {
      id: Date.now(), // Simple ID generation
      stackLevel: 5,
      chargingProfilePurpose: purpose,
      chargingProfileKind: 'Absolute',
      chargingSchedule: {
        id: Date.now(),
        startSchedule: new Date().toISOString(),
        duration: duration * 60, // Convert minutes to seconds
        chargingRateUnit: 'W',
        chargingSchedulePeriod: [
          {
            startPeriod: 0,
            limit: maxPower
          }
        ]
      }
    }

    return this.setChargingProfile(chargePointId, { id: profile.id, chargingProfile: profile })
  }

  // Get all charging profiles (for admin purposes)
  getAllChargingProfiles() {
    const profiles = []
    for (const [id, profile] of this.chargingProfiles) {
      profiles.push({
        id,
        ...profile
      })
    }
    return profiles
  }

  // Get charging profile statistics
  getChargingProfileStats() {
    const stats = {
      totalProfiles: this.chargingProfiles.size,
      activeProfiles: this.activeProfiles.size,
      profilesByPurpose: {},
      profilesByKind: {}
    }

    for (const [id, profile] of this.chargingProfiles) {
      // Count by purpose
      if (!stats.profilesByPurpose[profile.chargingProfilePurpose]) {
        stats.profilesByPurpose[profile.chargingProfilePurpose] = 0
      }
      stats.profilesByPurpose[profile.chargingProfilePurpose]++

      // Count by kind
      if (!stats.profilesByKind[profile.chargingProfileKind]) {
        stats.profilesByKind[profile.chargingProfileKind] = 0
      }
      stats.profilesByKind[profile.chargingProfileKind]++
    }

    return stats
  }
}

export default OCPPChargingProfileManager

