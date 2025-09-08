import React, { useState, useEffect } from 'react'
import { IoClose } from 'react-icons/io5'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'

export default function SessionDetailModal({ sessionId, isOpen, onClose }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (isOpen && sessionId) {
      fetchSessionDetails()
    }
  }, [isOpen, sessionId])

  const fetchSessionDetails = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const response = await fetch(`/api/sessions/${sessionId}`)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      
      const data = await response.json()
      setSession(data.session)
    } catch (error) {
      console.error('Error fetching session details:', error)
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A'
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) return 'Invalid date'
      
      return date.toLocaleString('sv-SE', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      })
    } catch (error) {
      console.error('Error formatting date:', error)
      return 'Error'
    }
  }

  const formatDuration = (startTime, endTime) => {
    if (!startTime) return 'N/A'
    try {
      const start = new Date(startTime)
      if (isNaN(start.getTime())) return 'Invalid date'
      
      if (!endTime) return 'Ongoing'
      const end = new Date(endTime)
      if (isNaN(end.getTime())) return 'Invalid end date'
      
      const diffMs = end - start
      if (diffMs < 0) return 'Invalid duration'
      
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
      const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
      return `${diffHours}h ${diffMinutes}m`
    } catch (error) {
      console.error('Error formatting duration:', error)
      return 'Error'
    }
  }

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="text-sm text-gray-600 mb-1">
            Time: {(label * 0.5).toFixed(1)} minutes
          </p>
          <p className="text-sm text-blue-600">
            Power: {payload[0]?.value?.toFixed(1)} kW
          </p>
          <p className="text-sm text-green-600">
            SoC: {payload[1]?.value?.toFixed(1)}%
          </p>
        </div>
      )
    }
    return null
  }

  if (!isOpen) return null

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
    >
      <div 
        className="bg-white rounded-xl shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-2xl font-semibold text-gray-900">Session Details</h2>
            <p className="text-gray-600">Power output timeline and session information</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <IoClose className="w-6 h-6 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          {loading && (
            <div className="flex items-center justify-center h-64">
              <div className="text-slate-500">Loading session details...</div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <p className="text-red-800">Error loading session: {error}</p>
            </div>
          )}

          {session && (
            <>
              {/* Session Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Session ID</h3>
                  <p className="text-lg font-semibold text-gray-900">{session.id}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Vehicle</h3>
                  <p className="text-lg font-semibold text-gray-900">{session.vehicle}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Connector</h3>
                  <p className="text-lg font-semibold text-gray-900">{session.connectorId}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Status</h3>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    session.status === 'completed' ? 'bg-green-100 text-green-800' :
                    session.status === 'charging' ? 'bg-blue-100 text-blue-800' :
                    session.status === 'stopped' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {session.status}
                  </span>
                </div>
              </div>

              {/* Session Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Start Time</h3>
                  <p className="text-sm text-gray-900">{formatDate(session.startTime)}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Duration</h3>
                  <p className="text-sm text-gray-900">{formatDuration(session.startTime, session.endTime)}</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Energy Added</h3>
                  <p className="text-sm text-gray-900">{session.totalEnergy?.toFixed(2)} kWh</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Initial SoC</h3>
                  <p className="text-sm text-gray-900">{session.initialSOC}%</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Final SoC</h3>
                  <p className="text-sm text-gray-900">{session.currentSOC}%</p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Max Power</h3>
                  <p className="text-sm text-gray-900">{session.maxPower} kW</p>
                </div>
              </div>

              {/* Two Column Layout for Timeline and Activity */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                {/* Power Timeline Graph */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Power Output Timeline</h3>
                    <div className="flex items-center space-x-4 text-sm">
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                        <span className="text-gray-600">Power (kW)</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                        <span className="text-gray-600">SoC (%)</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={session.timelineData || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis 
                          dataKey="time" 
                          stroke="#6b7280"
                          fontSize={12}
                          tickFormatter={(value) => `${(value * 0.5).toFixed(1)}m`}
                        />
                        <YAxis 
                          yAxisId="power"
                          orientation="left"
                          stroke="#3b82f6"
                          fontSize={12}
                          domain={[0, 'dataMax + 10']}
                          tickFormatter={(value) => `${value}kW`}
                        />
                        <YAxis 
                          yAxisId="soc"
                          orientation="right"
                          stroke="#10b981"
                          fontSize={12}
                          domain={[0, 100]}
                          tickFormatter={(value) => `${value}%`}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <Line
                          yAxisId="power"
                          type="monotone"
                          dataKey="power"
                          stroke="#3b82f6"
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 4, fill: '#3b82f6' }}
                        />
                        <Line
                          yAxisId="soc"
                          type="monotone"
                          dataKey="soc"
                          stroke="#10b981"
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 4, fill: '#10b981' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Activity Timeline */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Activity Timeline</h3>
                  
                  <div className="h-80 overflow-y-auto">
                    <div className="relative">
                      {/* Timeline line */}
                      <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-300"></div>
                      
                      {session.sessionEvents && session.sessionEvents.length > 0 ? (
                        session.sessionEvents.map((event, index) => (
                          <div key={index} className="relative flex items-start mb-4">
                            {/* Timeline dot */}
                            <div className={`absolute left-3 w-2 h-2 rounded-full border-2 border-white ${
                              event.type === 'error' ? 'bg-red-500' :
                              event.type === 'warning' ? 'bg-yellow-500' :
                              event.type === 'success' ? 'bg-green-500' :
                              'bg-blue-500'
                            }`}></div>
                            
                            {/* Event content */}
                            <div className="ml-8 flex-1">
                              <div className="flex items-center justify-between">
                                <h4 className="text-sm font-medium text-gray-900">{event.event}</h4>
                                <span className="text-xs text-gray-500">
                                  {new Date(event.timestamp).toLocaleTimeString()}
                                </span>
                              </div>
                              <p className="text-xs text-gray-600 mt-1">{event.details}</p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-8 text-gray-500">
                          <p>No activity events recorded</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Fault Codes and Logs */}
              {session.faultCodes && session.faultCodes.length > 0 && (
                <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Fault Codes & Logs</h3>
                  
                  <div className="space-y-4">
                    {session.faultCodes.map((fault, index) => (
                      <div key={index} className={`border rounded-lg p-4 ${
                        fault.severity === 'error' ? 'border-red-200 bg-red-50' :
                        fault.severity === 'warning' ? 'border-yellow-200 bg-yellow-50' :
                        'border-gray-200 bg-gray-50'
                      }`}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center space-x-3">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              fault.severity === 'error' ? 'bg-red-100 text-red-800' :
                              fault.severity === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {fault.code}
                            </span>
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              fault.resolved ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {fault.resolved ? 'Resolved' : 'Active'}
                            </span>
                          </div>
                          <span className="text-xs text-gray-500">
                            {new Date(fault.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700">{fault.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
