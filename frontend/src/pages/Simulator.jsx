import React, { useState, useEffect, useMemo } from 'react'
import { IoPlay, IoPause, IoSquare, IoSettings, IoRefresh, IoTime, IoStatsChart, IoCalendar, IoFlash, IoBatteryHalf, IoCheckmarkCircle, IoAlertCircle, IoCloseCircle, IoAdd, IoRemove, IoTrash, IoDownload, IoCloudUpload, IoCog, IoEye, IoEyeOff } from 'react-icons/io5'
import { FiZap, FiTrendingUp, FiActivity, FiBatteryCharging, FiWifi, FiCpu, FiDollarSign, FiDownload, FiCalendar, FiClock, FiChevronLeft, FiBattery, FiTarget, FiUsers, FiMapPin, FiBarChart } from 'react-icons/fi'
import { useTheme } from '../App'
import { getApiUrl } from '../utils/api'

export default function Simulator() {
  const [simulatorState, setSimulatorState] = useState({
    isRunning: false,
    isPaused: false,
    currentSessions: [],
    historicalSessions: [],
    connectors: [],
    lastHeartbeat: null
  })
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedPreset, setSelectedPreset] = useState('')
  const [showAdvancedControls, setShowAdvancedControls] = useState(false)
  const [showAnalytics, setShowAnalytics] = useState(false)
  const [autoStart, setAutoStart] = useState(false)
  const [simulationSpeed, setSimulationSpeed] = useState(1)
  const [selectedConnectors, setSelectedConnectors] = useState([])
  const [bulkOperation, setBulkOperation] = useState('')
  const [scheduledOperations, setScheduledOperations] = useState([])
  const [showScheduler, setShowScheduler] = useState(false)
  const [analyticsData, setAnalyticsData] = useState(null)
  const { isDark } = useTheme()

  // Simulator presets
  const simulatorPresets = [
    {
      id: 'rush_hour',
      name: 'Rush Hour Simulation',
      description: 'High demand scenario with 12+ concurrent sessions',
      sessions: 12,
      duration: 60,
      powerRange: [50, 150],
      vehicleTypes: ['Tesla Model 3', 'Audi E-Tron', 'BMW i3']
    },
    {
      id: 'overnight',
      name: 'Overnight Charging',
      description: 'Low demand with longer sessions',
      sessions: 6,
      duration: 180,
      powerRange: [25, 75],
      vehicleTypes: ['Nissan Leaf', 'Hyundai Kona']
    },
    {
      id: 'weekend',
      name: 'Weekend Shopping',
      description: 'Medium demand with mixed vehicle types',
      sessions: 8,
      duration: 90,
      powerRange: [40, 120],
      vehicleTypes: ['Tesla Model 3', 'Volkswagen ID.4', 'Ford Mustang Mach-E']
    },
    {
      id: 'stress_test',
      name: 'Stress Test',
      description: 'Maximum capacity test with all connectors',
      sessions: 18,
      duration: 120,
      powerRange: [75, 150],
      vehicleTypes: ['Tesla Model 3', 'Audi E-Tron', 'BMW i3', 'Nissan Leaf']
    }
  ]

  useEffect(() => {
    // Load initial data without artificial delay
    const loadInitialData = async () => {
      try {
        await fetchSimulatorStatus()
        // Remove artificial delay - show content immediately when data is ready
        setInitialLoading(false)
      } catch (error) {
        setInitialLoading(false)
      }
    }
    
    loadInitialData()
    const interval = setInterval(fetchSimulatorStatus, 3000)
    return () => clearInterval(interval)
  }, [])

  const fetchSimulatorStatus = async () => {
    try {
      const response = await fetch(getApiUrl('/api/simulator/status'))
      if (response.ok) {
        const data = await response.json()
        setSimulatorState(data)
        setError(null)
      }
    } catch (err) {
      setError('Failed to fetch simulator status')
    }
  }

  const startSimulator = async () => {
    try {
      setLoading(true)
      const response = await fetch(getApiUrl('/api/simulator/start'), { method: 'POST' })
      if (response.ok) {
        await fetchSimulatorStatus()
      } else {
        setError('Failed to start simulator')
      }
    } catch (err) {
      setError('Failed to start simulator')
    } finally {
      setLoading(false)
    }
  }

  const startMultipleSessions = async (count) => {
    try {
      setLoading(true)
      const response = await fetch(getApiUrl('/api/simulator/sessions/start-multiple'), { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count })
      })
      if (response.ok) {
        await fetchSimulatorStatus()
      } else {
        setError('Failed to start multiple sessions')
      }
    } catch (err) {
      setError('Failed to start multiple sessions')
    } finally {
      setLoading(false)
    }
  }

  const stopSimulator = async () => {
    try {
      setLoading(true)
      const response = await fetch(getApiUrl('/api/simulator/stop'), { method: 'POST' })
      if (response.ok) {
        await fetchSimulatorStatus()
      } else {
        setError('Failed to stop simulator')
      }
    } catch (err) {
      setError('Failed to stop simulator')
    } finally {
      setLoading(false)
    }
  }

  const pauseSimulator = async () => {
    try {
      setLoading(true)
      const response = await fetch(getApiUrl('/api/simulator/pause'), { method: 'POST' })
      if (response.ok) {
        await fetchSimulatorStatus()
      } else {
        setError('Failed to pause simulator')
      }
    } catch (err) {
      setError('Failed to pause simulator')
    } finally {
      setLoading(false)
    }
  }

  const resumeSimulator = async () => {
    try {
      setLoading(true)
      const response = await fetch(getApiUrl('/api/simulator/resume'), { method: 'POST' })
      if (response.ok) {
        await fetchSimulatorStatus()
      } else {
        setError('Failed to resume simulator')
      }
    } catch (err) {
      setError('Failed to resume simulator')
    } finally {
      setLoading(false)
    }
  }

  // Individual connector control functions
  const startConnector = async (connectorId) => {
    try {
      setLoading(true)
      const response = await fetch(`/api/connector/${connectorId}/start`, { method: 'POST' })
      if (response.ok) {
        await fetchSimulatorStatus()
      } else {
        const data = await response.json()
        setError(data.message || 'Failed to start connector')
      }
    } catch (err) {
      setError('Failed to start connector')
    } finally {
      setLoading(false)
    }
  }

  const stopConnector = async (connectorId) => {
    try {
      setLoading(true)
      const response = await fetch(`/api/connector/${connectorId}/stop`, { method: 'POST' })
      if (response.ok) {
        await fetchSimulatorStatus()
      } else {
        const data = await response.json()
        setError(data.message || 'Failed to stop connector')
      }
    } catch (err) {
      setError('Failed to stop connector')
    } finally {
      setLoading(false)
    }
  }

  const pauseConnector = async (connectorId) => {
    try {
      setLoading(true)
      const response = await fetch(`/api/connector/${connectorId}/pause`, { method: 'POST' })
      if (response.ok) {
        await fetchSimulatorStatus()
      } else {
        const data = await response.json()
        setError(data.message || 'Failed to pause connector')
      }
    } catch (err) {
      setError('Failed to pause connector')
    } finally {
      setLoading(false)
    }
  }

  const resumeConnector = async (connectorId) => {
    try {
      setLoading(true)
      const response = await fetch(`/api/connector/${connectorId}/resume`, { method: 'POST' })
      if (response.ok) {
        await fetchSimulatorStatus()
      } else {
        const data = await response.json()
        setError(data.message || 'Failed to resume connector')
      }
    } catch (err) {
      setError('Failed to resume connector')
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status) => {
    if (isDark) {
      switch (status) {
        case 'completed': return 'bg-green-900/50 text-green-300'
        case 'charging': return 'bg-blue-900/50 text-blue-300'
        case 'paused': return 'bg-yellow-900/50 text-yellow-300'
        case 'stopped': return 'bg-yellow-900/50 text-yellow-300'
        case 'unknown': return 'bg-gray-800 text-gray-300'
        default: return 'bg-gray-800 text-gray-300'
      }
    } else {
      switch (status) {
        case 'completed': return 'bg-green-100 text-green-800'
        case 'charging': return 'bg-blue-100 text-blue-800'
        case 'paused': return 'bg-yellow-100 text-yellow-800'
        case 'stopped': return 'bg-yellow-100 text-yellow-800'
        case 'unknown': return 'bg-gray-100 text-gray-800'
        default: return 'bg-gray-100 text-gray-800'
      }
    }
  }

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString()
  }

  const formatDuration = (startTime, endTime = null) => {
    const start = new Date(startTime)
    const end = endTime ? new Date(endTime) : new Date()
    const diffMs = end - start
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const remainingMins = diffMins % 60
    
    if (diffHours > 0) {
      return `${diffHours}h ${remainingMins}m`
    }
    return `${diffMins}m`
  }

  // Enhanced functions
  const applyPreset = async (preset) => {
    try {
      setLoading(true)
      setSelectedPreset(preset.id)
      
      // Stop current simulator if running
      if (simulatorState.isRunning) {
        await stopSimulator()
        await new Promise(resolve => setTimeout(resolve, 1000)) // Wait for stop
      }
      
      // Start simulator
      await startSimulator()
      await new Promise(resolve => setTimeout(resolve, 1000)) // Wait for start
      
      // Start sessions according to preset
      await startMultipleSessions(preset.sessions)
      
    } catch (error) {
      setError(`Failed to apply preset: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const resetSimulator = async () => {
    try {
      setLoading(true)
      const response = await fetch(getApiUrl('/api/simulator/reset'), { method: 'POST' })
      if (response.ok) {
        await fetchSimulatorStatus()
        setSelectedPreset('')
        setError(null)
      } else {
        setError('Failed to reset simulator')
      }
    } catch (err) {
      setError('Failed to reset simulator')
    } finally {
      setLoading(false)
    }
  }

  const exportSimulationData = async () => {
    try {
      const response = await fetch(getApiUrl('/api/export/data?type=sessions&format=json'))
      if (response.ok) {
        const data = await response.json()
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `simulation-data-${new Date().toISOString().split('T')[0]}.json`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      }
    } catch (error) {
      setError('Failed to export simulation data')
    }
  }

  const toggleConnectorSelection = (connectorId) => {
    setSelectedConnectors(prev => 
      prev.includes(connectorId) 
        ? prev.filter(id => id !== connectorId)
        : [...prev, connectorId]
    )
  }

  const executeBulkOperation = async () => {
    if (selectedConnectors.length === 0 || !bulkOperation) return
    
    try {
      setLoading(true)
      const promises = selectedConnectors.map(connectorId => {
        switch (bulkOperation) {
          case 'start':
            return startConnector(connectorId)
          case 'stop':
            return stopConnector(connectorId)
          case 'pause':
            return pauseConnector(connectorId)
          case 'resume':
            return resumeConnector(connectorId)
          default:
            return Promise.resolve()
        }
      })
      
      await Promise.all(promises)
      setSelectedConnectors([])
      setBulkOperation('')
      
    } catch (error) {
      setError('Failed to execute bulk operation')
    } finally {
      setLoading(false)
    }
  }

  const fetchAnalytics = async () => {
    try {
      const response = await fetch(getApiUrl('/api/revenue/analytics?days=7'))
      if (response.ok) {
        const data = await response.json()
        setAnalyticsData(data)
      }
    } catch (error) {
      console.error('Failed to fetch analytics:', error)
    }
  }

  // Computed values
  const totalEnergy = useMemo(() => {
    return simulatorState.currentSessions?.reduce((sum, session) => sum + (session.totalEnergy || 0), 0) || 0
  }, [simulatorState.currentSessions])

  const totalRevenue = useMemo(() => {
    return totalEnergy * 2.5 // €2.5 per kWh
  }, [totalEnergy])

  const averageSessionDuration = useMemo(() => {
    if (!simulatorState.currentSessions?.length) return 0
    const totalDuration = simulatorState.currentSessions.reduce((sum, session) => {
      const start = new Date(session.startTime)
      const now = new Date()
      return sum + (now - start)
    }, 0)
    return totalDuration / simulatorState.currentSessions.length / 60000 // minutes
  }, [simulatorState.currentSessions])

  const utilizationRate = useMemo(() => {
    const totalConnectors = simulatorState.connectors?.length || 1
    const activeConnectors = simulatorState.currentSessions?.length || 0
    return (activeConnectors / totalConnectors) * 100
  }, [simulatorState.connectors, simulatorState.currentSessions])

  if (initialLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center transition-colors ${
        isDark ? 'bg-slate-900' : 'bg-gray-50'
      }`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className={`mt-4 transition-colors ${
            isDark ? 'text-slate-300' : 'text-gray-600'
          }`}>Loading Simulator...</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`p-6 space-y-6 transition-colors ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>
      {/* Enhanced Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className={`text-2xl font-bold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Advanced Charging Simulator</h1>
          <p className={`transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>Control, monitor, and analyze EV charging simulations with advanced features</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${simulatorState.isRunning ? 'bg-green-500' : 'bg-gray-400'}`}></span>
            <span className={`text-sm transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>
              {simulatorState.isRunning ? 'RUNNING' : 'STOPPED'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAdvancedControls(!showAdvancedControls)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
                showAdvancedControls 
                  ? 'bg-blue-600 text-white' 
                  : isDark 
                    ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' 
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <IoCog className="w-4 h-4" />
              Advanced
            </button>
            <button
              onClick={() => setShowAnalytics(!showAnalytics)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
                showAnalytics 
                  ? 'bg-purple-600 text-white' 
                  : isDark 
                    ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' 
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <IoStatsChart className="w-4 h-4" />
              Analytics
            </button>
            <button
              onClick={exportSimulationData}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
                isDark 
                  ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' 
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <IoDownload className="w-4 h-4" />
              Export
            </button>
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className={`border rounded-lg p-4 transition-colors ${
          isDark 
            ? 'bg-red-900/50 border-red-700' 
            : 'bg-red-50 border-red-200'
        }`}>
          <p className={`transition-colors ${
            isDark ? 'text-red-300' : 'text-red-800'
          }`}>{error}</p>
        </div>
      )}

      {/* Simulator Presets */}
      <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className={`text-lg font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Simulation Presets</h2>
          <button
            onClick={resetSimulator}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 text-sm"
          >
            <IoRefresh className="w-4 h-4" />
            Reset All
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {simulatorPresets.map((preset) => (
            <div
              key={preset.id}
              className={`p-4 rounded-lg border transition-colors cursor-pointer hover:shadow-md ${
                selectedPreset === preset.id
                  ? isDark 
                    ? 'bg-blue-900/50 border-blue-600' 
                    : 'bg-blue-50 border-blue-300'
                  : isDark 
                    ? 'bg-slate-700 border-slate-600 hover:bg-slate-600' 
                    : 'bg-slate-50 border-slate-200 hover:bg-white'
              }`}
              onClick={() => applyPreset(preset)}
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className={`font-semibold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>{preset.name}</h3>
                <span className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                  isDark ? 'bg-slate-600 text-slate-200' : 'bg-slate-100 text-slate-800'
                }`}>
                  {preset.sessions} sessions
                </span>
              </div>
              <p className={`text-sm mb-3 transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>{preset.description}</p>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Duration:</span>
                  <span className={`transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{preset.duration} min</span>
                </div>
                <div className="flex justify-between">
                  <span className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Power:</span>
                  <span className={`transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{preset.powerRange[0]}-{preset.powerRange[1]} kW</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Control Panel */}
      <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <h2 className={`text-lg font-semibold mb-4 transition-colors ${
          isDark ? 'text-white' : 'text-gray-900'
        }`}>Simulator Controls</h2>
        <div className="flex items-center gap-4 flex-wrap">
          {!simulatorState.isRunning ? (
            <button
              onClick={startSimulator}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              <IoPlay className="w-4 h-4" />
              Start Simulator
            </button>
          ) : (
            <>
              {simulatorState.isPaused ? (
                <button
                  onClick={resumeSimulator}
                  disabled={loading}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  <IoPlay className="w-4 h-4" />
                  Resume
                </button>
              ) : (
                <button
                  onClick={pauseSimulator}
                  disabled={loading}
                  className="flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50"
                >
                  <IoPause className="w-4 h-4" />
                  Pause
                </button>
              )}
              <button
                onClick={stopSimulator}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                <IoSquare className="w-4 h-4" />
                Stop
              </button>
            </>
          )}
        </div>
        
        {/* Additional Session Controls */}
        {simulatorState.isRunning && !simulatorState.isPaused && (
          <div className={`mt-6 pt-6 border-t transition-colors ${
            isDark ? 'border-slate-600' : 'border-gray-200'
          }`}>
            <h3 className={`text-md font-medium mb-3 transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Start Additional Sessions</h3>
            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={() => startMultipleSessions(1)}
                disabled={loading}
                className="flex items-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm"
              >
                <IoPlay className="w-3 h-3" />
                +1 Session
              </button>
              <button
                onClick={() => startMultipleSessions(3)}
                disabled={loading}
                className="flex items-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm"
              >
                <IoPlay className="w-3 h-3" />
                +3 Sessions
              </button>
              <button
                onClick={() => startMultipleSessions(6)}
                disabled={loading}
                className="flex items-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm"
              >
                <IoPlay className="w-3 h-3" />
                +6 Sessions
              </button>
              <button
                onClick={() => startMultipleSessions(12)}
                disabled={loading}
                className="flex items-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm"
              >
                <IoPlay className="w-3 h-3" />
                +12 Sessions
              </button>
            </div>
            <p className={`text-xs mt-2 transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-500'
            }`}>
              Start additional charging sessions on available connectors
            </p>
          </div>
        )}
      </div>

      {/* Enhanced Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm font-medium transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Active Sessions</p>
              <p className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{simulatorState.currentSessions?.length || 0}</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-500'
              }`}>{utilizationRate.toFixed(1)}% utilization</p>
            </div>
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
              isDark ? 'bg-blue-900/50' : 'bg-blue-100'
            }`}>
              <FiBatteryCharging className={`w-4 h-4 transition-colors ${
                isDark ? 'text-blue-300' : 'text-blue-600'
              }`} />
            </div>
          </div>
        </div>

        <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm font-medium transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Total Energy</p>
              <p className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{totalEnergy.toFixed(1)} kWh</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-500'
              }`}>€{totalRevenue.toFixed(2)} revenue</p>
            </div>
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
              isDark ? 'bg-green-900/50' : 'bg-green-100'
            }`}>
              <FiZap className={`w-4 h-4 transition-colors ${
                isDark ? 'text-green-300' : 'text-green-600'
              }`} />
            </div>
          </div>
        </div>

        <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm font-medium transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Avg Duration</p>
              <p className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{averageSessionDuration.toFixed(0)}m</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-500'
              }`}>per session</p>
            </div>
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
              isDark ? 'bg-purple-900/50' : 'bg-purple-100'
            }`}>
              <FiClock className={`w-4 h-4 transition-colors ${
                isDark ? 'text-purple-300' : 'text-purple-600'
              }`} />
            </div>
          </div>
        </div>

        <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm font-medium transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Total Power</p>
              <p className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>
                {simulatorState.currentSessions?.reduce((sum, session) => sum + (session.currentPower || 0), 0).toFixed(1)} kW
              </p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-500'
              }`}>current draw</p>
            </div>
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
              isDark ? 'bg-orange-900/50' : 'bg-orange-100'
            }`}>
              <FiActivity className={`w-4 h-4 transition-colors ${
                isDark ? 'text-orange-300' : 'text-orange-600'
              }`} />
            </div>
          </div>
        </div>
      </div>

      {/* Active Sessions */}
      <div className={`rounded-lg shadow-sm border transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className={`px-6 py-4 border-b transition-colors ${
          isDark ? 'border-slate-600' : 'border-gray-200'
        }`}>
          <h2 className={`text-lg font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Active Charging Sessions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className={`transition-colors ${
              isDark ? 'bg-slate-700' : 'bg-gray-50'
            }`}>
              <tr>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>
                  Session ID
                </th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>
                  Site / Connector
                </th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>
                  Vehicle
                </th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>
                  SoC
                </th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>
                  Power
                </th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>
                  Duration
                </th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>
                  Status
                </th>
              </tr>
            </thead>
            <tbody className={`divide-y transition-colors ${
              isDark ? 'bg-slate-800 divide-slate-600' : 'bg-white divide-gray-200'
            }`}>
              {simulatorState.currentSessions?.map((session) => (
                <tr key={session.id} className={`transition-colors ${
                  isDark ? 'hover:bg-slate-700' : 'hover:bg-gray-50'
                }`}>
                  <td className={`px-6 py-4 whitespace-nowrap text-sm font-medium transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>
                    {session.id}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium mb-1 transition-colors ${
                        isDark ? 'bg-slate-600 text-slate-200' : 'bg-slate-100 text-slate-800'
                      }`}>
                        {session.connectorId}
                      </span>
                      <span className={`text-xs transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-500'
                      }`}>
                        {simulatorState.connectors?.find(c => c.id === session.connectorId)?.site || 'Unknown Site'}
                      </span>
                    </div>
                  </td>
                  <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>
                    {session.vehicle}
                  </td>
                  <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>
                    {session.currentSOC?.toFixed(1)}%
                  </td>
                  <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>
                    {session.currentPower?.toFixed(1)} kW
                  </td>
                  <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>
                    {formatDuration(session.startTime)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(session.status)}`}>
                      {session.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {(!simulatorState.currentSessions || simulatorState.currentSessions.length === 0) && (
            <div className={`text-center py-8 transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-500'
            }`}>
              No active charging sessions
            </div>
          )}
        </div>
      </div>

      {/* Connector Status by Site */}
      <div className={`rounded-lg shadow-sm border transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className={`px-6 py-4 border-b transition-colors ${
          isDark ? 'border-slate-600' : 'border-gray-200'
        }`}>
          <h2 className={`text-lg font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Charging Sites Overview</h2>
          <p className={`text-sm mt-1 transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>3 demo sites with 6 charging outlets each (18 total connectors)</p>
        </div>
        <div className="p-6 space-y-8">
          {[
            { name: 'Downtown Mall', description: 'Urban shopping center location', connectors: [1, 2, 3, 4, 5, 6] },
            { name: 'Business District', description: 'Corporate office area', connectors: [7, 8, 9, 10, 11, 12] },
            { name: 'Highway Rest Stop', description: 'Interstate highway service area', connectors: [13, 14, 15, 16, 17, 18] }
          ].map((site) => {
            const siteConnectors = simulatorState.connectors?.filter(c => site.connectors.includes(c.id)) || []
            const availableCount = siteConnectors.filter(c => c.status === 'Available').length
            const chargingCount = siteConnectors.filter(c => c.status === 'Charging').length
            
            return (
              <div key={site.name} className="space-y-4">
                <div className={`flex items-center justify-between border-b pb-2 transition-colors ${
                  isDark ? 'border-slate-600' : 'border-gray-200'
                }`}>
                  <div>
                    <h3 className={`text-md font-semibold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-800'
                    }`}>{site.name}</h3>
                    <p className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>{site.description}</p>
                  </div>
                  <div className="text-right">
                    <div className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>
                      <span className={`font-medium transition-colors ${
                        isDark ? 'text-green-400' : 'text-green-600'
                      }`}>{availableCount}</span> available, 
                      <span className={`font-medium ml-1 transition-colors ${
                        isDark ? 'text-blue-400' : 'text-blue-600'
                      }`}>{chargingCount}</span> charging
                    </div>
                    <div className={`text-xs transition-colors ${
                      isDark ? 'text-slate-500' : 'text-gray-500'
                    }`}>6 outlets total</div>
                  </div>
                </div>
                <div className="grid grid-cols-6 gap-4">
                  {siteConnectors.map((connector) => {
                    const session = simulatorState.currentSessions?.find(s => s.connectorId === connector.id)
                    const isPaused = session?.status === 'paused'
                    
                    return (
                      <div key={connector.id} className="text-center">
                        <div 
                          className={`h-16 w-16 rounded-lg mx-auto mb-2 flex items-center justify-center border-2 cursor-pointer transition-all ${
                            selectedConnectors.includes(connector.id)
                              ? 'ring-2 ring-blue-500 ring-offset-2'
                              : ''
                          } ${
                            connector.status === 'Available' ? 'bg-green-50 border-green-200' :
                            connector.status === 'Charging' ? 'bg-blue-50 border-blue-200' :
                            connector.status === 'Faulted' ? 'bg-red-50 border-red-200' :
                            'bg-gray-50 border-gray-200'
                          }`}
                          onClick={() => toggleConnectorSelection(connector.id)}
                        >
                          <span className={`text-lg font-bold ${
                            connector.status === 'Available' ? 'text-green-600' :
                            connector.status === 'Charging' ? 'text-blue-600' :
                            connector.status === 'Faulted' ? 'text-red-600' :
                            'text-gray-600'
                          }`}>
                            {connector.id}
                          </span>
                        </div>
                        <p className={`text-xs capitalize font-medium transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>
                          {isPaused ? 'Paused' : connector.status}
                        </p>
                        {connector.power && connector.power > 0 && (
                          <p className={`text-xs font-medium transition-colors ${
                            isDark ? 'text-slate-400' : 'text-gray-500'
                          }`}>{connector.power.toFixed(1)} kW</p>
                        )}
                        {connector.status === 'Charging' && (
                          <div className="mt-1">
                            <div className={`w-full rounded-full h-1 transition-colors ${
                              isDark ? 'bg-slate-600' : 'bg-gray-200'
                            }`}>
                              <div className={`h-1 rounded-full transition-colors ${
                                isDark ? 'bg-blue-400' : 'bg-blue-600'
                              }`} style={{width: '60%'}}></div>
                            </div>
                          </div>
                        )}
                        
                        {/* Individual Connector Controls */}
                        <div className="mt-2 space-y-1">
                          {connector.status === 'Available' ? (
                            <button
                              onClick={() => startConnector(connector.id)}
                              disabled={loading}
                              className="w-full px-2 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Start
                            </button>
                          ) : session ? (
                            <div className="space-y-1">
                              {isPaused ? (
                                <button
                                  onClick={() => resumeConnector(connector.id)}
                                  disabled={loading}
                                  className="w-full px-2 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  Resume
                                </button>
                              ) : (
                                <button
                                  onClick={() => pauseConnector(connector.id)}
                                  disabled={loading}
                                  className="w-full px-2 py-1 bg-yellow-600 text-white text-xs rounded hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  Pause
                                </button>
                              )}
                              <button
                                onClick={() => stopConnector(connector.id)}
                                disabled={loading}
                                className="w-full px-2 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                Stop
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Advanced Controls Panel */}
      {showAdvancedControls && (
        <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <h2 className={`text-lg font-semibold mb-4 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Advanced Controls</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Bulk Operations */}
            <div>
              <h3 className={`text-md font-medium mb-3 transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Bulk Operations</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <select
                    value={bulkOperation}
                    onChange={(e) => setBulkOperation(e.target.value)}
                    className={`px-3 py-2 rounded-lg border transition-colors ${
                      isDark 
                        ? 'bg-slate-700 border-slate-600 text-white' 
                        : 'bg-white border-slate-300 text-gray-900'
                    }`}
                  >
                    <option value="">Select Operation</option>
                    <option value="start">Start Sessions</option>
                    <option value="stop">Stop Sessions</option>
                    <option value="pause">Pause Sessions</option>
                    <option value="resume">Resume Sessions</option>
                  </select>
                  <button
                    onClick={executeBulkOperation}
                    disabled={!bulkOperation || selectedConnectors.length === 0}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Execute
                  </button>
                </div>
                <p className={`text-sm transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  {selectedConnectors.length} connectors selected
                </p>
              </div>
            </div>

            {/* Simulation Settings */}
            <div>
              <h3 className={`text-md font-medium mb-3 transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Simulation Settings</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className={`text-sm transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>Auto Start</label>
                  <input
                    type="checkbox"
                    checked={autoStart}
                    onChange={(e) => setAutoStart(e.target.checked)}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className={`text-sm transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>Simulation Speed</label>
                  <select
                    value={simulationSpeed}
                    onChange={(e) => setSimulationSpeed(Number(e.target.value))}
                    className={`px-2 py-1 rounded border transition-colors ${
                      isDark 
                        ? 'bg-slate-700 border-slate-600 text-white' 
                        : 'bg-white border-slate-300 text-gray-900'
                    }`}
                  >
                    <option value={0.5}>0.5x</option>
                    <option value={1}>1x</option>
                    <option value={2}>2x</option>
                    <option value={5}>5x</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Analytics Panel */}
      {showAnalytics && (
        <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className={`text-lg font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Simulation Analytics</h2>
            <button
              onClick={fetchAnalytics}
              className="flex items-center gap-2 px-3 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm"
            >
              <IoRefresh className="w-4 h-4" />
              Refresh
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className={`p-4 rounded-lg transition-colors ${
              isDark ? 'bg-slate-700' : 'bg-slate-50'
            }`}>
              <h3 className={`text-md font-medium mb-2 transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Performance Metrics</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Efficiency:</span>
                  <span className={`transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>94.2%</span>
                </div>
                <div className="flex justify-between">
                  <span className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Uptime:</span>
                  <span className={`transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>99.8%</span>
                </div>
                <div className="flex justify-between">
                  <span className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Avg Session:</span>
                  <span className={`transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{averageSessionDuration.toFixed(0)}m</span>
                </div>
              </div>
            </div>

            <div className={`p-4 rounded-lg transition-colors ${
              isDark ? 'bg-slate-700' : 'bg-slate-50'
            }`}>
              <h3 className={`text-md font-medium mb-2 transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Revenue Analysis</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Current:</span>
                  <span className={`transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>€{totalRevenue.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Rate:</span>
                  <span className={`transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>€2.50/kWh</span>
                </div>
                <div className="flex justify-between">
                  <span className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Energy:</span>
                  <span className={`transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{totalEnergy.toFixed(1)} kWh</span>
                </div>
              </div>
            </div>

            <div className={`p-4 rounded-lg transition-colors ${
              isDark ? 'bg-slate-700' : 'bg-slate-50'
            }`}>
              <h3 className={`text-md font-medium mb-2 transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>System Status</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Status:</span>
                  <span className={`transition-colors ${
                    simulatorState.isRunning ? 'text-green-500' : 'text-red-500'
                  }`}>
                    {simulatorState.isRunning ? 'Running' : 'Stopped'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Connectors:</span>
                  <span className={`transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{simulatorState.connectors?.length || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Utilization:</span>
                  <span className={`transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{utilizationRate.toFixed(1)}%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
