import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { MapContainer, TileLayer, Marker, Popup, ZoomControl, useMap } from 'react-leaflet'
import { LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts'
import { Icon } from 'leaflet'
import { FiArrowLeft, FiTrendingUp, FiDollarSign, FiAlertTriangle, FiCheckCircle, FiX, FiBell } from 'react-icons/fi'
import SessionDetailModal from '../components/SessionDetailModal'
import SettingsButton from '../components/SettingsButton'
import { useTheme } from '../App'
import { getApiUrl } from '../utils/api'

// Standardized color system for charging statuses
const getStatusColors = (status, isDark = false) => {
  const colorMap = {
    'Available': {
      bg: isDark ? 'bg-green-900/20' : 'bg-green-50',
      border: isDark ? 'border-green-700' : 'border-green-200',
      text: isDark ? 'text-green-200' : 'text-green-800',
      badge: isDark ? 'bg-green-800 text-green-200' : 'bg-green-100 text-green-800',
      dot: 'bg-green-500'
    },
    'Preparing/Handshake': {
      bg: isDark ? 'bg-cyan-900/20' : 'bg-cyan-50',
      border: isDark ? 'border-cyan-700' : 'border-cyan-200',
      text: isDark ? 'text-cyan-200' : 'text-cyan-800',
      badge: isDark ? 'bg-cyan-800 text-cyan-200' : 'bg-cyan-100 text-cyan-800',
      dot: 'bg-cyan-500'
    },
    'Charging': {
      bg: isDark ? 'bg-blue-900/20' : 'bg-blue-50',
      border: isDark ? 'border-blue-700' : 'border-blue-200',
      text: isDark ? 'text-blue-200' : 'text-blue-800',
      badge: isDark ? 'bg-blue-800 text-blue-200' : 'bg-blue-100 text-blue-800',
      dot: 'bg-blue-500'
    },
    'SuspendedEV_or_SuspendedEVSE': {
      bg: isDark ? 'bg-cyan-900/30' : 'bg-cyan-100',
      border: isDark ? 'border-cyan-600' : 'border-cyan-300',
      text: isDark ? 'text-cyan-300' : 'text-cyan-700',
      badge: isDark ? 'bg-cyan-700 text-cyan-100' : 'bg-cyan-200 text-cyan-700',
      dot: 'bg-cyan-400'
    },
    'Finishing': {
      bg: isDark ? 'bg-purple-900/20' : 'bg-purple-50',
      border: isDark ? 'border-purple-700' : 'border-purple-200',
      text: isDark ? 'text-purple-200' : 'text-purple-800',
      badge: isDark ? 'bg-purple-800 text-purple-200' : 'bg-purple-100 text-purple-800',
      dot: 'bg-purple-500'
    },
    'Finished (plugged)': {
      bg: isDark ? 'bg-pink-900/20' : 'bg-pink-50',
      border: isDark ? 'border-pink-700' : 'border-pink-200',
      text: isDark ? 'text-pink-200' : 'text-pink-800',
      badge: isDark ? 'bg-pink-800 text-pink-200' : 'bg-pink-100 text-pink-800',
      dot: 'bg-pink-500'
    },
    'Idle (not in use)': {
      bg: isDark ? 'bg-slate-800/30' : 'bg-white',
      border: isDark ? 'border-slate-600' : 'border-slate-200',
      text: isDark ? 'text-slate-300' : 'text-slate-700',
      badge: isDark ? 'bg-slate-600 text-slate-300' : 'bg-slate-100 text-slate-600',
      dot: 'bg-slate-400'
    },
    'Unavailable/OutOfService': {
      bg: isDark ? 'bg-gray-800/30' : 'bg-gray-50',
      border: isDark ? 'border-gray-600' : 'border-gray-200',
      text: isDark ? 'text-gray-300' : 'text-gray-700',
      badge: isDark ? 'bg-gray-600 text-gray-300' : 'bg-gray-100 text-gray-600',
      dot: 'bg-gray-500'
    },
    'Faulted': {
      bg: isDark ? 'bg-red-900/20' : 'bg-red-50',
      border: isDark ? 'border-red-700' : 'border-red-200',
      text: isDark ? 'text-red-200' : 'text-red-800',
      badge: isDark ? 'bg-red-800 text-red-200' : 'bg-red-100 text-red-800',
      dot: 'bg-red-500'
    },
    'Reserved': {
      bg: isDark ? 'bg-amber-900/20' : 'bg-amber-50',
      border: isDark ? 'border-amber-700' : 'border-amber-200',
      text: isDark ? 'text-amber-200' : 'text-amber-800',
      badge: isDark ? 'bg-amber-800 text-amber-200' : 'bg-amber-100 text-amber-800',
      dot: 'bg-amber-500'
    }
  }
  
  return colorMap[status] || colorMap['Unavailable/OutOfService']
}

// Demo sites data with proper Swedish coordinates and charging site info
const demoSites = [
  {
    id: 1,
    name: 'Ängelholm',
    address: 'Kristianstadsgatan 36, 262 71 Ängelholm',
    operator: 'Espa',
    coordinates: [56.2430, 12.8615],
    activeSessions: 0,
    totalPower: 150,
    type: 'satellite',
    emoji: '🏢',
    powerUnit: { 
      id: 'PU1', 
      status: 'Active', 
      power: 0, 
      temperature: 42,
      emoji: '⚡'
    },
    satellites: [
      {
        id: 'SAT1',
        coordinates: [56.2432, 12.8618],
        emoji: '🛰️',
        connectors: [
          { id: 'C1', status: 'Charging', vehicle: null, power: 0, soc: 0, energy: 0.5 }
        ]
      },
      {
        id: 'SAT2', 
        coordinates: [56.2428, 12.8614],
        emoji: '🛰️',
        connectors: [
          { id: 'C2', status: 'Charging', vehicle: null, power: 0, soc: 0, energy: 0.2 }
        ]
      },
      {
        id: 'SAT3',
        coordinates: [56.2434, 12.8614],
        emoji: '🛰️',
        connectors: [
          { id: 'C3', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      },
      {
        id: 'SAT4',
        coordinates: [56.2426, 12.8618],
        emoji: '🛰️',
        connectors: [
          { id: 'C4', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      },
      {
        id: 'SAT5',
        coordinates: [56.2432, 12.8612],
        emoji: '🛰️',
        connectors: [
          { id: 'C5', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      },
      {
        id: 'SAT6',
        coordinates: [56.2428, 12.8620],
        emoji: '🛰️',
        connectors: [
          { id: 'C6', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      }
    ]
  },
  {
    id: 2,
    name: 'Farhult',
    address: 'Farhultsvägen 111, 263 93 Farhult',
    operator: 'WATTR',
    coordinates: [56.2500, 12.8700],
    activeSessions: 0,
    totalPower: 120,
    type: 'satellite',
    emoji: '🏭',
    powerUnit: { 
      id: 'PU2', 
      status: 'Active', 
      power: 0, 
      temperature: 45,
      emoji: '⚡'
    },
    satellites: [
      {
        id: 'SAT1',
        coordinates: [56.2502, 12.8702],
        emoji: '🛰️',
        connectors: [
          { id: 'C1', status: 'Charging', vehicle: null, power: 0, soc: 0, energy: 0.2 }
        ]
      },
      {
        id: 'SAT2', 
        coordinates: [56.2498, 12.8698],
        emoji: '🛰️',
        connectors: [
          { id: 'C2', status: 'Charging', vehicle: null, power: 0, soc: 0, energy: 0.8 }
        ]
      },
      {
        id: 'SAT3',
        coordinates: [56.2504, 12.8698],
        emoji: '🛰️',
        connectors: [
          { id: 'C3', status: 'Charging', vehicle: null, power: 0, soc: 0, energy: 0.5 }
        ]
      },
      {
        id: 'SAT4',
        coordinates: [56.2496, 12.8702],
        emoji: '🛰️',
        connectors: [
          { id: 'C4', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      },
      {
        id: 'SAT5',
        coordinates: [56.2502, 12.8696],
        emoji: '🛰️',
        connectors: [
          { id: 'C5', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      },
      {
        id: 'SAT6',
        coordinates: [56.2498, 12.8704],
        emoji: '🛰️',
        connectors: [
          { id: 'C6', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      }
    ]
  },
  {
    id: 3,
    name: 'Höganäs',
    address: 'Centralgatan 45, 263 31 Höganäs',
    operator: 'Circle K',
    coordinates: [56.2000, 12.5500],
    activeSessions: 0,
    totalPower: 150,
    type: 'satellite',
    emoji: '🏪',
    powerUnit: { 
      id: 'PU3', 
      status: 'Idle', 
      power: 0, 
      temperature: 38,
      emoji: '⚡'
    },
    satellites: [
      {
        id: 'SAT1',
        coordinates: [56.2002, 12.5502],
        emoji: '🛰️',
        connectors: [
          { id: 'C1', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      },
      {
        id: 'SAT2', 
        coordinates: [56.1998, 12.5498],
        emoji: '🛰️',
        connectors: [
          { id: 'C2', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      },
      {
        id: 'SAT3',
        coordinates: [56.2004, 12.5498],
        emoji: '🛰️',
        connectors: [
          { id: 'C3', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      },
      {
        id: 'SAT4',
        coordinates: [56.1996, 12.5502],
        emoji: '🛰️',
        connectors: [
          { id: 'C4', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      },
      {
        id: 'SAT5',
        coordinates: [56.2002, 12.5496],
        emoji: '🛰️',
        connectors: [
          { id: 'C5', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      },
      {
        id: 'SAT6',
        coordinates: [56.1998, 12.5504],
        emoji: '🛰️',
        connectors: [
          { id: 'C6', status: 'Available', vehicle: null, power: 0, soc: null, energy: 0 }
        ]
      }
    ]
  }
]

// Custom marker icons
const createCustomIcon = (type, status, size = 25) => {
  const statusColorMap = {
    'Available': '#10B981', // green
    'Preparing/Handshake': '#06B6D4', // cyan
    'Charging': '#3B82F6', // blue
    'SuspendedEV_or_SuspendedEVSE': '#0891B2', // cyan darker
    'Finishing': '#8B5CF6', // purple
    'Finished (plugged)': '#EC4899', // pink
    'Idle (not in use)': '#FFFFFF', // white
    'Unavailable/OutOfService': '#6B7280', // grey
    'Faulted': '#EF4444', // red
    'Reserved': '#F59E0B' // amber
  }
  
  const colors = {
    hub: {
      ...statusColorMap,
      default: '#6B7280' // gray
    },
    satellite: {
      ...statusColorMap,
      default: '#6B7280' // gray
    },
    powerUnit: {
      Active: '#3B82F6',
      Idle: '#6B7280',
      Faulted: '#EF4444',
      default: '#6B7280'
    }
  }

  const color = colors[type]?.[status] || colors[type]?.default || '#6B7280'
  
  let svgContent = ''
  
  if (type === 'satellite') {
    // Satellite dish icon
    svgContent = `
      <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="10" fill="${color}" stroke="white" stroke-width="2"/>
        <path d="M8 12L12 8L16 12L12 16L8 12Z" fill="white"/>
        <circle cx="12" cy="12" r="2" fill="${color}"/>
        <path d="M12 6L12 2M12 22L12 18M6 12L2 12M22 12L18 12" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
    `
  } else if (type === 'powerUnit') {
    // Power unit icon
    svgContent = `
      <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="6" width="16" height="12" rx="2" fill="${color}" stroke="white" stroke-width="2"/>
        <rect x="6" y="8" width="12" height="8" rx="1" fill="white"/>
        <circle cx="9" cy="12" r="1" fill="${color}"/>
        <circle cx="15" cy="12" r="1" fill="${color}"/>
        <path d="M12 4L12 6" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `
  } else {
    // Default hub icon
    svgContent = `
      <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="10" fill="${color}" stroke="white" stroke-width="2"/>
        <path d="M8 8H16V16H8V8Z" fill="white"/>
        <path d="M10 10H14V14H10V10Z" fill="${color}"/>
      </svg>
    `
  }

  return new Icon({
    iconUrl: `data:image/svg+xml;base64,${btoa(svgContent)}`,
    iconSize: [size, size],
    iconAnchor: [size/2, size/2],
    popupAnchor: [0, -size/2]
  })
}

// Zoom level detection component
function MapZoomDetector({ onZoomChange }) {
  const map = useMap()
  
  useEffect(() => {
    const handleZoom = () => {
      onZoomChange(map.getZoom())
    }
    
    map.on('zoomend', handleZoom)
    handleZoom() // Initial call
    
    return () => {
      map.off('zoomend', handleZoom)
    }
  }, [map, onZoomChange])
  
  return null
}

export default function ChargeVision({ siteId, onBack }) {
  const [activeSessions, setActiveSessions] = useState([])
  const [powerData, setPowerData] = useState([])
  const [historicalSessions, setHistoricalSessions] = useState([])
  const [selectedSession, setSelectedSession] = useState(null)
  const [showSessionModal, setShowSessionModal] = useState(false)
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0])
  const [timelineSessions, setTimelineSessions] = useState([])
  const [selectedSessionId, setSelectedSessionId] = useState(null)
  const [initialLoading, setInitialLoading] = useState(true)
  const [mapZoom, setMapZoom] = useState(13)
  const [draggedSatellite, setDraggedSatellite] = useState(null)
  const [satellitePositions, setSatellitePositions] = useState({})
  const [powerUnitPosition, setPowerUnitPosition] = useState(null)
  const [positionsUnlocked, setPositionsUnlocked] = useState(false)
  const [lastSavedSiteId, setLastSavedSiteId] = useState(null)
  const [positionsLoaded, setPositionsLoaded] = useState(false)
  const [saveButtonState, setSaveButtonState] = useState('idle') // 'idle', 'saving', 'saved'
  const [siteName, setSiteName] = useState('')
  const [siteAddress, setSiteAddress] = useState('')
  const [contactPerson, setContactPerson] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [operator, setOperator] = useState('')
  const [currentSiteData, setCurrentSiteData] = useState(null)
  const [liveConnectors, setLiveConnectors] = useState([])
  const [mapCenter, setMapCenter] = useState(null)
  const [insights, setInsights] = useState([])
  const [showInsights, setShowInsights] = useState(true)
  const [mainSitePosition, setMainSitePosition] = useState(null)

  // Simple geocoding function using OpenStreetMap Nominatim API
  const geocodeAddress = async (address) => {
    if (!address || address.trim() === '') {
      return null
    }
    
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`
      )
      const data = await response.json()
      
      if (data && data.length > 0) {
        const { lat, lon } = data[0]
        return [parseFloat(lat), parseFloat(lon)]
      }
    } catch (error) {
      console.error('Geocoding error:', error)
    }
    
    return null
  }

  // Component to handle map center updates
  const MapCenterUpdater = ({ center }) => {
    const map = useMap()
    
    useEffect(() => {
      if (center) {
        map.setView(center, map.getZoom())
      }
    }, [center, map])
    
    return null
  }

  // Calculate satellite positions relative to the new map center
  const getSatelliteCoordinates = (satellite, originalSiteCenter, newCenter) => {
    if (!newCenter || !originalSiteCenter) {
      return satellite.coordinates
    }
    
    // Calculate offset from original site center (use the original demoSites coordinates)
    const latOffset = satellite.coordinates[0] - originalSiteCenter[0]
    const lngOffset = satellite.coordinates[1] - originalSiteCenter[1]
    
    // Apply offset to new center
    const newPosition = [newCenter[0] + latOffset, newCenter[1] + lngOffset]
    return newPosition
  }

  // Helper function to ensure data consistency between static and dynamic data
  const ensureDataConsistency = (site) => {
    if (!site || !site.satellites) return site
    
    // Calculate actual active sessions from connector data
    const actualActiveSessions = site.satellites.reduce((count, satellite) => {
      return count + (satellite.connectors?.filter(c => c.status === 'Charging').length || 0)
    }, 0)
    
    // Update the site object if there's a mismatch
    if (actualActiveSessions !== site.activeSessions) {
      return {
        ...site,
        activeSessions: actualActiveSessions
      }
    }
    
    return site
  }

  // Compute the selected site based on siteId prop
  const selectedSite = useMemo(() => {
    console.log('ChargeVision received siteId:', siteId, 'Type:', typeof siteId)
    
    // First try to use currentSiteData for live sites (for OCPP site with string ID)
    if (siteId && typeof siteId === 'string' && currentSiteData) {
      console.log('Found live site data:', currentSiteData)
      return currentSiteData
    }
    
    // Then try demo sites (for numeric IDs)
    if (siteId && !isNaN(Number(siteId))) {
      const site = demoSites.find(s => s.id === Number(siteId))
      console.log('Found demo site:', site)
      const baseSite = site || demoSites[0]
      
      // Ensure data consistency between static and dynamic data
      const consistentSite = ensureDataConsistency(baseSite)
      
      // Try to load saved site data synchronously
      const key = `siteInfo_${siteId}`
      const saved = localStorage.getItem(key)
      let savedSiteData = null
      
      if (saved) {
        try {
          savedSiteData = JSON.parse(saved)
        } catch (error) {
          console.error('Error parsing saved site data:', error)
        }
      }
      
      // Merge saved data with base site, or use currentSiteData if available
      const siteDataToUse = savedSiteData || currentSiteData
      if (siteDataToUse) {
        return ensureDataConsistency({
          ...consistentSite,
          ...siteDataToUse,
          // Ensure satellites array is preserved from baseSite
          satellites: consistentSite.satellites
        })
      }
      
      return consistentSite
    }
    
    // Fallback: if no site found, try to get the first demo site
    console.log('No sites found, using first demo site:', demoSites[0])
    return demoSites[0]
  }, [siteId, currentSiteData])
  const { isDark } = useTheme()


  // Handle back navigation
  const handleBack = () => {
    if (onBack) {
      onBack()
    }
  }

  // Drag handlers for satellites using Leaflet's native drag
  const handleSatelliteDragStart = (satelliteId, event) => {
    // Don't prevent default for drag start - we need the drag to work
    setDraggedSatellite(satelliteId)
    console.log('Satellite drag started:', satelliteId)
  }

  const handleSatelliteDragEnd = (satelliteId, event) => {
    // Don't prevent default for drag end - we need the position update
    setDraggedSatellite(null)
    console.log('Satellite drag ended:', satelliteId)
    
    if (positionsUnlocked && event.target) {
      // Get the new position from the dragged marker
      const newPosition = event.target.getLatLng()
      console.log('New position for satellite:', satelliteId, newPosition)
      
      // Update the satellite positions
      setSatellitePositions(prev => {
        const newPositions = {
          ...prev,
          [satelliteId]: [newPosition.lat, newPosition.lng]
        }
        console.log('Updated satellite positions:', newPositions)
        return newPositions
      })
      
      // Note: Positions are only saved when explicitly locking via the button
    }
  }

  // Handle power unit drag start
  const handlePowerUnitDragStart = (event) => {
    console.log('Power unit drag started')
  }

  // Handle power unit drag end
  const handlePowerUnitDragEnd = (event) => {
    if (positionsUnlocked && event.target) {
      const newPosition = event.target.getLatLng()
      setPowerUnitPosition([newPosition.lat, newPosition.lng])
      console.log('Power unit moved to:', newPosition.lat, newPosition.lng)
    }
  }

  // Save site information
  const saveSiteInfo = () => {
    if (!selectedSite || !selectedSite.id) {
      console.log('No selectedSite available for saving site info')
      return
    }
    
    const siteInfo = {
      name: siteName,
      address: siteAddress,
      contactPerson,
      contactEmail,
      contactPhone,
      operator,
      mapCenter: mapCenter // Save the current map center coordinates
    }
    
    const key = `siteInfo_${selectedSite.id}`
    localStorage.setItem(key, JSON.stringify(siteInfo))
    console.log('Site info saved for site:', selectedSite.id, siteInfo)
    
    // Update the current site data state to reflect changes immediately
    setCurrentSiteData(siteInfo)
    
    // Dispatch custom event to notify other tabs of the change
    window.dispatchEvent(new CustomEvent('siteInfoUpdated', { 
      detail: { siteId: selectedSite.id, siteInfo } 
    }))
    
    // Address changes are now handled by useEffect with debouncing
  }

  // Save positions to localStorage
  const savePositions = () => {
    if (!selectedSite || !selectedSite.id) {
      console.log('No selectedSite available for saving positions')
      return
    }
    
    setSaveButtonState('saving')
    
    const satelliteKey = `satellitePositions_${selectedSite.id}`
    const powerUnitKey = `powerUnitPosition_${selectedSite.id}`
    const mainSiteKey = `mainSitePosition_${selectedSite.id}`
    
    // Save satellite positions
    const satellitePositionsToSave = JSON.stringify(satellitePositions)
    localStorage.setItem(satelliteKey, satellitePositionsToSave)
    
    // Save power unit position
    const powerUnitPositionToSave = JSON.stringify(powerUnitPosition)
    localStorage.setItem(powerUnitKey, powerUnitPositionToSave)
    
    // Save main site position
    const mainSitePositionToSave = JSON.stringify(mainSitePosition)
    localStorage.setItem(mainSiteKey, mainSitePositionToSave)
    
    setLastSavedSiteId(selectedSite.id)
    console.log('Positions saved for site:', selectedSite.id, 'satellites:', satellitePositions, 'powerUnit:', powerUnitPosition)
    
    // Verify the save worked
    const satelliteVerification = localStorage.getItem(satelliteKey)
    const powerUnitVerification = localStorage.getItem(powerUnitKey)
    console.log('Verification - saved satellite positions:', satelliteVerification)
    console.log('Verification - saved power unit position:', powerUnitVerification)
    
    // Show success feedback
    setSaveButtonState('saved')
    
    // Reset to idle after 2 seconds
    setTimeout(() => {
      setSaveButtonState('idle')
    }, 2000)
  }

  // Load site information from localStorage
  const loadSiteInfo = (siteId) => {
    if (!siteId) {
      console.log('No siteId provided to loadSiteInfo')
      return
    }
    
    const key = `siteInfo_${siteId}`
    const saved = localStorage.getItem(key)
    console.log('Loading site info for site:', siteId, 'saved:', saved)
    
    if (saved) {
      try {
        const siteInfo = JSON.parse(saved)
        setSiteName(siteInfo.name || '')
        setSiteAddress(siteInfo.address || '')
        setContactPerson(siteInfo.contactPerson || '')
        setContactEmail(siteInfo.contactEmail || '')
        setContactPhone(siteInfo.contactPhone || '')
        setOperator(siteInfo.operator || '')
        setMapCenter(siteInfo.mapCenter || null) // Restore saved map center
        setCurrentSiteData(siteInfo)
        console.log('Site info loaded for site:', siteId, siteInfo)
      } catch (error) {
        console.error('Error loading site info:', error)
      }
    } else {
      // Clear current site data if no saved data
      setMapCenter(null) // Clear map center
      setCurrentSiteData(null)
    }
  }

  // Load positions from localStorage
  const loadPositions = (siteId) => {
    if (!siteId) {
      console.log('No siteId provided to loadPositions')
      return
    }
    
    const satelliteKey = `satellitePositions_${siteId}`
    const powerUnitKey = `powerUnitPosition_${siteId}`
    const mainSiteKey = `mainSitePosition_${siteId}`
    
    // Load satellite positions
    const satelliteSaved = localStorage.getItem(satelliteKey)
    console.log('Loading satellite positions for site:', siteId, 'key:', satelliteKey, 'saved:', satelliteSaved)
    
    if (satelliteSaved) {
      try {
        const positions = JSON.parse(satelliteSaved)
        setSatellitePositions(positions)
        setPositionsLoaded(true)
        console.log('Satellite positions loaded for site:', siteId, positions)
      } catch (error) {
        console.error('Error loading satellite positions:', error)
        setSatellitePositions({})
        setPositionsLoaded(false)
      }
    } else {
      // Clear positions if no saved data
      console.log('No saved satellite positions found for site:', siteId)
      setSatellitePositions({})
      setPositionsLoaded(false)
    }
    
    // Load main site position
    const mainSiteSaved = localStorage.getItem(mainSiteKey)
    console.log('Loading main site position for site:', siteId, 'key:', mainSiteKey, 'saved:', mainSiteSaved)
    
    if (mainSiteSaved) {
      try {
        const position = JSON.parse(mainSiteSaved)
        setMainSitePosition(position)
        console.log('Main site position loaded for site:', siteId, position)
      } catch (error) {
        console.error('Error loading main site position:', error)
        setMainSitePosition(null)
      }
    } else {
      console.log('No saved main site position found for site:', siteId)
      setMainSitePosition(null)
    }
    
    // Load power unit position
    const powerUnitSaved = localStorage.getItem(powerUnitKey)
    console.log('Loading power unit position for site:', siteId, 'key:', powerUnitKey, 'saved:', powerUnitSaved)
    
    if (powerUnitSaved) {
      try {
        const position = JSON.parse(powerUnitSaved)
        setPowerUnitPosition(position)
        console.log('Power unit position loaded for site:', siteId, position)
      } catch (error) {
        console.error('Error loading power unit position:', error)
        setPowerUnitPosition(null)
      }
    } else {
      setPowerUnitPosition(null)
      console.log('No saved power unit position found for site:', siteId)
    }
  }

  // Load positions when site changes (but not if we just saved positions for this site)
  useEffect(() => {
    if (selectedSite.id !== lastSavedSiteId) {
      loadPositions(selectedSite.id)
    }
  }, [selectedSite.id, lastSavedSiteId])

  // Load positions on component mount
  useEffect(() => {
    if (selectedSite && selectedSite.id) {
      loadPositions(selectedSite.id)
      loadSiteInfo(selectedSite.id)
      // Initialize site data with defaults if no saved data
      if (!localStorage.getItem(`siteInfo_${selectedSite.id}`)) {
        setSiteName(selectedSite.name || '')
        setSiteAddress(selectedSite.address || '')
        setContactPerson(selectedSite.contactPerson || '')
        setContactEmail(selectedSite.contactEmail || '')
        setContactPhone(selectedSite.contactPhone || '')
        setOperator(selectedSite.operator || '')
      }
    }
  }, [selectedSite.id]) // Run when siteId changes

  // Fetch live site data for OCPP sites (string IDs)
  useEffect(() => {
    const fetchLiveSiteData = async () => {
      if (siteId && typeof siteId === 'string' && siteId !== '1' && siteId !== '2' && siteId !== '3') {
        try {
          console.log('Fetching live site data for:', siteId)
          const response = await fetch(getApiUrl(`/api/sites/${siteId}`))
          if (response.ok) {
            const data = await response.json()
            if (data.site) {
              console.log('Live site data fetched:', data.site)
              setCurrentSiteData(data.site)
            }
          } else {
            console.error('Failed to fetch live site data:', response.status)
          }
        } catch (error) {
          console.error('Error fetching live site data:', error)
        }
      }
    }

    fetchLiveSiteData()
  }, [siteId])

  // Handle address changes with debouncing
  useEffect(() => {
    if (!siteAddress || siteAddress.trim() === '' || siteAddress === selectedSite.address) {
      return
    }

    const timeoutId = setTimeout(() => {
      console.log('Address changed, geocoding new coordinates...')
      geocodeAddress(siteAddress).then(coordinates => {
        if (coordinates) {
          setMapCenter(coordinates)
          console.log('New coordinates found:', coordinates)
          
          // Automatically save the site info with the new map center
          if (selectedSite && selectedSite.id) {
            const siteInfo = {
              name: siteName,
              address: siteAddress,
              contactPerson,
              contactEmail,
              contactPhone,
              operator,
              mapCenter: coordinates
            }
            const key = `siteInfo_${selectedSite.id}`
            localStorage.setItem(key, JSON.stringify(siteInfo))
            setCurrentSiteData(siteInfo)
            console.log('Site info auto-saved with new map center for site:', selectedSite.id)
          }
        } else {
          console.log('Could not geocode address, keeping current coordinates')
        }
      })
    }, 1000) // 1 second debounce

    return () => clearTimeout(timeoutId)
  }, [siteAddress, selectedSite.address, selectedSite.id, siteName, contactPerson, contactEmail, contactPhone, operator])

  // Fetch real-time data from backend
  const loadLiveSiteData = useCallback(async (siteId) => {
    try {
      const response = await fetch(`${getApiUrl(`api/sites/${siteId}`)}`)
      if (response.ok) {
        const data = await response.json()
        return data.site
      }
    } catch (error) {
      console.error('Error loading live site data:', error)
    }
    return null
  }, [])

  // No demo data - use real data from API
  useEffect(() => {
    if (selectedSite && activeSessions.length === 0) {
      // Check if API is available by trying to fetch status
      const checkApiAvailability = async () => {
        try {
          const response = await fetch(getApiUrl('/api/sites'))
          if (response.ok) {
            console.log('API is available, not initializing demo data')
            return // API is available, don't use demo data
          }
        } catch (error) {
          console.log('API not available, initializing with demo data')
        }
        
        // Only initialize demo data if API is not available
        // Demo data removed
        console.log('Selected site satellites:', selectedSite.satellites)
        
        const demoActiveSessions = []
        if (selectedSite.satellites) {
          selectedSite.satellites.forEach((satellite, satelliteIndex) => {
            if (satellite.connectors) {
              satellite.connectors.forEach((connector, connectorIndex) => {
                if (connector.status === 'Charging') {
                  const siteConnectorIds = getSiteConnectorIds(selectedSite.id)
                  const connectorId = siteConnectorIds[satelliteIndex * satellite.connectors.length + connectorIndex]
                  
                  console.log(`Found charging connector: ${connector.id} with status: ${connector.status}, power: ${connector.power}`)
                  
                  demoActiveSessions.push({
                    id: `DEMO_${connector.id}`,
                    connectorId: connectorId,
                    vehicle: connector.vehicle || 'Demo Vehicle',
                    currentSOC: connector.soc || 50,
                    currentPower: connector.power || 0,
                    status: 'available',
                    startTime: new Date(Date.now() - Math.random() * 60 * 60 * 1000).toISOString(), // Random start time within last hour
                    energy: connector.energy || 0
                  })
                }
              })
            }
          })
        }
        
        console.log('Demo active sessions created:', demoActiveSessions)
        setActiveSessions(demoActiveSessions)
        
        // No demo data - use real data from API
        if (demoActiveSessions.length > 0) {
          console.log('Updating power data with demo sessions')
          updatePowerData(demoActiveSessions)
        }
      }
      
      checkApiAvailability()
    }
  }, [selectedSite])

  // Update site information with live data
  useEffect(() => {
    if (selectedSite?.id) {
      loadLiveSiteData(selectedSite.id).then(liveData => {
        if (liveData) {
          // Update selectedSite with live data
          setSelectedSite(prevSite => ({
            ...prevSite,
            activeSessions: liveData.connectors?.filter(c => c.status === 'Charging').length || 0,
            totalPower: liveData.maxPower || prevSite.totalPower,
            connectors: liveData.connectors || prevSite.connectors
          }))
        }
      })
    } else {
      // For demo data, ensure activeSessions matches the actual charging connectors
      if (selectedSite?.satellites) {
        const actualActiveSessions = selectedSite.satellites.reduce((count, satellite) => {
          return count + (satellite.connectors?.filter(c => c.status === 'Charging').length || 0)
        }, 0)
        
        if (actualActiveSessions !== selectedSite.activeSessions) {
          setSelectedSite(prevSite => ({
            ...prevSite,
            activeSessions: actualActiveSessions
          }))
        }
      }
    }
  }, [selectedSite?.id, loadLiveSiteData])

  // Real-time updates via WebSocket
  useEffect(() => {
    const apiUrl = getApiUrl('')
    const wsUrl = apiUrl.replace('http', 'ws') + '/socket.io/?EIO=4&transport=websocket'
    console.log('Connecting to WebSocket:', wsUrl)
    const socket = new WebSocket(wsUrl)
    
    socket.onopen = () => {
      console.log('WebSocket connected for ChargeVision real-time updates')
    }
    
    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'site-update' || data.state) {
          // Refresh live data when site state changes
          if (selectedSite?.id) {
            loadLiveSiteData(selectedSite.id).then(liveData => {
              if (liveData) {
                // Update active sessions with live data
                const liveSessions = liveData.connectors
                  .filter(c => c.status === 'Charging')
                  .map(c => ({
                    id: `LIVE_${c.id}`,
                    connectorId: c.id,
                    vehicle: null,
                    currentSOC: Math.floor(Math.random() * 40) + 60,
                    currentPower: c.power || 0,
                    status: 'available',
                    startTime: new Date().toISOString()
                  }))
                setActiveSessions(liveSessions)
              }
            })
          }
        }
      } catch (error) {
        console.log('WebSocket message (not JSON):', event.data)
      }
    }
    
    socket.onclose = () => {
      console.log('WebSocket disconnected')
    }
    
    socket.onerror = (error) => {
      console.error('WebSocket error:', error)
    }
    
    return () => {
      socket.close()
    }
  }, [selectedSite?.id, loadLiveSiteData])

  // Get connector IDs for a specific site
  const getSiteConnectorIds = (siteId) => {
    // Map site IDs to connector ID ranges
    const siteConnectorRanges = {
      1: [1, 2, 3, 4, 5, 6], // Ängelholm (Espa Charging Hub)
      2: [7, 8, 9, 10, 11, 12], // Farhult (Satellite Charger)
      3: [13, 14, 15, 16, 17, 18], // Höganäs (Fast Charging Hub)
      'ocpp-site': ['LEGACY-001', 'LEGACY-002', 'SIM-001', 'SIM-002', 'SIM-003', 'SIM-004', 'SIM-005'] // OCPP Live Site
    }
    return siteConnectorRanges[siteId] || []
  }

  // Generate demo session data for the selected site
  const generateDemoSessions = (siteId) => {
    const vehicles = ['Tesla Model 3', 'BMW i3', 'Audi e-tron', 'Nissan Leaf', 'Volkswagen ID.4', 'Hyundai Kona']
    const sessions = []
    
    // Generate sessions for the last 7 days
    for (let day = 0; day < 7; day++) {
      const date = new Date()
      date.setDate(date.getDate() - day)
      
      // No demo sessions - use real data only
      const sessionCount = 0
      
      for (let i = 0; i < sessionCount; i++) {
        const startHour = Math.floor(Math.random() * 20) + 6 // 6 AM to 2 AM
        const duration = Math.floor(Math.random() * 4) + 1 // 1-4 hours
        const startTime = new Date(date)
        startTime.setHours(startHour, Math.floor(Math.random() * 60), 0, 0)
        const endTime = new Date(startTime.getTime() + duration * 60 * 60 * 1000)
        
        const connectorId = Math.floor(Math.random() * 6) + 1 // C1-C6 for site 1
        const vehicle = vehicles[Math.floor(Math.random() * vehicles.length)]
        const power = Math.floor(Math.random() * 100) + 50 // 50-150 kW
        const energy = Math.floor(power * duration * 0.8) // Approximate energy
        
        sessions.push({
          id: `DEMO_${siteId}_${day}_${i}`,
          connectorId: connectorId,
          siteId: siteId,
          vehicle: vehicle,
          status: 'completed',
          startTime: startTime.toISOString(),
          endTime: endTime.toISOString(),
          duration: duration,
          energy: energy,
          power: power,
          currentPower: 0,
          currentSOC: Math.floor(Math.random() * 40) + 60, // 60-100%
          totalEnergy: energy
        })
      }
    }
    
    return sessions
  }

  const fetchActiveSessions = async () => {
    try {
      const response = await fetch(getApiUrl('/api/sites'))
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }
      
      const data = await response.json()
      console.log('API data received:', data)
      
      // Get connector IDs for the current site
      const siteConnectorIds = getSiteConnectorIds(selectedSite.id)
      
      // Update connector data from API
      const siteConnectors = data.connectors ? data.connectors.filter(connector => 
        siteConnectorIds.includes(connector.id)
      ) : []
      setLiveConnectors(siteConnectors)
      
      if (data.currentSessions && data.currentSessions.length > 0) {
        // Filter sessions for the current site
        const siteActiveSessions = data.currentSessions
          .filter(session => siteConnectorIds.includes(session.connectorId))
          .map(session => ({
            id: session.id,
            connectorId: session.connectorId,
            vehicle: session.vehicle,
            startTime: session.startTime,
            endTime: null,
            power: session.currentPower,
            soc: session.currentSOC,
            targetSoc: session.targetSOC,
            status: "available",
            totalEnergy: session.totalEnergy,
            currentPower: session.currentPower
          }))
        
        console.log('Setting active sessions from API:', siteActiveSessions)
        
        // Update with API data
        setActiveSessions(prevSessions => {
          if (JSON.stringify(prevSessions) !== JSON.stringify(siteActiveSessions)) {
            updatePowerData(siteActiveSessions)
            return siteActiveSessions
          }
          return prevSessions
        })
      } else {
        // No active sessions from API
        console.log('No active sessions from API, clearing active sessions')
        setActiveSessions(prevSessions => {
          if (prevSessions.length > 0) {
            updatePowerData([])
            return []
          }
          return prevSessions
        })
      }
    } catch (error) {
      console.error('Error fetching active sessions:', error)
      console.log('API not available, keeping demo data as fallback')
      // Don't clear active sessions on error - keep demo data as fallback
      // The demo data will be initialized by the useEffect if API is not available
    }
  }

  const updatePowerData = (sessions) => {
    // Create power data from active sessions
    const now = new Date()
    const data = []
    
    for (let i = 0; i < 24; i++) {
      const hour = i
      let totalPower = 0
      
      sessions.forEach(session => {
        if (session.status === 'charging') {
          totalPower += session.currentPower || 0
        }
      })
      
      data.push({
        hour,
        time: `${hour.toString().padStart(2, '0')}:00`,
        power: totalPower
      })
    }
    
    setPowerData(data)
  }

  const fetchHistoricalSessions = async () => {
    try {
      // Generate demo historical sessions for the selected site
      const demoHistoricalSessions = generateDemoSessions(selectedSite.id)
      
      // Sort by most recent end time (or start time if no end time)
      const sortedSessions = demoHistoricalSessions.sort((a, b) => {
        const aEndTime = a.endTime ? new Date(a.endTime) : new Date(a.startTime)
        const bEndTime = b.endTime ? new Date(b.endTime) : new Date(b.startTime)
        return bEndTime - aEndTime // Most recent first
      })
      
      setHistoricalSessions(sortedSessions)
    } catch (error) {
      console.error('Error fetching historical sessions:', error)
    }
  }

  const fetchSessionsForDate = async (date) => {
    try {
      // Generate demo sessions for the selected date and site
      const demoAllSessions = generateDemoSessions(selectedSite.id)
      const selectedDateObj = new Date(date)
      const sessionsForDate = demoAllSessions.filter(s => {
        const sessionDate = new Date(s.startTime)
        return sessionDate.toDateString() === selectedDateObj.toDateString()
      })
      
      // Sort by most recent end time (or start time if no end time)
      const sortedSessions = sessionsForDate.sort((a, b) => {
        const aEndTime = a.endTime ? new Date(a.endTime) : new Date(a.startTime)
        const bEndTime = b.endTime ? new Date(b.endTime) : new Date(b.startTime)
        return bEndTime - aEndTime // Most recent first
      })
      
      setTimelineSessions(sortedSessions)
    } catch (error) {
      console.error('Error fetching sessions for date:', error)
    }
  }

  const generatePowerGraphData = (session) => {
    const data = []
    const startTime = new Date(session.startTime)
    const endTime = session.endTime ? new Date(session.endTime) : new Date()
    const duration = (endTime - startTime) / (1000 * 60 * 60) // in hours

    for (let i = 0; i <= duration; i++) {
      const currentTime = new Date(startTime.getTime() + i * 60 * 60 * 1000)
      const power = session.power
      const battery = session.currentSOC || 0

      data.push({
        time: currentTime.toLocaleTimeString([], { hour: 'numeric', minute: 'numeric' }),
        power: power,
        battery: battery
      })
    }
    return data
  }


  // Poll for updates (much less frequent to reduce annoyance)
  useEffect(() => {
    const interval = setInterval(() => {
      // Only fetch if component is still mounted and visible
      if (document.visibilityState === 'visible') {
      fetchActiveSessions()
      }
    }, 60000) // Update every 60 seconds (much less frequent)
    
    return () => clearInterval(interval)
  }, [])

  // Handle date change
  const handleDateChange = (newDate) => {
    setSelectedDate(newDate)
    fetchSessionsForDate(newDate)
  }

  // Navigate to previous/next day
  const navigateDate = (direction) => {
    const currentDate = new Date(selectedDate)
    currentDate.setDate(currentDate.getDate() + direction)
    const newDate = currentDate.toISOString().split('T')[0]
    handleDateChange(newDate)
  }

  // Initial data fetch
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        // Load data sequentially to reduce initial load time
        await fetchActiveSessions()
        setInitialLoading(false) // Show content after first data load
        
        // Load remaining data in background
        Promise.all([
          fetchHistoricalSessions(),
          fetchSessionsForDate(selectedDate)
        ]).catch(error => console.error('Error loading background data:', error))
      } catch (error) {
        console.error('Error loading initial data:', error)
        setInitialLoading(false)
      }
    }
    
    loadInitialData()
  }, [])

  // Fetch sessions when date changes
  useEffect(() => {
    fetchSessionsForDate(selectedDate)
  }, [selectedDate])

  // Force map to reload when component mounts (optimized)
  useEffect(() => {
    const timer = setTimeout(() => {
      // Force a re-render of the map only if needed and only once
      if (window.innerWidth > 768 && !window.mapResized) { // Only on larger screens and only once
      window.dispatchEvent(new Event('resize'))
        window.mapResized = true
      }
    }, 1000) // Increased delay to reduce interference
    
    return () => clearTimeout(timer)
  }, [])

  // Generate insights based on site data
  useEffect(() => {
    if (selectedSite && activeSessions.length > 0) {
      const newInsights = []
      
      // High utilization insight
      const totalConnectors = selectedSite.satellites?.reduce((sum, sat) => sum + (sat.connectors?.length || 0), 0) || 0
      const activeConnectors = activeSessions.length
      const utilizationRate = totalConnectors > 0 ? (activeConnectors / totalConnectors) * 100 : 0
      
      if (utilizationRate > 80) {
        newInsights.push({
          id: 'high-utilization',
          type: 'warning',
          title: 'High Utilization Detected',
          message: `Site is at ${Math.round(utilizationRate)}% capacity`,
          suggestion: 'Consider adding more connectors or optimizing charging schedules',
          icon: FiTrendingUp
        })
      }
      
      // Low utilization insight
      if (utilizationRate < 30 && utilizationRate > 0) {
        newInsights.push({
          id: 'low-utilization',
          type: 'info',
          title: 'Revenue Optimization Opportunity',
          message: `Site utilization is only ${Math.round(utilizationRate)}%`,
          suggestion: 'Consider promotional pricing or marketing campaigns',
          icon: FiDollarSign
        })
      }
      
      // Power efficiency insight
      const totalPower = activeSessions.reduce((sum, session) => sum + (session.currentPower || 0), 0)
      const maxPower = selectedSite.totalPower || 150
      const powerEfficiency = (totalPower / maxPower) * 100
      
      if (powerEfficiency > 90) {
        newInsights.push({
          id: 'high-power-usage',
          type: 'warning',
          title: 'High Power Consumption',
          message: `Using ${Math.round(powerEfficiency)}% of available power`,
          suggestion: 'Monitor grid load and consider load balancing',
          icon: FiAlertTriangle
        })
      }
      
      // Session efficiency insight
      const avgSessionDuration = activeSessions.reduce((sum, session) => {
        const startTime = new Date(session.startTime)
        const now = new Date()
        const duration = (now - startTime) / (1000 * 60) // minutes
        return sum + duration
      }, 0) / activeSessions.length
      
      if (avgSessionDuration > 60) {
        newInsights.push({
          id: 'long-sessions',
          type: 'info',
          title: 'Long Charging Sessions',
          message: `Average session duration is ${Math.round(avgSessionDuration)} minutes`,
          suggestion: 'Consider implementing session time limits or dynamic pricing',
          icon: FiBell
        })
      }
      
      setInsights(newInsights)
    } else {
      setInsights([])
    }
  }, [selectedSite, activeSessions])

  if (initialLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center transition-colors ${
        isDark ? 'bg-slate-900' : 'bg-gray-50'
      }`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className={`mt-4 transition-colors ${
            isDark ? 'text-slate-300' : 'text-gray-600'
          }`}>Loading ChargeVision...</p>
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
              onClick={handleBack}
              className={`flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors ${
                isDark 
                  ? 'bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white' 
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-gray-900'
              }`}
            >
              <FiArrowLeft className="w-4 h-4" />
              <span>Back to Charging Sites</span>
            </button>
          <div>
            <h1 className={`text-2xl font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
              }`}>
                {selectedSite.emoji} ChargeVision - {selectedSite.name}
              </h1>
            <p className={`transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>
                {selectedSite.address} • {selectedSite.operator} • Real-time monitoring
                {positionsLoaded && (
                  <span className={`ml-2 px-2 py-1 rounded text-xs ${
                    isDark ? 'bg-green-900 text-green-300' : 'bg-green-100 text-green-800'
                  }`}>
                    Positions Loaded
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="relative">
              <input
                type="text"
                placeholder="Search sites..."
                className={`pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent transition-colors ${
                  isDark 
                    ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                    : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500'
                }`}
              />
              <svg className={`absolute left-3 top-2.5 h-5 w-5 transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-400'
              }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <button
              onClick={() => {
                setSatellitePositions({})
                setPowerUnitPosition(null)
                // Clear saved positions from localStorage
                const satelliteKey = `satellitePositions_${selectedSite.id}`
                const powerUnitKey = `powerUnitPosition_${selectedSite.id}`
                localStorage.removeItem(satelliteKey)
                localStorage.removeItem(powerUnitKey)
                setLastSavedSiteId(null)
              }}
              className={`px-3 py-2 rounded-lg transition-colors ${
                isDark 
                  ? 'bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white' 
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-gray-900'
              }`}
              title="Reset satellite positions"
            >
              Reset Positions
            </button>
            <SettingsButton 
              settings={[
                {
                  label: 'Site Name',
                  description: 'Name of the charging site',
                  type: 'input',
                  value: siteName,
                  onChange: setSiteName,
                  placeholder: 'Enter site name'
                },
                {
                  label: 'Site Address',
                  description: 'Physical address of the charging site',
                  type: 'input',
                  value: siteAddress,
                  onChange: setSiteAddress,
                  placeholder: 'Enter site address'
                },
                {
                  label: 'Contact Person',
                  description: 'Primary contact person for this site',
                  type: 'input',
                  value: contactPerson,
                  onChange: setContactPerson,
                  placeholder: 'Enter contact person name'
                },
                {
                  label: 'Contact Email',
                  description: 'Email address for site contact',
                  type: 'input',
                  value: contactEmail,
                  onChange: setContactEmail,
                  placeholder: 'Enter contact email',
                  inputType: 'email'
                },
                {
                  label: 'Contact Phone',
                  description: 'Phone number for site contact',
                  type: 'input',
                  value: contactPhone,
                  onChange: setContactPhone,
                  placeholder: 'Enter contact phone',
                  inputType: 'tel'
                },
                {
                  label: 'Operator',
                  description: 'Company or organization operating this site',
                  type: 'input',
                  value: operator,
                  onChange: setOperator,
                  placeholder: 'Enter operator name'
                },
                {
                  label: 'Save Site Information',
                  description: 'Save all site information changes',
                  type: 'button',
                  value: 'Save Site Info',
                  onClick: saveSiteInfo
                },
                {
                  label: 'Edit Charger Positions',
                  description: positionsUnlocked 
                    ? 'Chargers can be dragged to new positions. Toggle off to save and lock positions.' 
                    : 'Enable to drag and reposition chargers on the map',
                  type: 'toggle',
                  value: positionsUnlocked,
                  onChange: (newValue) => {
                    if (newValue) {
                      // Unlocking - just enable editing
                      setPositionsUnlocked(true)
                    } else {
                      // Locking - save positions first
                      savePositions()
                      setPositionsUnlocked(false)
                    }
                  }
                }
              ]}
            />
          </div>
        </div>
      </div>


      {/* Main Content */}
      <div className="p-6">
        {/* Smart Insights */}
        {showInsights && insights.length > 0 && (
          <div className={`border-b transition-colors ${isDark ? 'border-slate-700' : 'border-gray-200'} mb-6`}>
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
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {insights.map((insight) => {
                  const IconComponent = insight.icon
                  return (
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
                            ? 'bg-blue-900/20 border-blue-700' 
                            : 'bg-blue-50 border-blue-200'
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
                              ? 'bg-blue-800/50' 
                              : 'bg-blue-100'
                        }`}>
                          <IconComponent className={`w-4 h-4 ${
                            insight.type === 'warning'
                              ? isDark 
                                ? 'text-yellow-300' 
                                : 'text-yellow-600'
                              : insight.type === 'error'
                              ? isDark 
                                ? 'text-red-300' 
                                : 'text-red-600'
                              : isDark 
                                ? 'text-blue-300' 
                                : 'text-blue-600'
                          }`} />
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
                                ? 'text-blue-200' 
                                : 'text-blue-800'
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
                                ? 'text-blue-300' 
                                : 'text-blue-700'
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
                                ? 'text-blue-400' 
                                : 'text-blue-600'
                          }`}>
                            💡 {insight.suggestion}
                          </p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Left Column - Map and Site Info */}
          <div className="space-y-6">
            {/* Site Map */}
            <div className={`rounded-xl shadow-sm border overflow-hidden transition-colors ${
              isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}>
              <div className={`p-4 border-b transition-colors ${
                isDark ? 'border-slate-700' : 'border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className={`text-lg font-semibold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>Site Map</h3>
                    <p className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>Real-time charging site locations and status</p>
                  </div>
                  <div className="text-right">
                    <div className={`text-xs mb-1 transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-500'
                    }`}>Zoom Level: {mapZoom.toFixed(1)}</div>
                    {mapZoom <= 15 && (
                      <div className={`text-xs px-2 py-1 rounded transition-colors ${
                        isDark 
                          ? 'text-blue-400 bg-blue-900/50' 
                          : 'text-blue-600 bg-blue-50'
                      }`}>
                        Zoom in to see satellite details
                      </div>
                    )}
                    {mapZoom > 15 && (
                      <div className={`text-xs px-2 py-1 rounded transition-colors ${
                        isDark 
                          ? 'text-green-400 bg-green-900/50' 
                          : 'text-green-600 bg-green-50'
                      }`}>
                        Detailed view active
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div 
                className={`h-[500px] w-full border-2 border-dashed rounded-lg overflow-hidden transition-colors ${
                isDark 
                  ? 'bg-slate-700 border-slate-600' 
                  : 'bg-gray-50 border-gray-300'
                }`}
              >
                <MapContainer
                  center={mapCenter || selectedSite.coordinates}
                  zoom={16}
                  className="h-full w-full"
                  style={{ height: '500px', width: '100%', zIndex: 1 }}
                  key={`map-container-${selectedSite.id}-${mapCenter ? 'updated' : 'default'}`}
                  zoomControl={true}
                  scrollWheelZoom={true}
                >
                  <MapCenterUpdater center={mapCenter} />
                  <TileLayer
                    url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                    maxZoom={19}
                    minZoom={10}
                  />
                  <ZoomControl position="bottomright" />
                  <MapZoomDetector onZoomChange={setMapZoom} />
                  
                  {/* Show only the selected site */}
                  {(() => {
                    const site = selectedSite
                    // Determine site status based on connectors
                    const siteStatus = site.satellites?.some(sat => 
                      sat.connectors?.some(c => c.status === 'Charging')
                    ) ? 'Charging' : 'Available'
                    
                    return (
                      <React.Fragment key={site.id}>
                        {/* Main site marker */}
                        <Marker 
                          position={mainSitePosition || mapCenter || site.coordinates}
                          icon={createCustomIcon(site.type, siteStatus, mapZoom > 15 ? 30 : 25)}
                          draggable={positionsUnlocked}
                          eventHandlers={{
                            dragstart: (e) => console.log('Main site drag started'),
                            dragend: (e) => {
                              const newPosition = e.target.getLatLng()
                              setMainSitePosition([newPosition.lat, newPosition.lng])
                              console.log('Main site moved to:', newPosition)
                            }
                          }}
                        >
                          <Popup>
                            <div className={`p-3 min-w-[250px] transition-colors ${
                              isDark ? 'bg-slate-800 text-white' : 'bg-white text-gray-900'
                            }`}>
                              <h4 className={`font-semibold text-sm mb-2 transition-colors ${
                                isDark ? 'text-white' : 'text-gray-900'
                              }`}>{site.emoji} {site.name}</h4>
                              <p className={`text-xs mb-1 transition-colors ${
                                isDark ? 'text-slate-400' : 'text-gray-600'
                              }`}>{site.address}</p>
                              <p className={`text-xs mb-2 transition-colors ${
                                isDark ? 'text-slate-400' : 'text-gray-600'
                              }`}>Operator: {site.operator}</p>
                              <div className={`border-t pt-2 transition-colors ${
                                isDark ? 'border-slate-600' : 'border-gray-200'
                              }`}>
                                <p className={`text-xs transition-colors ${
                                  isDark ? 'text-slate-400' : 'text-gray-600'
                                }`}>Charging Points: <span className="font-semibold text-purple-600">{site.connectors ? site.connectors.length : (site.satellites ? site.satellites.length : 0)}</span></p>
                                <p className={`text-xs transition-colors ${
                                  isDark ? 'text-slate-400' : 'text-gray-600'
                                }`}>Active Sessions: <span className="font-semibold text-green-600">{site.activeSessions}</span></p>
                                <p className={`text-xs transition-colors ${
                                  isDark ? 'text-slate-400' : 'text-gray-600'
                                }`}>Total Power: <span className="font-semibold text-blue-600">{site.totalPower} kW</span></p>
                                {site.powerUnit && (
                                  <p className={`text-xs transition-colors ${
                                    isDark ? 'text-slate-400' : 'text-gray-600'
                                  }`}>Power Unit: <span className="font-semibold text-blue-600">{site.powerUnit.power} kW</span></p>
                                )}
                              </div>
                            </div>
                          </Popup>
                        </Marker>

                            {/* Power Unit Marker */}
                            {site.powerUnit && (
                              <Marker 
                                position={powerUnitPosition || mapCenter || site.coordinates}
                                icon={createCustomIcon('powerUnit', site.powerUnit.status, 20)}
                                draggable={positionsUnlocked}
                                eventHandlers={{
                                  dragstart: handlePowerUnitDragStart,
                                  dragend: handlePowerUnitDragEnd
                                }}
                              >
                                <Popup>
                                  <div className={`p-2 min-w-[200px] transition-colors ${
                                    isDark ? 'bg-slate-800 text-white' : 'bg-white text-gray-900'
                                  }`}>
                                    <h4 className={`font-semibold text-sm mb-2 transition-colors ${
                                      isDark ? 'text-white' : 'text-gray-900'
                                }`}>{site.powerUnit.emoji} Power Unit {site.powerUnit.id}</h4>
                                    <div className="space-y-1">
                                      <p className={`text-xs transition-colors ${
                                        isDark ? 'text-slate-400' : 'text-gray-600'
                                      }`}>Status: <span className={`font-semibold transition-colors ${
                                        isDark ? 'text-blue-400' : 'text-blue-600'
                                      }`}>{site.powerUnit.status}</span></p>
                                      <p className={`text-xs transition-colors ${
                                        isDark ? 'text-slate-400' : 'text-gray-600'
                                      }`}>Power: <span className={`font-semibold transition-colors ${
                                        isDark ? 'text-blue-400' : 'text-blue-600'
                                      }`}>{site.powerUnit.power} kW</span></p>
                                      <p className={`text-xs transition-colors ${
                                        isDark ? 'text-slate-400' : 'text-gray-600'
                                      }`}>Temperature: <span className={`font-semibold transition-colors ${
                                        isDark ? 'text-blue-400' : 'text-blue-600'
                                      }`}>{site.powerUnit.temperature}°C</span></p>
                                    </div>
                                  </div>
                                </Popup>
                              </Marker>
                            )}

                            {/* Connector Markers */}
                              {site.connectors?.map((connector, connectorIndex) => {
                              // For the OCPP site, use the connector ID directly from the API
                              // For demo sites, map to numeric connector IDs
                              const siteConnectorIds = getSiteConnectorIds(selectedSite.id)
                              const connectorId = selectedSite.id === 'ocpp-site' 
                                ? connector.id // Use the actual connector ID from API
                                : siteConnectorIds[connectorIndex] // Use mapped numeric ID for demo sites
                              
                              const hasActiveSession = activeSessions.some(session => 
                                session.connectorId === connectorId
                              )
                              
                              // Use the status from the connector API data if available, otherwise derive from sessions
                              const connectorStatus = connector.status || (hasActiveSession ? 'Charging' : 'Available')
                              
                          // Use custom position if available, otherwise use calculated position
                          // Use original site coordinates from demoSites as reference point
                          const originalSite = demoSites.find(s => s.id === selectedSite.id)
                          const defaultPosition = getSatelliteCoordinates(connector, originalSite?.coordinates, mapCenter)
                          const position = satellitePositions[connector.id] || defaultPosition
                          
                              
                              return (
                                <Marker 
                                  key={connector.id}
                                  position={position}
                                  icon={createCustomIcon('satellite', connectorStatus, draggedSatellite === connector.id ? 28 : 22)}
                                  draggable={positionsUnlocked}
                                  eventHandlers={{
                                    dragstart: (e) => handleSatelliteDragStart(connector.id, e),
                                    dragend: (e) => handleSatelliteDragEnd(connector.id, e)
                                  }}
                                >
                                  <Popup>
                                    <div className={`p-3 min-w-[280px] transition-colors ${
                                      isDark ? 'bg-slate-800 text-white' : 'bg-white text-gray-900'
                                    }`}>
                                      <h4 className={`font-semibold text-sm mb-2 transition-colors ${
                                        isDark ? 'text-white' : 'text-gray-900'
                                  }`}>🔌 {connector.id}</h4>
                                      <p className={`text-xs mb-2 transition-colors ${
                                        isDark ? 'text-slate-400' : 'text-gray-600'
                                      }`}>Charging Point</p>
                                      
                                      <div className="space-y-2">
                                        <div className={`p-2 rounded text-xs border transition-colors ${
                                          connectorStatus === 'Charging' 
                                              ? (isDark ? 'bg-blue-900/50 border-blue-700' : 'bg-blue-50 border-blue-200')
                                              : connectorStatus === 'Available' 
                                              ? (isDark ? 'bg-green-900/50 border-green-700' : 'bg-green-50 border-green-200')
                                              : (isDark ? 'bg-gray-800 border-gray-600' : 'bg-gray-50 border-gray-200')
                                          }`}>
                                            <div className="flex justify-between items-center">
                                              <span className={`font-medium transition-colors ${
                                                isDark ? 'text-white' : 'text-gray-900'
                                              }`}>{connector.id}</span>
                                              <span className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                                                connectorStatus === 'Charging' 
                                                  ? (isDark ? 'bg-blue-800 text-blue-200' : 'bg-blue-100 text-blue-800')
                                                  : connectorStatus === 'Available' 
                                                  ? (isDark ? 'bg-green-800 text-green-200' : 'bg-green-100 text-green-800')
                                                  : connectorStatus === 'Faulted'
                                                  ? (isDark ? 'bg-red-800 text-red-200' : 'bg-red-100 text-red-800')
                                                  : connectorStatus === 'Reserved'
                                                  ? (isDark ? 'bg-amber-800 text-amber-200' : 'bg-amber-100 text-amber-800')
                                                  : connectorStatus === 'Finishing'
                                                  ? (isDark ? 'bg-purple-800 text-purple-200' : 'bg-purple-100 text-purple-800')
                                                  : connectorStatus === 'Finished (plugged)'
                                                  ? (isDark ? 'bg-pink-800 text-pink-200' : 'bg-pink-100 text-pink-800')
                                                  : connectorStatus === 'Preparing/Handshake'
                                                  ? (isDark ? 'bg-cyan-800 text-cyan-200' : 'bg-cyan-100 text-cyan-800')
                                                  : connectorStatus === 'SuspendedEV_or_SuspendedEVSE'
                                                  ? (isDark ? 'bg-cyan-700 text-cyan-100' : 'bg-cyan-200 text-cyan-700')
                                                  : (isDark ? 'bg-gray-700 text-gray-200' : 'bg-gray-100 text-gray-800')
                                              }`}>
                                                {connectorStatus}
                                              </span>
                                            </div>
                                            {connector.power > 0 && (
                                              <p className={`mt-1 transition-colors ${
                                                isDark ? 'text-slate-400' : 'text-gray-600'
                                              }`}>{connector.power} kW</p>
                                            )}
                                          </div>
                                      </div>
                                    </div>
                                  </Popup>
                                </Marker>
                              )
                            })}
                            </React.Fragment>
                          )
                        })()}
                </MapContainer>
              </div>
            </div>

            {/* Charge Points */}
            <div className={`rounded-xl shadow-sm border p-6 transition-colors ${
              isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}>
              <h3 className={`text-lg font-semibold mb-4 transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Charge Points</h3>
              
              {!selectedSite || !selectedSite.connectors || selectedSite.connectors.length === 0 ? (
                <div className={`text-center py-8 transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-500'
                }`}>
                  <p>No charge points available</p>
                  <p className="text-sm">No charging points configured for this site</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedSite.connectors.map((connector, connectorIndex) => (
                    <div key={connector.id} className={`border rounded-lg transition-colors ${
                      isDark ? 'border-slate-600' : 'border-slate-200'
                    }`}>
                      {/* Connector Header */}
                      <div className={`px-4 py-2 border-b transition-colors ${
                        isDark ? 'border-slate-600 bg-slate-700/50' : 'border-slate-200 bg-slate-50'
                      }`}>
                        <div className="flex items-center justify-between">
                          <h4 className={`font-medium transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>
                            🔌 {connector.id}
                          </h4>
                          <span className={`text-sm transition-colors ${
                            isDark ? 'text-slate-400' : 'text-gray-600'
                          }`}>
                            {connector.maxPower} kW
                          </span>
                        </div>
                      </div>
                      
                      {/* Connector Details */}
                      <div className="p-4">
                        <div className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${
                          connectorStatus === 'Charging' 
                            ? (isDark ? 'bg-blue-900/20 border-blue-700' : 'bg-blue-50 border-blue-200')
                            : connectorStatus === 'Available' 
                            ? (isDark ? 'bg-green-900/20 border-green-700' : 'bg-green-50 border-green-200')
                            : (isDark ? 'bg-gray-800 border-gray-600' : 'bg-gray-50 border-gray-200')
                        }`}>
                          <div className="flex items-center space-x-3">
                            {/* Status Icon */}
                            <div className={`w-3 h-3 rounded-full ${
                              connectorStatus === 'Charging' 
                                ? 'bg-blue-500' 
                                : connectorStatus === 'Available' 
                                ? 'bg-green-500' 
                                : 'bg-gray-500'
                            }`}></div>
                            
                            {/* Connector Info */}
                            <div>
                              <div className={`font-medium transition-colors ${
                                isDark ? 'text-white' : 'text-gray-900'
                              }`}>
                                {connector.name}
                              </div>
                              <div className={`text-sm transition-colors ${
                                isDark ? 'text-slate-400' : 'text-gray-600'
                              }`}>
                                {connector.vendor} {connector.model}
                              </div>
                            </div>
                          </div>
                          
                          {/* Power and Status Info */}
                          <div className="text-right">
                            <div className={`font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>
                              {connector.power || 0} kW
                            </div>
                            <div className={`text-sm transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>
                              {connectorStatus}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
                      </div>
                      
          {/* Right Column - Site Info, Timeline and Power Graph */}
          <div className="space-y-6">
            {/* Site Information Panel */}
            <div className={`rounded-xl shadow-sm border p-6 transition-colors ${
              isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}>
              <h3 className={`text-lg font-semibold mb-4 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
              }`}>Site Information</h3>
              
              <div className="grid grid-cols-2 gap-4">
                <div className={`p-3 rounded-lg transition-colors ${
                  isDark ? 'bg-slate-700' : 'bg-gray-50'
                }`}>
                  <p className={`text-sm transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Charging Points</p>
                  <p className={`text-2xl font-bold transition-colors ${
                    isDark ? 'text-purple-400' : 'text-purple-600'
                  }`}>{selectedSite.connectors ? selectedSite.connectors.length : (selectedSite.satellites ? selectedSite.satellites.length : 0)}</p>
                </div>
                
                <div className={`p-3 rounded-lg transition-colors ${
                  isDark ? 'bg-slate-700' : 'bg-gray-50'
                }`}>
                  <p className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Active Sessions</p>
                  <p className={`text-2xl font-bold transition-colors ${
                    isDark ? 'text-green-400' : 'text-green-600'
                  }`}>{activeSessions.length}</p>
                </div>
                
                <div className={`p-3 rounded-lg transition-colors ${
                  isDark ? 'bg-slate-700' : 'bg-gray-50'
                }`}>
                  <p className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Total Power</p>
                  <p className={`text-2xl font-bold transition-colors ${
                    isDark ? 'text-blue-400' : 'text-blue-600'
                  }`}>{selectedSite.totalPower || 0} kW</p>
                  </div>
                
                <div className={`p-3 rounded-lg transition-colors ${
                  isDark ? 'bg-slate-700' : 'bg-gray-50'
                }`}>
                  <p className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                  }`}>Operator</p>
                  <p className={`text-lg font-semibold transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-800'
                  }`}>{selectedSite.operator || 'Unknown'}</p>
                </div>
              </div>
            </div>

            {/* Power Output Timeline */}
            <div className={`rounded-xl shadow-sm border p-6 transition-colors ${
              isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}>
              <h3 className={`text-lg font-semibold mb-4 transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Power Output Timeline</h3>
              
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={powerData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="time" />
                    <YAxis />
                    <Tooltip formatter={(value) => [`${value} kW`, 'Power']} />
                    <Area 
                      type="monotone" 
                      dataKey="power" 
                      stroke="#3b82f6" 
                      fill="#3b82f6" 
                      fillOpacity={0.3}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              
              <div className={`mt-4 text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>
                <div className="flex justify-between">
                  <span>Peak Output:</span>
                  <span className={`font-semibold transition-colors ${
                    isDark ? 'text-blue-400' : 'text-blue-600'
                  }`}>
                    {Math.max(...powerData.map(p => p.power))} kW
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Current Output:</span>
                  <span className={`font-semibold transition-colors ${
                    isDark ? 'text-green-400' : 'text-green-600'
                  }`}>
                    {powerData[powerData.length - 1]?.power || 0} kW
                  </span>
                </div>
              </div>
            </div>

            {/* Session Timeline */}
            <div className={`rounded-xl shadow-sm border p-6 transition-colors ${
              isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between mb-4">
                <h3 className={`text-lg font-semibold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>Session Timeline</h3>
                
                {/* Date Navigation */}
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => navigateDate(-1)}
                    className={`p-2 rounded-lg transition-colors ${
                      isDark 
                        ? 'hover:bg-slate-700 text-slate-400' 
                        : 'hover:bg-gray-100 text-gray-600'
                    }`}
                    title="Previous day"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent text-sm transition-colors ${
                      isDark 
                        ? 'bg-slate-700 border-slate-600 text-white' 
                        : 'bg-white border-gray-300 text-gray-900'
                    }`}
                  />
                  
                  <button
                    onClick={() => navigateDate(1)}
                    className={`p-2 rounded-lg transition-colors ${
                      isDark 
                        ? 'hover:bg-slate-700 text-slate-400' 
                        : 'hover:bg-gray-100 text-gray-600'
                    }`}
                    title="Next day"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                  
                  {selectedDate !== new Date().toISOString().split('T')[0] && (
                    <button
                      onClick={() => handleDateChange(new Date().toISOString().split('T')[0])}
                      className="px-3 py-2 bg-blue-500 text-white text-sm rounded-lg hover:bg-blue-600 transition-colors"
                    >
                      Today
                    </button>
                  )}
                </div>
              </div>
              
              <div className="relative">
                {/* Time markers */}
                <div className={`flex justify-between text-xs mb-2 transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-500'
                }`}>
                  {Array.from({ length: 25 }, (_, i) => (
                    <span key={i} className="w-8 text-center">
                      {i.toString().padStart(2, '0')}
                    </span>
                  ))}
                </div>
                
                {/* Current time indicator - only show for today */}
                {selectedDate === new Date().toISOString().split('T')[0] && (
                <div 
                  className="absolute top-0 bottom-0 w-0.5 bg-orange-500 z-20"
                  style={{ left: `${(new Date().getHours() / 24) * 100}%` }}
                >
                  <div className="absolute -top-2 -left-1 bg-orange-500 text-white text-xs px-1 py-0.5 rounded">
                    NOW
                  </div>
                </div>
                )}
                
                {/* Session bars */}
                <div className={`relative rounded-lg border transition-colors ${
                  isDark ? 'bg-slate-700 border-slate-600' : 'bg-gray-50 border-slate-200'
                }`}>
                  {/* Timeline grid with connector rows */}
                  <div className="relative">
                    {/* Time markers at top */}
                    <div className={`flex justify-between text-xs mb-2 px-2 transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-500'
                    }`}>
                      {Array.from({ length: 25 }, (_, i) => (
                        <span key={i} className="w-8 text-center">
                          {i.toString().padStart(2, '0')}
                        </span>
                      ))}
                    </div>
                    
                    {/* Connector rows going down */}
                    {Array.from({ length: 6 }, (_, connectorIndex) => (
                      <div key={connectorIndex} className={`relative h-12 border-b last:border-b-0 transition-colors ${
                        isDark ? 'bg-slate-800 border-slate-600' : 'bg-white border-slate-200'
                      }`}>
                        {/* Connector label on the left */}
                        <div className={`absolute left-2 top-1/2 transform -translate-y-1/2 text-xs font-medium transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>
                          Connector {connectorIndex + 1}
                        </div>
                        
                        {/* Time grid lines */}
                        {Array.from({ length: 25 }, (_, i) => (
                          <div
                            key={i}
                            className={`absolute top-0 bottom-0 w-px transition-colors ${
                              isDark ? 'bg-slate-600' : 'bg-gray-200'
                            }`}
                            style={{ left: `${(i / 24) * 100}%` }}
                          />
                        ))}
                        
                        {/* Session bars for this connector */}
                        {(() => {
                          // For demo data, connector IDs are already 1-6 for each site
                          const connectorId = connectorIndex + 1
                          
                          // Show active sessions for today, historical sessions for other dates
                          const sessionsToShow = selectedDate === new Date().toISOString().split('T')[0] 
                            ? activeSessions.filter(session => session.connectorId === connectorId)
                            : timelineSessions.filter(session => session.connectorId === connectorId)
                          
                          return sessionsToShow.map((session) => {
                            const startTime = new Date(session.startTime)
                            const endTime = session.endTime ? new Date(session.endTime) : new Date()
                            const startHour = startTime.getHours() + (startTime.getMinutes() / 60)
                            const duration = (endTime - startTime) / (1000 * 60 * 60) // in hours
                            const left = (startHour / 24) * 100
                            const width = Math.max((duration / 24) * 100, 2) // Minimum 2% width
                            
                            return (
                              <div
                                key={session.id}
                                className={`absolute top-1 bottom-1 text-white text-xs rounded px-2 py-1 shadow-md cursor-pointer transition-colors ${
                                  session.status === 'charging' 
                                    ? 'bg-blue-500 hover:bg-blue-600' 
                                    : session.status === 'completed'
                                    ? 'bg-green-500 hover:bg-green-600'
                                    : session.status === 'faulted'
                                    ? 'bg-red-500 hover:bg-red-600'
                                    : session.status === 'reserved'
                                    ? 'bg-amber-500 hover:bg-amber-600'
                                    : session.status === 'finishing'
                                    ? 'bg-purple-500 hover:bg-purple-600'
                                    : session.status === 'finished'
                                    ? 'bg-pink-500 hover:bg-pink-600'
                                    : session.status === 'preparing'
                                    ? 'bg-cyan-500 hover:bg-cyan-600'
                                    : session.status === 'suspended'
                                    ? 'bg-cyan-400 hover:bg-cyan-500'
                                    : 'bg-gray-500 hover:bg-gray-600'
                                }`}
                                style={{
                                  left: `${left}%`,
                                  width: `${width}%`,
                                  zIndex: 10
                                }}
                                onClick={() => {
                                  setSelectedSessionId(session.id)
                                  setShowSessionModal(true)
                                }}
                                title={`${session.vehicle || 'Unknown Vehicle'} - Connector ${session.connectorId} - ${session.currentPower || session.maxPower || 0} kW - ${session.status}`}
                              >
                                <div className="flex flex-col justify-between h-full">
                                  <div className="font-medium truncate text-xs">{session.vehicle || 'Unknown'}</div>
                                  <div className="text-xs opacity-90">{session.currentPower || session.maxPower || 0} kW</div>
                                </div>
                              </div>
                            )
                          })
                        })()}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Historical Sessions */}
            <div className={`rounded-xl shadow-sm border p-6 transition-colors ${
              isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}>
              <h3 className={`text-lg font-semibold mb-4 transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Historical Charging Sessions</h3>
              
              {historicalSessions.length === 0 ? (
                <div className="text-center py-8">
                  <p className={`transition-colors ${
                    isDark ? 'text-slate-400' : 'text-gray-500'
                  }`}>No historical sessions yet</p>
                  <p className={`text-sm transition-colors ${
                    isDark ? 'text-slate-500' : 'text-gray-400'
                  }`}>Complete some charging sessions to see history</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className={`transition-colors ${
                      isDark ? 'bg-slate-700' : 'bg-slate-50'
                    }`}>
                      <tr>
                        <th className={`px-4 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-500'
                        }`}>
                          Vehicle
                        </th>
                        <th className={`px-4 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-500'
                        }`}>
                          Connector
                        </th>
                        <th className={`px-4 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-500'
                        }`}>
                          Start Time
                        </th>
                        <th className={`px-4 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-500'
                        }`}>
                          Duration
                        </th>
                        <th className={`px-4 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-500'
                        }`}>
                          Energy
                        </th>
                        <th className={`px-4 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-500'
                        }`}>
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y transition-colors ${
                      isDark ? 'bg-slate-800 divide-slate-600' : 'bg-white divide-gray-200'
                    }`}>
                      {historicalSessions.slice(0, 10).map((session) => (
                        <tr key={session.id} className={`cursor-pointer transition-colors ${
                          isDark ? 'hover:bg-slate-700' : 'hover:bg-slate-50'
                        }`}
                            onClick={() => {
                              setSelectedSessionId(session.id)
                              setShowSessionModal(true)
                            }}>
                          <td className={`px-4 py-3 whitespace-nowrap text-sm font-medium transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>
                            {session.vehicle || 'Unknown Vehicle'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ${
                              isDark ? 'bg-slate-600 text-slate-200' : 'bg-slate-100 text-slate-800'
                            }`}>
                              {session.connectorId}
                            </span>
                          </td>
                          <td className={`px-4 py-3 whitespace-nowrap text-sm transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>
                            {session.startTime ? new Date(session.startTime).toLocaleString() : 'N/A'}
                          </td>
                          <td className={`px-4 py-3 whitespace-nowrap text-sm transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>
                            {session.duration ? `${session.duration.toFixed(1)}h` : 'N/A'}
                          </td>
                          <td className={`px-4 py-3 whitespace-nowrap text-sm transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>
                            {session.energy ? `${session.energy.toFixed(2)} kWh` : 
                             session.power && session.duration ? `${(session.power * session.duration).toFixed(2)} kWh` : 'N/A'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ${
                              session.status === 'completed' 
                                ? (isDark ? 'bg-green-900/50 text-green-300' : 'bg-green-100 text-green-800')
                                : session.status === 'charging'
                                ? (isDark ? 'bg-blue-900/50 text-blue-300' : 'bg-blue-100 text-blue-800')
                                : session.status === 'faulted'
                                ? (isDark ? 'bg-red-900/50 text-red-300' : 'bg-red-100 text-red-800')
                                : session.status === 'reserved'
                                ? (isDark ? 'bg-amber-900/50 text-amber-300' : 'bg-amber-100 text-amber-800')
                                : session.status === 'finishing'
                                ? (isDark ? 'bg-purple-900/50 text-purple-300' : 'bg-purple-100 text-purple-800')
                                : session.status === 'finished'
                                ? (isDark ? 'bg-pink-900/50 text-pink-300' : 'bg-pink-100 text-pink-800')
                                : session.status === 'preparing'
                                ? (isDark ? 'bg-cyan-900/50 text-cyan-300' : 'bg-cyan-100 text-cyan-800')
                                : session.status === 'suspended'
                                ? (isDark ? 'bg-cyan-800/50 text-cyan-300' : 'bg-cyan-200 text-cyan-800')
                                : (isDark ? 'bg-gray-800 text-gray-300' : 'bg-gray-100 text-gray-800')
                            }`}>
                              {session.status || 'completed'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* Session Details Modal */}
      <SessionDetailModal
        sessionId={selectedSessionId}
        isOpen={showSessionModal}
        onClose={() => {
          setShowSessionModal(false)
          setSelectedSessionId(null)
        }}
      />
    </div>
  )
}
