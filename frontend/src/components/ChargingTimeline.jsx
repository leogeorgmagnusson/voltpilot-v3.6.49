import React, { useState, useRef, useEffect } from 'react'
import { FiTruck, FiMapPin, FiAlertTriangle, FiCheckCircle, FiClock, FiBattery, FiZap, FiX } from 'react-icons/fi'
// Types are defined in JSDoc comments in charging.js

const ChargingTimeline = ({ 
  vehiclePlans, 
  currentTime, 
  siteConstraints, 
  onVehicleClick, 
  onSessionDrag, 
  onPinVehicle,
  isDark = false,
  timeZoom = '24h',
  showFilters = true
}) => {
  const [draggedSession, setDraggedSession] = useState(null)
  const [dragOverTime, setDragOverTime] = useState(null)
  const [selectedVehicle, setSelectedVehicle] = useState(null)
  const timelineRef = useRef(null)

  // Calculate timeline dimensions
  const getTimeRange = () => {
    const now = new Date()
    const currentHour = now.getHours()
    
    switch (timeZoom) {
      case '6h':
        return { start: currentHour, end: currentHour + 6 }
      case '12h':
        return { start: currentHour, end: currentHour + 12 }
      case '24h':
        return { start: 0, end: 24 }
      case '48h':
        return { start: 0, end: 48 }
      default:
        return { start: 0, end: 24 }
    }
  }

  const timeRange = getTimeRange()
  const timelineWidth = 1200 // Fixed width for now
  const hourWidth = timelineWidth / (timeRange.end - timeRange.start)
  const currentHour = currentTime.getHours()
  const currentMinute = currentTime.getMinutes()
  const nowPosition = ((currentHour - timeRange.start) * hourWidth) + (currentMinute / 60) * hourWidth

  // Convert time to percentage position
  const timeToPercentage = (timeStr) => {
    const [hours, minutes] = timeStr.split(':').map(Number)
    const totalMinutes = hours * 60 + minutes
    const startMinutes = timeRange.start * 60
    const endMinutes = timeRange.end * 60
    return ((totalMinutes - startMinutes) / (endMinutes - startMinutes)) * 100
  }

  // Get vehicle status color
  const getVehicleStatusColor = (status) => {
    switch (status) {
      case 'charging':
        return isDark ? 'bg-green-600 text-green-100' : 'bg-green-100 text-green-800'
      case 'available':
        return isDark ? 'bg-blue-600 text-blue-100' : 'bg-blue-100 text-blue-800'
      case 'maintenance':
        return isDark ? 'bg-yellow-600 text-yellow-100' : 'bg-yellow-100 text-yellow-800'
      case 'offline':
        return isDark ? 'bg-gray-600 text-gray-100' : 'bg-gray-100 text-gray-800'
      default:
        return isDark ? 'bg-gray-600 text-gray-100' : 'bg-gray-100 text-gray-800'
    }
  }

  // Get risk level color
  const getRiskLevelColor = (riskLevel) => {
    switch (riskLevel) {
      case 'high':
        return isDark ? 'text-red-400' : 'text-red-600'
      case 'medium':
        return isDark ? 'text-yellow-400' : 'text-yellow-600'
      case 'low':
        return isDark ? 'text-green-400' : 'text-green-600'
      default:
        return isDark ? 'text-gray-400' : 'text-gray-600'
    }
  }

  // Render charging session bar
  const renderChargingSession = (session, vehicle, isActual = false) => {
    const startPercent = timeToPercentage(session.start)
    const endPercent = timeToPercentage(session.end)
    const width = endPercent - startPercent
    
    if (width <= 0) return null

    const isDragging = draggedSession?.id === session.id
    const isDragOver = dragOverTime === session.id

    return (
      <div
        key={session.id}
        className={`absolute top-1 bottom-1 rounded transition-all duration-200 ${
          isActual 
            ? 'bg-blue-500 text-white shadow-sm' 
            : isDragging 
              ? 'bg-blue-400 text-white shadow-lg scale-105' 
              : isDragOver
                ? 'bg-blue-300 text-white shadow-md'
                : 'bg-gray-400 text-white shadow-sm hover:bg-gray-500'
        } ${session.isPinned ? 'ring-2 ring-yellow-400' : ''}`}
        style={{
          left: `${startPercent}%`,
          width: `${width}%`,
          zIndex: isDragging ? 10 : 1
        }}
        draggable={!isActual}
        onDragStart={(e) => {
          setDraggedSession(session)
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragEnd={() => {
          setDraggedSession(null)
          setDragOverTime(null)
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOverTime(session.id)
        }}
        onDrop={(e) => {
          e.preventDefault()
          if (draggedSession && draggedSession.id !== session.id) {
            onSessionDrag(draggedSession, session)
          }
          setDragOverTime(null)
        }}
        onClick={() => setSelectedVehicle(vehicle)}
      >
        <div className="flex items-center justify-between h-full px-2 text-xs">
          <span className="font-medium truncate">
            {isActual ? `${session.socGain}%` : `${session.power}kW`}
          </span>
          {session.isPinned && (
            <FiMapPin className="w-3 h-3 text-yellow-400" />
          )}
        </div>
      </div>
    )
  }

  // Render constraint/milestone
  const renderConstraint = (constraint, vehicle) => {
    const timePercent = timeToPercentage(constraint.time)
    
    return (
      <div
        key={constraint.id}
        className="absolute top-1/2 transform -translate-y-1/2 w-2 h-2 bg-black rotate-45 z-5"
        style={{ left: `${timePercent}%` }}
        title={constraint.description}
      />
    )
  }

  // Render vehicle row
  const renderVehicleRow = (vehicle) => {
    const isBehindPlan = vehicle.isBehindPlan
    const riskLevel = vehicle.riskLevel
    const isPinned = vehicle.isPinned

    return (
      <div
        key={vehicle.id}
        className={`relative h-12 border-b last:border-b-0 transition-colors hover:shadow-sm ${
          isDark ? 'bg-slate-800 border-slate-700 hover:bg-slate-700' : 'bg-white border-slate-200 hover:bg-gray-50'
        } ${isBehindPlan ? 'bg-red-50 dark:bg-red-900/20' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOverTime(vehicle.id)
        }}
        onDrop={(e) => {
          e.preventDefault()
          if (draggedSession) {
            onSessionDrag(draggedSession, { vehicleId: vehicle.id, time: '00:00' })
          }
          setDragOverTime(null)
        }}
      >
        {/* Vehicle Info */}
        <div className="absolute left-4 top-1/2 transform -translate-y-1/2 flex items-center space-x-2 z-10">
          <FiTruck className={`w-4 h-4 transition-colors ${
            isDark ? 'text-blue-400' : 'text-blue-600'
          }`} />
          <span className={`font-medium transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>{vehicle.id}</span>
          
          {/* Status indicators */}
          <div className="flex items-center space-x-1">
            {isPinned && (
              <FiMapPin className={`w-3 h-3 ${isDark ? 'text-yellow-400' : 'text-yellow-600'}`} />
            )}
            {isBehindPlan && (
              <FiAlertTriangle className={`w-3 h-3 ${getRiskLevelColor(riskLevel)}`} />
            )}
            {!isBehindPlan && (
              <FiCheckCircle className={`w-3 h-3 ${getRiskLevelColor(riskLevel)}`} />
            )}
          </div>
        </div>

        {/* Vehicle Status Badge */}
        <div className="absolute left-32 top-1/2 transform -translate-y-1/2">
          <span className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${
            getVehicleStatusColor(vehicle.status)
          }`}>
            {vehicle.status}
          </span>
        </div>

        {/* SOC Info */}
        <div className="absolute left-48 top-1/2 transform -translate-y-1/2 flex items-center space-x-2 text-xs">
          <FiBattery className={`w-3 h-3 ${isDark ? 'text-slate-400' : 'text-gray-600'}`} />
          <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>
            {vehicle.currentSOC}% → {vehicle.targetSOC}%
          </span>
        </div>

        {/* Departure Time */}
        <div className="absolute left-72 top-1/2 transform -translate-y-1/2 flex items-center space-x-1 text-xs">
          <FiClock className={`w-3 h-3 ${isDark ? 'text-slate-400' : 'text-gray-600'}`} />
          <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-700'}`}>
            {vehicle.departureTime}
          </span>
        </div>

        {/* Timeline Area */}
        <div className="absolute left-96 right-4 top-1 bottom-1">
          {/* Actual charging sessions */}
          {vehicle.actualCharging.map(session => 
            renderChargingSession(session, vehicle, true)
          )}
          
          {/* Planned charging sessions */}
          {vehicle.plannedCharging.map(session => 
            renderChargingSession(session, vehicle, false)
          )}
          
          {/* Constraints/Milestones */}
          {vehicle.constraints.map(constraint => 
            renderConstraint(constraint, vehicle)
          )}
        </div>

        {/* Actions */}
        <div className="absolute right-4 top-1/2 transform -translate-y-1/2 flex items-center space-x-2">
          <button
            onClick={() => onPinVehicle(vehicle.id, !isPinned)}
            className={`p-1 rounded transition-colors ${
              isPinned 
                ? isDark ? 'bg-yellow-600 text-yellow-100' : 'bg-yellow-500 text-white'
                : isDark ? 'hover:bg-slate-700' : 'hover:bg-gray-100'
            }`}
            title={isPinned ? 'Unpin vehicle' : 'Pin vehicle for ASAP charging'}
          >
            <FiMapPin className="w-3 h-3" />
          </button>
          
          <button
            onClick={() => onVehicleClick(vehicle)}
            className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
              isDark 
                ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                : 'bg-blue-500 hover:bg-blue-600 text-white'
            }`}
          >
            Edit
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={`rounded-lg border transition-colors ${
      isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
    }`}>
      {/* Header */}
      <div className={`border-b px-6 py-4 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h3 className={`text-lg font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>
              Charging Timeline
            </h3>
            
            {/* Time zoom controls */}
            <div className="flex items-center space-x-2">
              {['6h', '12h', '24h', '48h'].map(zoom => (
                <button
                  key={zoom}
                  onClick={() => {/* Handle zoom change */}}
                  className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                    timeZoom === zoom
                      ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-500 text-white'
                      : isDark ? 'hover:bg-slate-700 text-slate-300' : 'hover:bg-gray-100 text-gray-700'
                  }`}
                >
                  {zoom}
                </button>
              ))}
            </div>
          </div>

          {/* Add vehicle button */}
          <button
            className={`flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors ${
              isDark 
                ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                : 'bg-blue-500 hover:bg-blue-600 text-white'
            }`}
          >
            <FiTruck className="w-4 h-4" />
            <span>Add Vehicle</span>
          </button>
        </div>
      </div>

      {/* Timeline Header */}
      <div className={`border-b px-6 py-2 transition-colors ${
        isDark ? 'bg-slate-700 border-slate-600' : 'bg-gray-50 border-gray-200'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <span className={`text-sm font-medium transition-colors ${
              isDark ? 'text-slate-300' : 'text-gray-700'
            }`}>
              Vehicle
            </span>
            <span className={`text-sm font-medium transition-colors ${
              isDark ? 'text-slate-300' : 'text-gray-700'
            }`}>
              Status
            </span>
            <span className={`text-sm font-medium transition-colors ${
              isDark ? 'text-slate-300' : 'text-gray-700'
            }`}>
              SOC
            </span>
            <span className={`text-sm font-medium transition-colors ${
              isDark ? 'text-slate-300' : 'text-gray-700'
            }`}>
              Departure
            </span>
          </div>
          
          {/* Time markers */}
          <div className="flex-1 ml-8 relative">
            <div className="flex justify-between text-xs">
              {Array.from({ length: timeRange.end - timeRange.start }, (_, i) => {
                const hour = timeRange.start + i
                return (
                  <span
                    key={hour}
                    className={`transition-colors ${isDark ? 'text-slate-400' : 'text-gray-600'}`}
                  >
                    {hour.toString().padStart(2, '0')}
                  </span>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Vehicle Rows */}
      <div className="relative" ref={timelineRef}>
        {/* NOW line */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-orange-500 z-20"
          style={{ left: `${nowPosition}px` }}
        >
          <div className="absolute -top-6 -left-8 bg-orange-500 text-white text-xs px-2 py-1 rounded">
            NOW
          </div>
        </div>

        {/* Site capacity line */}
        <div
          className="absolute top-0 bottom-0 w-full border-t-2 border-dashed border-red-500 z-10"
          style={{ top: '50%' }}
        >
          <div className="absolute -left-20 -top-3 bg-red-500 text-white text-xs px-2 py-1 rounded">
            {siteConstraints.maxCurrent}A / {siteConstraints.maxPower}kW
          </div>
        </div>

        {/* Vehicle rows */}
        {vehiclePlans.map(renderVehicleRow)}
      </div>

      {/* Selected Vehicle Details */}
      {selectedVehicle && (
        <div className={`border-t p-4 transition-colors ${
          isDark ? 'bg-slate-700 border-slate-600' : 'bg-gray-50 border-gray-200'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <h4 className={`font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>
                {selectedVehicle.id} Details
              </h4>
              <span className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-600'
              }`}>
                {selectedVehicle.plannedCharging.length} planned sessions
              </span>
            </div>
            <button
              onClick={() => setSelectedVehicle(null)}
              className={`p-1 rounded transition-colors ${
                isDark ? 'hover:bg-slate-600' : 'hover:bg-gray-200'
              }`}
            >
              <FiX className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default ChargingTimeline
