import React, { useState, useEffect } from 'react'
import { FiTruck, FiBattery, FiZap, FiClock, FiTrendingUp, FiEdit3, FiTrash2, FiPlus, FiX, FiSearch, FiFilter, FiDownload, FiThermometer, FiWind, FiSun, FiMoon, FiPlay, FiPause, FiSquare, FiSettings } from 'react-icons/fi'
import { useTheme } from '../App'
import { useUser } from '../contexts/UserContext'
import SettingsButton from '../components/SettingsButton'
import { getApiUrl } from '../utils/api'

export default function Vehicles() {
  const [vehicles, setVehicles] = useState([])
  const [selectedVehicle, setSelectedVehicle] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [newVehicle, setNewVehicle] = useState({
    type: 'Virtual',
    licensePlate: '',
    comNo: '',
    vin: '',
    fuelType: 'Electric',
    mileage: '',
    hint: '',
    name: '',
    model: '',
    batterySize: 550,
    maxChargingPower: 150,
    supportsPausing: true
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [sortBy, setSortBy] = useState('name')
  const [sortOrder, setSortOrder] = useState('asc')
  const [initialLoading, setInitialLoading] = useState(true)
  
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
  const { isDark } = useTheme()
  const { hasPermission } = useUser()
  
  // Vehicles settings
  const [settings, setSettings] = useState({
    autoRefresh: true,
    refreshInterval: 30,
    showOfflineVehicles: true,
    defaultView: 'grid',
    enableNotifications: true
  })

  useEffect(() => {
    // Simulate initial data loading
    const loadVehiclesData = async () => {
      // Simulate API call delay
      setTimeout(() => {
        // Initialize mock vehicles data
        const mockVehicles = [
          {
            id: 1,
            name: 'Vehicle 1',
            model: 'Tesla Semi',
            macAddress: 'FO:00:39:87:50:11',
            licensePlate: 'ABC131',
            batterySize: 1000,
            maxChargingPower: 1000,
            supportsPausing: true,
            chargingSessions: 0,
            totalEnergyCharged: 2689,
            successRate: 98.5,
            firstSeen: '2024-01-15',
            avgChargePower: 350,
            avgSessionDuration: 45,
            avgChargeAmount: 16.5,
            status: 'available',
            notes: 'Primary delivery truck'
          },
          {
            id: 2,
            name: 'Vehicle 2',
            model: 'Volvo FH Electric',
            macAddress: 'FO:00:39:87:50:12',
            licensePlate: 'ABC132',
            batterySize: 550,
            maxChargingPower: 550,
            supportsPausing: true,
            chargingSessions: 0,
            totalEnergyCharged: 1247,
            successRate: 97.2,
            firstSeen: '2024-02-01',
            avgChargePower: 280,
            avgSessionDuration: 38,
            avgChargeAmount: 14.0,
            status: 'available',
            notes: 'Regional distribution'
          },
          {
            id: 3,
            name: 'Vehicle 3',
            model: 'Mercedes eActros',
            macAddress: 'FO:00:39:87:50:13',
            licensePlate: 'ABC133',
            batterySize: 550,
            maxChargingPower: 400,
            supportsPausing: true,
            chargingSessions: 0,
            totalEnergyCharged: 2189,
            successRate: 99.1,
            firstSeen: '2024-01-20',
            avgChargePower: 320,
            avgSessionDuration: 42,
            avgChargeAmount: 14.0,
            status: 'maintenance',
            notes: 'Long-haul operations'
          },
          {
            id: 4,
            name: 'Vehicle 4',
            model: 'Scania R 450',
            macAddress: 'FO:00:39:87:50:14',
            licensePlate: 'ABC134',
            batterySize: 550,
            maxChargingPower: 550,
            supportsPausing: true,
            chargingSessions: 0,
            totalEnergyCharged: 2847,
            successRate: 96.8,
            firstSeen: '2024-01-10',
            avgChargePower: 380,
            avgSessionDuration: 40,
            avgChargeAmount: 14.0,
            status: 'available',
            notes: 'Urban delivery'
          },
          {
            id: 5,
            name: 'Vehicle 5',
            model: 'MAN eTGS',
            macAddress: 'FO:00:39:87:50:15',
            licensePlate: 'ABC135',
            batterySize: 550,
            maxChargingPower: 550,
            supportsPausing: true,
            chargingSessions: 0,
            totalEnergyCharged: 2492,
            successRate: 98.9,
            firstSeen: '2024-01-25',
            avgChargePower: 360,
            avgSessionDuration: 41,
            avgChargeAmount: 14.0,
            status: 'available',
            notes: 'Intercity transport'
          }
        ]
        setVehicles(mockVehicles)
        setInitialLoading(false)
      }, 1000)
    }
    
    loadVehiclesData()
  }, [])

  const filteredVehicles = vehicles
    .filter(vehicle => {
      const matchesSearch = vehicle.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           vehicle.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           vehicle.licensePlate.toLowerCase().includes(searchTerm.toLowerCase())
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

  const getStatusColor = (status) => {
    if (isDark) {
      switch (status) {
        case 'available': return 'bg-green-900/50 text-green-300'
        case 'charging': return 'bg-blue-900/50 text-blue-300'
        case 'maintenance': return 'bg-yellow-900/50 text-yellow-300'
        case 'offline': return 'bg-red-900/50 text-red-300'
        default: return 'bg-gray-800 text-gray-300'
      }
    } else {
      switch (status) {
        case 'available': return 'bg-green-100 text-green-800'
        case 'charging': return 'bg-blue-100 text-blue-800'
        case 'maintenance': return 'bg-yellow-100 text-yellow-800'
        case 'offline': return 'bg-red-100 text-red-800'
        default: return 'bg-gray-100 text-gray-800'
      }
    }
  }

  const handleEditVehicle = (vehicle) => {
    setSelectedVehicle(vehicle)
    setIsModalOpen(true)
  }

  // Vehicles settings configuration
  const vehiclesSettings = [
    {
      label: 'Auto Refresh',
      description: 'Automatically refresh vehicle data',
      type: 'toggle',
      value: settings.autoRefresh,
      onChange: (value) => setSettings(prev => ({ ...prev, autoRefresh: value }))
    },
    {
      label: 'Refresh Interval',
      description: 'How often to refresh data (seconds)',
      type: 'select',
      value: settings.refreshInterval,
      onChange: (value) => setSettings(prev => ({ ...prev, refreshInterval: parseInt(value) })),
      options: [
        { value: 15, label: '15 seconds' },
        { value: 30, label: '30 seconds' },
        { value: 60, label: '1 minute' },
        { value: 300, label: '5 minutes' }
      ]
    },
    {
      label: 'Show Offline Vehicles',
      description: 'Display vehicles that are currently offline',
      type: 'toggle',
      value: settings.showOfflineVehicles,
      onChange: (value) => setSettings(prev => ({ ...prev, showOfflineVehicles: value }))
    },
    {
      label: 'Default View',
      description: 'Default layout for vehicle display',
      type: 'select',
      value: settings.defaultView,
      onChange: (value) => setSettings(prev => ({ ...prev, defaultView: value })),
      options: [
        { value: 'grid', label: 'Grid View' },
        { value: 'list', label: 'List View' }
      ]
    },
    {
      label: 'Enable Notifications',
      description: 'Show alerts for vehicle status changes',
      type: 'toggle',
      value: settings.enableNotifications,
      onChange: (value) => setSettings(prev => ({ ...prev, enableNotifications: value }))
    }
  ]

  const handleDeleteVehicle = (vehicleId) => {
    if (window.confirm('Are you sure you want to delete this vehicle?')) {
      setVehicles(prev => prev.filter(v => v.id !== vehicleId))
    }
  }

  const handleSaveVehicle = (updatedVehicle) => {
    setVehicles(prev => prev.map(v => v.id === updatedVehicle.id ? updatedVehicle : v))
    setIsModalOpen(false)
    setSelectedVehicle(null)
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

  if (initialLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center transition-colors ${
        isDark ? 'bg-slate-900' : 'bg-gray-50'
      }`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className={`mt-4 transition-colors ${
            isDark ? 'text-slate-300' : 'text-gray-600'
          }`}>Loading Vehicles...</p>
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
          <div>
            <h1 className={`text-2xl font-semibold transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Vehicle Fleet Management</h1>
            <p className={`transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>Monitor and manage all electric vehicles in your fleet</p>
          </div>
          <div className="flex items-center space-x-4">
            <SettingsButton 
              settings={vehiclesSettings}
              hasAccess={hasPermission('vehiclesSettings')}
              className="border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <button className="px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 flex items-center gap-2">
              <FiDownload className="w-4 h-4" />
              Export Data
            </button>
            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
            >
              <FiPlus className="w-4 h-4" />
              Add Vehicle
            </button>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className={`border-b px-6 py-4 transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="relative">
              <FiSearch className={`absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 transition-colors ${
                isDark ? 'text-slate-400' : 'text-gray-400'
              }`} />
              <input
                type="text"
                placeholder="Search vehicles..."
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
              <option value="available">Available</option>
              <option value="charging">Charging</option>
              <option value="maintenance">Maintenance</option>
              <option value="offline">Offline</option>
            </select>
          </div>
          <div className="flex items-center space-x-2">
            <span className={`text-sm transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={`px-3 py-2 border rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent text-sm transition-colors ${
                isDark 
                  ? 'bg-slate-700 border-slate-600 text-white' 
                  : 'bg-white border-gray-300 text-gray-900'
              }`}
            >
              <option value="name">Name</option>
              <option value="model">Model</option>
              <option value="batterySize">Battery Size</option>
              <option value="chargingSessions">Sessions</option>
              <option value="totalEnergyCharged">Energy</option>
            </select>
            <button
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              className={`p-2 border rounded-lg transition-colors ${
                isDark 
                  ? 'border-slate-600 hover:bg-slate-700 text-slate-300' 
                  : 'border-gray-300 hover:bg-gray-50 text-gray-600'
              }`}
            >
              <FiTrendingUp className={`w-4 h-4 ${sortOrder === 'desc' ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Vehicles Table */}
      <div className="p-6">
        <div className={`rounded-xl shadow-sm border overflow-hidden transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className={`transition-colors ${
                isDark ? 'bg-slate-700' : 'bg-slate-50'
              }`}>
                <tr>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Vehicle
                  </th>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Model
                  </th>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Battery Size
                  </th>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Max Charging Power
                  </th>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Supports Pausing
                  </th>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Charging Sessions
                  </th>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Total Energy
                  </th>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Status
                  </th>
                  <th className={`px-6 py-3 text-left text-xs font-medium uppercase tracking-wider transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-500'
                  }`}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className={`divide-y transition-colors ${
                isDark ? 'bg-slate-800 divide-slate-600' : 'bg-white divide-gray-200'
              }`}>
                {filteredVehicles.map((vehicle) => (
                  <tr key={vehicle.id} className={`cursor-pointer transition-colors ${
                    isDark ? 'hover:bg-slate-700' : 'hover:bg-slate-50'
                  }`} onClick={() => handleEditVehicle(vehicle)}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10">
                          <div className={`h-10 w-10 rounded-full flex items-center justify-center transition-colors ${
                            isDark ? 'bg-slate-600' : 'bg-slate-100'
                          }`}>
                            <FiTruck className={`h-5 w-5 transition-colors ${
                              isDark ? 'text-slate-300' : 'text-slate-600'
                            }`} />
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className={`text-sm font-medium transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>{vehicle.name}</div>
                          <div className={`text-sm transition-colors ${
                            isDark ? 'text-slate-400' : 'text-gray-500'
                          }`}>{vehicle.licensePlate}</div>
                        </div>
                      </div>
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {vehicle.model}
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {vehicle.batterySize} kWh
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {vehicle.maxChargingPower} kW
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ${
                        vehicle.supportsPausing 
                          ? (isDark ? 'bg-green-900/50 text-green-300' : 'bg-green-100 text-green-800')
                          : (isDark ? 'bg-red-900/50 text-red-300' : 'bg-red-100 text-red-800')
                      }`}>
                        {vehicle.supportsPausing ? 'Yes' : 'No'}
                      </span>
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {vehicle.chargingSessions}
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {vehicle.totalEnergyCharged} kWh
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(vehicle.status)}`}>
                        {vehicle.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleEditVehicle(vehicle)
                          }}
                          className={`p-1 transition-colors ${
                            isDark 
                              ? 'text-slate-400 hover:text-slate-200' 
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <FiEdit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteVehicle(vehicle.id)
                          }}
                          className={`p-1 transition-colors ${
                            isDark 
                              ? 'text-red-400 hover:text-red-300' 
                              : 'text-red-600 hover:text-red-900'
                          }`}
                        >
                          <FiTrash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Vehicle Detail Modal */}
      {isModalOpen && selectedVehicle && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsModalOpen(false)
            }
          }}
        >
          <div 
            className={`rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto transition-colors ${
              isDark ? 'bg-slate-800' : 'bg-white'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className={`text-2xl font-semibold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>{selectedVehicle.name}</h2>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className={`p-2 rounded-full transition-colors ${
                    isDark 
                      ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-700' 
                      : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <FiX className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Vehicle Information */}
                <div className="space-y-6">
                  <div className={`rounded-lg p-4 transition-colors ${
                    isDark ? 'bg-slate-700' : 'bg-slate-50'
                  }`}>
                    <h3 className={`font-medium mb-3 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>VEHICLE</h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>MAC addresses:</span>
                        <span className={`font-medium font-mono transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{selectedVehicle.macAddress}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Name:</span>
                        <span className={`font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{selectedVehicle.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>EV model:</span>
                        <span className={`font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{selectedVehicle.model}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>License plate:</span>
                        <span className={`font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{selectedVehicle.licensePlate}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Notes:</span>
                        <span className={`font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{selectedVehicle.notes || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Battery size (kWh):</span>
                        <span className={`font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{selectedVehicle.batterySize} kWh</span>
                      </div>
                    </div>
                  </div>

                  <div className={`rounded-lg p-4 transition-colors ${
                    isDark ? 'bg-slate-700' : 'bg-slate-50'
                  }`}>
                    <h3 className={`font-medium mb-3 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>CHARGE PARAMETERS</h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Max. charge power (indicative):</span>
                        <span className={`font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{selectedVehicle.maxChargingPower} kW</span>
                      </div>
                      <div className="flex justify-between">
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-600'
                        }`}>Supports pausing & resuming:</span>
                        <span className={`font-medium transition-colors ${
                          isDark ? 'text-white' : 'text-gray-900'
                        }`}>{selectedVehicle.supportsPausing ? 'Yes' : 'No'}</span>
                      </div>
                    </div>
                    <div className="mt-4 space-y-2">
                      {/* VDV 261 - Preconditioning Control */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className={`text-sm font-medium transition-colors ${
                            isDark ? 'text-white' : 'text-gray-900'
                          }`}>VDV 261 Preconditioning</span>
                          <span className={`px-2 py-1 rounded text-xs ${getPreconditioningStatusColor(getPreconditioningStatus(selectedVehicle.id).status)}`}>
                            {getPreconditioningStatus(selectedVehicle.id).status.toUpperCase()}
                          </span>
                        </div>
                        
                        {getPreconditioningStatus(selectedVehicle.id).status === 'active' && (
                          <div className={`p-2 rounded text-xs transition-colors ${
                            isDark ? 'bg-green-900/20 text-green-300' : 'bg-green-50 text-green-800'
                          }`}>
                            <div className="flex items-center space-x-2">
                              <FiThermometer className="w-3 h-3" />
                              <span>Target: {preconditioningSettings.targetTemperature}°C</span>
                            </div>
                            <div className="flex items-center space-x-2 mt-1">
                              <FiClock className="w-3 h-3" />
                              <span>Duration: {preconditioningSettings.duration} min</span>
                            </div>
                          </div>
                        )}
                        
                        <div className="flex space-x-2">
                          {getPreconditioningStatus(selectedVehicle.id).status !== 'active' ? (
                            <button 
                              onClick={() => startPreconditioning(selectedVehicle.id)}
                              className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center justify-center space-x-1"
                            >
                              <FiPlay className="w-3 h-3" />
                              <span>Start</span>
                            </button>
                          ) : (
                            <button 
                              onClick={() => stopPreconditioning(selectedVehicle.id)}
                              className="flex-1 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm flex items-center justify-center space-x-1"
                            >
                              <FiSquare className="w-3 h-3" />
                              <span>Stop</span>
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
                      
                      <button className="w-full px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 text-sm">
                        EDIT
                      </button>
                    </div>
                  </div>
                </div>

                {/* Statistics */}
                <div className="space-y-6">
                  <div className={`rounded-lg p-4 transition-colors ${
                    isDark ? 'bg-slate-700' : 'bg-slate-50'
                  }`}>
                    <h3 className={`font-medium mb-3 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>STATISTICS</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <h4 className={`text-sm font-medium mb-2 transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-700'
                        }`}>TOTAL</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className={`transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>Charging sessions:</span>
                            <span className={`font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{selectedVehicle.chargingSessions}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className={`transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>kWh charged:</span>
                            <span className={`font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{selectedVehicle.totalEnergyCharged}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className={`transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>Success rate:</span>
                            <span className={`font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{selectedVehicle.successRate}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className={`transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>First seen:</span>
                            <span className={`font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{selectedVehicle.firstSeen}</span>
                          </div>
                        </div>
                      </div>
                      <div>
                        <h4 className={`text-sm font-medium mb-2 transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-700'
                        }`}>PER SESSION</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className={`transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>Avg. charge power:</span>
                            <span className={`font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{selectedVehicle.avgChargePower} kW</span>
                          </div>
                          <div className="flex justify-between">
                            <span className={`transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>Avg. session:</span>
                            <span className={`font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{selectedVehicle.avgSessionDuration} min</span>
                          </div>
                          <div className="flex justify-between">
                            <span className={`transition-colors ${
                              isDark ? 'text-slate-400' : 'text-gray-600'
                            }`}>Avg. charge:</span>
                            <span className={`font-medium transition-colors ${
                              isDark ? 'text-white' : 'text-gray-900'
                            }`}>{selectedVehicle.avgChargeAmount} kWh</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className={`rounded-lg p-4 transition-colors ${
                    isDark ? 'bg-slate-700' : 'bg-slate-50'
                  }`}>
                    <h3 className={`font-medium mb-3 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>RECENT SESSIONS</h3>
                    <div className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-500'
                    }`}>
                      <div className={`flex items-center justify-between cursor-pointer p-2 rounded transition-colors ${
                        isDark ? 'hover:bg-slate-600' : 'hover:bg-slate-100'
                      }`}>
                        <span>View recent charging sessions</span>
                        <span className="text-xs">▼</span>
                      </div>
                    </div>
                  </div>

                  <div className={`rounded-lg p-4 transition-colors ${
                    isDark ? 'bg-slate-700' : 'bg-slate-50'
                  }`}>
                    <h3 className={`font-medium mb-3 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>RELATED</h3>
                    <div className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-500'
                    }`}>
                      <div className={`flex items-center justify-between cursor-pointer p-2 rounded transition-colors ${
                        isDark ? 'hover:bg-slate-600' : 'hover:bg-slate-100'
                      }`}>
                        <span>View related vehicles</span>
                        <span className="text-xs">▼</span>
                      </div>
                    </div>
                  </div>

                  <div className={`rounded-lg p-4 transition-colors ${
                    isDark ? 'bg-slate-700' : 'bg-slate-50'
                  }`}>
                    <h3 className={`font-medium mb-3 transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>CHARGE SCHEDULING</h3>
                    <div className={`text-sm transition-colors ${
                      isDark ? 'text-slate-400' : 'text-gray-500'
                    }`}>
                      <div className={`flex items-center justify-between cursor-pointer p-2 rounded transition-colors ${
                        isDark ? 'hover:bg-slate-600' : 'hover:bg-slate-100'
                      }`}>
                        <span>Manage charging schedules</span>
                        <span className="text-xs">▼</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Vehicle Modal */}
      {isAddModalOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsAddModalOpen(false)
            }
          }}
        >
          <div 
            className={`rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto transition-colors ${
              isDark ? 'bg-slate-800' : 'bg-white'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className={`text-xl font-semibold transition-colors ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}>Create vehicle</h2>
                <button 
                  onClick={() => setIsAddModalOpen(false)}
                  className={`p-2 rounded-full transition-colors ${
                    isDark 
                      ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-700' 
                      : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <FiX className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={(e) => {
                e.preventDefault()
                // Add the new vehicle
                const vehicleToAdd = {
                  id: vehicles.length + 1,
                  name: newVehicle.name || `Vehicle ${vehicles.length + 1}`,
                  model: newVehicle.model || 'Unknown Model',
                  licensePlate: newVehicle.licensePlate,
                  macAddress: `FO:00:39:87:50:${(vehicles.length + 16).toString().padStart(2, '0')}`,
                  batterySize: newVehicle.batterySize,
                  maxChargingPower: newVehicle.maxChargingPower,
                  supportsPausing: newVehicle.supportsPausing,
                  chargingSessions: 0,
                  totalEnergyCharged: 0,
                  successRate: 0,
                  firstSeen: new Date().toISOString().split('T')[0],
                  avgChargePower: 0,
                  avgSessionDuration: 0,
                  avgChargeAmount: 0,
                  status: 'available',
                  notes: newVehicle.hint,
                  vin: newVehicle.vin,
                  comNo: newVehicle.comNo,
                  type: newVehicle.type,
                  fuelType: newVehicle.fuelType,
                  mileage: newVehicle.mileage
                }
                setVehicles(prev => [...prev, vehicleToAdd])
                setIsAddModalOpen(false)
                // Reset form
                setNewVehicle({
                  type: 'Virtual',
                  licensePlate: '',
                  comNo: '',
                  vin: '',
                  fuelType: 'Electric',
                  mileage: '',
                  hint: '',
                  name: '',
                  model: '',
                  batterySize: 550,
                  maxChargingPower: 150,
                  supportsPausing: true
                })
              }} className="space-y-4">
                {/* Type */}
                <div>
                  <label className={`block text-sm font-medium mb-1 transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>
                    Type *
                  </label>
                  <select
                    required
                    value={newVehicle.type}
                    onChange={(e) => setNewVehicle(prev => ({ ...prev, type: e.target.value }))}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                      isDark 
                        ? 'bg-slate-700 border-slate-600 text-white' 
                        : 'bg-white border-gray-300 text-gray-900'
                    }`}
                  >
                    <option value="Virtual">Virtual</option>
                    <option value="Physical">Physical</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </div>

                {/* License Plate */}
                <div>
                  <label className={`block text-sm font-medium mb-1 transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>
                    License plate *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="MX"
                    value={newVehicle.licensePlate}
                    onChange={(e) => setNewVehicle(prev => ({ ...prev, licensePlate: e.target.value.toUpperCase() }))}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                      isDark 
                        ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
                    }`}
                  />
                </div>

                {/* Com. No. */}
                <div>
                  <label className={`block text-sm font-medium mb-1 transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>
                    Com. No.
                  </label>
                  <input
                    type="text"
                    placeholder="Communication Number"
                    value={newVehicle.comNo}
                    onChange={(e) => setNewVehicle(prev => ({ ...prev, comNo: e.target.value }))}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                      isDark 
                        ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
                    }`}
                  />
                </div>

                {/* VIN */}
                <div>
                  <label className={`block text-sm font-medium mb-1 transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>
                    VIN *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Vehicle Identification Number"
                    value={newVehicle.vin}
                    onChange={(e) => setNewVehicle(prev => ({ ...prev, vin: e.target.value.toUpperCase() }))}
                    maxLength={17}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                      isDark 
                        ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
                    }`}
                  />
                </div>

                {/* Fuel Type */}
                <div>
                  <label className={`block text-sm font-medium mb-1 transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>
                    Fuel type *
                  </label>
                  <select
                    required
                    value={newVehicle.fuelType}
                    onChange={(e) => setNewVehicle(prev => ({ ...prev, fuelType: e.target.value }))}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                      isDark 
                        ? 'bg-slate-700 border-slate-600 text-white' 
                        : 'bg-white border-gray-300 text-gray-900'
                    }`}
                  >
                    <option value="Electric">⚡ Electric</option>
                    <option value="Hybrid">🔋 Hybrid</option>
                    <option value="Diesel">🛢️ Diesel</option>
                    <option value="Petrol">⛽ Petrol</option>
                    <option value="Hydrogen">💨 Hydrogen</option>
                  </select>
                </div>

                {/* Mileage */}
                <div>
                  <label className={`block text-sm font-medium mb-1 transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>
                    Mileage
                  </label>
                  <input
                    type="number"
                    placeholder="Current mileage (km)"
                    value={newVehicle.mileage}
                    onChange={(e) => setNewVehicle(prev => ({ ...prev, mileage: e.target.value }))}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                      isDark 
                        ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
                    }`}
                  />
                </div>

                {/* Hint/Notes */}
                <div>
                  <label className={`block text-sm font-medium mb-1 transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>
                    Hint
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Additional notes or hints about this vehicle..."
                    value={newVehicle.hint}
                    onChange={(e) => setNewVehicle(prev => ({ ...prev, hint: e.target.value }))}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                      isDark 
                        ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
                    }`}
                  />
                </div>

                {/* Advanced Fields (Optional) */}
                <div className="border-t pt-4 space-y-4">
                  <h3 className={`text-sm font-semibold transition-colors ${
                    isDark ? 'text-slate-300' : 'text-gray-700'
                  }`}>Optional Vehicle Details</h3>
                  
                  {/* Name */}
                  <div>
                    <label className={`block text-sm font-medium mb-1 transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>
                      Vehicle Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Fleet Vehicle 1"
                      value={newVehicle.name}
                      onChange={(e) => setNewVehicle(prev => ({ ...prev, name: e.target.value }))}
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                        isDark 
                          ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
                      }`}
                    />
                  </div>

                  {/* Model */}
                  <div>
                    <label className={`block text-sm font-medium mb-1 transition-colors ${
                      isDark ? 'text-slate-300' : 'text-gray-700'
                    }`}>
                      Model
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Tesla Model 3"
                      value={newVehicle.model}
                      onChange={(e) => setNewVehicle(prev => ({ ...prev, model: e.target.value }))}
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                        isDark 
                          ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
                      }`}
                    />
                  </div>

                  {/* Battery Size (for electric vehicles) */}
                  {newVehicle.fuelType === 'Electric' && (
                    <div>
                      <label className={`block text-sm font-medium mb-1 transition-colors ${
                        isDark ? 'text-slate-300' : 'text-gray-700'
                      }`}>
                        Battery Size (kWh)
                      </label>
                      <input
                        type="number"
                        value={newVehicle.batterySize}
                        onChange={(e) => setNewVehicle(prev => ({ ...prev, batterySize: parseInt(e.target.value) }))}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                          isDark 
                            ? 'bg-slate-700 border-slate-600 text-white' 
                            : 'bg-white border-gray-300 text-gray-900'
                        }`}
                      />
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex space-x-3 pt-4 border-t">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                      isDark 
                        ? 'bg-slate-700 text-white hover:bg-slate-600' 
                        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
                  >
                    Apply
                  </button>
                </div>
              </form>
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
                  // Apply settings to current vehicle if selected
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
    </div>
  )
}
