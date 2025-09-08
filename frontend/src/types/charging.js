// JavaScript type definitions for the Depot Charging Planner
// These are JSDoc comments for type hints in JavaScript

/**
 * @typedef {Object} VehiclePlanRow
 * @property {string} id
 * @property {string} [model]
 * @property {number} batterySize - kWh
 * @property {number} maxChargingPower - kW
 * @property {number} currentSOC - percentage
 * @property {number} targetSOC - percentage
 * @property {string} arrivalTime - HH:MM format
 * @property {string} departureTime - HH:MM format
 * @property {'high'|'normal'|'low'} priority
 * @property {'available'|'charging'|'maintenance'|'offline'} status
 * @property {string} [assignedCharger]
 * @property {boolean} supportsPausing
 * @property {ChargingSession[]} actualCharging
 * @property {ChargingSession[]} plannedCharging
 * @property {Constraint[]} constraints
 * @property {boolean} isBehindPlan
 * @property {boolean} isPinned
 * @property {string} [estimatedCompletionTime]
 * @property {'low'|'medium'|'high'} riskLevel
 */

/**
 * @typedef {Object} ChargingSession
 * @property {string} id
 * @property {string} start - HH:MM format
 * @property {string} end - HH:MM format
 * @property {number} power - kW
 * @property {number} energy - kWh
 * @property {number} socGain - percentage points
 * @property {number} [cost] - EUR
 * @property {boolean} isActual
 * @property {boolean} [isPinned]
 */

/**
 * @typedef {Object} Constraint
 * @property {string} id
 * @property {'departure'|'minimum_soc'|'maximum_power'|'quiet_hours'} type
 * @property {string} time - HH:MM format
 * @property {number} [value] - for SOC constraints
 * @property {string} description
 * @property {boolean} isCritical
 */

/**
 * @typedef {Object} SiteConstraints
 * @property {number} maxPower - kW
 * @property {number} maxCurrent - A
 * @property {boolean} timeVaryingCapacity
 * @property {CapacitySchedule[]} [capacitySchedule]
 * @property {number} maxConcurrentPorts
 * @property {PowerSharingRule[]} powerSharingRules
 */

/**
 * @typedef {Object} CapacitySchedule
 * @property {string} startTime - HH:MM format
 * @property {string} endTime - HH:MM format
 * @property {number} maxPower - kW
 * @property {number} maxCurrent - A
 * @property {string} reason
 */

/**
 * @typedef {Object} PowerSharingRule
 * @property {string} chargerGroup
 * @property {number} maxTotalPower - kW
 * @property {'equal'|'priority'|'first_come_first_served'} sharingMode
 * @property {string[]} [priorityOrder]
 */

/**
 * @typedef {Object} PriceStep
 * @property {number} hour - 0-23
 * @property {number} price - EUR/kWh
 * @property {string} timeSlot - e.g., "Night", "Peak", "Off-peak"
 * @property {string} startTime - HH:MM format
 * @property {string} endTime - HH:MM format
 * @property {boolean} isCheap
 */

/**
 * @typedef {Object} PowerDataPoint
 * @property {string} time - HH:MM format
 * @property {number} actualPower - kW
 * @property {number} plannedPower - kW
 * @property {number} siteCapacity - kW
 * @property {number} price - EUR/kWh
 * @property {number} utilization - percentage
 */

/**
 * @typedef {Object} Conflict
 * @property {string} id
 * @property {'capacity_exceeded'|'schedule_conflict'|'resource_conflict'|'constraint_violation'} type
 * @property {'low'|'medium'|'high'|'critical'} severity
 * @property {string[]} affectedVehicles
 * @property {string} time - HH:MM format
 * @property {string} description
 * @property {string} suggestedAction
 * @property {boolean} isResolved
 */

/**
 * @typedef {Object} OptimizationResult
 * @property {string} id
 * @property {Date} timestamp
 * @property {number} originalCost - EUR
 * @property {number} optimizedCost - EUR
 * @property {number} savings - EUR
 * @property {number} peakReduction - kW
 * @property {OptimizationRecommendation[]} recommendations
 * @property {boolean} isApplied
 */

/**
 * @typedef {Object} OptimizationRecommendation
 * @property {string} vehicleId
 * @property {'shift'|'split'|'increase_power'|'decrease_power'|'pin'} action
 * @property {string} [fromTime]
 * @property {string} [toTime]
 * @property {number} [newPower]
 * @property {string} reason
 * @property {Object} impact
 * @property {number} impact.costChange - EUR
 * @property {number} impact.peakChange - kW
 * @property {number} impact.socImpact - percentage points
 */

/**
 * @typedef {Object} Charger
 * @property {string} id
 * @property {string} name
 * @property {number} maxPower - kW
 * @property {number} maxCurrent - A
 * @property {string} connectorType
 * @property {'available'|'occupied'|'maintenance'|'offline'} status
 * @property {string} [currentVehicle]
 * @property {string} [powerSharingGroup]
 * @property {string} location
 */

/**
 * @typedef {Object} TelemetryData
 * @property {string} vehicleId
 * @property {Date} timestamp
 * @property {number} soc - percentage
 * @property {number} power - kW
 * @property {number} current - A
 * @property {number} voltage - V
 * @property {number} temperature - °C
 * @property {string} chargerId
 */

/**
 * @typedef {Object} PlanVersion
 * @property {string} id
 * @property {string} name
 * @property {Date} timestamp
 * @property {VehiclePlanRow[]} vehiclePlans
 * @property {SiteConstraints} siteConstraints
 * @property {PriceStep[]} priceSteps
 * @property {Conflict[]} conflicts
 * @property {OptimizationResult} [optimizationResult]
 * @property {boolean} isActive
 */

/**
 * @typedef {Object} PlanningContext
 * @property {VehiclePlanRow[]} vehicles
 * @property {SiteConstraints} siteConstraints
 * @property {PriceStep[]} priceSteps
 * @property {Date} currentTime
 * @property {number} timeHorizon - hours
 * @property {number} timeStep - minutes
 */

/**
 * @typedef {Object} PlanningResult
 * @property {VehiclePlanRow[]} vehiclePlans
 * @property {Conflict[]} conflicts
 * @property {number} totalCost
 * @property {number} peakPower
 * @property {number} utilization
 * @property {number} executionTime - ms
 */

// Export empty object to make this a valid module
export {}

