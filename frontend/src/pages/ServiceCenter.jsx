import React, { useState, useEffect, useMemo } from 'react'
import { 
  FiActivity, FiAlertTriangle, FiTool, FiBookOpen, FiBarChart, 
  FiRefreshCw, FiSettings, FiClock, FiCheckCircle, 
  FiXCircle, FiAlertCircle, FiTrendingUp, FiTrendingDown,
  FiZap, FiWifi, FiThermometer, FiShield, FiCreditCard,
  FiSearch, FiFilter, FiDownload, FiEye, FiEdit,
  FiPlus, FiMoreVertical, FiMessageSquare, FiCalendar,
  FiMapPin, FiUser, FiStar, FiPhone, FiMail
} from 'react-icons/fi'
import { useTheme } from '../App'
import FaultCodesTab from '../components/FaultCodesTab'
import MaintenanceTab from '../components/MaintenanceTab'
import TroubleshootingTab from '../components/TroubleshootingTab'
import OCPPSecurityManager from '../components/OCPPSecurityManager'
import OCPPConfigurationManager from '../components/OCPPConfigurationManager'
import OCPPCertificateManager from '../components/OCPPCertificateManager'
import OCPPReservationManager from '../components/OCPPReservationManager'

export default function ServiceCenter() {
  const { isDark } = useTheme()
  const [activeTab, setActiveTab] = useState('dashboard')
  const [refreshInterval, setRefreshInterval] = useState(5000)
  const [isAutoRefresh, setIsAutoRefresh] = useState(true)
  const [lastUpdate, setLastUpdate] = useState(new Date())

  // Demo data for all components
  const [faultCodes, setFaultCodes] = useState([
    {
      id: 'E001',
      code: 'E001',
      title: 'Communication Error',
      description: 'Charging station unable to communicate with central system',
      severity: 'Critical',
      status: 'Active',
      site: 'Ängelholm',
      connector: 'C1',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      technician: 'John Smith',
      estimatedFix: '2 hours',
      requiredParts: ['Communication Module', 'Network Cable'],
      resolutionSteps: [
        'Check network connectivity',
        'Replace communication module',
        'Test system communication',
        'Verify data transmission'
      ],
      category: 'Communication',
      priority: 'High'
    },
    {
      id: 'E002',
      code: 'E002',
      title: 'Power Supply Fault',
      description: 'Insufficient power supply to charging connector',
      severity: 'High',
      status: 'Investigating',
      site: 'Farhult',
      connector: 'C2',
      timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
      technician: 'Sarah Johnson',
      estimatedFix: '4 hours',
      requiredParts: ['Power Supply Unit', 'Fuse Set'],
      resolutionSteps: [
        'Check power supply voltage',
        'Replace faulty power supply',
        'Test charging functionality',
        'Monitor power stability'
      ],
      category: 'Electrical',
      priority: 'High'
    },
    {
      id: 'E003',
      code: 'E003',
      title: 'Thermal Overload',
      description: 'Charging connector temperature exceeds safe limits',
      severity: 'Medium',
      status: 'Resolved',
      site: 'Höganäs',
      connector: 'C3',
      timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000),
      technician: 'Mike Wilson',
      estimatedFix: '1 hour',
      requiredParts: ['Thermal Sensor', 'Cooling Fan'],
      resolutionSteps: [
        'Check thermal sensors',
        'Replace cooling fan',
        'Test temperature monitoring',
        'Verify safe operation'
      ],
      category: 'Thermal',
      priority: 'Medium'
    },
    {
      id: 'E004',
      code: 'E004',
      title: 'Safety System Fault',
      description: 'Emergency stop system activation detected',
      severity: 'Critical',
      status: 'Active',
      site: 'Ängelholm',
      connector: 'C4',
      timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000),
      technician: 'Lisa Brown',
      estimatedFix: '3 hours',
      requiredParts: ['Safety Relay', 'Emergency Stop Button'],
      resolutionSteps: [
        'Check safety system status',
        'Replace emergency stop button',
        'Test safety protocols',
        'Verify system integrity'
      ],
      category: 'Safety',
      priority: 'Critical'
    },
    {
      id: 'E005',
      code: 'E005',
      title: 'Payment System Error',
      description: 'Payment terminal not responding to card transactions',
      severity: 'Medium',
      status: 'Investigating',
      site: 'Farhult',
      connector: 'C5',
      timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000),
      technician: 'David Lee',
      estimatedFix: '2 hours',
      requiredParts: ['Payment Terminal', 'Card Reader'],
      resolutionSteps: [
        'Check payment terminal status',
        'Replace card reader',
        'Test payment processing',
        'Verify transaction logging'
      ],
      category: 'Payment',
      priority: 'Medium'
    }
  ])

  const [maintenanceLogs, setMaintenanceLogs] = useState([
    {
      id: 'M001',
      type: 'Emergency',
      title: 'Power Supply Replacement',
      description: 'Emergency replacement of failed power supply unit',
      site: 'Ängelholm',
      technician: 'John Smith',
      startTime: new Date(Date.now() - 2 * 60 * 60 * 1000),
      endTime: new Date(Date.now() - 1 * 60 * 60 * 1000),
      duration: 60,
      cost: 450,
      status: 'Completed',
      tasks: [
        'Diagnose power supply failure',
        'Remove faulty power supply',
        'Install new power supply unit',
        'Test charging functionality',
        'Update maintenance records'
      ],
      parts: [
        { name: 'Power Supply Unit', cost: 300, quantity: 1 },
        { name: 'Installation Kit', cost: 50, quantity: 1 },
        { name: 'Labor', cost: 100, quantity: 1 }
      ],
      notes: 'Power supply failed due to voltage surge. New unit includes surge protection.'
    },
    {
      id: 'M002',
      type: 'Repair',
      title: 'Connector Maintenance',
      description: 'Routine maintenance and cleaning of charging connectors',
      site: 'Farhult',
      technician: 'Sarah Johnson',
      startTime: new Date(Date.now() - 4 * 60 * 60 * 1000),
      endTime: new Date(Date.now() - 3 * 60 * 60 * 1000),
      duration: 60,
      cost: 120,
      status: 'Completed',
      tasks: [
        'Clean charging connectors',
        'Check connector alignment',
        'Test charging functionality',
        'Update maintenance records'
      ],
      parts: [
        { name: 'Cleaning Supplies', cost: 20, quantity: 1 },
        { name: 'Labor', cost: 100, quantity: 1 }
      ],
      notes: 'All connectors cleaned and tested. No issues found.'
    },
    {
      id: 'M003',
      type: 'Preventive',
      title: 'Monthly System Check',
      description: 'Monthly preventive maintenance and system health check',
      site: 'Höganäs',
      technician: 'Mike Wilson',
      startTime: new Date(Date.now() - 6 * 60 * 60 * 1000),
      endTime: new Date(Date.now() - 5 * 60 * 60 * 1000),
      duration: 60,
      cost: 200,
      status: 'Completed',
      tasks: [
        'Check all system components',
        'Test communication systems',
        'Verify safety systems',
        'Update firmware',
        'Generate maintenance report'
      ],
      parts: [
        { name: 'Labor', cost: 200, quantity: 1 }
      ],
      notes: 'All systems operating normally. Firmware updated to latest version.'
    }
  ])

  const [troubleshootingGuides, setTroubleshootingGuides] = useState([
    {
      id: 'T001',
      title: 'Charging Station Not Responding',
      category: 'Power',
      priority: 'High',
      symptoms: [
        'Charging station appears offline',
        'No LED indicators active',
        'No response to user input',
        'Communication timeout errors'
      ],
      possibleCauses: [
        'Power supply failure',
        'Main circuit breaker tripped',
        'Network connectivity issues',
        'Firmware corruption',
        'Hardware component failure'
      ],
      solutions: [
        {
          step: 1,
          action: 'Check Power Supply',
          description: 'Verify that the charging station is receiving power from the main supply',
          details: 'Use a multimeter to check voltage at the main power input. Should read 400V AC for three-phase or 230V AC for single-phase.'
        },
        {
          step: 2,
          action: 'Reset Circuit Breaker',
          description: 'Check and reset the main circuit breaker if it has tripped',
          details: 'Locate the main circuit breaker panel and ensure the breaker for the charging station is in the ON position.'
        },
        {
          step: 3,
          action: 'Check Network Connection',
          description: 'Verify network connectivity and communication status',
          details: 'Check network cables and ensure the charging station can communicate with the central system.'
        },
        {
          step: 4,
          action: 'Perform System Reset',
          description: 'Reset the charging station to factory defaults if other steps fail',
          details: 'Use the maintenance menu to perform a system reset. This will restore default settings.'
        }
      ],
      estimatedTime: '30-60 minutes',
      requiredTools: ['Multimeter', 'Network Cable Tester', 'Screwdriver Set'],
      safetyNotes: 'Always ensure power is disconnected before performing electrical work. Use appropriate PPE.'
    },
    {
      id: 'T002',
      title: 'Slow Charging Performance',
      category: 'Performance',
      priority: 'Medium',
      symptoms: [
        'Charging speed significantly slower than expected',
        'Power output below rated capacity',
        'Intermittent charging interruptions',
        'High temperature warnings'
      ],
      possibleCauses: [
        'Thermal throttling due to overheating',
        'Power supply voltage drop',
        'Connector wear or damage',
        'Vehicle charging system issues',
        'Grid power limitations'
      ],
      solutions: [
        {
          step: 1,
          action: 'Check Thermal Status',
          description: 'Monitor charging station temperature and cooling systems',
          details: 'Check if cooling fans are operating and thermal sensors are functioning properly.'
        },
        {
          step: 2,
          action: 'Verify Power Output',
          description: 'Test actual power output versus rated capacity',
          details: 'Use power monitoring tools to verify the charging station is delivering expected power levels.'
        },
        {
          step: 3,
          action: 'Inspect Connectors',
          description: 'Check charging connectors for wear, damage, or contamination',
          details: 'Visually inspect connectors and clean if necessary. Replace if damaged.'
        },
        {
          step: 4,
          action: 'Test with Different Vehicle',
          description: 'Verify if the issue is vehicle-specific or station-specific',
          details: 'Test charging with a different vehicle to isolate the problem source.'
        }
      ],
      estimatedTime: '45-90 minutes',
      requiredTools: ['Thermal Camera', 'Power Analyzer', 'Connector Cleaning Kit'],
      safetyNotes: 'Allow station to cool down before inspection. Use thermal imaging to identify hot spots.'
    },
    {
      id: 'T003',
      title: 'Payment Processing Issues',
      category: 'Payment',
      priority: 'Medium',
      symptoms: [
        'Payment terminal not responding',
        'Card reader errors',
        'Transaction failures',
        'Payment system timeout'
      ],
      possibleCauses: [
        'Payment terminal hardware failure',
        'Network connectivity issues',
        'Card reader malfunction',
        'Software configuration errors',
        'Payment processor service issues'
      ],
      solutions: [
        {
          step: 1,
          action: 'Check Terminal Status',
          description: 'Verify payment terminal power and display status',
          details: 'Ensure the payment terminal is powered on and displaying properly.'
        },
        {
          step: 2,
          action: 'Test Network Connection',
          description: 'Verify network connectivity for payment processing',
          details: 'Check network cables and test connectivity to payment processor servers.'
        },
        {
          step: 3,
          action: 'Clean Card Reader',
          description: 'Clean the card reader to remove debris or contamination',
          details: 'Use appropriate cleaning materials to clean the card reader slot.'
        },
        {
          step: 4,
          action: 'Restart Payment System',
          description: 'Restart the payment processing system',
          details: 'Use the maintenance menu to restart the payment system and reinitialize connections.'
        }
      ],
      estimatedTime: '20-40 minutes',
      requiredTools: ['Network Cable Tester', 'Card Reader Cleaning Kit', 'Screwdriver Set'],
      safetyNotes: 'Ensure payment system is properly secured before maintenance. Follow PCI compliance guidelines.'
    }
  ])


  // Real-time data simulation
  useEffect(() => {
    if (!isAutoRefresh) return

    const interval = setInterval(() => {
      setLastUpdate(new Date())
      // Simulate real-time updates
      console.log('Service Center data refreshed at:', new Date().toLocaleTimeString())
    }, refreshInterval)

    return () => clearInterval(interval)
  }, [isAutoRefresh, refreshInterval])

  // Calculate key metrics
  const keyMetrics = useMemo(() => {
    const activeFaults = faultCodes.filter(f => f.status === 'Active').length
    const criticalFaults = faultCodes.filter(f => f.severity === 'Critical').length
    const resolvedFaults = faultCodes.filter(f => f.status === 'Resolved').length
    const totalMaintenanceCost = maintenanceLogs.reduce((sum, log) => sum + log.cost, 0)
    const averageResolutionTime = 2.5 // Default average resolution time

    return {
      activeFaults,
      criticalFaults,
      resolvedFaults,
      totalMaintenanceCost,
      averageResolutionTime
    }
  }, [faultCodes, maintenanceLogs])

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: FiActivity },
    { id: 'faults', label: 'Fault Codes', icon: FiAlertTriangle },
    { id: 'maintenance', label: 'Maintenance', icon: FiTool },
    { id: 'troubleshooting', label: 'Troubleshooting', icon: FiBookOpen },
    { id: 'security', label: 'OCPP Security', icon: FiShield },
    { id: 'configuration', label: 'OCPP Configuration', icon: FiSettings },
    { id: 'certificates', label: 'OCPP Certificates', icon: FiShield },
    { id: 'reservations', label: 'OCPP Reservations', icon: FiCalendar },
    { id: 'analytics', label: 'Analytics', icon: FiBarChart }
  ]

  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardTab metrics={keyMetrics} faultCodes={faultCodes} isDark={isDark} />
      case 'faults':
        return <FaultCodesTab faultCodes={faultCodes} setFaultCodes={setFaultCodes} isDark={isDark} />
      case 'maintenance':
        return <MaintenanceTab maintenanceLogs={maintenanceLogs} setMaintenanceLogs={setMaintenanceLogs} isDark={isDark} />
      case 'troubleshooting':
        return <TroubleshootingTab guides={troubleshootingGuides} isDark={isDark} />
      case 'security':
        return <OCPPSecurityManager isDark={isDark} />
      case 'configuration':
        return <OCPPConfigurationManager isDark={isDark} />
      case 'certificates':
        return <OCPPCertificateManager isDark={isDark} />
      case 'reservations':
        return <OCPPReservationManager isDark={isDark} />
      case 'analytics':
        return <AnalyticsTab faultCodes={faultCodes} maintenanceLogs={maintenanceLogs} isDark={isDark} />
      default:
        return <DashboardTab metrics={keyMetrics} faultCodes={faultCodes} isDark={isDark} />
    }
  }

  return (
    <div className={`min-h-screen transition-colors ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>
      {/* Header */}
      <div className={`border-b transition-colors ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                Service Center
              </h1>
              <p className={`mt-1 text-sm ${isDark ? 'text-slate-400' : 'text-gray-600'}`}>
                Comprehensive fault management, maintenance tracking, and technician coordination
              </p>
            </div>
            
            <div className="flex items-center space-x-3">
              {/* Real-time Status */}
              <div className="flex items-center space-x-2">
                <div className="flex items-center space-x-1">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className={`text-sm ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                    Live
                  </span>
                </div>
                <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
                  Last update: {lastUpdate.toLocaleTimeString()}
                </span>
              </div>

              {/* Auto Refresh Controls */}
              <div className="flex items-center space-x-2">
                <label className={`text-sm ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                  Auto Refresh:
                </label>
                <button
                  onClick={() => setIsAutoRefresh(!isAutoRefresh)}
                  className={`px-3 py-1 rounded-lg text-sm transition-colors ${
                    isAutoRefresh
                      ? isDark
                        ? 'bg-green-600 text-white'
                        : 'bg-green-600 text-white'
                      : isDark
                        ? 'bg-slate-700 text-slate-300'
                        : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {isAutoRefresh ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Refresh Interval */}
              <select
                value={refreshInterval}
                onChange={(e) => setRefreshInterval(Number(e.target.value))}
                className={`px-3 py-1 border rounded-lg text-sm transition-colors ${
                  isDark
                    ? 'bg-slate-800 border-slate-600 text-white'
                    : 'bg-white border-gray-300 text-gray-900'
                }`}
              >
                <option value={5000}>5s</option>
                <option value={10000}>10s</option>
                <option value={30000}>30s</option>
                <option value={60000}>1m</option>
              </select>

              {/* Manual Refresh */}
              <button
                onClick={() => setLastUpdate(new Date())}
                className={`p-2 rounded-lg border transition-colors ${
                  isDark
                    ? 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                    : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
                title="Refresh Now"
              >
                <FiRefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className={`border-b transition-colors ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
        <div className="px-6">
          <div className="flex space-x-1">
            {tabs.map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 px-4 py-3 border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? isDark
                        ? 'border-blue-500 text-blue-400'
                        : 'border-blue-600 text-blue-600'
                      : isDark
                        ? 'border-transparent text-slate-400 hover:text-slate-200'
                        : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {renderTabContent()}
      </div>
    </div>
  )
}

// Dashboard Tab Component
function DashboardTab({ metrics, faultCodes, isDark }) {
  const recentActivity = [
    {
      id: 1,
      type: 'fault',
      message: 'New critical fault E004 detected at Ängelholm',
      timestamp: new Date(Date.now() - 10 * 60 * 1000),
      severity: 'Critical'
    },
    {
      id: 2,
      type: 'maintenance',
      message: 'Maintenance M001 completed by John Smith',
      timestamp: new Date(Date.now() - 30 * 60 * 1000),
      severity: 'Info'
    },
    {
      id: 3,
      type: 'technician',
      message: 'Sarah Johnson assigned to fault E002',
      timestamp: new Date(Date.now() - 45 * 60 * 1000),
      severity: 'Info'
    },
    {
      id: 4,
      type: 'fault',
      message: 'Fault E003 resolved at Höganäs',
      timestamp: new Date(Date.now() - 60 * 60 * 1000),
      severity: 'Success'
    }
  ]

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm font-medium transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Active Faults</p>
              <p className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{metrics.activeFaults}</p>
            </div>
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
              isDark ? 'bg-red-900/50' : 'bg-red-100'
            }`}>
              <FiAlertTriangle className={`w-4 h-4 transition-colors ${
                isDark ? 'text-red-300' : 'text-red-600'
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
              }`}>Critical Faults</p>
              <p className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{metrics.criticalFaults}</p>
            </div>
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
              isDark ? 'bg-orange-900/50' : 'bg-orange-100'
            }`}>
              <FiXCircle className={`w-4 h-4 transition-colors ${
                isDark ? 'text-orange-300' : 'text-orange-600'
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
              }`}>Avg Resolution</p>
              <p className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{metrics.averageResolutionTime.toFixed(1)}h</p>
            </div>
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
              isDark ? 'bg-green-900/50' : 'bg-green-100'
            }`}>
              <FiClock className={`w-4 h-4 transition-colors ${
                isDark ? 'text-green-300' : 'text-green-600'
              }`} />
            </div>
          </div>
        </div>
      </div>

      {/* System Health */}
      <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <h3 className={`text-lg font-semibold mb-4 transition-colors ${
          isDark ? 'text-white' : 'text-gray-900'
        }`}>System Health</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex items-center space-x-3">
            <div className={`p-2 rounded-lg ${isDark ? 'bg-green-900/50' : 'bg-green-100'}`}>
              <FiWifi className={`w-5 h-5 ${isDark ? 'text-green-300' : 'text-green-600'}`} />
            </div>
            <div>
              <p className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Communication</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-green-400' : 'text-green-600'
              }`}>Healthy</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <div className={`p-2 rounded-lg ${isDark ? 'bg-green-900/50' : 'bg-green-100'}`}>
              <FiZap className={`w-5 h-5 ${isDark ? 'text-green-300' : 'text-green-600'}`} />
            </div>
            <div>
              <p className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Power</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-green-400' : 'text-green-600'
              }`}>Stable</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <div className={`p-2 rounded-lg ${isDark ? 'bg-yellow-900/50' : 'bg-yellow-100'}`}>
              <FiThermometer className={`w-5 h-5 ${isDark ? 'text-yellow-300' : 'text-yellow-600'}`} />
            </div>
            <div>
              <p className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Thermal</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-yellow-400' : 'text-yellow-600'
              }`}>Warning</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <div className={`p-2 rounded-lg ${isDark ? 'bg-green-900/50' : 'bg-green-100'}`}>
              <FiShield className={`w-5 h-5 ${isDark ? 'text-green-300' : 'text-green-600'}`} />
            </div>
            <div>
              <p className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Safety</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-green-400' : 'text-green-600'
              }`}>Active</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <h3 className={`text-lg font-semibold mb-4 transition-colors ${
          isDark ? 'text-white' : 'text-gray-900'
        }`}>Recent Activity</h3>
        <div className="space-y-3">
          {recentActivity.map((activity) => (
            <div key={activity.id} className="flex items-center space-x-3">
              <div className={`p-2 rounded-lg ${
                activity.severity === 'Critical' ? (isDark ? 'bg-red-900/50' : 'bg-red-100') :
                activity.severity === 'Success' ? (isDark ? 'bg-green-900/50' : 'bg-green-100') :
                isDark ? 'bg-blue-900/50' : 'bg-blue-100'
              }`}>
                {activity.severity === 'Critical' ? (
                  <FiAlertTriangle className={`w-4 h-4 ${isDark ? 'text-red-300' : 'text-red-600'}`} />
                ) : activity.severity === 'Success' ? (
                  <FiCheckCircle className={`w-4 h-4 ${isDark ? 'text-green-300' : 'text-green-600'}`} />
                ) : (
                  <FiActivity className={`w-4 h-4 ${isDark ? 'text-blue-300' : 'text-blue-600'}`} />
                )}
              </div>
              <div className="flex-1">
                <p className={`text-sm transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>{activity.message}</p>
                <p className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-500'
                }`}>{activity.timestamp.toLocaleTimeString()}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Placeholder components for other tabs (to be implemented)



function AnalyticsTab({ faultCodes, maintenanceLogs, isDark }) {
  // Calculate analytics data
  const analyticsData = useMemo(() => {
    const totalFaults = faultCodes.length
    const activeFaults = faultCodes.filter(f => f.status === 'Active').length
    const resolvedFaults = faultCodes.filter(f => f.status === 'Resolved').length
    const criticalFaults = faultCodes.filter(f => f.severity === 'Critical').length
    
    const totalMaintenanceCost = maintenanceLogs.reduce((sum, log) => sum + log.cost, 0)
    const emergencyMaintenance = maintenanceLogs.filter(log => log.type === 'Emergency').length
    const preventiveMaintenance = maintenanceLogs.filter(log => log.type === 'Preventive').length
    
    return {
      totalFaults,
      activeFaults,
      resolvedFaults,
      criticalFaults,
      totalMaintenanceCost,
      emergencyMaintenance,
      preventiveMaintenance
    }
  }, [faultCodes, maintenanceLogs])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`text-lg font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Analytics & Reporting</h3>
          <p className={`text-sm transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>Comprehensive analytics and performance insights for service operations</p>
        </div>
        <div className="flex items-center space-x-3">
          <button className={`px-4 py-2 rounded-lg border transition-colors ${
            isDark
              ? 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
              : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
          }`}>
            <FiDownload className="w-4 h-4 mr-2 inline" />
            Export Report
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm font-medium transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Total Faults</p>
              <p className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{analyticsData.totalFaults}</p>
            </div>
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
              isDark ? 'bg-red-900/50' : 'bg-red-100'
            }`}>
              <FiAlertTriangle className={`w-4 h-4 transition-colors ${
                isDark ? 'text-red-300' : 'text-red-600'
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
              }`}>Resolution Rate</p>
              <p className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{analyticsData.totalFaults > 0 ? Math.round((analyticsData.resolvedFaults / analyticsData.totalFaults) * 100) : 0}%</p>
            </div>
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
              isDark ? 'bg-green-900/50' : 'bg-green-100'
            }`}>
              <FiCheckCircle className={`w-4 h-4 transition-colors ${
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
              }`}>Maintenance Cost</p>
              <p className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK' }).format(analyticsData.totalMaintenanceCost)}</p>
            </div>
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
              isDark ? 'bg-blue-900/50' : 'bg-blue-100'
            }`}>
              <FiDollarSign className={`w-4 h-4 transition-colors ${
                isDark ? 'text-blue-300' : 'text-blue-600'
              }`} />
            </div>
          </div>
        </div>

      </div>

      {/* Charts and Detailed Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Fault Analysis */}
        <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <h4 className={`text-lg font-semibold mb-4 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Fault Analysis</h4>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Active Faults</span>
              <span className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{analyticsData.activeFaults}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Critical Faults</span>
              <span className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{analyticsData.criticalFaults}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Resolved Faults</span>
              <span className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{analyticsData.resolvedFaults}</span>
            </div>
          </div>
        </div>

        {/* Maintenance Analysis */}
        <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <h4 className={`text-lg font-semibold mb-4 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Maintenance Analysis</h4>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Emergency Maintenance</span>
              <span className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{analyticsData.emergencyMaintenance}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Preventive Maintenance</span>
              <span className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{analyticsData.preventiveMaintenance}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Total Cost</span>
              <span className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK' }).format(analyticsData.totalMaintenanceCost)}</span>
            </div>
          </div>
        </div>
      </div>

    </div>
  )
}

