/**
 * Smart Pricing Engine - Dynamic Pricing Based on Grid Conditions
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
    new winston.transports.File({ filename: 'backend/logs/pricing-engine.log' }),
    new winston.transports.Console()
  ]
})

class SmartPricingEngine extends EventEmitter {
  constructor() {
    super()
    
    // Base pricing configuration
    this.basePricing = {
      baseRate: 0.12, // $0.12/kWh base rate
      currency: 'USD',
      billingUnit: 'kWh'
    }
    
    // Dynamic pricing factors
    this.pricingFactors = {
      timeOfDay: {
        peak: 1.5,      // 50% premium during peak hours
        normal: 1.0,    // Standard rate
        offPeak: 0.7    // 30% discount during off-peak
      },
      gridLoad: {
        high: 1.3,      // 30% premium when grid is heavily loaded
        medium: 1.0,    // Standard rate
        low: 0.8        // 20% discount when grid has excess capacity
      },
      demandForecast: {
        high: 1.2,      // 20% premium when high demand is forecasted
        normal: 1.0,    // Standard rate
        low: 0.9        // 10% discount when low demand is forecasted
      },
      renewableEnergy: {
        high: 0.8,      // 20% discount when renewable energy is abundant
        medium: 1.0,    // Standard rate
        low: 1.1        // 10% premium when renewable energy is scarce
      },
      userTier: {
        premium: 0.9,   // 10% discount for premium users
        standard: 1.0,  // Standard rate
        basic: 1.1      // 10% premium for basic users
      }
    }
    
    // Time-based pricing schedules
    this.timeSchedules = {
      peak: [7, 8, 9, 17, 18, 19], // Peak hours (7-9 AM, 5-7 PM)
      offPeak: [0, 1, 2, 3, 4, 5, 6, 22, 23], // Off-peak hours (10 PM - 6 AM)
      normal: [10, 11, 12, 13, 14, 15, 16, 20, 21] // Normal hours
    }
    
    // Grid load thresholds
    this.gridLoadThresholds = {
      low: 0.3,    // Below 30% capacity
      medium: 0.7, // 30-70% capacity
      high: 0.9    // Above 70% capacity
    }
    
    // Pricing history and analytics
    this.pricingHistory = []
    this.revenueAnalytics = {
      totalRevenue: 0,
      averagePrice: 0,
      priceVolatility: 0,
      demandResponse: 0
    }
    
    // User pricing preferences
    this.userPricingPreferences = new Map()
    
    // Real-time pricing updates
    this.pricingInterval = null
    this.startPricingUpdates()
    
    logger.info('💰 Smart Pricing Engine initialized')
  }
  
  /**
   * Start real-time pricing updates
   */
  startPricingUpdates() {
    this.pricingInterval = setInterval(() => {
      this.updatePricing()
    }, 60000) // Update every minute
    
    logger.info('⏰ Real-time pricing updates started')
  }
  
  /**
   * Calculate dynamic price for a session
   */
  calculatePrice(session, userTier = 'standard') {
    const currentTime = new Date()
    const hour = currentTime.getHours()
    
    // Get current grid conditions
    const gridConditions = this.getCurrentGridConditions()
    
    // Calculate base price
    let price = this.basePricing.baseRate
    
    // Apply time-of-day factor
    const timeFactor = this.getTimeOfDayFactor(hour)
    price *= timeFactor
    
    // Apply grid load factor
    const gridLoadFactor = this.getGridLoadFactor(gridConditions.load)
    price *= gridLoadFactor
    
    // Apply demand forecast factor
    const demandFactor = this.getDemandForecastFactor(gridConditions.forecast)
    price *= demandFactor
    
    // Apply renewable energy factor
    const renewableFactor = this.getRenewableEnergyFactor(gridConditions.renewable)
    price *= renewableFactor
    
    // Apply user tier factor
    const userTierFactor = this.pricingFactors.userTier[userTier] || 1.0
    price *= userTierFactor
    
    // Apply session-specific factors
    const sessionFactor = this.getSessionSpecificFactor(session)
    price *= sessionFactor
    
    // Ensure minimum and maximum price bounds
    price = Math.max(0.05, Math.min(0.50, price)) // $0.05 - $0.50/kWh
    
    return {
      pricePerKwh: price,
      currency: this.basePricing.currency,
      factors: {
        timeOfDay: timeFactor,
        gridLoad: gridLoadFactor,
        demandForecast: demandFactor,
        renewableEnergy: renewableFactor,
        userTier: userTierFactor,
        sessionSpecific: sessionFactor
      },
      timestamp: currentTime,
      sessionId: session.id
    }
  }
  
  /**
   * Get time-of-day pricing factor
   */
  getTimeOfDayFactor(hour) {
    if (this.timeSchedules.peak.includes(hour)) {
      return this.pricingFactors.timeOfDay.peak
    } else if (this.timeSchedules.offPeak.includes(hour)) {
      return this.pricingFactors.timeOfDay.offPeak
    } else {
      return this.pricingFactors.timeOfDay.normal
    }
  }
  
  /**
   * Get grid load pricing factor
   */
  getGridLoadFactor(loadRatio) {
    if (loadRatio >= this.gridLoadThresholds.high) {
      return this.pricingFactors.gridLoad.high
    } else if (loadRatio <= this.gridLoadThresholds.low) {
      return this.pricingFactors.gridLoad.low
    } else {
      return this.pricingFactors.gridLoad.medium
    }
  }
  
  /**
   * Get demand forecast pricing factor
   */
  getDemandForecastFactor(forecast) {
    if (forecast >= 0.8) {
      return this.pricingFactors.demandForecast.high
    } else if (forecast <= 0.3) {
      return this.pricingFactors.demandForecast.low
    } else {
      return this.pricingFactors.demandForecast.normal
    }
  }
  
  /**
   * Get renewable energy pricing factor
   */
  getRenewableEnergyFactor(renewableRatio) {
    if (renewableRatio >= 0.7) {
      return this.pricingFactors.renewableEnergy.high
    } else if (renewableRatio <= 0.3) {
      return this.pricingFactors.renewableEnergy.low
    } else {
      return this.pricingFactors.renewableEnergy.medium
    }
  }
  
  /**
   * Get session-specific pricing factor
   */
  getSessionSpecificFactor(session) {
    let factor = 1.0
    
    // Longer sessions get slight discount
    if (session.estimatedDuration && session.estimatedDuration > 120) { // > 2 hours
      factor *= 0.95
    }
    
    // Higher power sessions get slight premium
    if (session.requestedPower && session.requestedPower > 50) {
      factor *= 1.05
    }
    
    // Eco-friendly charging gets discount
    if (session.ecoMode) {
      factor *= 0.9
    }
    
    // Priority sessions get slight premium
    if (session.priority && session.priority > 3) {
      factor *= 1.1
    }
    
    return factor
  }
  
  /**
   * Get current grid conditions (simulated)
   */
  getCurrentGridConditions() {
    // This would integrate with real grid monitoring systems
    const currentTime = new Date()
    const hour = currentTime.getHours()
    
    // Simulate grid conditions based on time of day
    let load = 0.5 // Default 50% load
    let forecast = 0.5 // Default 50% forecast
    let renewable = 0.4 // Default 40% renewable
    
    if (this.timeSchedules.peak.includes(hour)) {
      load = 0.8 + Math.random() * 0.2 // 80-100% load during peak
      forecast = 0.7 + Math.random() * 0.3 // 70-100% forecast
      renewable = 0.2 + Math.random() * 0.2 // 20-40% renewable
    } else if (this.timeSchedules.offPeak.includes(hour)) {
      load = 0.2 + Math.random() * 0.3 // 20-50% load during off-peak
      forecast = 0.2 + Math.random() * 0.3 // 20-50% forecast
      renewable = 0.6 + Math.random() * 0.3 // 60-90% renewable
    } else {
      load = 0.4 + Math.random() * 0.3 // 40-70% load during normal hours
      forecast = 0.4 + Math.random() * 0.3 // 40-70% forecast
      renewable = 0.3 + Math.random() * 0.3 // 30-60% renewable
    }
    
    return {
      load: Math.min(1, load),
      forecast: Math.min(1, forecast),
      renewable: Math.min(1, renewable),
      timestamp: currentTime
    }
  }
  
  /**
   * Update pricing based on current conditions
   */
  updatePricing() {
    const currentTime = new Date()
    const gridConditions = this.getCurrentGridConditions()
    
    // Calculate current market price
    const marketPrice = this.calculateMarketPrice(gridConditions)
    
    // Store pricing history
    this.pricingHistory.push({
      timestamp: currentTime,
      price: marketPrice,
      gridConditions: gridConditions
    })
    
    // Keep only last 24 hours of pricing data
    const dayAgo = new Date(currentTime.getTime() - 24 * 60 * 60 * 1000)
    this.pricingHistory = this.pricingHistory.filter(p => p.timestamp > dayAgo)
    
    // Update revenue analytics
    this.updateRevenueAnalytics(marketPrice)
    
    // Emit pricing update event
    this.emit('pricingUpdated', {
      timestamp: currentTime,
      marketPrice: marketPrice,
      gridConditions: gridConditions,
      analytics: this.revenueAnalytics
    })
    
    logger.info(`💰 Pricing updated - Market price: $${marketPrice.toFixed(3)}/kWh`)
  }
  
  /**
   * Calculate current market price
   */
  calculateMarketPrice(gridConditions) {
    let price = this.basePricing.baseRate
    
    // Apply all pricing factors
    price *= this.getGridLoadFactor(gridConditions.load)
    price *= this.getDemandForecastFactor(gridConditions.forecast)
    price *= this.getRenewableEnergyFactor(gridConditions.renewable)
    
    return Math.max(0.05, Math.min(0.50, price))
  }
  
  /**
   * Update revenue analytics
   */
  updateRevenueAnalytics(currentPrice) {
    // Calculate total revenue (simulated)
    const activeSessions = this.getActiveSessions()
    const hourlyRevenue = activeSessions.reduce((sum, session) => {
      return sum + (session.currentPower * currentPrice * 0.001) // Convert to hourly revenue
    }, 0)
    
    this.revenueAnalytics.totalRevenue += hourlyRevenue
    
    // Calculate average price
    const totalPrices = this.pricingHistory.length
    if (totalPrices > 0) {
      const sumPrices = this.pricingHistory.reduce((sum, p) => sum + p.price, 0)
      this.revenueAnalytics.averagePrice = sumPrices / totalPrices
    }
    
    // Calculate price volatility
    if (this.pricingHistory.length > 10) {
      const recentPrices = this.pricingHistory.slice(-10).map(p => p.price)
      const avgPrice = recentPrices.reduce((sum, p) => sum + p, 0) / recentPrices.length
      const variance = recentPrices.reduce((sum, p) => sum + Math.pow(p - avgPrice, 2), 0) / recentPrices.length
      this.revenueAnalytics.priceVolatility = Math.sqrt(variance)
    }
    
    // Calculate demand response effectiveness
    this.revenueAnalytics.demandResponse = this.calculateDemandResponse()
  }
  
  /**
   * Calculate demand response effectiveness
   */
  calculateDemandResponse() {
    // Measure how well pricing changes affect demand
    if (this.pricingHistory.length < 2) return 0
    
    const recentPrices = this.pricingHistory.slice(-10)
    let responseScore = 0
    
    for (let i = 1; i < recentPrices.length; i++) {
      const priceChange = recentPrices[i].price - recentPrices[i-1].price
      const loadChange = recentPrices[i].gridConditions.load - recentPrices[i-1].gridConditions.load
      
      // Negative correlation between price and demand is good
      if (priceChange > 0 && loadChange < 0) {
        responseScore += 1
      } else if (priceChange < 0 && loadChange > 0) {
        responseScore += 1
      }
    }
    
    return responseScore / (recentPrices.length - 1)
  }
  
  /**
   * Get active charging sessions (placeholder)
   */
  getActiveSessions() {
    // This would integrate with the session management system
    // For now, return empty array as this service is not yet integrated
    return []
  }
  
  /**
   * Set user pricing preferences
   */
  setUserPricingPreferences(userId, preferences) {
    this.userPricingPreferences.set(userId, {
      maxPrice: preferences.maxPrice || 0.30,
      preferredTimeSlots: preferences.preferredTimeSlots || [],
      ecoMode: preferences.ecoMode || false,
      priceAlerts: preferences.priceAlerts || false,
      ...preferences
    })
    
    logger.info(`👤 User ${userId} pricing preferences updated`)
  }
  
  /**
   * Get pricing recommendations for user
   */
  getPricingRecommendations(userId) {
    const preferences = this.userPricingPreferences.get(userId)
    const currentTime = new Date()
    const recommendations = []
    
    // Find best time slots based on user preferences
    for (let hour = 0; hour < 24; hour++) {
      const testTime = new Date(currentTime)
      testTime.setHours(hour, 0, 0, 0)
      
      const gridConditions = this.getCurrentGridConditions()
      const price = this.calculateMarketPrice(gridConditions)
      
      if (preferences && price <= preferences.maxPrice) {
        recommendations.push({
          hour: hour,
          price: price,
          savings: this.basePricing.baseRate - price,
          reason: this.getPricingReason(price)
        })
      }
    }
    
    return recommendations.sort((a, b) => a.price - b.price)
  }
  
  /**
   * Get pricing reason
   */
  getPricingReason(price) {
    const basePrice = this.basePricing.baseRate
    
    if (price < basePrice * 0.8) {
      return 'Excellent deal - Low demand period'
    } else if (price < basePrice) {
      return 'Good deal - Below average pricing'
    } else if (price < basePrice * 1.2) {
      return 'Standard pricing'
    } else {
      return 'Premium pricing - High demand period'
    }
  }
  
  /**
   * Get pricing analytics
   */
  getPricingAnalytics() {
    return {
      currentMarketPrice: this.calculateMarketPrice(this.getCurrentGridConditions()),
      revenueAnalytics: this.revenueAnalytics,
      pricingHistory: this.pricingHistory.slice(-24), // Last 24 hours
      userPreferences: Object.fromEntries(this.userPricingPreferences),
      recommendations: this.getPricingRecommendations('default')
    }
  }
  
  /**
   * Stop pricing engine
   */
  stop() {
    if (this.pricingInterval) {
      clearInterval(this.pricingInterval)
      this.pricingInterval = null
    }
    
    logger.info('🛑 Smart Pricing Engine stopped')
  }
}

export default SmartPricingEngine



