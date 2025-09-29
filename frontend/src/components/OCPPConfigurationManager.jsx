import React, { useState, useEffect } from 'react'
import { FiSettings, FiEdit, FiSave, FiX, FiRefreshCw, FiCheck, FiAlertCircle } from 'react-icons/fi'
import { getApiUrl } from '../utils/api'

export default function OCPPConfigurationManager({ isDark }) {
  const [configurations, setConfigurations] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingKey, setEditingKey] = useState(null)
  const [editValue, setEditValue] = useState('')
  const [selectedChargePoint, setSelectedChargePoint] = useState('SIM-001')

  useEffect(() => {
    loadConfigurations()
  }, [])

  const loadConfigurations = async () => {
    try {
      setLoading(true)
      const response = await fetch(getApiUrl('/api/ocpp/configuration'))
      if (response.ok) {
        const data = await response.json()
        setConfigurations(data.configurations || [])
      }
    } catch (error) {
      console.error('Error loading configurations:', error)
    } finally {
      setLoading(false)
    }
  }

  const updateConfiguration = async (key, value) => {
    try {
      const response = await fetch(getApiUrl('/api/ocpp/configuration'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chargePointId: selectedChargePoint,
          key,
          value
        })
      })

      if (response.ok) {
        await loadConfigurations()
        setEditingKey(null)
        setEditValue('')
      } else {
        const error = await response.json()
        alert(`Error: ${error.message}`)
      }
    } catch (error) {
      console.error('Error updating configuration:', error)
      alert('Failed to update configuration')
    }
  }

  const startEditing = (key, value) => {
    setEditingKey(key)
    setEditValue(value)
  }

  const cancelEditing = () => {
    setEditingKey(null)
    setEditValue('')
  }

  const saveEdit = () => {
    if (editingKey && editValue !== '') {
      updateConfiguration(editingKey, editValue)
    }
  }

  if (loading) {
    return (
      <div className={`p-6 rounded-lg border transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-center">
          <FiRefreshCw className="w-6 h-6 animate-spin text-blue-500" />
          <span className={`ml-2 transition-colors ${
            isDark ? 'text-slate-300' : 'text-gray-600'
          }`}>Loading configurations...</span>
        </div>
      </div>
    )
  }

  return (
    <div className={`p-6 rounded-lg border transition-colors ${
      isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
    }`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <FiSettings className={`w-6 h-6 transition-colors ${
            isDark ? 'text-blue-400' : 'text-blue-600'
          }`} />
          <h2 className={`text-xl font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>OCPP Configuration Management</h2>
        </div>
        
        <div className="flex items-center space-x-3">
          <select
            value={selectedChargePoint}
            onChange={(e) => setSelectedChargePoint(e.target.value)}
            className={`px-3 py-2 rounded-lg border transition-colors ${
              isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
            }`}
          >
            <option value="SIM-001">SIM-001</option>
            <option value="SIM-002">SIM-002</option>
            <option value="SIM-003">SIM-003</option>
            <option value="SIM-004">SIM-004</option>
            <option value="SIM-005">SIM-005</option>
            <option value="LEGACY-001">LEGACY-001</option>
            <option value="LEGACY-002">LEGACY-002</option>
          </select>
          
          <button
            onClick={loadConfigurations}
            className={`px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 ${
              isDark ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-blue-500 text-white hover:bg-blue-600'
            }`}
          >
            <FiRefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Configurations List */}
      <div className="space-y-3">
        {configurations.length === 0 ? (
          <div className={`text-center py-8 transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-500'
          }`}>
            <FiSettings className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No configurations available</p>
          </div>
        ) : (
          configurations.map((config) => (
            <div
              key={config.key}
              className={`p-4 rounded-lg border transition-colors ${
                isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3">
                    <h3 className={`font-medium transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {config.key}
                    </h3>
                    {config.readonly && (
                      <span className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                        isDark ? 'bg-yellow-900/30 text-yellow-400' : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        Read Only
                      </span>
                    )}
                  </div>
                  
                  <p className={`text-sm mt-1 transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-600'
                  }`}>
                    {config.description}
                  </p>
                  
                  {editingKey === config.key ? (
                    <div className="flex items-center space-x-2 mt-3">
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className={`flex-1 px-3 py-2 rounded-lg border transition-colors ${
                          isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
                        }`}
                        placeholder="Enter new value"
                      />
                      <button
                        onClick={saveEdit}
                        className={`p-2 rounded-lg transition-colors ${
                          isDark ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-green-500 text-white hover:bg-green-600'
                        }`}
                      >
                        <FiCheck className="w-4 h-4" />
                      </button>
                      <button
                        onClick={cancelEditing}
                        className={`p-2 rounded-lg transition-colors ${
                          isDark ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-red-500 text-white hover:bg-red-600'
                        }`}
                      >
                        <FiX className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between mt-3">
                      <span className={`font-mono text-sm transition-colors ${
                        isDark ? 'text-blue-300' : 'text-blue-600'
                      }`}>
                        {config.value}
                      </span>
                      {!config.readonly && (
                        <button
                          onClick={() => startEditing(config.key, config.value)}
                          className={`p-2 rounded-lg transition-colors ${
                            isDark ? 'text-blue-400 hover:bg-blue-900/20' : 'text-blue-600 hover:bg-blue-50'
                          }`}
                        >
                          <FiEdit className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Info */}
      <div className={`mt-6 p-4 rounded-lg transition-colors ${
        isDark ? 'bg-blue-900/20 border border-blue-800' : 'bg-blue-50 border border-blue-200'
      }`}>
        <div className="flex items-start space-x-3">
          <FiAlertCircle className={`w-5 h-5 mt-0.5 transition-colors ${
            isDark ? 'text-blue-400' : 'text-blue-600'
          }`} />
          <div>
            <h4 className={`font-medium mb-2 transition-colors ${
              isDark ? 'text-blue-300' : 'text-blue-800'
            }`}>
              Configuration Information
            </h4>
            <ul className={`text-sm space-y-1 transition-colors ${
              isDark ? 'text-blue-200' : 'text-blue-700'
            }`}>
              <li>• Read-only configurations cannot be modified</li>
              <li>• Changes are applied immediately to the selected charge point</li>
              <li>• Invalid values will be rejected with an error message</li>
              <li>• Configuration changes are logged for audit purposes</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}


