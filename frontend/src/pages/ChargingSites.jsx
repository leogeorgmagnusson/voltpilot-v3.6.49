import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { MapContainer, TileLayer, Marker, Popup, ZoomControl, useMap } from 'react-leaflet'
import { Icon } from 'leaflet'
import { FiMapPin, FiZap, FiUsers, FiClock, FiTrendingUp, FiArrowRight, FiSearch, FiFilter, FiRefreshCw, FiMap, FiList, FiGrid, FiAlertTriangle, FiCheckCircle, FiSettings, FiEye, FiSun, FiBell, FiX, FiChevronDown, FiChevronUp, FiTarget, FiDollarSign, FiTool } from 'react-icons/fi'
import { useTheme } from '../App'
import { useUser } from '../contexts/UserContext'
import SettingsButton from '../components/SettingsButton'
import { getApiUrl } from '../utils/api'

// Custom zoom control component
function CustomZoomControl({ isDark }) {
  const map = useMap()
  
  return (
    <div className="absolute top-4 right-4 z-[1000] flex flex-col space-y-1">
      <button
        onClick={() => map.zoomIn()}
        className={`w-10 h-10 flex items-center justify-center rounded-lg shadow-lg border transition-colors ${
          isDark 
            ? 'bg-slate-800 border-slate-600 text-white hover:bg-slate-700' 
            : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
        }`}
        title="Zoom In"
      >
        <FiChevronUp className="w-5 h-5" />
      </button>
      <button
        onClick={() => map.zoomOut()}
        className={`w-10 h-10 flex items-center justify-center rounded-lg shadow-lg border transition-colors ${
          isDark 
            ? 'bg-slate-800 border-slate-600 text-white hover:bg-slate-700' 
            : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
        }`}
        title="Zoom Out"
      >
        <FiChevronDown className="w-5 h-5" />
      </button>
    </div>
  )
}

// Fit to sites component
function FitToSites() {
  const map = useMap()
  
  useEffect(() => {
    const handleFitToSites = () => {
      if (window.fitToSites) {
        map.fitBounds(window.fitToSites, { padding: [20, 20] })
        window.fitToSites = null
      }
    }
    
    // Check for fit to sites request every 100ms
    const interval = setInterval(handleFitToSites, 100)
    
    return () => clearInterval(interval)
  }, [map])
  
  return null
}

export default function ChargingSites({ onSiteClick }) {
  const [sites, setSites] = useState([])
  const [initialLoading, setInitialLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterOperator, setFilterOperator] = useState('all')
  const [viewMode, setViewMode] = useState('grid') // 'grid', 'list', 'map'
  const [selectedSites, setSelectedSites] = useState([])
  const [showBulkActions, setShowBulkActions] = useState(false)
  const [insights, setInsights] = useState([])
  const [notifications, setNotifications] = useState([])
  const [showInsights, setShowInsights] = useState(true)
  const [showNotifications, setShowNotifications] = useState(false)
  const [savedViews, setSavedViews] = useState([
    { id: 1, name: 'Active Sites', filters: { status: 'active', operator: 'all' } },
    { id: 2, name: 'Maintenance Queue', filters: { status: 'maintenance', operator: 'all' } },
    { id: 3, name: 'High Utilization', filters: { status: 'all', operator: 'all' } }
  ])
  const [currentView, setCurrentView] = useState(null)
  const [contextMenu, setContextMenu] = useState(null)
  const [mapCenter, setMapCenter] = useState([59.9139, 10.7522]) // Default to Oslo
  const [geocodingInProgress, setGeocodingInProgress] = useState(false)
  const [forceRefresh, setForceRefresh] = useState(0) // Force refresh counter
  const { isDark } = useTheme()
  const { hasPermission } = useUser()
  
  // Charging Sites settings
  const [settings, setSettings] = useState({
    showOfflineSites: true,
    defaultView: 'grid',
    autoRefresh: true,
    refreshInterval: 60, // 60 seconds (less frequent)
    showDetailedStats: false,
    enableNotifications: true
  })

  // Sample charging sites data
  const demoSites = [
    {
      id: 1,
      name: 'Ängelholm',
      description: 'Ängelholm charging location',
      address: 'Åkerslundsgatan 46, 262 73 Ängelholm',
      operator: 'Espa',
      coordinates: [56.2440, 12.8630], // Åkerslundsgatan 46, 262 73 Ängelholm - specific address
      type: 'hub',
      status: 'active',
      totalConnectors: 6,
      availableConnectors: 4,
      activeSessions: 2,
      totalPower: 150,
      currentPower: 125,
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
    {
      id: 2,
      name: 'Farhult',
      description: 'Farhult charging location',
      address: 'Farhultsvägen 111, 263 93 Farhult',
      operator: 'WATTR',
      coordinates: [56.2500, 12.8700], // Farhult village
      type: 'satellite',
      status: 'active',
      totalConnectors: 6,
      availableConnectors: 3,
      activeSessions: 3,
      totalPower: 120,
      currentPower: 110,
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
    {
      id: 3,
      name: 'Höganäs',
      description: 'Höganäs charging location',
      address: 'Centralgatan 45, 263 31 Höganäs',
      operator: 'Circle K',
      coordinates: [56.2000, 12.5500], // Höganäs city center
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
  ]



  // Force refresh on component mount to ensure demo data is loaded
  useEffect(() => {
    const timer = setTimeout(() => {
      console.log('Force refreshing sites data to ensure Swedish names are displayed')
      // Clear any cached site data to force fresh demo data
      localStorage.removeItem('siteInfo_1')
      localStorage.removeItem('siteInfo_2') 
      localStorage.removeItem('siteInfo_3')
      // Clear geocoded coordinates cache to force fresh geocoding
      localStorage.removeItem('geocoded_coords_1')
      localStorage.removeItem('geocoded_coords_2')
      localStorage.removeItem('geocoded_coords_3')
      // Clear custom geocoded coordinates cache
      localStorage.removeItem('custom_geocoded_coords_1')
      localStorage.removeItem('custom_geocoded_coords_2')
      localStorage.removeItem('custom_geocoded_coords_3')
      loadSitesData(true)
    }, 500) // Small delay to ensure component is fully mounted
    return () => clearTimeout(timer)
  }, [])

  // Initialize insights and notifications (optimized with debouncing)
  useEffect(() => {
    if (sites.length > 0) {
      // Debounce insights and notifications generation to avoid excessive calculations
      const timeoutId = setTimeout(() => {
        setInsights(generateSmartInsights())
        setNotifications(generateNotifications())
      }, 100)
      
      return () => clearTimeout(timeoutId)
    }
  }, [sites])

  // Set up keyboard shortcuts
  useEffect(() => {
    document.addEventListener('keydown', handleKeyboardShortcuts)
    return () => document.removeEventListener('keydown', handleKeyboardShortcuts)
  }, [selectedSites, showInsights, showNotifications])

  // Function to update site coordinates when address changes (lazy geocoding)
  const updateSiteCoordinates = async (siteId, newAddress) => {
    if (!newAddress) return null
    
    // Only geocode if we're in map view to avoid unnecessary API calls
    if (viewMode !== 'map') {
      return null
    }
    
    const geocodedCoords = await geocodeAddress(newAddress)
    if (geocodedCoords) {
      // Update the site coordinates in the current sites state
      setSites(prevSites => 
        prevSites.map(site => 
          site.id === siteId 
            ? { ...site, coordinates: geocodedCoords, address: newAddress }
            : site
        )
      )
      return geocodedCoords
    }
    return null
  }

  // Lazy geocoding when switching to map view
  const handleViewModeChange = async (newViewMode) => {
    setViewMode(newViewMode)
    
    // If switching to map view, geocode any custom addresses
    if (newViewMode === 'map') {
      const sitesWithCustomAddresses = sites.filter(site => {
        const customInfo = loadCustomSiteInfo(site.id)
        return customInfo.address && customInfo.address !== site.address
      })
      
      // Geocode in background without blocking UI
      sitesWithCustomAddresses.forEach(async (site) => {
        const customInfo = loadCustomSiteInfo(site.id)
        if (customInfo.address) {
          const geocodedCoords = await geocodeAddress(customInfo.address)
          if (geocodedCoords) {
            setSites(prevSites => 
              prevSites.map(s => 
                s.id === site.id 
                  ? { ...s, coordinates: geocodedCoords }
                  : s
              )
            )
          }
        }
      })
    }
  }

  // Make the updateSiteCoordinates function available globally
  useEffect(() => {
    window.updateSiteCoordinates = updateSiteCoordinates
    return () => {
      delete window.updateSiteCoordinates
    }
  }, [])

  // Listen for changes to site info in localStorage
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key && e.key.startsWith('siteInfo_')) {
        console.log('Site info changed, refreshing sites data')
        loadSitesData(true)
      }
    }

    window.addEventListener('storage', handleStorageChange)
    
    // Also listen for custom events (for same-tab updates)
    const handleCustomStorageChange = (event) => {
      console.log('Custom site info change detected, refreshing sites data')
      if (event.detail && event.detail.siteId && event.detail.siteInfo) {
        // Update coordinates immediately if address changed
        const { siteId, siteInfo } = event.detail
        if (siteInfo.address && window.updateSiteCoordinates) {
          window.updateSiteCoordinates(siteId, siteInfo.address)
        }
      }
      loadSitesData(true)
    }
    
    window.addEventListener('siteInfoUpdated', handleCustomStorageChange)
    
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('siteInfoUpdated', handleCustomStorageChange)
    }
  }, [])

  // Manual coordinate mapping for known cities
  const getKnownCoordinates = (address) => {
    const knownCities = {
      // Specific addresses for charging sites - more accurate coordinates
      'Åkerslundsgatan 46, 262 73 Ängelholm': [56.2440, 12.8630],
      'Farhultsvägen 111, 263 93 Farhult': [56.2500, 12.8700],
      'Centralgatan 45, 263 31 Höganäs': [56.2000, 12.5500],
      'Åkerslundsgatan 46, 262 73 Ängelholm, Sweden': [56.2440, 12.8630],
      'Farhultsvägen 111, 263 93 Farhult, Sweden': [56.2500, 12.8700],
      'Centralgatan 45, 263 31 Höganäs, Sweden': [56.2000, 12.5500],
      // City names
      'Ängelholm': [56.2431, 12.8617],
      'Angelholm': [56.2431, 12.8617],
      'Ängelholm, Sweden': [56.2431, 12.8617],
      'Angelholm, Sweden': [56.2431, 12.8617],
      'Stockholm': [59.3293, 18.0686],
      'Stockholm, Sweden': [59.3293, 18.0686],
      'Gothenburg': [57.7089, 11.9746],
      'Gothenburg, Sweden': [57.7089, 11.9746],
      'Malmö': [55.6050, 13.0038],
      'Malmö, Sweden': [55.6050, 13.0038],
      'Helsingborg': [56.0465, 12.6945],
      'Helsingborg, Sweden': [56.0465, 12.6945],
      'Copenhagen': [55.6761, 12.5683],
      'Copenhagen, Denmark': [55.6761, 12.5683],
      'Oslo': [59.9139, 10.7522],
      'Oslo, Norway': [59.9139, 10.7522]
    }
    
    // Check for exact matches first
    if (knownCities[address]) {
      console.log(`Using known coordinates for "${address}":`, knownCities[address])
      return knownCities[address]
    }
    
    // Check for partial matches
    for (const [city, coords] of Object.entries(knownCities)) {
      if (address.toLowerCase().includes(city.toLowerCase()) || city.toLowerCase().includes(address.toLowerCase())) {
        console.log(`Using partial match coordinates for "${address}" (matched "${city}"):`, coords)
        return coords
      }
    }
    
    return null
  }

  // Geocoding function to convert address to coordinates (with timeout)
  const geocodeAddress = async (address) => {
    // First try known coordinates
    const knownCoords = getKnownCoordinates(address)
    if (knownCoords) {
      console.log(`Using known coordinates for "${address}":`, knownCoords)
      return knownCoords
    }
    
    try {
      // Using OpenStreetMap Nominatim API for geocoding with timeout
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 10000) // 10 second timeout
      
      // Try different geocoding strategies for better results
      let geocodingUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1&countrycodes=se,no,dk&addressdetails=1`
      
      console.log(`Making geocoding request to: ${geocodingUrl}`)
      const response = await fetch(geocodingUrl, { signal: controller.signal })
      
      clearTimeout(timeoutId)
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const data = await response.json()
      
      console.log(`Geocoding API response for "${address}":`, data)
      
      if (data && data.length > 0) {
        const result = data[0]
        const coords = [parseFloat(result.lat), parseFloat(result.lon)]
        console.log(`Parsed coordinates for "${address}":`, coords)
        
        // Validate coordinates
        if (coords[0] && coords[1] && !isNaN(coords[0]) && !isNaN(coords[1])) {
          return coords
        } else {
          console.log(`Invalid coordinates for "${address}":`, coords)
          return null
        }
      } else {
        console.log(`No results found for "${address}", trying fallback geocoding...`)
        
        // Fallback: try without country restrictions
        try {
          const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1&addressdetails=1`
          const fallbackResponse = await fetch(fallbackUrl, { signal: controller.signal })
          const fallbackData = await fallbackResponse.json()
          
          console.log(`Fallback geocoding response for "${address}":`, fallbackData)
          
          if (fallbackData && fallbackData.length > 0) {
            const result = fallbackData[0]
            const coords = [parseFloat(result.lat), parseFloat(result.lon)]
            console.log(`Fallback coordinates for "${address}":`, coords)
            return coords
          }
        } catch (fallbackError) {
          console.log('Fallback geocoding also failed:', fallbackError)
        }
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        console.log('Geocoding timeout for address:', address)
      } else {
        console.error('Geocoding error:', error)
      }
    }
    return null
  }

  // Load custom site information from localStorage
  const loadCustomSiteInfo = (siteId) => {
    try {
      const key = `siteInfo_${siteId}`
      const saved = localStorage.getItem(key)
      if (saved) {
        const customInfo = JSON.parse(saved)
        console.log(`Loaded custom site info for site ${siteId}:`, customInfo)
        return customInfo
      } else {
        console.log(`No custom site info found for site ${siteId}`)
      }
    } catch (error) {
      console.error('Error loading custom site info:', error)
    }
    return {}
  }

  // Load geocoded coordinates from localStorage
  const loadGeocodedCoordinates = (siteId) => {
    try {
      const key = `geocoded_coords_${siteId}`
      const saved = localStorage.getItem(key)
      if (saved) {
        const geocodedData = JSON.parse(saved)
        console.log(`Loaded geocoded coordinates for site ${siteId}:`, geocodedData)
        return geocodedData.coordinates
      } else {
        console.log(`No geocoded coordinates found for site ${siteId}`)
      }
    } catch (error) {
      console.error('Error loading geocoded coordinates:', error)
    }
    return null
  }

  // Load custom geocoded coordinates from localStorage
  const loadCustomGeocodedCoordinates = (siteId) => {
    try {
      const key = `custom_geocoded_coords_${siteId}`
      const saved = localStorage.getItem(key)
      if (saved) {
        const geocodedData = JSON.parse(saved)
        console.log(`Loaded custom geocoded coordinates for site ${siteId}:`, geocodedData)
        return geocodedData.coordinates
      } else {
        console.log(`No custom geocoded coordinates found for site ${siteId}`)
      }
    } catch (error) {
      console.error('Error loading custom geocoded coordinates:', error)
    }
    return null
  }

  // Process demo sites with custom site information (with smart geocoding)
  const processDemoSitesWithCustomInfo = async () => {
    const processedSites = []
    
    for (const site of demoSites) {
      const customSiteInfo = loadCustomSiteInfo(site.id)
      let coordinates = site.coordinates
      
      // First check if we have custom geocoded coordinates (highest priority)
      const customGeocodedCoords = loadCustomGeocodedCoordinates(site.id)
      if (customGeocodedCoords) {
        console.log(`Using custom geocoded coordinates for site ${site.id}:`, customGeocodedCoords)
        coordinates = customGeocodedCoords
      } else if (customSiteInfo.address && customSiteInfo.address !== site.address) {
        // If custom address is provided, geocode it immediately
        try {
          console.log(`Geocoding custom address for site ${site.id}: "${customSiteInfo.address}"`)
          const geocodedCoords = await geocodeAddress(customSiteInfo.address)
          if (geocodedCoords && geocodedCoords.length === 2 && geocodedCoords[0] && geocodedCoords[1]) {
            console.log(`Geocoding successful for "${customSiteInfo.address}":`, geocodedCoords)
            coordinates = geocodedCoords
            
            // Save custom address geocoded coordinates to localStorage
            const customGeocodedKey = `custom_geocoded_coords_${site.id}`
            localStorage.setItem(customGeocodedKey, JSON.stringify({
              address: customSiteInfo.address,
              coordinates: geocodedCoords,
              timestamp: new Date().toISOString()
            }))
            console.log(`Saved custom address geocoded coordinates to localStorage for site ${site.id}`)
          } else {
            console.log(`Geocoding failed for "${customSiteInfo.address}" - invalid coordinates returned`)
          }
        } catch (error) {
          console.log('Geocoding failed for', customSiteInfo.address, 'using default coordinates:', error)
        }
      } else {
        // Check if we have saved geocoded coordinates for default address
        const savedCoords = loadGeocodedCoordinates(site.id)
        if (savedCoords) {
          console.log(`Using saved geocoded coordinates for site ${site.id}:`, savedCoords)
          coordinates = savedCoords
        } else {
        // Always try to geocode the specific address for accurate coordinates
        try {
          console.log(`Geocoding specific address for site ${site.id}: "${site.address}"`)
          const geocodedCoords = await geocodeAddress(site.address)
          if (geocodedCoords && geocodedCoords.length === 2 && geocodedCoords[0] && geocodedCoords[1]) {
            console.log(`Geocoding successful for "${site.address}":`, geocodedCoords)
            coordinates = geocodedCoords
            
            // Save geocoded coordinates to localStorage to persist across navigation
            const geocodedKey = `geocoded_coords_${site.id}`
            localStorage.setItem(geocodedKey, JSON.stringify({
              address: site.address,
              coordinates: geocodedCoords,
              timestamp: new Date().toISOString()
            }))
            console.log(`Saved geocoded coordinates to localStorage for site ${site.id}`)
          } else {
            console.log(`Geocoding failed for "${site.address}" - invalid coordinates returned, using default`)
          }
        } catch (error) {
          console.log('Geocoding failed for', site.address, 'using default coordinates:', error)
        }
      }
      
      const processedSite = {
        ...site,
        name: customSiteInfo.name || site.name,
        address: customSiteInfo.address || site.address,
        operator: customSiteInfo.operator || site.operator,
        coordinates: coordinates,
        contactInfo: {
          ...site.contactInfo,
          phone: customSiteInfo.contactPhone || site.contactInfo.phone,
          email: customSiteInfo.contactEmail || site.contactInfo.email
        }
      }
      console.log(`Final processed site ${site.id} "${processedSite.name}":`, {
        address: processedSite.address,
        coordinates: processedSite.coordinates
      })
      processedSites.push(processedSite)
    }
    
    return processedSites
  }

  // Process connector data into sites data (with smart geocoding)
  const processConnectorDataToSites = async (connectors) => {
    const siteMap = new Map()
    
    // Map site names to numeric IDs that match ChargeVision demoSites
    const siteNameToId = {
      'Ängelholm': 1,
      'Farhult': 2,
      'Höganäs': 3,
      // Also map English names to Swedish names
      'Downtown Mall': 1,
      'Business District': 2,
      'Highway Rest Stop': 3
    }
    
    // Map English site names to Swedish names
    const englishToSwedishNames = {
      'Downtown Mall': 'Ängelholm',
      'Business District': 'Farhult',
      'Highway Rest Stop': 'Höganäs'
    }
    
    for (const connector of connectors) {
      const siteName = connector.site
      const siteId = siteNameToId[siteName] || 1
      
      // Determine the map key (Swedish name if available, otherwise original)
      const swedishName = englishToSwedishNames[siteName] || siteName
      const mapKey = (englishToSwedishNames[siteName]) ? swedishName : siteName
      
      if (!siteMap.has(mapKey)) {
        // Load custom site info from localStorage if available
        const customSiteInfo = loadCustomSiteInfo(siteId)
        
        // Get coordinates - use geocoded if custom address, otherwise use default
        let siteCoordinates = getSiteCoordinates(swedishName)
        if (customSiteInfo.address && customSiteInfo.address !== getSiteAddress(swedishName)) {
          try {
            const geocodedCoords = await geocodeAddress(customSiteInfo.address)
            if (geocodedCoords) {
              siteCoordinates = geocodedCoords
            }
          } catch (error) {
            console.log('Geocoding failed for', customSiteInfo.address, 'using default coordinates')
          }
        }
        
        // Always use Swedish name if available, ignore custom name for English site names
        const finalSiteName = (englishToSwedishNames[siteName]) ? swedishName : (customSiteInfo.name || siteName)
        
        // Use Swedish name as the key if available, otherwise use original siteName
        const mapKey = (englishToSwedishNames[siteName]) ? swedishName : siteName
        
        siteMap.set(mapKey, {
          id: siteId, // Use numeric ID that matches ChargeVision
          name: finalSiteName,
          description: `${finalSiteName} charging location`,
          address: customSiteInfo.address || getSiteAddress(swedishName),
          operator: customSiteInfo.operator || getSiteOperator(swedishName),
          coordinates: siteCoordinates,
          type: getSiteType(swedishName),
          status: getSiteStatus(connector),
          totalConnectors: 0,
          availableConnectors: 0,
          activeSessions: 0,
          totalPower: 0,
          currentPower: 0,
          utilizationRate: 0,
          lastUpdated: connector.lastUpdate,
          features: getSiteFeatures(swedishName),
          operatingHours: '24/7',
          contactInfo: {
            ...getSiteContactInfo(swedishName),
            phone: customSiteInfo.contactPhone || getSiteContactInfo(swedishName).phone,
            email: customSiteInfo.contactEmail || getSiteContactInfo(swedishName).email
          },
          statistics: {
            totalSessions: Math.floor(Math.random() * 1000) + 500,
            totalEnergy: Math.floor(Math.random() * 10000) + 5000,
            avgSessionDuration: Math.floor(Math.random() * 30) + 30,
            successRate: 95 + Math.random() * 4
          }
        })
      }
      
      const site = siteMap.get(mapKey)
      site.totalConnectors++
      
      if (connector.status === 'Available') {
        site.availableConnectors++
      } else if (connector.status === 'Charging') {
        site.activeSessions++
      }
      
      // Calculate power and utilization
      site.totalPower += 25 // Assume 25kW per connector
      if (connector.status === 'Charging') {
        site.currentPower += connector.power || 20 // Use actual power or default
      }
    }
    
    // Calculate utilization rates
    siteMap.forEach(site => {
      site.utilizationRate = site.totalConnectors > 0 
        ? Math.round((site.activeSessions / site.totalConnectors) * 100)
        : 0
    })
    
    return Array.from(siteMap.values())
  }
  
  // Helper functions for site data
  const getSiteAddress = (siteName) => {
    const addresses = {
      'Ängelholm': 'Åkerslundsgatan 46, 262 73 Ängelholm',
      'Farhult': 'Farhultsvägen 111, 263 93 Farhult',
      'Höganäs': 'Centralgatan 45, 263 31 Höganäs'
    }
    return addresses[siteName] || `${siteName}, Sweden`
  }
  
  const getSiteOperator = (siteName) => {
    const operators = {
      'Ängelholm': 'Espa',
      'Farhult': 'WATTR',
      'Höganäs': 'Circle K'
    }
    return operators[siteName] || 'WATTR'
  }
  
  const getSiteCoordinates = (siteName) => {
    const coordinates = {
      'Ängelholm': [56.2440, 12.8630], // Åkerslundsgatan 46, 262 73 Ängelholm
      'Farhult': [56.2500, 12.8700],   // Farhultsvägen 111, 263 93 Farhult  
      'Höganäs': [56.2000, 12.5500]    // Centralgatan 45, 263 31 Höganäs
    }
    return coordinates[siteName] || [56.2440, 12.8630]
  }
  
  // More accurate coordinates for specific addresses (manually researched)
  const getAccurateCoordinates = (siteName) => {
    const accurateCoords = {
      'Ängelholm': [56.2440, 12.8630], // Åkerslundsgatan 46, 262 73 Ängelholm - specific street address
      'Farhult': [56.2500, 12.8700],   // Farhultsvägen 111, 263 93 Farhult - village center
      'Höganäs': [56.2000, 12.5500]    // Centralgatan 45, 263 31 Höganäs - city center area
    }
    return accurateCoords[siteName] || [56.2440, 12.8630]
  }
  
  // Force specific coordinates for testing - these should be more accurate
  const getTestCoordinates = (siteName) => {
    const testCoords = {
      'Ängelholm': [56.2440, 12.8630], // Updated to specific street address
      'Farhult': [56.2500, 12.8700],   // Keep current for now
      'Höganäs': [56.2000, 12.5500]    // Keep current for now
    }
    return testCoords[siteName] || [56.2440, 12.8630]
  }
  
  // Get accurate coordinates for specific addresses
  const getAccurateSiteCoordinates = async (siteName) => {
    const addresses = {
      'Ängelholm': 'Åkerslundsgatan 46, 262 73 Ängelholm, Sweden',
      'Farhult': 'Farhultsvägen 111, 263 93 Farhult, Sweden',
      'Höganäs': 'Centralgatan 45, 263 31 Höganäs, Sweden'
    }
    
    const address = addresses[siteName]
    if (address) {
      try {
        const coords = await geocodeAddress(address)
        if (coords) {
          console.log(`Geocoded ${siteName}: ${address} -> ${coords}`)
          return coords
        }
      } catch (error) {
        console.log(`Geocoding failed for ${siteName}, using default coordinates`)
      }
    }
    
    return getSiteCoordinates(siteName)
  }
  
  const getSiteType = (siteName) => {
    return siteName.includes('Höganäs') ? 'hub' : 
           siteName.includes('Farhult') ? 'satellite' : 'hub'
  }
  
  const getSiteStatus = (connector) => {
    if (connector.availability === 'Inoperative') return 'offline'
    if (connector.errorCode) return 'maintenance'
    return 'active'
  }
  
  const getSiteFeatures = (siteName) => {
    const features = {
      'Ängelholm': ['Fast Charging', 'Payment Terminal', 'Restrooms', 'WiFi'],
      'Farhult': ['Satellite Charging', 'Mobile App', 'Reservation System'],
      'Höganäs': ['Ultra-Fast Charging', 'Convenience Store', 'Restaurant', 'Parking']
    }
    return features[siteName] || ['Fast Charging', 'Mobile App']
  }
  
  const getSiteContactInfo = (siteName) => {
    const contacts = {
      'Ängelholm': { phone: '+46 431 00 00 00', email: 'angelholm@espa.se' },
      'Farhult': { phone: '+46 431 00 00 01', email: 'farhult@wattr.se' },
      'Höganäs': { phone: '+46 42 00 00 02', email: 'hoganas@circlek.se' }
    }
    return contacts[siteName] || { phone: '+46 431 00 00 00', email: 'info@wattr.se' }
  }

  // Define loadSitesData function after all helper functions are defined
  const loadSitesData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true)
      setGeocodingInProgress(true)
      
      // For refreshes, preserve existing geocoded coordinates to avoid reverting to city center
      let existingSites = []
      if (isRefresh && sites.length > 0) {
        existingSites = sites
        console.log('Auto-refresh: preserving existing geocoded coordinates')
      }
      
      // Try to fetch real data from backend
      // TEMPORARY: Force demo data to ensure Swedish names are displayed
      // TODO: Remove this flag once backend data is fixed to use Swedish names
      const forceDemoData = true
      
      // Skip backend entirely for now - force demo data with Swedish names
      if (false) {
        const response = await fetch(getApiUrl('/api/connectors'))
        if (response.ok) {
        const data = await response.json()
        const realSites = await processConnectorDataToSites(data.connectors)
        
        // Force Swedish names regardless of backend data
        const sitesWithSwedishNames = realSites.map(site => {
          const swedishNameMap = {
            'Downtown Mall': 'Ängelholm',
            'Business District': 'Farhult', 
            'Highway Rest Stop': 'Höganäs'
          }
          const swedishName = swedishNameMap[site.name] || site.name
          return {
            ...site,
            name: swedishName,
            description: `${swedishName} charging location`
          }
        })
        
        // Only update if data has actually changed to prevent unnecessary re-renders
        setSites(prevSites => {
          if (JSON.stringify(prevSites) !== JSON.stringify(sitesWithSwedishNames)) {
            console.log('Loaded real charging sites data with Swedish names:', sitesWithSwedishNames.length, 'sites')
            return sitesWithSwedishNames
          }
          return prevSites // No change, keep existing data
        })
        } else {
          throw new Error('Failed to fetch connector data')
        }
      } else {
        // Force demo data
        console.log('Using demo data (forced) - timestamp:', new Date().toISOString(), '- VERSION: Swedish Names Fix v1.0')
        
        let updatedDemoSites
        if (isRefresh && existingSites.length > 0) {
          // For refreshes, preserve existing geocoded coordinates
          console.log('Auto-refresh: preserving existing coordinates to avoid reverting to city center')
          updatedDemoSites = existingSites
        } else {
          // Only geocode on initial load or when not refreshing
          updatedDemoSites = await processDemoSitesWithCustomInfo()
          console.log('Demo sites loaded:', updatedDemoSites.map(s => ({ name: s.name, address: s.address, coordinates: s.coordinates })))
        }
        
        // Only update if data has actually changed
        setSites(prevSites => {
          if (JSON.stringify(prevSites) !== JSON.stringify(updatedDemoSites)) {
            console.log('Loaded demo sites data:', updatedDemoSites.length, 'sites')
            return updatedDemoSites
          }
          return prevSites // No change, keep existing data
        })
      }
    } catch (error) {
      console.log('Backend not available, using demo data:', error.message)
      // Fallback to demo data with custom site info
      let updatedDemoSites
      if (isRefresh && existingSites.length > 0) {
        // For refreshes, preserve existing geocoded coordinates
        console.log('Auto-refresh error: preserving existing coordinates to avoid reverting to city center')
        updatedDemoSites = existingSites
      } else {
        updatedDemoSites = await processDemoSitesWithCustomInfo()
      }
      
      // Only update if data has actually changed
      setSites(prevSites => {
        if (JSON.stringify(prevSites) !== JSON.stringify(updatedDemoSites)) {
          return updatedDemoSites
        }
        return prevSites // No change, keep existing data
      })
    } finally {
      setInitialLoading(false)
      setGeocodingInProgress(false)
      if (isRefresh) setRefreshing(false)
    }
  }, []) // No dependencies to avoid circular dependency

  // useEffect to call loadSitesData after it's defined
  useEffect(() => {
    loadSitesData()
    
    // Set up auto-refresh if enabled (less frequent to reduce annoyance)
    if (settings.autoRefresh) {
      const interval = setInterval(() => {
        // Only refresh if page is visible and user is active
        if (document.visibilityState === 'visible') {
          loadSitesData(true)
        }
      }, settings.refreshInterval * 1000) // Use user-configurable interval (default 60s)
      return () => clearInterval(interval)
    }
  }, [loadSitesData, settings.autoRefresh, settings.refreshInterval])

  // Memoized filtered sites calculation
  const filteredSites = useMemo(() => {
    return sites.filter(site => {
    const matchesSearch = site.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         site.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         site.address.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesStatusFilter = filterStatus === 'all' || site.status === filterStatus
      const matchesOperatorFilter = filterOperator === 'all' || site.operator === filterOperator
      return matchesSearch && matchesStatusFilter && matchesOperatorFilter
    })
  }, [sites, searchTerm, filterStatus, filterOperator])

  // Memoized unique operators for filter dropdown
  const uniqueOperators = useMemo(() => {
    return [...new Set(sites.map(site => site.operator))]
  }, [sites])

  // Optimized bulk operations handlers with useCallback
  const handleSiteSelection = useCallback((siteId, isSelected) => {
    if (isSelected) {
      setSelectedSites(prev => [...prev, siteId])
    } else {
      setSelectedSites(prev => prev.filter(id => id !== siteId))
    }
  }, [])

  const handleSelectAll = useCallback(() => {
    if (selectedSites.length === filteredSites.length) {
      setSelectedSites([])
    } else {
      setSelectedSites(filteredSites.map(site => site.id))
    }
  }, [selectedSites.length, filteredSites])

  const handleBulkStatusUpdate = useCallback((newStatus) => {
    // In a real app, this would make API calls to update multiple sites
    console.log(`Updating ${selectedSites.length} sites to status: ${newStatus}`)
    setSelectedSites([])
    setShowBulkActions(false)
  }, [selectedSites.length])

  // Generate smart insights based on site data
  const generateSmartInsights = () => {
    const insights = []
    
    // High utilization insights
    const highUtilizationSites = sites.filter(site => site.utilizationRate > 90)
    if (highUtilizationSites.length > 0) {
      insights.push({
        id: 1,
        type: 'optimization',
        icon: FiTrendingUp,
        title: 'High Utilization Detected',
        message: `${highUtilizationSites.length} site${highUtilizationSites.length > 1 ? 's' : ''} showing >90% utilization`,
        action: 'Consider adding more connectors or dynamic pricing',
        impact: 'High',
        sites: highUtilizationSites.map(s => s.id)
      })
    }

    // Maintenance insights
    const maintenanceSites = sites.filter(site => site.status === 'maintenance')
    if (maintenanceSites.length > 0) {
      insights.push({
        id: 2,
        type: 'maintenance',
        icon: FiTool,
        title: 'Maintenance Required',
        message: `${maintenanceSites.length} site${maintenanceSites.length > 1 ? 's' : ''} in maintenance mode`,
        action: 'Schedule maintenance or check status',
        impact: 'Medium',
        sites: maintenanceSites.map(s => s.id)
      })
    }

    // Revenue optimization insights
    const lowUtilizationSites = sites.filter(site => site.utilizationRate < 30 && site.status === 'active')
    if (lowUtilizationSites.length > 0) {
      insights.push({
        id: 3,
        type: 'revenue',
        icon: FiDollarSign,
        title: 'Revenue Optimization Opportunity',
        message: `${lowUtilizationSites.length} site${lowUtilizationSites.length > 1 ? 's' : ''} with low utilization`,
        action: 'Consider promotional pricing or marketing',
        impact: 'Medium',
        sites: lowUtilizationSites.map(s => s.id)
      })
    }

    // Offline sites insights
    const offlineSites = sites.filter(site => site.status === 'offline')
    if (offlineSites.length > 0) {
      insights.push({
        id: 4,
        type: 'critical',
        icon: FiAlertTriangle,
        title: 'Critical: Offline Sites',
        message: `${offlineSites.length} site${offlineSites.length > 1 ? 's' : ''} currently offline`,
        action: 'Immediate attention required',
        impact: 'Critical',
        sites: offlineSites.map(s => s.id)
      })
    }

    return insights
  }

  // Generate notifications based on site status
  const generateNotifications = () => {
    const notifications = []
    
    sites.forEach(site => {
      if (site.utilizationRate > 95) {
        notifications.push({
          id: `high-util-${site.id}`,
          type: 'warning',
          title: 'High Utilization',
          message: `${site.name} is at ${site.utilizationRate}% capacity`,
          timestamp: new Date(),
          siteId: site.id
        })
      }
      
      if (site.status === 'offline') {
        notifications.push({
          id: `offline-${site.id}`,
          type: 'error',
          title: 'Site Offline',
          message: `${site.name} is currently offline`,
          timestamp: new Date(),
          siteId: site.id
        })
      }
      
      if (site.availableConnectors === 0 && site.status === 'active') {
        notifications.push({
          id: `full-${site.id}`,
          type: 'info',
          title: 'Site Full',
          message: `${site.name} has no available connectors`,
          timestamp: new Date(),
          siteId: site.id
        })
      }
    })
    
    return notifications
  }

  // Keyboard shortcuts handler
  const handleKeyboardShortcuts = (e) => {
    if (e.ctrlKey || e.metaKey) {
      switch(e.key) {
        case 'a':
          e.preventDefault()
          handleSelectAll()
          break
        case 'm':
          e.preventDefault()
          if (selectedSites.length > 0) {
            handleBulkStatusUpdate('maintenance')
          }
          break
        case 'r':
          e.preventDefault()
          // Trigger refresh
          break
        case 'i':
          e.preventDefault()
          setShowInsights(!showInsights)
          break
        case 'n':
          e.preventDefault()
          setShowNotifications(!showNotifications)
          break
      }
    }
    
    if (e.key === 'Escape') {
      setSelectedSites([])
      setShowNotifications(false)
      setContextMenu(null)
    }
  }

  // Context menu handlers
  const handleContextMenu = (e, site) => {
    e.preventDefault()
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      site: site
    })
  }

  const handleContextMenuAction = (action, site) => {
    switch (action) {
      case 'view':
        handleSiteClick(site.id)
        break
      case 'maintenance':
        handleBulkStatusUpdate('maintenance')
        break
      case 'activate':
        handleBulkStatusUpdate('active')
        break
      case 'select':
        handleSiteSelection(site.id, !selectedSites.includes(site.id))
        break
    }
    setContextMenu(null)
  }

  // Close context menu when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null)
    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [])

  // Create custom map icons
  const createMapIcon = (status, size = 30) => {
    const color = status === 'active' ? '#10b981' : 
                  status === 'maintenance' ? '#f59e0b' : '#ef4444'
    
    return new Icon({
      iconUrl: `data:image/svg+xml;base64,${btoa(`
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="12" cy="12" r="11" fill="${color}" stroke="white" stroke-width="3"/>
          <path d="M12 2L13.09 8.26L20 9L13.09 9.74L12 16L10.91 9.74L4 9L10.91 8.26L12 2Z" fill="white"/>
        </svg>
      `)}`,
      iconSize: [size, size],
      iconAnchor: [size/2, size/2],
      popupAnchor: [0, -size/2]
    })
  }

  // Memoized map center calculation
  const calculatedMapCenter = useMemo(() => {
    if (sites.length > 0) {
      const validSites = sites.filter(site => site.coordinates && site.coordinates.length === 2)
      if (validSites.length > 0) {
        // Calculate bounds to fit all sites
        const lats = validSites.map(site => site.coordinates[0])
        const lngs = validSites.map(site => site.coordinates[1])
        
        const minLat = Math.min(...lats)
        const maxLat = Math.max(...lats)
        const minLng = Math.min(...lngs)
        const maxLng = Math.max(...lngs)
        
        // Calculate center point
        const centerLat = (minLat + maxLat) / 2
        const centerLng = (minLng + maxLng) / 2
        
        return [centerLat, centerLng]
      }
    }
    // Fallback to default Oslo coordinates if no valid sites
    return [59.9139, 10.7522]
  }, [sites])

  // Update map center when calculated center changes
  useEffect(() => {
    setMapCenter(calculatedMapCenter)
  }, [calculatedMapCenter])

  const getStatusColor = (status) => {
    if (isDark) {
      switch (status) {
        case 'active': return 'bg-green-900/50 text-green-300'
        case 'maintenance': return 'bg-yellow-900/50 text-yellow-300'
        case 'offline': return 'bg-red-900/50 text-red-300'
        default: return 'bg-gray-800 text-gray-300'
      }
    } else {
      switch (status) {
        case 'active': return 'bg-green-100 text-green-800'
        case 'maintenance': return 'bg-yellow-100 text-yellow-800'
        case 'offline': return 'bg-red-100 text-red-800'
        default: return 'bg-gray-100 text-gray-800'
      }
    }
  }

  const getUtilizationColor = (rate) => {
    if (rate >= 90) return 'text-red-600'
    if (rate >= 70) return 'text-yellow-600'
    return 'text-green-600'
  }

  const handleSiteClick = (siteId) => {
    // Navigate to ChargeVision for this site using the prop
    if (onSiteClick) {
      onSiteClick(siteId)
    }
  }

  // Charging Sites settings configuration
  const chargingSitesSettings = [
    {
      label: 'Show Offline Sites',
      description: 'Display sites that are currently offline',
      type: 'toggle',
      value: settings.showOfflineSites,
      onChange: (value) => setSettings(prev => ({ ...prev, showOfflineSites: value }))
    },
    {
      label: 'Default View',
      description: 'Default layout for site display',
      type: 'select',
      value: settings.defaultView,
      onChange: (value) => setSettings(prev => ({ ...prev, defaultView: value })),
      options: [
        { value: 'grid', label: 'Grid View' },
        { value: 'list', label: 'List View' }
      ]
    },
    {
      label: 'Auto Refresh',
      description: 'Automatically refresh site data',
      type: 'toggle',
      value: settings.autoRefresh,
      onChange: (value) => setSettings(prev => ({ ...prev, autoRefresh: value }))
    },
    {
      label: 'Show Detailed Stats',
      description: 'Display additional performance statistics',
      type: 'toggle',
      value: settings.showDetailedStats,
      onChange: (value) => setSettings(prev => ({ ...prev, showDetailedStats: value }))
    },
    {
      label: 'Enable Notifications',
      description: 'Show alerts for site status changes',
      type: 'toggle',
      value: settings.enableNotifications,
      onChange: (value) => setSettings(prev => ({ ...prev, enableNotifications: value }))
    }
  ]

  if (initialLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center transition-colors ${
        isDark ? 'bg-slate-900' : 'bg-gray-50'
      }`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className={`mt-4 transition-colors ${
            isDark ? 'text-slate-300' : 'text-gray-600'
          }`}>Loading Charging Sites...</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`min-h-screen transition-colors ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>
      {/* Status Awareness Bar */}
      {notifications.length > 0 && (
        <div className={`border-l-4 px-6 py-3 transition-colors ${
          notifications.some(n => n.type === 'error') 
            ? 'bg-red-50 border-red-400' 
            : notifications.some(n => n.type === 'warning')
            ? 'bg-yellow-50 border-yellow-400'
            : 'bg-blue-50 border-blue-400'
        } ${isDark ? 'bg-slate-800 border-slate-600' : ''}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <FiAlertTriangle className={`h-5 w-5 ${
                  notifications.some(n => n.type === 'error') 
                    ? 'text-red-400' 
                    : notifications.some(n => n.type === 'warning')
                    ? 'text-yellow-400'
                    : 'text-blue-400'
                }`} />
              </div>
              <div className="ml-3">
                <p className={`text-sm font-medium ${
                  notifications.some(n => n.type === 'error') 
                    ? 'text-red-800' 
                    : notifications.some(n => n.type === 'warning')
                    ? 'text-yellow-800'
                    : 'text-blue-800'
                } ${isDark ? 'text-white' : ''}`}>
                  {notifications.length} site{notifications.length !== 1 ? 's' : ''} require{notifications.length === 1 ? 's' : ''} attention
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className={`text-sm font-medium ${
                notifications.some(n => n.type === 'error') 
                  ? 'text-red-600 hover:text-red-500' 
                  : notifications.some(n => n.type === 'warning')
                  ? 'text-yellow-600 hover:text-yellow-500'
                  : 'text-blue-600 hover:text-blue-500'
              } ${isDark ? 'text-slate-300 hover:text-white' : ''}`}
            >
              View Details
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className={`border-b px-6 py-4 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between">
          <div>
            <h1 className={`text-2xl font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Charging Sites</h1>
            <p className={`transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>Manage and monitor your charging infrastructure</p>
          </div>
          <div className="flex items-center space-x-4">
            {(refreshing || geocodingInProgress) && (
              <div className="flex items-center space-x-2 text-sm text-blue-600">
                <FiRefreshCw className="w-4 h-4 animate-spin" />
                <span>{geocodingInProgress ? 'Updating locations...' : 'Refreshing...'}</span>
              </div>
            )}
            
            {/* View Mode Toggle */}
            <div className={`flex rounded-lg border transition-colors ${
              isDark ? 'border-slate-600' : 'border-gray-300'
            }`}>
              <button
                onClick={() => handleViewModeChange('grid')}
                className={`p-2 rounded-l-lg transition-colors ${
                  viewMode === 'grid'
                    ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-600 text-white'
                    : isDark ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-gray-100 text-gray-600'
                }`}
              >
                <FiGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleViewModeChange('list')}
                className={`p-2 border-l transition-colors ${
                  isDark ? 'border-slate-600' : 'border-gray-300'
                } ${
                  viewMode === 'list'
                    ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-600 text-white'
                    : isDark ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-gray-100 text-gray-600'
                }`}
              >
                <FiList className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleViewModeChange('map')}
                className={`p-2 rounded-r-lg border-l transition-colors ${
                  isDark ? 'border-slate-600' : 'border-gray-300'
                } ${
                  viewMode === 'map'
                    ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-600 text-white'
                    : isDark ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-gray-100 text-gray-600'
                }`}
              >
                <FiMap className="w-4 h-4" />
              </button>
            </div>

            {/* Smart Insights Toggle */}
            <button
              onClick={() => setShowInsights(!showInsights)}
              className={`flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors ${
                showInsights
                  ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-600 text-white'
                  : isDark ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-gray-100 text-gray-600'
              }`}
              title="Toggle Smart Insights (Ctrl+I)"
            >
              <FiSun className="w-4 h-4" />
              <span className="text-sm">Insights</span>
              {insights.length > 0 && (
                <span className={`px-1.5 py-0.5 text-xs rounded-full ${
                  isDark ? 'bg-blue-500 text-white' : 'bg-blue-100 text-blue-800'
                }`}>
                  {insights.length}
                </span>
              )}
            </button>

            {/* Notifications Toggle */}
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className={`flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors ${
                showNotifications
                  ? isDark ? 'bg-orange-600 text-white' : 'bg-orange-600 text-white'
                  : isDark ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-gray-100 text-gray-600'
              }`}
              title="Toggle Notifications (Ctrl+N)"
            >
              <FiBell className="w-4 h-4" />
              <span className="text-sm">Alerts</span>
              {notifications.length > 0 && (
                <span className={`px-1.5 py-0.5 text-xs rounded-full ${
                  notifications.some(n => n.type === 'error') 
                    ? 'bg-red-500 text-white'
                    : notifications.some(n => n.type === 'warning')
                    ? 'bg-yellow-500 text-white'
                    : 'bg-blue-500 text-white'
                }`}>
                  {notifications.length}
                </span>
              )}
            </button>

            {/* Keyboard Shortcuts Help */}
            <button
              className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                isDark ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-gray-100 text-gray-600'
              }`}
              title="Keyboard Shortcuts: Ctrl+A (Select All), Ctrl+M (Maintenance), Ctrl+I (Insights), Ctrl+N (Notifications), Esc (Cancel)"
            >
              <span className="text-xs">⌨️</span>
            </button>

            <SettingsButton 
              settings={chargingSitesSettings}
              hasAccess={hasPermission('chargingSitesSettings')}
              className="border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            
            <div className="relative">
              <FiSearch className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-400'
              }`} />
              <input
                type="text"
                placeholder="Search sites..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent w-64 transition-colors ${
                  isDark 
                    ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                    : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500'
                }`}
              />
            </div>
            
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent transition-colors ${
                isDark 
                  ? 'bg-slate-700 border-slate-600 text-white' 
                  : 'bg-white border-gray-300 text-gray-900'
              }`}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="maintenance">Maintenance</option>
              <option value="offline">Offline</option>
            </select>

            <select
              value={filterOperator}
              onChange={(e) => setFilterOperator(e.target.value)}
              className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent transition-colors ${
                isDark 
                  ? 'bg-slate-700 border-slate-600 text-white' 
                  : 'bg-white border-gray-300 text-gray-900'
              }`}
            >
              <option value="all">All Operators</option>
              {uniqueOperators.map(operator => (
                <option key={operator} value={operator}>{operator}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedSites.length > 0 && (
        <div className={`border-b px-6 py-3 transition-colors ${
          isDark ? 'bg-blue-900/20 border-blue-800' : 'bg-blue-50 border-blue-200'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <span className={`text-sm font-medium transition-colors ${
                isDark ? 'text-blue-300' : 'text-blue-700'
              }`}>
                {selectedSites.length} site{selectedSites.length !== 1 ? 's' : ''} selected
              </span>
              <button
                onClick={handleSelectAll}
                className={`text-sm transition-colors ${
                  isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-700'
                }`}
              >
                {selectedSites.length === filteredSites.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => handleBulkStatusUpdate('maintenance')}
                className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                  isDark 
                    ? 'bg-yellow-900/50 text-yellow-300 hover:bg-yellow-900/70' 
                    : 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200'
                }`}
              >
                Set Maintenance
              </button>
              <button
                onClick={() => handleBulkStatusUpdate('active')}
                className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                  isDark 
                    ? 'bg-green-900/50 text-green-300 hover:bg-green-900/70' 
                    : 'bg-green-100 text-green-800 hover:bg-green-200'
                }`}
              >
                Set Active
              </button>
              <button
                onClick={() => setSelectedSites([])}
                className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                  isDark 
                    ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' 
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smart Insights Panel */}
      {showInsights && insights.length > 0 && (
        <div className={`border-b px-6 py-4 transition-colors ${
          isDark ? 'bg-blue-900/20 border-blue-800' : 'bg-blue-50 border-blue-200'
        }`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className={`text-lg font-semibold transition-colors ${
              isDark ? 'text-blue-300' : 'text-blue-700'
            }`}>
              Smart Insights
            </h3>
            <button
              onClick={() => setShowInsights(false)}
              className={`p-1 rounded-lg transition-colors ${
                isDark ? 'hover:bg-blue-800 text-blue-400' : 'hover:bg-blue-100 text-blue-600'
              }`}
            >
              <FiX className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {insights.map((insight) => {
              const IconComponent = insight.icon
              return (
                <div
                  key={insight.id}
                  className={`p-4 rounded-lg border transition-colors ${
                    isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start space-x-3">
                    <div className={`p-2 rounded-lg ${
                      insight.type === 'critical' ? 'bg-red-100 text-red-600' :
                      insight.type === 'optimization' ? 'bg-blue-100 text-blue-600' :
                      insight.type === 'maintenance' ? 'bg-yellow-100 text-yellow-600' :
                      'bg-green-100 text-green-600'
                    } ${isDark ? 'bg-slate-700' : ''}`}>
                      <IconComponent className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <h4 className={`font-medium text-sm transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>
                        {insight.title}
                      </h4>
                      <p className={`text-xs mt-1 transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>
                        {insight.message}
                      </p>
                      <p className={`text-xs mt-2 font-medium ${
                        insight.type === 'critical' ? 'text-red-600' :
                        insight.type === 'optimization' ? 'text-blue-600' :
                        insight.type === 'maintenance' ? 'text-yellow-600' :
                        'text-green-600'
                      }`}>
                        {insight.action}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Notifications Panel */}
      {showNotifications && notifications.length > 0 && (
        <div className={`border-b px-6 py-4 transition-colors ${
          isDark ? 'bg-orange-900/20 border-orange-800' : 'bg-orange-50 border-orange-200'
        }`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className={`text-lg font-semibold transition-colors ${
              isDark ? 'text-orange-300' : 'text-orange-700'
            }`}>
              Active Alerts
            </h3>
            <button
              onClick={() => setShowNotifications(false)}
              className={`p-1 rounded-lg transition-colors ${
                isDark ? 'hover:bg-orange-800 text-orange-400' : 'hover:bg-orange-100 text-orange-600'
              }`}
            >
              <FiX className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-3">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                className={`flex items-start space-x-3 p-3 rounded-lg transition-colors ${
                  isDark ? 'bg-slate-800 border border-slate-700' : 'bg-white border border-slate-200'
                }`}
              >
                <div className={`w-2 h-2 rounded-full mt-2 ${
                  notification.type === 'error' ? 'bg-red-500' :
                  notification.type === 'warning' ? 'bg-yellow-500' :
                  'bg-blue-500'
                }`}></div>
                <div className="flex-1">
                  <h4 className={`font-medium text-sm transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>
                    {notification.title}
                  </h4>
                  <p className={`text-xs mt-1 transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>
                    {notification.message}
                  </p>
                  <p className={`text-xs mt-1 transition-colors ${
                    isDark ? 'text-slate-500' : 'text-gray-500'
                  }`}>
                    {notification.timestamp.toLocaleTimeString()}
                  </p>
                </div>
                <button
                  onClick={() => handleSiteClick(notification.siteId)}
                  className={`text-xs px-2 py-1 rounded transition-colors ${
                    isDark 
                      ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' 
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  View Site
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="p-6">
        {/* Summary Cards - Hide when in map view to give more space */}
        {viewMode !== 'map' && (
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
                }`}>{sites.length}</p>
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
                }`}>{sites.filter(s => s.status === 'active').length}</p>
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
                }`}>{sites.reduce((sum, site) => sum + site.totalConnectors, 0)}</p>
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
                }`}>{sites.reduce((sum, site) => sum + site.currentPower, 0)} kW</p>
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
        )}

        {/* Sites Grid/List/Map */}
        {viewMode === 'map' ? (
          <div className={`rounded-xl shadow-sm border transition-colors ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            <div className="p-4 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between mb-2">
                <h3 className={`text-lg font-semibold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>Charging Sites Map</h3>
                <div className="flex items-center space-x-4">
                  <button
                    onClick={() => {
                      if (filteredSites.length > 0) {
                        const validSites = filteredSites.filter(site => site.coordinates && site.coordinates.length === 2)
                        if (validSites.length > 0) {
                          const lats = validSites.map(site => site.coordinates[0])
                          const lngs = validSites.map(site => site.coordinates[1])
                          const bounds = [[Math.min(...lats), Math.min(...lngs)], [Math.max(...lats), Math.max(...lngs)]]
                          // This will be handled by the map component
                          window.fitToSites = bounds
                        }
                      }
                    }}
                    className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                      isDark 
                        ? 'bg-blue-600 text-white hover:bg-blue-700' 
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                    title="Fit map to show all sites"
                  >
                    <FiTarget className="w-4 h-4 inline mr-1" />
                    Fit to Sites
                  </button>
                  <div className="flex items-center space-x-4 text-xs">
                    <div className="flex items-center space-x-1">
                      <div className="w-3 h-3 rounded-full bg-green-500"></div>
                      <span className={isDark ? 'text-slate-300' : 'text-gray-600'}>Active</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                      <span className={isDark ? 'text-slate-300' : 'text-gray-600'}>Maintenance</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <div className="w-3 h-3 rounded-full bg-red-500"></div>
                      <span className={isDark ? 'text-slate-300' : 'text-gray-600'}>Offline</span>
                    </div>
                  </div>
                </div>
              </div>
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>
                {filteredSites.length} site{filteredSites.length !== 1 ? 's' : ''} shown • Click markers for details
              </p>
            </div>
            <div className="h-[70vh] w-full">
              <MapContainer
                center={mapCenter}
                zoom={10}
                className="h-full w-full"
                style={{ height: '100%', width: '100%' }}
                key={`map-${mapCenter[0]}-${mapCenter[1]}`}
              >
                <TileLayer
                  url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                  maxZoom={18}
                  minZoom={3}
                />
                <CustomZoomControl isDark={isDark} />
                <FitToSites />
                
          {filteredSites
            .filter(site => site.coordinates && site.coordinates.length === 2 && 
                           !isNaN(site.coordinates[0]) && !isNaN(site.coordinates[1]))
            .map((site) => (
                    <Marker
              key={site.id}
                      position={site.coordinates}
                      icon={createMapIcon(site.status)}
                      eventHandlers={{
                        click: () => handleSiteClick(site.id)
                      }}
                    >
                    <Popup>
                      <div className={`p-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                        <h4 className="font-semibold text-sm mb-2">{site.name}</h4>
                        <p className="text-xs mb-2">{site.address}</p>
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span>Status:</span>
                            <span className={`font-medium ${
                              site.status === 'active' ? 'text-green-600' :
                              site.status === 'maintenance' ? 'text-yellow-600' : 'text-red-600'
                            }`}>
                              {site.status}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Connectors:</span>
                            <span>{site.activeSessions}/{site.totalConnectors}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Power:</span>
                            <span>{site.currentPower}/{site.totalPower} kW</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Utilization:</span>
                            <span className={`font-medium ${getUtilizationColor(site.utilizationRate)}`}>
                              {site.utilizationRate}%
                            </span>
                          </div>
                        </div>
                        <button
              onClick={() => handleSiteClick(site.id)}
                          className="mt-2 w-full px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition-colors"
                        >
                          View Details
                        </button>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          </div>
        ) : (
          <div className={`grid gap-6 ${
            viewMode === 'list' 
              ? 'grid-cols-1' 
              : 'grid-cols-1 lg:grid-cols-2 xl:grid-cols-3'
          }`}>
          {filteredSites.map((site) => (
            <div
              key={site.id}
                onContextMenu={(e) => handleContextMenu(e, site)}
                className={`rounded-xl shadow-sm border p-6 transition-all duration-200 hover:shadow-lg ${
                  viewMode === 'list' ? 'hover:scale-[1.02]' : 'hover:scale-105'
                } ${
                isDark 
                  ? 'bg-slate-800 border-slate-700 hover:border-slate-600' 
                  : 'bg-white border-slate-200 hover:border-slate-300'
                } ${
                  selectedSites.includes(site.id) 
                    ? isDark 
                      ? 'ring-2 ring-blue-500 bg-blue-900/20' 
                      : 'ring-2 ring-blue-500 bg-blue-50'
                    : ''
                }`}
              >
                {/* Selection Checkbox */}
              <div className="flex items-start justify-between mb-4">
                  <input
                    type="checkbox"
                    checked={selectedSites.includes(site.id)}
                    onChange={(e) => {
                      e.stopPropagation()
                      handleSiteSelection(site.id, e.target.checked)
                    }}
                    className={`w-4 h-4 rounded border-2 transition-colors ${
                      isDark 
                        ? 'border-slate-600 bg-slate-700 text-blue-500' 
                        : 'border-gray-300 bg-white text-blue-600'
                    }`}
                  />
                  <div className="flex items-center space-x-2">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(site.status)}`}>
                      {site.status}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleSiteClick(site.id)
                      }}
                      className={`p-1 rounded-lg transition-colors ${
                        isDark 
                          ? 'hover:bg-slate-700 text-slate-400' 
                          : 'hover:bg-gray-100 text-gray-600'
                      }`}
                    >
                      <FiEye className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Site Header */}
                <div className="mb-4">
                  <h3 className={`text-lg font-semibold transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{site.name}</h3>
                  <p className={`text-sm transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>{site.description}</p>
                  <p className={`text-xs transition-colors ${
                    isDark ? 'text-slate-500' : 'text-gray-500'
                  }`}>{site.address}</p>
              </div>

              {/* Site Stats */}
                <div className={`grid grid-cols-2 gap-4 mb-4 p-3 rounded-lg transition-colors ${
                  isDark ? 'bg-slate-700/50' : 'bg-slate-50'
                }`}>
                  <div className="text-center">
                    <div className="flex items-center justify-center mb-1">
                      <FiUsers className={`w-4 h-4 mr-1 transition-colors ${
                        isDark ? 'text-blue-400' : 'text-blue-600'
                      }`} />
                  <p className={`text-xs transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Connectors</p>
                    </div>
                  <p className={`text-lg font-semibold transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>
                    {site.activeSessions}/{site.totalConnectors}
                  </p>
                    <p className={`text-xs transition-colors ${
                      isDark ? 'text-slate-500' : 'text-gray-500'
                    }`}>
                      {site.availableConnectors} available
                  </p>
                </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center mb-1">
                      <FiZap className={`w-4 h-4 mr-1 transition-colors ${
                        isDark ? 'text-green-400' : 'text-green-600'
                      }`} />
                  <p className={`text-xs transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Power</p>
                    </div>
                  <p className={`text-lg font-semibold transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>
                    {site.currentPower}/{site.totalPower} kW
                  </p>
                    <p className={`text-xs transition-colors ${
                      isDark ? 'text-slate-500' : 'text-gray-500'
                    }`}>
                      {Math.round((site.currentPower / site.totalPower) * 100)}% capacity
                  </p>
                </div>
              </div>

              {/* Utilization */}
              <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center">
                      <FiTrendingUp className={`w-4 h-4 mr-1 transition-colors ${
                        isDark ? 'text-orange-400' : 'text-orange-600'
                      }`} />
                  <p className={`text-xs transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Utilization</p>
                    </div>
                    <div className="flex items-center space-x-2">
                  <p className={`text-xs font-medium ${getUtilizationColor(site.utilizationRate)}`}>
                    {site.utilizationRate}%
                  </p>
                      {site.utilizationRate >= 90 && (
                        <FiAlertTriangle className="w-3 h-3 text-red-500" />
                      )}
                      {site.utilizationRate < 30 && (
                        <FiCheckCircle className="w-3 h-3 text-green-500" />
                      )}
                </div>
                  </div>
                  <div className={`w-full rounded-full h-3 transition-colors ${
                  isDark ? 'bg-slate-700' : 'bg-gray-200'
                }`}>
                  <div
                      className={`h-3 rounded-full transition-all duration-300 ${
                      site.utilizationRate >= 90 ? 'bg-red-500' :
                      site.utilizationRate >= 70 ? 'bg-yellow-500' : 'bg-green-500'
                    }`}
                    style={{ width: `${site.utilizationRate}%` }}
                  ></div>
                </div>
              </div>

              {/* Site Features */}
              <div className="mb-4">
                <p className={`text-xs mb-2 transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>Features</p>
                <div className="flex flex-wrap gap-1">
                  {site.features.slice(0, 3).map((feature, index) => (
                    <span
                      key={index}
                        className={`px-2 py-1 text-xs rounded-full transition-colors ${
                        isDark 
                          ? 'bg-slate-700 text-slate-300' 
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {feature}
                    </span>
                  ))}
                  {site.features.length > 3 && (
                      <span className={`px-2 py-1 text-xs rounded-full transition-colors ${
                      isDark 
                        ? 'bg-slate-700 text-slate-300' 
                        : 'bg-slate-100 text-slate-700'
                    }`}>
                      +{site.features.length - 3} more
                    </span>
                  )}
                </div>
              </div>

                {/* Real-time Status Indicator */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center">
                    <div className={`w-2 h-2 rounded-full mr-2 ${
                      site.status === 'active' ? 'bg-green-500 animate-pulse' :
                      site.status === 'maintenance' ? 'bg-yellow-500' : 'bg-red-500'
                    }`}></div>
                    <span className={`text-xs transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>
                      {site.status === 'active' ? 'Live' : 
                       site.status === 'maintenance' ? 'Maintenance' : 'Offline'}
                    </span>
                  </div>
                  <span className={`text-xs transition-colors ${
                    isDark ? 'text-slate-500' : 'text-gray-500'
                  }`}>
                    Updated {new Date(site.lastUpdated).toLocaleTimeString()}
                  </span>
              </div>

              {/* Operator and Hours */}
              <div className="flex items-center justify-between text-xs">
                <span className={`transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  {site.operator}
                </span>
                <span className={`transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>
                  {site.operatingHours}
                </span>
              </div>
            </div>
          ))}
        </div>
        )}

        {/* Empty State */}
        {filteredSites.length === 0 && (
          <div className={`text-center py-12 transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-500'
          }`}>
            <FiMapPin className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium mb-2">No sites found</p>
            <p className="text-sm">Try adjusting your search or filter criteria</p>
          </div>
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <div
          className={`fixed z-50 py-2 rounded-lg shadow-lg border transition-colors ${
            isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
          }`}
          style={{
            left: contextMenu.x,
            top: contextMenu.y,
          }}
        >
          <button
            onClick={() => handleContextMenuAction('view', contextMenu.site)}
            className={`w-full px-4 py-2 text-left text-sm transition-colors ${
              isDark ? 'hover:bg-slate-700 text-slate-300' : 'hover:bg-gray-100 text-gray-700'
            }`}
          >
            <FiEye className="w-4 h-4 inline mr-2" />
            View Details
          </button>
          <button
            onClick={() => handleContextMenuAction('select', contextMenu.site)}
            className={`w-full px-4 py-2 text-left text-sm transition-colors ${
              isDark ? 'hover:bg-slate-700 text-slate-300' : 'hover:bg-gray-100 text-gray-700'
            }`}
          >
            <FiCheckCircle className="w-4 h-4 inline mr-2" />
            {selectedSites.includes(contextMenu.site.id) ? 'Deselect' : 'Select'}
          </button>
          {contextMenu.site.status !== 'maintenance' && (
            <button
              onClick={() => handleContextMenuAction('maintenance', contextMenu.site)}
              className={`w-full px-4 py-2 text-left text-sm transition-colors ${
                isDark ? 'hover:bg-slate-700 text-slate-300' : 'hover:bg-gray-100 text-gray-700'
              }`}
            >
              <FiTool className="w-4 h-4 inline mr-2" />
              Set Maintenance
            </button>
          )}
          {contextMenu.site.status !== 'active' && (
            <button
              onClick={() => handleContextMenuAction('activate', contextMenu.site)}
              className={`w-full px-4 py-2 text-left text-sm transition-colors ${
                isDark ? 'hover:bg-slate-700 text-slate-300' : 'hover:bg-gray-100 text-gray-700'
              }`}
            >
              <FiCheckCircle className="w-4 h-4 inline mr-2" />
              Set Active
            </button>
          )}
        </div>
      )}
    </div>
  )
}
