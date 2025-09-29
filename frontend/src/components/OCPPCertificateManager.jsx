import React, { useState, useEffect } from 'react'
import { FiShield, FiPlus, FiTrash2, FiDownload, FiRefreshCw, FiAlertCircle, FiCheckCircle, FiClock, FiKey, FiFileText } from 'react-icons/fi'
import { getApiUrl } from '../utils/api'

export default function OCPPCertificateManager({ isDark }) {
  const [certificates, setCertificates] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [selectedChargePoint, setSelectedChargePoint] = useState('SIM-001')
  const [newCertificate, setNewCertificate] = useState({
    certificateType: 'Client',
    certificate: ''
  })
  const [stats, setStats] = useState({})

  useEffect(() => {
    loadCertificates()
  }, [])

  const loadCertificates = async () => {
    try {
      setLoading(true)
      const response = await fetch(getApiUrl('/api/ocpp/certificates'))
      if (response.ok) {
        const data = await response.json()
        setCertificates(data.certificates || [])
        setStats(data.stats || {})
      }
    } catch (error) {
      console.error('Error loading certificates:', error)
    } finally {
      setLoading(false)
    }
  }

  const installCertificate = async (e) => {
    e.preventDefault()
    try {
      const response = await fetch(getApiUrl('/api/ocpp/certificates/install'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chargePointId: selectedChargePoint,
          certificateType: newCertificate.certificateType,
          certificate: newCertificate.certificate
        })
      })

      if (response.ok) {
        await loadCertificates()
        setNewCertificate({
          certificateType: 'Client',
          certificate: ''
        })
        setShowAddForm(false)
      } else {
        const error = await response.json()
        alert(`Error: ${error.message}`)
      }
    } catch (error) {
      console.error('Error installing certificate:', error)
      alert('Failed to install certificate')
    }
  }

  const generateClientCertificate = async () => {
    try {
      const response = await fetch(getApiUrl('/api/ocpp/certificates/generate-client'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chargePointId: selectedChargePoint
        })
      })

      if (response.ok) {
        const data = await response.json()
        setNewCertificate(prev => ({
          ...prev,
          certificate: data.certificate
        }))
        alert('Client certificate generated successfully!')
      } else {
        const error = await response.json()
        alert(`Error: ${error.message}`)
      }
    } catch (error) {
      console.error('Error generating client certificate:', error)
      alert('Failed to generate client certificate')
    }
  }

  const deleteCertificate = async (certificateId) => {
    if (!confirm('Are you sure you want to delete this certificate?')) {
      return
    }

    try {
      const response = await fetch(getApiUrl(`/api/ocpp/certificates/${certificateId}`), {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chargePointId: selectedChargePoint
        })
      })

      if (response.ok) {
        await loadCertificates()
      } else {
        const error = await response.json()
        alert(`Error: ${error.message}`)
      }
    } catch (error) {
      console.error('Error deleting certificate:', error)
      alert('Failed to delete certificate')
    }
  }

  const exportCertificate = async (certificateId, format = 'PEM') => {
    try {
      const response = await fetch(getApiUrl(`/api/ocpp/certificates/export/${certificateId}?format=${format}`))
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `certificate-${certificateId}.${format.toLowerCase()}`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        alert('Failed to export certificate')
      }
    } catch (error) {
      console.error('Error exporting certificate:', error)
      alert('Failed to export certificate')
    }
  }

  const getCertificateStatusIcon = (cert) => {
    if (cert.expiresAt && new Date(cert.expiresAt) < new Date()) {
      return <FiAlertCircle className="w-4 h-4 text-red-500" title="Expired" />
    } else if (cert.expiresAt && new Date(cert.expiresAt) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)) {
      return <FiClock className="w-4 h-4 text-yellow-500" title="Expiring Soon" />
    } else {
      return <FiCheckCircle className="w-4 h-4 text-green-500" title="Valid" />
    }
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'Unknown'
    return new Date(dateString).toLocaleDateString()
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
          }`}>Loading certificates...</span>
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
          }`}>OCPP Certificate Management</h2>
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
          
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className={`px-4 py-2 rounded-lg transition-colors flex items-center space-x-2 ${
              isDark ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-blue-500 text-white hover:bg-blue-600'
            }`}
          >
            <FiPlus className="w-4 h-4" />
            <span>Add Certificate</span>
          </button>
          
          <button
            onClick={loadCertificates}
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
      {stats.totalCertificates > 0 && (
        <div className={`mb-6 p-4 rounded-lg border transition-colors ${
          isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
        }`}>
          <h3 className={`text-lg font-medium mb-3 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Certificate Statistics</h3>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-blue-400' : 'text-blue-600'
              }`}>
                {stats.totalCertificates}
              </div>
              <div className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-600'
              }`}>
                Total Certificates
              </div>
            </div>
            
            <div className="text-center">
              <div className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-green-400' : 'text-green-600'
              }`}>
                {stats.certificatesByType?.Client || 0}
              </div>
              <div className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-600'
              }`}>
                Client Certificates
              </div>
            </div>
            
            <div className="text-center">
              <div className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-yellow-400' : 'text-yellow-600'
              }`}>
                {stats.expiringSoon || 0}
              </div>
              <div className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-600'
              }`}>
                Expiring Soon
              </div>
            </div>
            
            <div className="text-center">
              <div className={`text-2xl font-bold transition-colors ${
                isDark ? 'text-red-400' : 'text-red-600'
              }`}>
                {stats.expiredCertificates || 0}
              </div>
              <div className={`text-sm transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-600'
              }`}>
                Expired
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Certificate Form */}
      {showAddForm && (
        <div className={`mb-6 p-4 rounded-lg border transition-colors ${
          isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
        }`}>
          <h3 className={`text-lg font-medium mb-4 transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>Add New Certificate</h3>
          
          <form onSubmit={installCertificate} className="space-y-4">
            <div>
              <label className={`block text-sm font-medium mb-2 transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>
                Certificate Type
              </label>
              <select
                value={newCertificate.certificateType}
                onChange={(e) => setNewCertificate(prev => ({ ...prev, certificateType: e.target.value }))}
                className={`w-full px-3 py-2 rounded-lg border transition-colors ${
                  isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
                }`}
              >
                <option value="Client">Client Certificate</option>
                <option value="Server">Server Certificate</option>
                <option value="CA">CA Certificate</option>
              </select>
            </div>
            
            <div>
              <label className={`block text-sm font-medium mb-2 transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>
                Certificate (PEM format)
              </label>
              <div className="flex space-x-2">
                <textarea
                  value={newCertificate.certificate}
                  onChange={(e) => setNewCertificate(prev => ({ ...prev, certificate: e.target.value }))}
                  className={`flex-1 px-3 py-2 rounded-lg border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500 text-white' : 'bg-white border-slate-300 text-gray-900'
                  }`}
                  rows={6}
                  placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
                  required
                />
                <button
                  type="button"
                  onClick={generateClientCertificate}
                  className={`px-3 py-2 rounded-lg border transition-colors ${
                    isDark ? 'bg-slate-600 border-slate-500 text-slate-300 hover:bg-slate-500' : 'bg-slate-100 border-slate-300 text-gray-700 hover:bg-slate-200'
                  }`}
                >
                  Generate
                </button>
              </div>
            </div>
            
            <div className="flex space-x-3">
              <button
                type="submit"
                className={`px-4 py-2 rounded-lg transition-colors ${
                  isDark ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-green-500 text-white hover:bg-green-600'
                }`}
              >
                Install Certificate
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false)
                  setNewCertificate({
                    certificateType: 'Client',
                    certificate: ''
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

      {/* Certificates List */}
      <div className="space-y-3">
        {certificates.length === 0 ? (
          <div className={`text-center py-8 transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-500'
          }`}>
            <FiShield className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No certificates installed</p>
            <p className="text-sm">Add certificates to enable mTLS authentication</p>
          </div>
        ) : (
          certificates.map((cert) => (
            <div
              key={cert.id}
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
                    <div className="flex items-center space-x-2">
                      <h3 className={`font-medium transition-colors ${
                        isDark ? 'text-white' : 'text-gray-900'
                      }`}>
                        {cert.certificateType} Certificate
                      </h3>
                      {getCertificateStatusIcon(cert)}
                    </div>
                    
                    <div className="flex items-center space-x-4 text-sm">
                      <div className="flex items-center space-x-1">
                        <FiFileText className={`w-4 h-4 transition-colors ${
                          isDark ? 'text-slate-400' : 'text-gray-500'
                        }`} />
                        <span className={`transition-colors ${
                          isDark ? 'text-slate-300' : 'text-gray-600'
                        }`}>
                          {cert.chargePointId}
                        </span>
                      </div>
                      
                      <span className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                        cert.certificateType === 'Client' 
                          ? (isDark ? 'bg-green-900/30 text-green-400' : 'bg-green-100 text-green-700')
                          : cert.certificateType === 'Server'
                          ? (isDark ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-100 text-blue-700')
                          : (isDark ? 'bg-purple-900/30 text-purple-400' : 'bg-purple-100 text-purple-700')
                      }`}>
                        {cert.certificateType}
                      </span>
                      
                      <span className={`text-xs transition-colors ${
                        isDark ? 'text-slate-400' : 'text-gray-500'
                      }`}>
                        Expires: {formatDate(cert.expiresAt)}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => exportCertificate(cert.id, 'PEM')}
                    className={`p-2 rounded-lg transition-colors ${
                      isDark ? 'text-blue-400 hover:bg-blue-900/20' : 'text-blue-600 hover:bg-blue-50'
                    }`}
                    title="Export certificate"
                  >
                    <FiDownload className="w-4 h-4" />
                  </button>
                  
                  <button
                    onClick={() => deleteCertificate(cert.id)}
                    className={`p-2 rounded-lg transition-colors ${
                      isDark ? 'text-red-400 hover:bg-red-900/20' : 'text-red-600 hover:bg-red-50'
                    }`}
                    title="Delete certificate"
                  >
                    <FiTrash2 className="w-4 h-4" />
                  </button>
                </div>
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
          <FiAlertCircle className={`w-5 h-5 mt-0.5 transition-colors ${
            isDark ? 'text-blue-400' : 'text-blue-600'
          }`} />
          <div>
            <h4 className={`font-medium mb-2 transition-colors ${
              isDark ? 'text-blue-300' : 'text-blue-800'
            }`}>
              Certificate Management Information
            </h4>
            <ul className={`text-sm space-y-1 transition-colors ${
              isDark ? 'text-blue-200' : 'text-blue-700'
            }`}>
              <li>• Client certificates are used for charge point authentication</li>
              <li>• Server certificates are used for CSMS authentication</li>
              <li>• CA certificates are used for certificate chain validation</li>
              <li>• Certificates are automatically validated before installation</li>
              <li>• Expired certificates are marked and should be renewed</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}


