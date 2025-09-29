import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { FiMapPin, FiZap, FiUsers, FiTrendingUp, FiSearch, FiRefreshCw, FiList, FiGrid, FiAlertTriangle, FiCheckCircle, FiBell, FiX, FiDollarSign, FiTool, FiPlus, FiMoreVertical, FiArrowRight } from 'react-icons/fi'
import { useTheme } from '../App'
import { useUser } from '../contexts/UserContext'
import SettingsButton from '../components/SettingsButton'
import { getApiUrl } from '../utils/api'

export default function ChargingSites({ onSiteClick }) {
  const { isDark } = useTheme()
  const { user } = useUser()
  const [sites, setSites] = useState([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState('grid') // 'grid' or 'list'
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterOperator, setFilterOperator] = useState('all')
  const [insights, setInsights] = useState([])
  const [showInsights, setShowInsights] = useState(true)

  // Helper functions to calculate connector statistics from new data structure
  const getSiteConnectorStats = (site) => {
    // Handle API structure (site.connectors) and legacy structure (site.satellites)
    const connectors = site.connectors || (site.satellites && site.satellites.flatMap(satellite => satellite.connectors || [])) || []
    
    let total = 0
    let used = 0
    let available = 0
    
    connectors.forEach(connector => {
      total++
      // Use live status if available, otherwise fall back to default status
      const status = connector.status || 'Available'
      if (status === 'Charging') {
        used++
      } else {
        available++
      }
    })
    
    return { total, used, available }
  }

  // Helper function to ensure activeSessions matches actual charging connectors
  const getActualActiveSessions = (site) => {
    // Handle API structure (site.connectors) and legacy structure (site.satellites)
    const connectors = site.connectors || (site.satellites && site.satellites.flatMap(satellite => satellite.connectors || [])) || []
    
    let activeSessions = 0
    connectors.forEach(connector => {
      if (connector.status === 'Charging') {
        activeSessions++
      }
    })
    
    return activeSessions
  }

  const getSiteCurrentPower = (site) => {
    // Handle API structure (site.connectors) and legacy structure (site.satellites)
    const connectors = site.connectors || (site.satellites && site.satellites.flatMap(satellite => satellite.connectors || [])) || []
    
    let currentPower = 0
    connectors.forEach(connector => {
      // Use live power if available, otherwise fall back to default
      const power = connector.power || 0
      if (power > 0) {
        currentPower += power
      }
    })
    
    return currentPower
  }

  // Determine overall site status based on individual charger statuses
  const getSiteStatusFromChargers = (site) => {
    // Handle API structure (site.connectors) and legacy structure (site.satellites)
    const connectors = site.connectors || (site.satellites && site.satellites.flatMap(satellite => satellite.connectors || [])) || []
    
    if (connectors.length === 0) return 'offline'
    
    let hasCharging = false
    let hasAvailable = false
    let hasOffline = false
    
    connectors.forEach(connector => {
      if (connector.status === 'Charging') {
        hasCharging = true
      } else if (connector.status === 'Available') {
        hasAvailable = true
      } else if (connector.status === 'Offline' || connector.status === 'Maintenance') {
        hasOffline = true
      }
    })
    
    // Priority: If any charger is charging, site is active
    if (hasCharging) return 'active'
    // If any charger is available, site is active
    if (hasAvailable) return 'active'
    // If all chargers are offline/maintenance, site is offline
    if (hasOffline && !hasCharging && !hasAvailable) return 'offline'
    // Default to active if we can't determine
    return 'active'
  }

  // Production mode - only use real data from API


  // Load sites data
  const loadSitesData = useCallback(async () => {
    try {
      setLoading(true)
      
      // Try to fetch real data from API
      try {
        const response = await fetch(`${getApiUrl('api/sites')}`)
        if (response.ok) {
          const data = await response.json()
          console.log('Loading ChargingSites with real data:', data.sites)
          console.log('API site names:', data.sites?.map(site => site.name))
          
          // Check if the API returned valid site data with correct names
          if (data.sites && data.sites.length > 0 && data.sites[0].name) {
            // Check if the names are the correct ones we expect
            const expectedNames = ['OCPP Charging Site', 'OCPP Test Site', 'OCPP Virtual Charger', 'Virtual']
            const apiNames = data.sites.map(site => site.name)
            const hasCorrectNames = expectedNames.some(expectedName => 
              apiNames.includes(expectedName)
            )
            
            if (hasCorrectNames) {
              console.log('API has correct site names, using API data')
              setSites(data.sites)
              return
            } else {
              console.log('API has wrong site names:', apiNames)
              setSites([])
            }
          } else {
            console.log('API returned invalid site data')
            setSites([])
          }
        }
      } catch (apiError) {
        console.error('API not available:', apiError.message)
        // Production mode - no fallback data
        setSites([])
        return
      }
      
    } catch (err) {
      console.error('Error loading sites:', err)
      // Production mode - no fallback data
      setSites([])
    } finally {
      setLoading(false)
    }
  }, [])

  // Fetch live data for all sites from API
  const fetchLiveSiteData = useCallback(async () => {
    try {
      const response = await fetch(getApiUrl('/api/sites'))
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }
      
      const data = await response.json()
      console.log('Fetched live site data from API:', data)
      
      // Always update connector statuses with live data from API
      // This works with both API data and legacy data structures
      console.log('Updating connector statuses with live API data')
      
      setSites(prevSites => {
        return prevSites.map(site => {
          // Find connectors for this site
          const siteConnectorIds = getSiteConnectorIds(site.id)
          const siteConnectors = data.connectors ? data.connectors.filter(connector => 
            siteConnectorIds.includes(connector.id)
          ) : []
          
          // Update connector statuses with live data
          const updatedSatellites = site.satellites ? site.satellites.map((satellite, satelliteIndex) => ({
            ...satellite,
            connectors: satellite.connectors ? satellite.connectors.map((connector, connectorIndex) => {
              // Map satellite connector to numeric connector ID
              // Each satellite has 1 connector, so we map directly by satellite index
              const numericConnectorId = siteConnectorIds[satelliteIndex]
              const liveConnector = siteConnectors.find(sc => sc.id === numericConnectorId)
              
              if (liveConnector) {
                // Update with live data from API
                return {
                  ...connector,
                  status: liveConnector.status,
                  power: liveConnector.power || 0
                }
              } else {
                // If no live data available, reset to Available
                return {
                  ...connector,
                  status: 'Available',
                  power: 0,
                  vehicle: null,
                  soc: null,
                  energy: 0
                }
              }
              return connector
            }) : satellite.connectors
          })) : site.satellites
          
          // Calculate live statistics with updated data
          const liveStats = getSiteConnectorStats({ ...site, satellites: updatedSatellites })
          const livePower = getSiteCurrentPower({ ...site, satellites: updatedSatellites })
          // Cap utilization at 100% - it should never exceed this
          const liveUtilization = site.totalPower > 0 ? Math.min(Math.round((livePower / site.totalPower) * 100), 100) : 0
          
          return {
            ...site,
            // Update with live data
            activeSessions: liveStats.used,
            utilization: liveUtilization,
            satellites: updatedSatellites
          }
        })
      })
      
    } catch (error) {
      console.error('Error fetching live site data:', error)
      // Don't update sites on error, keep current data
    }
  }, [])

  // Helper function to get connector IDs for a site (same as in ChargeVision)
  const getSiteConnectorIds = (siteId) => {
    // Map site IDs to connector ID ranges - must match ChargeVision.jsx
    const siteConnectorRanges = {
      1: [1] // OCPP Virtual Charger
    }
    return siteConnectorRanges[siteId] || []
  }

  useEffect(() => {
    loadSitesData()
  }, [loadSitesData])

  // Fetch live data periodically and on mount
  useEffect(() => {
    // Fetch live data immediately on mount
    fetchLiveSiteData()
    
    // Set up interval to fetch live data every 2 seconds for faster updates
    const interval = setInterval(fetchLiveSiteData, 2000)
    
    return () => clearInterval(interval)
  }, [fetchLiveSiteData])

  // Generate insights based on site data
  useEffect(() => {
    if (sites.length > 0) {
      const newInsights = []
      
      // High utilization insight
      const highUtilizationSites = sites.filter(site => site.utilization > 90)
      if (highUtilizationSites.length > 0) {
        newInsights.push({
          id: 'high-utilization',
          type: 'warning',
          title: 'High Utilization Detected',
          message: `${highUtilizationSites.length} site${highUtilizationSites.length > 1 ? 's' : ''} showing >90% utilization`,
          suggestion: 'Consider adding more connectors or dynamic pricing'
        })
      }
      
      // Low utilization insight
      const lowUtilizationSites = sites.filter(site => site.utilization < 50)
      if (lowUtilizationSites.length > 0) {
        newInsights.push({
          id: 'low-utilization',
          type: 'info',
          title: 'Revenue Optimization Opportunity',
          message: `${lowUtilizationSites.length} site${lowUtilizationSites.length > 1 ? 's' : ''} with low utilization`,
          suggestion: 'Consider promotional pricing or marketing'
        })
      }
      
      setInsights(newInsights)
    }
  }, [sites])

  // Filter sites based on search, status, and operator
  const filteredSites = useMemo(() => {
    return sites.filter(site => {
      const matchesSearch = site.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           site.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           site.operator.toLowerCase().includes(searchTerm.toLowerCase())
      const siteStatus = getSiteStatusFromChargers(site)
      const matchesStatus = filterStatus === 'all' || siteStatus === filterStatus
      const matchesOperator = filterOperator === 'all' || site.operator === filterOperator
      
      return matchesSearch && matchesStatus && matchesOperator
    })
  }, [sites, searchTerm, filterStatus, filterOperator])


  // Handle site click
  const handleSiteClick = useCallback((site) => {
    if (onSiteClick) {
      onSiteClick(site)
    }
  }, [onSiteClick])

  // Calculate key metrics
  const keyMetrics = useMemo(() => {
    console.log('Calculating key metrics for sites:', sites)
    const totalSites = sites.length
    const activeSites = sites.filter(s => getSiteStatusFromChargers(s) === 'active').length
    const totalConnectors = sites.reduce((sum, site) => {
      const stats = getSiteConnectorStats(site)
      return sum + stats.total
    }, 0)
    const currentPower = sites.reduce((sum, site) => {
      return sum + getSiteCurrentPower(site)
    }, 0)
    
    return { totalSites, activeSites, totalConnectors, currentPower }
  }, [sites])

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className={`text-lg ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>Loading Charging Sites...</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`min-h-screen transition-colors ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>
      {/* Header */}
      <div className={`border-b transition-colors ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                Charging Sites
              </h1>
              <p className={`mt-1 text-sm ${isDark ? 'text-slate-400' : 'text-gray-600'}`}>
                Manage and monitor your charging infrastructure
              </p>
            </div>
            
            <div className="flex items-center space-x-3">
              <button
                className={`flex items-center px-4 py-2 rounded-lg border transition-colors ${
                  isDark 
                    ? 'bg-blue-600 border-blue-500 text-white hover:bg-blue-700' 
                    : 'bg-blue-600 border-blue-500 text-white hover:bg-blue-700'
                }`}
                title="Add New Site"
              >
                <FiPlus className="w-4 h-4 mr-2" />
                Add Site
              </button>
              <button
                className={`p-2 rounded-lg border transition-colors ${
                  isDark 
                    ? 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700' 
                    : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
                title="More Options"
              >
                <FiMoreVertical className="w-4 h-4" />
              </button>
              <SettingsButton />
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className={`border-b transition-colors ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              {/* Search */}
              <div className="relative">
                <FiSearch className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 ${
                  isDark ? 'text-slate-400' : 'text-gray-400'
                }`} />
                <input
                  type="text"
                  placeholder="Search sites..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={`pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                    isDark 
                      ? 'bg-slate-800 border-slate-600 text-white placeholder-slate-200' 
                      : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500'
                  }`}
                />
              </div>

              {/* Filter */}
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
                <option value="active">Active</option>
                <option value="maintenance">Maintenance</option>
                <option value="offline">Offline</option>
              </select>

              {/* Operator Filter */}
              <select
                value={filterOperator}
                onChange={(e) => setFilterOperator(e.target.value)}
                className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                  isDark 
                    ? 'bg-slate-800 border-slate-600 text-white' 
                    : 'bg-white border-gray-300 text-gray-900'
                }`}
              >
                <option value="all">All Operators</option>
                <option value="WATTR">WATTR</option>
                <option value="Espa">Espa</option>
                <option value="Circle K">Circle K</option>
              </select>

              {/* Refresh */}
              <button
                onClick={() => {
                  loadSitesData()
                  fetchLiveSiteData()
                }}
                className={`p-2 rounded-lg border transition-colors ${
                  isDark 
                    ? 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700' 
                    : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
                title="Refresh Data"
              >
                <FiRefreshCw className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center space-x-2">
              {/* View Mode Toggle */}
              <div className={`flex rounded-lg border transition-colors ${
                isDark ? 'border-slate-600' : 'border-gray-300'
              }`}>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`px-3 py-2 rounded-l-lg transition-colors ${
                    viewMode === 'grid'
                      ? isDark 
                        ? 'bg-blue-600 text-white' 
                        : 'bg-blue-600 text-white'
                      : isDark 
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' 
                        : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                  title="Grid View"
                >
                  <FiGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-2 rounded-r-lg transition-colors ${
                    viewMode === 'list'
                      ? isDark 
                        ? 'bg-blue-600 text-white' 
                        : 'bg-blue-600 text-white'
                      : isDark 
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' 
                        : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                  title="List View"
                >
                  <FiList className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Smart Insights */}
      {showInsights && insights.length > 0 && (
        <div className={`border-b transition-colors ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
          <div className="px-6 py-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                Smart Insights
              </h3>
              <button
                onClick={() => setShowInsights(false)}
                className={`p-1 rounded transition-colors ${
                  isDark ? 'text-slate-400 hover:text-slate-300' : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                <FiX className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {insights.map((insight) => (
                <div
                  key={insight.id}
                  className={`p-4 rounded-lg border transition-colors ${
                    insight.type === 'warning'
                      ? isDark 
                        ? 'bg-yellow-900/20 border-yellow-700' 
                        : 'bg-yellow-50 border-yellow-200'
                      : insight.type === 'error'
                      ? isDark 
                        ? 'bg-red-900/20 border-red-700' 
                        : 'bg-red-50 border-red-200'
                      : isDark 
                        ? 'bg-slate-800/50 border-slate-600' 
                        : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-start">
                    <div className={`p-2 rounded-full mr-3 ${
                      insight.type === 'warning'
                        ? isDark 
                          ? 'bg-yellow-800/50' 
                          : 'bg-yellow-100'
                        : insight.type === 'error'
                        ? isDark 
                          ? 'bg-red-800/50' 
                          : 'bg-red-100'
                        : isDark 
                          ? 'bg-slate-700/50' 
                          : 'bg-slate-100'
                    }`}>
                      {insight.type === 'warning' ? (
                        <FiTrendingUp className={`w-4 h-4 ${isDark ? 'text-yellow-300' : 'text-yellow-600'}`} />
                      ) : insight.type === 'error' ? (
                        <FiX className={`w-4 h-4 ${isDark ? 'text-red-300' : 'text-red-600'}`} />
                      ) : (
                        <FiDollarSign className={`w-4 h-4 ${isDark ? 'text-slate-300' : 'text-slate-600'}`} />
                      )}
                    </div>
                    <div className="flex-1">
                      <h4 className={`font-medium ${
                        insight.type === 'warning'
                          ? isDark 
                            ? 'text-yellow-200' 
                            : 'text-yellow-800'
                          : insight.type === 'error'
                          ? isDark 
                            ? 'text-red-200' 
                            : 'text-red-800'
                          : isDark 
                            ? 'text-slate-200' 
                            : 'text-slate-800'
                      }`}>
                        {insight.title}
                      </h4>
                      <p className={`text-sm mt-1 ${
                        insight.type === 'warning'
                          ? isDark 
                            ? 'text-yellow-300' 
                            : 'text-yellow-700'
                          : insight.type === 'error'
                          ? isDark 
                            ? 'text-red-300' 
                            : 'text-red-700'
                          : isDark 
                            ? 'text-slate-300' 
                            : 'text-slate-700'
                      }`}>
                        {insight.message}
                      </p>
                      <p className={`text-xs mt-2 ${
                        insight.type === 'warning'
                          ? isDark 
                            ? 'text-yellow-400' 
                            : 'text-yellow-600'
                          : insight.type === 'error'
                          ? isDark 
                            ? 'text-red-400' 
                            : 'text-red-600'
                          : isDark 
                            ? 'text-slate-400' 
                            : 'text-slate-600'
                      }`}>
                        💡 {insight.suggestion}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="p-6">
        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className={`rounded-lg shadow-sm border p-6 transition-colors ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-sm font-medium transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>Total Sites</p>
                <p className={`text-2xl font-bold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>{keyMetrics.totalSites}</p>
              </div>
              <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
                isDark ? 'bg-blue-900/50' : 'bg-blue-100'
              }`}>
                <FiMapPin className={`w-4 h-4 transition-colors ${
                  isDark ? 'text-blue-300' : 'text-blue-600'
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
                }`}>Active Sites</p>
                <p className={`text-2xl font-bold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>{keyMetrics.activeSites}</p>
              </div>
              <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
                isDark ? 'bg-green-900/50' : 'bg-green-100'
              }`}>
                <FiZap className={`w-4 h-4 transition-colors ${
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
                }`}>Total Connectors</p>
                <p className={`text-2xl font-bold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>{keyMetrics.totalConnectors}</p>
              </div>
              <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
                isDark ? 'bg-purple-900/50' : 'bg-purple-100'
              }`}>
                <FiUsers className={`w-4 h-4 transition-colors ${
                  isDark ? 'text-purple-300' : 'text-purple-600'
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
                }`}>Current Power</p>
                <p className={`text-2xl font-bold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>{keyMetrics.currentPower} kW</p>
              </div>
              <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${
                isDark ? 'bg-orange-900/50' : 'bg-orange-100'
              }`}>
                <FiTrendingUp className={`w-4 h-4 transition-colors ${
                  isDark ? 'text-orange-300' : 'text-orange-600'
                }`} />
              </div>
            </div>
          </div>
        </div>

        {/* Sites Content */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredSites.map((site) => (
            <div
              key={site.id}
              onClick={() => handleSiteClick(site)}
              className={`rounded-lg shadow-md border transition-all duration-200 cursor-pointer hover:shadow-lg hover:scale-105 ${
                isDark 
                  ? 'bg-slate-800 border-slate-700 hover:border-slate-600' 
                  : 'bg-white border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className={`text-xl font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                    {site.name}
                  </h3>
                  <div className="flex items-center space-x-2">
                    <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                      getSiteStatusFromChargers(site) === 'active' 
                        ? 'bg-green-100 text-green-800' 
                        : getSiteStatusFromChargers(site) === 'maintenance'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {getSiteStatusFromChargers(site) === 'active' ? 'Active' : 
                       getSiteStatusFromChargers(site) === 'maintenance' ? 'Maintenance' : 'Offline'}
                    </div>
                    <FiArrowRight className={`w-4 h-4 transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-400'
                    }`} />
                  </div>
                </div>
                
                <div className="space-y-3">
                  <div className={`flex items-center ${isDark ? 'text-slate-200' : 'text-gray-600'}`}>
                    <FiMapPin className="w-4 h-4 mr-2" />
                    <span className="text-sm">{site.address}</span>
                  </div>
                  
                  <div className={`flex items-center ${isDark ? 'text-slate-200' : 'text-gray-600'}`}>
                    <FiZap className="w-4 h-4 mr-2" />
                    <span className="text-sm">{getSiteConnectorStats(site).used}/{getSiteConnectorStats(site).total} ({getSiteConnectorStats(site).available} available)</span>
                  </div>
                  
                  <div className={`flex items-center ${isDark ? 'text-slate-200' : 'text-gray-600'}`}>
                    <FiTrendingUp className="w-4 h-4 mr-2" />
                    <span className="text-sm">{getSiteCurrentPower(site)}/{site.totalPower} kW ({Math.round((getSiteCurrentPower(site) / site.totalPower) * 100)}% capacity)</span>
                  </div>
                  
                  <div className="space-y-2">
                    <div className={`flex items-center justify-between ${isDark ? 'text-slate-200' : 'text-gray-600'}`}>
                      <div className="flex items-center">
                        <FiTrendingUp className="w-4 h-4 mr-2" />
                        <span className="text-sm">Utilization</span>
                      </div>
                      <span className={`text-sm font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{site.utilization}%</span>
                    </div>
                    <div className={`w-full bg-gray-200 rounded-full h-2 ${
                      isDark ? 'bg-slate-700' : 'bg-gray-200'
                    }`}>
                      <div 
                        className={`h-2 rounded-full transition-all duration-300 ${
                          site.utilization >= 100 ? 'bg-red-500' :
                          site.utilization >= 50 ? 'bg-yellow-500' :
                          site.utilization >= 20 ? 'bg-blue-500' : 'bg-green-500'
                        }`}
                        style={{ width: `${Math.min(site.utilization, 100)}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  {site.features && site.features.length > 0 && (
                    <div className="mt-3">
                      <div className="flex flex-wrap gap-1">
                        {site.features.slice(0, 3).map((feature, index) => (
                          <span
                            key={index}
                            className={`px-2 py-1 text-xs rounded-full ${
                              isDark 
                                ? 'bg-blue-900/50 text-blue-200 border border-blue-700' 
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {feature}
                          </span>
                        ))}
                        {site.features.length > 3 && (
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            isDark 
                              ? 'bg-slate-700 text-slate-300 border border-slate-600' 
                              : 'bg-gray-100 text-gray-600'
                          }`}>
                            +{site.features.length - 3} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  
                  <div className={`mt-3 text-sm ${isDark ? 'text-slate-300' : 'text-gray-500'}`}>
                    <span className="inline-flex items-center">
                      <div className={`w-2 h-2 rounded-full mr-2 ${
                        getSiteStatusFromChargers(site) === 'active' ? 'bg-green-500' : 
                        getSiteStatusFromChargers(site) === 'maintenance' ? 'bg-yellow-500' : 'bg-red-500'
                      }`}></div>
                      Live, {site.operator}, {site.operatingHours}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}