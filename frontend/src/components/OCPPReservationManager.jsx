import React, { useState, useEffect } from 'react'
import { FiCalendar, FiPlus, FiTrash2, FiRefreshCw, FiClock, FiUser, FiMapPin, FiCheckCircle, FiXCircle, FiAlertCircle } from 'react-icons/fi'
import { getApiUrl } from '../utils/api'

export default function OCPPReservationManager({ isDark }) {
  const [reservations, setReservations] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [selectedChargePoint, setSelectedChargePoint] = useState('SIM-001')
  const [selectedConnector, setSelectedConnector] = useState(1)
  const [stats, setStats] = useState({})
  const [availableSlots, setAvailableSlots] = useState([])
  const [newReservation, setNewReservation] = useState({
    connectorId: 1,
    expiryDate: '',
    idTag: '',
    parentIdTag: '',
    startTime: '',
    endTime: ''
  })

  useEffect(() => {
    loadReservations()
  }, [])

  useEffect(() => {
    if (selectedChargePoint && selectedConnector) {
      loadAvailableSlots()
    }
  }, [selectedChargePoint, selectedConnector])

  const loadReservations = async () => {
    try {
      setLoading(true)
      const response = await fetch(getApiUrl('/api/ocpp/reservations'))
      if (response.ok) {
        const data = await response.json()
        setReservations(data.reservations || [])
        setStats(data.stats || {})
      }
    } catch (error) {
      console.error('Error loading reservations:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadAvailableSlots = async () => {
    try {
      const today = new Date().toISOString().split('T')[0]
      const response = await fetch(getApiUrl(`/api/ocpp/reservations/${selectedChargePoint}/availability?connectorId=${selectedConnector}&date=${today}&duration=60`))
      if (response.ok) {
        const data = await response.json()
        setAvailableSlots(data.availableSlots || [])
      }
    } catch (error) {
      console.error('Error loading available slots:', error)
    }
  }

  const createReservation = async (e) => {
    e.preventDefault()
    try {
      const response = await fetch(getApiUrl('/api/ocpp/reservations'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chargePointId: selectedChargePoint,
          connectorId: newReservation.connectorId,
          expiryDate: newReservation.expiryDate,
          idTag: newReservation.idTag,
          parentIdTag: newReservation.parentIdTag || null
        })
      })

      if (response.ok) {
        await loadReservations()
        setNewReservation({
          connectorId: 1,
          expiryDate: '',
          idTag: '',
          parentIdTag: '',
          startTime: '',
          endTime: ''
        })
        setShowAddForm(false)
      } else {
        const error = await response.json()
        alert(`Error: ${error.message}`)
      }
    } catch (error) {
      console.error('Error creating reservation:', error)
      alert('Failed to create reservation')
    }
  }

  const createTimeSlotReservation = async (startTime, endTime) => {
    try {
      const response = await fetch(getApiUrl('/api/ocpp/reservations/time-slot'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chargePointId: selectedChargePoint,
          connectorId: selectedConnector,
          startTime,
          endTime,
          idTag: newReservation.idTag,
          parentIdTag: newReservation.parentIdTag || null
        })
      })

      if (response.ok) {
        await loadReservations()
        await loadAvailableSlots()
        setNewReservation(prev => ({ ...prev, idTag: '', parentIdTag: '' }))
      } else {
        const error = await response.json()
        alert(`Error: ${error.message}`)
      }
    } catch (error) {
      console.error('Error creating time slot reservation:', error)
      alert('Failed to create time slot reservation')
    }
  }

  const cancelReservation = async (reservationId) => {
    if (!confirm('Are you sure you want to cancel this reservation?')) {
      return
    }

    try {
      const reservation = reservations.find(r => r.id === reservationId)
      if (!reservation) {
        alert('Reservation not found')
        return
      }

      const response = await fetch(getApiUrl(`/api/ocpp/reservations/${reservationId}`), {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chargePointId: reservation.chargePointId
        })
      })

      if (response.ok) {
        await loadReservations()
        await loadAvailableSlots()
      } else {
        const error = await response.json()
        alert(`Error: ${error.message}`)
      }
    } catch (error) {
      console.error('Error cancelling reservation:', error)
      alert('Failed to cancel reservation')
    }
  }

  const getReservationStatusIcon = (reservation) => {
    const now = new Date()
    const expiryDate = new Date(reservation.expiryDate)

    if (reservation.status === 'Cancelled') {
      return <FiXCircle className="w-4 h-4 text-red-500" title="Cancelled" />
    } else if (reservation.status === 'Expired') {
      return <FiAlertCircle className="w-4 h-4 text-orange-500" title="Expired" />
    } else if (expiryDate <= now) {
      return <FiAlertCircle className="w-4 h-4 text-orange-500" title="Expired" />
    } else {
      return <FiCheckCircle className="w-4 h-4 text-green-500" title="Active" />
    }
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'Unknown'
    return new Date(dateString).toLocaleString()
  }

  const formatTimeSlot = (start, end) => {
    const startTime = new Date(start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const endTime = new Date(end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    return `${startTime} - ${endTime}`
  }

  if (loading) {
    return (
      <div className={`p-6 rounded-lg border transition-colors ${
        isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-center">
          <FiRefreshCw className="w-6 h-6 animate-spin text-blue-500" />
          <span className={`ml-2 transition-colors ${
            isDark ? 'text-slate-300' : 'text-gray-600'
          }`}>Loading reservations...</span>
        </div>
      </div>
    )
  }

  return (
    <div className={`p-6 rounded-lg border transition-colors ${
      isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
    }`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <FiCalendar className={`w-6 h-6 transition-colors ${
            isDark ? 'text-blue-400' : 'text-blue-600'
          }`} />
          <h2 className={`text-xl font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>OCPP Reservation Management</h2>
        </div>
        
        <div className="flex items-center space-x-3">
          <select
            value={selectedChargePoint}
            onChange={(e) => setSelectedChargePoint(e.target.value)}
            className={`px-3 py-2 rounded-lg border transition-colors ${
              isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
            }`}
          >
            <option value="SIM-001">SIM-001</option>
            <option value="SIM-002">SIM-002</option>
            <option value="SIM-003">SIM-003</option>
            <option value="SIM-004">SIM-004</option>
            <option value="SIM-005">SIM-005</option>
            <option value="LEGACY-001">LEGACY-001</option>
            <option value="LEGACY-002">LEGACY-002</option>
          </select>
          
          <select
            value={selectedConnector}
            onChange={(e) => setSelectedConnector(parseInt(e.target.value))}
            className={`px-3 py-2 rounded-lg border transition-colors ${
              isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
            }`}
          >
            <option value={1}>Connector 1</option>
            <option value={2}>Connector 2</option>
            <option value={3}>Connector 3</option>
            <option value={4}>Connector 4</option>
          </select>
          
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className={`px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 ${
              isDark ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-blue-500 text-white hover:bg-blue-600'
            }`}
          >
            <FiPlus className="w-4 h-4" />
            <span>New Reservation</span>
          </button>
          
          <button
            onClick={loadReservations}
            className={`px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 ${
              isDark ? 'bg-slate-600 text-white hover:bg-slate-700' : 'bg-slate-500 text-white hover:bg-slate-600'
            }`}
          >
            <FiRefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Statistics */}
      {stats.totalReservations > 0 && (
        <div className={`mb-6 p-4 rounded-lg border transition-colors ${
          isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
        }`}>
          <h3 className={`text-lg font-medium mb-3 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Reservation Statistics</h3>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-blue-400' : 'text-blue-600'
              }`}>
                {stats.totalReservations}
              </div>
              <div className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-600'
              }`}>
                Total Reservations
              </div>
            </div>
            
            <div className="text-center">
              <div className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-green-400' : 'text-green-600'
              }`}>
                {stats.activeReservations || 0}
              </div>
              <div className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-600'
              }`}>
                Active
              </div>
            </div>
            
            <div className="text-center">
              <div className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-orange-400' : 'text-orange-600'
              }`}>
                {stats.expiredReservations || 0}
              </div>
              <div className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-600'
              }`}>
                Expired
              </div>
            </div>
            
            <div className="text-center">
              <div className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-red-400' : 'text-red-600'
              }`}>
                {stats.cancelledReservations || 0}
              </div>
              <div className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-600'
              }`}>
                Cancelled
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Reservation Form */}
      {showAddForm && (
        <div className={`mb-6 p-4 rounded-lg border transition-colors ${
          isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
        }`}>
          <h3 className={`text-lg font-medium mb-4 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Create New Reservation</h3>
          
          <form onSubmit={createReservation} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={`block text-sm font-medium mb-2 transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>
                  Connector ID
                </label>
                <select
                  value={newReservation.connectorId}
                  onChange={(e) => setNewReservation(prev => ({ ...prev, connectorId: parseInt(e.target.value) }))}
                  className={`w-full px-3 py-2 rounded-lg border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
                  }`}
                >
                  <option value={1}>Connector 1</option>
                  <option value={2}>Connector 2</option>
                  <option value={3}>Connector 3</option>
                  <option value={4}>Connector 4</option>
                </select>
              </div>
              
              <div>
                <label className={`block text-sm font-medium mb-2 transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>
                  Expiry Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={newReservation.expiryDate}
                  onChange={(e) => setNewReservation(prev => ({ ...prev, expiryDate: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-lg border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
                  }`}
                  required
                />
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={`block text-sm font-medium mb-2 transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>
                  ID Tag
                </label>
                <input
                  type="text"
                  value={newReservation.idTag}
                  onChange={(e) => setNewReservation(prev => ({ ...prev, idTag: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-lg border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
                  }`}
                  placeholder="USER001"
                  required
                />
              </div>
              
              <div>
                <label className={`block text-sm font-medium mb-2 transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>
                  Parent ID Tag (Optional)
                </label>
                <input
                  type="text"
                  value={newReservation.parentIdTag}
                  onChange={(e) => setNewReservation(prev => ({ ...prev, parentIdTag: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-lg border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
                  }`}
                  placeholder="PARENT001"
                />
              </div>
            </div>
            
            <div className="flex space-x-3">
              <button
                type="submit"
                className={`px-4 py-2 rounded-lg transition-colors ${
                  isDark ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-green-500 text-white hover:bg-green-600'
                }`}
              >
                Create Reservation
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false)
                  setNewReservation({
                    connectorId: 1,
                    expiryDate: '',
                    idTag: '',
                    parentIdTag: '',
                    startTime: '',
                    endTime: ''
                  })
                }}
                className={`px-4 py-2 rounded-lg border transition-colors ${
                  isDark ? 'border-slate-500 text-slate-300 hover:bg-slate-600' : 'border-slate-300 text-gray-700 hover:bg-slate-50'
                }`}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Available Time Slots */}
      {availableSlots.length > 0 && (
        <div className={`mb-6 p-4 rounded-lg border transition-colors ${
          isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
        }`}>
          <h3 className={`text-lg font-medium mb-3 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>
            Available Time Slots - {selectedChargePoint} Connector {selectedConnector}
          </h3>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {availableSlots.slice(0, 8).map((slot, index) => (
              <button
                key={index}
                onClick={() => {
                  if (newReservation.idTag) {
                    createTimeSlotReservation(slot.start, slot.end)
                  } else {
                    alert('Please enter an ID Tag first')
                  }
                }}
                className={`p-3 rounded-lg border transition-colors text-sm ${
                  isDark ? 'bg-slate-600 border-slate-500 text-white hover:bg-slate-500' : 'bg-white border-slate-300 text-gray-900 hover:bg-slate-50'
                }`}
              >
                {formatTimeSlot(slot.start, slot.end)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Reservations List */}
      <div className="space-y-3">
        {reservations.length === 0 ? (
          <div className={`text-center py-8 transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-500'
          }`}>
            <FiCalendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No reservations found</p>
            <p className="text-sm">Create reservations to manage charging station bookings</p>
          </div>
        ) : (
          reservations.map((reservation) => (
            <div
              key={reservation.id}
              className={`p-4 rounded-lg border transition-colors ${
                isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className={`p-2 rounded-lg transition-colors ${
                    isDark ? 'bg-blue-900/30' : 'bg-blue-100'
                  }`}>
                    <FiCalendar className={`w-5 h-5 transition-colors ${
                      isDark ? 'text-blue-400' : 'text-blue-600'
                    }`} />
                  </div>
                  
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className={`font-medium transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>
                        Reservation #{reservation.id}
                      </h3>
                      {getReservationStatusIcon(reservation)}
                    </div>
                    
                    <div className="flex items-center space-x-4 text-sm">
                      <div className="flex items-center space-x-1">
                        <FiMapPin className={`w-4 h-4 transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-500'
                        }`} />
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>
                          {reservation.chargePointId} - Connector {reservation.connectorId}
                        </span>
                      </div>
                      
                      <div className="flex items-center space-x-1">
                        <FiUser className={`w-4 h-4 transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-500'
                        }`} />
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>
                          {reservation.idTag}
                        </span>
                      </div>
                      
                      <div className="flex items-center space-x-1">
                        <FiClock className={`w-4 h-4 transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-500'
                        }`} />
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>
                          Expires: {formatDate(reservation.expiryDate)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                
                <button
                  onClick={() => cancelReservation(reservation.id)}
                  className={`p-2 rounded-lg transition-colors ${
                    isDark ? 'text-red-400 hover:bg-red-900/20' : 'text-red-600 hover:bg-red-50'
                  }`}
                  title="Cancel reservation"
                >
                  <FiTrash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Info */}
      <div className={`mt-6 p-4 rounded-lg transition-colors ${
        isDark ? 'bg-blue-900/20 border border-blue-800' : 'bg-blue-50 border border-blue-200'
      }`}>
        <div className="flex items-start space-x-3">
          <FiCalendar className={`w-5 h-5 mt-0.5 transition-colors ${
            isDark ? 'text-blue-400' : 'text-blue-600'
          }`} />
          <div>
            <h4 className={`font-medium mb-2 transition-colors ${
              isDark ? 'text-blue-300' : 'text-blue-800'
            }`}>
              Reservation Management Information
            </h4>
            <ul className={`text-sm space-y-1 transition-colors ${
              isDark ? 'text-blue-200' : 'text-blue-700'
            }`}>
              <li>• Reservations guarantee connector availability for specific time periods</li>
              <li>• ID tags are used to identify users and authorize charging sessions</li>
              <li>• Reservations automatically expire at the specified expiry date</li>
              <li>• Time slot reservations allow booking specific time periods</li>
              <li>• Cancelled reservations free up the connector for other users</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}


