import React, { useState } from 'react'
import { FiEye, FiEyeOff, FiLogIn, FiZap } from 'react-icons/fi'
import { useTheme } from '../App'
import { useUser } from '../contexts/UserContext'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { isDark } = useTheme()
  const { login } = useUser()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    // Simulate API call delay
    setTimeout(() => {
      // Check credentials
      if (username === 'test' && password === '1234') {
        // Login user
        login({ username, role: 'admin' })
      } else {
        setError('Invalid username or password')
      }
      setLoading(false)
    }, 1000)
  }

  return (
    <div className={`min-h-screen flex items-center justify-center transition-colors ${
      isDark ? 'bg-slate-900' : 'bg-gray-50'
    }`}>
      <div className="max-w-md w-full mx-4">
        {/* Logo and Header */}
        <div className="text-center mb-8">
          <div className={`inline-flex items-center justify-center w-16 h-16 rounded-full mb-4 transition-colors ${
            isDark ? 'bg-blue-600' : 'bg-blue-500'
          }`}>
            <FiZap className="w-8 h-8 text-white" />
          </div>
          <h1 className={`text-3xl font-bold transition-colors ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}>WATTR</h1>
          <p className={`mt-2 transition-colors ${
            isDark ? 'text-slate-400' : 'text-gray-600'
          }`}>Electric Vehicle Charging Management</p>
        </div>

        {/* Login Form */}
        <div className={`rounded-xl shadow-lg border p-8 transition-colors ${
          isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
        }`}>
          <div className="mb-6">
            <h2 className={`text-2xl font-semibold text-center transition-colors ${
              isDark ? 'text-white' : 'text-gray-900'
            }`}>Sign In</h2>
            <p className={`text-center mt-2 transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>Enter your credentials to access the dashboard</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Username Field */}
            <div>
              <label htmlFor="username" className={`block text-sm font-medium mb-2 transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>
                Username
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                  isDark 
                    ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                    : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500'
                }`}
                placeholder="Enter your username"
                disabled={loading}
              />
            </div>

            {/* Password Field */}
            <div>
              <label htmlFor="password" className={`block text-sm font-medium mb-2 transition-colors ${
                isDark ? 'text-slate-300' : 'text-gray-700'
              }`}>
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className={`w-full px-4 py-3 pr-12 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                    isDark 
                      ? 'bg-slate-700 border-slate-600 text-white placeholder-slate-400' 
                      : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500'
                  }`}
                  placeholder="Enter your password"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute right-3 top-1/2 transform -translate-y-1/2 transition-colors ${
                    isDark ? 'text-slate-400 hover:text-slate-300' : 'text-gray-400 hover:text-gray-600'
                  }`}
                  disabled={loading}
                >
                  {showPassword ? <FiEyeOff className="w-5 h-5" /> : <FiEye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className={`p-4 rounded-lg border transition-colors ${
                isDark 
                  ? 'bg-red-900/50 border-red-700' 
                  : 'bg-red-50 border-red-200'
              }`}>
                <p className={`text-sm transition-colors ${
                  isDark ? 'text-red-300' : 'text-red-800'
                }`}>{error}</p>
              </div>
            )}

            {/* Login Button */}
            <button
              type="submit"
              disabled={loading}
              className={`w-full flex items-center justify-center px-4 py-3 rounded-lg font-medium transition-colors ${
                loading
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2'
              } text-white`}
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                  Signing In...
                </>
              ) : (
                <>
                  <FiLogIn className="w-5 h-5 mr-2" />
                  Sign In
                </>
              )}
            </button>
          </form>

          {/* Demo Credentials */}
          <div className={`mt-6 p-4 rounded-lg border transition-colors ${
            isDark 
              ? 'bg-slate-700/50 border-slate-600' 
              : 'bg-slate-50 border-slate-200'
          }`}>
            <p className={`text-sm font-medium mb-2 transition-colors ${
              isDark ? 'text-slate-300' : 'text-gray-700'
            }`}>Demo Credentials:</p>
            <div className={`text-sm space-y-1 transition-colors ${
              isDark ? 'text-slate-400' : 'text-gray-600'
            }`}>
              <p><strong>Username:</strong> test</p>
              <p><strong>Password:</strong> 1234</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-8">
          <p className={`text-sm transition-colors ${
            isDark ? 'text-slate-500' : 'text-gray-500'
          }`}>
            © 2024 WATTR. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  )
}
