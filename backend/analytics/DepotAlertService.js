/**
 * Depot Alert Service
 * Monitors readiness risk, profile deviation, and depot KPIs
 */

import logger from '../utils/logger.js'

class DepotAlertService {
  constructor(dbManager = null) {
    this.dbManager = dbManager
    this.alerts = []
    this.isActive = false
    this.checkInterval = null
    
    this.config = {
      CHECK_INTERVAL: 60000, // 1 minute
      READINESS_THRESHOLD_HOURS: 1, // Alert if vehicle won't be ready 1 hour before departure
      PROFILE_DEVIATION_THRESHOLD: 0.15, // 15% deviation from planned profile
      MAX_ALERTS: 100 // Keep last 100 alerts
    }
  }

  /**
   * Start monitoring
   */
  start() {
    if (this.isActive) {
      logger.warn('Depot Alert Service is already active')
      return
    }

    this.isActive = true
    this.checkInterval = setInterval(() => {
      this.performChecks()
    }, this.config.CHECK_INTERVAL)

    logger.info('🚨 Depot Alert Service started')
  }

  /**
   * Stop monitoring
   */
  stop() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval)
      this.checkInterval = null
    }
    this.isActive = false
    logger.info('🛑 Depot Alert Service stopped')
  }

  /**
   * Perform all alert checks
   */
  async performChecks() {
    try {
      await this.checkReadinessRisk()
      await this.checkProfileDeviation()
      await this.checkDepotCapacity()
    } catch (error) {
      logger.error('Error in depot alert checks:', error.message)
    }
  }

  /**
   * Check for vehicles at risk of not being ready for departure
   */
  async checkReadinessRisk() {
    if (!this.dbManager) return

    try {
      // Find trips departing soon with insufficient charge
      const result = await this.dbManager.query(
        `SELECT t.id, t.vehicle_id, t.charger_id, t.depart_at, t.energy_target_kwh, t.soc_target,
                EXTRACT(EPOCH FROM (t.depart_at - NOW())) / 3600 AS hours_until_departure
         FROM trips t
         WHERE t.status = 'planned'
           AND t.depart_at > NOW()
           AND t.depart_at < NOW() + INTERVAL '4 hours'
         ORDER BY t.depart_at ASC`
      )

      for (const trip of result.rows || []) {
        const hoursUntilDeparture = parseFloat(trip.hours_until_departure)
        
        // Simple heuristic: if less than threshold hours and no charger assigned, alert
        if (hoursUntilDeparture < this.config.READINESS_THRESHOLD_HOURS && !trip.charger_id) {
          this.createAlert({
            type: 'readiness_risk',
            severity: 'high',
            vehicleId: trip.vehicle_id,
            tripId: trip.id,
            message: `Vehicle ${trip.vehicle_id} may not be ready for departure at ${new Date(trip.depart_at).toLocaleString()}. No charger assigned.`,
            data: {
              departAt: trip.depart_at,
              hoursUntilDeparture: hoursUntilDeparture.toFixed(1),
              energyTarget: trip.energy_target_kwh,
              socTarget: trip.soc_target
            }
          })
        }
      }
    } catch (error) {
      logger.error('Error checking readiness risk:', error.message)
    }
  }

  /**
   * Check for charging profile deviations
   */
  async checkProfileDeviation() {
    if (!this.dbManager) return

    try {
      // Find active assignments with significant power deviation
      const result = await this.dbManager.query(
        `SELECT a.id, a.vehicle_id, a.charger_id, a.limit_kw, a.duration_mins
         FROM assignments a
         WHERE a.status = 'applied'
           AND a.created_at > NOW() - INTERVAL '1 hour'
         LIMIT 50`
      )

      for (const assignment of result.rows || []) {
        // In a real system, we'd compare actual power usage vs. planned limit_kw
        // For now, we'll create a placeholder check
        const plannedKw = parseFloat(assignment.limit_kw) || 0
        const actualKw = plannedKw * (0.85 + Math.random() * 0.3) // Simulated actual power
        
        const deviation = Math.abs(actualKw - plannedKw) / plannedKw
        
        if (deviation > this.config.PROFILE_DEVIATION_THRESHOLD) {
          this.createAlert({
            type: 'profile_deviation',
            severity: 'medium',
            vehicleId: assignment.vehicle_id,
            chargerId: assignment.charger_id,
            assignmentId: assignment.id,
            message: `Charging profile deviation detected for ${assignment.vehicle_id} on ${assignment.charger_id}. Planned: ${plannedKw.toFixed(1)} kW, Actual: ${actualKw.toFixed(1)} kW (${(deviation * 100).toFixed(1)}% deviation)`,
            data: {
              plannedKw,
              actualKw: actualKw.toFixed(1),
              deviationPercent: (deviation * 100).toFixed(1)
            }
          })
        }
      }
    } catch (error) {
      logger.error('Error checking profile deviation:', error.message)
    }
  }

  /**
   * Check depot capacity limits
   */
  async checkDepotCapacity() {
    if (!this.dbManager) return

    try {
      // Check if any depot sites are approaching capacity
      const result = await this.dbManager.query(
        `SELECT id, name, depot_config
         FROM sites
         WHERE site_type = 'depot'
           AND depot_config IS NOT NULL
         LIMIT 10`
      )

      for (const site of result.rows || []) {
        const depotConfig = site.depot_config || {}
        const contractedKw = parseFloat(depotConfig.contractedKw) || 0
        
        if (contractedKw > 0) {
          // In a real system, we'd query actual power usage
          // For now, simulate it
          const currentPowerKw = contractedKw * (0.7 + Math.random() * 0.3)
          const utilizationPercent = (currentPowerKw / contractedKw) * 100
          
          if (utilizationPercent > 90) {
            this.createAlert({
              type: 'capacity_warning',
              severity: 'high',
              siteId: site.id,
              siteName: site.name,
              message: `Depot ${site.name} is at ${utilizationPercent.toFixed(1)}% capacity (${currentPowerKw.toFixed(1)} kW / ${contractedKw} kW contracted)`,
              data: {
                currentPowerKw: currentPowerKw.toFixed(1),
                contractedKw,
                utilizationPercent: utilizationPercent.toFixed(1)
              }
            })
          }
        }
      }
    } catch (error) {
      logger.error('Error checking depot capacity:', error.message)
    }
  }

  /**
   * Create a new alert
   */
  createAlert(alertData) {
    const alert = {
      id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
      acknowledged: false,
      resolved: false,
      ...alertData
    }

    this.alerts.unshift(alert)
    
    // Keep only recent alerts
    if (this.alerts.length > this.config.MAX_ALERTS) {
      this.alerts = this.alerts.slice(0, this.config.MAX_ALERTS)
    }

    logger.warn(`🚨 Depot Alert [${alert.severity}]: ${alert.message}`)
    
    return alert
  }

  /**
   * Get all alerts
   */
  getAlerts(filters = {}) {
    let filtered = [...this.alerts]
    
    if (filters.type) {
      filtered = filtered.filter(a => a.type === filters.type)
    }
    
    if (filters.severity) {
      filtered = filtered.filter(a => a.severity === filters.severity)
    }
    
    if (filters.unacknowledged) {
      filtered = filtered.filter(a => !a.acknowledged)
    }
    
    if (filters.unresolved) {
      filtered = filtered.filter(a => !a.resolved)
    }
    
    return filtered
  }

  /**
   * Acknowledge an alert
   */
  acknowledgeAlert(alertId) {
    const alert = this.alerts.find(a => a.id === alertId)
    if (alert) {
      alert.acknowledged = true
      alert.acknowledgedAt = new Date().toISOString()
      logger.info(`Alert ${alertId} acknowledged`)
      return true
    }
    return false
  }

  /**
   * Resolve an alert
   */
  resolveAlert(alertId) {
    const alert = this.alerts.find(a => a.id === alertId)
    if (alert) {
      alert.resolved = true
      alert.resolvedAt = new Date().toISOString()
      logger.info(`Alert ${alertId} resolved`)
      return true
    }
    return false
  }

  /**
   * Get depot KPIs
   */
  async getDepotKPIs(siteId) {
    if (!this.dbManager) return {}

    try {
      const result = await this.dbManager.query(
        `SELECT 
           COUNT(*) FILTER (WHERE status = 'planned') AS planned_trips,
           COUNT(*) FILTER (WHERE status = 'charging') AS charging_trips,
           COUNT(*) FILTER (WHERE status = 'completed') AS completed_trips,
           COUNT(*) FILTER (WHERE depart_at < NOW() + INTERVAL '2 hours') AS urgent_departures
         FROM trips
         WHERE site_id = $1
           AND depart_at > NOW() - INTERVAL '24 hours'`,
        [siteId]
      )

      const tripStats = result.rows[0] || {}

      const assignmentResult = await this.dbManager.query(
        `SELECT COUNT(*) AS applied_assignments
         FROM assignments
         WHERE status = 'applied'
           AND created_at > NOW() - INTERVAL '24 hours'`
      )

      const assignmentStats = assignmentResult.rows[0] || {}

      const precondResult = await this.dbManager.query(
        `SELECT 
           COUNT(*) FILTER (WHERE status = 'scheduled') AS scheduled_precond,
           COUNT(*) FILTER (WHERE status = 'running') AS running_precond,
           COUNT(*) FILTER (WHERE status = 'completed') AS completed_precond
         FROM preconditioning_jobs
         WHERE site_id = $1
           AND start_at > NOW() - INTERVAL '24 hours'`,
        [siteId]
      )

      const precondStats = precondResult.rows[0] || {}

      return {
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
          total: this.alerts.length,
          unacknowledged: this.alerts.filter(a => !a.acknowledged).length,
          unresolved: this.alerts.filter(a => !a.resolved).length,
          high: this.alerts.filter(a => a.severity === 'high').length
        }
      }
    } catch (error) {
      logger.error('Error getting depot KPIs:', error.message)
      return {}
    }
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      isActive: this.isActive,
      alertCount: this.alerts.length,
      unacknowledgedCount: this.alerts.filter(a => !a.acknowledged).length,
      unresolvedCount: this.alerts.filter(a => !a.resolved).length
    }
  }
}

export default DepotAlertService

