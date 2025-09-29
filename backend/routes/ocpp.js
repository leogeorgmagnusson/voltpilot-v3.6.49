const express = require('express')
const router = express.Router()

// Mock OCPP Central System for testing
const mockChargers = new Map()

// Initialize mock chargers
const initializeMockChargers = () => {
  const chargers = [
    {
      id: 'CP001',
      name: 'OCPP Virtual Charger',
      location: 'OCPP Virtual Charger',
      type: 'AC',
      maxPower: 22,
      status: 'Available',
      connectors: [
        {
          id: 1,
          type: 'Type2',
          status: 'Available',
          maxPower: 22
        }
      ],
      activeTransaction: null,
      meterValues: {
        power: 0,
        energy: 0,
        voltage: 230,
        current: 0
      }
    }
  ]

  chargers.forEach(charger => {
    mockChargers.set(charger.id, charger)
  })
}

// Initialize on startup
initializeMockChargers()

// Get all chargers
router.get('/chargers', (req, res) => {
  const chargers = Array.from(mockChargers.values())
  res.json({ chargers })
})

// Get specific charger
router.get('/chargers/:id', (req, res) => {
  const charger = mockChargers.get(req.params.id)
  if (!charger) {
    return res.status(404).json({ error: 'Charger not found' })
  }
  res.json({ charger })
})

// OCPP SetChargingProfile endpoint
router.post('/setChargingProfile', (req, res) => {
  const { connectorId, chargingProfile } = req.body
  
  console.log('📤 Received SetChargingProfile:', {
    connectorId,
    chargingProfile
  })

  // Simulate processing delay
  setTimeout(() => {
    res.json({
      success: true,
      message: 'Charging profile set successfully',
      data: {
        connectorId,
        chargingProfileId: chargingProfile.chargingProfileId,
        status: 'Accepted'
      }
    })
  }, 100)
})

// OCPP ClearChargingProfile endpoint
router.post('/clearChargingProfile', (req, res) => {
  const { connectorId, chargingProfileId } = req.body
  
  console.log('📤 Received ClearChargingProfile:', {
    connectorId,
    chargingProfileId
  })

  res.json({
    success: true,
    message: 'Charging profile cleared successfully',
    data: {
      connectorId,
      chargingProfileId,
      status: 'Accepted'
    }
  })
})

// OCPP RemoteStartTransaction endpoint
router.post('/remoteStartTransaction', (req, res) => {
  const { connectorId, idTag } = req.body
  
  console.log('📤 Received RemoteStartTransaction:', {
    connectorId,
    idTag
  })

  // Find charger and start transaction
  const charger = mockChargers.get(connectorId)
  if (charger) {
    charger.activeTransaction = {
      transactionId: Date.now(),
      connectorId: 1,
      idTag,
      startTime: new Date().toISOString(),
      meterStart: 0
    }
    charger.status = 'Charging'
    charger.connectors[0].status = 'Occupied'
  }

  res.json({
    success: true,
    message: 'Transaction started successfully',
    data: {
      connectorId,
      transactionId: charger?.activeTransaction?.transactionId,
      status: 'Accepted'
    }
  })
})

// OCPP RemoteStopTransaction endpoint
router.post('/remoteStopTransaction', (req, res) => {
  const { transactionId } = req.body
  
  console.log('📤 Received RemoteStopTransaction:', {
    transactionId
  })

  // Find charger and stop transaction
  let stoppedCharger = null
  for (const [id, charger] of mockChargers) {
    if (charger.activeTransaction?.transactionId === transactionId) {
      charger.activeTransaction = null
      charger.status = 'Available'
      charger.connectors[0].status = 'Available'
      stoppedCharger = charger
      break
    }
  }

  res.json({
    success: true,
    message: 'Transaction stopped successfully',
    data: {
      transactionId,
      status: 'Accepted'
    }
  })
})

// OCPP ChangeConfiguration endpoint
router.post('/changeConfiguration', (req, res) => {
  const { key, value } = req.body
  
  console.log('📤 Received ChangeConfiguration:', {
    key,
    value
  })

  res.json({
    success: true,
    message: 'Configuration changed successfully',
    data: {
      key,
      value,
      status: 'Accepted'
    }
  })
})

// OCPP GetConfiguration endpoint
router.post('/getConfiguration', (req, res) => {
  const { key } = req.body
  
  console.log('📤 Received GetConfiguration:', {
    key
  })

  // Mock configuration values
  const configValues = {
    'HeartbeatInterval': '300',
    'MeterValuesSampleInterval': '60',
    'NumberOfConnectors': '1',
    'AuthorizeRemoteTxRequests': 'true',
    'LocalAuthorizeOffline': 'true',
    'AllowOfflineTxForUnknownId': 'false'
  }

  const values = Array.isArray(key) 
    ? key.map(k => ({ key: k, value: configValues[k] || '' }))
    : [{ key, value: configValues[key] || '' }]

  res.json({
    success: true,
    message: 'Configuration retrieved successfully',
    data: {
      configurationKey: values
    }
  })
})

// OCPP Reset endpoint
router.post('/reset', (req, res) => {
  const { type } = req.body // 'Hard' or 'Soft'
  
  console.log('📤 Received Reset:', {
    type
  })

  res.json({
    success: true,
    message: 'Reset command sent successfully',
    data: {
      type,
      status: 'Accepted'
    }
  })
})

// OCPP UnlockConnector endpoint
router.post('/unlockConnector', (req, res) => {
  const { connectorId } = req.body
  
  console.log('📤 Received UnlockConnector:', {
    connectorId
  })

  res.json({
    success: true,
    message: 'Unlock command sent successfully',
    data: {
      connectorId,
      status: 'Unlocked'
    }
  })
})

// WebSocket endpoint for real-time OCPP communication
router.ws('/ws/:chargerId', (ws, req) => {
  const chargerId = req.params.chargerId
  console.log(`🔌 WebSocket connection established for charger ${chargerId}`)

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message)
      console.log(`📥 Received from ${chargerId}:`, data)
      
      // Echo back the message (simulate OCPP response)
      ws.send(JSON.stringify({
        ...data,
        timestamp: new Date().toISOString(),
        response: 'acknowledged'
      }))
    } catch (error) {
      console.error(`❌ Error parsing message from ${chargerId}:`, error)
    }
  })

  ws.on('close', () => {
    console.log(`🔌 WebSocket connection closed for charger ${chargerId}`)
  })

  ws.on('error', (error) => {
    console.error(`❌ WebSocket error for charger ${chargerId}:`, error)
  })

  // Send initial status
  const charger = mockChargers.get(chargerId)
  if (charger) {
    ws.send(JSON.stringify({
      type: 'status',
      chargerId,
      status: charger.status,
      timestamp: new Date().toISOString()
    }))
  }
})

module.exports = router

