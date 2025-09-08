/**
 * AI-Powered Smart Load Balancing & Grid Optimization System
 * Phase 1: Dynamic Load Management with Predictive Analytics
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
    new winston.transports.File({ filename: 'backend/logs/load-balancer.log' }),
    new winston.transports.Console()
  ]
})

class LoadBalancer extends EventEmitter {
  constructor() {
    super()
    
    // Grid capacity and constraints
    this.gridCapacity = {
      maxTotalPower: 1000, // kW - Maximum grid capacity
      currentLoad: 0,      // kW - Current grid load
      availableCapacity: 1000, // kW - Available capacity
      peakHours: [7, 8, 9, 17, 18, 19], // Peak demand hours
      offPeakHours: [0, 1, 2, 3, 4, 5, 6, 22, 23] // Off-peak hours
    }
    
    // Load balancing strategies
    this.strategies = {
      EQUAL_DISTRIBUTION: 'equal',
      PRIORITY_BASED: 'priority',
      TIME_OPTIMIZED: 'time_optimized',
      COST_OPTIMIZED: 'cost_optimized',
      GRID_FRIENDLY: 'grid_friendly'
    }
    
    // Current strategy
    this.currentStrategy = this.strategies.GRID_FRIENDLY
    
    // Session priorities and preferences
    this.sessionPriorities = new Map()
    this.userPreferences = new Map()
    
    // Predictive analytics data
    this.demandHistory = []
    this.pricingHistory = []
    this.optimizationMetrics = {
      totalEnergyOptimized: 0,
      costSavings: 0,
      gridStabilityScore: 100,
      userSatisfactionScore: 100
    }
    
    // Load balancing intervals
    this.balancingInterval = null
    this.analyticsInterval = null
    
    this.startLoadBalancing()
    this.startAnalytics()
    
    logger.info('🚀 Load Balancer initialized with AI-powered optimization')
  }
  
  /**
   * Start the load balancing system
   */
  startLoadBalancing() {
    this.balancingInterval = setInterval(() => {
      this.performLoadBalancing()
    }, 5000) // Balance every 5 seconds
    
    logger.info('⚡ Load balancing started')
  }
  
  /**
   * Start predictive analytics
   */
  startAnalytics() {
    this.analyticsInterval = setInterval(() => {
      this.updatePredictiveAnalytics()
    }, 30000) // Update analytics every 30 seconds
    
    logger.info('📊 Predictive analytics started')
  }
  
  /**
   * Main load balancing algorithm
   */
  performLoadBalancing() {
    try {
      const currentTime = new Date()
      const hour = currentTime.getHours()
      
      // Update grid capacity
      this.updateGridCapacity()
      
      // Get current sessions
      const activeSessions = this.getActiveSessions()
      
      if (activeSessions.length === 0) {
        return
      }
      
      // Calculate optimal power distribution
      const optimalDistribution = this.calculateOptimalDistribution(activeSessions, hour)
      
      // Apply load balancing
      this.applyLoadBalancing(optimalDistribution)
      
      // Update metrics
      this.updateOptimizationMetrics(optimalDistribution)
      
      // Emit load balancing event
      this.emit('loadBalanced', {
        timestamp: currentTime,
        strategy: this.currentStrategy,
        distribution: optimalDistribution,
        gridCapacity: this.gridCapacity,
        metrics: this.optimizationMetrics
      })
      
    } catch (error) {
      logger.error('Error in load balancing:', error)
    }
  }
  
  /**
   * Calculate optimal power distribution based on current strategy
   */
  calculateOptimalDistribution(sessions, hour) {
    const distribution = []
    const availablePower = this.gridCapacity.availableCapacity
    
    switch (this.currentStrategy) {
      case this.strategies.EQUAL_DISTRIBUTION:
        return this.calculateEqualDistribution(sessions, availablePower)
        
      case this.strategies.PRIORITY_BASED:
        return this.calculatePriorityBasedDistribution(sessions, availablePower)
        
      case this.strategies.TIME_OPTIMIZED:
        return this.calculateTimeOptimizedDistribution(sessions, availablePower, hour)
        
      case this.strategies.COST_OPTIMIZED:
        return this.calculateCostOptimizedDistribution(sessions, availablePower, hour)
        
      case this.strategies.GRID_FRIENDLY:
        return this.calculateGridFriendlyDistribution(sessions, availablePower, hour)
        
      default:
        return this.calculateEqualDistribution(sessions, availablePower)
    }
  }
  
  /**
   * Equal distribution strategy
   */
  calculateEqualDistribution(sessions, availablePower) {
    const powerPerSession = Math.floor(availablePower / sessions.length)
    
    return sessions.map(session => ({
      sessionId: session.id,
      connectorId: session.connectorId,
      targetPower: Math.min(powerPerSession, session.maxPower || 50),
      priority: 1,
      reason: 'Equal distribution'
    }))
  }
  
  /**
   * Priority-based distribution strategy
   */
  calculatePriorityBasedDistribution(sessions, availablePower) {
    // Sort sessions by priority
    const sortedSessions = sessions.sort((a, b) => {
      const priorityA = this.sessionPriorities.get(a.id) || 1
      const priorityB = this.sessionPriorities.get(b.id) || 1
      return priorityB - priorityA
    })
    
    const distribution = []
    let remainingPower = availablePower
    
    for (const session of sortedSessions) {
      const priority = this.sessionPriorities.get(session.id) || 1
      const maxPower = session.maxPower || 50
      
      // Higher priority gets more power
      const powerMultiplier = priority / 5 // Scale priority to power
      const targetPower = Math.min(
        Math.floor(maxPower * powerMultiplier),
        remainingPower
      )
      
      distribution.push({
        sessionId: session.id,
        connectorId: session.connectorId,
        targetPower: Math.max(targetPower, 10), // Minimum 10kW
        priority: priority,
        reason: `Priority ${priority}`
      })
      
      remainingPower -= targetPower
      if (remainingPower <= 0) break
    }
    
    return distribution
  }
  
  /**
   * Time-optimized distribution strategy
   */
  calculateTimeOptimizedDistribution(sessions, availablePower, hour) {
    const isPeakHour = this.gridCapacity.peakHours.includes(hour)
    const isOffPeakHour = this.gridCapacity.offPeakHours.includes(hour)
    
    const distribution = []
    let remainingPower = availablePower
    
    for (const session of sessions) {
      let targetPower = session.maxPower || 50
      
      if (isPeakHour) {
        // Reduce power during peak hours
        targetPower = Math.floor(targetPower * 0.7)
      } else if (isOffPeakHour) {
        // Increase power during off-peak hours
        targetPower = Math.min(targetPower * 1.2, 75)
      }
      
      targetPower = Math.min(targetPower, remainingPower)
      
      distribution.push({
        sessionId: session.id,
        connectorId: session.connectorId,
        targetPower: Math.max(targetPower, 10),
        priority: isOffPeakHour ? 2 : 1,
        reason: isPeakHour ? 'Peak hour optimization' : 
                isOffPeakHour ? 'Off-peak boost' : 'Normal operation'
      })
      
      remainingPower -= targetPower
      if (remainingPower <= 0) break
    }
    
    return distribution
  }
  
  /**
   * Cost-optimized distribution strategy
   */
  calculateCostOptimizedDistribution(sessions, availablePower, hour) {
    const currentPrice = this.getCurrentElectricityPrice(hour)
    const distribution = []
    let remainingPower = availablePower
    
    // Sort by cost efficiency (lower cost = higher priority)
    const sortedSessions = sessions.sort((a, b) => {
      const costA = this.calculateSessionCost(a, currentPrice)
      const costB = this.calculateSessionCost(b, currentPrice)
      return costA - costB
    })
    
    for (const session of sortedSessions) {
      const maxPower = session.maxPower || 50
      const targetPower = Math.min(maxPower, remainingPower)
      
      distribution.push({
        sessionId: session.id,
        connectorId: session.connectorId,
        targetPower: Math.max(targetPower, 10),
        priority: 1,
        reason: `Cost optimized (${currentPrice.toFixed(2)}¢/kWh)`
      })
      
      remainingPower -= targetPower
      if (remainingPower <= 0) break
    }
    
    return distribution
  }
  
  /**
   * Grid-friendly distribution strategy (AI-powered)
   */
  calculateGridFriendlyDistribution(sessions, availablePower, hour) {
    const distribution = []
    let remainingPower = availablePower
    
    // AI-powered optimization factors
    const gridStability = this.calculateGridStability()
    const demandForecast = this.forecastDemand(hour)
    const userSatisfaction = this.calculateUserSatisfaction(sessions)
    
    // Weighted scoring system
    for (const session of sessions) {
      const score = this.calculateSessionScore(session, {
        gridStability,
        demandForecast,
        userSatisfaction,
        hour
      })
      
      const maxPower = session.maxPower || 50
      const targetPower = Math.min(
        Math.floor(maxPower * score),
        remainingPower
      )
      
      distribution.push({
        sessionId: session.id,
        connectorId: session.connectorId,
        targetPower: Math.max(targetPower, 10),
        priority: Math.floor(score * 5),
        reason: `AI optimized (score: ${score.toFixed(2)})`,
        factors: {
          gridStability,
          demandForecast,
          userSatisfaction
        }
      })
      
      remainingPower -= targetPower
      if (remainingPower <= 0) break
    }
    
    return distribution
  }
  
  /**
   * Apply load balancing to actual sessions
   */
  applyLoadBalancing(distribution) {
    for (const allocation of distribution) {
      this.updateSessionPower(allocation)
    }
  }
  
  /**
   * Update session power allocation
   */
  updateSessionPower(allocation) {
    // This would integrate with the actual session management system
    this.emit('powerUpdate', {
      sessionId: allocation.sessionId,
      connectorId: allocation.connectorId,
      targetPower: allocation.targetPower,
      reason: allocation.reason
    })
  }
  
  /**
   * Update grid capacity based on current load
   */
  updateGridCapacity() {
    // This would integrate with real grid monitoring
    const currentLoad = this.calculateCurrentGridLoad()
    this.gridCapacity.currentLoad = currentLoad
    this.gridCapacity.availableCapacity = this.gridCapacity.maxTotalPower - currentLoad
  }
  
  /**
   * Calculate current grid load
   */
  calculateCurrentGridLoad() {
    // This would integrate with actual power monitoring
    const activeSessions = this.getActiveSessions()
    return activeSessions.reduce((total, session) => total + (session.currentPower || 0), 0)
  }
  
  /**
   * Get active charging sessions
   */
  getActiveSessions() {
    // Use the integrated simulator state if available
    if (this.simulatorState && this.simulatorState.currentSessions) {
      return this.simulatorState.currentSessions.filter(session => session.status === 'charging')
    }
    // Fallback to empty array if not integrated
    return []
  }

  /**
   * Set the simulator state reference for integration
   */
  setSimulatorState(simulatorState) {
    this.simulatorState = simulatorState
    logger.info('🔗 LoadBalancer connected to simulator state')
  }

  /**
   * Get active charging sessions from simulator state
   */
  getActiveSessionsFromSimulator() {
    if (!this.simulatorState) {
      return []
    }
    return this.simulatorState.currentSessions || []
  }
  
  /**
   * Calculate grid stability score
   */
  calculateGridStability() {
    const loadRatio = this.gridCapacity.currentLoad / this.gridCapacity.maxTotalPower
    return Math.max(0, 1 - loadRatio) // Higher is more stable
  }
  
  /**
   * Forecast demand for the next hour
   */
  forecastDemand(hour) {
    // Simple forecasting based on historical data
    const historicalDemand = this.demandHistory.filter(d => d.hour === hour)
    if (historicalDemand.length === 0) return 0.5
    
    const avgDemand = historicalDemand.reduce((sum, d) => sum + d.demand, 0) / historicalDemand.length
    return Math.min(1, avgDemand / this.gridCapacity.maxTotalPower)
  }
  
  /**
   * Calculate user satisfaction score
   */
  calculateUserSatisfaction(sessions) {
    // Based on how well we're meeting user preferences
    let satisfaction = 0
    let totalSessions = sessions.length
    
    for (const session of sessions) {
      const preferences = this.userPreferences.get(session.userId)
      if (preferences) {
        const currentPower = session.currentPower || 0
        const desiredPower = preferences.desiredPower || 50
        const satisfactionRatio = Math.min(1, currentPower / desiredPower)
        satisfaction += satisfactionRatio
      } else {
        satisfaction += 0.8 // Default satisfaction for users without preferences
      }
    }
    
    return totalSessions > 0 ? satisfaction / totalSessions : 0.8
  }
  
  /**
   * Calculate session score for AI optimization
   */
  calculateSessionScore(session, factors) {
    const { gridStability, demandForecast, userSatisfaction, hour } = factors
    
    // Weighted scoring
    const weights = {
      gridStability: 0.3,
      demandForecast: 0.2,
      userSatisfaction: 0.3,
      timeFactor: 0.2
    }
    
    const timeFactor = this.gridCapacity.offPeakHours.includes(hour) ? 1.2 : 0.8
    
    const score = (
      gridStability * weights.gridStability +
      (1 - demandForecast) * weights.demandForecast + // Lower demand = higher score
      userSatisfaction * weights.userSatisfaction +
      timeFactor * weights.timeFactor
    )
    
    return Math.max(0.1, Math.min(1, score))
  }
  
  /**
   * Get current electricity price
   */
  getCurrentElectricityPrice(hour) {
    // Dynamic pricing based on time of day
    const basePrice = 0.12 // $0.12/kWh base price
    
    if (this.gridCapacity.peakHours.includes(hour)) {
      return basePrice * 1.5 // 50% premium during peak
    } else if (this.gridCapacity.offPeakHours.includes(hour)) {
      return basePrice * 0.7 // 30% discount during off-peak
    }
    
    return basePrice
  }
  
  /**
   * Calculate session cost
   */
  calculateSessionCost(session, pricePerKwh) {
    const energyNeeded = session.energyNeeded || 50 // kWh
    return energyNeeded * pricePerKwh
  }
  
  /**
   * Update predictive analytics
   */
  updatePredictiveAnalytics() {
    const currentTime = new Date()
    const hour = currentTime.getHours()
    const currentLoad = this.gridCapacity.currentLoad
    
    // Store demand history
    this.demandHistory.push({
      timestamp: currentTime,
      hour: hour,
      demand: currentLoad
    })
    
    // Keep only last 7 days of data
    const weekAgo = new Date(currentTime.getTime() - 7 * 24 * 60 * 60 * 1000)
    this.demandHistory = this.demandHistory.filter(d => d.timestamp > weekAgo)
    
    // Store pricing history
    this.pricingHistory.push({
      timestamp: currentTime,
      hour: hour,
      price: this.getCurrentElectricityPrice(hour)
    })
    
    // Keep only last 30 days of pricing data
    const monthAgo = new Date(currentTime.getTime() - 30 * 24 * 60 * 60 * 1000)
    this.pricingHistory = this.pricingHistory.filter(p => p.timestamp > monthAgo)
    
    logger.info(`📊 Analytics updated - Load: ${currentLoad}kW, Hour: ${hour}`)
  }
  
  /**
   * Update optimization metrics
   */
  updateOptimizationMetrics(distribution) {
    const totalOptimizedPower = distribution.reduce((sum, d) => sum + d.targetPower, 0)
    this.optimizationMetrics.totalEnergyOptimized += totalOptimizedPower
    
    // Calculate cost savings
    const currentPrice = this.getCurrentElectricityPrice(new Date().getHours())
    const savings = this.calculateCostSavings(distribution, currentPrice)
    this.optimizationMetrics.costSavings += savings
    
    // Update grid stability score
    this.optimizationMetrics.gridStabilityScore = this.calculateGridStability() * 100
    
    // Update user satisfaction score
    const sessions = this.getActiveSessions()
    this.optimizationMetrics.userSatisfactionScore = this.calculateUserSatisfaction(sessions) * 100
  }
  
  /**
   * Calculate cost savings from optimization
   */
  calculateCostSavings(distribution, currentPrice) {
    // Calculate savings from optimized power distribution
    const optimizedCost = distribution.reduce((sum, d) => {
      return sum + (d.targetPower * currentPrice * 0.001) // Convert to cost per hour
    }, 0)
    
    // Compare with equal distribution cost
    const equalDistributionCost = distribution.length > 0 ? 
      (this.gridCapacity.availableCapacity / distribution.length) * currentPrice * 0.001 : 0
    
    return Math.max(0, equalDistributionCost - optimizedCost)
  }
  
  /**
   * Set load balancing strategy
   */
  setStrategy(strategy) {
    if (Object.values(this.strategies).includes(strategy)) {
      this.currentStrategy = strategy
      logger.info(`🔄 Load balancing strategy changed to: ${strategy}`)
      this.emit('strategyChanged', strategy)
    } else {
      logger.error(`Invalid strategy: ${strategy}`)
    }
  }
  
  /**
   * Set session priority
   */
  setSessionPriority(sessionId, priority) {
    this.sessionPriorities.set(sessionId, Math.max(1, Math.min(5, priority)))
    logger.info(`📋 Session ${sessionId} priority set to: ${priority}`)
  }
  
  /**
   * Set user preferences
   */
  setUserPreferences(userId, preferences) {
    this.userPreferences.set(userId, {
      desiredPower: preferences.desiredPower || 50,
      maxCost: preferences.maxCost || 0.20,
      preferredHours: preferences.preferredHours || [],
      ecoMode: preferences.ecoMode || false,
      ...preferences
    })
    logger.info(`👤 User ${userId} preferences updated`)
  }
  
  /**
   * Get load balancing status
   */
  getStatus() {
    return {
      strategy: this.currentStrategy,
      gridCapacity: this.gridCapacity,
      metrics: this.optimizationMetrics,
      activeSessions: this.getActiveSessions().length,
      sessionPriorities: Object.fromEntries(this.sessionPriorities),
      userPreferences: Object.fromEntries(this.userPreferences)
    }
  }
  
  /**
   * Stop load balancing
   */
  stop() {
    if (this.balancingInterval) {
      clearInterval(this.balancingInterval)
      this.balancingInterval = null
    }
    
    if (this.analyticsInterval) {
      clearInterval(this.analyticsInterval)
      this.analyticsInterval = null
    }
    
    logger.info('🛑 Load balancer stopped')
  }
}

export default LoadBalancer



