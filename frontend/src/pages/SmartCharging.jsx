import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer, Area, AreaChart, BarChart, Bar } from 'recharts'
import { FiEdit3, FiSearch, FiZoomIn, FiZoomOut, FiMaximize2, FiMapPin, FiClock, FiBattery, FiZap, FiUsers, FiSettings, FiTrendingUp, FiAlertCircle, FiCheckCircle, FiXCircle, FiPlus, FiTarget, FiDollarSign, FiSend, FiList, FiMonitor, FiActivity, FiTruck, FiThermometer, FiWind, FiSun, FiMoon, FiPlay, FiPause, FiSquare, FiTrash2, FiDownload } from 'react-icons/fi'
import { useTheme } from '../App'
import { useUser } from '../contexts/UserContext'
import SettingsButton from '../components/SettingsButton'
import ChargingTimeline from '../components/ChargingTimeline'
import PowerPriceChart from '../components/PowerPriceChart'
import { ChargingPlanner, generateSampleVehiclePlans, generateSamplePriceSteps } from '../utils/chargingPlanner'
import { getApiUrl } from '../utils/api'

export default function SmartCharging() {
  const [currentTime, setCurrentTime] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [chargingData, setChargingData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showOptimization, setShowOptimization] = useState(false)
  const [optimizationResults, setOptimizationResults] = useState(null)
  
  // VDV 463 - Charging Management System Interface
  const [chargingRequests, setChargingRequests] = useState([])
  const [processControl, setProcessControl] = useState({
    activeSessions: 0,
    queuedRequests: 0,
    systemStatus: 'operational'
  })
  const [showVDV463Modal, setShowVDV463Modal] = useState(false)
  
  // Vehicles Management (merged from Vehicles tab)
  const [vehicles, setVehicles] = useState([])
  const [selectedVehicle, setSelectedVehicle] = useState(null)
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [sortBy, setSortBy] = useState('name')
  const [sortOrder, setSortOrder] = useState('asc')
  const [selectedVehicles, setSelectedVehicles] = useState([])
  const [showBulkActions, setShowBulkActions] = useState(false)
  
  // VDV 261 - Preconditioning state management
  const [preconditioningModal, setPreconditioningModal] = useState(false)
  const [preconditioningSettings, setPreconditioningSettings] = useState({
    targetTemperature: 22,
    heatingEnabled: false,
    coolingEnabled: false,
    ventilationEnabled: true,
    startTime: null,
    duration: 30, // minutes
    priority: 'normal' // low, normal, high
  })
  const [preconditioningStatus, setPreconditioningStatus] = useState({})
  
  // Drag and drop state
  const [draggedVehicle, setDraggedVehicle] = useState(null)
  const [dragOverTime, setDragOverTime] = useState(null)
  const { isDark } = useTheme()
  const { hasPermission } = useUser()
  
  // Smart Charging settings
  const [settings, setSettings] = useState({
    autoOptimize: true,
    optimizationInterval: 15,
    showPriceForecast: true,
    enableLoadBalancing: true,
    enableNotifications: true
  })

  // Power & Planning state
  const [activeTab, setActiveTab] = useState('overview') // 'overview', 'planning', 'conflicts', 'optimize', 'rules'
  const [vehiclePlans, setVehiclePlans] = useState([])
  const [siteConstraints, setSiteConstraints] = useState({
    maxPower: 3800, // kW
    maxCurrent: 6100, // A
    timeVaryingCapacity: false
  })
  const [priceSteps, setPriceSteps] = useState([])
  const [currentPlan, setCurrentPlan] = useState(null)
  const [conflicts, setConflicts] = useState([])
  const [pinnedVehicles, setPinnedVehicles] = useState(new Set())
  
  // Enhanced planning state
  const [timeZoom, setTimeZoom] = useState('24h') // '6h', '12h', '24h', '48h'
  const [filterDeparture, setFilterDeparture] = useState('all') // 'all', 'morning', 'afternoon', 'evening'
  const [filterPriority, setFilterPriority] = useState('all') // 'all', 'high', 'normal', 'low'
  const [filterBehindPlan, setFilterBehindPlan] = useState(false)
  const [showFullScreen, setShowFullScreen] = useState(false)
  const [searchFilter, setSearchFilter] = useState('')
  const [autoReplan, setAutoReplan] = useState(true)
  const [showKeyboardShortcuts, setShowKeyboardShortcuts] = useState(false)
  
  // Power & Planning specific state
  const [isPlanning, setIsPlanning] = useState(false)
  const [optimizationResult, setOptimizationResult] = useState(null)
  const [selectedVehicleForPlanning, setSelectedVehicleForPlanning] = useState(null)

  // Sample vehicle data matching the image
  const sampleVehicles = [
    {
      id: '6112',
      type: 'Electric Bus',
      model: 'BYD K9',
      capacity: 80,
      currentSOC: 22,
      targetSOC: 90,
      status: 'charging',
      chargingPower: 58,
      estimatedCompletion: '05:45',
      batteryCapacity: 324,
      efficiency: 1.2,
      chargingSessions: [
        { start: '10:00', end: '12:30', power: 58, soc: 22 }
      ]
    },
    {
      id: '6113',
      type: 'Electric Bus',
      model: 'Proterra ZX5',
      capacity: 75,
      currentSOC: 36,
      targetSOC: 85,
      status: 'charging',
      chargingPower: 117,
      estimatedCompletion: '06:15',
      batteryCapacity: 440,
      efficiency: 1.1,
      chargingSessions: [
        { start: '11:15', end: '13:00', power: 117, soc: 36 }
      ]
    },
    {
      id: '6114',
      type: 'Electric Bus',
      model: 'New Flyer XE40',
      capacity: 85,
      currentSOC: 49,
      targetSOC: 95,
      status: 'charging',
      chargingPower: 97,
      estimatedCompletion: '06:20',
      batteryCapacity: 300,
      efficiency: 1.3,
      chargingSessions: [
        { start: '09:30', end: '14:00', power: 97, soc: 49 }
      ]
    },
    {
      id: '6115',
      type: 'Electric Bus',
      model: 'BYD K9',
      capacity: 80,
      currentSOC: 15,
      targetSOC: 90,
      status: 'charging',
      chargingPower: 200,
      estimatedCompletion: '06:15',
      batteryCapacity: 324,
      efficiency: 1.2,
      chargingSessions: [
        { start: '12:00', end: '15:30', power: 200, soc: 15 }
      ]
    },
    {
      id: '6116',
      type: 'Electric Bus',
      model: 'Proterra ZX5',
      capacity: 75,
      currentSOC: 100,
      targetSOC: 100,
      status: 'ready',
      chargingPower: 0,
      estimatedCompletion: 'Ready',
      batteryCapacity: 440,
      efficiency: 1.1,
      chargingSessions: []
    },
    {
      id: '6117',
      type: 'Electric Bus',
      model: 'New Flyer XE40',
      capacity: 85,
      currentSOC: 78,
      targetSOC: 95,
      status: 'charging',
      chargingPower: 85,
      estimatedCompletion: '06:45',
      batteryCapacity: 300,
      efficiency: 1.3,
      chargingSessions: [
        { start: '11:45', end: '13:30', power: 85, soc: 78 }
      ]
    },
    {
      id: '6118',
      type: 'Electric Bus',
      model: 'BYD K9',
      capacity: 80,
      currentSOC: 92,
      targetSOC: 95,
      status: 'charging',
      chargingPower: 45,
      estimatedCompletion: '06:20',
      batteryCapacity: 324,
      efficiency: 1.2,
      chargingSessions: [
        { start: '10:30', end: '14:15', power: 45, soc: 92 }
      ]
    },
    {
      id: '6119',
      type: 'Electric Bus',
      model: 'Proterra ZX5',
      capacity: 75,
      currentSOC: 65,
      targetSOC: 85,
      status: 'charging',
      chargingPower: 120,
      estimatedCompletion: '06:30',
      batteryCapacity: 440,
      efficiency: 1.1,
      chargingSessions: [
        { start: '12:15', end: '14:45', power: 120, soc: 65 }
      ]
    },
    {
      id: '6120',
      type: 'Electric Bus',
      model: 'New Flyer XE40',
      capacity: 85,
      currentSOC: 30,
      targetSOC: 95,
      status: 'charging',
      chargingPower: 150,
      estimatedCompletion: '06:00',
      batteryCapacity: 300,
      efficiency: 1.3,
      chargingSessions: [
        { start: '11:00', end: '15:00', power: 150, soc: 30 }
      ]
    },
    {
      id: 'TP 8',
      type: 'Electric Bus',
      model: 'BYD K9',
      capacity: 80,
      currentSOC: 85,
      targetSOC: 90,
      status: 'charging',
      chargingPower: 75,
      estimatedCompletion: '06:10',
      batteryCapacity: 324,
      efficiency: 1.2,
      chargingSessions: [
        { start: '10:45', end: '13:15', power: 75, soc: 85 }
      ]
    }
  ]

  // Generate power consumption and Nordpool price data
  const generatePowerConsumptionData = () => {
    const data = []
    const now = new Date()
    const currentHour = now.getHours()
    
    // Generate data for 48 hours (2 days)
    for (let i = 47; i >= 0; i--) {
      const hour = new Date(now.getTime() - i * 60 * 60 * 1000)
      const hourOfDay = hour.getHours()
      
      // Calculate actual power consumption based on vehicle charging
      let actualPower = 0
      vehicles.forEach(vehicle => {
        if (vehicle.status === 'charging') {
          // Simulate realistic charging patterns
          if (hourOfDay >= 6 && hourOfDay <= 8) {
            actualPower += vehicle.chargingPower * 0.8 // Morning rush
          } else if (hourOfDay >= 22 || hourOfDay <= 5) {
            actualPower += vehicle.chargingPower * 1.2 // Night charging
          } else {
            actualPower += vehicle.chargingPower * 0.6 // Daytime
          }
        }
      })
      
      // Generate planned power (slightly different from actual)
      const plannedPower = actualPower * (0.9 + Math.random() * 0.2)
      
      // Generate Nordpool price (higher during peak hours)
      let price = 0.1 + Math.random() * 0.3 // Base price 0.1-0.4 EUR/kWh
      if (hourOfDay >= 7 && hourOfDay <= 9) price *= 1.5 // Morning peak
      if (hourOfDay >= 17 && hourOfDay <= 19) price *= 1.8 // Evening peak
      
      data.push({
        time: hour.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        hour: hourOfDay,
        actual: Math.round(actualPower),
        plan: Math.round(plannedPower),
        price: Math.round(price * 100) / 100
      })
    }
    return data
  }

  const powerConsumptionData = generatePowerConsumptionData()

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    // Simulate data loading
    setTimeout(() => {
      // Load vehicles data
      setVehicles(sampleVehicles)
      
      setChargingData({
        totalVehicles: sampleVehicles.length,
        chargingVehicles: sampleVehicles.filter(v => v.status === 'charging').length,
        readyVehicles: sampleVehicles.filter(v => v.status === 'ready').length,
        totalPower: sampleVehicles.reduce((sum, v) => sum + v.chargingPower, 0),
        currentPower: sampleVehicles.filter(v => v.status === 'charging').reduce((sum, v) => sum + v.chargingPower, 0)
      })
      
      // VDV 463 - Load charging requests
      fetchChargingRequests()
      
      setLoading(false)
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  // Power & Planning initialization
  useEffect(() => {
    const initializePowerPlanningData = () => {
      try {
        // Generate sample data
        const sampleVehicles = generateSampleVehiclePlans()
        const samplePrices = generateSamplePriceSteps()
        
        setVehiclePlans(sampleVehicles)
        setPriceSteps(samplePrices)
        
        // Run initial planning
        runPlanning()
      } catch (error) {
        console.error('Error initializing Power & Planning data:', error)
        // Set empty data as fallback
        setVehiclePlans([])
        setPriceSteps([])
      }
    }

    initializePowerPlanningData()
  }, [])

  // Helper function to convert time to percentage position
  const timeToPercentage = (timeStr) => {
    const [hours, minutes] = timeStr.split(':').map(Number)
    return ((hours * 60 + minutes) / (24 * 60)) * 100
  }

  // Helper function to get current time percentage
  const getCurrentTimePercentage = () => {
    const now = new Date()
    const hours = now.getHours()
    const minutes = now.getMinutes()
    return ((hours * 60 + minutes) / (24 * 60)) * 100
  }

  // Power & Planning function
  const runPlanning = useCallback(() => {
    setIsPlanning(true)
    
    try {
      // Only run planning if we have data
      if (vehiclePlans.length === 0 || priceSteps.length === 0) {
        console.log('Skipping planning - no data available')
        return
      }

      const planner = new ChargingPlanner({
        vehicles: vehiclePlans,
        siteConstraints,
        priceSteps,
        currentTime,
        timeHorizon: 24,
        timeStep: 5
      })
      
      const result = planner.plan()
      
      setVehiclePlans(result.vehiclePlans)
      setConflicts(result.conflicts)
      
      // Calculate optimization result
      const totalCost = result.totalCost
      const peakPower = result.peakPower
      const utilization = result.utilization
      
      setOptimizationResult({
        id: Date.now().toString(),
        timestamp: new Date(),
        originalCost: totalCost,
        optimizedCost: totalCost,
        savings: 0,
        peakReduction: 0,
        recommendations: [],
        isApplied: true
      })
      
    } catch (error) {
      console.error('Planning error:', error)
      // Set empty results as fallback
      setConflicts([])
      setOptimizationResult(null)
    } finally {
      setIsPlanning(false)
    }
  }, [vehiclePlans, siteConstraints, priceSteps, currentTime])

  // Smart Charging settings configuration
  const smartChargingSettings = [
    {
      label: 'Auto Optimize',
      description: 'Automatically optimize charging schedules',
      type: 'toggle',
      value: settings.autoOptimize,
      onChange: (value) => setSettings(prev => ({ ...prev, autoOptimize: value }))
    },
    {
      label: 'Optimization Interval',
      description: 'How often to run optimization (minutes)',
      type: 'select',
      value: settings.optimizationInterval,
      onChange: (value) => setSettings(prev => ({ ...prev, optimizationInterval: parseInt(value) })),
      options: [
        { value: 5, label: '5 minutes' },
        { value: 15, label: '15 minutes' },
        { value: 30, label: '30 minutes' },
        { value: 60, label: '1 hour' }
      ]
    },
    {
      label: 'Show Price Forecast',
      description: 'Display electricity price forecasts',
      type: 'toggle',
      value: settings.showPriceForecast,
      onChange: (value) => setSettings(prev => ({ ...prev, showPriceForecast: value }))
    },
    {
      label: 'Enable Load Balancing',
      description: 'Automatically balance load across connectors',
      type: 'toggle',
      value: settings.enableLoadBalancing,
      onChange: (value) => setSettings(prev => ({ ...prev, enableLoadBalancing: value }))
    },
    {
      label: 'Enable Notifications',
      description: 'Show optimization alerts and recommendations',
      type: 'toggle',
      value: settings.enableNotifications,
      onChange: (value) => setSettings(prev => ({ ...prev, enableNotifications: value }))
    }
  ]

  // Bulk operations for vehicles
  const handleVehicleSelection = (vehicleId, isSelected) => {
    if (isSelected) {
      setSelectedVehicles(prev => [...prev, vehicleId])
    } else {
      setSelectedVehicles(prev => prev.filter(id => id !== vehicleId))
    }
  }

  const handleSelectAll = () => {
    if (selectedVehicles.length === filteredVehicles.length) {
      setSelectedVehicles([])
    } else {
      setSelectedVehicles(filteredVehicles.map(v => v.id))
    }
  }

  const handleBulkStatusUpdate = (newStatus) => {
    setVehicles(prev => prev.map(vehicle => 
      selectedVehicles.includes(vehicle.id) 
        ? { ...vehicle, status: newStatus }
        : vehicle
    ))
    setSelectedVehicles([])
    setShowBulkActions(false)
  }


  // VDV 463 - Charging Management System Functions
  const fetchChargingRequests = async () => {
    try {
      const response = await fetch(getApiUrl('/api/vdv463/charging-requests'))
      if (response.ok) {
        const data = await response.json()
        setChargingRequests(data.requests || [])
        setProcessControl(prev => ({
          ...prev,
          queuedRequests: data.requests?.length || 0
        }))
        console.log('VDV 463: Fetched charging requests:', data.requests?.length || 0)
      } else {
        throw new Error('Failed to fetch charging requests')
      }
    } catch (error) {
      console.error('VDV 463: Error fetching charging requests:', error)
      // Demo data fallback
      const demoRequests = [
        {
          id: 'REQ001',
          vehicleId: '6112',
          priority: 'high',
          requestedPower: 150,
          estimatedDuration: 45,
          status: 'pending',
          timestamp: new Date().toISOString()
        },
        {
          id: 'REQ002',
          vehicleId: '6113',
          priority: 'normal',
          requestedPower: 100,
          estimatedDuration: 60,
          status: 'queued',
          timestamp: new Date(Date.now() - 300000).toISOString()
        }
      ]
      setChargingRequests(demoRequests)
      setProcessControl(prev => ({
        ...prev,
        queuedRequests: demoRequests.length
      }))
    }
  }

  const processChargingRequest = async (requestId, action) => {
    try {
      const response = await fetch(getApiUrl('/api/vdv463/charging-requests/process'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, action })
      })
      
      if (response.ok) {
        const result = await response.json()
        setChargingRequests(prev => prev.map(req => 
          req.id === requestId ? { ...req, status: action, ...result } : req
        ))
        console.log('VDV 463: Processed charging request:', requestId, action)
      }
    } catch (error) {
      console.error('VDV 463: Error processing charging request:', error)
      // Demo mode fallback
      setChargingRequests(prev => prev.map(req => 
        req.id === requestId ? { ...req, status: action } : req
      ))
    }
  }

  const getRequestStatusColor = (status) => {
    if (isDark) {
      switch (status) {
        case 'pending': return 'bg-yellow-900/50 text-yellow-300'
        case 'queued': return 'bg-blue-900/50 text-blue-300'
        case 'active': return 'bg-green-900/50 text-green-300'
        case 'completed': return 'bg-gray-800 text-gray-300'
        case 'rejected': return 'bg-red-900/50 text-red-300'
        default: return 'bg-gray-800 text-gray-300'
      }
    } else {
      switch (status) {
        case 'pending': return 'bg-yellow-100 text-yellow-800'
        case 'queued': return 'bg-blue-100 text-blue-800'
        case 'active': return 'bg-green-100 text-green-800'
        case 'completed': return 'bg-gray-100 text-gray-800'
        case 'rejected': return 'bg-red-100 text-red-800'
        default: return 'bg-gray-100 text-gray-800'
      }
    }
  }

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high': return 'text-red-600'
      case 'normal': return 'text-yellow-600'
      case 'low': return 'text-green-600'
      default: return 'text-gray-600'
    }
  }

  // VDV 261 - Preconditioning control functions
  const startPreconditioning = async (vehicleId) => {
    try {
      const response = await fetch(getApiUrl('/api/vdv261/preconditioning/start'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicleId,
          settings: preconditioningSettings
        })
      })
      
      if (response.ok) {
        const result = await response.json()
        setPreconditioningStatus(prev => ({
          ...prev,
          [vehicleId]: {
            status: 'active',
            startTime: new Date(),
            settings: preconditioningSettings,
            ...result
          }
        }))
        console.log('VDV 261: Preconditioning started for vehicle', vehicleId)
      } else {
        throw new Error('Failed to start preconditioning')
      }
    } catch (error) {
      console.error('VDV 261: Error starting preconditioning:', error)
      // Fallback to demo mode
      setPreconditioningStatus(prev => ({
        ...prev,
        [vehicleId]: {
          status: 'active',
          startTime: new Date(),
          settings: preconditioningSettings,
          demoMode: true
        }
      }))
    }
  }

  const stopPreconditioning = async (vehicleId) => {
    try {
      const response = await fetch(getApiUrl('/api/vdv261/preconditioning/stop'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vehicleId })
      })
      
      if (response.ok) {
        setPreconditioningStatus(prev => ({
          ...prev,
          [vehicleId]: { status: 'stopped', stopTime: new Date() }
        }))
        console.log('VDV 261: Preconditioning stopped for vehicle', vehicleId)
      }
    } catch (error) {
      console.error('VDV 261: Error stopping preconditioning:', error)
      setPreconditioningStatus(prev => ({
        ...prev,
        [vehicleId]: { status: 'stopped', stopTime: new Date() }
      }))
    }
  }

  const getPreconditioningStatus = (vehicleId) => {
    return preconditioningStatus[vehicleId] || { status: 'inactive' }
  }

  const getPreconditioningStatusColor = (status) => {
    if (isDark) {
      switch (status) {
        case 'active': return 'bg-green-900/50 text-green-300'
        case 'stopped': return 'bg-yellow-900/50 text-yellow-300'
        case 'error': return 'bg-red-900/50 text-red-300'
        default: return 'bg-gray-800 text-gray-300'
      }
    } else {
      switch (status) {
        case 'active': return 'bg-green-100 text-green-800'
        case 'stopped': return 'bg-yellow-100 text-yellow-800'
        case 'error': return 'bg-red-100 text-red-800'
        default: return 'bg-gray-100 text-gray-800'
      }
    }
  }

  // Vehicle management functions
  const filteredVehicles = vehicles
    .filter(vehicle => {
      const matchesSearch = vehicle.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           vehicle.model?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           vehicle.type.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesFilter = filterStatus === 'all' || vehicle.status === filterStatus
      return matchesSearch && matchesFilter
    })
    .sort((a, b) => {
      let aValue = a[sortBy]
      let bValue = b[sortBy]
      
      if (typeof aValue === 'string') {
        aValue = aValue.toLowerCase()
        bValue = bValue.toLowerCase()
      }
      
      if (sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1
      } else {
        return aValue < bValue ? 1 : -1
      }
    })

  const getVehicleStatusColor = (status) => {
    if (isDark) {
      switch (status) {
        case 'ready': return 'bg-green-900/50 text-green-300'
        case 'charging': return 'bg-blue-900/50 text-blue-300'
        case 'maintenance': return 'bg-yellow-900/50 text-yellow-300'
        case 'offline': return 'bg-red-900/50 text-red-300'
        default: return 'bg-gray-800 text-gray-300'
      }
    } else {
      switch (status) {
        case 'ready': return 'bg-green-100 text-green-800'
        case 'charging': return 'bg-blue-100 text-blue-800'
        case 'maintenance': return 'bg-yellow-100 text-yellow-800'
        case 'offline': return 'bg-red-100 text-red-800'
        default: return 'bg-gray-100 text-gray-800'
      }
    }
  }

  // Drag and drop functions
  const handleDragStart = (e, vehicle) => {
    setDraggedVehicle(vehicle)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e, timeSlot) => {
    e.preventDefault()
    setDragOverTime(timeSlot)
  }

  const handleDrop = (e, timeSlot) => {
    e.preventDefault()
    if (draggedVehicle && timeSlot) {
      // Update vehicle schedule
      setVehicles(prev => prev.map(v => 
        v.id === draggedVehicle.id 
          ? { ...v, scheduledTime: timeSlot }
          : v
      ))
      console.log(`Moved vehicle ${draggedVehicle.id} to time slot ${timeSlot}`)
    }
    setDraggedVehicle(null)
    setDragOverTime(null)
  }

  const handleVehicleClick = (vehicle) => {
    setSelectedVehicle(vehicle)
    setIsVehicleModalOpen(true)
  }

  // Charging schedule optimization
  const optimizeChargingSchedule = () => {
    const optimization = {
      currentCost: 0,
      optimizedCost: 0,
      savings: 0,
      recommendations: [
        {
          vehicle: '6112',
          current: '10:00-12:30',
          optimized: '22:00-00:30',
          savings: '€12.50',
          reason: 'Lower electricity rates during night hours'
        },
        {
          vehicle: '6113',
          current: '11:15-13:00',
          optimized: '23:00-01:45',
          savings: '€18.75',
          reason: 'Peak demand avoidance'
        },
        {
          vehicle: '6114',
          current: '09:30-14:00',
          optimized: '20:00-01:30',
          savings: '€25.00',
          reason: 'Grid load balancing'
        }
      ],
      totalSavings: '€56.25',
      co2Reduction: '12.5 kg',
      gridStability: '+15%'
    }
    
    setOptimizationResults(optimization)
    setShowOptimization(true)
  }

  // Helper functions for Power & Price Chart
  const generatePowerPriceData = () => {
    const data = []
    const totalHours = timeZoom === '6h' ? 6 : timeZoom === '12h' ? 12 : timeZoom === '24h' ? 24 : 48
    
    for (let i = 0; i < totalHours; i++) {
      const hour = i
      const time = `${hour.toString().padStart(2, '0')}:00`
      
      // Calculate actual power based on vehicle charging
      let actualPower = 0
      let plannedPower = 0
      
      vehiclePlans.forEach(plan => {
        // Actual charging (past)
        plan.actualCharging.forEach(session => {
          const startHour = parseInt(session.start.split(':')[0])
          const endHour = parseInt(session.end.split(':')[0])
          if (hour >= startHour && hour <= endHour) {
            actualPower += session.power
          }
        })
        
        // Planned charging (future)
        plan.plannedCharging.forEach(session => {
          const startHour = parseInt(session.start.split(':')[0])
          const endHour = parseInt(session.end.split(':')[0])
          if (hour >= startHour && hour <= endHour) {
            plannedPower += session.power
          }
        })
      })
      
      data.push({
        time,
        hour,
        actualPower: Math.min(actualPower, siteConstraints.maxPower),
        plannedPower: Math.min(plannedPower, siteConstraints.maxPower)
      })
    }
    
    return data
  }

  const generatePriceSteps = () => {
    const steps = []
    const totalHours = timeZoom === '6h' ? 6 : timeZoom === '12h' ? 12 : timeZoom === '24h' ? 24 : 48
    
    for (let i = 0; i < totalHours; i++) {
      const hour = i
      let price = 0.08 + Math.random() * 0.2 // Base price 0.08-0.28 EUR/kWh
      
      // Higher prices during peak hours
      if (hour >= 7 && hour <= 9) price *= 1.5 // Morning peak
      if (hour >= 17 && hour <= 19) price *= 1.8 // Evening peak
      if (hour >= 22 || hour <= 5) price *= 0.7 // Night discount
      
      steps.push({
        hour,
        price: Math.round(price * 100) / 100
      })
    }
    
    return steps
  }

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyboardShortcuts = (e) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case 'e':
            e.preventDefault()
            // Toggle edit mode
            break
          case 'r':
            e.preventDefault()
            // Run optimization
            break
          case 'f':
            e.preventDefault()
            setShowFullScreen(!showFullScreen)
            break
          case 'k':
            e.preventDefault()
            setShowKeyboardShortcuts(!showKeyboardShortcuts)
            break
          case 'a':
            e.preventDefault()
            // Auto-replan
            break
        }
      }
      
      if (e.key === 'Escape') {
        setShowFullScreen(false)
        setShowKeyboardShortcuts(false)
      }
    }

    document.addEventListener('keydown', handleKeyboardShortcuts)
    return () => document.removeEventListener('keydown', handleKeyboardShortcuts)
  }, [showFullScreen, showKeyboardShortcuts])

  // Initialize vehicle plans data
  useEffect(() => {
    const initializeVehiclePlans = () => {
      const plans = vehicles.map(vehicle => {
        // Generate realistic charging sessions based on vehicle data
        const currentHour = new Date().getHours()
        const currentMinute = new Date().getMinutes()
        const now = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`
        
        // Past charging sessions (actual)
        const actualCharging = []
        if (vehicle.status === 'charging') {
          actualCharging.push({
            start: '22:00',
            end: now,
            power: vehicle.chargingPower,
            soc: vehicle.currentSOC,
            type: 'actual'
          })
        }
        
        // Future planned charging sessions
        const plannedCharging = []
        if (vehicle.currentSOC < vehicle.targetSOC) {
          const remainingSOC = vehicle.targetSOC - vehicle.currentSOC
          const chargingTime = Math.ceil((remainingSOC * vehicle.batteryCapacity) / (vehicle.chargingPower * 0.9)) // 90% efficiency
          const startTime = '02:00'
          const endTime = `${Math.floor(2 + chargingTime / 60).toString().padStart(2, '0')}:${((chargingTime % 60)).toString().padStart(2, '0')}`
          
          plannedCharging.push({
            start: startTime,
            end: endTime,
            power: vehicle.chargingPower,
            soc: vehicle.targetSOC,
            type: 'planned'
          })
        }
        
        return {
          id: vehicle.id,
          type: vehicle.type,
          model: vehicle.model,
          currentSOC: vehicle.currentSOC,
          targetSOC: vehicle.targetSOC,
          batteryCapacity: vehicle.batteryCapacity,
          maxChargeRate: vehicle.chargingPower,
          arrivalTime: '22:00',
          departureTime: vehicle.departureTime || '06:00',
          priority: vehicle.priority || 'normal',
          status: vehicle.status,
          actualCharging,
          plannedCharging,
          constraints: [
            { type: 'departure', time: vehicle.departureTime || '06:00', soc: vehicle.targetSOC || 90, label: 'Departure' },
            { type: 'minimum', time: '00:00', soc: 20, label: 'Min SOC' }
          ],
          isBehindPlan: Math.random() > 0.7, // 30% chance of being behind plan
          estimatedCompletion: vehicle.estimatedCompletion
        }
      })
      setVehiclePlans(plans)
    }

    if (vehicles.length > 0) {
      initializeVehiclePlans()
    }
  }, [vehicles])

  // Render Conflicts View

  // Render Conflicts View
  const renderConflictsView = () => {
    // Real-time conflict detection
    const detectConflicts = () => {
      const conflicts = []
      
      // Check for capacity conflicts
      const hourlyPower = {}
      vehiclePlans.forEach(plan => {
        plan.plannedCharging.forEach(session => {
          const startHour = parseInt(session.start.split(':')[0])
          const endHour = parseInt(session.end.split(':')[0])
          for (let hour = startHour; hour <= endHour; hour++) {
            if (!hourlyPower[hour]) hourlyPower[hour] = 0
            hourlyPower[hour] += session.power
          }
        })
      })
      
      Object.entries(hourlyPower).forEach(([hour, power]) => {
        if (power > siteConstraints.maxPower) {
          const affectedVehicles = vehiclePlans
            .filter(plan => plan.plannedCharging.some(session => {
              const startHour = parseInt(session.start.split(':')[0])
              const endHour = parseInt(session.end.split(':')[0])
              return hour >= startHour && hour <= endHour
            }))
            .map(plan => plan.id)
          
          conflicts.push({
            id: `capacity-${hour}`,
            type: 'capacity',
            severity: 'high',
            title: 'Site capacity exceeded',
            description: `Planned charging exceeds site limit of ${siteConstraints.maxPower} kW at ${hour}:00`,
            affectedVehicles,
            time: `${hour}:00`,
            impact: 'Site overload risk',
            power: power,
            limit: siteConstraints.maxPower
          })
        }
      })
      
      // Check for schedule conflicts (vehicles behind plan)
      vehiclePlans.forEach(plan => {
        if (plan.isBehindPlan) {
          const currentSOC = plan.currentSOC
          const targetSOC = plan.targetSOC
          const departureTime = plan.departureTime
          const currentTime = new Date()
          const departureHour = parseInt(departureTime.split(':')[0])
          const currentHour = currentTime.getHours()
          const hoursUntilDeparture = departureHour > currentHour ? departureHour - currentHour : (24 - currentHour) + departureHour
          
          const socNeeded = targetSOC - currentSOC
          const estimatedChargingTime = (socNeeded * plan.batteryCapacity) / (plan.maxChargeRate * 0.9)
          
          if (estimatedChargingTime > hoursUntilDeparture) {
            conflicts.push({
              id: `schedule-${plan.id}`,
              type: 'schedule',
              severity: 'medium',
              title: 'Vehicle behind schedule',
              description: `Bus ${plan.id} likely to miss ${targetSOC}% SOC target by ${departureTime}`,
              affectedVehicles: [plan.id],
              time: departureTime,
              impact: 'Departure delay risk',
              currentSOC,
              targetSOC,
              hoursUntilDeparture
            })
          }
        }
      })
      
      // Check for resource conflicts (simplified - multiple vehicles on same charger)
      const chargerAssignments = {}
      vehiclePlans.forEach(plan => {
        plan.plannedCharging.forEach(session => {
          const startHour = parseInt(session.start.split(':')[0])
          const endHour = parseInt(session.end.split(':')[0])
          for (let hour = startHour; hour <= endHour; hour++) {
            if (!chargerAssignments[hour]) chargerAssignments[hour] = []
            chargerAssignments[hour].push(plan.id)
          }
        })
      })
      
      Object.entries(chargerAssignments).forEach(([hour, vehicles]) => {
        if (vehicles.length > 8) { // Assuming 8 chargers available
          conflicts.push({
            id: `resource-${hour}`,
            type: 'resource',
            severity: 'low',
            title: 'Charger conflict',
            description: `${vehicles.length} vehicles assigned to chargers at ${hour}:00 (max 8)`,
            affectedVehicles: vehicles,
            time: `${hour}:00`,
            impact: 'Charging delay',
            vehicleCount: vehicles.length,
            maxChargers: 8
          })
        }
      })
      
      return conflicts
    }
    
    const conflicts = detectConflicts()

    return (
      <div className={`rounded-lg border transition-colors ${
        isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className={`text-lg font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Conflicts & Issues</h2>
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Detected conflicts and optimization issues</p>
            </div>
            <div className="flex items-center space-x-2">
              <div className={`px-3 py-1 rounded-md ${
                isDark ? 'bg-red-900/30 border border-red-500' : 'bg-red-50 border border-red-200'
              }`}>
                <span className={`text-sm font-medium ${
                  isDark ? 'text-red-400' : 'text-red-700'
                }`}>
                  {conflicts.filter(c => c.severity === 'high').length} High Priority
                </span>
              </div>
              <button className={`px-3 py-2 rounded-md transition-colors ${
                isDark ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}>
                <FiSettings className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {conflicts.length === 0 ? (
              <div className={`text-center py-8 transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-500'
              }`}>
                <FiCheckCircle className="w-12 h-12 mx-auto mb-4 text-green-500" />
                <h3 className="text-lg font-medium mb-2">No Conflicts Detected</h3>
                <p className="text-sm">All vehicles are on track and within capacity limits.</p>
              </div>
            ) : (
              conflicts.map((conflict) => {
              const severityColors = {
                high: isDark ? 'border-red-500 bg-red-900/20' : 'border-red-300 bg-red-50',
                medium: isDark ? 'border-yellow-500 bg-yellow-900/20' : 'border-yellow-300 bg-yellow-50',
                low: isDark ? 'border-blue-500 bg-blue-900/20' : 'border-blue-300 bg-blue-50'
              }

              return (
                <div
                  key={conflict.id}
                  className={`p-4 rounded-lg border transition-colors ${severityColors[conflict.severity]}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <h3 className={`text-sm font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{conflict.title}</h3>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          conflict.severity === 'high' 
                            ? (isDark ? 'bg-red-600 text-white' : 'bg-red-100 text-red-800')
                            : conflict.severity === 'medium'
                            ? (isDark ? 'bg-yellow-600 text-white' : 'bg-yellow-100 text-yellow-800')
                            : (isDark ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-800')
                        }`}>
                          {conflict.severity}
                        </span>
                      </div>
                      <p className={`text-sm transition-colors ${
                        isDark ? 'text-slate-300' : 'text-gray-600'
                      }`}>{conflict.description}</p>
                      <div className="flex items-center space-x-4 mt-2 text-xs">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-500'
                        }`}>Time: {conflict.time}</span>
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-500'
                        }`}>Impact: {conflict.impact}</span>
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-500'
                        }`}>Vehicles: {conflict.affectedVehicles.join(', ')}</span>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <button className={`px-3 py-1 rounded text-xs transition-colors ${
                        isDark ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}>
                        Resolve
                      </button>
                      <button className={`px-3 py-1 rounded text-xs transition-colors ${
                        isDark ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}>
                        Ignore
                      </button>
                    </div>
                  </div>
                </div>
              )
            })
            )}
          </div>
        </div>
      </div>
    )
  }

  // Render Optimization View
  const renderOptimizationView = () => {
    // Real optimization calculations
    const calculateOptimization = () => {
      // Calculate current cost
      let currentCost = 0
      const priceSteps = generatePriceSteps()
      
      vehiclePlans.forEach(plan => {
        plan.plannedCharging.forEach(session => {
          const startHour = parseInt(session.start.split(':')[0])
          const endHour = parseInt(session.end.split(':')[0])
          const duration = endHour - startHour
          
          for (let hour = startHour; hour < endHour; hour++) {
            const priceStep = priceSteps.find(step => step.hour === hour)
            if (priceStep) {
              currentCost += (session.power * priceStep.price) // kWh * EUR/kWh
            }
          }
        })
      })
      
      // Calculate optimized cost (shift to cheaper hours)
      let optimizedCost = 0
      const recommendations = []
      
      vehiclePlans.forEach(plan => {
        plan.plannedCharging.forEach(session => {
          // Find cheapest hours for this session
          const sessionDuration = parseInt(session.end.split(':')[0]) - parseInt(session.start.split(':')[0])
          const sortedPrices = priceSteps
            .filter(step => step.hour >= 18 || step.hour <= 6) // Night hours
            .sort((a, b) => a.price - b.price)
            .slice(0, sessionDuration)
          
          let sessionOptimizedCost = 0
          sortedPrices.forEach(priceStep => {
            sessionOptimizedCost += session.power * priceStep.price
          })
          
          optimizedCost += sessionOptimizedCost
          
          // Calculate savings for this vehicle
          const currentSessionCost = sessionDuration * session.power * 0.15 // Assume 0.15 EUR/kWh average
          const savings = currentSessionCost - sessionOptimizedCost
          
          if (savings > 0) {
            recommendations.push({
              vehicle: plan.id,
              current: `Charge ${session.start}-${session.end} (€0.15/kWh avg)`,
              optimized: `Charge ${sortedPrices[0].hour}:00-${sortedPrices[sortedPrices.length-1].hour + 1}:00 (€${sortedPrices[0].price.toFixed(2)}/kWh avg)`,
              savings: `€${savings.toFixed(2)}`
            })
          }
        })
      })
      
      const savings = currentCost - optimizedCost
      const peakReduction = Math.round((Math.max(0, currentCost - optimizedCost) / currentCost) * 100)
      
      return {
        currentCost: `€${currentCost.toFixed(2)}`,
        optimizedCost: `€${optimizedCost.toFixed(2)}`,
        savings: `€${savings.toFixed(2)}`,
        peakReduction: `${peakReduction}%`,
        efficiencyGain: `${Math.round((savings / currentCost) * 100)}%`,
        recommendations
      }
    }
    
    const optimizationResults = calculateOptimization()

    return (
      <div className="space-y-6">
        {/* Optimization Summary */}
        <div className={`rounded-lg border p-6 transition-colors ${
          isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className={`text-lg font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Optimization Results</h2>
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Cost and capacity optimization analysis</p>
            </div>
            <button className={`px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 ${
              isDark ? 'bg-blue-700 text-blue-200 hover:bg-blue-600' : 'bg-blue-100 text-blue-800 hover:bg-blue-200'
            }`}>
              <FiTarget className="w-4 h-4" />
              <span>Run Optimization</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className={`p-4 rounded-lg border transition-colors ${
              isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="text-sm text-slate-500 dark:text-slate-400">Current Cost</div>
              <div className={`text-2xl font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{optimizationResults.currentCost}</div>
            </div>
            <div className={`p-4 rounded-lg border transition-colors ${
              isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="text-sm text-slate-500 dark:text-slate-400">Optimized Cost</div>
              <div className={`text-2xl font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{optimizationResults.optimizedCost}</div>
            </div>
            <div className={`p-4 rounded-lg border transition-colors ${
              isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="text-sm text-slate-500 dark:text-slate-400">Savings</div>
              <div className={`text-2xl font-semibold text-green-600 transition-colors ${
                isDark ? 'text-green-400' : 'text-green-600'
              }`}>{optimizationResults.savings}</div>
            </div>
            <div className={`p-4 rounded-lg border transition-colors ${
              isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="text-sm text-slate-500 dark:text-slate-400">Peak Reduction</div>
              <div className={`text-2xl font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{optimizationResults.peakReduction}</div>
            </div>
          </div>
        </div>

        {/* Optimization Recommendations */}
        <div className={`rounded-lg border p-6 transition-colors ${
          isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <h3 className={`text-lg font-semibold mb-4 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Optimization Recommendations</h3>
          <div className="space-y-4">
            {optimizationResults.recommendations.map((rec, index) => (
              <div key={index} className={`p-4 rounded-lg border transition-colors ${
                isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`font-semibold transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>Vehicle {rec.vehicle}</span>
                  <span className="text-green-600 font-semibold">{rec.savings}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className={`transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>Current: </span>
                    <span className={`transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{rec.current}</span>
                  </div>
                  <div>
                    <span className={`transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>Optimized: </span>
                    <span className={`transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{rec.optimized}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // Render dashboard overview component
  const renderDashboardOverview = () => {
    const activeVehicles = vehicles.filter(v => v.status === 'charging').length
    const totalPower = vehicles.reduce((sum, v) => sum + (v.chargingPower || 0), 0)
    const averageSOC = vehicles.length > 0 ? Math.round(vehicles.reduce((sum, v) => sum + v.currentSOC, 0) / vehicles.length) : 0
    const optimizationSavings = optimizationResults?.totalSavings || '€0.00'
    
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Active Charging Sessions */}
        <div className={`rounded-lg p-4 border transition-colors ${
          isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Active Sessions</p>
              <p className={`text-2xl font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{activeVehicles}</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-slate-500' : 'text-gray-500'
              }`}>of {vehicles.length} vehicles</p>
            </div>
            <FiZap className={`w-5 h-5 transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-500'
            }`} />
          </div>
        </div>

        {/* Total Power Consumption */}
        <div className={`rounded-lg p-4 border transition-colors ${
          isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Total Power</p>
              <p className={`text-2xl font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{totalPower.toFixed(1)} kW</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-slate-500' : 'text-gray-500'
              }`}>Current consumption</p>
            </div>
            <FiActivity className={`w-5 h-5 transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-500'
            }`} />
          </div>
        </div>

        {/* Average SOC */}
        <div className={`rounded-lg p-4 border transition-colors ${
          isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Avg. SOC</p>
              <p className={`text-2xl font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{averageSOC}%</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-slate-500' : 'text-gray-500'
              }`}>Battery level</p>
            </div>
            <FiBattery className={`w-5 h-5 transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-500'
            }`} />
          </div>
        </div>

        {/* Cost Savings */}
        <div className={`rounded-lg p-4 border transition-colors ${
          isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Today's Savings</p>
              <p className={`text-2xl font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>{optimizationSavings}</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-slate-500' : 'text-gray-500'
              }`}>From optimization</p>
            </div>
            <FiDollarSign className={`w-5 h-5 transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-500'
            }`} />
          </div>
        </div>
      </div>
    )
  }

  // Render enhanced dashboard cards for Power & Planning
  const renderPowerPlanningDashboard = () => {
    // Calculate departure readiness
    const onTrackVehicles = vehiclePlans.filter(plan => {
      const currentSOC = plan.currentSOC
      const targetSOC = plan.targetSOC
      const departureTime = plan.departureTime
      const currentTime = new Date()
      const departureHour = parseInt(departureTime.split(':')[0])
      const currentHour = currentTime.getHours()
      const hoursUntilDeparture = departureHour > currentHour ? departureHour - currentHour : (24 - currentHour) + departureHour
      
      // Simple calculation: if we have enough time to reach target SOC
      const socNeeded = targetSOC - currentSOC
      const estimatedChargingTime = (socNeeded * plan.batteryCapacity) / (plan.maxChargeRate * 0.9)
      return estimatedChargingTime <= hoursUntilDeparture
    }).length

    const departureReadiness = vehiclePlans.length > 0 ? Math.round((onTrackVehicles / vehiclePlans.length) * 100) : 0

    // Calculate headroom (minimum power margin)
    const currentPower = vehiclePlans.reduce((sum, plan) => {
      return sum + (plan.status === 'charging' ? plan.maxChargeRate : 0)
    }, 0)
    const headroom = Math.max(0, siteConstraints.maxPower - currentPower)
    const headroomPercentage = Math.round((headroom / siteConstraints.maxPower) * 100)

    // Calculate cost alignment (share of kWh in cheap hours)
    const cheapHours = [0, 1, 2, 3, 4, 5, 22, 23] // Night hours
    const totalPlannedPower = vehiclePlans.reduce((sum, plan) => {
      return sum + plan.plannedCharging.reduce((sessionSum, session) => {
        const startHour = parseInt(session.start.split(':')[0])
        const endHour = parseInt(session.end.split(':')[0])
        let cheapPower = 0
        for (let hour = startHour; hour <= endHour; hour++) {
          if (cheapHours.includes(hour)) {
            cheapPower += session.power
          }
        }
        return sessionSum + cheapPower
      }, 0)
    }, 0)

    const totalPower = vehiclePlans.reduce((sum, plan) => {
      return sum + plan.plannedCharging.reduce((sessionSum, session) => {
        return sessionSum + (session.power * (parseInt(session.end.split(':')[0]) - parseInt(session.start.split(':')[0])))
      }, 0)
    }, 0)

    const costAlignment = totalPower > 0 ? Math.round((totalPlannedPower / totalPower) * 100) : 0

    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Departure Readiness */}
        <div className={`rounded-lg p-4 border transition-colors ${
          isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Departure Readiness</p>
              <p className={`text-2xl font-semibold transition-colors ${
                departureReadiness >= 80 ? (isDark ? 'text-green-400' : 'text-green-600') :
                departureReadiness >= 60 ? (isDark ? 'text-yellow-400' : 'text-yellow-600') :
                (isDark ? 'text-red-400' : 'text-red-600')
              }`}>{departureReadiness}%</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-slate-500' : 'text-gray-500'
              }`}>{onTrackVehicles} of {vehiclePlans.length} on track</p>
            </div>
            <FiTarget className={`w-5 h-5 transition-colors ${
              departureReadiness >= 80 ? (isDark ? 'text-green-400' : 'text-green-600') :
              departureReadiness >= 60 ? (isDark ? 'text-yellow-400' : 'text-yellow-600') :
              (isDark ? 'text-red-400' : 'text-red-600')
            }`} />
          </div>
        </div>

        {/* Headroom */}
        <div className={`rounded-lg p-4 border transition-colors ${
          isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Headroom</p>
              <p className={`text-2xl font-semibold transition-colors ${
                headroomPercentage >= 20 ? (isDark ? 'text-green-400' : 'text-green-600') :
                headroomPercentage >= 10 ? (isDark ? 'text-yellow-400' : 'text-yellow-600') :
                (isDark ? 'text-red-400' : 'text-red-600')
              }`}>{headroom.toFixed(0)} kW</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-slate-500' : 'text-gray-500'
              }`}>{headroomPercentage}% capacity available</p>
            </div>
            <FiTrendingUp className={`w-5 h-5 transition-colors ${
              headroomPercentage >= 20 ? (isDark ? 'text-green-400' : 'text-green-600') :
              headroomPercentage >= 10 ? (isDark ? 'text-yellow-400' : 'text-yellow-600') :
              (isDark ? 'text-red-400' : 'text-red-600')
            }`} />
          </div>
        </div>

        {/* Cost Alignment */}
        <div className={`rounded-lg p-4 border transition-colors ${
          isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-600'
              }`}>Cost Alignment</p>
              <p className={`text-2xl font-semibold transition-colors ${
                costAlignment >= 70 ? (isDark ? 'text-green-400' : 'text-green-600') :
                costAlignment >= 50 ? (isDark ? 'text-yellow-400' : 'text-yellow-600') :
                (isDark ? 'text-red-400' : 'text-red-600')
              }`}>{costAlignment}%</p>
              <p className={`text-xs transition-colors ${
                isDark ? 'text-slate-500' : 'text-gray-500'
              }`}>kWh in cheap hours</p>
            </div>
            <FiDollarSign className={`w-5 h-5 transition-colors ${
              costAlignment >= 70 ? (isDark ? 'text-green-400' : 'text-green-600') :
              costAlignment >= 50 ? (isDark ? 'text-yellow-400' : 'text-yellow-600') :
              (isDark ? 'text-red-400' : 'text-red-600')
            }`} />
          </div>
        </div>
      </div>
    )
  }

  // Render consolidated insights and alerts component
  const renderSmartInsights = () => {
    const insights = [
      {
        type: 'optimization',
        title: 'Peak Hour Optimization',
        description: 'Delay charging for vehicles 6112 and 6114 by 2 hours to avoid peak rates',
        impact: 'Save €12.50',
        priority: 'high',
        icon: FiTrendingUp
      },
      {
        type: 'efficiency',
        title: 'Load Balancing',
        description: 'Redistribute power from connector 3 to connector 1',
        impact: 'Improve efficiency by 8%',
        priority: 'medium',
        icon: FiActivity
      },
      {
        type: 'maintenance',
        title: 'Battery Health',
        description: 'Vehicle 6113 shows reduced charging efficiency',
        impact: 'Prevent 15% efficiency loss',
        priority: 'medium',
        icon: FiBattery
      },
      {
        type: 'cost',
        title: 'Price Drop Alert',
        description: 'Electricity prices drop 23% at 18:00',
        impact: 'Save €8.75',
        priority: 'low',
        icon: FiDollarSign
      }
    ]

    return (
      <div className={`rounded-lg p-5 border transition-colors ${
        isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className={`text-lg font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Smart Insights</h3>
            <p className={`text-sm transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>AI-powered recommendations</p>
          </div>
          <button
            onClick={() => runOptimization()}
            className={`px-3 py-2 rounded-md transition-colors flex items-center space-x-2 ${
              isDark
                ? 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FiTarget className="w-4 h-4" />
            <span>Optimize</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {insights.map((insight, index) => {
            const Icon = insight.icon
            const priorityDot = insight.priority === 'high' ? 'bg-red-500' : 
                              insight.priority === 'medium' ? 'bg-yellow-500' : 'bg-blue-500'

            return (
              <div
                key={index}
                className={`p-3 rounded-md border transition-colors ${
                  isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div className={`w-2 h-2 rounded-full ${priorityDot} mt-2 flex-shrink-0`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h4 className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{insight.title}</h4>
                      <Icon className={`w-4 h-4 transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-500'
                      }`} />
                    </div>
                    <p className={`text-sm transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-600'
                    }`}>{insight.description}</p>
                    <p className={`text-xs font-medium mt-1 transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-500'
                    }`}>{insight.impact}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  // Render simplified price forecast and optimization component
  const renderCostOptimization = () => {
    const priceForecast = [
      { time: '00:00', price: 0.45, demand: 'Low' },
      { time: '06:00', price: 0.52, demand: 'Medium' },
      { time: '12:00', price: 0.78, demand: 'High' },
      { time: '18:00', price: 0.35, demand: 'Low' },
      { time: '24:00', price: 0.42, demand: 'Low' }
    ]

    const currentPrice = 0.65
    const optimalChargingWindow = { start: '18:00', end: '06:00', savings: '€23.50' }

    return (
      <div className={`rounded-lg p-5 border transition-colors ${
        isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className={`text-lg font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Price Forecast & Optimization</h3>
            <p className={`text-sm transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>Electricity pricing and optimal charging windows</p>
          </div>
          <div className="flex items-center space-x-3">
            <div className={`px-3 py-1 rounded-md ${
              isDark ? 'bg-slate-700' : 'bg-slate-100'
            }`}>
              <span className={`text-sm font-medium transition-colors ${
                isDark ? 'text-slate-300' : 'text-slate-700'
              }`}>Current: €{currentPrice}/kWh</span>
            </div>
            <button
              className={`px-3 py-2 rounded-md transition-colors flex items-center space-x-2 ${
                isDark
                  ? 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FiDollarSign className="w-4 h-4" />
              <span>Apply</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Price Forecast Chart */}
          <div>
            <h4 className={`text-sm font-medium mb-3 transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>24h Price Forecast</h4>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={priceForecast}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#475569' : '#e2e8f0'} />
                  <XAxis 
                    dataKey="time" 
                    stroke={isDark ? '#94a3b8' : '#64748b'}
                    fontSize={11}
                  />
                  <YAxis 
                    stroke={isDark ? '#94a3b8' : '#64748b'}
                    fontSize={11}
                    label={{ value: '€/kWh', angle: -90, position: 'insideLeft' }}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: isDark ? '#1e293b' : '#ffffff',
                      border: isDark ? '1px solid #475569' : '1px solid #e2e8f0',
                      borderRadius: '6px',
                      color: isDark ? '#f1f5f9' : '#1e293b'
                    }}
                    formatter={(value) => [`€${value}`, 'Price']}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="price" 
                    stroke={isDark ? '#64748b' : '#475569'} 
                    fill={isDark ? '#64748b' : '#475569'}
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Optimization Summary */}
          <div>
            <h4 className={`text-sm font-medium mb-3 transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Optimization Summary</h4>
            <div className="space-y-3">
              {/* Optimal Window */}
              <div className={`p-3 rounded-md border transition-colors ${
                isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between mb-1">
                  <h5 className={`text-sm font-medium transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>Optimal Window</h5>
                  <span className={`w-2 h-2 rounded-full bg-green-500`} />
                </div>
                <p className={`text-sm transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-600'
                }`}>
                  {optimalChargingWindow.start} - {optimalChargingWindow.end}
                </p>
                <p className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-500'
                }`}>
                  Save {optimalChargingWindow.savings}
                </p>
              </div>

              {/* Peak Hours */}
              <div className={`p-3 rounded-md border transition-colors ${
                isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between mb-1">
                  <h5 className={`text-sm font-medium transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>Peak Hours</h5>
                  <span className={`w-2 h-2 rounded-full bg-red-500`} />
                </div>
                <p className={`text-sm transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-600'
                }`}>
                  12:00 - 18:00 (€0.78/kWh)
                </p>
                <p className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-500'
                }`}>
                  Avoid charging
                </p>
              </div>

              {/* Load Balancing */}
              <div className={`p-3 rounded-md border transition-colors ${
                isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between mb-1">
                  <h5 className={`text-sm font-medium transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>Load Balancing</h5>
                  <span className={`w-2 h-2 rounded-full bg-blue-500`} />
                </div>
                <p className={`text-sm transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-600'
                }`}>
                  Distribute across off-peak hours
                </p>
                <p className={`text-xs transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-500'
                }`}>
                  +15% grid stability
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Render advanced smart charging features
  const renderAdvancedFeatures = () => {
    return (
      <div className={`rounded-lg p-5 border transition-colors ${
        isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className={`text-lg font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Advanced Features</h3>
            <p className={`text-sm transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>Predictive analytics and automated scheduling</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Predictive Analytics */}
          <div className={`p-4 rounded-md border transition-colors ${
            isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex items-center space-x-3 mb-3">
              <FiTrendingUp className={`w-5 h-5 transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-500'
              }`} />
              <h4 className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Predictive Analytics</h4>
            </div>
            <p className={`text-sm transition-colors ${
              isDark ? 'text-slate-300' : 'text-gray-600'
            }`}>
              AI-powered demand forecasting and battery degradation prediction
            </p>
            <div className="mt-3">
              <button className={`w-full px-3 py-2 rounded-md text-sm transition-colors ${
                isDark ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}>
                Enable Analytics
              </button>
            </div>
          </div>

          {/* Automated Scheduling */}
          <div className={`p-4 rounded-md border transition-colors ${
            isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex items-center space-x-3 mb-3">
              <FiClock className={`w-5 h-5 transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-500'
              }`} />
              <h4 className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Auto Scheduling</h4>
            </div>
            <p className={`text-sm transition-colors ${
              isDark ? 'text-slate-300' : 'text-gray-600'
            }`}>
              Intelligent scheduling based on routes, weather, and energy prices
            </p>
            <div className="mt-3">
              <button className={`w-full px-3 py-2 rounded-md text-sm transition-colors ${
                isDark ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}>
                Configure Rules
              </button>
            </div>
          </div>

          {/* Grid Integration */}
          <div className={`p-4 rounded-md border transition-colors ${
            isDark ? 'bg-slate-800/30 border-slate-600' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex items-center space-x-3 mb-3">
              <FiActivity className={`w-5 h-5 transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-500'
              }`} />
              <h4 className={`text-sm font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>Grid Integration</h4>
            </div>
            <p className={`text-sm transition-colors ${
              isDark ? 'text-slate-300' : 'text-gray-600'
            }`}>
              V2G capabilities and demand response participation
            </p>
            <div className="mt-3">
              <button className={`w-full px-3 py-2 rounded-md text-sm transition-colors ${
                isDark ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}>
                Setup V2G
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Render charging timeline component
  const renderChargingTimeline = () => (
    <div className={`rounded-lg shadow-sm p-6 transition-colors ${
      isDark ? 'bg-slate-800 border border-slate-700' : 'bg-white'
    }`}>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className={`text-lg font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>TIMELINE (UTC+2)</h3>
          <div className={`flex items-center space-x-4 text-sm transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>
            <span>WED, 05.03.2025</span>
            <span>THU, 06.03.2025</span>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button className={`p-2 rounded-lg transition-colors ${
            isDark 
              ? 'hover:bg-slate-700 text-slate-400' 
              : 'hover:bg-gray-100 text-gray-600'
          }`}>
            <FiSearch className="w-4 h-4" />
          </button>
          <button className={`p-2 rounded-lg transition-colors ${
            isDark 
              ? 'hover:bg-slate-700 text-slate-400' 
              : 'hover:bg-gray-100 text-gray-600'
          }`}>
            <FiZoomIn className="w-4 h-4" />
          </button>
          <button className={`p-2 rounded-lg transition-colors ${
            isDark 
              ? 'hover:bg-slate-700 text-slate-400' 
              : 'hover:bg-gray-100 text-gray-600'
          }`}>
            <FiZoomOut className="w-4 h-4" />
          </button>
          <button 
            onClick={optimizeChargingSchedule}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2"
          >
            <FiTarget className="w-4 h-4" />
            <span>OPTIMIZE SCHEDULE</span>
          </button>
          <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2">
            <FiEdit3 className="w-4 h-4" />
            <span>EDIT CHARGING PLAN</span>
          </button>
        </div>
      </div>

      <div className="relative">
        {/* Time markers */}
        <div className={`flex justify-between text-xs mb-2 px-2 transition-colors ${
          isDark ? 'text-slate-400' : 'text-gray-500'
        }`}>
          {Array.from({ length: 25 }, (_, i) => (
            <span key={i} className="w-8 text-center">
              {i.toString().padStart(2, '0')}
            </span>
          ))}
        </div>

        {/* Current time indicator */}
        <div 
          className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20"
          style={{ left: `${getCurrentTimePercentage()}%` }}
        >
          <div className="absolute -top-2 -left-1 bg-red-500 text-white text-xs px-1 py-0.5 rounded">
            12:30 (now)
          </div>
        </div>

        {/* Vehicle rows */}
        <div className="space-y-0.5">
          {vehicles.map((vehicle) => (
            <div key={vehicle.id} className={`relative h-8 border-b last:border-b-0 transition-colors ${
              isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
            }`}>
              {/* Vehicle ID label */}
              <div className={`absolute left-2 top-1/2 transform -translate-y-1/2 text-xs font-medium transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>
                {vehicle.id}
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
              
              {/* Charging session bars with drag and drop and VDV 261 integration */}
              {vehicle.chargingSessions.map((session, index) => {
                const startPercent = timeToPercentage(session.start)
                const endPercent = timeToPercentage(session.end)
                const width = endPercent - startPercent
                
                return (
                  <div
                    key={index}
                    draggable
                    onDragStart={(e) => handleDragStart(e, vehicle)}
                    onClick={() => handleVehicleClick(vehicle)}
                    className={`absolute top-0.5 bottom-0.5 text-white text-xs rounded px-1 py-0.5 shadow-sm cursor-pointer transition-colors hover:opacity-80 ${
                      vehicle.status === 'charging' 
                        ? 'bg-blue-500 hover:bg-blue-600' 
                        : vehicle.status === 'ready' 
                        ? 'bg-green-500 hover:bg-green-600' 
                        : 'bg-gray-400 hover:bg-gray-500'
                    } ${draggedVehicle?.id === vehicle.id ? 'opacity-50' : ''}`}
                    style={{
                      left: `${startPercent}%`,
                      width: `${width}%`,
                      zIndex: 10
                    }}
                    title={`${vehicle.id} - ${session.power} kW - ${session.soc}% SOC - Click for VDV 261 controls`}
                  >
                    <div className="flex flex-col justify-between h-full">
                      <div className="flex items-center justify-between">
                        <div className="font-medium text-xs leading-tight">{session.soc}%</div>
                        {getPreconditioningStatus(vehicle.id).status === 'active' && (
                          <FiThermometer className="w-2 h-2 text-orange-300" title="Preconditioning Active" />
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="text-xs opacity-90 leading-tight">{session.power} kW</div>
                        {getPreconditioningStatus(vehicle.id).status === 'active' && (
                          <div className="w-1.5 h-1.5 bg-orange-300 rounded-full animate-pulse" title="Preconditioning Active" />
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </div>

        {/* Add vehicle button */}
        <div className="mt-4">
          <button className={`flex items-center space-x-2 transition-colors ${
            isDark 
              ? 'text-blue-400 hover:text-blue-300' 
              : 'text-blue-600 hover:text-blue-700'
          }`}>
            <FiPlus className="w-4 h-4" />
            <span className="text-sm">+ Add vehicle</span>
          </button>
        </div>
      </div>
    </div>
  )

  // Render power consumption and Nordpool prices graph
  const renderPowerConsumptionGraph = () => (
    <div className={`rounded-2xl p-6 shadow-sm border transition-colors h-[400px] flex flex-col ${
      isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
    }`}>
      <div className={`mb-4 font-medium flex items-center justify-between transition-colors h-8 ${
        isDark ? 'text-white' : 'text-gray-900'
      }`}>
        <div className="flex items-center gap-2">
          <FiZap className='text-blue-500'/>
          Power Consumption & Nordpool Prices
        </div>
      </div>
      
      {/* Chart */}
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={powerConsumptionData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#475569' : '#E5E7EB'} />
            <XAxis 
              dataKey="time" 
              stroke={isDark ? '#94A3B8' : '#6B7280'} 
              tick={{ fontSize: 9 }}
              angle={-45}
              textAnchor='end'
              height={60}
              interval="preserveStartEnd"
            />
            <YAxis 
              yAxisId="power"
              orientation="left"
              stroke={isDark ? '#94A3B8' : '#6B7280'} 
              tick={{ fontSize: 10 }}
              domain={[0, 4000]}
              label={{ value: 'kW', angle: -90, position: 'insideLeft' }}
            />
            <YAxis 
              yAxisId="price"
              orientation="right"
              stroke={isDark ? '#94A3B8' : '#6B7280'} 
              tick={{ fontSize: 10 }}
              domain={[0, 0.5]}
              label={{ value: 'EUR/kWh', angle: 90, position: 'insideRight' }}
            />
            <Tooltip 
              formatter={(value, name) => {
                if (name === 'actual') return [`${value} kW`, 'ACTUAL']
                if (name === 'plan') return [`${value} kW`, 'PLAN']
                if (name === 'price') return [`${value} EUR/kWh`, 'Price']
                return [value, name]
              }}
              labelFormatter={(label) => `Time: ${label}`}
              contentStyle={{
                backgroundColor: isDark ? '#1E293B' : 'white',
                border: isDark ? '1px solid #475569' : '1px solid #E5E7EB',
                borderRadius: '8px',
                color: isDark ? '#F1F5F9' : '#1F2937'
              }}
            />
            <Line 
              yAxisId="power"
              type="monotone" 
              dataKey="actual" 
              stroke="#FF6B35" 
              strokeWidth={2}
              dot={false}
              name="actual"
            />
            <Line 
              yAxisId="power"
              type="monotone" 
              dataKey="plan" 
              stroke="#3B82F6" 
              strokeWidth={2}
              dot={false}
              name="plan"
            />
            <Line 
              yAxisId="price"
              type="monotone" 
              dataKey="price" 
              stroke="#10B981" 
              strokeWidth={1}
              dot={false}
              name="price"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center space-x-6 mt-4">
        <div className="flex items-center space-x-2">
          <div className="w-4 h-0.5 bg-orange-500"></div>
          <span className={`text-sm transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>ACTUAL</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-0.5 bg-blue-500"></div>
          <span className={`text-sm transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>PLAN</span>
        </div>
      </div>

      {/* Current time indicator */}
      <div 
        className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20 opacity-50"
        style={{ left: `${getCurrentTimePercentage()}%` }}
      >
        <div className="absolute -top-2 -left-1 bg-red-500 text-white text-xs px-1 py-0.5 rounded">
          NOW
        </div>
      </div>

      {/* Current values display */}
      <div className={`mt-4 p-4 rounded-lg border transition-colors ${
        isDark 
          ? 'bg-slate-700 border-slate-600' 
          : 'bg-red-50 border-red-200'
      }`}>
        <div className="flex items-center justify-between">
          <div className={`text-sm transition-colors ${
            isDark ? 'text-slate-300' : 'text-gray-600'
          }`}>
            <span className="font-medium">6100 A | 3,800 kW</span>
          </div>
          <div className={`text-sm transition-colors ${
            isDark ? 'text-slate-300' : 'text-gray-600'
          }`}>
            <span className="font-medium">68 kW</span>
          </div>
          <div className={`text-sm transition-colors ${
            isDark ? 'text-slate-300' : 'text-gray-600'
          }`}>
            <span className="font-medium">1.32 cKWh EUR</span>
          </div>
        </div>
      </div>
    </div>
  )

  // Vehicles Management Section
  const renderVehiclesSection = () => (
    <div className={`rounded-2xl p-6 shadow-sm border transition-colors ${
      isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
    }`}>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <FiTruck className={`w-6 h-6 transition-colors ${
            isDark ? 'text-blue-400' : 'text-blue-600'
          }`} />
          <h2 className={`text-xl font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Vehicle Management</h2>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <input
              type="text"
              placeholder="Search vehicles..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`px-3 py-2 rounded-lg border transition-colors ${
                isDark 
                  ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                  : 'bg-white border-slate-300 text-gray-900 placeholder-gray-500'
              }`}
            />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className={`px-3 py-2 rounded-lg border transition-colors ${
                isDark 
                  ? 'bg-slate-700 border-slate-600 text-white' 
                  : 'bg-white border-slate-300 text-gray-900'
              }`}
            >
              <option value="all">All Status</option>
              <option value="available">Available</option>
              <option value="charging">Charging</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedVehicles.length > 0 && (
        <div className={`mb-4 p-4 rounded-lg border transition-colors ${
          isDark ? 'bg-blue-900/20 border-blue-500' : 'bg-blue-50 border-blue-200'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <span className={`text-sm font-medium transition-colors ${
                isDark ? 'text-blue-400' : 'text-blue-700'
              }`}>
                {selectedVehicles.length} vehicle{selectedVehicles.length !== 1 ? 's' : ''} selected
              </span>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleBulkStatusUpdate('charging')}
                  className={`px-3 py-1 rounded text-sm transition-colors ${
                    isDark ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-blue-100 hover:bg-blue-200 text-blue-800'
                  }`}
                >
                  Start Charging
                </button>
                <button
                  onClick={() => handleBulkStatusUpdate('available')}
                  className={`px-3 py-1 rounded text-sm transition-colors ${
                    isDark ? 'bg-green-600 hover:bg-green-500 text-white' : 'bg-green-100 hover:bg-green-200 text-green-800'
                  }`}
                >
                  Set Available
                </button>
                <button
                  onClick={() => handleBulkStatusUpdate('maintenance')}
                  className={`px-3 py-1 rounded text-sm transition-colors ${
                    isDark ? 'bg-yellow-600 hover:bg-yellow-500 text-white' : 'bg-yellow-100 hover:bg-yellow-200 text-yellow-800'
                  }`}
                >
                  Set Maintenance
                </button>
              </div>
            </div>
            <button
              onClick={() => setSelectedVehicles([])}
              className={`p-1 rounded transition-colors ${
                isDark ? 'hover:bg-blue-800' : 'hover:bg-blue-100'
              }`}
            >
              <FiX className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Vehicles Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className={`border-b transition-colors ${
              isDark ? 'border-slate-600' : 'border-gray-200'
            }`}>
              <th className={`text-left py-3 px-4 font-medium transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>
                <input
                  type="checkbox"
                  checked={selectedVehicles.length === filteredVehicles.length && filteredVehicles.length > 0}
                  onChange={handleSelectAll}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </th>
              <th className={`text-left py-3 px-4 font-medium transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Vehicle ID</th>
              <th className={`text-left py-3 px-4 font-medium transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Status</th>
              <th className={`text-left py-3 px-4 font-medium transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Battery</th>
              <th className={`text-left py-3 px-4 font-medium transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Range</th>
              <th className={`text-left py-3 px-4 font-medium transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Next Trip</th>
              <th className={`text-left py-3 px-4 font-medium transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Preconditioning</th>
              <th className={`text-left py-3 px-4 font-medium transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredVehicles.map((vehicle) => (
              <tr
                key={vehicle.id}
                className={`border-b transition-colors hover:shadow-sm ${
                  isDark 
                    ? 'border-slate-700 hover:bg-slate-700' 
                    : 'border-gray-100 hover:bg-gray-50'
                }`}
              >
                <td className="py-3 px-4">
                  <input
                    type="checkbox"
                    checked={selectedVehicles.includes(vehicle.id)}
                    onChange={(e) => {
                      e.stopPropagation()
                      handleVehicleSelection(vehicle.id, e.target.checked)
                    }}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                </td>
                <td 
                  className="py-3 px-4 cursor-pointer"
                  onClick={() => handleVehicleClick(vehicle)}
                >
                  <div className="flex items-center space-x-2">
                    <FiTruck className={`w-4 h-4 transition-colors ${
                      isDark ? 'text-blue-400' : 'text-blue-600'
                    }`} />
                    <span className={`font-medium transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>{vehicle.id}</span>
                  </div>
                </td>
                <td className="py-3 px-4">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                    getVehicleStatusColor(vehicle.status)
                  }`}>
                    {vehicle.status}
                  </span>
                </td>
                <td className={`py-3 px-4 transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>{vehicle.batteryLevel}%</td>
                <td className={`py-3 px-4 transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>{vehicle.range} km</td>
                <td className={`py-3 px-4 transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>{vehicle.nextTrip}</td>
                <td className="py-3 px-4">
                  {vehicle.preconditioning ? (
                    <div className="flex items-center space-x-2">
                      <FiThermometer className={`w-4 h-4 transition-colors ${
                        vehicle.preconditioning.active ? 'text-orange-500' : 'text-slate-400'
                      }`} />
                      <span className={`text-xs transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>
                        {vehicle.preconditioning.active ? 'Active' : 'Ready'}
                      </span>
                    </div>
                  ) : (
                    <span className={`text-xs transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-600'
                    }`}>-</span>
                  )}
                </td>
                <td className="py-3 px-4">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleVehicleClick(vehicle)
                    }}
                    className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                      isDark 
                        ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                        : 'bg-blue-500 hover:bg-blue-600 text-white'
                    }`}
                  >
                    View Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredVehicles.length === 0 && (
        <div className="text-center py-8">
          <FiTruck className={`w-12 h-12 mx-auto mb-4 transition-colors ${
            isDark ? 'text-slate-600' : 'text-gray-400'
          }`} />
          <p className={`transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>No vehicles found matching your criteria</p>
        </div>
      )}

      {/* Vehicles Tab Table */}
      <div className="mt-8">
        <h3 className={`text-lg font-semibold mb-4 transition-colors ${
          isDark ? 'text-white' : 'text-gray-900'
        }`}>Vehicles Tab</h3>
        
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className={`border-b transition-colors ${
                isDark ? 'border-slate-600' : 'border-gray-200'
              }`}>
                <th className={`text-left py-3 px-4 font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>Vehicle</th>
                <th className={`text-left py-3 px-4 font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>Model</th>
                <th className={`text-left py-3 px-4 font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>Battery Size</th>
                <th className={`text-left py-3 px-4 font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>Max Charging Power</th>
                <th className={`text-left py-3 px-4 font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>Supports Pausing</th>
                <th className={`text-left py-3 px-4 font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>Charging Sessions</th>
                <th className={`text-left py-3 px-4 font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>Total Energy</th>
                <th className={`text-left py-3 px-4 font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>Status</th>
                <th className={`text-left py-3 px-4 font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredVehicles.map((vehicle) => (
                <tr
                  key={vehicle.id}
                  className={`border-b transition-colors hover:shadow-sm ${
                    isDark 
                      ? 'border-slate-700 hover:bg-slate-700' 
                      : 'border-gray-100 hover:bg-gray-50'
                  }`}
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center space-x-2">
                      <FiTruck className={`w-4 h-4 transition-colors ${
                        isDark ? 'text-blue-400' : 'text-blue-600'
                      }`} />
                      <span className={`font-medium transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{vehicle.id}</span>
                    </div>
                  </td>
                  <td className={`py-3 px-4 transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{vehicle.model || 'Electric Bus'}</td>
                  <td className={`py-3 px-4 transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{vehicle.batterySize || '350 kWh'}</td>
                  <td className={`py-3 px-4 transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{vehicle.maxChargingPower || '150 kW'}</td>
                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                      vehicle.supportsPausing !== false
                        ? isDark 
                          ? 'bg-green-900 text-green-300' 
                          : 'bg-green-100 text-green-800'
                        : isDark 
                          ? 'bg-red-900 text-red-300' 
                          : 'bg-red-100 text-red-800'
                    }`}>
                      {vehicle.supportsPausing !== false ? 'Yes' : 'No'}
                    </span>
                  </td>
                  <td className={`py-3 px-4 transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{vehicle.chargingSessions?.length || Math.floor(Math.random() * 50) + 10}</td>
                  <td className={`py-3 px-4 transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>{vehicle.totalEnergy || `${(Math.random() * 5000 + 1000).toFixed(0)} kWh`}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                      getVehicleStatusColor(vehicle.status)
                    }`}>
                      {vehicle.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleVehicleClick(vehicle)}
                        className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                          isDark 
                            ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                            : 'bg-blue-500 hover:bg-blue-600 text-white'
                        }`}
                      >
                        View
                      </button>
                      <button
                        onClick={() => {
                          if (vehicle.preconditioning?.active) {
                            stopPreconditioning(vehicle.id)
                          } else {
                            startPreconditioning(vehicle.id)
                          }
                        }}
                        className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                          vehicle.preconditioning?.active
                            ? isDark 
                              ? 'bg-orange-600 hover:bg-orange-700 text-white' 
                              : 'bg-orange-500 hover:bg-orange-600 text-white'
                            : isDark 
                              ? 'bg-green-600 hover:bg-green-700 text-white' 
                              : 'bg-green-500 hover:bg-green-600 text-white'
                        }`}
                      >
                        {vehicle.preconditioning?.active ? 'Stop PC' : 'Start PC'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredVehicles.length === 0 && (
          <div className="text-center py-8">
            <FiTruck className={`w-12 h-12 mx-auto mb-4 transition-colors ${
              isDark ? 'text-slate-600' : 'text-gray-400'
            }`} />
            <p className={`transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>No vehicles found matching your criteria</p>
          </div>
        )}
      </div>
    </div>
  )

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center transition-colors ${
        isDark ? 'bg-slate-900' : 'bg-gray-50'
      }`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className={`mt-4 transition-colors ${
            isDark ? 'text-slate-300' : 'text-gray-600'
          }`}>Loading Smart Charging...</p>
        </div>
      </div>
    )
  }

  return (
    <>
    <div className={`min-h-screen transition-colors ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>
      {/* Header */}
      <div className={`border-b px-6 py-4 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between">
          <div>
            <h1 className={`text-2xl font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Smart Charging</h1>
            <p className={`transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>Intelligent vehicle charging management and optimization</p>
          </div>
          
          {/* Power & Planning Tabs */}
          <div className="flex items-center space-x-2">
            <div className={`flex rounded-lg p-1 transition-colors ${
              isDark ? 'bg-slate-700' : 'bg-slate-100'
            }`}>
              <button
                onClick={() => setActiveTab('overview')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'overview'
                    ? (isDark ? 'bg-slate-600 text-white' : 'bg-white text-slate-900 shadow-sm')
                    : (isDark ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900')
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setActiveTab('planning')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'planning'
                    ? (isDark ? 'bg-slate-600 text-white' : 'bg-white text-slate-900 shadow-sm')
                    : (isDark ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900')
                }`}
              >
                Power & Planning
              </button>
              <button
                onClick={() => setActiveTab('conflicts')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'conflicts'
                    ? (isDark ? 'bg-slate-600 text-white' : 'bg-white text-slate-900 shadow-sm')
                    : (isDark ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900')
                }`}
              >
                Conflicts
              </button>
              <button
                onClick={() => setActiveTab('optimize')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'optimize'
                    ? (isDark ? 'bg-slate-600 text-white' : 'bg-white text-slate-900 shadow-sm')
                    : (isDark ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900')
                }`}
              >
                Optimize
              </button>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            {/* VDV 463 - Charging Management System Interface */}
            <button
              onClick={() => setShowVDV463Modal(true)}
              className={`px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 ${
                isDark
                  ? 'bg-blue-700 text-blue-200 hover:bg-blue-600 hover:text-blue-100'
                  : 'bg-blue-100 text-blue-800 hover:bg-blue-200 hover:text-blue-900'
              }`}
            >
              <FiMonitor className="w-4 h-4" />
              <span>VDV 463</span>
              {processControl.queuedRequests > 0 && (
                <span className={`px-2 py-1 rounded-full text-xs ${
                  isDark ? 'bg-red-600 text-white' : 'bg-red-500 text-white'
                }`}>
                  {processControl.queuedRequests}
                </span>
              )}
            </button>
            
            <SettingsButton 
              settings={smartChargingSettings}
              hasAccess={hasPermission('smartChargingSettings')}
              className="border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Dashboard Overview */}
            {renderDashboardOverview()}
            
            {/* Power & Planning Dashboard */}
            {renderPowerPlanningDashboard()}
            
            {/* Smart Insights & Cost Optimization */}
            {renderSmartInsights()}
            
            {/* Price Forecast & Optimization */}
            {renderCostOptimization()}
            
            {/* Advanced Features */}
            {renderAdvancedFeatures()}
            
            {/* Charging Timeline */}
            {renderChargingTimeline()}
            
            {/* Power Consumption & Nordpool Prices */}
            {renderPowerConsumptionGraph()}
            
            {/* Vehicles Management Section */}
            {renderVehiclesSection()}
          </div>
        )}

        {activeTab === 'planning' && (
          <div className="space-y-6">
            {/* Power & Planning Timeline */}
            <ChargingTimeline
              vehiclePlans={vehiclePlans}
              conflicts={conflicts}
              currentTime={currentTime}
              onVehicleClick={setSelectedVehicleForPlanning}
              pinnedVehicles={pinnedVehicles}
              onTogglePin={(vehicleId) => {
                const newPinned = new Set(pinnedVehicles)
                if (newPinned.has(vehicleId)) {
                  newPinned.delete(vehicleId)
                } else {
                  newPinned.add(vehicleId)
                }
                setPinnedVehicles(newPinned)
              }}
              isPlanning={isPlanning}
            />
            
            {/* Power & Price Chart */}
            <PowerPriceChart
              vehiclePlans={vehiclePlans}
              priceSteps={priceSteps}
              siteConstraints={siteConstraints}
              currentTime={currentTime}
              conflicts={conflicts}
            />
          </div>
        )}

        {activeTab === 'conflicts' && (
          <div className="space-y-6">
            {/* Conflicts View */}
            {renderConflictsView()}
          </div>
        )}

        {activeTab === 'optimize' && (
          <div className="space-y-6">
            {/* Optimization View */}
            {renderOptimizationView()}
          </div>
        )}
      </div>

      {/* Vehicle Detail Modal with VDV 261 */}
      {isVehicleModalOpen && selectedVehicle && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsVehicleModalOpen(false)
            }
          }}
        >
          <div 
            className={`rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto transition-colors ${
              isDark ? 'bg-slate-800' : 'bg-white'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className={`text-xl font-semibold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>Vehicle Details - {selectedVehicle.id}</h3>
                <p className={`text-sm transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>VDV 261 Preconditioning Control & Vehicle Management</p>
              </div>
              <button
                onClick={() => setIsVehicleModalOpen(false)}
                className={`p-2 rounded transition-colors ${
                  isDark ? 'hover:bg-slate-700' : 'hover:bg-gray-100'
                }`}
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Vehicle Information */}
              <div className={`rounded-lg p-4 border transition-colors ${
                isDark ? 'bg-slate-700 border-slate-600' : 'bg-gray-50 border-gray-200'
              }`}>
                <h4 className={`font-medium mb-4 transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>Vehicle Information</h4>
                
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className={`transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Vehicle ID:</span>
                      <span className={`ml-2 font-medium transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{selectedVehicle.id}</span>
                    </div>
                    <div>
                      <span className={`transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Type:</span>
                      <span className={`ml-2 font-medium transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{selectedVehicle.type}</span>
                    </div>
                    <div>
                      <span className={`transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Model:</span>
                      <span className={`ml-2 font-medium transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{selectedVehicle.model}</span>
                    </div>
                    <div>
                      <span className={`transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Status:</span>
                      <span className={`ml-2 px-2 py-1 rounded text-xs ${getVehicleStatusColor(selectedVehicle.status)}`}>
                        {selectedVehicle.status.toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <span className={`transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Current SOC:</span>
                      <span className={`ml-2 font-medium transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{selectedVehicle.currentSOC}%</span>
                    </div>
                    <div>
                      <span className={`transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>Target SOC:</span>
                      <span className={`ml-2 font-medium transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>{selectedVehicle.targetSOC}%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* VDV 261 Preconditioning Control */}
              <div className={`rounded-lg p-4 border transition-colors ${
                isDark ? 'bg-slate-700 border-slate-600' : 'bg-gray-50 border-gray-200'
              }`}>
                <h4 className={`font-medium mb-4 transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>VDV 261 Preconditioning Control</h4>
                
                <div className="space-y-4">
                  {/* Preconditioning Status */}
                  <div className="flex items-center justify-between">
                    <span className={`text-sm transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Preconditioning Status:</span>
                    <span className={`px-2 py-1 rounded text-xs ${getPreconditioningStatusColor(getPreconditioningStatus(selectedVehicle.id).status)}`}>
                      {getPreconditioningStatus(selectedVehicle.id).status.toUpperCase()}
                    </span>
                  </div>

                  {getPreconditioningStatus(selectedVehicle.id).status === 'active' && (
                    <div className={`p-3 rounded text-sm transition-colors ${
                      isDark ? 'bg-green-900/20 text-green-300' : 'bg-green-50 text-green-800'
                    }`}>
                      <div className="flex items-center space-x-2">
                        <FiThermometer className="w-4 h-4" />
                        <span>Target: {preconditioningSettings.targetTemperature}°C</span>
                      </div>
                      <div className="flex items-center space-x-2 mt-1">
                        <FiClock className="w-4 h-4" />
                        <span>Duration: {preconditioningSettings.duration} min</span>
                      </div>
                    </div>
                  )}

                  {/* Preconditioning Controls */}
                  <div className="flex space-x-2">
                    {getPreconditioningStatus(selectedVehicle.id).status !== 'active' ? (
                      <button 
                        onClick={() => startPreconditioning(selectedVehicle.id)}
                        className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center justify-center space-x-1"
                      >
                        <FiPlay className="w-3 h-3" />
                        <span>Start Preconditioning</span>
                      </button>
                    ) : (
                      <button 
                        onClick={() => stopPreconditioning(selectedVehicle.id)}
                        className="flex-1 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm flex items-center justify-center space-x-1"
                      >
                        <FiSquare className="w-3 h-3" />
                        <span>Stop Preconditioning</span>
                      </button>
                    )}
                    <button 
                      onClick={() => setPreconditioningModal(true)}
                      className="px-3 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 text-sm flex items-center justify-center"
                    >
                      <FiSettings className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={() => setIsVehicleModalOpen(false)}
                className="px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VDV 261 - Preconditioning Settings Modal */}
      {preconditioningModal && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPreconditioningModal(false)
            }
          }}
        >
          <div 
            className={`rounded-lg p-6 w-full max-w-4xl transition-colors ${
              isDark ? 'bg-slate-800' : 'bg-white'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className={`text-lg font-semibold transition-colors ${
                isDark ? 'text-white' : 'text-gray-900'
              }`}>VDV 261 Preconditioning Settings</h3>
              <button
                onClick={() => setPreconditioningModal(false)}
                className={`p-1 rounded transition-colors ${
                  isDark ? 'hover:bg-slate-700' : 'hover:bg-gray-100'
                }`}
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Target Temperature */}
              <div>
                <label className={`block text-sm font-medium mb-2 transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>
                  Target Temperature (°C)
                </label>
                <input
                  type="number"
                  value={preconditioningSettings.targetTemperature}
                  onChange={(e) => setPreconditioningSettings(prev => ({
                    ...prev,
                    targetTemperature: parseInt(e.target.value)
                  }))}
                  min="16"
                  max="30"
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                    isDark 
                      ? 'bg-slate-700 border-slate-600 text-white' 
                      : 'bg-white border-gray-300 text-gray-900'
                  }`}
                />
              </div>

              {/* Duration */}
              <div>
                <label className={`block text-sm font-medium mb-2 transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>
                  Duration (minutes)
                </label>
                <input
                  type="number"
                  value={preconditioningSettings.duration}
                  onChange={(e) => setPreconditioningSettings(prev => ({
                    ...prev,
                    duration: parseInt(e.target.value)
                  }))}
                  min="5"
                  max="120"
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                    isDark 
                      ? 'bg-slate-700 border-slate-600 text-white' 
                      : 'bg-white border-gray-300 text-gray-900'
                  }`}
                />
              </div>

              {/* Priority */}
              <div>
                <label className={`block text-sm font-medium mb-2 transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>
                  Priority
                </label>
                <select
                  value={preconditioningSettings.priority}
                  onChange={(e) => setPreconditioningSettings(prev => ({
                    ...prev,
                    priority: e.target.value
                  }))}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                    isDark 
                      ? 'bg-slate-700 border-slate-600 text-white' 
                      : 'bg-white border-gray-300 text-gray-900'
                  }`}
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                </select>
              </div>

              {/* Climate Controls */}
              <div className="space-y-2">
                <label className={`block text-sm font-medium transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>
                  Climate Controls
                </label>
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={preconditioningSettings.heatingEnabled}
                      onChange={(e) => setPreconditioningSettings(prev => ({
                        ...prev,
                        heatingEnabled: e.target.checked
                      }))}
                      className="mr-2"
                    />
                    <FiSun className="w-4 h-4 mr-2 text-orange-500" />
                    <span className={`text-sm transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Heating</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={preconditioningSettings.coolingEnabled}
                      onChange={(e) => setPreconditioningSettings(prev => ({
                        ...prev,
                        coolingEnabled: e.target.checked
                      }))}
                      className="mr-2"
                    />
                    <FiWind className="w-4 h-4 mr-2 text-blue-500" />
                    <span className={`text-sm transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Cooling</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={preconditioningSettings.ventilationEnabled}
                      onChange={(e) => setPreconditioningSettings(prev => ({
                        ...prev,
                        ventilationEnabled: e.target.checked
                      }))}
                      className="mr-2"
                    />
                    <FiWind className="w-4 h-4 mr-2 text-gray-500" />
                    <span className={`text-sm transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>Ventilation</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => setPreconditioningModal(false)}
                className="flex-1 px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setPreconditioningModal(false)
                  if (selectedVehicle) {
                    startPreconditioning(selectedVehicle.id)
                  }
                }}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Apply & Start
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VDV 463 - Charging Management System Modal */}
      {showVDV463Modal && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowVDV463Modal(false)
            }
          }}
        >
          <div 
            className={`rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto transition-colors ${
              isDark ? 'bg-slate-800' : 'bg-white'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className={`text-xl font-semibold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>VDV 463 - Charging Management System</h3>
                <p className={`text-sm transition-colors ${
                  isDark ? 'text-slate-400' : 'text-gray-600'
                }`}>Interface to charging management, depot management, and ITCS</p>
              </div>
              <button
                onClick={() => setShowVDV463Modal(false)}
                className={`p-2 rounded transition-colors ${
                  isDark ? 'hover:bg-slate-700' : 'hover:bg-gray-100'
                }`}
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Charging Requests Management */}
              <div className={`rounded-lg p-4 border transition-colors ${
                isDark ? 'bg-slate-700 border-slate-600' : 'bg-gray-50 border-gray-200'
              }`}>
                <div className="flex items-center justify-between mb-4">
                  <h4 className={`font-medium transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>Charging Requests</h4>
                  <button
                    onClick={fetchChargingRequests}
                    className={`px-3 py-1 rounded text-sm transition-colors ${
                      isDark ? 'bg-slate-600 hover:bg-slate-500' : 'bg-gray-200 hover:bg-gray-300'
                    }`}
                  >
                    <FiActivity className="w-4 h-4 inline mr-1" />
                    Refresh
                  </button>
                </div>

                <div className="space-y-3">
                  {chargingRequests.length === 0 ? (
                    <p className={`text-sm text-center py-4 transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-500'
                    }`}>No charging requests</p>
                  ) : (
                    chargingRequests.map((request) => (
                      <div key={request.id} className={`p-3 rounded border transition-colors ${
                        isDark ? 'bg-slate-600 border-slate-500' : 'bg-white border-gray-200'
                      }`}>
                        <div className="flex items-center justify-between mb-2">
                          <span className={`font-medium text-sm transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>{request.id}</span>
                          <span className={`px-2 py-1 rounded text-xs ${getRequestStatusColor(request.status)}`}>
                            {request.status.toUpperCase()}
                          </span>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                          <div>
                            <span className={`transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>Vehicle:</span>
                            <span className={`ml-1 font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{request.vehicleId}</span>
                          </div>
                          <div>
                            <span className={`transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>Power:</span>
                            <span className={`ml-1 font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{request.requestedPower} kW</span>
                          </div>
                          <div>
                            <span className={`transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>Duration:</span>
                            <span className={`ml-1 font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{request.estimatedDuration} min</span>
                          </div>
                          <div>
                            <span className={`transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>Priority:</span>
                            <span className={`ml-1 font-medium ${getPriorityColor(request.priority)}`}>
                              {request.priority.toUpperCase()}
                            </span>
                          </div>
                        </div>

                        {request.status === 'pending' && (
                          <div className="flex space-x-2">
                            <button
                              onClick={() => processChargingRequest(request.id, 'active')}
                              className="flex-1 px-3 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700 transition-colors"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => processChargingRequest(request.id, 'rejected')}
                              className="flex-1 px-3 py-1 bg-red-600 text-white rounded text-xs hover:bg-red-700 transition-colors"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Process Control & Monitoring */}
              <div className={`rounded-lg p-4 border transition-colors ${
                isDark ? 'bg-slate-700 border-slate-600' : 'bg-gray-50 border-gray-200'
              }`}>
                <h4 className={`font-medium mb-4 transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>Process Control & Monitoring</h4>

                <div className="space-y-4">
                  {/* System Status */}
                  <div className={`p-3 rounded border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500' : 'bg-white border-gray-200'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-sm font-medium transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>System Status</span>
                      <span className={`px-2 py-1 rounded text-xs ${
                        processControl.systemStatus === 'operational' 
                          ? (isDark ? 'bg-green-900/50 text-green-300' : 'bg-green-100 text-green-800')
                          : (isDark ? 'bg-red-900/50 text-red-300' : 'bg-red-100 text-red-800')
                      }`}>
                        {processControl.systemStatus.toUpperCase()}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Active Sessions:</span>
                        <span className={`ml-1 font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{processControl.activeSessions}</span>
                      </div>
                      <div>
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Queued Requests:</span>
                        <span className={`ml-1 font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{processControl.queuedRequests}</span>
                      </div>
                    </div>
                  </div>

                  {/* Preconditioning Coordination */}
                  <div className={`p-3 rounded border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500' : 'bg-white border-gray-200'
                  }`}>
                    <h5 className={`text-sm font-medium mb-2 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>Preconditioning Coordination</h5>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Active Preconditioning:</span>
                        <span className={`font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>2 vehicles</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Scheduled:</span>
                        <span className={`font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>5 vehicles</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Energy Consumption:</span>
                        <span className={`font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>45 kW</span>
                      </div>
                    </div>
                  </div>

                  {/* Interface Status */}
                  <div className={`p-3 rounded border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500' : 'bg-white border-gray-200'
                  }`}>
                    <h5 className={`text-sm font-medium mb-2 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>Interface Status</h5>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Depot Management (BMS):</span>
                        <span className={`px-2 py-1 rounded text-xs ${
                          isDark ? 'bg-green-900/50 text-green-300' : 'bg-green-100 text-green-800'
                        }`}>Connected</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>ITCS:</span>
                        <span className={`px-2 py-1 rounded text-xs ${
                          isDark ? 'bg-green-900/50 text-green-300' : 'bg-green-100 text-green-800'
                        }`}>Connected</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Last Sync:</span>
                        <span className={`font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>2 min ago</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={() => setShowVDV463Modal(false)}
                className="px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Optimization Results Modal */}
      {showOptimization && optimizationResults && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowOptimization(false)
            }
          }}
        >
          <div 
            className={`rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto transition-colors ${
              isDark ? 'bg-slate-800 border border-slate-700' : 'bg-white'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className={`text-2xl font-bold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>Charging Schedule Optimization</h2>
                <button
                  onClick={() => setShowOptimization(false)}
                  className={`p-2 rounded-lg transition-colors ${
                    isDark 
                      ? 'hover:bg-slate-700 text-slate-400' 
                      : 'hover:bg-gray-100 text-gray-600'
                  }`}
                >
                  <FiXCircle className="w-6 h-6" />
                </button>
              </div>

              {/* Optimization Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className={`p-4 rounded-lg border transition-colors ${
                  isDark ? 'bg-slate-700 border-slate-600' : 'bg-green-50 border-green-200'
                }`}>
                  <div className="flex items-center space-x-2 mb-2">
                    <FiDollarSign className="w-5 h-5 text-green-600" />
                    <span className={`font-semibold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>Total Savings</span>
                  </div>
                  <p className={`text-2xl font-bold text-green-600 transition-colors ${
                    isDark ? 'text-green-400' : 'text-green-600'
                  }`}>{optimizationResults.totalSavings}</p>
                </div>
                <div className={`p-4 rounded-lg border transition-colors ${
                  isDark ? 'bg-slate-700 border-slate-600' : 'bg-blue-50 border-blue-200'
                }`}>
                  <div className="flex items-center space-x-2 mb-2">
                    <FiTarget className="w-5 h-5 text-blue-600" />
                    <span className={`font-semibold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>CO₂ Reduction</span>
                  </div>
                  <p className={`text-2xl font-bold text-blue-600 transition-colors ${
                    isDark ? 'text-blue-400' : 'text-blue-600'
                  }`}>{optimizationResults.co2Reduction}</p>
                </div>
                <div className={`p-4 rounded-lg border transition-colors ${
                  isDark ? 'bg-slate-700 border-slate-600' : 'bg-purple-50 border-purple-200'
                }`}>
                  <div className="flex items-center space-x-2 mb-2">
                    <FiZap className="w-5 h-5 text-purple-600" />
                    <span className={`font-semibold transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>Grid Stability</span>
                  </div>
                  <p className={`text-2xl font-bold text-purple-600 transition-colors ${
                    isDark ? 'text-purple-400' : 'text-purple-600'
                  }`}>{optimizationResults.gridStability}</p>
                </div>
              </div>

              {/* Recommendations */}
              <div className={`rounded-lg border transition-colors ${
                isDark ? 'border-slate-700' : 'border-slate-200'
              }`}>
                <div className={`p-4 border-b transition-colors ${
                  isDark ? 'border-slate-700 bg-slate-700' : 'border-slate-200 bg-slate-50'
                }`}>
                  <h3 className={`font-semibold transition-colors ${
                    isDark ? 'text-white' : 'text-gray-900'
                  }`}>Optimization Recommendations</h3>
                </div>
                <div className="p-4">
                  {optimizationResults.recommendations.map((rec, index) => (
                    <div key={index} className={`p-4 rounded-lg mb-4 transition-colors ${
                      isDark ? 'bg-slate-700 border border-slate-600' : 'bg-slate-50 border border-slate-200'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <span className={`font-semibold transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>Vehicle {rec.vehicle}</span>
                        <span className="text-green-600 font-semibold">{rec.savings}</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className={`transition-colors ${
                            isDark ? 'text-slate-400' : 'text-gray-600'
                          }`}>Current: </span>
                          <span className={`transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>{rec.current}</span>
                        </div>
                        <div>
                          <span className={`transition-colors ${
                            isDark ? 'text-slate-400' : 'text-gray-600'
                          }`}>Optimized: </span>
                          <span className={`transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>{rec.optimized}</span>
                        </div>
                      </div>
                      <p className={`text-sm mt-2 transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-600'
                      }`}>{rec.reason}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-4 mt-6">
                <button
                  onClick={() => setShowOptimization(false)}
                  className={`px-4 py-2 rounded-lg transition-colors ${
                    isDark
                      ? 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    // Apply optimization logic here
                    setShowOptimization(false)
                  }}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  Apply Optimization
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  )
}
