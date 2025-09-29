// OCPP Configuration for Real Virtual Chargers
export const OCPP_CONFIG = {
  // Central System Configuration
  centralSystem: {
    host: 'localhost',
    port: 8080,
    path: '/ocpp',
    protocol: 'ws', // WebSocket
    version: '1.6' // OCPP 1.6 or 2.0.1
  },

  // Virtual Charger Stations Configuration
  virtualChargers: [
    {
      id: 'CP001',
      name: 'Virtual Charger 1 (Solidstudio)',
      location: 'Ängelholm',
      type: 'AC',
      maxPower: 22, // kW
      connectors: [
        {
          id: 1,
          type: 'Type2',
          status: 'Available',
          maxPower: 22
        }
      ],
      ocppEndpoint: 'ws://localhost:3002/ocpp',
      credentials: {
        chargePointId: 'CP001',
        password: ''
      }
    },
    {
      id: 'CP002',
      name: 'Virtual Charger 2 (Solidstudio)',
      location: 'Farhult',
      type: 'DC',
      maxPower: 150, // kW
      connectors: [
        {
          id: 1,
          type: 'CCS',
          status: 'Available',
          maxPower: 150
        }
      ],
      ocppEndpoint: 'ws://localhost:3002/ocpp',
      credentials: {
        chargePointId: 'CP002',
        password: ''
      }
    },
    {
      id: 'CP003',
      name: 'Virtual Charger 3 (Solidstudio)',
      location: 'Höganäs',
      type: 'DC',
      maxPower: 300, // kW
      connectors: [
        {
          id: 1,
          type: 'CCS',
          status: 'Available',
          maxPower: 300
        }
      ],
      ocppEndpoint: 'ws://localhost:3002/ocpp',
      credentials: {
        chargePointId: 'CP003',
        password: ''
      }
    }
  ],

  // OCPP Message Types
  messageTypes: {
    CALL: 2,
    CALL_RESULT: 3,
    CALL_ERROR: 4
  },

  // Supported OCPP Actions
  actions: {
    // Core Profile
    AUTHORIZE: 'Authorize',
    BOOT_NOTIFICATION: 'BootNotification',
    CHANGE_AVAILABILITY: 'ChangeAvailability',
    CHANGE_CONFIGURATION: 'ChangeConfiguration',
    CLEAR_CACHE: 'ClearCache',
    DATA_TRANSFER: 'DataTransfer',
    GET_CONFIGURATION: 'GetConfiguration',
    HEARTBEAT: 'Heartbeat',
    METER_VALUES: 'MeterValues',
    REMOTE_START_TRANSACTION: 'RemoteStartTransaction',
    REMOTE_STOP_TRANSACTION: 'RemoteStopTransaction',
    RESET: 'Reset',
    START_TRANSACTION: 'StartTransaction',
    STATUS_NOTIFICATION: 'StatusNotification',
    STOP_TRANSACTION: 'StopTransaction',
    UNLOCK_CONNECTOR: 'UnlockConnector',
    
    // Smart Charging Profile
    CLEAR_CHARGING_PROFILE: 'ClearChargingProfile',
    GET_COMPOSITE_SCHEDULE: 'GetCompositeSchedule',
    SET_CHARGING_PROFILE: 'SetChargingProfile',
    TRIGGER_MESSAGE: 'TriggerMessage'
  },

  // Default Configuration Keys
  configurationKeys: {
    HEARTBEAT_INTERVAL: 'HeartbeatInterval',
    METER_VALUES_SAMPLE_INTERVAL: 'MeterValuesSampleInterval',
    NUMBER_OF_CONNECTORS: 'NumberOfConnectors',
    CONNECTOR_PHASE_ROTATION: 'ConnectorPhaseRotation',
    MAX_ENERGY_ON_INVALID_ID: 'MaxEnergyOnInvalidId',
    STOP_TRANSACTION_ON_EV_SIDE_DISCONNECT: 'StopTransactionOnEVSideDisconnect',
    STOP_TRANSACTION_ON_INVALID_ID: 'StopTransactionOnInvalidId',
    TRANSACTION_MESSAGE_ATTEMPTS: 'TransactionMessageAttempts',
    TRANSACTION_MESSAGE_RETRY_INTERVAL: 'TransactionMessageRetryInterval',
    UNLOCK_CONNECTOR_ON_EV_SIDE_DISCONNECT: 'UnlockConnectorOnEVSideDisconnect',
    AUTHORIZE_REMOTE_TX_REQUESTS: 'AuthorizeRemoteTxRequests',
    LOCAL_AUTHORIZE_OFFLINE: 'LocalAuthorizeOffline',
    ALLOW_OFFLINE_TX_FOR_UNKNOWN_ID: 'AllowOfflineTxForUnknownId',
    CHARGING_SCHEDULE_ALLOWED_CHARGING_RATE_UNIT: 'ChargingScheduleAllowedChargingRateUnit',
    CHARGING_SCHEDULE_MAX_PERIODS: 'ChargingScheduleMaxPeriods',
    CONNECTOR_SWITCH_3_TO_1_PHASE_SUPPORTED: 'ConnectorSwitch3To1PhaseSupported',
    MAX_CHARGING_PROFILES_INSTALLED: 'MaxChargingProfilesInstalled'
  }
}

// OCPP WebSocket Connection Manager
export class OCPPConnectionManager {
  constructor() {
    this.connections = new Map()
    this.messageHandlers = new Map()
  }

  // Connect to a virtual charger (simulated - frontend doesn't connect directly)
  async connectToCharger(chargerConfig) {
    try {
      // Frontend doesn't connect directly to virtual chargers
      // The backend handles the WebSocket connections
      console.log(`✅ Connected to ${chargerConfig.name} (${chargerConfig.id})`)
      this.connections.set(chargerConfig.id, { connected: true })
    } catch (error) {
      console.error(`❌ Failed to connect to ${chargerConfig.name}:`, error)
    }
  }

  // Send OCPP message via REST API
  async sendMessage(chargerId, action, payload = {}) {
    const connection = this.connections.get(chargerId)
    if (!connection) {
      console.error(`❌ No connection to charger ${chargerId}`)
      return
    }

    // console.log(`📤 Sent ${action} to ${chargerId}:`, payload) // Reduced logging for performance
    
    try {
      // Send OCPP command via REST API to backend
      const response = await fetch(`/api/ocpp/${action.toLowerCase()}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chargerId,
          ...payload
        })
      })
      
      if (response.ok) {
        const result = await response.json()
        // console.log(`✅ ${action} successful for ${chargerId}:`, result) // Reduced logging for performance
        return result
      } else {
        console.error(`❌ ${action} failed for ${chargerId}:`, response.statusText)
      }
    } catch (error) {
      console.error(`❌ Error sending ${action} to ${chargerId}:`, error)
    }
  }

  // Handle incoming OCPP messages
  handleMessage(chargerId, data) {
    try {
      const message = JSON.parse(data)
      const [messageType, messageId, action, payload] = message

      // console.log(`📥 Received ${action} from ${chargerId}:`, JSON.stringify(payload, null, 2)) // Reduced logging for performance

      switch (messageType) {
        case OCPP_CONFIG.messageTypes.CALL:
          this.handleIncomingCall(chargerId, messageId, action, payload)
          break
        case OCPP_CONFIG.messageTypes.CALL_RESULT:
          this.handleCallResult(chargerId, messageId, payload)
          break
        case OCPP_CONFIG.messageTypes.CALL_ERROR:
          this.handleCallError(chargerId, messageId, payload)
          break
      }
    } catch (error) {
      console.error(`❌ Error parsing message from ${chargerId}:`, error)
    }
  }

  // Handle OCPP call results
  handleCallResult(chargerId, messageId, payload) {
    console.log(`📤 Call result from ${chargerId}:`, JSON.stringify(payload, null, 2))
    // Handle call results here if needed
  }

  // Handle OCPP call errors
  handleCallError(chargerId, messageId, payload) {
    console.error(`❌ Call error from ${chargerId}:`, payload)
    // Handle call errors here if needed
  }

  // Handle incoming OCPP calls
  handleIncomingCall(chargerId, messageId, action, payload) {
    switch (action) {
      case OCPP_CONFIG.actions.HEARTBEAT:
        this.sendCallResult(chargerId, messageId, {
          currentTime: new Date().toISOString()
        })
        break
      case OCPP_CONFIG.actions.STATUS_NOTIFICATION:
        this.handleStatusNotification(chargerId, payload)
        this.sendCallResult(chargerId, messageId, {})
        break
      case OCPP_CONFIG.actions.METER_VALUES:
        this.handleMeterValues(chargerId, payload)
        this.sendCallResult(chargerId, messageId, {})
        break
      case OCPP_CONFIG.actions.START_TRANSACTION:
        this.handleStartTransaction(chargerId, payload)
        this.sendCallResult(chargerId, messageId, {
          transactionId: Date.now(),
          idTagInfo: { status: 'Accepted' }
        })
        break
      case OCPP_CONFIG.actions.STOP_TRANSACTION:
        this.handleStopTransaction(chargerId, payload)
        this.sendCallResult(chargerId, messageId, {
          idTagInfo: { status: 'Accepted' }
        })
        break
      default:
        console.log(`⚠️ Unhandled OCPP action: ${action}`)
        this.sendCallResult(chargerId, messageId, {})
    }
  }

  // Send call result
  sendCallResult(chargerId, messageId, payload) {
    const connection = this.connections.get(chargerId)
    if (!connection || connection.readyState !== WebSocket.OPEN) {
      return
    }

    const message = [
      OCPP_CONFIG.messageTypes.CALL_RESULT,
      messageId,
      payload
    ]

    connection.send(JSON.stringify(message))
  }

  // Handle status notifications
  handleStatusNotification(chargerId, payload) {
    console.log(`📊 Status update from ${chargerId}:`, payload)
    // Emit event for UI updates
    window.dispatchEvent(new CustomEvent('ocpp-status-update', {
      detail: { chargerId, ...payload }
    }))
  }

  // Handle meter values
  handleMeterValues(chargerId, payload) {
    console.log(`⚡ Meter values from ${chargerId}:`, payload)
    // Emit event for UI updates
    window.dispatchEvent(new CustomEvent('ocpp-meter-values', {
      detail: { chargerId, ...payload }
    }))
  }

  // Handle start transaction
  handleStartTransaction(chargerId, payload) {
    console.log(`🚗 Transaction started on ${chargerId}:`, payload)
    // Emit event for UI updates
    window.dispatchEvent(new CustomEvent('ocpp-transaction-started', {
      detail: { chargerId, ...payload }
    }))
  }

  // Handle stop transaction
  handleStopTransaction(chargerId, payload) {
    console.log(`🛑 Transaction stopped on ${chargerId}:`, payload)
    // Emit event for UI updates
    window.dispatchEvent(new CustomEvent('ocpp-transaction-stopped', {
      detail: { chargerId, ...payload }
    }))
  }

  // Generate unique message ID
  generateMessageId() {
    return Date.now().toString() + Math.random().toString(36).substr(2, 9)
  }

  // Disconnect from charger
  disconnectFromCharger(chargerId) {
    const connection = this.connections.get(chargerId)
    if (connection) {
      // Since we're using simulated connections, just log the disconnection
      console.log(`🔌 Disconnected from ${chargerId}`)
      this.connections.delete(chargerId)
    }
  }

  // Disconnect from all chargers
  disconnectAll() {
    this.connections.forEach((connection, chargerId) => {
      // Since we're using simulated connections, just log the disconnection
      console.log(`🔌 Disconnected from ${chargerId}`)
    })
    this.connections.clear()
  }
}

// Export singleton instance
export const ocppManager = new OCPPConnectionManager()
