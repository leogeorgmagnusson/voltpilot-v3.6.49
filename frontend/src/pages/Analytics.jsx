import React, { useState, useEffect } from 'react'
import { getApiUrl } from '../utils/api'

const Analytics = () => {
  const [analytics, setAnalytics] = useState(null)
  const [pricing, setPricing] = useState(null)
  const [gridStatus, setGridStatus] = useState(null)
  const [loadBalancer, setLoadBalancer] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchAnalyticsData()
    const interval = setInterval(fetchAnalyticsData, 30000) // Update every 30 seconds
    return () => clearInterval(interval)
  }, [])

  const fetchAnalyticsData = async () => {
    try {
      setLoading(true)
      
      // Fetch all analytics data in parallel
      const [analyticsRes, pricingRes, gridRes, loadBalancerRes] = await Promise.all([
        fetch(getApiUrl('/api/analytics')),
        fetch(getApiUrl('/api/pricing/current')),
        fetch(getApiUrl('/api/grid/status')),
        fetch(getApiUrl('/api/load-balancer/status'))
      ])

      if (analyticsRes.ok) setAnalytics(await analyticsRes.json())
      if (pricingRes.ok) setPricing(await pricingRes.json())
      if (gridRes.ok) setGridStatus(await gridRes.json())
      if (loadBalancerRes.ok) setLoadBalancer(await loadBalancerRes.json())

      setError(null)
    } catch (err) {
      console.error('Error fetching analytics data:', err)
      setError('Failed to fetch analytics data')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex">
          <div className="text-red-400">
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <div className="mt-2 text-sm text-red-700">{error}</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
            🧠 Advanced Analytics Dashboard
          </h3>
          <p className="text-sm text-gray-500 mb-6">
            AI-powered insights, predictive maintenance, and smart optimization
          </p>

          {/* Analytics Status */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-center">
                <div className="text-blue-600">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-blue-900">Analytics Engine</p>
                  <p className="text-sm text-blue-700">
                    {analytics?.isRunning ? 'Active' : 'Inactive'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-green-50 p-4 rounded-lg">
              <div className="flex items-center">
                <div className="text-green-600">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-green-900">Load Balancer</p>
                  <p className="text-sm text-green-700">
                    {loadBalancer?.isActive ? 'Active' : 'Inactive'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-yellow-50 p-4 rounded-lg">
              <div className="flex items-center">
                <div className="text-yellow-600">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-yellow-900">Pricing Engine</p>
                  <p className="text-sm text-yellow-700">
                    {pricing ? 'Active' : 'Inactive'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-purple-50 p-4 rounded-lg">
              <div className="flex items-center">
                <div className="text-purple-600">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-purple-900">Grid Integration</p>
                  <p className="text-sm text-purple-700">
                    {gridStatus?.isActive ? 'Active' : 'Inactive'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Current Pricing */}
          {pricing && (
            <div className="bg-gray-50 p-4 rounded-lg mb-6">
              <h4 className="text-md font-medium text-gray-900 mb-2">💰 Current Pricing</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Base Price</p>
                  <p className="text-lg font-semibold text-gray-900">{pricing.basePrice} SEK/kWh</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Multiplier</p>
                  <p className="text-lg font-semibold text-gray-900">{pricing.multiplier}x</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Last Updated</p>
                  <p className="text-sm text-gray-900">
                    {new Date(pricing.timestamp).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Grid Status */}
          {gridStatus && (
            <div className="bg-gray-50 p-4 rounded-lg mb-6">
              <h4 className="text-md font-medium text-gray-900 mb-2">🔌 Grid Status</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Grid Load</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {(gridStatus.gridConditions.load * 100).toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Frequency</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {gridStatus.gridConditions.frequency.toFixed(2)} Hz
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Renewable Energy</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {gridStatus.gridConditions.renewablePercentage.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Carbon Intensity</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {gridStatus.gridConditions.carbonIntensity} gCO₂/kWh
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Renewable Energy Data */}
          {gridStatus?.renewableData && (
            <div className="bg-gray-50 p-4 rounded-lg mb-6">
              <h4 className="text-md font-medium text-gray-900 mb-2">🌤️ Renewable Energy</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Solar</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {gridStatus.renewableData.solar.current}kW
                  </p>
                  <p className="text-xs text-gray-500">
                    {(gridStatus.renewableData.solar.efficiency * 100).toFixed(1)}% efficiency
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Wind</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {gridStatus.renewableData.wind.current}kW
                  </p>
                  <p className="text-xs text-gray-500">
                    {(gridStatus.renewableData.wind.efficiency * 100).toFixed(1)}% efficiency
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Hydro</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {gridStatus.renewableData.hydro.current}kW
                  </p>
                  <p className="text-xs text-gray-500">
                    {(gridStatus.renewableData.hydro.efficiency * 100).toFixed(1)}% efficiency
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {gridStatus.renewableData.total.current}kW
                  </p>
                  <p className="text-xs text-gray-500">
                    {(gridStatus.renewableData.total.efficiency * 100).toFixed(1)}% efficiency
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Load Balancer Status */}
          {loadBalancer && (
            <div className="bg-gray-50 p-4 rounded-lg mb-6">
              <h4 className="text-md font-medium text-gray-900 mb-2">⚡ Load Balancer</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Status</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {loadBalancer.isActive ? 'Active' : 'Inactive'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Optimization Rules</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {loadBalancer.optimizationRules}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Load History</p>
                  <p className="text-lg font-semibold text-gray-900">
                    {loadBalancer.loadHistorySize} entries
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Analytics Insights */}
          {analytics?.insights && analytics.insights.length > 0 && (
            <div className="bg-gray-50 p-4 rounded-lg">
              <h4 className="text-md font-medium text-gray-900 mb-2">💡 AI Insights</h4>
              <div className="space-y-3">
                {analytics.insights.map((insight, index) => (
                  <div key={index} className="bg-white p-3 rounded border-l-4 border-blue-500">
                    <div className="flex items-start">
                      <div className="flex-shrink-0">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          insight.priority === 'high' ? 'bg-red-100 text-red-800' :
                          insight.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-green-100 text-green-800'
                        }`}>
                          {insight.priority}
                        </span>
                      </div>
                      <div className="ml-3">
                        <h5 className="text-sm font-medium text-gray-900">{insight.title}</h5>
                        <p className="text-sm text-gray-600 mt-1">{insight.description}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          <strong>Action:</strong> {insight.action}
                        </p>
                        <p className="text-xs text-gray-500">
                          <strong>Impact:</strong> {insight.impact}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Refresh Button */}
          <div className="mt-6 flex justify-end">
            <button
              onClick={fetchAnalyticsData}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm font-medium"
            >
              Refresh Data
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Analytics

