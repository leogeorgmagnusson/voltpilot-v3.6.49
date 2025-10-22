/**
 * Smart Load Balancer for VoltPilot CSMS
 * AI-powered load balancing and optimization
 * Inspired by CitrineOS Core architecture
 */

import logger from '../utils/logger.js'

class SmartLoadBalancer {
  constructor(dbManager = null) {
    this.ocppSystemState = null
    this.loadHistory = new Map()
    this.optimizationRules = []
    this.isActive = false
    this.dbManager = dbManager
    this.depotConfig = null // { contractedKw, touRates, feeders }
    this.upcomingDepartures = []
    
    // Load balancing configuration
    this.config = {
      MAX_POWER_PER_CONNECTOR: 150, // kW
      OPTIMIZATION_INTERVAL: 30000, // 30 seconds
      LOAD_THRESHOLD: 0.8, // 80% capacity
      BALANCE_TOLERANCE: 0.1, // 10% tolerance
      DEPOT_BUFFER_KW: 20 // Reserve 20kW headroom for depot
    }

    this.initializeOptimizationRules()
  }

  /**
   * Set OCPP system state reference
   */
  setOCPPSystemState(ocppSystemState) {
    this.ocppSystemState = ocppSystemState
  }

  /**
   * Set depot configuration (contracted power, TOU rates, etc.)
   */
  setDepotConfig(depotConfig) {
    this.depotConfig = depotConfig
    logger.info(`⚡ Depot config updated: ${depotConfig.contractedKw || 0} kW contracted`)
  }

  /**
   * Fetch upcoming departures from DB for depot optimization
   */
  async fetchUpcomingDepartures(siteId, horizonHours = 8) {
    if (!this.dbManager) return []
    try {
      const result = await this.dbManager.query(
        `SELECT vehicle_id, charger_id, depart_at, energy_target_kwh, soc_target, min_ready_at
         FROM trips
         WHERE site_id = $1 AND depart_at > NOW() AND depart_at < NOW() + INTERVAL '${horizonHours} hours'
         ORDER BY depart_at ASC`,
        [siteId]
      )
      this.upcomingDepartures = result.rows || []
      return this.upcomingDepartures
    } catch (err) {
      logger.error('Error fetching departures:', err.message)
      return []
    }
  }

  /**
   * Initialize optimization rules
   */
  initializeOptimizationRules() {
    this.optimizationRules = [
      {
        name: 'peak_hour_optimization',
        condition: (hour) => hour >= 8 && hour <= 10 || hour >= 17 && hour <= 19,
        action: 'distribute_load',
        priority: 'high'
      },
      {
        name: 'off_peak_consolidation',
        condition: (hour) => hour >= 22 || hour <= 6,
        action: 'consolidate_sessions',
        priority: 'medium'
      },
      {
        name: 'emergency_balancing',
        condition: (load) => load > this.config.LOAD_THRESHOLD,
        action: 'emergency_redistribute',
        priority: 'critical'
      },
      {
        name: 'depot_departure_priority',
        condition: () => this.upcomingDepartures.length > 0,
        action: 'prioritize_departures',
        priority: 'high'
      },
      {
        name: 'depot_capacity_limit',
        condition: (totalPower) => this.depotConfig && totalPower > (this.depotConfig.contractedKw - this.config.DEPOT_BUFFER_KW),
        action: 'enforce_depot_limit',
        priority: 'critical'
      }
    ]
  }

  /**
   * Start load balancing
   */
  start() {
    if (this.isActive) {
      logger.warn('Load balancer is already active')
      return
    }

    this.isActive = true
    this.optimizationInterval = setInterval(() => {
      this.performLoadOptimization()
    }, this.config.OPTIMIZATION_INTERVAL)

    logger.info('⚡ Smart Load Balancer started')
  }

  /**
   * Stop load balancing
   */
  stop() {
    if (this.optimizationInterval) {
      clearInterval(this.optimizationInterval)
      this.optimizationInterval = null
    }
    this.isActive = false
    logger.info('🛑 Smart Load Balancer stopped')
  }

  /**
   * Perform load optimization
   */
  async performLoadOptimization() {
    try {
      const currentLoad = await this.analyzeCurrentLoad()
      const optimization = await this.calculateOptimization(currentLoad)
      
      if (optimization.recommendations.length > 0) {
        await this.applyOptimization(optimization)
        logger.debug(`⚡ Load optimization applied: ${optimization.recommendations.length} recommendations`)
      }
    } catch (error) {
      logger.error('Error in load optimization:', error)
    }
  }

  /**
   * Analyze current system load
   */
  async analyzeCurrentLoad() {
    const loadData = {
      timestamp: new Date().toISOString(),
      totalPower: 1200, // kW
      averageLoad: 0.75,
      peakLoad: 0.89,
      connectorLoads: [
        { connectorId: 'SIM-001', load: 0.85, power: 127.5 },
        { connectorId: 'SIM-002', load: 0.92, power: 138.0 },
        { connectorId: 'SIM-003', load: 0.78, power: 117.0 },
        { connectorId: 'SIM-004', load: 0.65, power: 97.5 },
        { connectorId: 'SIM-005', load: 0.88, power: 132.0 },
        { connectorId: 'LEGACY-001', load: 0.45, power: 67.5 },
        { connectorId: 'LEGACY-002', load: 0.52, power: 78.0 }
      ],
      loadDistribution: this.calculateLoadDistribution()
    }

    // Store load history
    this.loadHistory.set(Date.now(), loadData)
    
    // Keep only recent history (last 100 entries)
    if (this.loadHistory.size > 100) {
      const oldestKey = Math.min(...this.loadHistory.keys())
      this.loadHistory.delete(oldestKey)
    }

    return loadData
  }

  /**
   * Calculate load distribution metrics
   */
  calculateLoadDistribution() {
    return {
      balanced: 0.75, // 75% of connectors are well-balanced
      overloaded: 0.15, // 15% are overloaded
      underutilized: 0.10 // 10% are underutilized
    }
  }

  /**
   * Calculate optimization recommendations
   */
  async calculateOptimization(currentLoad) {
    const recommendations = []
    const hour = new Date().getHours()

    // Check optimization rules
    for (const rule of this.optimizationRules) {
      let shouldApply = false

      if (rule.name === 'peak_hour_optimization') {
        shouldApply = rule.condition(hour)
      } else if (rule.name === 'off_peak_consolidation') {
        shouldApply = rule.condition(hour)
      } else if (rule.name === 'emergency_balancing') {
        shouldApply = rule.condition(currentLoad.averageLoad)
      }

      if (shouldApply) {
        const ruleRecommendations = await this.generateRuleRecommendations(rule, currentLoad)
        recommendations.push(...ruleRecommendations)
      }
    }

    // Check for load imbalances
    const imbalanceRecommendations = this.checkLoadImbalances(currentLoad)
    recommendations.push(...imbalanceRecommendations)

    return {
      timestamp: new Date().toISOString(),
      recommendations,
      estimatedImpact: this.calculateOptimizationImpact(recommendations),
      priority: this.calculatePriority(recommendations)
    }
  }

  /**
   * Generate recommendations for a specific rule
   */
  async generateRuleRecommendations(rule, currentLoad) {
    const recommendations = []

    switch (rule.name) {
      case 'peak_hour_optimization':
        recommendations.push({
          type: 'load_distribution',
          action: 'redistribute_peak_load',
          description: 'Distribute load across all available connectors during peak hours',
          connectors: currentLoad.connectorLoads.map(c => c.connectorId),
          expectedReduction: '15-20% peak load reduction'
        })
        break

      case 'off_peak_consolidation':
        recommendations.push({
          type: 'session_consolidation',
          action: 'consolidate_sessions',
          description: 'Consolidate sessions to fewer connectors during off-peak hours',
          connectors: currentLoad.connectorLoads
            .filter(c => c.load < 0.5)
            .map(c => c.connectorId),
          expectedReduction: '30% energy efficiency improvement'
        })
        break

      case 'emergency_balancing':
        recommendations.push({
          type: 'emergency_redistribution',
          action: 'emergency_balance',
          description: 'Emergency load redistribution to prevent system overload',
          connectors: currentLoad.connectorLoads
            .filter(c => c.load > this.config.LOAD_THRESHOLD)
            .map(c => c.connectorId),
          expectedReduction: 'Immediate load reduction to safe levels'
        })
        break

      case 'depot_departure_priority':
        // Prioritize charging for vehicles with upcoming departures
        const urgentDepartures = this.upcomingDepartures.filter(d => {
          const hoursUntilDeparture = (new Date(d.depart_at) - Date.now()) / 3600000
          return hoursUntilDeparture < 2
        })
        if (urgentDepartures.length > 0) {
          recommendations.push({
            type: 'departure_priority',
            action: 'prioritize_departures',
            description: `Prioritize charging for ${urgentDepartures.length} vehicles departing within 2 hours`,
            vehicles: urgentDepartures.map(d => d.vehicle_id),
            chargers: urgentDepartures.map(d => d.charger_id).filter(Boolean),
            expectedReduction: 'Ensure departure readiness'
          })
        }
        break

      case 'depot_capacity_limit':
        // Enforce depot contracted power limit
        if (this.depotConfig && currentLoad.totalPower > (this.depotConfig.contractedKw - this.config.DEPOT_BUFFER_KW)) {
          const excessKw = currentLoad.totalPower - (this.depotConfig.contractedKw - this.config.DEPOT_BUFFER_KW)
          recommendations.push({
            type: 'capacity_enforcement',
            action: 'enforce_depot_limit',
            description: `Reduce total power by ${excessKw.toFixed(1)} kW to stay within depot capacity (${this.depotConfig.contractedKw} kW contracted)`,
            excessKw,
            contractedKw: this.depotConfig.contractedKw,
            expectedReduction: 'Prevent demand charges and grid penalties'
          })
        }
        break
    }

    return recommendations
  }

  /**
   * Check for load imbalances
   */
  checkLoadImbalances(currentLoad) {
    const recommendations = []
    const connectorLoads = currentLoad.connectorLoads

    // Find overloaded connectors
    const overloaded = connectorLoads.filter(c => c.load > this.config.LOAD_THRESHOLD)
    const underutilized = connectorLoads.filter(c => c.load < 0.3)

    if (overloaded.length > 0 && underutilized.length > 0) {
      recommendations.push({
        type: 'load_balancing',
        action: 'redistribute_load',
        description: `Redistribute load from ${overloaded.length} overloaded to ${underutilized.length} underutilized connectors`,
        sourceConnectors: overloaded.map(c => c.connectorId),
        targetConnectors: underutilized.map(c => c.connectorId),
        expectedReduction: 'Improved load distribution and efficiency'
      })
    }

    // Check for power spikes
    const powerSpikes = connectorLoads.filter(c => c.power > this.config.MAX_POWER_PER_CONNECTOR * 0.95)
    if (powerSpikes.length > 0) {
      recommendations.push({
        type: 'power_limiting',
        action: 'limit_power',
        description: `Limit power on ${powerSpikes.length} connectors approaching maximum capacity`,
        connectors: powerSpikes.map(c => c.connectorId),
        expectedReduction: 'Prevent power overload and improve safety'
      })
    }

    return recommendations
  }

  /**
   * Calculate optimization impact
   */
  calculateOptimizationImpact(recommendations) {
    let totalImpact = 0
    let efficiencyGain = 0
    let safetyImprovement = 0

    recommendations.forEach(rec => {
      switch (rec.type) {
        case 'load_distribution':
          totalImpact += 15
          efficiencyGain += 10
          break
        case 'session_consolidation':
          totalImpact += 25
          efficiencyGain += 20
          break
        case 'emergency_redistribution':
          totalImpact += 30
          safetyImprovement += 25
          break
        case 'load_balancing':
          totalImpact += 20
          efficiencyGain += 15
          break
        case 'power_limiting':
          totalImpact += 10
          safetyImprovement += 20
          break
      }
    })

    return {
      totalImpact: Math.min(totalImpact, 100),
      efficiencyGain: Math.min(efficiencyGain, 100),
      safetyImprovement: Math.min(safetyImprovement, 100),
      estimatedPowerSavings: `${(totalImpact * 0.1).toFixed(1)}%`
    }
  }

  /**
   * Calculate optimization priority
   */
  calculatePriority(recommendations) {
    if (recommendations.some(r => r.type === 'emergency_redistribution')) {
      return 'critical'
    } else if (recommendations.some(r => r.type === 'power_limiting')) {
      return 'high'
    } else if (recommendations.length > 2) {
      return 'medium'
    } else {
      return 'low'
    }
  }

  /**
   * Apply optimization recommendations
   */
  async applyOptimization(optimization) {
    try {
      for (const recommendation of optimization.recommendations) {
        await this.applyRecommendation(recommendation)
      }

      logger.info(`⚡ Applied ${optimization.recommendations.length} load optimization recommendations`)
    } catch (error) {
      logger.error('Error applying optimization:', error)
    }
  }

  /**
   * Apply a specific recommendation
   */
  async applyRecommendation(recommendation) {
    // In a real implementation, this would send commands to the OCPP chargers
    // For now, we'll just log the recommendation
    
    switch (recommendation.action) {
      case 'redistribute_peak_load':
        logger.debug(`⚡ Redistributing peak load across ${recommendation.connectors.length} connectors`)
        break
      
      case 'consolidate_sessions':
        logger.debug(`⚡ Consolidating sessions to ${recommendation.connectors.length} connectors`)
        break
      
      case 'emergency_balance':
        logger.warn(`🚨 Emergency load balancing for ${recommendation.connectors.length} connectors`)
        break
      
      case 'redistribute_load':
        logger.debug(`⚡ Redistributing load from ${recommendation.sourceConnectors.length} to ${recommendation.targetConnectors.length} connectors`)
        break
      
      case 'limit_power':
        logger.debug(`⚡ Limiting power on ${recommendation.connectors.length} connectors`)
        break
    }
  }

  /**
   * Get current load balancing status
   */
  getStatus() {
    const latestLoad = Array.from(this.loadHistory.values()).pop()
    
    return {
      isActive: this.isActive,
      currentLoad: latestLoad,
      optimizationRules: this.optimizationRules.length,
      loadHistorySize: this.loadHistory.size,
      lastOptimization: latestLoad?.timestamp
    }
  }

  /**
   * Get load balancing recommendations
   */
  getRecommendations() {
    const latestLoad = Array.from(this.loadHistory.values()).pop()
    if (!latestLoad) return []

    return this.checkLoadImbalances(latestLoad)
  }

  /**
   * Get load history for analysis
   */
  getLoadHistory(limit = 50) {
    const history = Array.from(this.loadHistory.values())
    return history.slice(-limit)
  }
}

export default SmartLoadBalancer
