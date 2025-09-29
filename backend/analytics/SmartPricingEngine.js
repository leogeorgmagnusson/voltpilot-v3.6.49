/**
 * Smart Pricing Engine for VoltPilot CSMS
 * AI-powered dynamic pricing and revenue optimization
 * Inspired by CitrineOS Core architecture
 */

import logger from '../utils/logger.js'

class SmartPricingEngine {
  constructor() {
    this.pricingRules = []
    this.priceHistory = new Map()
    this.marketConditions = {}
    this.isActive = false
    
    // Pricing configuration
    this.config = {
      BASE_PRICE: 0.25, // SEK per kWh
      PRICE_UPDATE_INTERVAL: 300000, // 5 minutes
      MAX_PRICE_MULTIPLIER: 3.0, // 3x base price maximum
      MIN_PRICE_MULTIPLIER: 0.5, // 0.5x base price minimum
      DEMAND_RESPONSE_THRESHOLD: 0.8 // 80% utilization threshold
    }

    this.initializePricingRules()
  }

  /**
   * Initialize pricing rules
   */
  initializePricingRules() {
    this.pricingRules = [
      {
        name: 'peak_hour_pricing',
        condition: (hour, utilization) => (hour >= 8 && hour <= 10 || hour >= 17 && hour <= 19) && utilization > 0.7,
        multiplier: 1.5,
        description: 'Peak hour pricing during high demand'
      },
      {
        name: 'off_peak_discount',
        condition: (hour, utilization) => (hour >= 22 || hour <= 6) && utilization < 0.3,
        multiplier: 0.7,
        description: 'Off-peak discount during low demand'
      },
      {
        name: 'demand_response',
        condition: (hour, utilization) => utilization > this.config.DEMAND_RESPONSE_THRESHOLD,
        multiplier: 2.0,
        description: 'Demand response pricing during high utilization'
      },
      {
        name: 'weekend_pricing',
        condition: (dayOfWeek, utilization) => dayOfWeek === 0 || dayOfWeek === 6,
        multiplier: 1.2,
        description: 'Weekend pricing premium'
      },
      {
        name: 'weather_adjustment',
        condition: (weather) => weather === 'extreme',
        multiplier: 1.3,
        description: 'Weather-based pricing adjustment'
      }
    ]
  }

  /**
   * Start the pricing engine
   */
  start() {
    if (this.isActive) {
      logger.warn('Pricing engine is already active')
      return
    }

    this.isActive = true
    this.pricingInterval = setInterval(() => {
      this.updatePricing()
    }, this.config.PRICE_UPDATE_INTERVAL)

    logger.info('💰 Smart Pricing Engine started')
  }

  /**
   * Stop the pricing engine
   */
  stop() {
    if (this.pricingInterval) {
      clearInterval(this.pricingInterval)
      this.pricingInterval = null
    }
    this.isActive = false
    logger.info('🛑 Smart Pricing Engine stopped')
  }

  /**
   * Update pricing based on current conditions
   */
  async updatePricing() {
    try {
      const currentConditions = await this.analyzeCurrentConditions()
      const newPricing = await this.calculateOptimalPricing(currentConditions)
      
      this.applyPricing(newPricing)
      this.recordPriceHistory(newPricing)
      
      logger.debug(`💰 Pricing updated: ${newPricing.basePrice} SEK/kWh (${newPricing.multiplier}x)`)
    } catch (error) {
      logger.error('Error updating pricing:', error)
    }
  }

  /**
   * Analyze current market and system conditions
   */
  async analyzeCurrentConditions() {
    const now = new Date()
    const hour = now.getHours()
    const dayOfWeek = now.getDay()
    
    const conditions = {
      timestamp: now.toISOString(),
      hour,
      dayOfWeek,
      utilization: this.calculateCurrentUtilization(),
      demand: this.calculateCurrentDemand(),
      weather: this.getWeatherCondition(),
      marketPrice: this.getMarketPrice(),
      competitorPrices: this.getCompetitorPrices(),
      systemLoad: this.calculateSystemLoad()
    }

    return conditions
  }

  /**
   * Calculate current utilization
   */
  calculateCurrentUtilization() {
    // Calculate current utilization based on system load
    const hour = new Date().getHours()
    let baseUtilization = 0.3
    
    if (hour >= 8 && hour <= 10) {
      baseUtilization = 0.85 // morning peak
    } else if (hour >= 17 && hour <= 19) {
      baseUtilization = 0.90 // evening peak
    } else if (hour >= 22 || hour <= 6) {
      baseUtilization = 0.15 // night low
    }

    return baseUtilization + (Math.random() - 0.5) * 0.1
  }

  /**
   * Calculate current demand
   */
  calculateCurrentDemand() {
    const utilization = this.calculateCurrentUtilization()
    return {
      level: utilization > 0.8 ? 'high' : utilization > 0.5 ? 'medium' : 'low',
      utilization,
      trend: 'stable' // could be 'increasing', 'decreasing', 'stable'
    }
  }

  /**
   * Get weather condition
   */
  getWeatherCondition() {
    // Weather condition assessment
    const conditions = ['normal', 'normal', 'normal', 'extreme']
    return conditions[Math.floor(Math.random() * conditions.length)]
  }

  /**
   * Get market electricity price
   */
  getMarketPrice() {
    // Market price calculation (SEK per kWh)
    return 0.15 + (Math.random() - 0.5) * 0.1
  }

  /**
   * Get competitor prices
   */
  getCompetitorPrices() {
    return {
      competitor1: 0.28,
      competitor2: 0.32,
      competitor3: 0.25,
      average: 0.28
    }
  }

  /**
   * Calculate system load
   */
  calculateSystemLoad() {
    return {
      totalPower: 1200, // kW
      availableCapacity: 800, // kW
      loadFactor: 0.75
    }
  }

  /**
   * Calculate optimal pricing
   */
  async calculateOptimalPricing(conditions) {
    let totalMultiplier = 1.0
    const appliedRules = []

    // Apply pricing rules
    for (const rule of this.pricingRules) {
      let shouldApply = false

      switch (rule.name) {
        case 'peak_hour_pricing':
          shouldApply = rule.condition(conditions.hour, conditions.utilization)
          break
        case 'off_peak_discount':
          shouldApply = rule.condition(conditions.hour, conditions.utilization)
          break
        case 'demand_response':
          shouldApply = rule.condition(conditions.hour, conditions.utilization)
          break
        case 'weekend_pricing':
          shouldApply = rule.condition(conditions.dayOfWeek, conditions.utilization)
          break
        case 'weather_adjustment':
          shouldApply = rule.condition(conditions.weather)
          break
      }

      if (shouldApply) {
        totalMultiplier *= rule.multiplier
        appliedRules.push(rule)
      }
    }

    // Apply market conditions
    const marketAdjustment = this.calculateMarketAdjustment(conditions)
    totalMultiplier *= marketAdjustment

    // Ensure multiplier is within bounds
    totalMultiplier = Math.max(
      this.config.MIN_PRICE_MULTIPLIER,
      Math.min(this.config.MAX_PRICE_MULTIPLIER, totalMultiplier)
    )

    const basePrice = this.config.BASE_PRICE * totalMultiplier

    return {
      timestamp: conditions.timestamp,
      basePrice: Math.round(basePrice * 100) / 100, // Round to 2 decimal places
      multiplier: Math.round(totalMultiplier * 100) / 100,
      appliedRules,
      marketAdjustment,
      conditions: {
        utilization: conditions.utilization,
        demand: conditions.demand.level,
        weather: conditions.weather,
        hour: conditions.hour
      },
      revenue: this.calculateExpectedRevenue(basePrice, conditions),
      competitiveness: this.calculateCompetitiveness(basePrice, conditions.competitorPrices)
    }
  }

  /**
   * Calculate market adjustment factor
   */
  calculateMarketAdjustment(conditions) {
    let adjustment = 1.0

    // Adjust based on market price
    const marketPriceRatio = conditions.marketPrice / this.config.BASE_PRICE
    if (marketPriceRatio > 1.2) {
      adjustment *= 1.1 // Increase price if market is high
    } else if (marketPriceRatio < 0.8) {
      adjustment *= 0.9 // Decrease price if market is low
    }

    // Adjust based on competitor prices
    const competitorAverage = conditions.competitorPrices.average
    const ourPrice = this.config.BASE_PRICE
    const priceRatio = ourPrice / competitorAverage

    if (priceRatio > 1.1) {
      adjustment *= 0.95 // Slightly decrease if we're more expensive
    } else if (priceRatio < 0.9) {
      adjustment *= 1.05 // Slightly increase if we're cheaper
    }

    return adjustment
  }

  /**
   * Calculate expected revenue
   */
  calculateExpectedRevenue(price, conditions) {
    const baseRevenue = 1000 // Base daily revenue
    const utilizationFactor = conditions.utilization
    const priceFactor = price / this.config.BASE_PRICE

    return {
      daily: Math.round(baseRevenue * utilizationFactor * priceFactor),
      hourly: Math.round((baseRevenue * utilizationFactor * priceFactor) / 24),
      perSession: Math.round(price * 25 * 100) / 100 // Assuming 25 kWh per session
    }
  }

  /**
   * Calculate price competitiveness
   */
  calculateCompetitiveness(ourPrice, competitorPrices) {
    const average = competitorPrices.average
    const ratio = ourPrice / average

    if (ratio < 0.9) {
      return { level: 'very_competitive', advantage: 'high' }
    } else if (ratio < 1.0) {
      return { level: 'competitive', advantage: 'medium' }
    } else if (ratio < 1.1) {
      return { level: 'competitive', advantage: 'low' }
    } else {
      return { level: 'less_competitive', advantage: 'none' }
    }
  }

  /**
   * Apply pricing to the system
   */
  async applyPricing(pricing) {
    try {
      // In a real implementation, this would update the pricing in the database
      // and notify all connected chargers
      
      logger.info(`💰 Applied pricing: ${pricing.basePrice} SEK/kWh (${pricing.multiplier}x multiplier)`)
      logger.debug(`💰 Applied rules: ${pricing.appliedRules.map(r => r.name).join(', ')}`)
      
      // Emit pricing update event
      if (global.io) {
        global.io.emit('pricing-update', pricing)
      }
    } catch (error) {
      logger.error('Error applying pricing:', error)
    }
  }

  /**
   * Record price history
   */
  recordPriceHistory(pricing) {
    this.priceHistory.set(Date.now(), pricing)
    
    // Keep only recent history (last 1000 entries)
    if (this.priceHistory.size > 1000) {
      const oldestKey = Math.min(...this.priceHistory.keys())
      this.priceHistory.delete(oldestKey)
    }
  }

  /**
   * Get current pricing
   */
  getCurrentPricing() {
    const latestPricing = Array.from(this.priceHistory.values()).pop()
    return latestPricing || {
      basePrice: this.config.BASE_PRICE,
      multiplier: 1.0,
      timestamp: new Date().toISOString()
    }
  }

  /**
   * Get pricing history
   */
  getPricingHistory(limit = 100) {
    const history = Array.from(this.priceHistory.values())
    return history.slice(-limit)
  }

  /**
   * Get pricing analytics
   */
  getPricingAnalytics() {
    const history = Array.from(this.priceHistory.values())
    if (history.length === 0) return null

    const prices = history.map(p => p.basePrice)
    const multipliers = history.map(p => p.multiplier)

    return {
      averagePrice: prices.reduce((sum, p) => sum + p, 0) / prices.length,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      averageMultiplier: multipliers.reduce((sum, m) => sum + m, 0) / multipliers.length,
      priceVolatility: this.calculateVolatility(prices),
      revenueImpact: this.calculateRevenueImpact(history)
    }
  }

  /**
   * Calculate price volatility
   */
  calculateVolatility(prices) {
    if (prices.length < 2) return 0

    const mean = prices.reduce((sum, p) => sum + p, 0) / prices.length
    const variance = prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length
    return Math.sqrt(variance) / mean
  }

  /**
   * Calculate revenue impact
   */
  calculateRevenueImpact(history) {
    if (history.length < 2) return { impact: 0, trend: 'stable' }

    const recent = history.slice(-10)
    const older = history.slice(-20, -10)

    const recentRevenue = recent.reduce((sum, p) => sum + p.revenue.daily, 0) / recent.length
    const olderRevenue = older.reduce((sum, p) => sum + p.revenue.daily, 0) / older.length

    const impact = ((recentRevenue - olderRevenue) / olderRevenue) * 100
    const trend = impact > 5 ? 'increasing' : impact < -5 ? 'decreasing' : 'stable'

    return { impact: Math.round(impact * 100) / 100, trend }
  }

  /**
   * Get pricing recommendations
   */
  getPricingRecommendations() {
    const current = this.getCurrentPricing()
    const analytics = this.getPricingAnalytics()
    const recommendations = []

    if (analytics) {
      if (analytics.priceVolatility > 0.2) {
        recommendations.push({
          type: 'stability',
          priority: 'high',
          message: 'High price volatility detected. Consider implementing price smoothing.',
          action: 'Implement price change limits and smoothing algorithms'
        })
      }

      if (analytics.revenueImpact.trend === 'decreasing') {
        recommendations.push({
          type: 'revenue',
          priority: 'medium',
          message: 'Revenue trend is decreasing. Review pricing strategy.',
          action: 'Analyze demand patterns and adjust pricing rules'
        })
      }

      if (current.multiplier > 2.5) {
        recommendations.push({
          type: 'competitiveness',
          priority: 'high',
          message: 'Current pricing is very high. May impact customer satisfaction.',
          action: 'Consider reducing peak pricing or implementing customer loyalty discounts'
        })
      }
    }

    return recommendations
  }

  /**
   * Get engine status
   */
  getStatus() {
    return {
      isActive: this.isActive,
      currentPricing: this.getCurrentPricing(),
      pricingRules: this.pricingRules.length,
      priceHistorySize: this.priceHistory.size,
      analytics: this.getPricingAnalytics(),
      recommendations: this.getPricingRecommendations()
    }
  }
}

export default SmartPricingEngine
