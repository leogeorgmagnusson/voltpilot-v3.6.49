import React, { createContext, useContext, useState, useEffect } from 'react'

const UserContext = createContext()

export const useUser = () => {
  const context = useContext(UserContext)
  if (!context) {
    throw new Error('useUser must be used within a UserProvider')
  }
  return context
}

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [permissions, setPermissions] = useState({
    dashboardSettings: true,
    chargingSitesSettings: true,
    chargeVisionSettings: true,
    sessionsSettings: true,
    smartChargingSettings: true,
    vehiclesSettings: true,
    simulatorSettings: true
  })

  useEffect(() => {
    // Load user data from localStorage
    const savedUser = localStorage.getItem('user')
    const savedPermissions = localStorage.getItem('userPermissions')
    
    if (savedUser) {
      setUser(JSON.parse(savedUser))
    }
    
    if (savedPermissions) {
      setPermissions(JSON.parse(savedPermissions))
    }
  }, [])

  const login = (userData) => {
    setUser(userData)
    localStorage.setItem('user', JSON.stringify(userData))
    
    // Set permissions based on user role (for now, all users have all permissions)
    // In the future, this could be based on user roles from the backend
    const defaultPermissions = {
      dashboardSettings: true,
      chargingSitesSettings: true,
      chargeVisionSettings: true,
      sessionsSettings: true,
      smartChargingSettings: true,
      vehiclesSettings: true,
      simulatorSettings: true
    }
    setPermissions(defaultPermissions)
    localStorage.setItem('userPermissions', JSON.stringify(defaultPermissions))
  }

  const logout = () => {
    setUser(null)
    setPermissions({})
    localStorage.removeItem('user')
    localStorage.removeItem('userPermissions')
  }

  const hasPermission = (permission) => {
    return permissions[permission] || false
  }

  const updatePermissions = (newPermissions) => {
    setPermissions(newPermissions)
    localStorage.setItem('userPermissions', JSON.stringify(newPermissions))
  }

  const value = {
    user,
    permissions,
    login,
    logout,
    hasPermission,
    updatePermissions
  }

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  )
}

