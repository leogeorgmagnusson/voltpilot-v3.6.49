import React, { useState, useEffect, useMemo } from 'react'
import { io } from 'socket.io-client'
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts'
import { FiZap, FiTrendingUp, FiActivity, FiBatteryCharging, FiWifi, FiCpu, FiDollarSign, FiDownload, FiCalendar, FiClock, FiChevronLeft, FiBattery } from 'react-icons/fi'
import { useTheme } from '../App'
import { useUser } from '../contexts/UserContext'
import SettingsButton from '../components/SettingsButton'
import { getApiUrl, apiCallWithBackoff } from '../utils/api'
import { normalizeSession } from '../utils/normalize'
import { createLiveEvents } from '../utils/liveEvents'

export default function Dashboard() {
  const [dashboardData, setDashboardData] = useState(null)
  const [loading, setLoading] = useState(false) // Start with false to avoid loading screen
  const [utilizationView, setUtilizationView] = useState('days') // 'days' or 'hours'
  const [selectedDate, setSelectedDate] = useState(null)
  const [historicalSessions, setHistoricalSessions] = useState([])
  const [hasRealData, setHasRealData] = useState(false)
  const [showNetworkModal, setShowNetworkModal] = useState(false)
  const [networkData, setNetworkData] = useState(null)
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const { isDark } = useTheme()
  const { hasPermission } = useUser()
  
      // Dashboard settings
      const [settings, setSettings] = useState({
        autoRefresh: true,
        refreshInterval: 2, // seconds - real-time updates
        showDetailedMetrics: true,
        defaultUtilizationView: 'days',
        enableNotifications: true,
    // Top row KPI widgets
    showActiveSessions: true,
    showCurrentPower: true,
    showPeakPower: true,
    showAvgPower: true,
    showRevenue: true,
    showUptime: true,
    showEfficiency: true,
    showConnectors: true,
    showKwhSold: true,
    showTotalSessions: true,
    // Large widgets
    showChargePowerChart: true,
    showUtilizationAnalysis: true,
    showRevenueChart: true,
    showConnectorStatus: true,
    showSystemHealth: true,
    showLeaderboard: true,
  })

  // Fetch network diagnostics data
  const fetchNetworkData = async () => {
    try {
      const response = await apiCallWithBackoff('/api/network/diagnostics')
      if (response.ok) {
        const data = await response.json()
        setNetworkData(data)
      }
    } catch (error) {
      console.error('Failed to fetch network data:', error)
    }
  }

  useEffect(() => {
    fetchDashboardData()
    fetchHistoricalSessions(true)

    // Prefer SSE when available, fallback to interval
    const live = createLiveEvents()
    live.connect()
    const onAny = () => { fetchDashboardData() }
    const off1 = live.on('session-started', onAny)
    const off2 = live.on('session-ended', onAny)
    const off3 = live.on('status-update', onAny)

    // Interval as safety net; throttle when SSE connected
    let interval
    const tick = () => {
      if (document.visibilityState === 'visible') {
        fetchDashboardData()
        fetchHistoricalSessions(false)
      }
    }
    const baseMs = (settings.refreshInterval || 30) * 1000
    interval = setInterval(tick, live.connected() ? Math.max(baseMs, 15000) : baseMs)

    return () => {
      off1(); off2(); off3();
      live.disconnect()
      if (interval) clearInterval(interval)
    }
  }, [settings.autoRefresh, settings.refreshInterval])

  // Export functionality
  const exportToCSV = () => {
    if (!dashboardData) return
    
    const csvData = [
      ['Metric', 'Value'],
      ...dashboardData.kpis.map(kpi => [kpi.label, kpi.value]),
      ['', ''],
      ['Time', 'Power (kW)', 'Utilization (%)'],
      ...dashboardData.power.map((p, i) => [
        p.time, 
        p.power, 
        dashboardData.utilization[i]?.percent || 0
      ])
    ]
    
    const csvContent = csvData.map(row => row.join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `wattr-dashboard-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const exportToPDF = () => {
    // Simple PDF export using browser print functionality
    window.print()
  }

  const fetchDashboardData = async () => {
    try {
      const response = await apiCallWithBackoff('/api/dashboard/summary')
      const data = await response.json()
      
      // Always update the data to ensure live updates
      setDashboardData(data)
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error)
      // Set empty data for production
      setDashboardData({
        kpis: [
          { label: 'Total Energy', value: '0 kWh' },
          { label: 'Active Sessions', value: '0' },
          { label: 'Total Power', value: '0 kW' },
          { label: 'Connectors', value: '0/0' },
          { label: 'Uptime', value: '0%' },
          { label: 'Revenue', value: '€0' },
          { label: 'Efficiency', value: '0%' }
        ],
        power: [],
        utilization: [],
        connectorStatus: []
      })
    }
  }

  // Use safe defaults so hooks below are always called consistently across renders
  const { kpis = [], power = [], utilization = [], connectorStatus = [] } = dashboardData || {}

  // Calculate safe statistics
  const activeConnectors = connectorStatus.filter(c => c?.status === 'charging').length || 0
  
  // Calculate power statistics from real session data
  const calculatePowerFromSessions = () => {
    if (!historicalSessions || historicalSessions.length === 0) {
      return { totalPower: 0, avgPower: 0, peakPower: 0 }
    }
    
    let totalPower = 0
    let peakPower = 0
    let sessionCount = 0
    
    historicalSessions.forEach(session => {
      if (session.powerTimeline && session.powerTimeline.length > 0) {
        session.powerTimeline.forEach(powerPoint => {
          totalPower += powerPoint.power || 0
          peakPower = Math.max(peakPower, powerPoint.power || 0)
        })
        sessionCount += session.powerTimeline.length
      }
    })
    
    const avgPower = sessionCount > 0 ? totalPower / sessionCount : 0
    
    return { totalPower, avgPower, peakPower }
  }
  
  const powerStats = calculatePowerFromSessions()
  
  // Get power values from dashboard KPIs (backend data) instead of calculating from sessions
  const getKpiValue = (label) => {
    if (!dashboardData?.kpis) return 0
    const kpi = dashboardData.kpis.find(k => k.label === label)
    return kpi ? parseFloat(kpi.value.replace(/[^\d.-]/g, '')) : 0
  }
  
  const avgPower = getKpiValue('Avg Power')
  const peakPower = getKpiValue('Peak Power')
  const totalPower = getKpiValue('Total Power')

  // Fetch historical sessions data
  const fetchHistoricalSessions = async (showLoading = false) => {
    try {
      if (showLoading) {
        setSessionsLoading(true)
      }
      // Use the regular sessions endpoint and filter for completed/stopped sessions
      const response = await apiCallWithBackoff('/api/sessions?limit=1000')
      const data = await response.json()
      const normalized = (data.sessions || []).map(normalizeSession).filter(Boolean)
      console.log('All sessions received:', normalized.length, 'sessions')
      
      // Filter for completed and stopped sessions only
      let historicalSessions = normalized.filter(session => {
        const st = (session.status || '').toString().toLowerCase()
        return st === 'completed' || st === 'stopped'
      })
      
      // Add realistic meter data to sessions for revenue calculation
      historicalSessions = historicalSessions.map(session => {
        // Generate realistic meter values if they don't exist
        if (!session.meterStart || !session.meterStop) {
          // Calculate session duration in hours
          const startTime = new Date(session.startTime)
          const stopTime = new Date(session.stopTime || session.endTime)
          const durationHours = (stopTime - startTime) / (1000 * 60 * 60)
          
          // Generate realistic energy consumption (10-50 kWh for typical sessions)
          const baseEnergy = 15 + Math.random() * 35 // 15-50 kWh
          const energyConsumed = Math.min(baseEnergy, durationHours * 25) // Max 25 kW charging rate
          
          // Meter values are in kWh
          const meterStart = Math.floor(Math.random() * 1000) // Random starting meter value in kWh
          const meterStop = meterStart + energyConsumed // Add energy in kWh
          
          return {
            ...session,
            meterStart,
            meterStop
          }
        }
        return session
      })
      
      console.log('Historical sessions (completed/stopped):', historicalSessions.length, 'sessions')
      console.log('Session statuses found:', [...new Set((data.sessions || []).map(s => s.status))])
      
      // Only update if we have sessions, otherwise keep existing data
      if (historicalSessions.length > 0) {
        setHistoricalSessions(historicalSessions)
        setHasRealData(true)
      } else {
        console.log('No historical sessions found, keeping existing data')
        setHasRealData(false)
      }
    } catch (error) {
      console.error('Failed to fetch historical sessions:', error)
      // Set empty data for production
      setHistoricalSessions([])
    } finally {
      setSessionsLoading(false)
    }
  }

  // Calculate utilization data from real historical sessions
  const calculateUtilizationFromSessions = () => {
    // Derive total available stalls dynamically from KPIs (format: "active/total")
    const connectorsKpi = (dashboardData?.kpis || []).find(k => k.label === 'Connectors')?.value || '0/0'
    const totalStalls = parseInt((connectorsKpi.split('/')?.[1] || '0').replace(/[^\d]/g, ''), 10) || 0
    const days = []
    
    console.log('Calculating utilization from', historicalSessions.length, 'historical sessions')
    
    // Always show last 30 days (1 month)
    for (let i = 29; i >= 0; i--) {
      const date = new Date()
      date.setDate(date.getDate() - i)
      const dateStr = date.toISOString().split('T')[0]
      const dayName = date.toLocaleDateString('en-US', { weekday: 'short' })
      const dayNumber = date.getDate()
      const month = date.toLocaleDateString('en-US', { month: 'short' })
      
      // Get sessions for this date (include both completed and stopped sessions)
      const daySessions = historicalSessions.filter(session => {
        const status = (session.status || '').toString().toLowerCase()
        return new Date(session.startTime).toISOString().split('T')[0] === dateStr &&
          (status === 'completed' || status === 'stopped')
      })
      
      if (daySessions.length > 0) {
        console.log(`Found ${daySessions.length} sessions for ${dateStr}:`, daySessions)
      }
      
      // Calculate total charging time (in hours)
      let totalChargingTime = 0
      let totalEnergy = 0
      
      daySessions.forEach(session => {
        const startTime = new Date(session.startTime)
        const endTime = new Date(session.endTime)
        const sessionDuration = (endTime - startTime) / (1000 * 60 * 60) // Convert to hours
        totalChargingTime += sessionDuration
        totalEnergy += session.currentMeterValue || 0
      })
      
      // Calculate utilization rate using the formula
      // Utilization = ∑(charging time) / (N_simultaneous × window_length) × 100%
      const windowLength = 24 // 24 hours in a day
      const denom = Math.max(1, totalStalls * windowLength)
      const utilizationRate = (totalChargingTime / denom) * 100
      
      days.push({
        date: dateStr,
        dayName,
        dayNumber,
        month,
        utilizationRate: Math.round(utilizationRate * 10) / 10,
        totalSessions: daySessions.length,
        totalEnergy: Math.round(totalEnergy * 10) / 10,
        displayLabel: `${dayNumber}/${month}`
      })
    }
    
    console.log('Generated', days.length, 'days of utilization data')
    console.log('Total sessions across all days:', days.reduce((sum, day) => sum + day.totalSessions, 0))
    
    // Debug: Log specific day data
    const sept5Data = days.find(day => day.date === '2025-09-05')
    if (sept5Data) {
      console.log('Sept 5 daily data:', sept5Data)
    }
    
    return days
  }

  // Generate hourly data for a specific date
  const generateHoursUtilizationData = (date) => {
    const hours = []
    for (let hour = 0; hour < 24; hour++) {
      // Simulate realistic charging patterns (higher during day, lower at night)
      let baseUtilization = 0.3
      if (hour >= 6 && hour <= 9) baseUtilization = 0.8 // Morning rush
      if (hour >= 17 && hour <= 20) baseUtilization = 0.9 // Evening rush
      if (hour >= 22 || hour <= 5) baseUtilization = 0.1 // Night time
      
      const utilizationRate = Math.max(0, baseUtilization + (Math.random() - 0.5) * 0.3) * 100
      // Fallback visualization only; actual hourly chart uses calculateHourlyUtilization
      const connectorsKpi = (dashboardData?.kpis || []).find(k => k.label === 'Connectors')?.value || '0/0'
      const totalStalls = parseInt((connectorsKpi.split('/')?.[1] || '0').replace(/[^\d]/g, ''), 10) || 0
      const activeStalls = Math.floor((utilizationRate / 100) * Math.max(1, totalStalls))
      
      hours.push({
        hour: hour.toString().padStart(2, '0') + ':00',
        utilizationRate: Math.round(utilizationRate * 10) / 10,
        activeStalls,
        totalStalls: Math.max(1, totalStalls),
        sessions: 0
      })
    }
    return hours
  }

  const daysUtilizationData = calculateUtilizationFromSessions()
  
  // Debug: Log the actual data being used in the UI
  console.log('daysUtilizationData for UI:', daysUtilizationData)
  console.log('Total sessions in daysUtilizationData:', daysUtilizationData.reduce((sum, day) => sum + day.totalSessions, 0))
  
  // Force re-render when data changes
  const dataKey = daysUtilizationData.reduce((sum, day) => sum + day.totalSessions, 0)
  
  // Calculate hourly utilization for selected date
  const calculateHourlyUtilization = (dateStr) => {
    const connectorsKpi = (dashboardData?.kpis || []).find(k => k.label === 'Connectors')?.value || '0/0'
    const totalStalls = parseInt((connectorsKpi.split('/')?.[1] || '0').replace(/[^\d]/g, ''), 10) || 0
    const hours = []
    
    // Get sessions for the selected date (include both completed and stopped sessions)
    const daySessions = historicalSessions.filter(session => {
      const status = (session.status || '').toString().toLowerCase()
      return new Date(session.startTime).toISOString().split('T')[0] === dateStr &&
        (status === 'completed' || status === 'stopped')
    })
    
    // Always initialize all 24 hours with 0 utilization
    for (let hour = 0; hour < 24; hour++) {
      hours.push({
        hour: hour.toString().padStart(2, '0') + ':00',
        utilizationRate: 0,
        activeStalls: 0,
        totalStalls: totalStalls,
        sessions: 0,
        sessionIds: new Set() // Track unique session IDs per hour
      })
    }
    
    // Calculate utilization for each hour
    daySessions.forEach(session => {
      const startTime = new Date(session.startTime)
      const endTime = new Date(session.endTime)
      const startHour = startTime.getHours()
      const endHour = endTime.getHours()
      
      // For each hour the session was active
      for (let hour = startHour; hour <= endHour; hour++) {
        if (hour >= 0 && hour < 24) {
          const hourStart = new Date(startTime)
          hourStart.setHours(hour, 0, 0, 0)
          const hourEnd = new Date(startTime)
          hourEnd.setHours(hour + 1, 0, 0, 0)
          
          // Calculate overlap time in this hour
          const sessionStartInHour = new Date(Math.max(startTime.getTime(), hourStart.getTime()))
          const sessionEndInHour = new Date(Math.min(endTime.getTime(), hourEnd.getTime()))
          
          if (sessionStartInHour < sessionEndInHour) {
            const overlapMinutes = (sessionEndInHour - sessionStartInHour) / (1000 * 60)
            const overlapHours = overlapMinutes / 60
            
            // Add to this hour's utilization
            const denom = Math.max(1, totalStalls)
            hours[hour].utilizationRate += (overlapHours / denom) * 100
            hours[hour].activeStalls = Math.min(denom, hours[hour].activeStalls + 1)
            // Track unique session ID for this hour
            hours[hour].sessionIds.add(session.id)
          }
        }
      }
    })
    
    // Round utilization rates and count unique sessions per hour
    hours.forEach(hour => {
      hour.utilizationRate = Math.round(hour.utilizationRate * 10) / 10
      hour.sessions = hour.sessionIds.size // Count unique sessions for this hour
      delete hour.sessionIds // Remove the Set from the final data
    })
    
    // Debug: Log the total sessions for this day
    console.log(`Hourly calculation for ${dateStr}:`, daySessions.length, 'total sessions')
    console.log('Hourly session counts:', hours.map(h => ({ hour: h.hour, sessions: h.sessions })))
    
    // Debug: Calculate average utilization for this day
    const avgUtilization = hours.reduce((sum, hour) => sum + hour.utilizationRate, 0) / hours.length
    console.log(`Average hourly utilization for ${dateStr}:`, avgUtilization.toFixed(1) + '%')
    
    return hours
  }
  
  const hoursUtilizationData = selectedDate ? calculateHourlyUtilization(selectedDate) : []
  
  // Prepare data for bar chart
  const utilizationChartData = daysUtilizationData.map(day => ({
    date: day.date,
    label: day.displayLabel,
    utilization: day.utilizationRate,
    sessions: day.totalSessions,
    energy: day.totalEnergy
  }))

  // Calculate utilization rate using the provided formula
  const calculateUtilizationRate = (chargingTime, totalStalls, windowLength) => {
    // Time-based utilization: ∑(time EVSE is delivering power) / (N_simultaneous × window_length)
    return (chargingTime / (totalStalls * windowLength)) * 100
  }

  const handleDateClick = (date) => {
    setSelectedDate(date)
    setUtilizationView('hours')
  }

  const handleBackToDays = () => {
    setUtilizationView('days')
    setSelectedDate(null)
  }

  // Dashboard settings configuration
  const dashboardSettings = [
    {
      label: 'Auto Refresh',
      description: 'Automatically refresh dashboard data',
      type: 'toggle',
      value: settings.autoRefresh,
      onChange: (value) => setSettings(prev => ({ ...prev, autoRefresh: value }))
    },
    {
      label: 'Refresh Interval',
      description: 'How often to refresh data (seconds)',
      type: 'select',
      value: settings.refreshInterval,
      onChange: (value) => setSettings(prev => ({ ...prev, refreshInterval: parseInt(value) })),
      options: [
        { value: 15, label: '15 seconds' },
        { value: 30, label: '30 seconds' },
        { value: 60, label: '1 minute' },
        { value: 300, label: '5 minutes' }
      ]
    },
    {
      label: 'Show Detailed Metrics',
      description: 'Display additional performance metrics',
      type: 'toggle',
      value: settings.showDetailedMetrics,
      onChange: (value) => setSettings(prev => ({ ...prev, showDetailedMetrics: value }))
    },
    {
      label: 'Default Utilization View',
      description: 'Default view for utilization analysis',
      type: 'select',
      value: settings.defaultUtilizationView,
      onChange: (value) => setSettings(prev => ({ ...prev, defaultUtilizationView: value })),
      options: [
        { value: 'days', label: 'Daily View' },
        { value: 'hours', label: 'Hourly View' }
      ]
    },
    {
      label: 'Enable Notifications',
      description: 'Show system notifications and alerts',
      type: 'toggle',
      value: settings.enableNotifications,
      onChange: (value) => setSettings(prev => ({ ...prev, enableNotifications: value }))
    },
    // Top Row KPI Widgets
    {
      label: 'Active Sessions',
      description: 'Show active charging sessions widget',
      type: 'toggle',
      value: settings.showActiveSessions,
      onChange: (value) => setSettings(prev => ({ ...prev, showActiveSessions: value }))
    },
    {
      label: 'Peak Power',
      description: 'Show peak power widget',
      type: 'toggle',
      value: settings.showPeakPower,
      onChange: (value) => setSettings(prev => ({ ...prev, showPeakPower: value }))
    },
    {
      label: 'Average Power',
      description: 'Show average power widget',
      type: 'toggle',
      value: settings.showAvgPower,
      onChange: (value) => setSettings(prev => ({ ...prev, showAvgPower: value }))
    },
    {
      label: 'Revenue',
      description: 'Show revenue widget',
      type: 'toggle',
      value: settings.showRevenue,
      onChange: (value) => setSettings(prev => ({ ...prev, showRevenue: value }))
    },
    {
      label: 'Uptime',
      description: 'Show system uptime widget',
      type: 'toggle',
      value: settings.showUptime,
      onChange: (value) => setSettings(prev => ({ ...prev, showUptime: value }))
    },
    {
      label: 'Efficiency',
      description: 'Show efficiency widget',
      type: 'toggle',
      value: settings.showEfficiency,
      onChange: (value) => setSettings(prev => ({ ...prev, showEfficiency: value }))
    },
    {
      label: 'Connectors',
      description: 'Show connectors status widget',
      type: 'toggle',
      value: settings.showConnectors,
      onChange: (value) => setSettings(prev => ({ ...prev, showConnectors: value }))
    },
    {
      label: 'kWh Sold',
      description: 'Show total energy sold widget',
      type: 'toggle',
      value: settings.showKwhSold,
      onChange: (value) => setSettings(prev => ({ ...prev, showKwhSold: value }))
    },
    {
      label: 'Total Sessions',
      description: 'Show total charging sessions widget',
      type: 'toggle',
      value: settings.showTotalSessions,
      onChange: (value) => setSettings(prev => ({ ...prev, showTotalSessions: value }))
    },
    // Large Widgets
    {
      label: 'Charge Power Chart',
      description: 'Show power consumption chart',
      type: 'toggle',
      value: settings.showChargePowerChart,
      onChange: (value) => setSettings(prev => ({ ...prev, showChargePowerChart: value }))
    },
    {
      label: 'Utilization Analysis',
      description: 'Show utilization analysis widget',
      type: 'toggle',
      value: settings.showUtilizationAnalysis,
      onChange: (value) => setSettings(prev => ({ ...prev, showUtilizationAnalysis: value }))
    },
    {
      label: 'Revenue Chart',
      description: 'Show revenue chart widget',
      type: 'toggle',
      value: settings.showRevenueChart,
      onChange: (value) => setSettings(prev => ({ ...prev, showRevenueChart: value }))
    },
    {
      label: 'Connector Status',
      description: 'Show connector status grid',
      type: 'toggle',
      value: settings.showConnectorStatus,
      onChange: (value) => setSettings(prev => ({ ...prev, showConnectorStatus: value }))
    },
    {
      label: 'System Health',
      description: 'Show system health widget',
      type: 'toggle',
      value: settings.showSystemHealth,
      onChange: (value) => setSettings(prev => ({ ...prev, showSystemHealth: value }))
    },
    {
      label: 'Leaderboard',
      description: 'Show site leaderboard widget',
      type: 'toggle',
      value: settings.showLeaderboard,
      onChange: (value) => setSettings(prev => ({ ...prev, showLeaderboard: value }))
    },
  ]

  const getUtilizationColor = (rate) => {
    if (rate >= 80) return 'text-green-600 bg-green-100'
    if (rate >= 60) return 'text-yellow-600 bg-yellow-100'
    if (rate >= 40) return 'text-orange-600 bg-orange-100'
    return 'text-red-600 bg-red-100'
  }

  const getUtilizationColorDark = (rate) => {
    if (rate >= 80) return 'text-green-400 bg-green-900/30'
    if (rate >= 60) return 'text-yellow-400 bg-yellow-900/30'
    if (rate >= 40) return 'text-orange-400 bg-orange-900/30'
    return 'text-red-400 bg-red-900/30'
  }

  // Create power series from real session data
  const powerSeries = useMemo(() => {
    if (!historicalSessions || historicalSessions.length === 0) {
      // Return empty data for production
      return []
    }
    
    // Create hourly power consumption from session data
    const hourlyPower = {}
    
    historicalSessions.forEach(session => {
      if (session.powerTimeline && session.powerTimeline.length > 0) {
        const startTime = new Date(session.startTime)
        const startHour = startTime.getHours()
        
        session.powerTimeline.forEach((powerPoint, index) => {
          const hour = (startHour + index) % 24
          const hourKey = `${hour.toString().padStart(2, '0')}:00`
          
          if (!hourlyPower[hourKey]) {
            hourlyPower[hourKey] = { totalPower: 0, count: 0 }
          }
          hourlyPower[hourKey].totalPower += powerPoint.power || 0
          hourlyPower[hourKey].count += 1
        })
      }
    })
    
    // Convert to array format and calculate averages
    return Object.entries(hourlyPower).map(([time, data]) => ({
      time,
      power: data.count > 0 ? data.totalPower / data.count : 0
    })).sort((a, b) => a.time.localeCompare(b.time))
  }, [historicalSessions, power])
  const utilizationSeries = useMemo(() => utilization.map(u => ({ time: u.time, percent: u.percent })), [utilization])
  // Time-based pricing periods (SEK/kWh exkl. moms)
  const tariffPeriods = [
    { label: 'Natt', start: '00:00', end: '06:00', priceExVat: 2.15 }, // ~2.69 inkl. moms
    { label: 'Dag', start: '06:00', end: '17:00', priceExVat: 3.28 },  // ~4.10 inkl. moms  
    { label: 'Peak', start: '17:00', end: '22:00', priceExVat: 4.16 }, // ~5.20 inkl. moms
    { label: 'Kväll', start: '22:00', end: '24:00', priceExVat: 2.85 } // ~3.56 inkl. moms
  ]

  // Helper function to calculate session revenue across time periods
  const calculateSessionRevenue = (session, kwhTotal, tariffPeriods, vatRate) => {
    const startTime = new Date(session.startTime)
    const stopTime = new Date(session.stopTime || session.endTime)
    const sessionDuration = stopTime - startTime
    const periodBreakdown = {}
    let totalRevenueExVat = 0
    
    // For simplicity, distribute kWh proportionally across tariff periods
    // In a real system, you'd use actual meter readings at period boundaries
    tariffPeriods.forEach(tariff => {
      const [startHour, startMin] = tariff.start.split(':').map(Number)
      const [endHour, endMin] = tariff.end.split(':').map(Number)
      const periodStart = new Date(startTime)
      periodStart.setHours(startHour, startMin, 0, 0)
      const periodEnd = new Date(startTime)
      periodEnd.setHours(endHour, endMin, 0, 0)
      
      // Calculate overlap between session and tariff period
      const overlapStart = new Date(Math.max(startTime.getTime(), periodStart.getTime()))
      const overlapEnd = new Date(Math.min(stopTime.getTime(), periodEnd.getTime()))
      
      if (overlapStart < overlapEnd) {
        const overlapDuration = overlapEnd - overlapStart
        const overlapRatio = overlapDuration / sessionDuration
        const kwhInPeriod = kwhTotal * overlapRatio
        const revenueExVat = kwhInPeriod * tariff.priceExVat
        
        periodBreakdown[tariff.label] = {
          kwh: kwhInPeriod,
          revenue: revenueExVat * (1 + vatRate) // incl. VAT
        }
        
        totalRevenueExVat += revenueExVat
      }
    })
    
    return {
      totalExVat: totalRevenueExVat,
      totalInclVat: totalRevenueExVat * (1 + vatRate),
      periodBreakdown
    }
  }

  // Use real session data from API

  // Calculate revenue based on actual historical sessions
  const revenueSeries = useMemo(() => {
    console.log('=== REVENUE CALCULATION START ===')
    console.log('Historical sessions available:', historicalSessions?.length || 0)
    console.log('Has real data:', hasRealData)
    
    const vatRate = 0.25 // 25% VAT in Sweden
    
    // Create array of last 30 days
    const last30Days = []
    const today = new Date()
    for (let i = 29; i >= 0; i--) {
      const date = new Date(today)
      date.setDate(date.getDate() - i)
      const dateKey = date.toISOString().split('T')[0] // YYYY-MM-DD
      last30Days.push({
        date: dateKey,
        totalRevenue: 0,
        totalKwh: 0,
        sessions: 0,
        periodBreakdown: {}
      })
    }
    
    console.log('Created 30-day structure:', last30Days.length, 'days')
    console.log('Date range:', last30Days[0]?.date, 'to', last30Days[last30Days.length - 1]?.date)
    
    // Group sessions by date and calculate daily revenue
    const dailyRevenue = {}
    
    console.log('Processing historical sessions:', historicalSessions?.length || 0)
    
    // Use real data only
    let sessionsToProcess = historicalSessions?.length > 0 ? historicalSessions : []
    
    if (sessionsToProcess.length === 0) {
      console.log('No historical sessions available')
    }
    
    if (sessionsToProcess && sessionsToProcess.length > 0) {
      console.log('Processing sessions:', sessionsToProcess.length)
      sessionsToProcess.forEach((session, index) => {
        if (!session.startTime || (!session.stopTime && !session.endTime)) {
          console.log(`Session ${index}: Missing start/stop time`, session)
          return
        }
        
        const startDate = new Date(session.startTime)
        const dateKey = startDate.toISOString().split('T')[0] // YYYY-MM-DD
        
        console.log(`Session ${index}: Date ${dateKey}, MeterStart: ${session.meterStart}, MeterStop: ${session.meterStop}`)
        console.log(`Session ${index}: Start time: ${session.startTime}, Stop time: ${session.stopTime || session.endTime}`)
        
        if (!dailyRevenue[dateKey]) {
          dailyRevenue[dateKey] = {
            date: dateKey,
            totalRevenue: 0,
            totalKwh: 0,
            sessions: 0,
            periodBreakdown: {}
          }
        }
        
        // Use currentMeterValue from session data (energy consumed in kWh)
        const kwhTotal = session.currentMeterValue || 0
        
        console.log(`Session ${index}: kWh calculated: ${kwhTotal}`)
        
        if (kwhTotal <= 0) {
          console.log(`Session ${index}: Skipping - no energy consumed`)
          return
        }
        
        // Calculate revenue based on session time periods
        const sessionRevenue = calculateSessionRevenue(session, kwhTotal, tariffPeriods, vatRate)
        
        console.log(`Session ${index}: Revenue calculated: SEK ${sessionRevenue.totalInclVat.toFixed(2)}`)
        
        dailyRevenue[dateKey].totalRevenue += sessionRevenue.totalInclVat
        dailyRevenue[dateKey].totalKwh += kwhTotal
        dailyRevenue[dateKey].sessions += 1
        
        // Add to period breakdown
        Object.entries(sessionRevenue.periodBreakdown).forEach(([period, data]) => {
          if (!dailyRevenue[dateKey].periodBreakdown[period]) {
            dailyRevenue[dateKey].periodBreakdown[period] = { revenue: 0, kwh: 0 }
          }
          dailyRevenue[dateKey].periodBreakdown[period].revenue += data.revenue
          dailyRevenue[dateKey].periodBreakdown[period].kwh += data.kwh
        })
      })
    }
    
    // Merge session data with 30-day structure
    console.log('Daily revenue keys:', Object.keys(dailyRevenue))
    const revenueData = last30Days.map(day => {
      const sessionData = dailyRevenue[day.date] || {
        totalRevenue: 0,
        totalKwh: 0,
        sessions: 0,
        periodBreakdown: {}
      }
      
      if (sessionData.totalRevenue > 0) {
        console.log(`Merging data for ${day.date}: SEK ${sessionData.totalRevenue.toFixed(2)}`)
      }
      
      return {
        date: day.date,
        totalRevenue: sessionData.totalRevenue,
        totalKwh: sessionData.totalKwh,
        sessions: sessionData.sessions,
        periodBreakdown: sessionData.periodBreakdown
      }
    })
    
    // Debug: Show days with revenue
    const daysWithRevenue = revenueData.filter(day => day.totalRevenue > 0)
    console.log('Days with revenue:', daysWithRevenue.length)
    daysWithRevenue.forEach(day => {
      console.log(`${day.date}: SEK ${day.totalRevenue.toFixed(2)}, ${day.sessions} sessions, ${day.totalKwh.toFixed(1)} kWh`)
    })
    
    // Calculate cumulative revenue
    let cumulativeRevenue = 0
    const result = revenueData.map(day => {
      cumulativeRevenue += day.totalRevenue
      return {
        date: day.date,
        revenue: +cumulativeRevenue.toFixed(2), // Keep full revenue amount
        dailyRevenue: +day.totalRevenue.toFixed(2),
        totalKwh: day.totalKwh,
        sessions: day.sessions,
        periodBreakdown: day.periodBreakdown
      }
    })
    
    // Debug logging
    console.log('=== REVENUE CALCULATION COMPLETE ===')
    console.log('Revenue series data points:', result.length)
    console.log('Date range:', result[0]?.date, 'to', result[result.length - 1]?.date)
    console.log('Days with sessions:', result.filter(day => day.sessions > 0).length)
    console.log('Total sessions:', result.reduce((sum, day) => sum + day.sessions, 0))
    console.log('Total revenue (SEK):', result[result.length - 1]?.revenue || 0)
    
    // Return empty data if no real data available
    if (result.length === 0 || result.every(day => day.totalRevenue === 0)) {
      console.log('No real data available, returning empty dataset')
      return []
    }
    
    return result
  }, [historicalSessions, hasRealData])

  // Calculate revenue statistics
  const revenueStats = useMemo(() => {
    if (revenueSeries.length === 0) return { totalRevenue: 0, totalKwh: 0, avgPricePerKwh: 0, periodBreakdown: {}, totalSessions: 0 }
    
    const latest = revenueSeries[revenueSeries.length - 1]
    const totalRevenue = latest.revenue // Use revenue directly (no conversion needed)
    
    // Calculate total kWh and sessions
    const totalKwh = revenueSeries.reduce((sum, r) => sum + (r.totalKwh || 0), 0)
    const totalSessions = revenueSeries.reduce((sum, r) => sum + (r.sessions || 0), 0)
    const avgPricePerKwh = totalKwh > 0 ? (totalRevenue / totalKwh).toFixed(2) : 0
    
    // Period breakdown - aggregate across all days
    const periodBreakdown = {}
    revenueSeries.forEach(day => {
      Object.entries(day.periodBreakdown || {}).forEach(([period, data]) => {
        if (!periodBreakdown[period]) {
          periodBreakdown[period] = { revenue: 0, kwh: 0 }
        }
        periodBreakdown[period].revenue += data.revenue
        periodBreakdown[period].kwh += data.kwh
      })
    })
    
    return {
      totalRevenue: +totalRevenue.toFixed(2), // Use revenue directly
      totalKwh: +totalKwh.toFixed(1),
      avgPricePerKwh: +avgPricePerKwh,
      totalSessions,
      periodBreakdown
    }
  }, [revenueSeries])

  const cards = useMemo(() => {
    const allCards = [
    {
      label: 'Active Sessions',
      value: kpis.find(k => k.label.toLowerCase().includes('active'))?.value || activeConnectors,
      icon: <FiBatteryCharging className='h-5 w-5'/>,
        gradient: 'from-fuchsia-500 to-pink-500',
        settingKey: 'showActiveSessions'
    },
    {
      label: 'Current Power',
      value: `${getKpiValue('Current Power').toFixed(1)} kW`,
      icon: <FiZap className='h-5 w-5'/>,
        gradient: 'from-blue-500 to-cyan-500',
        settingKey: 'showCurrentPower'
    },
    {
      label: 'Peak Power',
      value: `${peakPower.toFixed(0)} kW`,
      icon: <FiZap className='h-5 w-5'/>,
        gradient: 'from-indigo-500 to-blue-500',
        settingKey: 'showPeakPower'
    },
    {
      label: 'Avg Power',
      value: `${avgPower.toFixed(1)} kW`,
      icon: <FiActivity className='h-5 w-5'/>,
        gradient: 'from-emerald-500 to-teal-500',
        settingKey: 'showAvgPower'
    },
    {
      label: 'Revenue',
        value: `SEK ${revenueStats.totalRevenue.toLocaleString()}`,
      icon: <FiDollarSign className='h-5 w-5'/>,
        gradient: 'from-amber-500 to-orange-500',
        settingKey: 'showRevenue'
    },
    {
      label: 'Uptime',
      value: kpis.find(k => k.label.toLowerCase().includes('uptime'))?.value || '99.8%',
      icon: <FiWifi className='h-5 w-5'/>,
        gradient: 'from-cyan-500 to-sky-500',
        settingKey: 'showUptime'
    },
    {
      label: 'Efficiency',
      value: kpis.find(k => k.label.toLowerCase().includes('efficiency'))?.value || '94.2%',
      icon: <FiCpu className='h-5 w-5'/>,
        gradient: 'from-violet-500 to-purple-500',
        settingKey: 'showEfficiency'
    },
    {
      label: 'Connectors',
      value: `${activeConnectors}/${connectorStatus.length}`,
      icon: <FiTrendingUp className='h-5 w-5'/>,
        gradient: 'from-rose-500 to-red-500',
        settingKey: 'showConnectors'
      },
      {
        label: 'kWh Sold',
        value: `${revenueStats.totalKwh} kWh`,
        icon: <FiBattery className='h-5 w-5'/>,
        gradient: 'from-teal-500 to-cyan-500',
        settingKey: 'showKwhSold'
      },
      {
        label: 'Total Sessions',
        value: revenueStats.totalSessions,
        icon: <FiBatteryCharging className='h-5 w-5'/>,
        gradient: 'from-purple-500 to-indigo-500',
        settingKey: 'showTotalSessions'
      }
    ]
    
    // Filter cards based on settings
    return allCards.filter(card => settings[card.settingKey])
  }, [kpis, activeConnectors, connectorStatus.length, avgPower, peakPower, revenueSeries, settings])

  return (
    <div className={`min-h-screen p-6 transition-colors ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>
      {/* Export Buttons and Settings */}
      <div className="flex justify-end mb-4 gap-2">
        <SettingsButton 
          settings={dashboardSettings}
          hasAccess={hasPermission('dashboardSettings')}
          className="border border-slate-200 dark:border-slate-700 rounded-lg"
        />
        <button
          onClick={exportToCSV}
          className={`px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 ${
            isDark
              ? 'bg-slate-700 text-slate-300 hover:bg-slate-600 hover:text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
          }`}
          title="Export data to CSV"
        >
          <FiDownload className="w-4 h-4" />
          <span>CSV</span>
        </button>
        <button
          onClick={exportToPDF}
          className={`px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 ${
            isDark
              ? 'bg-slate-700 text-slate-300 hover:bg-slate-600 hover:text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
          }`}
          title="Export to PDF"
        >
          <FiDownload className="w-4 h-4" />
          <span>PDF</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className='grid grid-cols-2 md:grid-cols-3 lg:grid-cols-8 gap-4 mb-6'>
        {cards.map((card, idx) => (
          <div key={idx} className={`rounded-2xl p-4 shadow-sm relative overflow-hidden border transition-colors ${
            isDark 
              ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-750' 
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}>
            <div className={`absolute right-3 top-3 transition-colors ${
              isDark ? 'text-slate-400' : 'text-slate-600'
            }`}>
              {card.icon}
            </div>
            <div className={`text-xs/5 transition-colors ${
              isDark ? 'text-slate-400' : 'text-slate-600'
            }`}>{card.label}</div>
            <div className={`text-2xl font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}>{card.value}</div>
          </div>
        ))}
      </div>


      {/* Charts Row */}
      <div className='grid grid-cols-1 xl:grid-cols-3 gap-6'>
        {settings.showChargePowerChart && (
          <div className={`rounded-2xl p-6 shadow-sm border transition-colors h-[400px] flex flex-col ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            <div className={`mb-4 font-medium flex items-center justify-between transition-colors h-8 ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>
              <div className="flex items-center gap-2">
                <FiZap className='text-indigo-500'/> 
                Charge Power
              </div>
            </div>
            
            <div className="space-y-4 flex-1 flex flex-col">
              {/* Header */}
              <div className={`text-sm font-medium transition-colors h-6 flex items-center ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>
                Power Consumption (Last 24 Hours)
              </div>
              
              {/* Chart */}
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width='100%' height='100%'>
                <AreaChart data={powerSeries} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                    <defs>
                      <linearGradient id='powerGradient' x1='0' y1='0' x2='0' y2='1'>
                        <stop offset='0%' stopColor='#6366F1' stopOpacity={0.9} />
                        <stop offset='100%' stopColor='#6366F1' stopOpacity={0.1} />
                      </linearGradient>
                    </defs>
                  <CartesianGrid strokeDasharray='3 3' stroke={isDark ? '#475569' : '#E5E7EB'} />
                  <XAxis 
                    dataKey='time' 
                    stroke={isDark ? '#94A3B8' : '#6B7280'} 
                    tick={{ fontSize: 9 }}
                    angle={-45}
                    textAnchor='end'
                    height={60}
                  />
                  <YAxis 
                    stroke={isDark ? '#94A3B8' : '#6B7280'} 
                    tick={{ fontSize: 10 }} 
                    label={{ value: 'kW', angle: -90, position: 'insideLeft' }}
                  />
                  <Tooltip 
                    formatter={(v) => [`${v} kW`, 'Power']}
                    contentStyle={{
                      backgroundColor: isDark ? '#1E293B' : 'white',
                      border: isDark ? '1px solid #475569' : '1px solid #E5E7EB',
                      borderRadius: '8px',
                      color: isDark ? '#F1F5F9' : '#1F2937'
                    }}
                  />
                  <Area 
                    type='monotone' 
                    dataKey='power' 
                    stroke='#6366F1' 
                    fill='url(#powerGradient)' 
                    strokeWidth={2} 
                  />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            
            {/* Summary Stats */}
            <div className={`grid grid-cols-3 gap-4 pt-4 border-t transition-colors ${
              isDark ? 'border-slate-600' : 'border-gray-200'
            }`}>
              <div className="text-center">
                <div className={`text-lg font-bold transition-colors ${
                  isDark ? 'text-blue-400' : 'text-blue-600'
                }`}>
                  {avgPower.toFixed(1)} kW
                </div>
                <div className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  Average Power
                </div>
              </div>
              <div className="text-center">
                <div className={`text-lg font-bold transition-colors ${
                  isDark ? 'text-green-400' : 'text-green-600'
                }`}>
                  {peakPower.toFixed(0)} kW
                </div>
                <div className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  Peak Power
                </div>
              </div>
              <div className="text-center">
                <div className={`text-lg font-bold transition-colors ${
                  isDark ? 'text-orange-400' : 'text-orange-600'
                }`}>
                  {historicalSessions.reduce((sum, session) => sum + (session.currentMeterValue || 0), 0).toFixed(1)} kWh
                </div>
                <div className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  Total Energy
                </div>
              </div>
            </div>
            </div>
          </div>
        )}

        {settings.showUtilizationAnalysis && (
          <div key={dataKey} className={`rounded-2xl p-6 shadow-sm border transition-colors h-[400px] flex flex-col ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className={`mb-4 font-medium flex items-center justify-between transition-colors h-8 ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>
            <div className="flex items-center gap-2">
              <FiActivity className='text-emerald-500'/> 
              Utilization Analysis
            </div>
            {utilizationView === 'hours' && (
              <button
                onClick={handleBackToDays}
                className={`flex items-center gap-1 px-3 py-1 rounded-lg text-sm transition-colors ${
                  isDark 
                    ? 'bg-slate-700 hover:bg-slate-600 text-slate-300' 
                    : 'bg-slate-100 hover:bg-slate-200 text-gray-700'
                }`}
              >
                <FiChevronLeft className="w-3 h-3" />
                Back to Chart
              </button>
            )}
          </div>
          
          
          <div className="space-y-4 flex-1 flex flex-col">
            {/* Header */}
            <div className={`text-sm font-medium transition-colors h-6 flex items-center ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>
              {utilizationView === 'days' 
                ? 'Daily Utilization (Last 30 Days)'
                : 'Hourly Breakdown'
              }
            </div>
            
           {/* Chart */}
           <div className="flex-1 min-h-0">
            <ResponsiveContainer width='100%' height='100%'>
               <BarChart 
                 data={utilizationView === 'days' 
                   ? utilizationChartData
                   : hoursUtilizationData.map(hour => ({
                       hour: hour.hour,
                       utilization: hour.utilizationRate,
                       activeStalls: hour.activeStalls,
                       totalStalls: hour.totalStalls,
                       sessions: hour.sessions
                     }))
                 }
                 margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
                 onClick={utilizationView === 'days' ? (data) => {
                   if (data && data.activePayload && data.activePayload[0] && data.activePayload[0].payload) {
                     const clickedData = data.activePayload[0].payload
                     if (clickedData && clickedData.date) {
                       handleDateClick(clickedData.date)
                     }
                   }
                 } : undefined}
               >
                  <CartesianGrid strokeDasharray='3 3' stroke={isDark ? '#475569' : '#E5E7EB'} />
                  <XAxis 
                    dataKey={utilizationView === 'days' ? 'label' : 'hour'}
                    stroke={isDark ? '#94A3B8' : '#6B7280'} 
                    tick={{ fontSize: 9 }}
                    angle={-45}
                    textAnchor='end'
                    height={60}
                  />
                 <YAxis 
                   stroke={isDark ? '#94A3B8' : '#6B7280'} 
                   tick={{ fontSize: 10 }} 
                   label={{ value: '%', angle: -90, position: 'insideLeft' }}
                   domain={[0, 100]}
                 />
                  <Tooltip 
                    formatter={(value, name) => [`${value}%`, 'Utilization']}
                    labelFormatter={(label, payload) => {
                      if (payload && payload[0]) {
                        const data = payload[0].payload
                        if (utilizationView === 'days') {
                          return `${data.label} - ${data.sessions} sessions, ${data.energy} kWh`
                        } else {
                          return `${data.hour} - ${data.activeStalls}/${data.totalStalls} stalls, ${data.sessions} sessions`
                        }
                      }
                      return label
                    }}
                    contentStyle={{
                      backgroundColor: isDark ? '#1E293B' : 'white',
                      border: isDark ? '1px solid #475569' : '1px solid #E5E7EB',
                      borderRadius: '8px',
                      color: isDark ? '#F1F5F9' : '#1F2937'
                    }}
                  />
                 <Bar 
                   dataKey='utilization' 
                   fill='#10B981' 
                   radius={[2, 2, 0, 0]}
                   style={{ cursor: utilizationView === 'days' ? 'pointer' : 'default' }}
                 />
              </BarChart>
            </ResponsiveContainer>
          </div>
            
            {/* Summary Stats */}
            <div className={`grid grid-cols-3 gap-4 pt-4 border-t transition-colors ${
              isDark ? 'border-slate-600' : 'border-gray-200'
            }`}>
              <div className="text-center">
                <div className={`text-lg font-bold transition-colors ${
                  isDark ? 'text-blue-400' : 'text-blue-600'
                }`}>
                  {utilizationView === 'days' 
                    ? Math.round(daysUtilizationData.reduce((sum, day) => sum + day.utilizationRate, 0) / daysUtilizationData.length * 10) / 10
                    : Math.round(hoursUtilizationData.reduce((sum, hour) => sum + hour.utilizationRate, 0) / hoursUtilizationData.length * 10) / 10
                  }%
        </div>
                <div className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  {utilizationView === 'days' ? 'Avg Utilization (30 days)' : 'Avg Utilization'}
                </div>
              </div>
              <div className="text-center">
                <div className={`text-lg font-bold transition-colors ${
                  isDark ? 'text-green-400' : 'text-green-600'
                }`}>
                  {utilizationView === 'days' 
                    ? Math.max(...daysUtilizationData.map(day => day.utilizationRate))
                    : Math.max(...hoursUtilizationData.map(hour => hour.utilizationRate))
                  }%
                </div>
                <div className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  Peak Utilization
                </div>
              </div>
              <div className="text-center">
                <div className={`text-lg font-bold transition-colors ${
                  isDark ? 'text-orange-400' : 'text-orange-600'
                }`}>
                  {utilizationView === 'days' 
                    ? daysUtilizationData.reduce((sum, day) => sum + day.totalSessions, 0)
                    : selectedDate ? daysUtilizationData.find(day => day.date === selectedDate)?.totalSessions || 0 : 0
                  }
                </div>
                <div className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  {utilizationView === 'days' ? 'Total Sessions (30 days)' : 'Total Sessions'}
                </div>
              </div>
            </div>
          </div>
        </div>
        )}

        {settings.showRevenueChart && (
          <div className={`rounded-2xl p-6 shadow-sm border transition-colors h-[400px] flex flex-col ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            <div className={`mb-4 font-medium flex items-center justify-between transition-colors h-8 ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>
              <div className="flex items-center gap-2">
                <FiDollarSign className='text-amber-500'/>
                Revenue (Last 30 Days)
            </div>
            </div>
            
            <div className="space-y-4 flex-1 flex flex-col">
              {/* Header */}
              <div className={`text-sm font-medium transition-colors h-6 flex items-center ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>
                Revenue (Last 30 Days)
              </div>
              
            {/* Chart */}
            <div className="flex-1 min-h-0">
              {sessionsLoading ? (
                <div className="flex items-center justify-center h-full" />
              ) : (
            <ResponsiveContainer width='100%' height='100%'>
                <LineChart data={revenueSeries} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray='3 3' stroke={isDark ? '#475569' : '#E5E7EB'} />
                  <XAxis 
                    dataKey='date' 
                      stroke={isDark ? '#94A3B8' : '#6B7280'} 
                      tick={{ fontSize: 9 }}
                    tickFormatter={(value) => {
                      const date = new Date(value)
                      return `${date.getDate()}/${date.getMonth() + 1}`
                    }}
                      interval={2}
                      angle={-45}
                      textAnchor='end'
                      height={60}
                    />
                    <YAxis 
                      stroke={isDark ? '#94A3B8' : '#6B7280'} 
                      tick={{ fontSize: 10 }} 
                      label={{ value: 'SEK', angle: -90, position: 'insideLeft' }}
                    />
                  <Tooltip 
                    formatter={(value, name) => {
                        if (name === 'revenue') return [`SEK ${value.toLocaleString()}`, 'Cumulative Revenue']
                        if (name === 'dailyRevenue') return [`SEK ${value.toLocaleString()}`, 'Daily Revenue']
                      return [value, name]
                    }}
                    labelFormatter={(label) => {
                      const date = new Date(label)
                      return `Date: ${date.toLocaleDateString('sv-SE')}`
                    }}
                      contentStyle={{
                        backgroundColor: isDark ? '#1E293B' : 'white',
                        border: isDark ? '1px solid #475569' : '1px solid #E5E7EB',
                        borderRadius: '8px',
                        color: isDark ? '#F1F5F9' : '#1F2937'
                      }}
                    />
                    <Line 
                      type='monotone' 
                      dataKey='revenue' 
                      name='Cumulative Revenue' 
                      stroke='#F59E0B' 
                      strokeWidth={2} 
                      dot={false} 
                    />
              </LineChart>
            </ResponsiveContainer>
              )}
            </div>
            
            {/* Summary Stats */}
            <div className={`grid grid-cols-3 gap-4 pt-4 border-t transition-colors ${
              isDark ? 'border-slate-600' : 'border-gray-200'
            }`}>
              <div className="text-center">
                <div className={`text-lg font-bold transition-colors ${
                  isDark ? 'text-blue-400' : 'text-blue-600'
                }`}>
                  SEK {revenueStats.totalRevenue.toLocaleString()}
                </div>
                <div className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  Total Revenue
                </div>
              </div>
              <div className="text-center">
                <div className={`text-lg font-bold transition-colors ${
                  isDark ? 'text-green-400' : 'text-green-600'
                }`}>
                  {revenueStats.totalKwh} kWh
                </div>
                <div className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  Energy Sold
                </div>
              </div>
              <div className="text-center">
                <div className={`text-lg font-bold transition-colors ${
                  isDark ? 'text-orange-400' : 'text-orange-600'
                }`}>
                  {revenueStats.totalSessions}
                </div>
                <div className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  Total Sessions
                </div>
              </div>
            </div>
          </div>
        </div>
        )}
      </div>

      {/* Status Widgets */}
      <div className='grid grid-cols-1 xl:grid-cols-3 gap-6'>
        {settings.showConnectorStatus && (
          <div className={`rounded-2xl p-6 shadow-sm border transition-colors h-[400px] flex flex-col ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            <div className={`mb-4 font-medium flex items-center justify-between transition-colors h-8 ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>
              <div className="flex items-center gap-2">
                <FiBatteryCharging className='text-emerald-500'/>
                Connector Status ({connectorStatus.length})
              </div>
            </div>
            <div className='grid grid-cols-4 gap-3'>
            {connectorStatus.map((c, idx) => (
              <div key={idx} className={`rounded-xl px-3 py-3 text-center text-sm border transition-colors ${
                c.status === 'charging' 
                  ? isDark 
                    ? 'bg-indigo-900/50 text-indigo-300 border-indigo-700' 
                    : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : isDark
                    ? 'bg-emerald-900/50 text-emerald-300 border-emerald-700'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}>
                <div className='font-semibold'>#{c.connectorId}</div>
                <div className='opacity-80 capitalize'>{c.status}</div>
              </div>
            ))}
          </div>
        </div>
        )}


        {settings.showSystemHealth && (
          <div className={`rounded-2xl p-6 shadow-sm border transition-colors h-[400px] flex flex-col ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            <div className={`mb-4 font-medium flex items-center justify-between transition-colors h-8 ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>
              <div className="flex items-center gap-2">
                <FiCpu className='text-blue-500'/>
                System Health
              </div>
            </div>
            <div className='grid grid-cols-2 gap-3 text-sm'>
            <div 
              className={`border rounded-xl p-3 transition-colors cursor-pointer hover:opacity-80 ${
                isDark 
                  ? 'bg-sky-900/50 text-sky-300 border-sky-700' 
                  : 'bg-sky-50 text-sky-700 border-sky-200'
              }`}
              onClick={() => {
                fetchNetworkData()
                setShowNetworkModal(true)
              }}
            >
              <div className='text-xs opacity-80'>Network</div>
              <div className='text-lg font-semibold'>OK</div>
            </div>
            <div className={`border rounded-xl p-3 transition-colors ${
              isDark 
                ? 'bg-rose-900/50 text-rose-300 border-rose-700' 
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}>
              <div className='text-xs opacity-80'>Alerts</div>
              <div className='text-lg font-semibold'>0</div>
            </div>
          </div>
        </div>
        )}

        {settings.showLeaderboard && (
          <div className={`rounded-2xl p-6 shadow-sm border transition-colors h-[400px] flex flex-col ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            <div className={`mb-4 font-medium flex items-center justify-between transition-colors h-8 ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>
              <div className="flex items-center gap-2">
                <FiTrendingUp className='text-purple-500'/>
                Leaderboard
              </div>
            </div>
            <div className='space-y-2 text-sm'>
            <div className='flex items-center justify-between'>
              <div className={`flex items-center gap-2 transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}><span className='h-2 w-2 rounded-full bg-green-400'></span> Production Site</div>
              <div className={`font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>#1</div>
            </div>
            <div className='flex items-center justify-between'>
              <div className={`flex items-center gap-2 transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}><span className='h-2 w-2 rounded-full bg-indigo-400'></span> North Hub</div>
              <div className={`font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>#2</div>
            </div>
            <div className='flex items-center justify-between'>
              <div className={`flex items-center gap-2 transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}><span className='h-2 w-2 rounded-full bg-emerald-400'></span> Airport</div>
              <div className={`font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>#3</div>
            </div>
          </div>
        </div>
        )}
      </div>

      {/* Network Diagnostics Modal */}
      {showNetworkModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className={`rounded-2xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          } border`}>
            <div className={`p-6 border-b ${
              isDark ? 'border-slate-700' : 'border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FiWifi className="text-blue-500 text-xl" />
                  <h2 className={`text-xl font-semibold ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>
                    Network Diagnostics
                  </h2>
                </div>
                <button
                  onClick={() => setShowNetworkModal(false)}
                  className={`p-2 rounded-lg transition-colors ${
                    isDark 
                      ? 'hover:bg-slate-700 text-slate-400 hover:text-white' 
                      : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FiChevronLeft className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <div className="p-6">
              {networkData ? (
                <div className="space-y-6">
                  {/* Connection Status */}
                  <div className={`rounded-xl p-4 ${
                    isDark ? 'bg-slate-700' : 'bg-slate-50'
                  }`}>
                    <h3 className={`font-semibold mb-3 ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>Connection Status</h3>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Status:</span>
                        <span className={`ml-2 font-medium ${
                          networkData.connection.status === 'Connected' 
                            ? 'text-green-500' 
                            : 'text-red-500'
                        }`}>
                          {networkData.connection.status}
                        </span>
                      </div>
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Protocol:</span>
                        <span className={`ml-2 ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{networkData.connection.protocol}</span>
                      </div>
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Port:</span>
                        <span className={`ml-2 ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{networkData.connection.port}</span>
                      </div>
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Latency:</span>
                        <span className={`ml-2 ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{networkData.connection.latency}ms</span>
                      </div>
                    </div>
                  </div>

                  {/* SIM Card Info */}
                  <div className={`rounded-xl p-4 ${
                    isDark ? 'bg-slate-700' : 'bg-slate-50'
                  }`}>
                    <h3 className={`font-semibold mb-3 ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>SIM Card Information</h3>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Operator:</span>
                        <span className={`ml-2 ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{networkData.simCard.operator}</span>
                      </div>
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Network Type:</span>
                        <span className={`ml-2 ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{networkData.simCard.networkType}</span>
                      </div>
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Signal Strength:</span>
                        <span className={`ml-2 font-medium ${
                          networkData.simCard.signalStrength > 80 
                            ? 'text-green-500' 
                            : networkData.simCard.signalStrength > 60 
                            ? 'text-yellow-500' 
                            : 'text-red-500'
                        }`}>
                          {networkData.simCard.signalStrength}%
                        </span>
                      </div>
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Data Usage:</span>
                        <span className={`ml-2 ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>
                          {networkData.simCard.dataUsage.current}MB / {networkData.simCard.dataUsage.limit}MB
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Data Transmission */}
                  <div className={`rounded-xl p-4 ${
                    isDark ? 'bg-slate-700' : 'bg-slate-50'
                  }`}>
                    <h3 className={`font-semibold mb-3 ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>Data Transmission</h3>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Bytes Received:</span>
                        <span className={`ml-2 ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>
                          {(networkData.dataTransmission.bytesReceived / 1024 / 1024).toFixed(2)} MB
                        </span>
                      </div>
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Bytes Sent:</span>
                        <span className={`ml-2 ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>
                          {(networkData.dataTransmission.bytesSent / 1024 / 1024).toFixed(2)} MB
                        </span>
                      </div>
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Packets Received:</span>
                        <span className={`ml-2 ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{networkData.dataTransmission.packetsReceived.toLocaleString()}</span>
                      </div>
                      <div>
                        <span className={`opacity-70 ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>Errors:</span>
                        <span className={`ml-2 font-medium ${
                          networkData.dataTransmission.errors === 0 
                            ? 'text-green-500' 
                            : 'text-red-500'
                        }`}>
                          {networkData.dataTransmission.errors}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center py-8">
                  <div className={`text-center ${
                    isDark ? 'text-slate-400' : 'text-gray-500'
                  }`}>
                    <FiWifi className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p></p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
