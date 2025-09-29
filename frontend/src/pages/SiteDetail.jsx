import React, { useState, useEffect } from 'react'
import { FiArrowLeft, FiMapPin, FiZap, FiUsers, FiClock, FiTrendingUp, FiPhone, FiMail, FiSettings, FiAlertCircle, FiCheckCircle, FiXCircle, FiRefreshCw, FiActivity, FiDollarSign, FiBattery, FiWifi, FiCalendar } from 'react-icons/fi'
import { LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'
import { useTheme } from '../App'
import { getApiUrl } from '../utils/api'
import { sendRemoteStartTransaction } from '../utils/ocppCommands'

export default function SiteDetail() {
  const [site, setSite] = useState(null)
  const [initialLoading, setInitialLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')
  const [connectors, setConnectors] = useState([])
  const [powerData, setPowerData] = useState([])
  const [sessionData, setSessionData] = useState([])
  const [revenueData, setRevenueData] = useState([])
  const [alerts, setAlerts] = useState([])
  const [refreshing, setRefreshing] = useState(false)
  const { isDark } = useTheme()

  // Get site ID from URL
  const siteId = window.location.pathname.split('/')[2]

  // Sample site data
  const demoSites = {
    1: {
      id: 1,
      name: 'Ängelholm',
      description: 'Ängelholm charging location',
      address: 'Åkerslundsgatan 46, 262 73 Ängelholm',
      operator: 'Espa',
      coordinates: [56.2431, 12.8617],
      type: 'hub',
      status: 'active',
      totalConnectors: 6,
      availableConnectors: 4,
      activeSessions: 0,
      totalPower: 150,
      currentPower: 0,
      utilizationRate: 83,
      lastUpdated: new Date().toISOString(),
      features: ['Fast Charging', 'Payment Terminal', 'Restrooms', 'WiFi'],
      operatingHours: '24/7',
      contactInfo: {
        phone: '+46 431 00 00 00',
        email: 'angelholm@espa.se'
      },
      statistics: {
        totalSessions: 1247,
        totalEnergy: 15680,
        avgSessionDuration: 45,
        successRate: 98.5
      }
    },
    2: {
      id: 2,
      name: 'Farhult',
      description: 'Farhult charging location',
      address: 'Farhultsvägen 111, 263 93 Farhult',
      operator: 'WATTR',
      coordinates: [56.2500, 12.8700],
      type: 'satellite',
      status: 'active',
      totalConnectors: 6,
      availableConnectors: 3,
      activeSessions: 0,
      totalPower: 120,
      currentPower: 0,
      utilizationRate: 92,
      lastUpdated: new Date().toISOString(),
      features: ['Satellite Charging', 'Mobile App', 'Reservation System'],
      operatingHours: '06:00 - 22:00',
      contactInfo: {
        phone: '+46 431 00 00 01',
        email: 'farhult@wattr.se'
      },
      statistics: {
        totalSessions: 892,
        totalEnergy: 11240,
        avgSessionDuration: 38,
        successRate: 97.2
      }
    },
    3: {
      id: 3,
      name: 'Höganäs',
      description: 'Höganäs charging location',
      address: 'Centralgatan 45, 263 31 Höganäs',
      operator: 'Circle K',
      coordinates: [56.2000, 12.5500],
      type: 'hub',
      status: 'active',
      totalConnectors: 6,
      availableConnectors: 6,
      activeSessions: 0,
      totalPower: 150,
      currentPower: 0,
      utilizationRate: 0,
      lastUpdated: new Date().toISOString(),
      features: ['Ultra-Fast Charging', 'Convenience Store', 'Restaurant', 'Parking'],
      operatingHours: '24/7',
      contactInfo: {
        phone: '+46 42 00 00 02',
        email: 'hoganas@circlek.se'
      },
      statistics: {
        totalSessions: 634,
        totalEnergy: 8940,
        avgSessionDuration: 52,
        successRate: 96.8
      }
    }
  }

  // Sample connector data
  const demoConnectors = {
    1: [
      { id: 1, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 2, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 3, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 4, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 5, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 6, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null }
    ],
    2: [
      { id: 1, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 2, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 3, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 4, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 5, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 6, status: 'available', vehicle: null, power: 0, soc: null, energy: 0, startTime: null }
    ],
    3: [
      { id: 1, status: 'maintenance', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 2, status: 'maintenance', vehicle: null, power: 0, soc: null, energy: 0, startTime: null },
      { id: 3, status: 'maintenance', vehicle: null, power: 0, soc: null, energy: 0, startTime: null }
    ]
  }

  // Generate comprehensive analytics data
  const generatePowerData = () => {
    const data = []
    const now = new Date()
    
    for (let i = 23; i >= 0; i--) {
      const hour = new Date(now.getTime() - i * 60 * 60 * 1000)
      const basePower = site?.currentPower || 0
      const variation = Math.random() * 20 - 10 // ±10% variation
      const power = Math.max(0, basePower + variation)
      
      data.push({
        time: hour.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        power: Math.round(power),
        sessions: 0,
        energy: Math.round(power * 0.8 + Math.random() * 20), // kWh
        utilization: Math.round((Math.random() * 40) + 30) // 30-70%
      })
    }
    return data
  }

  const generateSessionData = () => {
    const data = []
    const now = new Date()
    
    for (let i = 6; i >= 0; i--) {
      const day = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
      data.push({
        day: day.toLocaleDateString('en-US', { weekday: 'short' }),
        sessions: 0,
        energy: Math.floor(Math.random() * 500) + 200,
        revenue: Math.floor(Math.random() * 1000) + 500,
        avgDuration: Math.floor(Math.random() * 30) + 30
      })
    }
    return data
  }

  const generateRevenueData = () => {
    const data = []
    const now = new Date()
    
    for (let i = 29; i >= 0; i--) {
      const day = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
      data.push({
        date: day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        revenue: Math.floor(Math.random() * 2000) + 800,
        sessions: 0,
        energy: Math.floor(Math.random() * 800) + 300
      })
    }
    return data
  }

  const generateAlerts = () => {
    return [
      {
        id: 1,
        type: 'warning',
        message: 'High utilization detected on Connector 2',
        timestamp: new Date(Date.now() - 15 * 60 * 1000),
        resolved: false
      },
      {
        id: 2,
        type: 'info',
        message: 'Maintenance scheduled for tomorrow 2:00 AM',
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
        resolved: false
      },
      {
        id: 3,
        type: 'success',
        message: 'Connector 4 back online',
        timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
        resolved: true
      }
    ]
  }

  useEffect(() => {
    const loadSiteData = async () => {
      try {
        // Try to fetch real site data from API first
        const response = await fetch(getApiUrl('/api/sites'))
        if (response.ok) {
          const data = await response.json()
          const siteData = data.sites.find(site => site.id === siteId)
          if (siteData) {
            console.log('Loading SiteDetail with real data:', siteData)
            setSite(siteData)
            // Convert API connectors to the format expected by the component
            const apiConnectors = siteData.connectors || []
            setConnectors(apiConnectors.map(connector => ({
              id: connector.id,
              status: connector.status,
              power: connector.power || 0,
              temperature: 22, // Default temperature
              voltage: connector.voltage || 400,
              current: connector.current || 0,
              session: connector.session,
              errorCode: connector.errorCode,
              lastUpdate: connector.lastUpdate
            })))
            setPowerData(generatePowerData())
            setSessionData(generateSessionData())
            setRevenueData(generateRevenueData())
            setAlerts(generateAlerts())
            setInitialLoading(false)
            return
          }
        }
      } catch (error) {
        console.log('API not available, using demo data:', error.message)
      }
      
      // Fallback to demo data if API is not available or site not found
      const siteData = demoSites[siteId]
      if (siteData) {
        setSite(siteData)
        setConnectors(demoConnectors[siteId] || [])
        setPowerData(generatePowerData())
        setSessionData(generateSessionData())
        setRevenueData(generateRevenueData())
        setAlerts(generateAlerts())
      }
      setInitialLoading(false)
    }
    
    loadSiteData()
  }, [siteId])

  // Auto-refresh data every 30 seconds
  useEffect(() => {
    if (!site) return

    const interval = setInterval(() => {
      setRefreshing(true)
      setPowerData(generatePowerData())
      setSessionData(generateSessionData())
      setRevenueData(generateRevenueData())
      setAlerts(generateAlerts())
      setTimeout(() => setRefreshing(false), 1000)
    }, 30000)

    return () => clearInterval(interval)
  }, [site])

  const getStatusColor = (status) => {
    if (isDark) {
      switch (status) {
        case 'charging': return 'bg-blue-900/50 text-blue-300'
        case 'available': return 'bg-green-900/50 text-green-300'
        case 'maintenance': return 'bg-yellow-900/50 text-yellow-300'
        case 'faulted': return 'bg-red-900/50 text-red-300'
        default: return 'bg-gray-800 text-gray-300'
      }
    } else {
      switch (status) {
        case 'charging': return 'bg-blue-100 text-blue-800'
        case 'available': return 'bg-green-100 text-green-800'
        case 'maintenance': return 'bg-yellow-100 text-yellow-800'
        case 'faulted': return 'bg-red-100 text-red-800'
        default: return 'bg-gray-100 text-gray-800'
      }
    }
  }

  const handleStartTransaction = async (connectorId) => {
    try {
      console.log(`Starting transaction for connector ${connectorId} on site ${siteId}`)
      const result = await sendRemoteStartTransaction(connectorId, "TEST_USER_001")
      if (result.success) {
        console.log('Transaction started successfully:', result)
        // Refresh the site data to show updated status
        window.location.reload()
      } else {
        console.error('Failed to start transaction:', result.error)
        alert(`Failed to start transaction: ${result.error}`)
      }
    } catch (error) {
      console.error('Error starting transaction:', error)
      alert(`Error starting transaction: ${error.message}`)
    }
  }

  const handleBackClick = () => {
    // Use proper React routing instead of direct window.location manipulation
    window.history.back()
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
          }`}>Loading Site Details...</p>
        </div>
      </div>
    )
  }

  if (!site) {
    return (
      <div className={`min-h-screen flex items-center justify-center transition-colors ${
        isDark ? 'bg-slate-900' : 'bg-gray-50'
      }`}>
        <div className="text-center">
          <FiAlertCircle className="w-12 h-12 mx-auto mb-4 text-red-500" />
          <h2 className={`text-xl font-semibold mb-2 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Site Not Found</h2>
          <p className={`mb-4 transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>The requested charging site could not be found.</p>
          <button
            onClick={handleBackClick}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Sites
          </button>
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
          <div className="flex items-center space-x-4">
            <button
              onClick={handleBackClick}
              className={`p-2 rounded-lg transition-colors ${
                isDark 
                  ? 'hover:bg-slate-700 text-slate-400' 
                  : 'hover:bg-gray-100 text-gray-600'
              }`}
            >
              <FiArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className={`text-2xl font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{site.name}</h1>
              <p className={`transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>{site.description}</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${
                site.status === 'active' ? 'bg-green-500 animate-pulse' :
                site.status === 'maintenance' ? 'bg-yellow-500' : 'bg-red-500'
              }`}></div>
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(site.status)}`}>
                {site.status}
              </span>
            </div>
            {refreshing && (
              <div className="flex items-center space-x-2 text-sm text-blue-600">
                <FiRefreshCw className="w-4 h-4 animate-spin" />
                <span>Updating...</span>
              </div>
            )}
            <button className={`p-2 rounded-lg transition-colors ${
              isDark 
                ? 'hover:bg-slate-700 text-slate-400' 
                : 'hover:bg-gray-100 text-gray-600'
            }`}>
              <FiSettings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className={`border-b px-6 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <nav className="flex space-x-8">
          {['overview', 'connectors', 'analytics', 'settings'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === tab
                  ? 'border-blue-500 text-blue-600'
                  : `border-transparent ${
                      isDark 
                        ? 'text-slate-400 hover:text-slate-300' 
                        : 'text-gray-500 hover:text-gray-700'
                    }`
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </nav>
      </div>

      {/* Main Content */}
      <div className="p-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Site Information */}
            <div className={`rounded-xl shadow-sm border p-6 transition-colors ${
              isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}>
              <h3 className={`text-lg font-semibold mb-4 transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Site Information</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="space-y-4">
                    <div>
                      <p className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Address</p>
                      <p className={`transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{site.address}</p>
                    </div>
                    <div>
                      <p className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Operator</p>
                      <p className={`transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{site.operator}</p>
                    </div>
                    <div>
                      <p className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Operating Hours</p>
                      <p className={`transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{site.operatingHours}</p>
                    </div>
                  </div>
                </div>
                
                <div>
                  <div className="space-y-4">
                    <div>
                      <p className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Contact Phone</p>
                      <p className={`transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{site.contactInfo.phone}</p>
                    </div>
                    <div>
                      <p className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Contact Email</p>
                      <p className={`transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{site.contactInfo.email}</p>
                    </div>
                    <div>
                      <p className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Features</p>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {site.features.map((feature, index) => (
                          <span
                            key={index}
                            className={`px-2 py-1 text-xs rounded transition-colors ${
                              isDark 
                                ? 'bg-slate-700 text-slate-300' 
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {feature}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
                isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>Total Sessions</p>
                    <p className={`text-2xl font-bold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{site.statistics.totalSessions.toLocaleString()}</p>
                  </div>
                  <FiUsers className={`w-8 h-8 transition-colors ${
                    isDark ? 'text-blue-400' : 'text-blue-600'
                  }`} />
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
                    }`}>{site.statistics.totalEnergy.toLocaleString()} kWh</p>
                  </div>
                  <FiZap className={`w-8 h-8 transition-colors ${
                    isDark ? 'text-green-400' : 'text-green-600'
                  }`} />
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
                    }`}>{site.statistics.avgSessionDuration} min</p>
                  </div>
                  <FiClock className={`w-8 h-8 transition-colors ${
                    isDark ? 'text-purple-400' : 'text-purple-600'
                  }`} />
                </div>
              </div>

              <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
                isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>Success Rate</p>
                    <p className={`text-2xl font-bold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{site.statistics.successRate}%</p>
                  </div>
                  <FiTrendingUp className={`w-8 h-8 transition-colors ${
                    isDark ? 'text-orange-400' : 'text-orange-600'
                  }`} />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'connectors' && (
          <div className={`rounded-xl shadow-sm border transition-colors ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            <div className={`p-6 border-b transition-colors ${
              isDark ? 'border-slate-700' : 'border-slate-200'
            }`}>
              <h3 className={`text-lg font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Connector Status</h3>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {connectors.map((connector) => (
                  <div
                    key={connector.id}
                    onClick={() => {
                      if (connector.status === 'Available' && site.id !== 'ocpp-test-site') {
                        handleStartTransaction(connector.id)
                      }
                    }}
                    className={`p-4 rounded-lg border transition-colors ${
                      site.id === 'ocpp-test-site' 
                        ? 'cursor-default' 
                        : 'cursor-pointer hover:shadow-md'
                    } ${
                      isDark 
                        ? 'bg-slate-700 border-slate-600 hover:bg-slate-600' 
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    } ${
                      connector.status === 'Available' && site.id !== 'ocpp-test-site' 
                        ? 'hover:border-green-300' 
                        : 'cursor-not-allowed opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h4 className={`font-semibold transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>Connector {connector.id}</h4>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(connector.status)}`}>
                        {connector.status}
                      </span>
                    </div>
                    
                    {connector.vehicle && (
                      <div className="space-y-2">
                        <div>
                          <p className={`text-sm transition-colors ${
                            isDark ? 'text-slate-400' : 'text-gray-600'
                          }`}>Vehicle</p>
                          <p className={`font-medium transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>{connector.vehicle}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className={`text-sm transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>Power</p>
                            <p className={`font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{connector.power} kW</p>
                          </div>
                          <div>
                            <p className={`text-sm transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>SOC</p>
                            <p className={`font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{connector.soc}%</p>
                          </div>
                        </div>
                        {connector.startTime && (
                          <div>
                            <p className={`text-sm transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>Started</p>
                            <p className={`font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{connector.startTime}</p>
                          </div>
                        )}
                      </div>
                    )}
                    
                    {connector.status === 'Available' && site.id !== 'ocpp-test-site' && (
                      <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-600">
                        <p className={`text-xs text-center transition-colors ${
                          isDark ? 'text-green-400' : 'text-green-600'
                        }`}>
                          Click to start charging
                        </p>
                      </div>
                    )}
                    {connector.status === 'Available' && site.id === 'ocpp-test-site' && (
                      <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-600">
                        <p className={`text-xs text-center transition-colors ${
                          isDark ? 'text-blue-400' : 'text-blue-600'
                        }`}>
                          Auto testing via OCPP
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="space-y-6">
            {/* Analytics Overview Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
                isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>Today's Sessions</p>
                    <p className={`text-2xl font-bold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{sessionData[0]?.sessions || 0}</p>
                  </div>
                  <FiActivity className={`w-8 h-8 transition-colors ${
                    isDark ? 'text-blue-400' : 'text-blue-600'
                  }`} />
                </div>
              </div>

              <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
                isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>Today's Revenue</p>
                    <p className={`text-2xl font-bold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>SEK {sessionData[0]?.revenue || 0}</p>
                  </div>
                  <FiDollarSign className={`w-8 h-8 transition-colors ${
                    isDark ? 'text-green-400' : 'text-green-600'
                  }`} />
                </div>
              </div>

              <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
                isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`text-sm font-medium transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>Energy Delivered</p>
                    <p className={`text-2xl font-bold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{sessionData[0]?.energy || 0} kWh</p>
                  </div>
                  <FiBattery className={`w-8 h-8 transition-colors ${
                    isDark ? 'text-purple-400' : 'text-purple-600'
                  }`} />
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
                    }`}>{sessionData[0]?.avgDuration || 0} min</p>
                  </div>
                  <FiClock className={`w-8 h-8 transition-colors ${
                    isDark ? 'text-orange-400' : 'text-orange-600'
                  }`} />
                </div>
              </div>
            </div>

            {/* Power Consumption Chart */}
            <div className={`rounded-xl shadow-sm border p-6 transition-colors ${
              isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}>
              <h3 className={`text-lg font-semibold mb-4 transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Power Consumption (24h)</h3>
              
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={powerData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="time" />
                    <YAxis />
                    <Tooltip formatter={(value, name) => [
                      name === 'power' ? `${value} kW` : 
                      name === 'energy' ? `${value} kWh` : 
                      name === 'utilization' ? `${value}%` : value,
                      name === 'power' ? 'Power' :
                      name === 'energy' ? 'Energy' :
                      name === 'utilization' ? 'Utilization' : name
                    ]} />
                    <Line 
                      type="monotone" 
                      dataKey="power" 
                      stroke="#3b82f6" 
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="utilization" 
                      stroke="#10b981" 
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Weekly Performance */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className={`rounded-xl shadow-sm border p-6 transition-colors ${
                isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
              }`}>
                <h3 className={`text-lg font-semibold mb-4 transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>Weekly Sessions</h3>
                
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sessionData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="day" />
                      <YAxis />
                      <Tooltip formatter={(value) => [`${value}`, 'Sessions']} />
                      <Bar dataKey="sessions" fill="#10b981" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className={`rounded-xl shadow-sm border p-6 transition-colors ${
                isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
              }`}>
                <h3 className={`text-lg font-semibold mb-4 transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>Weekly Revenue</h3>
                
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sessionData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="day" />
                      <YAxis />
                      <Tooltip formatter={(value) => [`SEK ${value}`, 'Revenue']} />
                      <Bar dataKey="revenue" fill="#f59e0b" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Alerts and Notifications */}
            <div className={`rounded-xl shadow-sm border p-6 transition-colors ${
              isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}>
              <h3 className={`text-lg font-semibold mb-4 transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Recent Alerts</h3>
              
              <div className="space-y-3">
                {alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`flex items-start space-x-3 p-3 rounded-lg transition-colors ${
                      isDark ? 'bg-slate-700/50' : 'bg-slate-50'
                    }`}
                  >
                    <div className={`w-2 h-2 rounded-full mt-2 ${
                      alert.type === 'warning' ? 'bg-yellow-500' :
                      alert.type === 'error' ? 'bg-red-500' :
                      alert.type === 'success' ? 'bg-green-500' : 'bg-blue-500'
                    }`}></div>
                    <div className="flex-1">
                      <p className={`text-sm transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{alert.message}</p>
                      <p className={`text-xs transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>
                        {alert.timestamp.toLocaleString()}
                      </p>
                    </div>
                    {alert.resolved && (
                      <FiCheckCircle className="w-4 h-4 text-green-500 mt-1" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className={`rounded-xl shadow-sm border p-6 transition-colors ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            <h3 className={`text-lg font-semibold mb-4 transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Site Settings</h3>
            
            <div className="space-y-6">
              <div>
                <h4 className={`font-medium mb-3 transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>General Settings</h4>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className={`transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Site Name</span>
                    <input
                      type="text"
                      defaultValue={site.name}
                      className={`px-3 py-2 border rounded-lg transition-colors ${
                        isDark 
                          ? 'bg-slate-700 border-slate-600 text-white' 
                          : 'bg-white border-gray-300 text-gray-900'
                      }`}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={`transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Operating Hours</span>
                    <input
                      type="text"
                      defaultValue={site.operatingHours}
                      className={`px-3 py-2 border rounded-lg transition-colors ${
                        isDark 
                          ? 'bg-slate-700 border-slate-600 text-white' 
                          : 'bg-white border-gray-300 text-gray-900'
                      }`}
                    />
                  </div>
                </div>
              </div>
              
              <div>
                <h4 className={`font-medium mb-3 transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>Contact Information</h4>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className={`transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Phone</span>
                    <input
                      type="text"
                      defaultValue={site.contactInfo.phone}
                      className={`px-3 py-2 border rounded-lg transition-colors ${
                        isDark 
                          ? 'bg-slate-700 border-slate-600 text-white' 
                          : 'bg-white border-gray-300 text-gray-900'
                      }`}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={`transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Email</span>
                    <input
                      type="email"
                      defaultValue={site.contactInfo.email}
                      className={`px-3 py-2 border rounded-lg transition-colors ${
                        isDark 
                          ? 'bg-slate-700 border-slate-600 text-white' 
                          : 'bg-white border-gray-300 text-gray-900'
                      }`}
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end space-x-4">
                <button className={`px-4 py-2 rounded-lg transition-colors ${
                  isDark
                    ? 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}>
                  Cancel
                </button>
                <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
