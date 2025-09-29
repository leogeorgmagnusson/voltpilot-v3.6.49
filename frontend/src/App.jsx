import React, { useEffect, useMemo, useState, createContext, useContext } from 'react'
import Dashboard from './pages/Dashboard'
import ChargeVision from './pages/ChargeVision'
import Sessions from './pages/Sessions'
import SmartCharging from './pages/SmartCharging'
import Vehicles from './pages/Vehicles'
import ChargingSites from './pages/ChargingSites'
import SiteDetail from './pages/SiteDetail'
import Login from './pages/Login'
import ServiceCenter from './pages/ServiceCenter'
import Analytics from './pages/Analytics'
import { UserProvider, useUser } from './contexts/UserContext'
import { FiSun, FiMoon, FiDownload, FiSettings, FiLogOut, FiChevronDown, FiGlobe, FiShield } from 'react-icons/fi'
import { getApiUrl } from './utils/api'

// Theme Context
const ThemeContext = createContext()

export const useTheme = () => {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}

const Tab = ({ active, onClick, children, isDark }) => (
  <button
    onClick={onClick}
    className={`px-3 py-2 rounded-t-xl border-b-2 whitespace-nowrap text-sm transition-colors ${
      active 
        ? 'border-indigo-500 text-indigo-600' 
        : isDark 
          ? 'border-transparent text-slate-400 hover:text-slate-200' 
          : 'border-transparent text-slate-500 hover:text-slate-700'
    }`}
  >
    {children}
  </button>
)

function AppContent() {
  const { user, logout } = useUser()
  const [tab, setTab] = useState('dashboard')
  const [connected, setConnected] = useState(false)
  const [showAccountMenu, setShowAccountMenu] = useState(false)
  const [chargeVisionSiteId, setChargeVisionSiteId] = useState(null)
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('wattr-theme')
    return saved ? saved === 'dark' : false
  })

  useEffect(() => {
    const src = new EventSource(getApiUrl('/api/stream'))
    src.onopen = () => setConnected(true)
    src.onerror = () => setConnected(false)
    src.addEventListener('ping', () => setConnected(true))
    return () => src.close()
  }, [])


  useEffect(() => {
    localStorage.setItem('wattr-theme', isDark ? 'dark' : 'light')
    if (isDark) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [isDark])

  const toggleTheme = () => setIsDark(!isDark)

  const handleLogout = () => {
    logout()
    setShowAccountMenu(false)
  }

  const handleAccountMenuToggle = () => {
    setShowAccountMenu(!showAccountMenu)
  }

  const handleMenuClose = () => {
    setShowAccountMenu(false)
  }

  const handleTabChange = (newTab) => {
    setTab(newTab)
    setChargeVisionSiteId(null) // Clear ChargeVision when switching tabs
  }

  const handleChargeVisionBack = () => {
    setChargeVisionSiteId(null)
    setTab('charging-sites')
  }

  const handleSiteClick = (site) => {
    // Handle both site object and siteId for backward compatibility
    const siteId = typeof site === 'object' ? site.id : site
    console.log('Site clicked:', site, 'Extracted siteId:', siteId)
    setChargeVisionSiteId(siteId) // Keep original type (string or number)
    setTab('chargevision')
  }

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showAccountMenu && !event.target.closest('.account-menu-container')) {
        setShowAccountMenu(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showAccountMenu])

  // Show login page if not authenticated
  if (!user) {
    return (
      <ThemeContext.Provider value={{ isDark, toggleTheme }}>
        <Login />
      </ThemeContext.Provider>
    )
  }

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      <div className={`min-h-screen transition-colors ${isDark ? 'bg-slate-900' : 'bg-slate-50'}`}>
        <header className={`sticky top-0 z-10 backdrop-blur border-b transition-colors ${
          isDark ? 'bg-slate-800/80 border-slate-700' : 'bg-white/80 border-slate-200'
        }`}>
          <div className='w-full px-4 py-3 flex items-center justify-between'>
            <div className='flex items-center gap-3'>
              <div className='h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500'></div>
              <h1 className={`font-semibold transition-colors ${isDark ? 'text-white' : 'text-slate-900'}`}>WATTR</h1>
            </div>
            <div className='flex items-center gap-4'>
              {/* Theme Toggle */}
              <button
                onClick={toggleTheme}
                className={`p-2 rounded-lg transition-colors ${
                  isDark 
                    ? 'bg-slate-700 text-slate-300 hover:bg-slate-600 hover:text-white' 
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDark ? <FiSun className="w-4 h-4" /> : <FiMoon className="w-4 h-4" />}
              </button>
              
              {/* Account Menu */}
              <div className="relative account-menu-container">
                <button
                  onClick={handleAccountMenuToggle}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
                    isDark 
                      ? 'hover:bg-slate-700 text-slate-400' 
                      : 'hover:bg-gray-100 text-gray-600'
                  }`}
                >
                  <span className="text-sm">Welcome, {user.username}</span>
                  <FiChevronDown className={`w-4 h-4 transition-transform ${
                    showAccountMenu ? 'rotate-180' : ''
                  }`} />
                </button>
                
                {/* Dropdown Menu */}
                {showAccountMenu && (
                  <div className={`absolute right-0 top-full mt-2 w-48 rounded-lg shadow-lg border z-50 transition-colors ${
                    isDark 
                      ? 'bg-slate-800 border-slate-700' 
                      : 'bg-white border-slate-200'
                  }`}>
                    <div className="py-2">
                      <button
                        onClick={handleMenuClose}
                        className={`w-full flex items-center gap-3 px-4 py-2 text-sm transition-colors ${
                          isDark 
                            ? 'text-slate-300 hover:bg-slate-700' 
                            : 'text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        <FiGlobe className="w-4 h-4" />
                        Language
                      </button>
                      <button
                        onClick={handleMenuClose}
                        className={`w-full flex items-center gap-3 px-4 py-2 text-sm transition-colors ${
                          isDark 
                            ? 'text-slate-300 hover:bg-slate-700' 
                            : 'text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        <FiShield className="w-4 h-4" />
                        Admin
                      </button>
                      <div className={`border-t my-1 transition-colors ${
                        isDark ? 'border-slate-700' : 'border-gray-200'
                      }`}></div>
                      <button
                        onClick={handleLogout}
                        className={`w-full flex items-center gap-3 px-4 py-2 text-sm transition-colors ${
                          isDark 
                            ? 'text-red-400 hover:bg-slate-700' 
                            : 'text-red-600 hover:bg-gray-100'
                        }`}
                      >
                        <FiLogOut className="w-4 h-4" />
                        Log Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
              
              
              {/* Connection Status */}
              <div className='flex items-center gap-2 text-sm'>
                <span className={`h-2 w-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`}></span>
                <span className={isDark ? 'text-slate-300' : 'text-slate-600'}>
                  {connected ? 'ONLINE' : 'OFFLINE'}
                </span>
              </div>
            </div>
          </div>
          <div className='w-full px-4 flex gap-1 overflow-x-auto scrollbar-hide'>
            <Tab active={tab==='dashboard'} onClick={()=>handleTabChange('dashboard')} isDark={isDark}>Dashboard</Tab>
            <Tab active={tab==='charging-sites'} onClick={()=>handleTabChange('charging-sites')} isDark={isDark}>Charging Sites</Tab>
            <Tab active={tab==='sessions'} onClick={()=>handleTabChange('sessions')} isDark={isDark}>Sessions</Tab>
            <Tab active={tab==='analytics'} onClick={()=>handleTabChange('analytics')} isDark={isDark}>🧠 Analytics</Tab>
            <Tab active={tab==='smart'} onClick={()=>handleTabChange('smart')} isDark={isDark}>Smart Charging</Tab>
            <Tab active={tab==='vehicles'} onClick={()=>handleTabChange('vehicles')} isDark={isDark}>Vehicles</Tab>
            <Tab active={tab==='service-center'} onClick={()=>handleTabChange('service-center')} isDark={isDark}>Service Center</Tab>
          </div>
        </header>
        <main className='w-full'>
          {(() => {
            // Check if we're on a site detail page
            const path = window.location.pathname
            if (path.startsWith('/site/')) {
              return <SiteDetail/>
            }
            
            // Handle ChargeVision with siteId
            if (tab === 'chargevision') {
              return <ChargeVision key={chargeVisionSiteId || 'default'} siteId={chargeVisionSiteId || 'ocpp-site'} onBack={handleChargeVisionBack} />
            }
            
            // Regular tab navigation
            if (tab === 'dashboard') return <Dashboard/>
            if (tab === 'sessions') return <Sessions/>
            if (tab === 'analytics') return <Analytics/>
            if (tab === 'smart') return <SmartCharging/>
            if (tab === 'vehicles') return <Vehicles/>
            if (tab === 'service-center') return <ServiceCenter/>
            if (tab === 'charging-sites') return <ChargingSites onSiteClick={handleSiteClick}/>
            return <Dashboard/>
          })()}
        </main>
      </div>
    </ThemeContext.Provider>
  )
}

export default function App() {
  return (
    <UserProvider>
      <AppContent />
    </UserProvider>
  )
}// Force deployment update - Mon Sep  8 23:12:08 CEST 2025
