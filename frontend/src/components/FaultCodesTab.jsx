import React, { useState, useMemo } from 'react'
import { 
  FiSearch, FiX, FiPlus, FiDownload, FiEye, FiEdit, FiWifi, 
  FiZap, FiThermometer, FiShield, FiCreditCard, FiAlertTriangle 
} from 'react-icons/fi'

export default function FaultCodesTab({ faultCodes, setFaultCodes, isDark }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterSeverity, setFilterSeverity] = useState('all')
  const [filterCategory, setFilterCategory] = useState('all')
  const [selectedFault, setSelectedFault] = useState(null)
  const [showModal, setShowModal] = useState(false)

  const filteredFaults = useMemo(() => {
    return faultCodes.filter(fault => {
      const matchesSearch = fault.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           fault.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           fault.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           fault.site.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesStatus = filterStatus === 'all' || fault.status === filterStatus
      const matchesSeverity = filterSeverity === 'all' || fault.severity === filterSeverity
      const matchesCategory = filterCategory === 'all' || fault.category === filterCategory
      
      return matchesSearch && matchesStatus && matchesSeverity && matchesCategory
    })
  }, [faultCodes, searchTerm, filterStatus, filterSeverity, filterCategory])

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'Critical': return isDark ? 'text-red-300 bg-red-900/50' : 'text-red-600 bg-red-100'
      case 'High': return isDark ? 'text-orange-300 bg-orange-900/50' : 'text-orange-600 bg-orange-100'
      case 'Medium': return isDark ? 'text-yellow-300 bg-yellow-900/50' : 'text-yellow-600 bg-yellow-100'
      case 'Low': return isDark ? 'text-blue-300 bg-blue-900/50' : 'text-blue-600 bg-blue-100'
      default: return isDark ? 'text-slate-300 bg-slate-700' : 'text-gray-600 bg-gray-100'
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'Active': return isDark ? 'text-red-300 bg-red-900/50' : 'text-red-600 bg-red-100'
      case 'Investigating': return isDark ? 'text-yellow-300 bg-yellow-900/50' : 'text-yellow-600 bg-yellow-100'
      case 'Resolved': return isDark ? 'text-green-300 bg-green-900/50' : 'text-green-600 bg-green-100'
      default: return isDark ? 'text-slate-300 bg-slate-700' : 'text-gray-600 bg-gray-100'
    }
  }

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'Communication': return <FiWifi className="w-4 h-4" />
      case 'Electrical': return <FiZap className="w-4 h-4" />
      case 'Thermal': return <FiThermometer className="w-4 h-4" />
      case 'Safety': return <FiShield className="w-4 h-4" />
      case 'Payment': return <FiCreditCard className="w-4 h-4" />
      default: return <FiAlertTriangle className="w-4 h-4" />
    }
  }

  const handleFaultClick = (fault) => {
    setSelectedFault(fault)
    setShowModal(true)
  }

  const handleStatusChange = (faultId, newStatus) => {
    setFaultCodes(prev => prev.map(fault => 
      fault.id === faultId ? { ...fault, status: newStatus } : fault
    ))
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`text-lg font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Fault Codes Management</h3>
          <p className={`text-sm transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>Monitor and manage charging station faults with advanced filtering</p>
        </div>
        <div className="flex items-center space-x-3">
          <button className={`px-4 py-2 rounded-lg border transition-colors ${
            isDark
              ? 'bg-blue-600 border-blue-500 text-white hover:bg-blue-700'
              : 'bg-blue-600 border-blue-500 text-white hover:bg-blue-700'
          }`}>
            <FiPlus className="w-4 h-4 mr-2 inline" />
            Add Fault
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
              placeholder="Search faults..."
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
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
              isDark
                ? 'bg-slate-800 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-900'
            }`}
          >
            <option value="all">All Status</option>
            <option value="Active">Active</option>
            <option value="Investigating">Investigating</option>
            <option value="Resolved">Resolved</option>
          </select>

          <select
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value)}
            className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
              isDark
                ? 'bg-slate-800 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-900'
            }`}
          >
            <option value="all">All Severity</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
              isDark
                ? 'bg-slate-800 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-900'
            }`}
          >
            <option value="all">All Categories</option>
            <option value="Communication">Communication</option>
            <option value="Electrical">Electrical</option>
            <option value="Thermal">Thermal</option>
            <option value="Safety">Safety</option>
            <option value="Payment">Payment</option>
          </select>

          <button
            onClick={() => {
              setSearchTerm('')
              setFilterStatus('all')
              setFilterSeverity('all')
              setFilterCategory('all')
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

      {/* Fault Codes List */}
      <div className={`rounded-lg shadow-sm border transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className={`border-b transition-colors ${
              isDark ? 'border-slate-700' : 'border-gray-200'
            }`}>
              <tr>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>Fault Code</th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>Description</th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>Severity</th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>Status</th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>Site</th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>Technician</th>
                <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-500'
                }`}>Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y transition-colors ${
              isDark ? 'divide-slate-700' : 'divide-gray-200'
            }`}>
              {filteredFaults.map((fault) => (
                <tr key={fault.id} className={`hover:transition-colors ${
                  isDark ? 'hover:bg-slate-700/50' : 'hover:bg-gray-50'
                }`}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className={`p-2 rounded-lg mr-3 ${
                        isDark ? 'bg-slate-700' : 'bg-gray-100'
                      }`}>
                        {getCategoryIcon(fault.category)}
                      </div>
                      <div>
                        <div className={`text-sm font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{fault.code}</div>
                        <div className={`text-sm transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-500'
                        }`}>{fault.category}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className={`text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{fault.title}</div>
                    <div className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-500'
                    }`}>{fault.description}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getSeverityColor(fault.severity)}`}>
                      {fault.severity}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(fault.status)}`}>
                      {fault.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className={`text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{fault.site}</div>
                    <div className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-500'
                    }`}>{fault.connector}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className={`text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{fault.technician}</div>
                    <div className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-500'
                    }`}>{fault.estimatedFix}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleFaultClick(fault)}
                        className={`p-1 rounded transition-colors ${
                          isDark ? 'text-blue-400 hover:bg-slate-700' : 'text-blue-600 hover:bg-gray-100'
                        }`}
                        title="View Details"
                      >
                        <FiEye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleStatusChange(fault.id, fault.status === 'Active' ? 'Investigating' : 'Resolved')}
                        className={`p-1 rounded transition-colors ${
                          isDark ? 'text-green-400 hover:bg-slate-700' : 'text-green-600 hover:bg-gray-100'
                        }`}
                        title="Update Status"
                      >
                        <FiEdit className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fault Detail Modal */}
      {showModal && selectedFault && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className={`rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto transition-colors ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
          }`}>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className={`text-lg font-semibold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>Fault Details - {selectedFault.code}</h3>
                <button
                  onClick={() => setShowModal(false)}
                  className={`p-2 rounded-lg transition-colors ${
                    isDark ? 'text-slate-400 hover:bg-slate-700' : 'text-gray-400 hover:bg-gray-100'
                  }`}
                >
                  <FiX className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Title</label>
                    <p className={`text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{selectedFault.title}</p>
                  </div>
                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Category</label>
                    <p className={`text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{selectedFault.category}</p>
                  </div>
                </div>

                <div>
                  <label className={`text-sm font-medium transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>Description</label>
                  <p className={`text-sm transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{selectedFault.description}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Severity</label>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getSeverityColor(selectedFault.severity)}`}>
                      {selectedFault.severity}
                    </span>
                  </div>
                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Status</label>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(selectedFault.status)}`}>
                      {selectedFault.status}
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
                    }`}>{selectedFault.site} - {selectedFault.connector}</p>
                  </div>
                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Technician</label>
                    <p className={`text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{selectedFault.technician}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Estimated Fix Time</label>
                    <p className={`text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{selectedFault.estimatedFix}</p>
                  </div>
                  <div>
                    <label className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Timestamp</label>
                    <p className={`text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{selectedFault.timestamp.toLocaleString()}</p>
                  </div>
                </div>

                <div>
                  <label className={`text-sm font-medium transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>Required Parts</label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {selectedFault.requiredParts.map((part, index) => (
                      <span
                        key={index}
                        className={`px-2 py-1 text-xs rounded-full ${
                          isDark ? 'bg-blue-900/50 text-blue-200' : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {part}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={`text-sm font-medium transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>Resolution Steps</label>
                  <ol className="list-decimal list-inside space-y-1 mt-1">
                    {selectedFault.resolutionSteps.map((step, index) => (
                      <li key={index} className={`text-sm transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{step}</li>
                    ))}
                  </ol>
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
                <button
                  onClick={() => handleStatusChange(selectedFault.id, selectedFault.status === 'Active' ? 'Investigating' : 'Resolved')}
                  className={`px-4 py-2 rounded-lg transition-colors ${
                    isDark
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  Update Status
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}




