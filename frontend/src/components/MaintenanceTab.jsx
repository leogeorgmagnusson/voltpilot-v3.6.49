import React, { useState, useMemo } from 'react'
import { 
  FiSearch, FiX, FiPlus, FiDownload, FiEye, FiEdit, FiTool, 
  FiClock, FiDollarSign, FiUser, FiMapPin, FiCheckCircle,
  FiAlertTriangle, FiSettings, FiCalendar
} from 'react-icons/fi'

export default function MaintenanceTab({ maintenanceLogs, setMaintenanceLogs, isDark }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterTechnician, setFilterTechnician] = useState('all')
  const [selectedLog, setSelectedLog] = useState(null)
  const [showModal, setShowModal] = useState(false)

  const filteredLogs = useMemo(() => {
    return maintenanceLogs.filter(log => {
      const matchesSearch = log.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           log.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           log.site.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           log.technician.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesType = filterType === 'all' || log.type === filterType
      const matchesStatus = filterStatus === 'all' || log.status === filterStatus
      const matchesTechnician = filterTechnician === 'all' || log.technician === filterTechnician
      
      return matchesSearch && matchesType && matchesStatus && matchesTechnician
    })
  }, [maintenanceLogs, searchTerm, filterType, filterStatus, filterTechnician])

  const getTypeColor = (type) => {
    switch (type) {
      case 'Emergency': return isDark ? 'text-red-300 bg-red-900/50' : 'text-red-600 bg-red-100'
      case 'Repair': return isDark ? 'text-orange-300 bg-orange-900/50' : 'text-orange-600 bg-orange-100'
      case 'Preventive': return isDark ? 'text-green-300 bg-green-900/50' : 'text-green-600 bg-green-100'
      default: return isDark ? 'text-slate-300 bg-slate-700' : 'text-gray-600 bg-gray-100'
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'Completed': return isDark ? 'text-green-300 bg-green-900/50' : 'text-green-600 bg-green-100'
      case 'In Progress': return isDark ? 'text-yellow-300 bg-yellow-900/50' : 'text-yellow-600 bg-yellow-100'
      case 'Scheduled': return isDark ? 'text-blue-300 bg-blue-900/50' : 'text-blue-600 bg-blue-100'
      default: return isDark ? 'text-slate-300 bg-slate-700' : 'text-gray-600 bg-gray-100'
    }
  }

  const getTypeIcon = (type) => {
    switch (type) {
      case 'Emergency': return <FiAlertTriangle className="w-4 h-4" />
      case 'Repair': return <FiSettings className="w-4 h-4" />
      case 'Preventive': return <FiTool className="w-4 h-4" />
      default: return <FiTool className="w-4 h-4" />
    }
  }

  const handleLogClick = (log) => {
    setSelectedLog(log)
    setShowModal(true)
  }

  const formatDuration = (minutes) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }

  const formatCost = (cost) => {
    return new Intl.NumberFormat('sv-SE', {
      style: 'currency',
      currency: 'SEK'
    }).format(cost)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`text-lg font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Maintenance Logs</h3>
          <p className={`text-sm transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>Track and manage maintenance activities with comprehensive cost analysis</p>
        </div>
        <div className="flex items-center space-x-3">
          <button className={`px-4 py-2 rounded-lg border transition-colors ${
            isDark
              ? 'bg-blue-600 border-blue-500 text-white hover:bg-blue-700'
              : 'bg-blue-600 border-blue-500 text-white hover:bg-blue-700'
          }`}>
            <FiPlus className="w-4 h-4 mr-2 inline" />
            Add Log
          </button>
          <button className={`px-4 py-2 rounded-lg border transition-colors ${
            isDark
              ? 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
              : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
          }`}>
            <FiDownload className="w-4 h-4 mr-2 inline" />
            Export
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className={`rounded-lg shadow-sm border p-4 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="relative">
            <FiSearch className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 ${
              isDark ? 'text-slate-400' : 'text-gray-400'
            }`} />
            <input
              type="text"
              placeholder="Search maintenance..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`pl-10 pr-4 py-2 w-full border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                isDark
                  ? 'bg-slate-800 border-slate-600 text-white placeholder-slate-200'
                  : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500'
              }`}
            />
          </div>
          
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
              isDark
                ? 'bg-slate-800 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-900'
            }`}
          >
            <option value="all">All Types</option>
            <option value="Emergency">Emergency</option>
            <option value="Repair">Repair</option>
            <option value="Preventive">Preventive</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
              isDark
                ? 'bg-slate-800 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-900'
            }`}
          >
            <option value="all">All Status</option>
            <option value="Completed">Completed</option>
            <option value="In Progress">In Progress</option>
            <option value="Scheduled">Scheduled</option>
          </select>

          <select
            value={filterTechnician}
            onChange={(e) => setFilterTechnician(e.target.value)}
            className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
              isDark
                ? 'bg-slate-800 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-900'
            }`}
          >
            <option value="all">All Technicians</option>
            <option value="John Smith">John Smith</option>
            <option value="Sarah Johnson">Sarah Johnson</option>
            <option value="Mike Wilson">Mike Wilson</option>
            <option value="Lisa Brown">Lisa Brown</option>
            <option value="David Lee">David Lee</option>
          </select>

          <button
            onClick={() => {
              setSearchTerm('')
              setFilterType('all')
              setFilterStatus('all')
              setFilterTechnician('all')
            }}
            className={`px-4 py-2 border rounded-lg transition-colors ${
              isDark
                ? 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <FiX className="w-4 h-4 mr-2 inline" />
            Clear
          </button>
        </div>
      </div>

      {/* Maintenance Logs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredLogs.map((log) => (
          <div
            key={log.id}
            onClick={() => handleLogClick(log)}
            className={`rounded-lg shadow-sm border p-6 cursor-pointer transition-all duration-200 hover:shadow-lg hover:scale-105 ${
              isDark ? 'bg-slate-800 border-slate-700 hover:border-slate-600' : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className={`p-2 rounded-lg ${
                  isDark ? 'bg-slate-700' : 'bg-gray-100'
                }`}>
                  {getTypeIcon(log.type)}
                </div>
                <div>
                  <h4 className={`text-lg font-semibold transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{log.title}</h4>
                  <p className={`text-sm transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-500'
                  }`}>{log.id}</p>
                </div>
              </div>
              <div className="flex flex-col items-end space-y-1">
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getTypeColor(log.type)}`}>
                  {log.type}
                </span>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(log.status)}`}>
                  {log.status}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <div className={`flex items-center ${isDark ? 'text-slate-200' : 'text-gray-600'}`}>
                <FiMapPin className="w-4 h-4 mr-2" />
                <span className="text-sm">{log.site}</span>
              </div>
              
              <div className={`flex items-center ${isDark ? 'text-slate-200' : 'text-gray-600'}`}>
                <FiUser className="w-4 h-4 mr-2" />
                <span className="text-sm">{log.technician}</span>
              </div>
              
              <div className={`flex items-center ${isDark ? 'text-slate-200' : 'text-gray-600'}`}>
                <FiClock className="w-4 h-4 mr-2" />
                <span className="text-sm">{formatDuration(log.duration)}</span>
              </div>
              
              <div className={`flex items-center ${isDark ? 'text-slate-200' : 'text-gray-600'}`}>
                <FiDollarSign className="w-4 h-4 mr-2" />
                <span className="text-sm">{formatCost(log.cost)}</span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-600'
              }`}>{log.description}</p>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <div className={`text-xs transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-500'
              }`}>
                {log.startTime.toLocaleDateString()} - {log.endTime.toLocaleDateString()}
              </div>
              <button className={`p-1 rounded transition-colors ${
                isDark ? 'text-blue-400 hover:bg-slate-700' : 'text-blue-600 hover:bg-gray-100'
              }`}>
                <FiEye className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Maintenance Detail Modal */}
      {showModal && selectedLog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className={`rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto transition-colors ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
          }`}>
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-3">
                  <div className={`p-3 rounded-lg ${
                    isDark ? 'bg-slate-700' : 'bg-gray-100'
                  }`}>
                    {getTypeIcon(selectedLog.type)}
                  </div>
                  <div>
                    <h3 className={`text-xl font-semibold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{selectedLog.title}</h3>
                    <p className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-500'
                    }`}>{selectedLog.id}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowModal(false)}
                  className={`p-2 rounded-lg transition-colors ${
                    isDark ? 'text-slate-400 hover:bg-slate-700' : 'text-gray-400 hover:bg-gray-100'
                  }`}
                >
                  <FiX className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Column */}
                <div className="space-y-6">
                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Description</label>
                    <p className={`text-sm mt-1 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{selectedLog.description}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-300' : 'text-gray-700'
                      }`}>Type</label>
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getTypeColor(selectedLog.type)}`}>
                        {selectedLog.type}
                      </span>
                    </div>
                    <div>
                      <label className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-300' : 'text-gray-700'
                      }`}>Status</label>
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(selectedLog.status)}`}>
                        {selectedLog.status}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-300' : 'text-gray-700'
                      }`}>Site</label>
                      <p className={`text-sm transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{selectedLog.site}</p>
                    </div>
                    <div>
                      <label className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-300' : 'text-gray-700'
                      }`}>Technician</label>
                      <p className={`text-sm transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{selectedLog.technician}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-300' : 'text-gray-700'
                      }`}>Duration</label>
                      <p className={`text-sm transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{formatDuration(selectedLog.duration)}</p>
                    </div>
                    <div>
                      <label className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-300' : 'text-gray-700'
                      }`}>Total Cost</label>
                      <p className={`text-sm font-semibold transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{formatCost(selectedLog.cost)}</p>
                    </div>
                  </div>

                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Time Period</label>
                    <p className={`text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {selectedLog.startTime.toLocaleString()} - {selectedLog.endTime.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Right Column */}
                <div className="space-y-6">
                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Tasks Completed</label>
                    <ul className="list-disc list-inside space-y-1 mt-2">
                      {selectedLog.tasks.map((task, index) => (
                        <li key={index} className={`text-sm transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{task}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Parts Used</label>
                    <div className="mt-2 space-y-2">
                      {selectedLog.parts.map((part, index) => (
                        <div key={index} className={`flex justify-between items-center p-2 rounded-lg ${
                          isDark ? 'bg-slate-700' : 'bg-gray-100'
                        }`}>
                          <span className={`text-sm transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>{part.name}</span>
                          <div className="text-right">
                            <span className={`text-sm font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{formatCost(part.cost)}</span>
                            <span className={`text-xs transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-500'
                            }`}> x{part.quantity}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Notes</label>
                    <p className={`text-sm mt-1 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{selectedLog.notes}</p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button
                  onClick={() => setShowModal(false)}
                  className={`px-4 py-2 border rounded-lg transition-colors ${
                    isDark
                      ? 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                      : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  Close
                </button>
                <button className={`px-4 py-2 rounded-lg transition-colors ${
                  isDark
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}>
                  <FiEdit className="w-4 h-4 mr-2 inline" />
                  Edit Log
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
