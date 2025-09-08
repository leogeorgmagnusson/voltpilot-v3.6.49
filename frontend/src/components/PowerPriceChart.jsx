import React, { useState, useMemo } from 'react'
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import { FiZap, FiDollarSign, FiTrendingUp, FiTrendingDown } from 'react-icons/fi'
// Types are defined in JSDoc comments in charging.js

const PowerPriceChart = ({ 
  vehiclePlans, 
  priceSteps, 
  siteConstraints, 
  currentTime,
  isDark = false,
  timeZoom = '24h'
}) => {
  const [hoveredPoint, setHoveredPoint] = useState(null)

  // Get time range based on zoom level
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

  // Calculate power data for the chart
  const powerData = useMemo(() => {
    const data = []
    const timeRange = getTimeRange()
    
    for (let hour = timeRange.start; hour < timeRange.end; hour++) {
      let actualPower = 0
      let plannedPower = 0
      
      // Calculate power consumption for this hour
      vehiclePlans.forEach(vehicle => {
        // Actual charging (past)
        vehicle.actualCharging.forEach(session => {
          const startHour = parseInt(session.start.split(':')[0])
          const endHour = parseInt(session.end.split(':')[0])
          if (hour >= startHour && hour < endHour) {
            actualPower += session.power
          }
        })
        
        // Planned charging (future)
        vehicle.plannedCharging.forEach(session => {
          const startHour = parseInt(session.start.split(':')[0])
          const endHour = parseInt(session.end.split(':')[0])
          if (hour >= startHour && hour < endHour) {
            plannedPower += session.power
          }
        })
      })
      
      // Get price for this hour
      const priceStep = priceSteps.find(step => step.hour === hour)
      const price = priceStep ? priceStep.price : 0
      
      // Calculate utilization
      const totalPower = actualPower + plannedPower
      const utilization = (totalPower / siteConstraints.maxPower) * 100
      
      data.push({
        time: `${hour.toString().padStart(2, '0')}:00`,
        hour,
        actualPower: Math.round(actualPower),
        plannedPower: Math.round(plannedPower),
        totalPower: Math.round(totalPower),
        siteCapacity: siteConstraints.maxPower,
        price: Math.round(price * 100) / 100,
        utilization: Math.round(utilization),
        isCheap: priceStep?.isCheap || false,
        timeSlot: priceStep?.timeSlot || 'Unknown'
      })
    }
    
    return data
  }, [vehiclePlans, priceSteps, siteConstraints, timeZoom])

  // Calculate statistics
  const stats = useMemo(() => {
    const totalActualEnergy = powerData.reduce((sum, point) => sum + point.actualPower, 0)
    const totalPlannedEnergy = powerData.reduce((sum, point) => sum + point.plannedPower, 0)
    const peakPower = Math.max(...powerData.map(point => point.totalPower))
    const averageUtilization = powerData.reduce((sum, point) => sum + point.utilization, 0) / powerData.length
    
    // Calculate cost
    const actualCost = powerData.reduce((sum, point) => sum + (point.actualPower * point.price), 0)
    const plannedCost = powerData.reduce((sum, point) => sum + (point.plannedPower * point.price), 0)
    
    // Find cheapest and most expensive hours
    const sortedByPrice = [...powerData].sort((a, b) => a.price - b.price)
    const cheapestHour = sortedByPrice[0]
    const mostExpensiveHour = sortedByPrice[sortedByPrice.length - 1]
    
    return {
      totalActualEnergy,
      totalPlannedEnergy,
      peakPower,
      averageUtilization: Math.round(averageUtilization),
      actualCost: Math.round(actualCost * 100) / 100,
      plannedCost: Math.round(plannedCost * 100) / 100,
      cheapestHour,
      mostExpensiveHour
    }
  }, [powerData])

  // Custom tooltip
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      return (
        <div className={`p-3 rounded-lg shadow-lg border transition-colors ${
          isDark ? 'bg-slate-800 border-slate-600' : 'bg-white border-gray-200'
        }`}>
          <p className={`font-medium transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>
            {label}
          </p>
          <div className="space-y-1 text-sm">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-blue-500 rounded"></div>
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Actual: {data.actualPower} kW
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-gray-400 rounded"></div>
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Planned: {data.plannedPower} kW
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-red-500 rounded"></div>
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Total: {data.totalPower} kW
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <FiDollarSign className={`w-3 h-3 ${isDark ? 'text-yellow-400' : 'text-yellow-600'}`} />
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Price: {data.price} €/kWh
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <FiZap className={`w-3 h-3 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Utilization: {data.utilization}%
              </span>
            </div>
          </div>
        </div>
      )
    }
    return null
  }

  // Custom label for price line
  const PriceLabel = ({ x, y, value }) => {
    if (value > 0.5) { // Only show labels for expensive hours
      return (
        <text 
          x={x} 
          y={y - 5} 
          fill={isDark ? '#fbbf24' : '#d97706'} 
          fontSize="10" 
          textAnchor="middle"
        >
          {value.toFixed(2)}
        </text>
      )
    }
    return null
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
          <div className="flex items-center space-x-3">
            <FiZap className={`w-5 h-5 transition-colors ${
              isDark ? 'text-blue-400' : 'text-blue-600'
            }`} />
            <h3 className={`text-lg font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>
              Power & Price Chart
            </h3>
          </div>
          
          {/* Statistics */}
          <div className="flex items-center space-x-6 text-sm">
            <div className="flex items-center space-x-2">
              <FiZap className={`w-4 h-4 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Peak: {stats.peakPower} kW
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <FiTrendingUp className={`w-4 h-4 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Avg: {stats.averageUtilization}%
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <FiDollarSign className={`w-4 h-4 ${isDark ? 'text-yellow-400' : 'text-yellow-600'}`} />
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Cost: {stats.plannedCost}€
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="p-6">
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={powerData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
            <defs>
              <linearGradient id="actualPowerGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
              </linearGradient>
              <linearGradient id="plannedPowerGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#9ca3af" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#9ca3af" stopOpacity={0.1}/>
              </linearGradient>
            </defs>
            
            <CartesianGrid 
              strokeDasharray="3 3" 
              stroke={isDark ? '#475569' : '#e2e8f0'} 
            />
            
            <XAxis 
              dataKey="time" 
              stroke={isDark ? '#94a3b8' : '#64748b'}
              fontSize={12}
              tickFormatter={(value) => value.split(':')[0]}
            />
            
            <YAxis 
              yAxisId="power"
              orientation="left"
              stroke={isDark ? '#94a3b8' : '#64748b'}
              fontSize={12}
              label={{ 
                value: 'Power (kW)', 
                angle: -90, 
                position: 'insideLeft',
                style: { textAnchor: 'middle', fill: isDark ? '#94a3b8' : '#64748b' }
              }}
            />
            
            <YAxis 
              yAxisId="price"
              orientation="right"
              stroke={isDark ? '#fbbf24' : '#d97706'}
              fontSize={12}
              label={{ 
                value: 'Price (€/kWh)', 
                angle: 90, 
                position: 'insideRight',
                style: { textAnchor: 'middle', fill: isDark ? '#fbbf24' : '#d97706' }
              }}
            />
            
            <Tooltip content={<CustomTooltip />} />
            
            {/* Site capacity reference line */}
            <ReferenceLine 
              yAxisId="power"
              y={siteConstraints.maxPower} 
              stroke="#ef4444" 
              strokeDasharray="5 5"
              label={{ 
                value: "Site Capacity", 
                position: "topRight",
                style: { fill: '#ef4444', fontSize: '12px' }
              }}
            />
            
            {/* NOW line */}
            <ReferenceLine 
              yAxisId="power"
              x={currentTime.getHours()}
              stroke="#f97316"
              strokeWidth={2}
              label={{ 
                value: "NOW", 
                position: "top",
                style: { fill: '#f97316', fontSize: '12px', fontWeight: 'bold' }
              }}
            />
            
            {/* Actual power area */}
            <Area
              yAxisId="power"
              type="monotone"
              dataKey="actualPower"
              stroke="#3b82f6"
              strokeWidth={2}
              fill="url(#actualPowerGradient)"
              name="Actual Power"
            />
            
            {/* Planned power area */}
            <Area
              yAxisId="power"
              type="monotone"
              dataKey="plannedPower"
              stroke="#9ca3af"
              strokeWidth={2}
              fill="url(#plannedPowerGradient)"
              name="Planned Power"
            />
            
            {/* Price line */}
            <Line
              yAxisId="price"
              type="stepAfter"
              dataKey="price"
              stroke={isDark ? '#fbbf24' : '#d97706'}
              strokeWidth={2}
              dot={false}
              name="Price"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Price Legend */}
      <div className={`border-t px-6 py-3 transition-colors ${
        isDark ? 'bg-slate-700 border-slate-600' : 'bg-gray-50 border-gray-200'
      }`}>
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-blue-500 rounded"></div>
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Actual Power
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-gray-400 rounded"></div>
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Planned Power
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-red-500 rounded border-dashed border"></div>
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Site Capacity
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-yellow-500 rounded"></div>
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Price (€/kWh)
              </span>
            </div>
          </div>
          
          {/* Price range */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <FiTrendingDown className={`w-4 h-4 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Cheapest: {stats.cheapestHour?.time} ({stats.cheapestHour?.price}€)
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <FiTrendingUp className={`w-4 h-4 ${isDark ? 'text-red-400' : 'text-red-600'}`} />
              <span className={`transition-colors ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                Most Expensive: {stats.mostExpensiveHour?.time} ({stats.mostExpensiveHour?.price}€)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PowerPriceChart
