import winston from 'winston'

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console()
  ]
})

export class OCPPConfigurationManager {
  constructor() {
    this.configurations = new Map()
    this.variables = new Map()
    this.initializeDefaultConfigurations()
  }

  // Initialize default OCPP 2.0.1 configurations
  initializeDefaultConfigurations() {
    // Core configurations
    const defaultConfigs = [
      {
        key: 'HeartbeatInterval',
        value: '300',
        readonly: false,
        description: 'Heartbeat interval in seconds'
      },
      {
        key: 'ConnectionTimeOut',
        value: '60',
        readonly: false,
        description: 'Connection timeout in seconds'
      },
      {
        key: 'ResetRetries',
        value: '3',
        readonly: false,
        description: 'Number of reset retries'
      },
      {
        key: 'MessageTimeout',
        value: '30',
        readonly: false,
        description: 'Message timeout in seconds'
      },
      {
        key: 'MeterValueSampleInterval',
        value: '60',
        readonly: false,
        description: 'Meter value sample interval in seconds'
      },
      {
        key: 'NumberOfConnectors',
        value: '2',
        readonly: true,
        description: 'Number of connectors'
      },
      {
        key: 'ConnectorPhaseRotation',
        value: 'RST',
        readonly: false,
        description: 'Connector phase rotation'
      },
      {
        key: 'MaxEnergyOnInvalidId',
        value: '5000',
        readonly: false,
        description: 'Maximum energy on invalid ID in Wh'
      },
      {
        key: 'StopTransactionOnEVSideDisconnect',
        value: 'true',
        readonly: false,
        description: 'Stop transaction on EV side disconnect'
      },
      {
        key: 'StopTransactionOnInvalidId',
        value: 'true',
        readonly: false,
        description: 'Stop transaction on invalid ID'
      },
      {
        key: 'LocalAuthorizeOffline',
        value: 'false',
        readonly: false,
        description: 'Local authorize offline'
      },
      {
        key: 'AllowOfflineTxForUnknownId',
        value: 'false',
        readonly: false,
        description: 'Allow offline transaction for unknown ID'
      },
      {
        key: 'AuthorizationCacheEnabled',
        value: 'true',
        readonly: false,
        description: 'Authorization cache enabled'
      },
      {
        key: 'LocalPreAuthorize',
        value: 'false',
        readonly: false,
        description: 'Local pre-authorize'
      },
      {
        key: 'DisableEVSideDisconnect',
        value: 'false',
        readonly: false,
        description: 'Disable EV side disconnect'
      }
    ]

    defaultConfigs.forEach(config => {
      this.configurations.set(config.key, {
        value: config.value,
        readonly: config.readonly,
        description: config.description,
        lastUpdated: new Date()
      })
    })

    logger.info('OCPP Configuration Manager initialized with default configurations')
  }

  // Get configuration for a charge point
  getConfiguration(chargePointId, keys = []) {
    try {
      if (keys.length === 0) {
        // Return all configurations
        const allConfigs = []
        for (const [key, config] of this.configurations) {
          allConfigs.push({
            key,
            value: config.value,
            readonly: config.readonly
          })
        }
        return {
          configurationKey: allConfigs,
          unknownKey: []
        }
      } else {
        // Return specific configurations
        const configurationKey = []
        const unknownKey = []

        keys.forEach(key => {
          if (this.configurations.has(key)) {
            const config = this.configurations.get(key)
            configurationKey.push({
              key,
              value: config.value,
              readonly: config.readonly
            })
          } else {
            unknownKey.push(key)
          }
        })

        return {
          configurationKey,
          unknownKey
        }
      }
    } catch (error) {
      logger.error(`Error getting configuration for ${chargePointId}:`, error)
      throw error
    }
  }

  // Set configuration for a charge point
  setConfiguration(chargePointId, configurationKey) {
    try {
      const result = []
      const unknownKey = []

      configurationKey.forEach(config => {
        if (this.configurations.has(config.key)) {
          const existingConfig = this.configurations.get(config.key)
          
          if (existingConfig.readonly) {
            result.push({
              key: config.key,
              status: 'Rejected',
              reason: 'ReadOnly'
            })
          } else {
            // Validate configuration value
            const validationResult = this.validateConfigurationValue(config.key, config.value)
            if (validationResult.valid) {
              this.configurations.set(config.key, {
                value: config.value,
                readonly: existingConfig.readonly,
                description: existingConfig.description,
                lastUpdated: new Date()
              })
              result.push({
                key: config.key,
                status: 'Accepted'
              })
              logger.info(`Configuration updated for ${chargePointId}: ${config.key} = ${config.value}`)
            } else {
              result.push({
                key: config.key,
                status: 'Rejected',
                reason: validationResult.reason
              })
            }
          }
        } else {
          unknownKey.push(config.key)
        }
      })

      return {
        configurationStatus: result,
        unknownKey
      }
    } catch (error) {
      logger.error(`Error setting configuration for ${chargePointId}:`, error)
      throw error
    }
  }

  // Validate configuration value
  validateConfigurationValue(key, value) {
    const validations = {
      'HeartbeatInterval': (val) => {
        const num = parseInt(val)
        return num >= 60 && num <= 86400 ? { valid: true } : { valid: false, reason: 'Value must be between 60 and 86400 seconds' }
      },
      'ConnectionTimeOut': (val) => {
        const num = parseInt(val)
        return num >= 10 && num <= 300 ? { valid: true } : { valid: false, reason: 'Value must be between 10 and 300 seconds' }
      },
      'ResetRetries': (val) => {
        const num = parseInt(val)
        return num >= 0 && num <= 10 ? { valid: true } : { valid: false, reason: 'Value must be between 0 and 10' }
      },
      'MessageTimeout': (val) => {
        const num = parseInt(val)
        return num >= 5 && num <= 120 ? { valid: true } : { valid: false, reason: 'Value must be between 5 and 120 seconds' }
      },
      'MeterValueSampleInterval': (val) => {
        const num = parseInt(val)
        return num >= 1 && num <= 3600 ? { valid: true } : { valid: false, reason: 'Value must be between 1 and 3600 seconds' }
      },
      'MaxEnergyOnInvalidId': (val) => {
        const num = parseInt(val)
        return num >= 0 && num <= 100000 ? { valid: true } : { valid: false, reason: 'Value must be between 0 and 100000 Wh' }
      },
      'StopTransactionOnEVSideDisconnect': (val) => {
        return ['true', 'false'].includes(val.toLowerCase()) ? { valid: true } : { valid: false, reason: 'Value must be true or false' }
      },
      'StopTransactionOnInvalidId': (val) => {
        return ['true', 'false'].includes(val.toLowerCase()) ? { valid: true } : { valid: false, reason: 'Value must be true or false' }
      },
      'LocalAuthorizeOffline': (val) => {
        return ['true', 'false'].includes(val.toLowerCase()) ? { valid: true } : { valid: false, reason: 'Value must be true or false' }
      },
      'AllowOfflineTxForUnknownId': (val) => {
        return ['true', 'false'].includes(val.toLowerCase()) ? { valid: true } : { valid: false, reason: 'Value must be true or false' }
      },
      'AuthorizationCacheEnabled': (val) => {
        return ['true', 'false'].includes(val.toLowerCase()) ? { valid: true } : { valid: false, reason: 'Value must be true or false' }
      },
      'LocalPreAuthorize': (val) => {
        return ['true', 'false'].includes(val.toLowerCase()) ? { valid: true } : { valid: false, reason: 'Value must be true or false' }
      },
      'DisableEVSideDisconnect': (val) => {
        return ['true', 'false'].includes(val.toLowerCase()) ? { valid: true } : { valid: false, reason: 'Value must be true or false' }
      },
      'ConnectorPhaseRotation': (val) => {
        return ['RST', 'RTS', 'SRT', 'STR', 'TRS', 'TSR'].includes(val.toUpperCase()) ? { valid: true } : { valid: false, reason: 'Value must be one of: RST, RTS, SRT, STR, TRS, TSR' }
      }
    }

    const validator = validations[key]
    if (validator) {
      return validator(value)
    } else {
      return { valid: true } // No specific validation for this key
    }
  }

  // Get variables for a charge point
  getVariables(chargePointId, getVariableData = []) {
    try {
      if (getVariableData.length === 0) {
        // Return all variables
        const allVariables = []
        for (const [key, variable] of this.variables) {
          allVariables.push({
            attributeType: variable.attributeType || 'Actual',
            component: variable.component,
            variable: variable.variable,
            value: variable.value
          })
        }
        return {
          getVariableResult: allVariables
        }
      } else {
        // Return specific variables
        const getVariableResult = []

        getVariableData.forEach(request => {
          const key = `${request.component.name}:${request.variable.name}`
          if (this.variables.has(key)) {
            const variable = this.variables.get(key)
            getVariableResult.push({
              attributeType: request.attributeType || 'Actual',
              component: request.component,
              variable: request.variable,
              value: variable.value
            })
          } else {
            getVariableResult.push({
              attributeType: request.attributeType || 'Actual',
              component: request.component,
              variable: request.variable,
              value: null
            })
          }
        })

        return {
          getVariableResult
        }
      }
    } catch (error) {
      logger.error(`Error getting variables for ${chargePointId}:`, error)
      throw error
    }
  }

  // Set variables for a charge point
  setVariables(chargePointId, setVariableData = []) {
    try {
      const setVariableResult = []

      setVariableData.forEach(request => {
        const key = `${request.component.name}:${request.variable.name}`
        
        // Validate variable
        const validationResult = this.validateVariableValue(request.component.name, request.variable.name, request.value)
        
        if (validationResult.valid) {
          this.variables.set(key, {
            component: request.component,
            variable: request.variable,
            value: request.value,
            lastUpdated: new Date()
          })
          
          setVariableResult.push({
            component: request.component,
            variable: request.variable,
            attributeStatus: 'Accepted'
          })
          
          logger.info(`Variable set for ${chargePointId}: ${key} = ${request.value}`)
        } else {
          setVariableResult.push({
            component: request.component,
            variable: request.variable,
            attributeStatus: 'Rejected',
            attributeStatusInfo: {
              reason: validationResult.reason
            }
          })
        }
      })

      return {
        setVariableResult
      }
    } catch (error) {
      logger.error(`Error setting variables for ${chargePointId}:`, error)
      throw error
    }
  }

  // Validate variable value
  validateVariableValue(componentName, variableName, value) {
    // Basic validation - can be extended based on specific requirements
    if (value === null || value === undefined) {
      return { valid: false, reason: 'Value cannot be null or undefined' }
    }

    // Component-specific validations
    if (componentName === 'Connector' && variableName === 'AvailabilityState') {
      const validStates = ['Available', 'Occupied', 'Reserved', 'Unavailable', 'Faulted']
      if (!validStates.includes(value)) {
        return { valid: false, reason: `Invalid availability state. Must be one of: ${validStates.join(', ')}` }
      }
    }

    if (componentName === 'Connector' && variableName === 'Power') {
      const num = parseFloat(value)
      if (isNaN(num) || num < 0) {
        return { valid: false, reason: 'Power must be a positive number' }
      }
    }

    return { valid: true }
  }

  // Add custom variable
  addVariable(componentName, variableName, value, attributeType = 'Actual') {
    const key = `${componentName}:${variableName}`
    this.variables.set(key, {
      component: { name: componentName },
      variable: { name: variableName },
      value,
      attributeType,
      lastUpdated: new Date()
    })
    logger.info(`Custom variable added: ${key} = ${value}`)
  }

  // Remove variable
  removeVariable(componentName, variableName) {
    const key = `${componentName}:${variableName}`
    const removed = this.variables.delete(key)
    if (removed) {
      logger.info(`Variable removed: ${key}`)
    }
    return removed
  }

  // Get all configurations (for admin purposes)
  getAllConfigurations() {
    const configs = []
    for (const [key, config] of this.configurations) {
      configs.push({
        key,
        value: config.value,
        readonly: config.readonly,
        description: config.description,
        lastUpdated: config.lastUpdated
      })
    }
    return configs
  }

  // Get all variables (for admin purposes)
  getAllVariables() {
    const variables = []
    for (const [key, variable] of this.variables) {
      variables.push({
        key,
        component: variable.component,
        variable: variable.variable,
        value: variable.value,
        attributeType: variable.attributeType,
        lastUpdated: variable.lastUpdated
      })
    }
    return variables
  }
}

export default OCPPConfigurationManager

