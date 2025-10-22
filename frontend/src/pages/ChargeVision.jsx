import React, { useState, useEffect, useCallback, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Popup, ZoomControl, useMapEvents } from 'react-leaflet'
import { Icon } from 'leaflet'
import { FiZap, FiActivity, FiClock, FiMapPin, FiLock, FiUnlock } from 'react-icons/fi'
import { useTheme } from '../App'
import { getApiUrl } from '../utils/api'
import { io } from 'socket.io-client'
import SettingsButton from '../components/SettingsButton'
import SessionDetailModal from '../components/SessionDetailModal'

// Charging station icons
const chargingIcon = new Icon({
  iconUrl: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyMCIgY3k9IjIwIiByPSIxOCIgZmlsbD0iIzEwYjk4MSIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjIiLz48dGV4dCB4PSIyMCIgeT0iMjYiIGZvbnQtc2l6ZT0iMjAiIGZpbGw9IiNmZmYiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJBcmlhbCI+4pmbPC90ZXh0Pjwvc3ZnPg==',
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -40]
})

const chargingActiveIcon = new Icon({
  iconUrl: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyMCIgY3k9IjIwIiByPSIxOCIgZmlsbD0iIzM4NjVmZiIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjIiLz48dGV4dCB4PSIyMCIgeT0iMjYiIGZvbnQtc2l6ZT0iMjAiIGZpbGw9IiNmZmYiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJBcmlhbCI+4pmbPC90ZXh0Pjwvc3ZnPg==',
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -40]
})

const unavailableIcon = new Icon({
  iconUrl: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIyMCIgY3k9IjIwIiByPSIxOCIgZmlsbD0iIzk0YTNiOCIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjIiLz48dGV4dCB4PSIyMCIgeT0iMjYiIGZvbnQtc2l6ZT0iMjAiIGZpbGw9IiNmZmYiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJBcmlhbCI+4pmbPC90ZXh0Pjwvc3ZnPg==',
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -40]
})

export default function ChargeVision({ onBack, siteId = 'ocpp-site' }) {
  const { isDark } = useTheme()
  const [siteData, setSiteData] = useState(null)
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedSessionId, setSelectedSessionId] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState('connected')
  const [mapLocked, setMapLocked] = useState(true)
  const [depotMode, setDepotMode] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      if (params.has('depot')) return params.get('depot') !== '0'
      const stored = localStorage.getItem('depotMode')
      return stored ? stored === 'true' : false
    } catch (e) {
      return false
    }
  })
  const [editedSiteInfo, setEditedSiteInfo] = useState({
    name: '',
    address: '',
    city: '',
    country: '',
    latitude: null,
    longitude: null
  })
  const [connectorPositions, setConnectorPositions] = useState({})
  
  const [displaySettings, setDisplaySettings] = useState({
    autoRefresh: true,
    refreshInterval: 5,
    showMap: true,
    showTimeline: true,
    showSessions: true,
    showChargePoints: true
  })
  const [depotConfig, setDepotConfig] = useState(() => {
    try {
      const stored = localStorage.getItem('depotConfig')
      return stored ? JSON.parse(stored) : { contractedKw: '' }
    } catch (e) {
      return { contractedKw: '' }
    }
  })
  const [depotRoster, setDepotRoster] = useState([])
  const [depotDepartures, setDepotDepartures] = useState([])
  const [assignmentSuggestions, setAssignmentSuggestions] = useState({})
  const [assignments, setAssignments] = useState({})
  const [trips, setTrips] = useState([])
  const [tripsLoading, setTripsLoading] = useState(false)
  const [planResult, setPlanResult] = useState(null)
  const [newTrip, setNewTrip] = useState({ vehicleId: '', departAt: '', energyTargetKwh: '' })

  // Persist depot mode to localStorage and optional URL param for quick access
  useEffect(() => {
    try {
      localStorage.setItem('depotMode', String(depotMode))
    } catch (e) {}
  }, [depotMode])

  useEffect(() => {
    try {
      localStorage.setItem('depotConfig', JSON.stringify(depotConfig))
    } catch (e) {}
  }, [depotConfig])

  // Seed simple depot roster/departure skeletons from connectors when Depot Mode is enabled
  useEffect(() => {
    if (!depotMode || !siteData) return

    const connectors = siteData.connectors || []
    const now = Date.now()

    if (depotRoster.length === 0) {
      const seededRoster = connectors.map((c, idx) => {
        const soc = 40 + ((idx * 23) % 50) // 40–89%
        const readyBy = new Date(now + (idx + 2) * 45 * 60 * 1000)
        const preconditioning = idx % 3 === 0 ? 'scheduled' : 'none'
        return {
          busId: `Bus-${c.id}`,
          chargerId: c.id,
          soc,
          readyBy,
          status: soc >= 80 ? 'ready' : 'charging',
          preconditioning
        }
      })
      setDepotRoster(seededRoster)
    }

    if (depotDepartures.length === 0 && connectors.length > 0) {
      const seededDepartures = connectors.slice(0, Math.min(6, connectors.length)).map((c, idx) => ({
        busId: `Bus-${c.id}`,
        departAt: new Date(now + (idx + 1) * 60 * 60 * 1000),
        route: `Route ${idx + 1}`
      }))
      setDepotDepartures(seededDepartures)
    }
  }, [depotMode, siteData, depotRoster.length, depotDepartures.length])

  // Compute simple assignment suggestions (client-side heuristic)
  useEffect(() => {
    if (!depotMode || !siteData || depotRoster.length === 0) return
    const available = (siteData.connectors || []).filter(c => c.status === 'Available').map(c => c.id)
    const allIds = (siteData.connectors || []).map(c => c.id)
    const pool = available.length > 0 ? available : allIds
    const next = {}
    depotRoster.forEach((b, idx) => {
      // Prefer current charger if present, otherwise round-robin
      next[b.busId] = b.chargerId || pool[idx % (pool.length || 1)] || '—'
    })
    setAssignmentSuggestions(next)
  }, [depotMode, siteData, depotRoster])

  const applyAssignment = (busId, chargerId) => {
    setAssignments(prev => ({ ...prev, [busId]: chargerId }))
    // Optionally notify backend for demo propagation
    try {
      fetch(getApiUrl(`/api/depots/${siteId}/depot-update`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roster: depotRoster, departures: depotDepartures })
      }).catch(() => {})
    } catch (_) {}
  }

  const clearAssignment = (busId) => {
    setAssignments(prev => {
      const copy = { ...prev }
      delete copy[busId]
      return copy
    })
  }

  const togglePreconditioning = (busId) => {
    setDepotRoster(prev => prev.map(b => {
      if (b.busId !== busId) return b
      const nextState = b.preconditioning === 'scheduled' ? 'none' : 'scheduled'
      return { ...b, preconditioning: nextState }
    }))
    // Optional WS notification stub
    try {
      fetch(getApiUrl(`/api/depots/${siteId}/depot-update`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roster: depotRoster })
      }).catch(() => {})
    } catch (_) {}
  }

  // Fetch site data
  const fetchSiteData = useCallback(async () => {
    try {
      const response = await fetch(getApiUrl(`/api/sites/${siteId}`))
      if (!response.ok) throw new Error('Failed to fetch site data')
      const data = await response.json()
      console.log('📍 Site data:', data)
      setSiteData(data)
      
      // Initialize edited site info
      setEditedSiteInfo({
        name: data.name || '',
        address: data.address || '',
        city: data.city || '',
        country: data.country || '',
        latitude: data.latitude || null,
        longitude: data.longitude || null
      })
      
      // Initialize connector positions
      const positions = {}
      data.connectors?.forEach(connector => {
        if (connector.latitude && connector.longitude) {
          positions[connector.id] = {
            lat: connector.latitude,
            lng: connector.longitude
          }
        }
      })
      setConnectorPositions(positions)
    } catch (error) {
      console.error('Error fetching site data:', error)
    }
  }, [siteId])

  const fetchTrips = useCallback(async () => {
    if (!depotMode) return
    try {
      setTripsLoading(true)
      const res = await fetch(getApiUrl('/api/trips'))
      if (!res.ok) throw new Error('Failed to fetch trips')
      const data = await res.json()
      setTrips(Array.isArray(data.trips) ? data.trips : [])
    } catch (e) {
      console.warn('Failed to fetch trips', e)
    } finally {
      setTripsLoading(false)
    }
  }, [depotMode])

  // Geocode address to get coordinates
  const geocodeAddress = async (address, city, country) => {
    try {
      const fullAddress = `${address}, ${city}, ${country}`.trim()
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(fullAddress)}`
      )
      const data = await response.json()
      if (data && data[0]) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon)
        }
      }
      return null
    } catch (error) {
      console.error('Geocoding error:', error)
      return null
    }
  }

  // Save site information
  const saveSiteInfo = async () => {
    try {
      // Geocode if address changed
      let coordinates = {
        latitude: editedSiteInfo.latitude,
        longitude: editedSiteInfo.longitude
      }
      
      if (editedSiteInfo.address !== siteData.address || 
          editedSiteInfo.city !== siteData.city || 
          editedSiteInfo.country !== siteData.country) {
        const geocoded = await geocodeAddress(
          editedSiteInfo.address,
          editedSiteInfo.city,
          editedSiteInfo.country
        )
        if (geocoded) {
          coordinates = {
            latitude: geocoded.lat,
            longitude: geocoded.lng
          }
          setEditedSiteInfo(prev => ({
            ...prev,
            latitude: geocoded.lat,
            longitude: geocoded.lng
          }))
        }
      }

      // Call API to save site info
      const siteUpdateData = {
        name: editedSiteInfo.name,
        address: editedSiteInfo.address,
        city: editedSiteInfo.city,
        country: editedSiteInfo.country,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        siteType: depotMode ? 'depot' : 'standard',
        depotConfig: depotMode ? { contractedKw: depotConfig?.contractedKw ? Number(depotConfig.contractedKw) : null } : null
      }
      
      console.log('Saving site info:', siteUpdateData)
      
      const response = await fetch(getApiUrl(`/api/sites/${siteId}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(siteUpdateData)
      })
      
      if (!response.ok) {
        throw new Error('Failed to save site information')
      }
      
      const result = await response.json()
      console.log('Site saved:', result)
      
      // Update local state with saved data
      setSiteData(prev => ({
        ...prev,
        name: editedSiteInfo.name,
        address: editedSiteInfo.address,
        city: editedSiteInfo.city,
        country: editedSiteInfo.country,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        coordinates: [coordinates.latitude, coordinates.longitude]
      }))
      
      alert('Site information saved successfully!')
    } catch (error) {
      console.error('Error saving site info:', error)
      alert('Failed to save site information: ' + error.message)
    }
  }

  // Fetch sessions for this site
  const fetchSessions = useCallback(async () => {
    try {
      const response = await fetch(getApiUrl('/api/sessions?limit=100'))
      if (!response.ok) throw new Error('Failed to fetch sessions')
      const data = await response.json()
      
      // Filter sessions for chargers in this site
      const siteChargerIds = siteData?.connectors?.map(c => c.chargerId) || []
      const siteSessions = data.sessions?.filter(session => 
        siteChargerIds.includes(session.chargerId)
      ) || []
      
      console.log('📊 Sessions:', siteSessions.length, 'sessions for', siteChargerIds.length, 'chargers')
      setSessions(siteSessions)
    } catch (error) {
      console.error('Error fetching sessions:', error)
    }
  }, [siteData])

  // Initial data fetch
  useEffect(() => {
    const loadData = async () => {
      setLoading(true)
      await fetchSiteData()
      await fetchTrips()
      setLoading(false)
    }
    loadData()
  }, [fetchSiteData, fetchTrips])

  // Fetch sessions when site data is available
  useEffect(() => {
    if (siteData) {
      fetchSessions()
    }
  }, [siteData, fetchSessions])

  // Real-time updates via Socket.IO
  useEffect(() => {
    const socket = io(getApiUrl(''), {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5
    })

    socket.on('connect', () => {
      console.log('✅ Socket.IO connected')
    })

    socket.on('disconnect', () => {
      console.log('❌ Socket.IO disconnected')
    })

    socket.on('session-started', () => {
      console.log('🚗 Session started - refreshing')
      fetchSiteData()
      fetchSessions()
    })

    socket.on('session-ended', () => {
      console.log('🛑 Session ended - refreshing')
      fetchSiteData()
      fetchSessions()
    })

    socket.on('system-update', () => {
      console.log('📊 System update - refreshing')
      // Throttle: only fetch if last fetch was >5s ago
      const nowTs = Date.now()
      if (!window.__lastSiteFetch || nowTs - window.__lastSiteFetch > 5000) {
        window.__lastSiteFetch = nowTs
        fetchSiteData()
      }
    })

    // Depot updates (stub integration) – updates only when Depot Mode is enabled
    socket.on('depot-update', (payload) => {
      try {
        if (!depotMode || !payload) return
        if (Array.isArray(payload.roster)) {
          const nextRoster = payload.roster.map((b) => ({
            busId: b.busId ?? b.id ?? 'Bus-NA',
            chargerId: b.chargerId ?? b.connectorId ?? 'NA',
            soc: Number(b.soc ?? b.stateOfCharge ?? 0),
            readyBy: b.readyBy ? new Date(b.readyBy) : new Date(),
            status: b.status ?? (Number(b.soc ?? 0) >= 80 ? 'ready' : 'charging'),
            preconditioning: b.preconditioning ?? 'none'
          }))
          setDepotRoster(nextRoster)
        }
        if (Array.isArray(payload.departures)) {
          const nextDeps = payload.departures.map((d) => ({
            busId: d.busId ?? 'Bus-NA',
            departAt: d.departAt ? new Date(d.departAt) : new Date(),
            route: d.route ?? d.tripId ?? '—'
          }))
          setDepotDepartures(nextDeps)
        }
        if (payload.contractedKw != null) {
          setDepotConfig((prev) => ({ ...prev, contractedKw: String(payload.contractedKw) }))
        }
      } catch (e) {
        console.warn('Failed to process depot-update payload', e)
      }
    })

    // Only use interval as fallback when auto-refresh is enabled
    let interval = null
    if (displaySettings.autoRefresh) {
      // Use a longer interval (30 seconds) since Socket.IO handles real-time updates
      interval = setInterval(() => {
        fetchSiteData()
        if (siteData) fetchSessions()
      }, 45000) // slower interval; socket handles realtime
    }

    return () => {
      socket.disconnect()
      if (interval) clearInterval(interval)
    }
  }, [fetchSiteData, fetchSessions, siteData, displaySettings.autoRefresh, depotMode])

  if (loading || !siteData) {
    return (
      <div className={`min-h-screen ${isDark ? 'bg-slate-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
        <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          {/* silent placeholder to avoid drawing attention while data loads */}
          <div className="h-12 w-12 mx-auto mb-4"></div>
        </div>
        </div>
      </div>
    )
  }

  const activeSessions = sessions.filter(s => s.status === 'Active')
  const totalChargers = siteData.connectors?.length || 0
  const activeChargers = siteData.connectors?.filter(c => c.status === 'Charging').length || 0
  const currentPower = siteData.connectors?.reduce((sum, c) => sum + (parseFloat(c.power) || 0), 0) || 0
  const totalEnergy = sessions.reduce((sum, s) => sum + (parseFloat(s.meterStop || s.meterStart || s.currentMeterValue || 0)), 0)
  const contractedKwNum = parseFloat(depotConfig?.contractedKw)
  const depotHeadroomKw = depotMode && !isNaN(contractedKwNum) ? Math.max(0, contractedKwNum - currentPower) : null
  const busesReady = depotMode ? depotRoster.filter(b => b.soc >= 80).length : 0
  const totalBuses = depotMode ? depotRoster.length : 0
  const departuresCount = depotMode ? depotDepartures.length : 0
  const preconditioningCount = depotMode ? depotRoster.filter(b => b.preconditioning === 'scheduled').length : 0

  // Settings configuration
  const settingsConfig = [
    {
      label: 'Depot Mode (beta)',
      description: 'Adapt view for bus depots (roster, departures, readiness)'.slice(0),
      type: 'toggle',
      value: depotMode,
      onChange: (value) => setDepotMode(value)
    },
    depotMode ? {
      label: 'Contracted Power (kW)',
      description: 'Depot contracted grid limit in kW',
      type: 'input',
      value: String(depotConfig.contractedKw ?? ''),
      onChange: (value) => setDepotConfig(prev => ({ ...prev, contractedKw: value.replace(/[^0-9.]/g, '') }))
    } : null,
    depotMode ? {
      label: 'Save Depot Config',
      description: 'Save contracted power to backend',
      type: 'button',
      value: 'Save Depot Config',
      onClick: async () => {
        try {
          await fetch(getApiUrl(`/api/depots/${siteId}/config`), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ depotConfig: { contractedKw: depotConfig?.contractedKw ? Number(depotConfig.contractedKw) : null } })
          })
        } catch (_) {}
      },
      className: 'bg-blue-600 hover:bg-blue-700 text-white'
    } : null,
    {
      label: 'Site Name',
      description: 'Name of this charging site',
      type: 'input',
      value: editedSiteInfo.name,
      onChange: (value) => setEditedSiteInfo(prev => ({ ...prev, name: value }))
    },
    {
      label: 'Address',
      description: 'Street address',
      type: 'input',
      value: editedSiteInfo.address,
      onChange: (value) => setEditedSiteInfo(prev => ({ ...prev, address: value }))
    },
    {
      label: 'City',
      description: 'City name',
      type: 'input',
      value: editedSiteInfo.city,
      onChange: (value) => setEditedSiteInfo(prev => ({ ...prev, city: value }))
    },
    {
      label: 'Country',
      description: 'Country name',
      type: 'input',
      value: editedSiteInfo.country,
      onChange: (value) => setEditedSiteInfo(prev => ({ ...prev, country: value }))
    },
    {
      label: 'Lock Map Markers',
      description: mapLocked ? 'Map markers are locked. Unlock to drag and reposition.' : 'Map markers are unlocked. Drag to reposition.',
      type: 'toggle',
      value: mapLocked,
      onChange: (value) => setMapLocked(value)
    },
    {
      label: 'Save Site Information',
      description: 'Save changes to site name and address',
      type: 'button',
      value: 'Save Changes',
      onClick: saveSiteInfo,
      className: 'bg-blue-600 hover:bg-blue-700 text-white'
    },
    {
      label: 'Auto Refresh',
      description: 'Automatically refresh data',
      type: 'toggle',
      value: displaySettings.autoRefresh,
      onChange: (value) => setDisplaySettings(prev => ({ ...prev, autoRefresh: value }))
    },
    {
      label: 'Show Map',
      description: 'Display map with charging station locations',
      type: 'toggle',
      value: displaySettings.showMap,
      onChange: (value) => setDisplaySettings(prev => ({ ...prev, showMap: value }))
    },
    {
      label: 'Show Timeline',
      description: 'Display session timeline',
      type: 'toggle',
      value: displaySettings.showTimeline,
      onChange: (value) => setDisplaySettings(prev => ({ ...prev, showTimeline: value }))
    },
    {
      label: 'Show Sessions',
      description: 'Display historical sessions table',
      type: 'toggle',
      value: displaySettings.showSessions,
      onChange: (value) => setDisplaySettings(prev => ({ ...prev, showSessions: value }))
    },
    {
      label: 'Show Charge Points',
      description: 'Display charge points list',
      type: 'toggle',
      value: displaySettings.showChargePoints,
      onChange: (value) => setDisplaySettings(prev => ({ ...prev, showChargePoints: value }))
    },
    depotMode ? {
      label: 'Plan Assignments',
      description: 'Generate power suggestions under depot cap',
      type: 'button',
      value: 'Plan Assignments',
      onClick: async () => {
        try {
          const res = await fetch(getApiUrl('/api/assignments/plan'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ horizonHours: 8 })
          })
          if (res.ok) {
            const data = await res.json()
            setPlanResult(data)
          } else {
            setPlanResult({ error: 'Failed to plan assignments' })
          }
        } catch (e) {
          setPlanResult({ error: 'Failed to plan assignments' })
        }
      },
      className: 'bg-blue-600 hover:bg-blue-700 text-white'
    } : null
  ].filter(Boolean)

  return (
    <div className={`min-h-screen ${isDark ? 'bg-slate-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
      {/* Full-width Header with Settings */}
      <div className={`${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} border-b`}>
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <FiMapPin className="w-6 h-6 text-blue-500" />
              <div>
                <h1 className="text-2xl font-bold">{siteData.name}</h1>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                  {siteData.address}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-6 mr-4">
                <div className="text-right">
                  <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wide`}>Active Sessions</p>
                  <p className="text-2xl font-bold text-blue-500">{activeSessions.length}</p>
                </div>
                <div className="text-right">
                  <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wide`}>Current Power</p>
                  <p className="text-2xl font-bold text-green-500">{currentPower.toFixed(1)} kW</p>
                </div>
                <div className="text-right">
                  <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wide`}>Chargers</p>
                  <p className="text-2xl font-bold">{activeChargers}/{totalChargers}</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
              {depotMode && (
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${isDark ? 'bg-blue-900/40 text-blue-200' : 'bg-blue-100 text-blue-800'}`}>
                  Depot Mode
                </span>
              )}
                {!mapLocked && (
                  <div className="flex items-center space-x-2 text-sm text-orange-500 mr-2">
                    <FiUnlock className="w-4 h-4" />
                    <span>Map Unlocked</span>
                  </div>
                )}
                <SettingsButton settings={settingsConfig} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-width Content */}
      <div className="px-6 py-6 space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Chargers</p>
                <p className="text-3xl font-bold mt-2">{totalChargers}</p>
              </div>
              <FiZap className="w-8 h-8 text-blue-500" />
            </div>
          </div>

          <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Active Now</p>
                <p className="text-3xl font-bold mt-2 text-green-500">{activeChargers}</p>
              </div>
              <FiActivity className="w-8 h-8 text-green-500" />
            </div>
          </div>

          <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Sessions</p>
                <p className="text-3xl font-bold mt-2">{sessions.length}</p>
              </div>
              <FiClock className="w-8 h-8 text-purple-500" />
            </div>
          </div>

          <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Energy</p>
                <p className="text-3xl font-bold mt-2">{totalEnergy.toFixed(1)} kWh</p>
              </div>
              <FiZap className="w-8 h-8 text-yellow-500" />
            </div>
          </div>
        </div>

        {/* Depot Dashboard (minimal skeleton) */}
        {depotMode && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Buses Ready</p>
                  <p className="text-3xl font-bold mt-2">{busesReady}/{totalBuses}</p>
                </div>
              </div>
            </div>
            <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Departures (24h)</p>
                  <p className="text-3xl font-bold mt-2">{departuresCount}</p>
                </div>
              </div>
            </div>
            <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Preconditioning</p>
                  <p className="text-3xl font-bold mt-2">{preconditioningCount} scheduled</p>
                </div>
              </div>
            </div>
            <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Depot Headroom</p>
                  <p className="text-3xl font-bold mt-2">{depotHeadroomKw != null ? `${depotHeadroomKw.toFixed(1)} kW` : '—'}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Trips (simple list and add) */}
        {depotMode && (
          <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
            <h2 className="text-lg font-semibold mb-4">Trips</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
              <input
                className={`${isDark ? 'bg-slate-700 text-white' : 'bg-gray-50'} p-2 rounded`}
                placeholder="Vehicle ID"
                value={newTrip.vehicleId}
                onChange={(e) => setNewTrip(prev => ({ ...prev, vehicleId: e.target.value }))}
              />
              <input
                className={`${isDark ? 'bg-slate-700 text-white' : 'bg-gray-50'} p-2 rounded`}
                placeholder="Depart At (YYYY-MM-DD HH:MM)"
                value={newTrip.departAt}
                onChange={(e) => setNewTrip(prev => ({ ...prev, departAt: e.target.value }))}
              />
              <input
                className={`${isDark ? 'bg-slate-700 text-white' : 'bg-gray-50'} p-2 rounded`}
                placeholder="Energy Target (kWh)"
                value={newTrip.energyTargetKwh}
                onChange={(e) => setNewTrip(prev => ({ ...prev, energyTargetKwh: e.target.value.replace(/[^0-9.]/g, '') }))}
              />
              <button
                onClick={async () => {
                  try {
                    const body = {
                      vehicleId: newTrip.vehicleId.trim(),
                      departAt: newTrip.departAt ? new Date(newTrip.departAt).toISOString() : '',
                      energyTargetKwh: newTrip.energyTargetKwh ? Number(newTrip.energyTargetKwh) : undefined
                    }
                    if (!body.vehicleId || !body.departAt) return
                    const res = await fetch(getApiUrl('/api/trips'), {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(body)
                    })
                    if (res.ok) {
                      setNewTrip({ vehicleId: '', departAt: '', energyTargetKwh: '' })
                      fetchTrips()
                    }
                  } catch (_) {}
                }}
                className={`rounded ${isDark ? 'bg-slate-600 text-white hover:bg-slate-500' : 'bg-blue-600 text-white hover:bg-blue-700'} px-3`}
              >Add Trip</button>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-slate-700">
                <thead>
                  <tr>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Vehicle</th>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Charger</th>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Depart At</th>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Energy Target</th>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Status</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-slate-700' : 'divide-gray-200'}`}>
                  {tripsLoading ? (
                    <tr><td className="px-4 py-3 text-sm" colSpan={5}>Loading…</td></tr>
                  ) : trips.length === 0 ? (
                    <tr><td className="px-4 py-3 text-sm" colSpan={5}>No trips</td></tr>
                  ) : (
                    trips.map(t => (
                      <tr key={t.id}>
                        <td className="px-4 py-2 text-sm font-medium">{t.vehicle_id}</td>
                        <td className="px-4 py-2 text-sm">{t.charger_id || '—'}</td>
                        <td className="px-4 py-2 text-sm">{new Date(t.depart_at).toLocaleString()}</td>
                        <td className="px-4 py-2 text-sm">{t.energy_target_kwh ?? '—'} kWh</td>
                        <td className="px-4 py-2 text-sm">{t.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {planResult && (
              <div className="mt-4 text-sm">
                {planResult.error ? (
                  <div className={isDark ? 'text-red-300' : 'text-red-600'}>Failed to plan assignments</div>
                ) : (
                  <div>
                    <div className={`mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Headroom: {planResult.headroomKw} kW</div>
                    <div className={`mb-1 font-medium`}>Suggestions:</div>
                    <ul className="list-disc ml-6 space-y-1">
                      {(planResult.suggestions || []).map((s, idx) => (
                        <li key={idx}>{s.busId} → {s.chargerId || '—'}: {s.limitKw} kW for {s.durationMins} mins</li>
                      ))}
                    </ul>
                    {planResult.suggestions && planResult.suggestions.length > 0 && (
                      <button
                        onClick={async () => {
                          try {
                            const res = await fetch(getApiUrl('/api/assignments/apply'), {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ suggestions: planResult.suggestions })
                            })
                            if (res.ok) {
                              const data = await res.json()
                              alert(`Applied ${data.applied} assignment(s)!`)
                              setPlanResult(null)
                              fetchTrips()
                            } else {
                              alert('Failed to apply assignments')
                            }
                          } catch (err) {
                            alert('Error applying assignments')
                          }
                        }}
                        className={`mt-3 rounded ${isDark ? 'bg-green-600 hover:bg-green-500' : 'bg-green-600 hover:bg-green-700'} text-white px-4 py-2`}
                      >
                        Apply Plan
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Depot Roster (skeleton) */}
        {depotMode && (
          <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
            <h2 className="text-lg font-semibold mb-2">Depot Roster</h2>
            <div className={`mb-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
              Suggested assignments are computed locally. Click Assign to apply.
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-slate-700">
                <thead>
                  <tr>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Bus</th>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Charger</th>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>SOC</th>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Ready By</th>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Preconditioning</th>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Status</th>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Suggested</th>
                    <th className={`px-4 py-2 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Assigned</th>
                    <th className={`px-4 py-2 text-right text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-slate-700' : 'divide-gray-200'}`}>
                  {depotRoster.map((b) => (
                    <tr key={b.busId} className={`${isDark ? 'hover:bg-slate-700' : 'hover:bg-gray-50'} transition-colors`}>
                      <td className="px-4 py-2 whitespace-nowrap text-sm font-medium">{b.busId}</td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm">{b.chargerId}</td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm">{b.soc}%</td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm">{b.readyBy.toLocaleString()}</td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm">{b.preconditioning}</td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          b.status === 'ready'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                        }`}>
                          {b.status}
                        </span>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm">{assignmentSuggestions[b.busId] || '—'}</td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm">{assignments[b.busId] || '—'}</td>
                      <td className="px-4 py-2 whitespace-nowrap text-sm text-right space-x-2">
                        <button
                          onClick={() => applyAssignment(b.busId, assignmentSuggestions[b.busId])}
                          className={`px-2 py-1 rounded ${isDark ? 'bg-slate-600 text-white hover:bg-slate-500' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
                          disabled={!assignmentSuggestions[b.busId]}
                        >Assign</button>
                        <button
                          onClick={() => clearAssignment(b.busId)}
                          className={`${isDark ? 'text-slate-300 hover:text-white' : 'text-gray-600 hover:text-gray-900'}`}
                        >Clear</button>
                        <button
                          onClick={() => togglePreconditioning(b.busId)}
                          className={`px-2 py-1 rounded ${isDark ? 'bg-slate-600 text-white hover:bg-slate-500' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}
                        >{b.preconditioning === 'scheduled' ? 'Cancel PC' : 'Start PC'}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {depotRoster.length === 0 && (
                <div className="text-center py-8 text-gray-500">No buses yet</div>
              )}
            </div>
          </div>
        )}

        {/* Departures (skeleton list for next 24h) */}
        {depotMode && (
          <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
            <h2 className="text-lg font-semibold mb-4">Departures (Next 24h)</h2>
            <div className="space-y-2">
              {depotDepartures.map((d) => (
                <div key={`${d.busId}-${d.departAt.toISOString()}`} className={`flex items-center justify-between p-3 rounded ${isDark ? 'bg-slate-700' : 'bg-gray-50'}`}>
                  <div className="flex items-center space-x-3">
                    <span className="text-sm font-medium">{d.busId}</span>
                    <span className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{d.route}</span>
                  </div>
                  <div className="text-sm">{d.departAt.toLocaleString()}</div>
                </div>
              ))}
              {depotDepartures.length === 0 && (
                <div className="text-center py-8 text-gray-500">No departures planned</div>
              )}
            </div>
          </div>
        )}

        {/* Map and Charge Points Row */}
        {displaySettings.showMap && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Map */}
            <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
              <h2 className="text-lg font-semibold mb-4">Charging Stations Map</h2>
              <div className="h-96 rounded-lg overflow-hidden">
                <MapContainer
                  center={editedSiteInfo.latitude && editedSiteInfo.longitude ? [editedSiteInfo.latitude, editedSiteInfo.longitude] : siteData.coordinates}
                  zoom={17}
                  className="h-full w-full"
                  zoomControl={false}
                  key={`${editedSiteInfo.latitude}-${editedSiteInfo.longitude}`}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <ZoomControl position="topright" />
                  
                  {/* Add markers for each connector */}
                  {siteData.connectors?.map((connector, idx) => {
                    // Use saved position or calculate default position
                    let lat, lng
                    if (connectorPositions[connector.id]) {
                      lat = connectorPositions[connector.id].lat
                      lng = connectorPositions[connector.id].lng
                    } else {
                      // Spread connectors around the site location
                      const offset = 0.0002
                      const angle = (idx / totalChargers) * 2 * Math.PI
                      const centerLat = editedSiteInfo.latitude || siteData.coordinates[0]
                      const centerLng = editedSiteInfo.longitude || siteData.coordinates[1]
                      lat = centerLat + Math.cos(angle) * offset
                      lng = centerLng + Math.sin(angle) * offset
                    }
                    
                    const icon = connector.status === 'Charging' ? chargingActiveIcon : 
                                 connector.status === 'Available' ? chargingIcon : unavailableIcon
                    
                    return (
                      <Marker 
                        key={connector.id} 
                        position={[lat, lng]} 
                        icon={icon}
                        draggable={!mapLocked}
                        eventHandlers={{
                          dragend: (e) => {
                            const newPos = e.target.getLatLng()
                            setConnectorPositions(prev => ({
                              ...prev,
                              [connector.id]: { lat: newPos.lat, lng: newPos.lng }
                            }))
                            console.log(`Connector ${connector.id} moved to:`, newPos)
                          }
                        }}
                      >
                        <Popup>
                          <div className="p-2">
                            <p className="font-semibold">{connector.id}</p>
                            <p className="text-sm">{connector.name}</p>
                            <p className="text-sm">Status: {connector.status}</p>
                            {connector.status === 'Charging' && (
                              <p className="text-sm font-semibold text-blue-600">
                                {parseFloat(connector.power).toFixed(1)} kW
                              </p>
                            )}
                            {!mapLocked && (
                              <p className="text-xs text-orange-500 mt-1">Drag to reposition</p>
                            )}
                          </div>
                        </Popup>
                      </Marker>
                    )
                  })}
                </MapContainer>
              </div>
            </div>

            {/* Charge Points List */}
            {displaySettings.showChargePoints && (
              <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
                <h2 className="text-lg font-semibold mb-4">Charge Points ({totalChargers})</h2>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {siteData.connectors?.map((connector) => (
                    <div
                      key={connector.id}
                      className={`p-4 rounded-lg border ${
                        isDark ? 'bg-slate-700 border-slate-600' : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={`w-3 h-3 rounded-full ${
                            connector.status === 'Charging' ? 'bg-blue-500 animate-pulse' :
                            connector.status === 'Available' ? 'bg-green-500' :
                            'bg-gray-400'
                          }`} />
                          <div>
                            <p className="font-semibold">{connector.id}</p>
                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                              {connector.name}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`text-sm font-semibold ${
                            connector.status === 'Charging' ? 'text-blue-500' :
                            connector.status === 'Available' ? 'text-green-500' :
                            'text-gray-500'
                          }`}>
                            {connector.status}
                          </p>
                          {connector.status === 'Charging' && (
                            <p className="text-lg font-bold text-blue-500">
                              {parseFloat(connector.power).toFixed(1)} kW
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Session Timeline */}
        {displaySettings.showTimeline && (
          <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
            <h2 className="text-lg font-semibold mb-4">Session Timeline (Last 24 Hours)</h2>
            <div className="overflow-x-auto">
              <div className="min-w-full">
                {/* Timeline header */}
                <div className="flex items-center space-x-2 mb-4">
                  <div className="w-32 text-sm font-semibold">Charger</div>
                  <div className="flex-1 flex justify-between text-xs text-gray-500">
                    {Array.from({ length: 25 }, (_, i) => (
                      <span key={i}>{String(i).padStart(2, '0')}</span>
                    ))}
                  </div>
                </div>
                
                {/* Timeline rows */}
                {siteData.connectors?.map((connector) => {
                  const chargerSessions = sessions.filter(s => s.chargerId === connector.chargerId)
                  
                  return (
                    <div key={connector.id} className="flex items-center space-x-2 mb-2">
                      <div className="w-32 text-sm font-medium truncate">{connector.id}</div>
                      <div className="flex-1 h-8 bg-gray-100 dark:bg-slate-700 rounded relative">
                        {/* Draw session blocks */}
                        {chargerSessions.map((session, idx) => {
                          const now = new Date()
                          const dayStart = new Date(now)
                          dayStart.setHours(0, 0, 0, 0)
                          const sessionStart = new Date(session.startTime)
                          const sessionEnd = session.endTime ? new Date(session.endTime) : now
                          
                          // Calculate position and width as percentage of 24 hours
                          const startPercent = Math.max(0, (sessionStart - dayStart) / (24 * 60 * 60 * 1000) * 100)
                          const duration = sessionEnd - sessionStart
                          const widthPercent = (duration / (24 * 60 * 60 * 1000)) * 100
                          
                          if (startPercent >= 100 || widthPercent <= 0) return null
                          
                          return (
                            <div
                              key={idx}
                              className={`absolute h-full ${
                                session.status === 'Active' ? 'bg-blue-500' : 'bg-green-500'
                              } rounded opacity-75 hover:opacity-100 transition-opacity cursor-pointer`}
                              style={{
                                left: `${Math.min(startPercent, 100)}%`,
                                width: `${Math.min(widthPercent, 100 - startPercent)}%`
                              }}
                              title={`${session.chargerId}: ${new Date(session.startTime).toLocaleTimeString()} - ${session.endTime ? new Date(session.endTime).toLocaleTimeString() : 'Ongoing'}`}
                            />
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* Historical Sessions Table */}
        {displaySettings.showSessions && (
          <div className={`${isDark ? 'bg-slate-800' : 'bg-white'} rounded-lg shadow p-6`}>
            <h2 className="text-lg font-semibold mb-4">Historical Charging Sessions ({sessions.length} total)</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-slate-700">
                <thead>
                  <tr>
                    <th className={`px-6 py-3 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                      Charger
                    </th>
                    <th className={`px-6 py-3 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                      Start Time
                    </th>
                    <th className={`px-6 py-3 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                      End Time
                    </th>
                    <th className={`px-6 py-3 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                      Duration
                    </th>
                    <th className={`px-6 py-3 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                      Energy
                    </th>
                    <th className={`px-6 py-3 text-left text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-slate-700' : 'divide-gray-200'}`}>
                  {sessions.slice(0, 20).map((session) => {
                    const start = new Date(session.startTime)
                    const end = session.endTime ? new Date(session.endTime) : new Date()
                    const duration = Math.floor((end - start) / 1000 / 60) // minutes
                    
                    return (
                      <tr
                        key={session.id}
                        className={`${isDark ? 'hover:bg-slate-700' : 'hover:bg-gray-50'} transition-colors cursor-pointer`}
                        onClick={() => {
                          setSelectedSessionId(session.id)
                          setIsModalOpen(true)
                        }}
                      >
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          {session.chargerId}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          {start.toLocaleString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          {session.endTime ? end.toLocaleString() : '—'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          {duration} min
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          {(parseFloat(session.meterStop || session.meterStart || session.currentMeterValue || 0)).toFixed(2)} kWh
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                            session.status === 'Active' 
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                              : session.status === 'Completed'
                              ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                              : 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                          }`}>
                            {session.status}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {sessions.length === 0 && (
                <div className="text-center py-12 text-gray-500">
                  <p>No charging sessions yet</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* Session Detail Modal */}
      <SessionDetailModal
        sessionId={selectedSessionId}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setSelectedSessionId(null)
        }}
      />
    </div>
  )
}
