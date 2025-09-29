import React, { useState, useEffect, useRef, useCallback } from 'react'
import { FiPlay, FiPause, FiRefreshCw, FiSettings, FiPlus, FiEdit3, FiZap, FiClock, FiBattery, FiMapPin, FiAlertTriangle, FiCheck, FiX } from 'react-icons/fi'
import { getApiUrl } from '../utils/api'

const AdvancedChargingTimeline = ({
  isDark = false,
  onOCPPCommand = () => {},
  onPowerLimitExceeded = () => {},
  onScheduleChanged = () => {}
}) => {
  const [currentTime, setCurrentTime] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [timeZoom, setTimeZoom] = useState('24h')
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [sendingOCPPCommand, setSendingOCPPCommand] = useState(false)
  
  // Enhanced drag and drop state
  const [draggedSession, setDraggedSession] = useState(null)
  const [dragType, setDragType] = useState(null) // 'move', 'resize-start', 'resize-end'
  const [dragStartPosition, setDragStartPosition] = useState(null)
  const [originalSession, setOriginalSession] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  
  const timelineRef = useRef(null)

  // Professional vehicle data matching the image
  const [vehicles, setVehicles] = useState([
    {
      id: '6112',
      name: 'Bus 6112',
      status: 'available',
      currentSOC: 45,
      targetSOC: 80,
      batteryCapacity: 300,
      connectorId: 'CP001',
      chargingSessions: []
    },
    {
      id: '6113',
      name: 'Bus 6113',
      status: 'available',
      currentSOC: 38,
      targetSOC: 80,
      batteryCapacity: 300,
      connectorId: 'CP002',
      chargingSessions: []
    },
    {
      id: '6114',
      name: 'Bus 6114',
      status: 'available',
      currentSOC: 25,
      targetSOC: 80,
      batteryCapacity: 300,
      connectorId: 'CP003',
      chargingSessions: []
    },
    {
      id: '6115',
      name: 'Bus 6115',
      status: 'available',
      currentSOC: 65,
      targetSOC: 80,
      batteryCapacity: 300,
      connectorId: 'CP004',
      chargingSessions: []
    },
    {
      id: '6116',
      name: 'Bus 6116',
      status: 'available',
      currentSOC: 12,
      targetSOC: 80,
      batteryCapacity: 300,
      connectorId: 'CP005',
      chargingSessions: []
    },
    {
      id: '6117',
      name: 'Bus 6117',
      status: 'available',
      currentSOC: 8,
      targetSOC: 80,
      batteryCapacity: 300,
      connectorId: 'CP006',
      chargingSessions: []
    },
    {
      id: '6118',
      name: 'Bus 6118',
      status: 'available',
      currentSOC: 12,
      targetSOC: 80,
      batteryCapacity: 300,
      connectorId: 'CP007',
      chargingSessions: []
    },
    {
      id: '6119',
      name: 'Bus 6119',
      status: 'available',
      currentSOC: 50,
      targetSOC: 80,
      batteryCapacity: 300,
      connectorId: 'CP008',
      chargingSessions: []
    },
    {
      id: '6120',
      name: 'Bus 6120',
      status: 'available',
      currentSOC: 15,
      targetSOC: 80,
      batteryCapacity: 300,
      connectorId: 'CP009',
      chargingSessions: []
    },
    {
      id: 'TP 8',
      name: 'Test Point 8',
      status: 'available',
      currentSOC: 20,
      targetSOC: 80,
      batteryCapacity: 100,
      connectorId: 'CP010',
      chargingSessions: []
    }
  ])

  // Time range configuration
  const timeRange = { start: 0, end: 24 } // 24 hours
  const currentHour = currentTime.getHours()
  const currentMinute = currentTime.getMinutes()

  // Power limit configuration
  const [powerLimit, setPowerLimit] = useState({ current: 6100, power: 0 }) // A, kW
  const [currentPrice, setCurrentPrice] = useState(1.32) // EUR/kWh - stable price

  // Power consumption data
  const [powerData, setPowerData] = useState([])
  const [actualPower, setActualPower] = useState(0)
  const [plannedPower, setPlannedPower] = useState(0)

  // Update current time every minute
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 60000) // Update every minute
    return () => clearInterval(timer)
  }, [])

  // Calculate power at specific time
  const calculatePowerAtTime = useCallback((timeStr) => {
    let totalPower = 0
    vehicles.forEach(vehicle => {
      vehicle.chargingSessions.forEach(session => {
        if (session.start <= timeStr && timeStr < session.end) {
          totalPower += session.power
        }
      })
    })
    return totalPower
  }, [vehicles])

  // Generate stable power data for the graph
  useEffect(() => {
    const data = []
    for (let hour = timeRange.start; hour < timeRange.end; hour += 0.5) {
      const timeStr = `${Math.floor(hour).toString().padStart(2, '0')}:${((hour % 1) * 60).toString().padStart(2, '0')}`
      const plannedPower = calculatePowerAtTime(timeStr)
      
      // Only show actual power for current time and past
      const isCurrentOrPast = hour <= currentHour + (currentMinute / 60)
      const actualPower = isCurrentOrPast ? plannedPower : 0
      
      data.push({
        time: timeStr,
        actual: actualPower,
        planned: plannedPower,
        limit: powerLimit.power
      })
    }
    setPowerData(data)
    
    // Update current power values
    const currentTimeStr = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`
    const currentPlannedPower = calculatePowerAtTime(currentTimeStr)
    setPlannedPower(currentPlannedPower)
    setActualPower(currentPlannedPower) // For now, actual = planned
  }, [vehicles, timeRange, currentHour, currentMinute, powerLimit.power])

  // Convert time to percentage for positioning
  const timeToPercentage = (timeStr) => {
    const [hours, minutes] = timeStr.split(':').map(Number)
    const totalMinutes = hours * 60 + minutes
    return (totalMinutes / (24 * 60)) * 100
  }

  // OCPP SetChargingProfile command with visual feedback
  const sendSetChargingProfile = useCallback(async (connectorId, chargingProfile) => {
    setSendingOCPPCommand(true)
    
    const ocppCommand = {
      action: 'SetChargingProfile',
      payload: {
        connectorId: connectorId,
        chargingProfile: {
          chargingProfileId: chargingProfile.id,
          stackLevel: 0,
          chargingProfilePurpose: 'TxProfile',
          chargingProfileKind: 'Absolute',
          validFrom: new Date().toISOString(),
          validTo: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          chargingSchedule: {
            duration: chargingProfile.duration,
            startSchedule: chargingProfile.startSchedule,
            chargingRateUnit: 'W',
            chargingSchedulePeriod: chargingProfile.periods
          }
        }
      }
    }

    try {
      // Simulate OCPP command delay
      await new Promise(resolve => setTimeout(resolve, 500))
      
      const response = await fetch(getApiUrl('/api/ocpp/setChargingProfile'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ocppCommand)
      })

      if (response.ok) {
        console.log('✅ SetChargingProfile sent successfully:', ocppCommand)
        onOCPPCommand(ocppCommand)
      } else {
        console.error('❌ Failed to send SetChargingProfile:', response.statusText)
      }
    } catch (error) {
      console.error('❌ Error sending SetChargingProfile:', error)
    } finally {
      setSendingOCPPCommand(false)
    }
  }, [onOCPPCommand])

  // Enhanced session drag and drop handlers
  const handleSessionMove = useCallback((session, newStartTime, vehicleId) => {
    const duration = (new Date(`2000-01-01 ${session.end}`) - new Date(`2000-01-01 ${session.start}`)) / (1000 * 60)
    const newEnd = new Date(`2000-01-01 ${newStartTime}`)
    newEnd.setMinutes(newEnd.getMinutes() + duration)
    const newEndStr = `${newEnd.getHours().toString().padStart(2, '0')}:${newEnd.getMinutes().toString().padStart(2, '0')}`
    
    setVehicles(prevVehicles => {
      return prevVehicles.map(vehicle => {
        if (vehicle.id === vehicleId) {
          const updatedSessions = vehicle.chargingSessions.map(s => {
            if (s.id === session.id) {
              const updatedSession = {
                ...s,
                start: newStartTime,
                end: newEndStr
              }

              // Send OCPP SetChargingProfile command
              const chargingProfile = {
                id: session.id,
                duration: duration * 60, // seconds
                startSchedule: new Date(`2000-01-01 ${newStartTime}`).toISOString(),
                periods: [{
                  startPeriod: 0,
                  limit: session.power * 1000 // Convert kW to W
                }]
              }
              
              sendSetChargingProfile(vehicle.connectorId, chargingProfile)
              console.log(`🚌 Bus ${vehicleId}: Charging rescheduled to ${newStartTime}-${newEndStr}`)
              
              return updatedSession
            }
            return s
          })
          
          return { ...vehicle, chargingSessions: updatedSessions }
        }
        return vehicle
      })
    })

    onScheduleChanged()
  }, [sendSetChargingProfile, onScheduleChanged])

  const handleSessionResize = useCallback((session, newStart, newEnd, vehicleId) => {
    setVehicles(prevVehicles => {
      return prevVehicles.map(vehicle => {
        if (vehicle.id === vehicleId) {
          const updatedSessions = vehicle.chargingSessions.map(s => {
            if (s.id === session.id) {
              const updatedSession = {
                ...s,
                start: newStart,
                end: newEnd
              }
              
              // Calculate new duration
              const duration = (new Date(`2000-01-01 ${newEnd}`) - new Date(`2000-01-01 ${newStart}`)) / (1000 * 60)
              
              // Send OCPP SetChargingProfile command
              const chargingProfile = {
                id: session.id,
                duration: duration * 60, // seconds
                startSchedule: new Date(`2000-01-01 ${newStart}`).toISOString(),
                periods: [{
                  startPeriod: 0,
                  limit: session.power * 1000 // Convert kW to W
                }]
              }
              
              sendSetChargingProfile(vehicle.connectorId, chargingProfile)
              console.log(`🔌 Charger ${vehicle.connectorId}: Session resized to ${newStart}-${newEnd} (${duration}min)`)
              
              return updatedSession
            }
            return s
          })
          
          return { ...vehicle, chargingSessions: updatedSessions }
        }
        return vehicle
      })
    })

    onScheduleChanged()
  }, [sendSetChargingProfile, onScheduleChanged])

  // Mouse event handlers for resize functionality
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (dragType && originalSession && dragStartPosition && timelineRef.current) {
        const rect = timelineRef.current.getBoundingClientRect()
        const deltaX = e.clientX - dragStartPosition
        const deltaPercent = (deltaX / rect.width) * 100
        const deltaTime = (deltaPercent / 100) * (timeRange.end - timeRange.start) * 60 // minutes

        if (dragType === 'resize-start') {
          const newStartMinutes = (new Date(`2000-01-01 ${originalSession.start}`).getTime() / (1000 * 60)) + deltaTime
          const newStart = new Date(newStartMinutes * 60 * 1000)
          const newStartStr = `${newStart.getHours().toString().padStart(2, '0')}:${newStart.getMinutes().toString().padStart(2, '0')}`
          
          if (newStartStr !== originalSession.start) {
            handleSessionResize(originalSession, newStartStr, originalSession.end, originalSession.vehicleId)
          }
        } else if (dragType === 'resize-end') {
          const newEndMinutes = (new Date(`2000-01-01 ${originalSession.end}`).getTime() / (1000 * 60)) + deltaTime
          const newEnd = new Date(newEndMinutes * 60 * 1000)
          const newEndStr = `${newEnd.getHours().toString().padStart(2, '0')}:${newEnd.getMinutes().toString().padStart(2, '0')}`
          
          if (newEndStr !== originalSession.end) {
            handleSessionResize(originalSession, originalSession.start, newEndStr, originalSession.vehicleId)
          }
        }
      }
    }

    const handleMouseUp = () => {
      setDragType(null)
      setOriginalSession(null)
      setDragStartPosition(null)
      setIsDragging(false)
    }

    if (dragType) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [dragType, originalSession, dragStartPosition, handleSessionResize, timeRange])

  // Professional charging session bar rendering
  const renderChargingSession = (session, vehicle, index) => {
    const startPercent = timeToPercentage(session.start)
    const endPercent = timeToPercentage(session.end)
    const width = endPercent - startPercent
    
    if (width <= 0) return null

    const isDragging = draggedSession?.id === session.id
    const isActive = session.status === 'active'

    return (
      <div
        key={session.id}
        className={`absolute top-1 bottom-1 rounded transition-all duration-200 ${
          isActive
            ? 'bg-blue-500 text-white shadow-sm cursor-move'
            : isDragging 
              ? 'bg-blue-400 text-white shadow-lg scale-105 cursor-grabbing' 
              : 'bg-gray-400 text-white shadow-sm hover:bg-gray-500 cursor-move'
        } ${session.isPinned ? 'ring-2 ring-yellow-400' : ''}`}
        style={{
          left: `${startPercent}%`,
          width: `${width}%`,
          zIndex: isDragging ? 10 : 1
        }}
        draggable={!isActive}
        onDragStart={(e) => {
          setDraggedSession(session)
          setDragType('move')
          setOriginalSession({...session, vehicleId: vehicle.id})
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragEnd={() => {
          setDraggedSession(null)
          setDragType(null)
          setOriginalSession(null)
        }}
        onClick={() => {
          // Handle session click
        }}
      >
        <div className="flex items-center justify-between h-full px-2 text-xs">
          <span className="font-medium truncate">
            {session.socGain}%
          </span>
          <span className="font-medium truncate">
            {session.power} kW
          </span>
        </div>
        
        {/* Enhanced resize handles */}
        <div 
          className="absolute left-0 top-0 bottom-0 w-2 bg-white opacity-70 cursor-ew-resize hover:opacity-100 transition-opacity"
          onMouseDown={(e) => {
            e.stopPropagation()
            setDragType('resize-start')
            setOriginalSession({...session, vehicleId: vehicle.id})
            setDragStartPosition(e.clientX)
            setIsDragging(true)
          }}
          title="Drag to resize start time"
        />
        <div 
          className="absolute right-0 top-0 bottom-0 w-2 bg-white opacity-70 cursor-ew-resize hover:opacity-100 transition-opacity"
          onMouseDown={(e) => {
            e.stopPropagation()
            setDragType('resize-end')
            setOriginalSession({...session, vehicleId: vehicle.id})
            setDragStartPosition(e.clientX)
            setIsDragging(true)
          }}
          title="Drag to resize end time"
        />
      </div>
    )
  }

  // Render vehicle row
  const renderVehicleRow = (vehicle) => {
    const isBehindPlan = vehicle.currentSOC < (vehicle.targetSOC - 20)
    const riskLevel = isBehindPlan ? 'high' : vehicle.currentSOC < (vehicle.targetSOC - 10) ? 'medium' : 'low'

    return (
      <div key={vehicle.id} className="flex items-center h-12 border-b border-gray-200 dark:border-gray-700">
        {/* Vehicle ID */}
        <div className="w-20 px-3 text-sm font-medium text-gray-900 dark:text-white">
          {vehicle.id}
        </div>
        
        {/* Timeline area */}
        <div className="flex-1 relative h-full">
          {vehicle.chargingSessions.map((session, index) => 
            renderChargingSession(session, vehicle, index)
          )}
        </div>
      </div>
    )
  }

  // Generate hourly time markers
  const renderTimeMarkers = () => {
    const markers = []
    for (let hour = 0; hour < 24; hour++) {
      const percentage = (hour / 24) * 100
      markers.push(
        <div
          key={hour}
          className="absolute top-0 bottom-0 w-px bg-gray-300 dark:bg-gray-600"
          style={{ left: `${percentage}%` }}
        >
          <div className="absolute -top-6 left-0 transform -translate-x-1/2 text-xs text-gray-500 dark:text-gray-400">
            {hour.toString().padStart(2, '0')}
          </div>
        </div>
      )
    }
    return markers
  }

  // Render power consumption graph
  const renderPowerGraph = () => {
    const maxPower = Math.max(...powerData.map(d => Math.max(d.actual, d.planned, d.limit)))
    const maxPrice = 0.6 // EUR/kWh

    return (
      <div className="h-48 relative">
        <svg className="w-full h-full" viewBox="0 0 800 200">
          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => (
            <g key={i}>
              <line
                x1="0"
                y1={200 * ratio}
                x2="800"
                y2={200 * ratio}
                stroke={isDark ? "#374151" : "#e5e7eb"}
                strokeWidth="1"
              />
              <text
                x="10"
                y={200 * ratio + 5}
                fontSize="12"
                fill={isDark ? "#9ca3af" : "#6b7280"}
              >
                {Math.round(maxPower * (1 - ratio))} kW
              </text>
            </g>
          ))}
          
          {/* Price grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => (
            <g key={`price-${i}`}>
              <line
                x1="0"
                y1={200 * ratio}
                x2="800"
                y2={200 * ratio}
                stroke={isDark ? "#374151" : "#e5e7eb"}
                strokeWidth="1"
                strokeDasharray="2,2"
              />
              <text
                x="790"
                y={200 * ratio + 5}
                fontSize="12"
                fill={isDark ? "#9ca3af" : "#6b7280"}
                textAnchor="end"
              >
                {(maxPrice * (1 - ratio)).toFixed(2)} €
              </text>
            </g>
          ))}

          {/* Planned power line */}
          <polyline
            points={powerData.map((d, i) => `${(i / powerData.length) * 800},${200 - (d.planned / maxPower) * 200}`).join(' ')}
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2"
          />
          
          {/* Actual power line */}
          <polyline
            points={powerData.map((d, i) => `${(i / powerData.length) * 800},${200 - (d.actual / maxPower) * 200}`).join(' ')}
            fill="none"
            stroke="#ef4444"
            strokeWidth="2"
          />
          
          {/* Price line */}
          <polyline
            points={powerData.map((d, i) => `${(i / powerData.length) * 800},${200 - (currentPrice / maxPrice) * 200}`).join(' ')}
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
          />
          
          {/* Power limit line */}
          <line
            x1="0"
            y1={200 - (powerLimit.power / maxPower) * 200}
            x2="800"
            y2={200 - (powerLimit.power / maxPower) * 200}
            stroke="#f59e0b"
            strokeWidth="2"
            strokeDasharray="5,5"
          />
        </svg>
        
        {/* Legend */}
        <div className="absolute top-2 left-2 flex space-x-4 text-xs">
          <div className="flex items-center space-x-1">
            <div className="w-3 h-0.5 bg-blue-500"></div>
            <span className={isDark ? 'text-slate-300' : 'text-gray-600'}>PLAN</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className="w-3 h-0.5 bg-red-500"></div>
            <span className={isDark ? 'text-slate-300' : 'text-gray-600'}>ACTUAL</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className="w-3 h-0.5 bg-green-500"></div>
            <span className={isDark ? 'text-slate-300' : 'text-gray-600'}>Nordpool</span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={`space-y-6 transition-colors ${isDark ? 'bg-slate-900' : 'bg-gray-50'}`}>
      {/* Header */}
      <div className={`rounded-lg border p-6 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className={`text-2xl font-bold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>
              TIMELINE (UTC+2)
            </h2>
            <p className={`text-sm transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>
              {selectedDate.toLocaleDateString('en-US', { 
                weekday: 'short', 
                day: '2-digit', 
                month: '2-digit', 
                year: 'numeric' 
              })} - {new Date(selectedDate.getTime() + 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { 
                weekday: 'short', 
                day: '2-digit', 
                month: '2-digit', 
                year: 'numeric' 
              })}
            </p>
          </div>
          
          <div className="flex items-center space-x-4">
            {/* Zoom controls */}
            <div className="flex items-center space-x-2">
              {['Q', 'Q', 'Q'].map((zoom, index) => (
                <button
                  key={index}
                  className={`w-8 h-8 rounded border transition-colors ${
                    index === 1 
                      ? 'bg-blue-500 text-white border-blue-500' 
                      : isDark 
                        ? 'bg-slate-700 text-slate-300 border-slate-600 hover:bg-slate-600' 
                        : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {zoom}
                </button>
              ))}
            </div>

            {/* Current time and price */}
            <div className="flex items-center space-x-4 text-sm">
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                {currentTime.toLocaleTimeString()}
              </span>
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                {currentPrice} €/kWh
              </span>
              {sendingOCPPCommand && (
                <div className="flex items-center space-x-2 text-blue-500">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
                  <span className="text-xs">Sending OCPP command...</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          {/* Action buttons */}
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setIsOptimizing(true)}
              className="flex items-center space-x-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
            >
              <FiZap className="w-4 h-4" />
              <span>OPTIMIZE SCHEDULE</span>
            </button>
            <button
              className="flex items-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              <FiEdit3 className="w-4 h-4" />
              <span>EDIT CHARGING PLAN</span>
            </button>
          </div>

          {/* Power limit settings */}
          <div className="flex items-center space-x-2">
            <span className={`text-sm transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
              {powerLimit.current} A | {powerLimit.power.toLocaleString()} kW
            </span>
            <span className={`text-sm font-medium transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
              {actualPower} kW
            </span>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className={`rounded-lg border transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        {/* Time markers */}
        <div className="relative h-8 border-b border-gray-200 dark:border-gray-700">
          {renderTimeMarkers()}
          {/* Current time indicator */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10"
            style={{ left: `${((currentHour + currentMinute / 60) / 24) * 100}%` }}
          >
            <div className="absolute -top-6 left-0 transform -translate-x-1/2 text-xs text-red-500 font-medium">
              {currentTime.toLocaleTimeString()} (now)
            </div>
          </div>
        </div>

        {/* Vehicle rows */}
        <div ref={timelineRef}>
          {vehicles.map(renderVehicleRow)}
        </div>

        {/* Add vehicle button */}
        <div className="p-4 border-t border-gray-200 dark:border-gray-700">
          <button className="flex items-center space-x-2 text-blue-500 hover:text-blue-600 transition-colors">
            <FiPlus className="w-4 h-4" />
            <span>Add vehicle</span>
          </button>
        </div>
      </div>

      {/* Power Consumption & Nordpool Prices */}
      <div className={`rounded-lg border p-6 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <h3 className={`text-lg font-semibold mb-4 transition-colors ${
          isDark ? 'text-white' : 'text-gray-900'
        }`}>
          Power Consumption & Nordpool Prices
        </h3>
        {renderPowerGraph()}
      </div>

      {/* Vehicle Management Table */}
      <div className={`rounded-lg border transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <h3 className={`text-lg font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>
              Vehicle Management
            </h3>
            <div className="flex items-center space-x-4">
              <input
                type="text"
                placeholder="Search vehicles..."
                className={`px-3 py-2 rounded-lg border transition-colors ${
                  isDark 
                    ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                    : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500'
                }`}
              />
              <select className={`px-3 py-2 rounded-lg border transition-colors ${
                isDark 
                  ? 'bg-slate-700 border-slate-600 text-white' 
                  : 'bg-white border-gray-300 text-gray-900'
              }`}>
                <option>All Status</option>
                <option>Charging</option>
                <option>Available</option>
                <option>Offline</option>
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className={`border-b transition-colors ${
              isDark ? 'border-slate-700' : 'border-gray-200'
            }`}>
              <tr>
                <th className={`px-4 py-3 text-left text-sm font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-600'
                }`}>
                  Vehicle ID
                </th>
                <th className={`px-4 py-3 text-left text-sm font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-600'
                }`}>
                  Status
                </th>
                <th className={`px-4 py-3 text-left text-sm font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-600'
                }`}>
                  Battery
                </th>
                <th className={`px-4 py-3 text-left text-sm font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-600'
                }`}>
                  Range
                </th>
                <th className={`px-4 py-3 text-left text-sm font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-600'
                }`}>
                  Next Trip
                </th>
                <th className={`px-4 py-3 text-left text-sm font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-600'
                }`}>
                  Preconditioning
                </th>
                <th className={`px-4 py-3 text-left text-sm font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-600'
                }`}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {vehicles.slice(0, 2).map((vehicle) => (
                <tr key={vehicle.id} className={`border-b transition-colors ${
                  isDark ? 'border-slate-700' : 'border-gray-200'
                }`}>
                  <td className={`px-4 py-3 text-sm font-medium transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>
                    {vehicle.id}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      vehicle.status === 'charging'
                        ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                        : 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                    }`}>
                      {vehicle.status}
                    </span>
                  </td>
                  <td className={`px-4 py-3 text-sm transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-600'
                  }`}>
                    {vehicle.currentSOC}%
                  </td>
                  <td className={`px-4 py-3 text-sm transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-600'
                  }`}>
                    {Math.round(vehicle.currentSOC * vehicle.batteryCapacity / 100)} km
                  </td>
                  <td className={`px-4 py-3 text-sm transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-600'
                  }`}>
                    -
                  </td>
                  <td className={`px-4 py-3 text-sm transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-600'
                  }`}>
                    -
                  </td>
                  <td className="px-4 py-3">
                    <button className="text-blue-500 hover:text-blue-600 text-sm font-medium transition-colors">
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default AdvancedChargingTimeline