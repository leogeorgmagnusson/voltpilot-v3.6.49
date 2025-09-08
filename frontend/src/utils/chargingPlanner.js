// Simple heuristic planner for depot charging optimization
// Types are defined in JSDoc comments in charging.js

export class ChargingPlanner {
  constructor(context) {
    this.context = context
  }

  /**
   * Main planning function - generates optimized charging plan
   */
  plan() {
    const startTime = Date.now()
    
    // Initialize vehicle plans
    const vehiclePlans = this.context.vehicles.map(vehicle => ({
      ...vehicle,
      plannedCharging: [],
      isBehindPlan: false,
      riskLevel: 'low'
    }))

    // Sort vehicles by priority and departure time
    const sortedVehicles = this.sortVehiclesByPriority(vehiclePlans)
    
    // Plan each vehicle
    const conflicts = []
    let totalCost = 0
    let peakPower = 0

    for (const vehicle of sortedVehicles) {
      const plan = this.planVehicle(vehicle)
      vehiclePlans[vehiclePlans.findIndex(v => v.id === vehicle.id)] = plan
      
      // Check for conflicts
      const vehicleConflicts = this.detectConflicts(plan, vehiclePlans)
      conflicts.push(...vehicleConflicts)
      
      // Update cost and peak power
      totalCost += this.calculateVehicleCost(plan)
      peakPower = Math.max(peakPower, this.calculatePeakPower(vehiclePlans))
    }

    const executionTime = Date.now() - startTime
    const utilization = this.calculateUtilization(vehiclePlans)

    return {
      vehiclePlans,
      conflicts,
      totalCost,
      peakPower,
      utilization,
      executionTime
    }
  }

  /**
   * Plan charging for a single vehicle using heuristic approach
   */
  planVehicle(vehicle) {
    const { currentSOC, targetSOC, departureTime, maxChargingPower, batterySize } = vehicle
    
    // Calculate energy needed
    const socNeeded = targetSOC - currentSOC
    const energyNeeded = (socNeeded / 100) * batterySize // kWh
    
    // Calculate minimum charging time
    const minChargingTime = energyNeeded / maxChargingPower // hours
    
    // Get departure hour
    const departureHour = parseInt(departureTime.split(':')[0])
    const currentHour = this.context.currentTime.getHours()
    
    // Find optimal charging window
    const chargingWindow = this.findOptimalChargingWindow(
      vehicle,
      minChargingTime,
      departureHour
    )

    // Create charging sessions
    const plannedCharging = []
    let remainingEnergy = energyNeeded
    let sessionId = 1

    for (const window of chargingWindow) {
      if (remainingEnergy <= 0) break

      const sessionDuration = Math.min(
        window.duration,
        remainingEnergy / maxChargingPower
      )
      
      const sessionEnergy = sessionDuration * maxChargingPower
      const sessionSOCGain = (sessionEnergy / batterySize) * 100

      const session = {
        id: `${vehicle.id}-session-${sessionId++}`,
        start: window.startTime,
        end: this.addHours(window.startTime, sessionDuration),
        power: maxChargingPower,
        energy: sessionEnergy,
        socGain: sessionSOCGain,
        isActual: false
      }

      plannedCharging.push(session)
      remainingEnergy -= sessionEnergy
    }

    // Check if vehicle is behind plan
    const isBehindPlan = remainingEnergy > 0 || 
      this.calculateEstimatedCompletionTime(plannedCharging) > departureTime

    return {
      ...vehicle,
      plannedCharging,
      isBehindPlan,
      riskLevel: isBehindPlan ? 'high' : 'low'
    }
  }

  /**
   * Find optimal charging windows based on price and constraints
   */
  findOptimalChargingWindow(vehicle, minChargingTime, departureHour) {
    const windows = []
    
    // Get cheap hours (night time)
    const cheapHours = this.context.priceSteps
      .filter(step => step.isCheap)
      .sort((a, b) => a.price - b.price)

    // Try to fit charging in cheap hours first
    let remainingTime = minChargingTime
    let currentHour = this.context.currentTime.getHours()

    for (const priceStep of cheapHours) {
      if (remainingTime <= 0) break
      if (priceStep.hour < currentHour) continue // Can't charge in the past
      if (priceStep.hour >= departureHour) break // Can't charge after departure

      const availableTime = Math.min(1, remainingTime) // 1 hour slots
      if (availableTime > 0) {
        windows.push({
          startTime: `${priceStep.hour.toString().padStart(2, '0')}:00`,
          duration: availableTime,
          cost: priceStep.price
        })
        remainingTime -= availableTime
      }
    }

    // If still need more time, fill with regular hours
    if (remainingTime > 0) {
      const regularHours = this.context.priceSteps
        .filter(step => !step.isCheap && step.hour >= currentHour && step.hour < departureHour)
        .sort((a, b) => a.price - b.price)

      for (const priceStep of regularHours) {
        if (remainingTime <= 0) break

        const availableTime = Math.min(1, remainingTime)
        if (availableTime > 0) {
          windows.push({
            startTime: `${priceStep.hour.toString().padStart(2, '0')}:00`,
            duration: availableTime,
            cost: priceStep.price
          })
          remainingTime -= availableTime
        }
      }
    }

    return windows
  }

  /**
   * Sort vehicles by priority and departure time
   */
  sortVehiclesByPriority(vehicles) {
    return vehicles.sort((a, b) => {
      // First by priority
      const priorityOrder = { high: 3, normal: 2, low: 1 }
      if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
        return priorityOrder[b.priority] - priorityOrder[a.priority]
      }
      
      // Then by departure time (earlier first)
      const aHour = parseInt(a.departureTime.split(':')[0])
      const bHour = parseInt(b.departureTime.split(':')[0])
      return aHour - bHour
    })
  }

  /**
   * Detect conflicts for a vehicle plan
   */
  detectConflicts(vehicle, allVehicles) {
    const conflicts = []

    // Check capacity conflicts
    for (const session of vehicle.plannedCharging) {
      const startHour = parseInt(session.start.split(':')[0])
      const endHour = parseInt(session.end.split(':')[0])
      
      for (let hour = startHour; hour < endHour; hour++) {
        const totalPower = this.calculatePowerAtHour(hour, allVehicles)
        
        if (totalPower > this.context.siteConstraints.maxPower) {
          conflicts.push({
            id: `capacity-${vehicle.id}-${hour}`,
            type: 'capacity_exceeded',
            severity: 'high',
            affectedVehicles: [vehicle.id],
            time: `${hour.toString().padStart(2, '0')}:00`,
            description: `Site capacity exceeded at ${hour}:00 (${totalPower}kW > ${this.context.siteConstraints.maxPower}kW)`,
            suggestedAction: 'Reduce charging power or shift to different time',
            isResolved: false
          })
        }
      }
    }

    // Check schedule conflicts
    if (vehicle.isBehindPlan) {
      conflicts.push({
        id: `schedule-${vehicle.id}`,
        type: 'schedule_conflict',
        severity: 'medium',
        affectedVehicles: [vehicle.id],
        time: vehicle.departureTime,
        description: `Vehicle ${vehicle.id} may not reach target SOC by departure time`,
        suggestedAction: 'Increase charging power or extend charging window',
        isResolved: false
      })
    }

    return conflicts
  }

  /**
   * Calculate total power consumption at a specific hour
   */
  calculatePowerAtHour(hour, vehicles) {
    let totalPower = 0
    
    for (const vehicle of vehicles) {
      for (const session of vehicle.plannedCharging) {
        const startHour = parseInt(session.start.split(':')[0])
        const endHour = parseInt(session.end.split(':')[0])
        
        if (hour >= startHour && hour < endHour) {
          totalPower += session.power
        }
      }
    }
    
    return totalPower
  }

  /**
   * Calculate cost for a vehicle's charging plan
   */
  calculateVehicleCost(vehicle) {
    let cost = 0
    
    for (const session of vehicle.plannedCharging) {
      const startHour = parseInt(session.start.split(':')[0])
      const endHour = parseInt(session.end.split(':')[0])
      
      for (let hour = startHour; hour < endHour; hour++) {
        const priceStep = this.context.priceSteps.find(step => step.hour === hour)
        if (priceStep) {
          cost += session.power * priceStep.price // kW * EUR/kWh = EUR
        }
      }
    }
    
    return cost
  }

  /**
   * Calculate peak power consumption
   */
  calculatePeakPower(vehicles) {
    let peakPower = 0
    
    for (let hour = 0; hour < 24; hour++) {
      const powerAtHour = this.calculatePowerAtHour(hour, vehicles)
      peakPower = Math.max(peakPower, powerAtHour)
    }
    
    return peakPower
  }

  /**
   * Calculate site utilization percentage
   */
  calculateUtilization(vehicles) {
    const totalPossibleEnergy = this.context.siteConstraints.maxPower * 24 // 24 hours
    let totalPlannedEnergy = 0
    
    for (const vehicle of vehicles) {
      for (const session of vehicle.plannedCharging) {
        const duration = parseInt(session.end.split(':')[0]) - parseInt(session.start.split(':')[0])
        totalPlannedEnergy += session.power * duration
      }
    }
    
    return Math.min(100, (totalPlannedEnergy / totalPossibleEnergy) * 100)
  }

  /**
   * Calculate estimated completion time for charging sessions
   */
  calculateEstimatedCompletionTime(sessions) {
    if (sessions.length === 0) return '00:00'
    
    const lastSession = sessions[sessions.length - 1]
    return lastSession.end
  }

  /**
   * Add hours to a time string
   */
  addHours(timeStr, hours) {
    const [hourStr, minuteStr] = timeStr.split(':')
    let hour = parseInt(hourStr) + hours
    const minute = parseInt(minuteStr)
    
    if (hour >= 24) hour = hour % 24
    
    return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
  }
}

/**
 * Generate sample price steps for demonstration
 */
export function generateSamplePriceSteps() {
  const priceSteps = []
  
  for (let hour = 0; hour < 24; hour++) {
    let price
    let timeSlot
    let isCheap
    
    if (hour >= 22 || hour <= 6) {
      // Night hours - cheap
      price = 0.25 + Math.random() * 0.1
      timeSlot = 'Night'
      isCheap = true
    } else if (hour >= 7 && hour <= 9 || hour >= 17 && hour <= 19) {
      // Peak hours - expensive
      price = 0.65 + Math.random() * 0.2
      timeSlot = 'Peak'
      isCheap = false
    } else {
      // Off-peak hours - medium
      price = 0.45 + Math.random() * 0.1
      timeSlot = 'Off-peak'
      isCheap = false
    }
    
    priceSteps.push({
      hour,
      price: Math.round(price * 100) / 100,
      timeSlot,
      startTime: `${hour.toString().padStart(2, '0')}:00`,
      endTime: `${(hour + 1).toString().padStart(2, '0')}:00`,
      isCheap
    })
  }
  
  return priceSteps
}

/**
 * Generate sample vehicle plans for demonstration
 */
export function generateSampleVehiclePlans() {
  const vehicles = []
  const vehicleIds = ['6112', '6113', '6114', '6115', '6116', '6117', '6118', '6119', '6120']
  
  for (let i = 0; i < vehicleIds.length; i++) {
    const id = vehicleIds[i]
    const currentSOC = 20 + Math.random() * 60
    const targetSOC = 80 + Math.random() * 20
    const departureHour = 6 + Math.random() * 12 // 6 AM to 6 PM
    
    vehicles.push({
      id,
      model: 'Electric Bus',
      batterySize: 350,
      maxChargingPower: 150,
      currentSOC: Math.round(currentSOC),
      targetSOC: Math.round(targetSOC),
      arrivalTime: '14:00',
      departureTime: `${Math.floor(departureHour).toString().padStart(2, '0')}:00`,
      priority: i < 3 ? 'high' : i < 6 ? 'normal' : 'low',
      status: 'available',
      supportsPausing: true,
      actualCharging: [],
      plannedCharging: [],
      constraints: [
        {
          id: `departure-${id}`,
          type: 'departure',
          time: `${Math.floor(departureHour).toString().padStart(2, '0')}:00`,
          description: `Departure time`,
          isCritical: true
        }
      ],
      isBehindPlan: false,
      isPinned: false,
      riskLevel: 'low'
    })
  }
  
  return vehicles
}
