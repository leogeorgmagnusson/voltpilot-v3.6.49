
import React, { useState, useEffect, useCallback } from 'react'
import { FiZap, FiWifi, FiWifiOff, FiSettings, FiPlay, FiPause, FiRefreshCw, FiAlertTriangle, FiCheck, FiX } from 'react-icons/fi'
import { OCPP_CONFIG, ocppManager } from '../config/ocppConfig'

const OCPPChargerManager = ({ isDark = false, onOCPPCommand = () => {} }) => {
  const [chargers, setChargers] = useState(OCPP_CONFIG.virtualChargers)
  const [connectedChargers, setConnectedChargers] = useState(new Set())
  const [isConnecting, setIsConnecting] = useState(false)
  const [ocppCommands, setOcppCommands] = useState([])

  // Connect to all virtual chargers
  const connectToAllChargers = useCallback(async () => {
    setIsConnecting(true)
    const connected = new Set()
    
    for (const charger of chargers) {
      try {
        await ocppManager.connectToCharger(charger)
        connected.add(charger.id)
        console.log(`✅ Connected to ${charger.name}`)
      } catch (error) {
        console.error(`❌ Failed to connect to ${charger.name}:`, error)
      }
    }
    
    setConnectedChargers(connected)
    setIsConnecting(false)
  }, [chargers])

  // Disconnect from all chargers
  const disconnectAllChargers = useCallback(() => {
    ocppManager.disconnectAll()
    setConnectedChargers(new Set())
    console.log('🔌 Disconnected from all chargers')
  }, [])

  // Send OCPP command to charger
  const sendOCPPCommand = useCallback(async (chargerId, action, payload = {}) => {
    const command = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      chargerId,
      action,
      payload,
      status: 'sending'
    }
    
    setOcppCommands(prev => [command, ...prev.slice(0, 49)]) // Keep last 50 commands
    onOCPPCommand(command)
    
    try {
      const result = await ocppManager.sendMessage(chargerId, action, payload)
      
      // Update command status
      setOcppCommands(prev => prev.map(cmd => 
        cmd.id === command.id 
          ? { ...cmd, status: 'success', result }
          : cmd
      ))
    } catch (error) {
      // Update command status
      setOcppCommands(prev => prev.map(cmd => 
        cmd.id === command.id 
          ? { ...cmd, status: 'error', error: error.message }
          : cmd
      ))
    }
  }, [onOCPPCommand])

  // Handle OCPP events
  useEffect(() => {
    const handleStatusUpdate = (event) => {
      const { chargerId, ...statusData } = event.detail
      // console.log(`📊 Status update from ${chargerId}:`, statusData) // Reduced logging for performance
      
      setChargers(prev => prev.map(charger => 
        charger.id === chargerId 
          ? { ...charger, lastStatus: statusData }
          : charger
      ))
    }

    const handleMeterValues = (event) => {
      const { chargerId, ...meterData } = event.detail
      // console.log(`⚡ Meter values from ${chargerId}:`, meterData) // Reduced logging for performance
      
      setChargers(prev => prev.map(charger => 
        charger.id === chargerId 
          ? { ...charger, lastMeterValues: meterData }
          : charger
      ))
    }

    const handleTransactionStarted = (event) => {
      const { chargerId, ...transactionData } = event.detail
      // console.log(`🚗 Transaction started on ${chargerId}:`, transactionData) // Reduced logging for performance
      
      setChargers(prev => prev.map(charger => 
        charger.id === chargerId 
          ? { ...charger, activeTransaction: transactionData }
          : charger
      ))
    }

    const handleTransactionStopped = (event) => {
      const { chargerId, ...transactionData } = event.detail
      // console.log(`🛑 Transaction stopped on ${chargerId}:`, transactionData) // Reduced logging for performance
      
      setChargers(prev => prev.map(charger => 
        charger.id === chargerId 
          ? { ...charger, activeTransaction: null }
          : charger
      ))
    }

    window.addEventListener('ocpp-status-update', handleStatusUpdate)
    window.addEventListener('ocpp-meter-values', handleMeterValues)
    window.addEventListener('ocpp-transaction-started', handleTransactionStarted)
    window.addEventListener('ocpp-transaction-stopped', handleTransactionStopped)

    return () => {
      window.removeEventListener('ocpp-status-update', handleStatusUpdate)
      window.removeEventListener('ocpp-meter-values', handleMeterValues)
      window.removeEventListener('ocpp-transaction-started', handleTransactionStarted)
      window.removeEventListener('ocpp-transaction-stopped', handleTransactionStopped)
    }
  }, [])

  // Auto-connect on mount
  useEffect(() => {
    connectToAllChargers()
    return () => {
      disconnectAllChargers()
    }
  }, [connectToAllChargers, disconnectAllChargers])

  // Render charger card
  const renderChargerCard = (charger) => {
    const isConnected = connectedChargers.has(charger.id)
    const hasActiveTransaction = charger.activeTransaction
    const lastStatus = charger.lastStatus
    const lastMeterValues = charger.lastMeterValues

    return (
      <div
        key={charger.id}
        className={`rounded-lg border p-4 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-3">
            <div className={`p-2 rounded-lg ${
              isConnected 
                ? 'bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400'
                : 'bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-400'
            }`}>
              {isConnected ? <FiWifi className="w-4 h-4" /> : <FiWifiOff className="w-4 h-4" />}
            </div>
            <div>
              <h3 className={`font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>
                {charger.name}
              </h3>
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>
                {charger.location} • {charger.type} • {charger.maxPower}kW
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
              isConnected
                ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
            }`}>
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
        </div>

        {/* Charger Status */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <p className={`text-xs font-medium transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>
              Status
            </p>
            <p className={`text-sm transition-colors ${
              isDark ? 'text-slate-300' : 'text-gray-900'
            }`}>
              {lastStatus?.status || 'Unknown'}
            </p>
          </div>
          <div>
            <p className={`text-xs font-medium transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>
              Power
            </p>
            <p className={`text-sm transition-colors ${
              isDark ? 'text-slate-300' : 'text-gray-900'
            }`}>
              {lastMeterValues?.meterValue?.[0]?.sampledValue?.[0]?.value || '0'} kW
            </p>
          </div>
        </div>

        {/* Active Transaction */}
        {hasActiveTransaction && (
          <div className={`p-3 rounded-lg mb-4 ${
            isDark ? 'bg-blue-900/20 border border-blue-800' : 'bg-blue-50 border border-blue-200'
          }`}>
            <div className="flex items-center space-x-2 mb-2">
              <FiZap className="w-4 h-4 text-blue-500" />
              <span className={`text-sm font-medium transition-colors ${
                isDark ? 'text-blue-300' : 'text-blue-700'
              }`}>
                Active Transaction
              </span>
            </div>
            <p className={`text-xs transition-colors ${
              isDark ? 'text-blue-400' : 'text-blue-600'
            }`}>
              ID: {hasActiveTransaction.transactionId} • 
              Energy: {hasActiveTransaction.meterStart || 0} kWh
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => sendOCPPCommand(charger.id, OCPP_CONFIG.actions.REMOTE_START_TRANSACTION, {
              connectorId: 1,
              idTag: 'VIRTUAL_USER_001'
            })}
            disabled={!isConnected || hasActiveTransaction}
            className="flex items-center space-x-1 px-3 py-1.5 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <FiPlay className="w-3 h-3" />
            <span className="text-xs">Start</span>
          </button>
          
          <button
            onClick={() => sendOCPPCommand(charger.id, OCPP_CONFIG.actions.REMOTE_STOP_TRANSACTION, {
              transactionId: hasActiveTransaction?.transactionId || 1
            })}
            disabled={!isConnected || !hasActiveTransaction}
            className="flex items-center space-x-1 px-3 py-1.5 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <FiPause className="w-3 h-3" />
            <span className="text-xs">Stop</span>
          </button>
          
          <button
            onClick={() => sendOCPPCommand(charger.id, OCPP_CONFIG.actions.GET_CONFIGURATION, {
              key: [OCPP_CONFIG.configurationKeys.HEARTBEAT_INTERVAL]
            })}
            disabled={!isConnected}
            className="flex items-center space-x-1 px-3 py-1.5 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <FiSettings className="w-3 h-3" />
            <span className="text-xs">Config</span>
          </button>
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
        <div className="flex items-center justify-between">
          <div>
            <h2 className={`text-2xl font-bold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>
              OCPP Virtual Chargers
            </h2>
            <p className={`text-sm transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>
              Connect to real virtual OCPP chargers for testing
            </p>
          </div>
          
          <div className="flex items-center space-x-3">
            <button
              onClick={connectToAllChargers}
              disabled={isConnecting}
              className="flex items-center space-x-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 transition-colors"
            >
              <FiRefreshCw className={`w-4 h-4 ${isConnecting ? 'animate-spin' : ''}`} />
              <span>{isConnecting ? 'Connecting...' : 'Connect All'}</span>
            </button>
            
            <button
              onClick={disconnectAllChargers}
              className="flex items-center space-x-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
            >
              <FiWifiOff className="w-4 h-4" />
              <span>Disconnect All</span>
            </button>
          </div>
        </div>
      </div>

      {/* Charger Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {chargers.map(renderChargerCard)}
      </div>

      {/* OCPP Commands Log */}
      {ocppCommands.length > 0 && (
        <div className={`rounded-lg border p-6 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <h3 className={`text-lg font-semibold mb-4 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>
            Recent OCPP Commands ({ocppCommands.length})
          </h3>
          
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {ocppCommands.slice(0, 10).map((command) => (
              <div
                key={command.id}
                className={`p-3 rounded-lg text-sm transition-colors ${
                  isDark ? 'bg-slate-700' : 'bg-gray-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium">
                    {command.action} → {command.chargerId}
                  </span>
                  <span className={`text-xs transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>
                    {new Date(command.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <pre className={`text-xs transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>
                  {JSON.stringify(command.payload, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default OCPPChargerManager

