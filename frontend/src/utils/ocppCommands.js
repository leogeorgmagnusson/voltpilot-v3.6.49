/**
 * OCPP Command Utilities for Smart Charging
 * Implements OCPP 1.6 and 2.0.1 charging profile management
 */

import { getApiUrl } from './api'

/**
 * Send SetChargingProfile command to charge point
 * @param {string} connectorId - Charge Point Connector ID
 * @param {Object} chargingProfile - Charging profile configuration
 * @returns {Promise<Object>} OCPP response
 */
export const sendSetChargingProfile = async (connectorId, chargingProfile) => {
  const ocppCommand = {
    action: 'SetChargingProfile',
    payload: {
      connectorId: connectorId,
      chargingProfile: {
        chargingProfileId: chargingProfile.id || Date.now(),
        stackLevel: chargingProfile.stackLevel || 0,
        chargingProfilePurpose: chargingProfile.purpose || 'TxProfile', // TxProfile, ChargePointMaxProfile, TxDefaultProfile
        chargingProfileKind: chargingProfile.kind || 'Absolute', // Absolute, Recurring, Relative
        validFrom: chargingProfile.validFrom || new Date().toISOString(),
        validTo: chargingProfile.validTo || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        chargingSchedule: {
          duration: chargingProfile.duration, // seconds
          startSchedule: chargingProfile.startSchedule, // ISO 8601 datetime
          chargingRateUnit: chargingProfile.rateUnit || 'W', // W, A
          chargingSchedulePeriod: chargingProfile.periods || []
        }
      }
    }
  }

  try {
    const response = await fetch(getApiUrl('/api/ocpp/setChargingProfile'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ocppCommand)
    })

    if (response.ok) {
      const result = await response.json()
      console.log('SetChargingProfile sent successfully:', ocppCommand)
      return { success: true, data: result }
    } else {
      console.error('Failed to send SetChargingProfile:', response.statusText)
      return { success: false, error: response.statusText }
    }
  } catch (error) {
    console.error('Error sending SetChargingProfile:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Send ClearChargingProfile command to remove charging profile
 * @param {string} connectorId - Charge Point Connector ID
 * @param {number} chargingProfileId - Profile ID to clear
 * @returns {Promise<Object>} OCPP response
 */
export const sendClearChargingProfile = async (connectorId, chargingProfileId) => {
  const ocppCommand = {
    action: 'ClearChargingProfile',
    payload: {
      connectorId: connectorId,
      chargingProfileId: chargingProfileId
    }
  }

  try {
    const response = await fetch(getApiUrl('/api/ocpp/clearChargingProfile'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ocppCommand)
    })

    if (response.ok) {
      const result = await response.json()
      console.log('ClearChargingProfile sent successfully:', ocppCommand)
      return { success: true, data: result }
    } else {
      console.error('Failed to send ClearChargingProfile:', response.statusText)
      return { success: false, error: response.statusText }
    }
  } catch (error) {
    console.error('Error sending ClearChargingProfile:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Send RemoteStartTransaction command to start charging
 * @param {string} connectorId - Charge Point Connector ID
 * @param {string} idTag - RFID tag or user ID
 * @param {Object} chargingProfile - Optional charging profile
 * @returns {Promise<Object>} OCPP response
 */
export const sendRemoteStartTransaction = async (connectorId, idTag, chargingProfile = null) => {
  const ocppCommand = {
    action: 'RemoteStartTransaction',
    payload: {
      connectorId: connectorId,
      idTag: idTag,
      chargingProfile: chargingProfile
    }
  }

  try {
    const response = await fetch(getApiUrl('/api/ocpp/remoteStartTransaction'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ocppCommand)
    })

    if (response.ok) {
      const result = await response.json()
      console.log('RemoteStartTransaction sent successfully:', ocppCommand)
      return { success: true, data: result }
    } else {
      console.error('Failed to send RemoteStartTransaction:', response.statusText)
      return { success: false, error: response.statusText }
    }
  } catch (error) {
    console.error('Error sending RemoteStartTransaction:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Send RemoteStopTransaction command to stop charging
 * @param {string} transactionId - Transaction ID to stop
 * @returns {Promise<Object>} OCPP response
 */
export const sendRemoteStopTransaction = async (transactionId) => {
  const ocppCommand = {
    action: 'RemoteStopTransaction',
    payload: {
      transactionId: transactionId
    }
  }

  try {
    const response = await fetch(getApiUrl('/api/ocpp/remoteStopTransaction'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ocppCommand)
    })

    if (response.ok) {
      const result = await response.json()
      console.log('RemoteStopTransaction sent successfully:', ocppCommand)
      return { success: true, data: result }
    } else {
      console.error('Failed to send RemoteStopTransaction:', response.statusText)
      return { success: false, error: response.statusText }
    }
  } catch (error) {
    console.error('Error sending RemoteStopTransaction:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Send ChangeConfiguration command to update charge point settings
 * @param {string} key - Configuration key
 * @param {string} value - Configuration value
 * @returns {Promise<Object>} OCPP response
 */
export const sendChangeConfiguration = async (key, value) => {
  const ocppCommand = {
    action: 'ChangeConfiguration',
    payload: {
      key: key,
      value: value
    }
  }

  try {
    const response = await fetch(getApiUrl('/api/ocpp/changeConfiguration'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ocppCommand)
    })

    if (response.ok) {
      const result = await response.json()
      console.log('ChangeConfiguration sent successfully:', ocppCommand)
      return { success: true, data: result }
    } else {
      console.error('Failed to send ChangeConfiguration:', response.statusText)
      return { success: false, error: response.statusText }
    }
  } catch (error) {
    console.error('Error sending ChangeConfiguration:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Create a charging profile for a specific time slot
 * @param {Object} session - Charging session configuration
 * @returns {Object} OCPP charging profile
 */
export const createChargingProfile = (session) => {
  const startTime = new Date(`2000-01-01 ${session.start}`)
  const endTime = new Date(`2000-01-01 ${session.end}`)
  const duration = Math.floor((endTime - startTime) / 1000) // seconds

  return {
    id: session.id,
    duration: duration,
    startSchedule: startTime.toISOString(),
    periods: [{
      startPeriod: 0,
      limit: session.power * 1000, // Convert kW to W
      numberPhases: session.phases || 3
    }],
    purpose: 'TxProfile',
    kind: 'Absolute',
    stackLevel: 0,
    validFrom: new Date().toISOString(),
    validTo: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  }
}

/**
 * Create a dynamic charging profile based on power limits and priorities
 * @param {Array} sessions - Array of charging sessions
 * @param {number} maxPower - Maximum available power (kW)
 * @param {number} maxCurrent - Maximum available current (A)
 * @returns {Array} Array of optimized charging profiles
 */
export const createOptimizedChargingProfiles = (sessions, maxPower, maxCurrent) => {
  // Sort sessions by priority and departure time
  const sortedSessions = sessions.sort((a, b) => {
    const priorityOrder = { high: 3, normal: 2, low: 1 }
    if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
      return priorityOrder[b.priority] - priorityOrder[a.priority]
    }
    return new Date(`2000-01-01 ${a.departureTime}`) - new Date(`2000-01-01 ${b.departureTime}`)
  })

  const profiles = []
  let currentPower = 0

  sortedSessions.forEach(session => {
    const remainingPower = maxPower - currentPower
    const sessionPower = Math.min(session.power, remainingPower)
    
    if (sessionPower > 0) {
      profiles.push(createChargingProfile({
        ...session,
        power: sessionPower
      }))
      currentPower += sessionPower
    }
  })

  return profiles
}

/**
 * Validate charging profile against OCPP specifications
 * @param {Object} profile - Charging profile to validate
 * @returns {Object} Validation result
 */
export const validateChargingProfile = (profile) => {
  const errors = []

  if (!profile.id) {
    errors.push('Charging profile ID is required')
  }

  if (!profile.duration || profile.duration <= 0) {
    errors.push('Duration must be positive')
  }

  if (!profile.startSchedule) {
    errors.push('Start schedule is required')
  }

  if (!profile.periods || profile.periods.length === 0) {
    errors.push('At least one charging schedule period is required')
  }

  profile.periods?.forEach((period, index) => {
    if (period.startPeriod < 0) {
      errors.push(`Period ${index}: startPeriod must be non-negative`)
    }
    if (period.limit <= 0) {
      errors.push(`Period ${index}: limit must be positive`)
    }
  })

  return {
    isValid: errors.length === 0,
    errors: errors
  }
}

/**
 * Calculate optimal charging schedule based on constraints
 * @param {Array} vehicles - Array of vehicles to schedule
 * @param {Object} constraints - Power and time constraints
 * @returns {Array} Optimized charging schedule
 */
export const calculateOptimalSchedule = (vehicles, constraints) => {
  const { maxPower, maxCurrent, timeWindow } = constraints
  
  // Simple optimization algorithm
  // 1. Sort vehicles by priority and departure time
  // 2. Allocate power based on priority and constraints
  // 3. Adjust timing to avoid power limit violations
  
  const sortedVehicles = vehicles.sort((a, b) => {
    const priorityOrder = { high: 3, normal: 2, low: 1 }
    if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
      return priorityOrder[b.priority] - priorityOrder[a.priority]
    }
    return new Date(`2000-01-01 ${a.departureTime}`) - new Date(`2000-01-01 ${b.departureTime}`)
  })

  const schedule = []
  let currentPower = 0

  sortedVehicles.forEach(vehicle => {
    vehicle.chargingSessions.forEach(session => {
      const remainingPower = maxPower - currentPower
      const sessionPower = Math.min(session.power, remainingPower)
      
      if (sessionPower > 0) {
        schedule.push({
          vehicleId: vehicle.id,
          connectorId: vehicle.connectorId,
          session: {
            ...session,
            power: sessionPower
          },
          profile: createChargingProfile({
            ...session,
            power: sessionPower
          })
        })
        currentPower += sessionPower
      }
    })
  })

  return schedule
}

export default {
  sendSetChargingProfile,
  sendClearChargingProfile,
  sendRemoteStartTransaction,
  sendRemoteStopTransaction,
  sendChangeConfiguration,
  createChargingProfile,
  createOptimizedChargingProfiles,
  validateChargingProfile,
  calculateOptimalSchedule
}


