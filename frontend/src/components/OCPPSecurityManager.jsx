import React, { useState, useEffect } from 'react'
import { FiShield, FiKey, FiUser, FiTrash2, FiPlus, FiRefreshCw, FiEye, FiEyeOff } from 'react-icons/fi'
import { getApiUrl } from '../utils/api'

export default function OCPPSecurityManager({ isDark }) {
  const [credentials, setCredentials] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [showPasswords, setShowPasswords] = useState({})
  const [newCredential, setNewCredential] = useState({
    chargePointId: '',
    username: '',
    password: '',
    securityProfile: 'BasicAuth'
  })
  const [generatedPassword, setGeneratedPassword] = useState('')

  // Load credentials on component mount
  useEffect(() => {
    loadCredentials()
  }, [])

  const loadCredentials = async () => {
    try {
      setLoading(true)
      const response = await fetch(getApiUrl('/api/ocpp/security/credentials'))
      if (response.ok) {
        const data = await response.json()
        setCredentials(data.credentials || [])
      } else {
        console.error('Failed to load credentials')
      }
    } catch (error) {
      console.error('Error loading credentials:', error)
    } finally {
      setLoading(false)
    }
  }

  const generatePassword = async () => {
    try {
      const response = await fetch(getApiUrl('/api/ocpp/security/generate-password?length=16'))
      if (response.ok) {
        const data = await response.json()
        setGeneratedPassword(data.password)
        setNewCredential(prev => ({ ...prev, password: data.password }))
      }
    } catch (error) {
      console.error('Error generating password:', error)
    }
  }

  const addCredential = async (e) => {
    e.preventDefault()
    try {
      const response = await fetch(getApiUrl('/api/ocpp/security/credentials'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(newCredential)
      })

      if (response.ok) {
        await loadCredentials()
        setNewCredential({
          chargePointId: '',
          username: '',
          password: '',
          securityProfile: 'BasicAuth'
        })
        setShowAddForm(false)
        setGeneratedPassword('')
      } else {
        const error = await response.json()
        alert(`Error: ${error.message}`)
      }
    } catch (error) {
      console.error('Error adding credential:', error)
      alert('Failed to add credential')
    }
  }

  const deleteCredential = async (chargePointId) => {
    if (!confirm(`Are you sure you want to delete credentials for ${chargePointId}?`)) {
      return
    }

    try {
      const response = await fetch(getApiUrl(`/api/ocpp/security/credentials/${chargePointId}`), {
        method: 'DELETE'
      })

      if (response.ok) {
        await loadCredentials()
      } else {
        const error = await response.json()
        alert(`Error: ${error.message}`)
      }
    } catch (error) {
      console.error('Error deleting credential:', error)
      alert('Failed to delete credential')
    }
  }

  const togglePasswordVisibility = (chargePointId) => {
    setShowPasswords(prev => ({
      ...prev,
      [chargePointId]: !prev[chargePointId]
    }))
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
          }`}>Loading security credentials...</span>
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
          <FiShield className={`w-6 h-6 transition-colors ${
            isDark ? 'text-blue-400' : 'text-blue-600'
          }`} />
          <h2 className={`text-xl font-semibold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>OCPP Security Management</h2>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className={`px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 ${
            isDark ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-blue-500 text-white hover:bg-blue-600'
          }`}
        >
          <FiPlus className="w-4 h-4" />
          <span>Add Credentials</span>
        </button>
      </div>

      {/* Add Credential Form */}
      {showAddForm && (
        <div className={`mb-6 p-4 rounded-lg border transition-colors ${
          isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
        }`}>
          <h3 className={`text-lg font-medium mb-4 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Add New Credentials</h3>
          
          <form onSubmit={addCredential} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={`block text-sm font-medium mb-2 transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>
                  Charge Point ID
                </label>
                <input
                  type="text"
                  value={newCredential.chargePointId}
                  onChange={(e) => setNewCredential(prev => ({ ...prev, chargePointId: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-lg border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
                  }`}
                  placeholder="e.g., CP001"
                  required
                />
              </div>
              
              <div>
                <label className={`block text-sm font-medium mb-2 transition-colors ${
                  isDark ? 'text-slate-300' : 'text-gray-700'
                }`}>
                  Username
                </label>
                <input
                  type="text"
                  value={newCredential.username}
                  onChange={(e) => setNewCredential(prev => ({ ...prev, username: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-lg border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
                  }`}
                  placeholder="Username"
                  required
                />
              </div>
            </div>
            
            <div>
              <label className={`block text-sm font-medium mb-2 transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>
                Password
              </label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={newCredential.password}
                  onChange={(e) => setNewCredential(prev => ({ ...prev, password: e.target.value }))}
                  className={`flex-1 px-3 py-2 rounded-lg border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
                  }`}
                  placeholder="Password"
                  required
                />
                <button
                  type="button"
                  onClick={generatePassword}
                  className={`px-3 py-2 rounded-lg border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500 text-slate-300 hover:bg-slate-500' : 'bg-slate-100 border-slate-300 text-gray-700 hover:bg-slate-200'
                  }`}
                >
                  Generate
                </button>
              </div>
              {generatedPassword && (
                <p className={`text-sm mt-1 transition-colors ${
                  isDark ? 'text-green-400' : 'text-green-600'
                }`}>
                  Generated: {generatedPassword}
                </p>
              )}
            </div>
            
            <div className="flex space-x-3">
              <button
                type="submit"
                className={`px-4 py-2 rounded-lg transition-colors ${
                  isDark ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-green-500 text-white hover:bg-green-600'
                }`}
              >
                Add Credentials
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false)
                  setNewCredential({
                    chargePointId: '',
                    username: '',
                    password: '',
                    securityProfile: 'BasicAuth'
                  })
                  setGeneratedPassword('')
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

      {/* Credentials List */}
      <div className="space-y-3">
        {credentials.length === 0 ? (
          <div className={`text-center py-8 transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-500'
          }`}>
            <FiShield className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No OCPP credentials configured</p>
            <p className="text-sm">Add credentials to secure your charge point connections</p>
          </div>
        ) : (
          credentials.map((cred) => (
            <div
              key={cred.chargePointId}
              className={`p-4 rounded-lg border transition-colors ${
                isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className={`p-2 rounded-lg transition-colors ${
                    isDark ? 'bg-blue-900/30' : 'bg-blue-100'
                  }`}>
                    <FiKey className={`w-5 h-5 transition-colors ${
                      isDark ? 'text-blue-400' : 'text-blue-600'
                    }`} />
                  </div>
                  
                  <div>
                    <h3 className={`font-medium transition-colors ${
                      isDark ? 'text-white' : 'text-gray-900'
                    }`}>
                      {cred.chargePointId}
                    </h3>
                    <div className="flex items-center space-x-4 text-sm">
                      <div className="flex items-center space-x-1">
                        <FiUser className={`w-4 h-4 transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-500'
                        }`} />
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>
                          {cred.username}
                        </span>
                      </div>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                        cred.securityProfile === 'BasicAuth' 
                          ? (isDark ? 'bg-green-900/30 text-green-400' : 'bg-green-100 text-green-700')
                          : (isDark ? 'bg-slate-600 text-slate-300' : 'bg-slate-200 text-slate-700')
                      }`}>
                        {cred.securityProfile}
                      </span>
                    </div>
                  </div>
                </div>
                
                <button
                  onClick={() => deleteCredential(cred.chargePointId)}
                  className={`p-2 rounded-lg transition-colors ${
                    isDark ? 'text-red-400 hover:bg-red-900/20' : 'text-red-600 hover:bg-red-50'
                  }`}
                  title="Delete credentials"
                >
                  <FiTrash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Security Info */}
      <div className={`mt-6 p-4 rounded-lg transition-colors ${
        isDark ? 'bg-blue-900/20 border border-blue-800' : 'bg-blue-50 border border-blue-200'
      }`}>
        <div className="flex items-start space-x-3">
          <FiShield className={`w-5 h-5 mt-0.5 transition-colors ${
            isDark ? 'text-blue-400' : 'text-blue-600'
          }`} />
          <div>
            <h4 className={`font-medium mb-2 transition-colors ${
              isDark ? 'text-blue-300' : 'text-blue-800'
            }`}>
              Security Information
            </h4>
            <ul className={`text-sm space-y-1 transition-colors ${
              isDark ? 'text-blue-200' : 'text-blue-700'
            }`}>
              <li>• BasicAuth provides username/password authentication for OCPP connections</li>
              <li>• Credentials are validated when charge points connect via WebSocket</li>
              <li>• Failed authentication attempts are logged for security monitoring</li>
              <li>• Use strong passwords for production environments</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

