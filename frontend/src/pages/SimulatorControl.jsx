import React, { useState, useEffect } from 'react'
import { FiPlay, FiSquare, FiZap, FiActivity, FiRefreshCw, FiPlus, FiMinus } from 'react-icons/fi'
import { useTheme } from '../App'
import { getApiUrl, apiCallWithBackoff } from '../utils/api'
import { normalizeSession } from '../utils/normalize'

export default function SimulatorControl() {
  const { isDark } = useTheme()
  const [chargers, setChargers] = useState([])
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedCharger, setSelectedCharger] = useState(null)
  const [meterValue, setMeterValue] = useState(0)

  // Fetch chargers from API
  useEffect(() => {
    fetchChargers()
    fetchSessions()
    
    const interval = setInterval(() => {
      fetchChargers()
      fetchSessions()
    }, 2000)
    
    return () => clearInterval(interval)
  }, [])

  const fetchChargers = async () => {
    try {
      const response = await apiCallWithBackoff('/api/sites/ocpp-site')
      if (response.ok) {
        const data = await response.json()
        // Only show chargers that are actually connected (Charging or Available)
        // Do not hardcode specific IDs; rely on API
        const connectedChargers = (data.connectors || []).filter(c => 
          (c.status === 'Charging' || c.status === 'Available')
        )
        setChargers(connectedChargers)
      }
    } catch (error) {
      console.error('Error fetching chargers:', error)
    }
  }

  const fetchSessions = async () => {
    try {
      const response = await apiCallWithBackoff('/api/sessions?limit=50')
      if (response.ok) {
        const data = await response.json()
        const raw = (data.sessions || data || [])
        const normalized = raw.map(normalizeSession).filter(Boolean)
        const activeSessions = normalized.filter(s => (s.status || '').toString() === 'Active')
        setSessions(activeSessions)
      }
    } catch (error) {
      console.error('Error fetching sessions:', error)
    }
  }

  const startTransaction = async (chargerId) => {
    setLoading(true)
    try {
      const response = await fetch(getApiUrl('/api/ocpp/remoteStartTransaction'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chargerId,
          connectorId: 1,
          idTag: 'MANUAL-USER'
        })
      })
      
      if (response.ok) {
        console.log('✅ Transaction started for', chargerId)
        setTimeout(fetchSessions, 1000)
      } else {
        const error = await response.text()
        console.error('❌ Failed to start transaction:', error)
      }
    } catch (error) {
      console.error('Error starting transaction:', error)
    } finally {
      setLoading(false)
    }
  }

  const stopTransaction = async (chargerId, transactionId) => {
    setLoading(true)
    try {
      const response = await fetch(getApiUrl('/api/ocpp/remoteStopTransaction'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chargerId,
          transactionId
        })
      })
      
      if (response.ok) {
        console.log('✅ Transaction stopped for', chargerId)
        setTimeout(fetchSessions, 1000)
      } else {
        const error = await response.text()
        console.error('❌ Failed to stop transaction:', error)
      }
    } catch (error) {
      console.error('Error stopping transaction:', error)
    } finally {
      setLoading(false)
    }
  }

  const getChargerSession = (chargerId) => {
    return sessions.find(s => (s.charger_id || s.chargerId) === chargerId)
  }

  const getStatusColor = (status) => {
    switch(status) {
      case 'Charging': return 'bg-green-500'
      case 'Available': return 'bg-blue-500'
      case 'Offline': return 'bg-gray-500'
      default: return 'bg-yellow-500'
    }
  }

  return (
    <div className={`min-h-screen p-6 transition-colors ${isDark ? 'bg-slate-900' : 'bg-gray-50'}`}>
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className={`text-3xl font-bold mb-2 transition-colors ${isDark ? 'text-white' : 'text-gray-900'}`}>
            🎮 Simulator Control Panel
          </h1>
          <p className={`transition-colors ${isDark ? 'text-slate-400' : 'text-gray-600'}`}>
            Manually control OCPP charging sessions
          </p>
        </div>

        {/* Instructions */}
        <div className={`mb-6 p-4 rounded-lg transition-colors ${isDark ? 'bg-blue-900/20 border border-blue-500/30' : 'bg-blue-50 border border-blue-200'}`}>
          <h3 className={`font-semibold mb-2 transition-colors ${isDark ? 'text-blue-400' : 'text-blue-700'}`}>
            ℹ️ Important:
          </h3>
          <ul className={`text-sm space-y-1 transition-colors ${isDark ? 'text-blue-300' : 'text-blue-600'}`}>
            <li>• Only shows chargers with <strong>active OCPP connections</strong></li>
            <li>• Click <strong>Stop Charging</strong> to end an active session</li>
            <li>• Currently running simulators auto-charge every 2 minutes</li>
            <li>• To start a new charger, run: <code className="px-1 py-0.5 bg-black/20 rounded text-xs">node manual-simulator.js</code></li>
          </ul>
        </div>

        {/* Chargers Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {chargers.map((charger) => {
            const session = getChargerSession(charger.id)
            const isCharging = charger.status === 'Charging'
            const isAvailable = charger.status === 'Available'

            return (
              <div
                key={charger.id}
                className={`p-6 rounded-lg border transition-all ${
                  isDark 
                    ? 'bg-slate-800 border-slate-700 hover:border-slate-600' 
                    : 'bg-white border-gray-200 hover:border-gray-300'
                }`}
              >
                {/* Charger Header */}
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className={`text-lg font-semibold transition-colors ${isDark ? 'text-white' : 'text-gray-900'}`}>
                      {charger.id}
                    </h3>
                    <p className={`text-sm transition-colors ${isDark ? 'text-slate-400' : 'text-gray-600'}`}>
                      {charger.vendor} {charger.model}
                    </p>
                  </div>
                  <div className={`px-3 py-1 rounded-full text-xs font-semibold text-white ${getStatusColor(charger.status)}`}>
                    {charger.status}
                  </div>
                </div>

                {/* Status Info */}
                <div className="space-y-2 mb-4">
                  <div className="flex justify-between text-sm">
                    <span className={isDark ? 'text-slate-400' : 'text-gray-600'}>Power:</span>
                    <span className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                      {charger.power || '0.00'} kW
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className={isDark ? 'text-slate-400' : 'text-gray-600'}>Max Power:</span>
                    <span className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                      {charger.maxPower} kW
                    </span>
                  </div>
                  {session && (
                    <div className="flex justify-between text-sm">
                      <span className={isDark ? 'text-slate-400' : 'text-gray-600'}>Energy:</span>
                      <span className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                        {session.energy_consumed?.toFixed(3) || '0.000'} kWh
                      </span>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2">
                  {!isCharging ? (
                    <button
                      onClick={() => startTransaction(charger.id)}
                      disabled={loading || !isAvailable}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <FiPlay className="w-4 h-4" />
                      Start Charging
                    </button>
                  ) : (
                    <button
                      onClick={() => stopTransaction(charger.id, (session?.transaction_id || session?.transactionId))}
                      disabled={loading || !session}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <FiSquare className="w-4 h-4" />
                      Stop Charging
                    </button>
                  )}
                  
                  <button
                    onClick={fetchChargers}
                    disabled={loading}
                    className={`px-4 py-2 rounded-lg transition-colors ${
                      isDark 
                        ? 'bg-slate-700 hover:bg-slate-600 text-white' 
                        : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                    } disabled:opacity-50`}
                  >
                    <FiRefreshCw className="w-4 h-4" />
                  </button>
                </div>

                {/* Session Details */}
                {session && (
                  <div className={`mt-4 pt-4 border-t text-xs space-y-1 transition-colors ${
                    isDark ? 'border-slate-700 text-slate-400' : 'border-gray-200 text-gray-600'
                  }`}>
                    <div>Transaction ID: {session.transaction_id || session.transactionId}</div>
                    <div>Started: {new Date(session.start_time).toLocaleTimeString()}</div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Active Sessions Summary */}
        {sessions.length > 0 && (
          <div className={`mt-8 p-6 rounded-lg transition-colors ${
            isDark ? 'bg-slate-800 border border-slate-700' : 'bg-white border border-gray-200'
          }`}>
            <h3 className={`text-lg font-semibold mb-4 transition-colors ${isDark ? 'text-white' : 'text-gray-900'}`}>
              Active Sessions ({sessions.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sessions.map((session) => (
                <div
                  key={session.transaction_id || session.transactionId}
                  className={`p-4 rounded-lg transition-colors ${
                    isDark ? 'bg-slate-700/50' : 'bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className={`font-semibold transition-colors ${isDark ? 'text-white' : 'text-gray-900'}`}>
                      {session.charger_id || session.chargerId || 'Unknown'}
                    </span>
                    <FiZap className="w-4 h-4 text-green-500" />
                  </div>
                  <div className={`text-sm space-y-1 transition-colors ${isDark ? 'text-slate-400' : 'text-gray-600'}`}>
                    <div>Energy: {(((session?.energy_consumed ?? session?.energyConsumed) ?? 0).toFixed(3))} kWh</div>
                    <div>Duration: {Math.floor((new Date() - new Date(session.start_time)) / 60000)} min</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {chargers.length === 0 && (
          <div className={`text-center py-12 transition-colors ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
            <FiActivity className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p>No chargers available</p>
            <p className="text-sm mt-2">Make sure the backend and simulators are running</p>
          </div>
        )}
      </div>
    </div>
  )
}

