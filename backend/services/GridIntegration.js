/**
 * Grid Integration Service - Real-time Grid Monitoring and Optimization
 * Part of Phase 1: AI-Powered Smart Load Balancing & Grid Optimization
 */

import { EventEmitter } from 'events'
import winston from 'winston'

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'backend/logs/grid-integration.log' }),
    new winston.transports.Console()
  ]
})

class GridIntegration extends EventEmitter {
  constructor() {
    super()
    
    // Grid capacity and constraints
    this.gridCapacity = {
      maxCapacity: 1000, // kW
      currentLoad: 0,
      availableCapacity: 1000,
      reserveCapacity: 100, // kW reserved for grid stability
      emergencyCapacity: 50 // kW for emergency situations
    }
    
    // Grid stability metrics
    this.stabilityMetrics = {
      frequency: 50.0, // Hz (European standard)
      voltage: 230.0,  // V
      powerFactor: 0.95,
      harmonics: 0.05,
      stabilityScore: 100
    }
    
    // Renewable energy integration
    this.renewableEnergy = {
      solar: { capacity: 200, currentOutput: 0, forecast: [] },
      wind: { capacity: 150, currentOutput: 0, forecast: [] },
      hydro: { capacity: 100, currentOutput: 0, forecast: [] },
      totalCapacity: 450,
      currentOutput: 0,
      forecastAccuracy: 0.85
    }
    
    // Grid events and alerts
    this.gridEvents = []
    this.activeAlerts = []
    
    // Demand response programs
    this.demandResponsePrograms = {
      peakShaving: { active: true, threshold: 0.8, response: 0.1 },
      frequencyRegulation: { active: true, threshold: 0.05, response: 0.05 },
      voltageSupport: { active: true, threshold: 0.1, response: 0.02 },
      emergencyLoadShedding: { active: false, threshold: 0.95, response: 0.2 }
    }
    
    // Grid monitoring intervals
    this.monitoringInterval = null
    this.forecastInterval = null
    this.alertInterval = null
    
    this.startGridMonitoring()
    this.startForecasting()
    this.startAlertMonitoring()
    
    logger.info('🔌 Grid Integration Service initialized')
  }
  
  /**
   * Start grid monitoring
   */
  startGridMonitoring() {
    this.monitoringInterval = setInterval(() => {
      this.updateGridStatus()
    }, 5000) // Update every 5 seconds
    
    logger.info('📊 Grid monitoring started')
  }
  
  /**
   * Start renewable energy forecasting
   */
  startForecasting() {
    this.forecastInterval = setInterval(() => {
      this.updateRenewableForecast()
    }, 300000) // Update every 5 minutes
    
    logger.info('🌤️ Renewable energy forecasting started')
  }
  
  /**
   * Start alert monitoring
   */
  startAlertMonitoring() {
    this.alertInterval = setInterval(() => {
      this.checkGridAlerts()
    }, 10000) // Check every 10 seconds
    
    logger.info('🚨 Grid alert monitoring started')
  }
  
  /**
   * Update grid status
   */
  updateGridStatus() {
    try {
      const currentTime = new Date()
      
      // Simulate grid load based on time of day and demand patterns
      this.gridCapacity.currentLoad = this.calculateGridLoad(currentTime)
      this.gridCapacity.availableCapacity = this.gridCapacity.maxCapacity - this.gridCapacity.currentLoad
      
      // Update renewable energy output
      this.updateRenewableOutput(currentTime)
      
      // Update grid stability metrics
      this.updateStabilityMetrics()
      
      // Check for grid events
      this.detectGridEvents()
      
      // Emit grid status update
      this.emit('gridStatusUpdated', {
        timestamp: currentTime,
        capacity: this.gridCapacity,
        stability: this.stabilityMetrics,
        renewable: this.renewableEnergy,
        events: this.gridEvents.slice(-5) // Last 5 events
      })
      
    } catch (error) {
      logger.error('Error updating grid status:', error)
    }
  }
  
  /**
   * Calculate current grid load
   */
  calculateGridLoad(currentTime) {
    const hour = currentTime.getHours()
    const dayOfWeek = currentTime.getDay()
    
    // Base load pattern
    let baseLoad = 300 // kW base load
    
    // Time-of-day variations
    if (hour >= 6 && hour <= 9) {
      baseLoad += 200 // Morning peak
    } else if (hour >= 17 && hour <= 20) {
      baseLoad += 300 // Evening peak
    } else if (hour >= 22 || hour <= 5) {
      baseLoad -= 100 // Night time low
    }
    
    // Day-of-week variations
    if (dayOfWeek === 0 || dayOfWeek === 6) { // Weekend
      baseLoad *= 0.8
    }
    
    // Add random variation
    const variation = (Math.random() - 0.5) * 100
    baseLoad += variation
    
    // Subtract renewable energy contribution
    baseLoad -= this.renewableEnergy.currentOutput
    
    return Math.max(0, Math.min(this.gridCapacity.maxCapacity, baseLoad))
  }
  
  /**
   * Update renewable energy output
   */
  updateRenewableOutput(currentTime) {
    const hour = currentTime.getHours()
    const dayOfYear = this.getDayOfYear(currentTime)
    
    // Solar output (simplified model)
    if (hour >= 6 && hour <= 18) {
      const solarAngle = Math.sin((hour - 6) * Math.PI / 12)
      this.renewableEnergy.solar.currentOutput = this.renewableEnergy.solar.capacity * solarAngle * 0.8
    } else {
      this.renewableEnergy.solar.currentOutput = 0
    }
    
    // Wind output (simplified model)
    const windVariation = 0.5 + Math.random() * 0.5 // 50-100% of capacity
    this.renewableEnergy.wind.currentOutput = this.renewableEnergy.wind.capacity * windVariation
    
    // Hydro output (relatively stable)
    this.renewableEnergy.hydro.currentOutput = this.renewableEnergy.hydro.capacity * 0.7
    
    // Total renewable output
    this.renewableEnergy.currentOutput = 
      this.renewableEnergy.solar.currentOutput +
      this.renewableEnergy.wind.currentOutput +
      this.renewableEnergy.hydro.currentOutput
  }
  
  /**
   * Update grid stability metrics
   */
  updateStabilityMetrics() {
    const loadRatio = this.gridCapacity.currentLoad / this.gridCapacity.maxCapacity
    
    // Frequency stability (affected by load balance)
    const frequencyVariation = (loadRatio - 0.5) * 0.1
    this.stabilityMetrics.frequency = 50.0 + frequencyVariation
    
    // Voltage stability
    const voltageVariation = (loadRatio - 0.5) * 10
    this.stabilityMetrics.voltage = 230.0 + voltageVariation
    
    // Power factor (affected by load type)
    this.stabilityMetrics.powerFactor = 0.95 + (Math.random() - 0.5) * 0.05
    
    // Harmonics (affected by non-linear loads)
    this.stabilityMetrics.harmonics = 0.05 + Math.random() * 0.02
    
    // Overall stability score
    this.calculateStabilityScore()
  }
  
  /**
   * Calculate overall grid stability score
   */
  calculateStabilityScore() {
    let score = 100
    
    // Frequency stability (target: 50.0 Hz ± 0.1 Hz)
    const frequencyDeviation = Math.abs(this.stabilityMetrics.frequency - 50.0)
    if (frequencyDeviation > 0.1) {
      score -= frequencyDeviation * 100
    }
    
    // Voltage stability (target: 230V ± 5%)
    const voltageDeviation = Math.abs(this.stabilityMetrics.voltage - 230.0) / 230.0
    if (voltageDeviation > 0.05) {
      score -= voltageDeviation * 200
    }
    
    // Power factor (target: > 0.95)
    if (this.stabilityMetrics.powerFactor < 0.95) {
      score -= (0.95 - this.stabilityMetrics.powerFactor) * 100
    }
    
    // Load balance (target: 70-80% utilization)
    const loadRatio = this.gridCapacity.currentLoad / this.gridCapacity.maxCapacity
    if (loadRatio > 0.9) {
      score -= (loadRatio - 0.9) * 200
    } else if (loadRatio < 0.3) {
      score -= (0.3 - loadRatio) * 100
    }
    
    this.stabilityMetrics.stabilityScore = Math.max(0, Math.min(100, score))
  }
  
  /**
   * Detect grid events
   */
  detectGridEvents() {
    const currentTime = new Date()
    
    // Check for high load events
    const loadRatio = this.gridCapacity.currentLoad / this.gridCapacity.maxCapacity
    if (loadRatio > 0.9) {
      this.addGridEvent('HIGH_LOAD', `Grid load at ${(loadRatio * 100).toFixed(1)}%`, 'warning')
    }
    
    // Check for frequency deviations
    if (Math.abs(this.stabilityMetrics.frequency - 50.0) > 0.2) {
      this.addGridEvent('FREQUENCY_DEVIATION', 
        `Frequency deviation: ${this.stabilityMetrics.frequency.toFixed(2)} Hz`, 'critical')
    }
    
    // Check for voltage deviations
    const voltageDeviation = Math.abs(this.stabilityMetrics.voltage - 230.0) / 230.0
    if (voltageDeviation > 0.1) {
      this.addGridEvent('VOLTAGE_DEVIATION', 
        `Voltage deviation: ${this.stabilityMetrics.voltage.toFixed(1)} V`, 'critical')
    }
    
    // Check for renewable energy spikes
    if (this.renewableEnergy.currentOutput > this.renewableEnergy.totalCapacity * 0.9) {
      this.addGridEvent('RENEWABLE_SPIKE', 
        `High renewable output: ${this.renewableEnergy.currentOutput.toFixed(1)} kW`, 'info')
    }
  }
  
  /**
   * Add grid event
   */
  addGridEvent(type, message, severity = 'info') {
    const event = {
      id: `EVENT_${Date.now()}`,
      type: type,
      message: message,
      severity: severity,
      timestamp: new Date(),
      resolved: false
    }
    
    this.gridEvents.push(event)
    
    // Keep only last 100 events
    if (this.gridEvents.length > 100) {
      this.gridEvents = this.gridEvents.slice(-100)
    }
    
    logger.info(`🔔 Grid event: ${type} - ${message}`)
    this.emit('gridEvent', event)
  }
  
  /**
   * Update renewable energy forecast
   */
  updateRenewableForecast() {
    const currentTime = new Date()
    const forecast = []
    
    // Generate 24-hour forecast
    for (let hour = 0; hour < 24; hour++) {
      const forecastTime = new Date(currentTime.getTime() + hour * 60 * 60 * 1000)
      const forecastHour = forecastTime.getHours()
      
      // Solar forecast
      let solarForecast = 0
      if (forecastHour >= 6 && forecastHour <= 18) {
        const solarAngle = Math.sin((forecastHour - 6) * Math.PI / 12)
        solarForecast = this.renewableEnergy.solar.capacity * solarAngle * 0.8
      }
      
      // Wind forecast (with some randomness)
      const windForecast = this.renewableEnergy.wind.capacity * (0.4 + Math.random() * 0.6)
      
      // Hydro forecast (relatively stable)
      const hydroForecast = this.renewableEnergy.hydro.capacity * 0.7
      
      forecast.push({
        hour: forecastHour,
        timestamp: forecastTime,
        solar: solarForecast,
        wind: windForecast,
        hydro: hydroForecast,
        total: solarForecast + windForecast + hydroForecast
      })
    }
    
    // Update forecasts
    this.renewableEnergy.solar.forecast = forecast.map(f => ({ hour: f.hour, output: f.solar }))
    this.renewableEnergy.wind.forecast = forecast.map(f => ({ hour: f.hour, output: f.wind }))
    this.renewableEnergy.hydro.forecast = forecast.map(f => ({ hour: f.hour, output: f.hydro }))
    
    logger.info('🌤️ Renewable energy forecast updated')
    this.emit('forecastUpdated', { forecast, timestamp: currentTime })
  }
  
  /**
   * Check grid alerts
   */
  checkGridAlerts() {
    const currentTime = new Date()
    
    // Check demand response triggers
    this.checkDemandResponseTriggers()
    
    // Check emergency conditions
    this.checkEmergencyConditions()
    
    // Update active alerts
    this.updateActiveAlerts()
  }
  
  /**
   * Check demand response triggers
   */
  checkDemandResponseTriggers() {
    const loadRatio = this.gridCapacity.currentLoad / this.gridCapacity.maxCapacity
    
    // Peak shaving trigger
    if (this.demandResponsePrograms.peakShaving.active && 
        loadRatio > this.demandResponsePrograms.peakShaving.threshold) {
      this.triggerDemandResponse('PEAK_SHAVING', this.demandResponsePrograms.peakShaving.response)
    }
    
    // Frequency regulation trigger
    const frequencyDeviation = Math.abs(this.stabilityMetrics.frequency - 50.0)
    if (this.demandResponsePrograms.frequencyRegulation.active && 
        frequencyDeviation > this.demandResponsePrograms.frequencyRegulation.threshold) {
      this.triggerDemandResponse('FREQUENCY_REGULATION', this.demandResponsePrograms.frequencyRegulation.response)
    }
    
    // Emergency load shedding trigger
    if (this.demandResponsePrograms.emergencyLoadShedding.active && 
        loadRatio > this.demandResponsePrograms.emergencyLoadShedding.threshold) {
      this.triggerDemandResponse('EMERGENCY_LOAD_SHEDDING', this.demandResponsePrograms.emergencyLoadShedding.response)
    }
  }
  
  /**
   * Trigger demand response
   */
  triggerDemandResponse(type, responseLevel) {
    const demandResponse = {
      id: `DR_${Date.now()}`,
      type: type,
      responseLevel: responseLevel,
      timestamp: new Date(),
      active: true
    }
    
    logger.info(`⚡ Demand response triggered: ${type} (${(responseLevel * 100).toFixed(1)}%)`)
    this.emit('demandResponseTriggered', demandResponse)
  }
  
  /**
   * Check emergency conditions
   */
  checkEmergencyConditions() {
    const loadRatio = this.gridCapacity.currentLoad / this.gridCapacity.maxCapacity
    
    // Grid overload emergency
    if (loadRatio > 0.95) {
      this.addGridEvent('GRID_OVERLOAD', 'Critical grid overload detected', 'critical')
      this.activateEmergencyProtocols()
    }
    
    // Frequency emergency
    if (Math.abs(this.stabilityMetrics.frequency - 50.0) > 0.5) {
      this.addGridEvent('FREQUENCY_EMERGENCY', 'Critical frequency deviation', 'critical')
      this.activateEmergencyProtocols()
    }
  }
  
  /**
   * Activate emergency protocols
   */
  activateEmergencyProtocols() {
    logger.warn('🚨 Emergency protocols activated')
    this.emit('emergencyProtocolsActivated', {
      timestamp: new Date(),
      gridCapacity: this.gridCapacity,
      stability: this.stabilityMetrics
    })
  }
  
  /**
   * Update active alerts
   */
  updateActiveAlerts() {
    // Remove resolved alerts older than 1 hour
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
    this.activeAlerts = this.activeAlerts.filter(alert => 
      alert.timestamp > oneHourAgo && !alert.resolved
    )
  }
  
  /**
   * Get grid status
   */
  getGridStatus() {
    return {
      capacity: this.gridCapacity,
      stability: this.stabilityMetrics,
      renewable: this.renewableEnergy,
      events: this.gridEvents.slice(-10),
      alerts: this.activeAlerts,
      demandResponse: this.demandResponsePrograms
    }
  }
  
  /**
   * Get renewable energy forecast
   */
  getRenewableForecast() {
    return {
      solar: this.renewableEnergy.solar.forecast,
      wind: this.renewableEnergy.wind.forecast,
      hydro: this.renewableEnergy.hydro.forecast,
      total: this.renewableEnergy.solar.forecast.map((s, i) => ({
        hour: s.hour,
        output: s.output + this.renewableEnergy.wind.forecast[i].output + this.renewableEnergy.hydro.forecast[i].output
      }))
    }
  }
  
  /**
   * Set demand response program status
   */
  setDemandResponseProgram(program, active) {
    if (this.demandResponsePrograms[program]) {
      this.demandResponsePrograms[program].active = active
      logger.info(`⚡ Demand response program ${program} ${active ? 'activated' : 'deactivated'}`)
    }
  }
  
  /**
   * Get day of year
   */
  getDayOfYear(date) {
    const start = new Date(date.getFullYear(), 0, 0)
    const diff = date - start
    return Math.floor(diff / (1000 * 60 * 60 * 24))
  }
  
  /**
   * Stop grid integration
   */
  stop() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval)
      this.monitoringInterval = null
    }
    
    if (this.forecastInterval) {
      clearInterval(this.forecastInterval)
      this.forecastInterval = null
    }
    
    if (this.alertInterval) {
      clearInterval(this.alertInterval)
      this.alertInterval = null
    }
    
    logger.info('🛑 Grid Integration Service stopped')
  }
}

export default GridIntegration




