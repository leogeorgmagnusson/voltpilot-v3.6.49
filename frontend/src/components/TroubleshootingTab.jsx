import React, { useState, useMemo } from 'react'
import { 
  FiSearch, FiX, FiPlus, FiDownload, FiEye, FiEdit, FiBookOpen, 
  FiAlertTriangle, FiCheckCircle, FiClock, FiTool, FiZap,
  FiThermometer, FiShield, FiCreditCard, FiWifi, FiArrowRight,
  FiChevronDown, FiChevronRight, FiList, FiSquare
} from 'react-icons/fi'

export default function TroubleshootingTab({ guides, isDark }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCategory, setFilterCategory] = useState('all')
  const [filterPriority, setFilterPriority] = useState('all')
  const [selectedGuide, setSelectedGuide] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [expandedSteps, setExpandedSteps] = useState({})

  const filteredGuides = useMemo(() => {
    return guides.filter(guide => {
      const matchesSearch = guide.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           guide.symptoms.some(symptom => symptom.toLowerCase().includes(searchTerm.toLowerCase())) ||
                           guide.possibleCauses.some(cause => cause.toLowerCase().includes(searchTerm.toLowerCase()))
      const matchesCategory = filterCategory === 'all' || guide.category === filterCategory
      const matchesPriority = filterPriority === 'all' || guide.priority === filterPriority
      
      return matchesSearch && matchesCategory && matchesPriority
    })
  }, [guides, searchTerm, filterCategory, filterPriority])

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'High': return isDark ? 'text-red-300 bg-red-900/50' : 'text-red-600 bg-red-100'
      case 'Medium': return isDark ? 'text-yellow-300 bg-yellow-900/50' : 'text-yellow-600 bg-yellow-100'
      case 'Low': return isDark ? 'text-green-300 bg-green-900/50' : 'text-green-600 bg-green-100'
      default: return isDark ? 'text-slate-300 bg-slate-700' : 'text-gray-600 bg-gray-100'
    }
  }

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'Power': return <FiZap className="w-4 h-4" />
      case 'Performance': return <FiSquare className="w-4 h-4" />
      case 'Payment': return <FiCreditCard className="w-4 h-4" />
      case 'Communication': return <FiWifi className="w-4 h-4" />
      case 'Thermal': return <FiThermometer className="w-4 h-4" />
      case 'Safety': return <FiShield className="w-4 h-4" />
      default: return <FiTool className="w-4 h-4" />
    }
  }

  const handleGuideClick = (guide) => {
    setSelectedGuide(guide)
    setShowModal(true)
  }

  const toggleStepExpansion = (stepIndex) => {
    setExpandedSteps(prev => ({
      ...prev,
      [stepIndex]: !prev[stepIndex]
    }))
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`text-lg font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Troubleshooting Guides</h3>
          <p className={`text-sm transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>Step-by-step solutions for common charging station issues</p>
        </div>
        <div className="flex items-center space-x-3">
          <button className={`px-4 py-2 rounded-lg border transition-colors ${
            isDark
              ? 'bg-blue-600 border-blue-500 text-white hover:bg-blue-700'
              : 'bg-blue-600 border-blue-500 text-white hover:bg-blue-700'
          }`}>
            <FiPlus className="w-4 h-4 mr-2 inline" />
            Add Guide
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="relative">
            <FiSearch className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 ${
              isDark ? 'text-slate-400' : 'text-gray-400'
            }`} />
            <input
              type="text"
              placeholder="Search guides..."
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
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
              isDark
                ? 'bg-slate-800 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-900'
            }`}
          >
            <option value="all">All Categories</option>
            <option value="Power">Power</option>
            <option value="Performance">Performance</option>
            <option value="Payment">Payment</option>
            <option value="Communication">Communication</option>
            <option value="Thermal">Thermal</option>
            <option value="Safety">Safety</option>
          </select>

          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
              isDark
                ? 'bg-slate-800 border-slate-600 text-white'
                : 'bg-white border-gray-300 text-gray-900'
            }`}
          >
            <option value="all">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <button
            onClick={() => {
              setSearchTerm('')
              setFilterCategory('all')
              setFilterPriority('all')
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

      {/* Troubleshooting Guides Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredGuides.map((guide) => (
          <div
            key={guide.id}
            onClick={() => handleGuideClick(guide)}
            className={`rounded-lg shadow-sm border p-6 cursor-pointer transition-all duration-200 hover:shadow-lg hover:scale-105 ${
              isDark ? 'bg-slate-800 border-slate-700 hover:border-slate-600' : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className={`p-2 rounded-lg ${
                  isDark ? 'bg-slate-700' : 'bg-gray-100'
                }`}>
                  {getCategoryIcon(guide.category)}
                </div>
                <div>
                  <h4 className={`text-lg font-semibold transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{guide.title}</h4>
                  <p className={`text-sm transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-500'
                  }`}>{guide.category}</p>
                </div>
              </div>
              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getPriorityColor(guide.priority)}`}>
                {guide.priority}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <h5 className={`text-sm font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>Symptoms:</h5>
                <ul className="list-disc list-inside space-y-1 mt-1">
                  {guide.symptoms.slice(0, 2).map((symptom, index) => (
                    <li key={index} className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>{symptom}</li>
                  ))}
                  {guide.symptoms.length > 2 && (
                    <li className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>+{guide.symptoms.length - 2} more symptoms</li>
                  )}
                </ul>
              </div>

              <div className="flex items-center justify-between">
                <div className={`flex items-center ${isDark ? 'text-slate-200' : 'text-gray-600'}`}>
                  <FiClock className="w-4 h-4 mr-2" />
                  <span className="text-sm">{guide.estimatedTime}</span>
                </div>
                <div className={`flex items-center ${isDark ? 'text-slate-200' : 'text-gray-600'}`}>
                  <FiTool className="w-4 h-4 mr-2" />
                  <span className="text-sm">{guide.solutions.length} steps</span>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <span className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-500'
                }`}>
                  {guide.requiredTools.length} tools required
                </span>
                <button className={`p-1 rounded transition-colors ${
                  isDark ? 'text-blue-400 hover:bg-slate-700' : 'text-blue-600 hover:bg-gray-100'
                }`}>
                  <FiEye className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Troubleshooting Guide Detail Modal */}
      {showModal && selectedGuide && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className={`rounded-lg shadow-xl max-w-6xl w-full mx-4 max-h-[90vh] overflow-y-auto transition-colors ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'
          }`}>
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-3">
                  <div className={`p-3 rounded-lg ${
                    isDark ? 'bg-slate-700' : 'bg-gray-100'
                  }`}>
                    {getCategoryIcon(selectedGuide.category)}
                  </div>
                  <div>
                    <h3 className={`text-xl font-semibold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{selectedGuide.title}</h3>
                    <div className="flex items-center space-x-2 mt-1">
                      <span className={`text-sm transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-500'
                      }`}>{selectedGuide.category}</span>
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getPriorityColor(selectedGuide.priority)}`}>
                        {selectedGuide.priority} Priority
                      </span>
                    </div>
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
                {/* Left Column - Problem Analysis */}
                <div className="space-y-6">
                  <div>
                    <h4 className={`text-lg font-semibold mb-3 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>Problem Analysis</h4>
                    
                    <div className="mb-4">
                      <h5 className={`text-sm font-medium mb-2 transition-colors ${
                        isDark ? 'text-slate-300' : 'text-gray-700'
                      }`}>Symptoms</h5>
                      <ul className="list-disc list-inside space-y-1">
                        {selectedGuide.symptoms.map((symptom, index) => (
                          <li key={index} className={`text-sm transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>{symptom}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h5 className={`text-sm font-medium mb-2 transition-colors ${
                        isDark ? 'text-slate-300' : 'text-gray-700'
                      }`}>Possible Causes</h5>
                      <ul className="list-disc list-inside space-y-1">
                        {selectedGuide.possibleCauses.map((cause, index) => (
                          <li key={index} className={`text-sm transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>{cause}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div>
                    <h4 className={`text-lg font-semibold mb-3 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>Requirements</h4>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <h5 className={`text-sm font-medium mb-2 transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-700'
                        }`}>Estimated Time</h5>
                        <p className={`text-sm transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{selectedGuide.estimatedTime}</p>
                      </div>
                      <div>
                        <h5 className={`text-sm font-medium mb-2 transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-700'
                        }`}>Required Tools</h5>
                        <div className="flex flex-wrap gap-1">
                          {selectedGuide.requiredTools.map((tool, index) => (
                            <span
                              key={index}
                              className={`px-2 py-1 text-xs rounded-full ${
                                isDark ? 'bg-blue-900/50 text-blue-200' : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {tool}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h5 className={`text-sm font-medium mb-2 transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Safety Notes</h5>
                    <p className={`text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{selectedGuide.safetyNotes}</p>
                  </div>
                </div>

                {/* Right Column - Solution Steps */}
                <div>
                  <h4 className={`text-lg font-semibold mb-3 transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>Solution Steps</h4>
                  
                  <div className="space-y-4">
                    {selectedGuide.solutions.map((solution, index) => (
                      <div
                        key={index}
                        className={`rounded-lg border transition-colors ${
                          isDark ? 'bg-slate-700 border-slate-600' : 'bg-gray-50 border-gray-200'
                        }`}
                      >
                        <button
                          onClick={() => toggleStepExpansion(index)}
                          className={`w-full p-4 text-left flex items-center justify-between transition-colors ${
                            isDark ? 'hover:bg-slate-600' : 'hover:bg-gray-100'
                          }`}
                        >
                          <div className="flex items-center space-x-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
                              isDark ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-600'
                            }`}>
                              {solution.step}
                            </div>
                            <div>
                              <h5 className={`font-medium transition-colors ${
                                isDark ? 'text-white' : 'text-gray-900'
                              }`}>{solution.action}</h5>
                              <p className={`text-sm transition-colors ${
                                isDark ? 'text-slate-400' : 'text-gray-500'
                              }`}>{solution.description}</p>
                            </div>
                          </div>
                          {expandedSteps[index] ? (
                            <FiChevronDown className={`w-5 h-5 transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-500'
                            }`} />
                          ) : (
                            <FiChevronRight className={`w-5 h-5 transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-500'
                            }`} />
                          )}
                        </button>
                        
                        {expandedSteps[index] && (
                          <div className={`px-4 pb-4 border-t transition-colors ${
                            isDark ? 'border-slate-600' : 'border-gray-200'
                          }`}>
                            <div className="pt-4">
                              <h6 className={`text-sm font-medium mb-2 transition-colors ${
                                isDark ? 'text-slate-300' : 'text-gray-700'
                              }`}>Detailed Instructions</h6>
                              <p className={`text-sm transition-colors ${
                                isDark ? 'text-white' : 'text-gray-900'
                              }`}>{solution.details}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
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
                  Edit Guide
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
