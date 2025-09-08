import React, { useState, useEffect } from 'react'
import SessionDetailModal from '../components/SessionDetailModal'
import { useTheme } from '../App'
import { useUser } from '../contexts/UserContext'
import SettingsButton from '../components/SettingsButton'
import { getApiUrl } from '../utils/api'

export default function Sessions() {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [initialLoading, setInitialLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalSessions, setTotalSessions] = useState(0)
  const [statusFilter, setStatusFilter] = useState('')
  const [selectedSessionId, setSelectedSessionId] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const { isDark } = useTheme()
  const { hasPermission } = useUser()
  
  // Sessions settings
  const [settings, setSettings] = useState({
    autoRefresh: true,
    refreshInterval: 60, // 60 seconds (less frequent)
    showCompletedSessions: true,
    defaultPageSize: 20,
    enableNotifications: true
  })

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        await fetchSessions()
        // Remove artificial delay - show content immediately when data is ready
        setInitialLoading(false)
      } catch (error) {
        setInitialLoading(false)
      }
    }
    
    if (initialLoading) {
      loadInitialData()
    } else {
      fetchSessions()
    }
  }, [currentPage, statusFilter, initialLoading])

  // Auto-refresh sessions (less frequent to reduce annoyance)
  useEffect(() => {
    if (settings.autoRefresh && !initialLoading) {
      const interval = setInterval(() => {
        // Only refresh if page is visible and user is active
        if (document.visibilityState === 'visible') {
          fetchSessions()
        }
      }, settings.refreshInterval * 1000) // Use user-configurable interval
      return () => clearInterval(interval)
    }
  }, [settings.autoRefresh, settings.refreshInterval, initialLoading])

  const fetchSessions = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: currentPage,
        limit: 50,
        ...(statusFilter && { status: statusFilter })
      })
      
      const response = await fetch(getApiUrl(`/api/sessions?${params}`))
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      
      const data = await response.json()
      
      // Only update if data has actually changed to prevent unnecessary re-renders
      setSessions(prevSessions => {
        const newSessions = data.sessions || []
        if (JSON.stringify(prevSessions) !== JSON.stringify(newSessions)) {
          return newSessions
        }
        return prevSessions // No change, keep existing data
      })
      
      setTotalPages(data.totalPages || 1)
      setTotalSessions(data.total || 0)
    } catch (error) {
      console.error('Error fetching sessions:', error)
      setSessions([])
      setTotalPages(1)
      setTotalSessions(0)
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

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800'
      case 'charging': return 'bg-blue-100 text-blue-800'
      case 'stopped': return 'bg-yellow-100 text-yellow-800'
      case 'unknown': return 'bg-gray-100 text-gray-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const handleSessionClick = (sessionId) => {
    setSelectedSessionId(sessionId)
    setIsModalOpen(true)
  }

  // Sessions settings configuration
  const sessionsSettings = [
    {
      label: 'Auto Refresh',
      description: 'Automatically refresh session data',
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
      label: 'Show Completed Sessions',
      description: 'Display completed charging sessions',
      type: 'toggle',
      value: settings.showCompletedSessions,
      onChange: (value) => setSettings(prev => ({ ...prev, showCompletedSessions: value }))
    },
    {
      label: 'Default Page Size',
      description: 'Number of sessions per page',
      type: 'select',
      value: settings.defaultPageSize,
      onChange: (value) => setSettings(prev => ({ ...prev, defaultPageSize: parseInt(value) })),
      options: [
        { value: 10, label: '10 sessions' },
        { value: 20, label: '20 sessions' },
        { value: 50, label: '50 sessions' },
        { value: 100, label: '100 sessions' }
      ]
    },
    {
      label: 'Enable Notifications',
      description: 'Show alerts for session events',
      type: 'toggle',
      value: settings.enableNotifications,
      onChange: (value) => setSettings(prev => ({ ...prev, enableNotifications: value }))
    }
  ]

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setSelectedSessionId(null)
  }

  if (loading) {
    return (
      <div className={`flex items-center justify-center h-64 transition-colors ${
        isDark ? 'bg-slate-900' : 'bg-slate-50'
      }`}>
        <div className={`transition-colors ${
          isDark ? 'text-slate-400' : 'text-slate-500'
        }`}>Loading sessions...</div>
      </div>
    )
  }

  if (initialLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center transition-colors ${
        isDark ? 'bg-slate-900' : 'bg-gray-50'
      }`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className={`mt-4 transition-colors ${
            isDark ? 'text-slate-300' : 'text-gray-600'
          }`}>Loading Sessions...</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`min-h-screen transition-colors ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>
      {/* Header */}
      <div className={`border-b px-6 py-4 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between">
          <div>
            <h1 className={`text-2xl font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Charging Sessions</h1>
            <p className={`transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>Monitor and manage all charging sessions</p>
          </div>
          <div className="flex items-center space-x-4">
            <SettingsButton 
              settings={sessionsSettings}
              hasAccess={hasPermission('sessionsSettings')}
              className="border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <div className="flex items-center space-x-2">
              <span className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Status Filter:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent transition-colors ${
                  isDark 
                    ? 'bg-slate-700 border-slate-600 text-white' 
                    : 'bg-white border-gray-300 text-gray-900'
                }`}
              >
                <option value="">All Status</option>
                <option value="completed">Completed</option>
                <option value="charging">Charging</option>
                <option value="stopped">Stopped</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Sessions Table */}
      <div className="p-6">
        <div className={`rounded-xl shadow-sm border overflow-hidden transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className={`transition-colors ${
                isDark ? 'bg-slate-700' : 'bg-slate-50'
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
                    Connector
                  </th>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Start Time
                  </th>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Duration
                  </th>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Energy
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
                {sessions.map((session) => (
                  <tr 
                    key={session.id} 
                    className={`cursor-pointer transition-colors ${
                      isDark ? 'hover:bg-slate-700' : 'hover:bg-slate-50'
                    }`}
                    onClick={() => handleSessionClick(session.id)}
                  >
                    <td className={`px-6 py-4 whitespace-nowrap text-sm font-medium transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {session.id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ${
                        isDark 
                          ? 'bg-slate-600 text-slate-200' 
                          : 'bg-slate-100 text-slate-800'
                      }`}>
                        {session.connectorId}
                      </span>
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {formatDate(session.startTime)}
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {formatDuration(session.startTime, session.endTime)}
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {session.totalEnergy ? `${session.totalEnergy.toFixed(2)} kWh` : 'N/A'}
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
          </div>
        </div>

        {/* Pagination */}
        <div className="mt-6 flex items-center justify-between">
          <div className="text-sm text-gray-700">
            Showing {((currentPage - 1) * 50) + 1} to {Math.min(currentPage * 50, totalSessions)} of {totalSessions} results
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed focus:ring-2 focus:ring-slate-500 focus:border-transparent"
            >
              Previous
            </button>
            <span className="px-3 py-2 text-sm text-gray-700">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed focus:ring-2 focus:ring-slate-500 focus:border-transparent"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Session Detail Modal */}
      <SessionDetailModal
        sessionId={selectedSessionId}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
      />
    </div>
  )
}
