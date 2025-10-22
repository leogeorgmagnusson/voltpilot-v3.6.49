/**
 * Enhanced OCPP Connection Manager (JavaScript version)
 * Based on CitrineOS Core architecture
 */

import { EventEmitter } from 'events';
import { OCPPSecurityManager } from './OCPPSecurityManager.js';
import { OCPPConfigurationManager } from './OCPPConfigurationManager.js';
import { OCPPChargingProfileManager } from './OCPPChargingProfileManager.js';
import { OCPPFirmwareManager } from './OCPPFirmwareManager.js';
import { OCPPCertificateManager } from './OCPPCertificateManager.js';
import { OCPPReservationManager } from './OCPPReservationManager.js';

export class OCPPConnectionManager extends EventEmitter {
  constructor() {
    super();
    this.connections = new Map();
    this.messageHandlers = new Map();
    this.requestTimeout = 30000; // 30 seconds
    this.securityManager = new OCPPSecurityManager();
    this.configurationManager = new OCPPConfigurationManager();
    this.chargingProfileManager = new OCPPChargingProfileManager();
    this.firmwareManager = new OCPPFirmwareManager();
    this.certificateManager = new OCPPCertificateManager();
    this.reservationManager = new OCPPReservationManager();
    this.initializeMessageHandlers();
  }

  initializeMessageHandlers() {
    // Core Profile handlers
    this.messageHandlers.set('BootNotification', this.handleBootNotification.bind(this));
    this.messageHandlers.set('Authorize', this.handleAuthorize.bind(this));
    this.messageHandlers.set('StatusNotification', this.handleStatusNotification.bind(this));
    this.messageHandlers.set('MeterValues', this.handleMeterValues.bind(this));
    this.messageHandlers.set('StartTransaction', this.handleStartTransaction.bind(this));
    this.messageHandlers.set('StopTransaction', this.handleStopTransaction.bind(this));
    this.messageHandlers.set('TransactionEvent', this.handleTransactionEvent.bind(this));
    this.messageHandlers.set('Heartbeat', this.handleHeartbeat.bind(this));
    this.messageHandlers.set('DataTransfer', this.handleDataTransfer.bind(this));
    
    // Configuration Management handlers
    this.messageHandlers.set('GetConfiguration', this.handleGetConfiguration.bind(this));
    this.messageHandlers.set('ChangeConfiguration', this.handleChangeConfiguration.bind(this));
    this.messageHandlers.set('GetVariables', this.handleGetVariables.bind(this));
    this.messageHandlers.set('SetVariables', this.handleSetVariables.bind(this));
    
    // Charging Profile Management handlers
    this.messageHandlers.set('SetChargingProfile', this.handleSetChargingProfile.bind(this));
    this.messageHandlers.set('ClearChargingProfile', this.handleClearChargingProfile.bind(this));
    this.messageHandlers.set('GetChargingProfiles', this.handleGetChargingProfiles.bind(this));
    
    // Firmware Management handlers
    this.messageHandlers.set('UpdateFirmware', this.handleUpdateFirmware.bind(this));
    this.messageHandlers.set('GetDiagnostics', this.handleGetDiagnostics.bind(this));
    
    // Certificate Management handlers
    this.messageHandlers.set('InstallCertificate', this.handleInstallCertificate.bind(this));
    this.messageHandlers.set('GetInstalledCertificateIds', this.handleGetInstalledCertificateIds.bind(this));
    this.messageHandlers.set('DeleteCertificate', this.handleDeleteCertificate.bind(this));
    
    // Reservation Management handlers
    this.messageHandlers.set('ReserveNow', this.handleReserveNow.bind(this));
    this.messageHandlers.set('CancelReservation', this.handleCancelReservation.bind(this));
  }

  addConnection(chargerId, ws, authHeader = null) {
    // Validate authentication if required
    const securityProfile = this.securityManager.getSecurityProfile(chargerId);
    if (securityProfile === 'BasicAuth' && authHeader) {
      const isValid = this.securityManager.validateBasicAuth(chargerId, authHeader);
      if (!isValid) {
        this.securityManager.logSecurityEvent('auth_failure', chargerId, { reason: 'Invalid credentials' });
        ws.close(1008, 'Authentication failed');
        return null;
      }
      this.securityManager.logSecurityEvent('auth_success', chargerId);
    }

    const connection = new EventEmitter();
    connection.chargerId = chargerId;
    connection.ws = ws;
    connection.chargerInfo = this.createDefaultChargerInfo(chargerId);
    connection.isConnected = true;
    connection.lastMessageTime = new Date();
    connection.pendingRequests = new Map();
    connection.securityProfile = securityProfile;
    connection.authenticated = securityProfile === 'None' || (securityProfile === 'BasicAuth' && authHeader);

    this.setupWebSocketHandlers(connection);
    this.connections.set(chargerId, connection);

    this.emit('connectionAdded', connection);
    this.securityManager.logSecurityEvent('connection_established', chargerId, { securityProfile });
    console.log(`🔌 OCPP connection added: ${chargerId} (${securityProfile})`);

    return connection;
  }

  removeConnection(chargerId) {
    const connection = this.connections.get(chargerId);
    if (connection) {
      // Clear all pending requests
      connection.pendingRequests.forEach(({ reject, timeout }) => {
        clearTimeout(timeout);
        reject(new Error('Connection closed'));
      });
      connection.pendingRequests.clear();

      connection.isConnected = false;
      this.connections.delete(chargerId);

      this.emit('connectionRemoved', connection);
      console.log(`🔌 OCPP connection removed: ${chargerId}`);
    }
  }

  getConnection(chargerId) {
    return this.connections.get(chargerId);
  }

  getAllConnections() {
    return Array.from(this.connections.values());
  }

  async sendRequest(chargerId, action, payload) {
    const connection = this.connections.get(chargerId);
    if (!connection || !connection.isConnected) {
      throw new Error(`No active connection for charger ${chargerId}`);
    }

    const messageId = this.generateMessageId();
    const request = [2, messageId, action, payload]; // OCPP 1.6 format
    const startAt = Date.now();

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        connection.pendingRequests.delete(messageId);
        reject(new Error(`Request timeout for ${action}`));
      }, this.requestTimeout);

      connection.pendingRequests.set(messageId, { resolve, reject, timeout, startAt, action });

      try {
        connection.ws.send(JSON.stringify(request));
        console.log(`📤 Sent ${action} to ${chargerId} (messageId: ${messageId}):`, payload);
        console.log(`📤 Pending requests for ${chargerId}:`, Array.from(connection.pendingRequests.keys()));
      } catch (error) {
        connection.pendingRequests.delete(messageId);
        clearTimeout(timeout);
        reject(error);
      }
    });
  }

  async sendResponse(chargerId, messageId, payload) {
    const connection = this.connections.get(chargerId);
    if (!connection || !connection.isConnected) {
      throw new Error(`No active connection for charger ${chargerId}`);
    }

    const response = [3, messageId, payload]; // OCPP 1.6 CALL_RESULT format
    connection.ws.send(JSON.stringify(response));
    console.log(`📤 Sent response to ${chargerId}:`, payload);
  }

  async sendError(chargerId, messageId, errorCode, errorDescription, errorDetails) {
    const connection = this.connections.get(chargerId);
    if (!connection || !connection.isConnected) {
      throw new Error(`No active connection for charger ${chargerId}`);
    }

    const error = [4, messageId, errorCode, errorDescription, errorDetails]; // OCPP 1.6 CALL_ERROR format
    connection.ws.send(JSON.stringify(error));
    console.log(`📤 Sent error to ${chargerId}:`, error);
  }

  setupWebSocketHandlers(connection) {
    connection.ws.on('message', async (data) => {
      try {
        const rawMessage = JSON.parse(data.toString());
        
        // Convert VCP object format to standard OCPP array format if needed
        let message = rawMessage;
        if (!Array.isArray(rawMessage) && typeof rawMessage === 'object') {
          // VCP library sends: {messageTypeId: 2, uniqueId: "...", action: "...", payload: {...}}
          // OCPP spec requires: [2, "uniqueId", "action", {...}]
          if (rawMessage.messageTypeId && rawMessage.uniqueId && rawMessage.action) {
            message = [
              rawMessage.messageTypeId,
              rawMessage.uniqueId,
              rawMessage.action,
              rawMessage.payload || {}
            ];
            console.log(`🔄 Converted VCP message format for ${connection.chargerId}: ${rawMessage.action}`);
          } else {
            console.error(`❌ Unknown OCPP message format from ${connection.chargerId}`);
            console.error(`📋 Received:`, JSON.stringify(rawMessage).substring(0, 300));
            return;
          }
        }
        
        // Validate message is now an array
        if (!Array.isArray(message)) {
          console.error(`❌ Invalid OCPP message format from ${connection.chargerId}: expected array after conversion`);
          return;
        }
        
        await this.handleMessage(connection, message);
      } catch (error) {
        console.error(`❌ Failed to parse message from ${connection.chargerId}:`, error);
        console.error(`📋 Raw data:`, data.toString().substring(0, 200));
      }
    });

    connection.ws.on('close', () => {
      this.removeConnection(connection.chargerId);
    });

    connection.ws.on('error', (error) => {
      console.error(`❌ WebSocket error for ${connection.chargerId}:`, error);
      this.removeConnection(connection.chargerId);
    });
  }

  async handleMessage(connection, message) {
    const messageType = message[0];
    connection.lastMessageTime = new Date();

    try {
      switch (messageType) {
        case 2: // CALL - format: [2, messageId, action, payload]
          const [, callMessageId, action, payload] = message;
          await this.handleIncomingCall(connection, callMessageId, action, payload);
          break;
        case 3: // CALL_RESULT - format: [3, messageId, payload]
          const [, resultMessageId, resultPayload] = message;
          await this.handleCallResult(connection, resultMessageId, resultPayload);
          break;
        case 4: // CALL_ERROR - format: [4, messageId, errorCode, errorDescription, errorDetails]
          const [, errorMessageId, errorCode, errorDescription, errorDetails] = message;
          await this.handleCallError(connection, errorMessageId, { errorCode, errorDescription, errorDetails });
          break;
        default:
          console.warn(`⚠️ Unknown message type from ${connection.chargerId}:`, messageType);
      }
    } catch (error) {
      console.error(`❌ Error handling message from ${connection.chargerId}:`, error);
    }
  }

  async handleIncomingCall(connection, messageId, action, payload) {
    const handler = this.messageHandlers.get(action);
    if (handler) {
      try {
        const response = await handler(connection, payload);
        await this.sendResponse(connection.chargerId, messageId, response);
      } catch (error) {
        await this.sendError(
          connection.chargerId, 
          messageId, 
          'InternalError', 
          error instanceof Error ? error.message : 'Unknown error'
        );
      }
    } else {
      await this.sendError(
        connection.chargerId, 
        messageId, 
        'NotImplemented', 
        `Action ${action} not implemented`
      );
    }
  }

  async handleCallResult(connection, messageId, payload) {
    const pendingRequest = connection.pendingRequests.get(messageId);
    if (pendingRequest) {
      const latencyMs = Date.now() - (pendingRequest.startAt || Date.now());
      console.log(`✅ OCPP CallResult resolved`, {
        chargerId: connection.chargerId,
        messageId,
        action: pendingRequest.action,
        latencyMs,
        payload
      });
      clearTimeout(pendingRequest.timeout);
      connection.pendingRequests.delete(messageId);
      pendingRequest.resolve(payload);
    } else {
      console.log(`❌ No pending request found for CallResult`, {
        chargerId: connection.chargerId,
        messageId,
        payload,
        pendingKeys: Array.from(connection.pendingRequests.keys())
      });
    }
  }

  async handleCallError(connection, messageId, payload) {
    const pendingRequest = connection.pendingRequests.get(messageId);
    if (pendingRequest) {
      clearTimeout(pendingRequest.timeout);
      connection.pendingRequests.delete(messageId);
      pendingRequest.reject(new Error(payload.errorDescription || 'OCPP Error'));
    }
  }

  // Message Handlers
  async handleBootNotification(connection, payload) {
    connection.chargerInfo.vendor = payload.chargePointVendor;
    connection.chargerInfo.model = payload.chargePointModel;
    connection.chargerInfo.serialNumber = payload.chargePointSerialNumber;
    connection.chargerInfo.firmwareVersion = payload.firmwareVersion;

    connection.emit('bootNotification', connection, payload);

    return {
      status: 'Accepted',
      currentTime: new Date().toISOString(),
      interval: 300 // 5 minutes
    };
  }

  async handleAuthorize(connection, payload) {
    const isValidTag = payload.idTag && payload.idTag.length > 0;
    
    connection.emit('authorize', connection, payload);

    return {
      idTagInfo: {
        status: isValidTag ? 'Accepted' : 'Invalid'
      }
    };
  }

  async handleStatusNotification(connection, payload) {
    connection.chargerInfo.status = payload.status;
    connection.chargerInfo.errorCode = payload.errorCode;

    // Update connector status
    const connector = connection.chargerInfo.connectors.find(c => c.id === payload.connectorId);
    if (connector) {
      connector.status = payload.status;
      connector.errorCode = payload.errorCode;
      connector.lastStatusUpdate = new Date();
    }

    connection.emit('statusNotification', connection, payload);

    return {}; // Empty response
  }

  async handleMeterValues(connection, payload) {
    // Update connector meter values
    const connector = connection.chargerInfo.connectors.find(c => c.id === payload.connectorId);
    if (connector) {
      connector.meterValues = payload.meterValue;
    }

    // Update active transaction if exists
    if (connection.chargerInfo.activeTransaction && payload.transactionId === connection.chargerInfo.activeTransaction.id) {
      const latestMeterValue = payload.meterValue[payload.meterValue.length - 1];
      if (latestMeterValue && latestMeterValue.sampledValue.length > 0) {
        const energyValue = latestMeterValue.sampledValue.find(sv => 
          sv.measurand === 'Energy.Active.Import.Register' || sv.measurand === 'Energy.Active.Import.Interval'
        );
        if (energyValue) {
          connection.chargerInfo.activeTransaction.currentMeterValue = parseFloat(energyValue.value);
        }
      }
    }

    connection.emit('meterValues', connection, payload);

    return {}; // Empty response
  }

  async handleStartTransaction(connection, payload) {
    const transactionId = Date.now();
    
    connection.chargerInfo.activeTransaction = {
      id: transactionId,
      connectorId: payload.connectorId,
      idTag: payload.idTag,
      startTime: new Date(),
      meterStart: payload.meterStart,
      currentMeterValue: payload.meterStart,
      power: 0
    };

    connection.emit('startTransaction', connection, payload, transactionId);

    return {
      transactionId,
      idTagInfo: {
        status: 'Accepted'
      }
    };
  }

  async handleStopTransaction(connection, payload) {
    if (connection.chargerInfo.activeTransaction && 
        connection.chargerInfo.activeTransaction.id === payload.transactionId) {
      connection.chargerInfo.activeTransaction = undefined;
    }

    connection.emit('stopTransaction', connection, payload);

    return {
      idTagInfo: {
        status: 'Accepted'
      }
    };
  }

  async handleTransactionEvent(connection, payload) {
    const { eventType, transactionInfo, idToken, evse } = payload;
    
    if (eventType === 'Started') {
      const transactionId = transactionInfo.transactionId;
      
      connection.chargerInfo.activeTransaction = {
        id: transactionId,
        connectorId: evse.connectorId,
        idTag: idToken.idToken,
        startTime: new Date(),
        meterStart: 0,
        currentMeterValue: 0,
        power: 0
      };
    } else if (eventType === 'Ended') {
      if (connection.chargerInfo.activeTransaction && 
          connection.chargerInfo.activeTransaction.id === transactionInfo.transactionId) {
        connection.chargerInfo.activeTransaction = undefined;
      }
    }

    connection.emit('transactionEvent', connection, payload);

    return {
      status: 'Accepted',
      statusInfo: {
        reasonCode: 'TransactionEventAccepted'
      }
    };
  }

  async handleHeartbeat(connection, payload) {
    connection.chargerInfo.lastHeartbeat = new Date();

    connection.emit('heartbeat', connection, payload);

    return {
      currentTime: new Date().toISOString()
    };
  }

  async handleDataTransfer(connection, payload) {
    connection.emit('dataTransfer', connection, payload);

    return {
      status: 'Accepted'
    };
  }

  createDefaultChargerInfo(chargerId) {
    return {
      id: chargerId,
      vendor: 'Unknown',
      model: 'Unknown',
      status: 'Unavailable',
      errorCode: 'NoError',
      lastHeartbeat: new Date(),
      connectors: [
        {
          id: 1,
          status: 'Unavailable',
          errorCode: 'NoError',
          lastStatusUpdate: new Date(),
          meterValues: []
        }
      ],
      chargingProfiles: new Map(),
      configuration: new Map()
    };
  }

  generateMessageId() {
    return Date.now().toString() + Math.random().toString(36).substr(2, 9);
  }

  // Public API methods for external use
  async remoteStartTransaction(chargerId, connectorId, idTag) {
    return this.sendRequest(chargerId, 'RemoteStartTransaction', { connectorId, idTag });
  }

  async remoteStopTransaction(chargerId, transactionId) {
    return this.sendRequest(chargerId, 'RemoteStopTransaction', { transactionId });
  }

  async setChargingProfile(chargerId, connectorId, chargingProfile) {
    return this.sendRequest(chargerId, 'SetChargingProfile', { connectorId, csChargingProfiles: chargingProfile });
  }

  async clearChargingProfile(chargerId, id, connectorId) {
    return this.sendRequest(chargerId, 'ClearChargingProfile', { id, connectorId });
  }

  async changeConfiguration(chargerId, key, value) {
    return this.sendRequest(chargerId, 'ChangeConfiguration', { key, value });
  }

  async getConfiguration(chargerId, keys) {
    return this.sendRequest(chargerId, 'GetConfiguration', { key: keys });
  }

  async reset(chargerId, type) {
    return this.sendRequest(chargerId, 'Reset', { type });
  }

  async unlockConnector(chargerId, connectorId) {
    return this.sendRequest(chargerId, 'UnlockConnector', { connectorId });
  }

  // Configuration Management Handlers
  async handleGetConfiguration(connection, payload) {
    try {
      const result = this.configurationManager.getConfiguration(connection.chargerId, payload.key);
      return {
        configurationKey: result.configurationKey,
        unknownKey: result.unknownKey
      };
    } catch (error) {
      console.error(`Error handling GetConfiguration for ${connection.chargerId}:`, error);
      return {
        configurationKey: [],
        unknownKey: payload.key || []
      };
    }
  }

  async handleChangeConfiguration(connection, payload) {
    try {
      const result = this.configurationManager.setConfiguration(connection.chargerId, payload.configurationKey);
      return {
        status: result.configurationStatus[0]?.status || 'Rejected',
        statusInfo: result.configurationStatus[0]?.reason ? { reason: result.configurationStatus[0].reason } : undefined
      };
    } catch (error) {
      console.error(`Error handling ChangeConfiguration for ${connection.chargerId}:`, error);
      return {
        status: 'Rejected',
        statusInfo: { reason: 'Internal error' }
      };
    }
  }

  async handleGetVariables(connection, payload) {
    try {
      const result = this.configurationManager.getVariables(connection.chargerId, payload.getVariableData);
      return result;
    } catch (error) {
      console.error(`Error handling GetVariables for ${connection.chargerId}:`, error);
      return {
        getVariableResult: []
      };
    }
  }

  async handleSetVariables(connection, payload) {
    try {
      const result = this.configurationManager.setVariables(connection.chargerId, payload.setVariableData);
      return result;
    } catch (error) {
      console.error(`Error handling SetVariables for ${connection.chargerId}:`, error);
      return {
        setVariableResult: []
      };
    }
  }

  // Charging Profile Management Handlers
  async handleSetChargingProfile(connection, payload) {
    try {
      const result = this.chargingProfileManager.setChargingProfile(connection.chargerId, payload);
      return result;
    } catch (error) {
      console.error(`Error handling SetChargingProfile for ${connection.chargerId}:`, error);
      return {
        status: 'Rejected',
        statusInfo: { reason: 'Internal error' }
      };
    }
  }

  async handleClearChargingProfile(connection, payload) {
    try {
      const result = this.chargingProfileManager.clearChargingProfile(connection.chargerId, payload);
      return result;
    } catch (error) {
      console.error(`Error handling ClearChargingProfile for ${connection.chargerId}:`, error);
      return {
        status: 'Rejected',
        statusInfo: { reason: 'Internal error' }
      };
    }
  }

  async handleGetChargingProfiles(connection, payload) {
    try {
      const result = this.chargingProfileManager.getChargingProfiles(connection.chargerId, payload);
      return result;
    } catch (error) {
      console.error(`Error handling GetChargingProfiles for ${connection.chargerId}:`, error);
      return {
        status: 'Rejected',
        statusInfo: { reason: 'Internal error' }
      };
    }
  }

  // Firmware Management Handlers
  async handleUpdateFirmware(connection, payload) {
    try {
      const result = await this.firmwareManager.updateFirmware(connection.chargerId, payload);
      return result;
    } catch (error) {
      console.error(`Error handling UpdateFirmware for ${connection.chargerId}:`, error);
      return {
        status: 'Rejected',
        statusInfo: { reason: 'Internal error' }
      };
    }
  }

  async handleGetDiagnostics(connection, payload) {
    try {
      const result = await this.firmwareManager.getDiagnostics(connection.chargerId, payload);
      return result;
    } catch (error) {
      console.error(`Error handling GetDiagnostics for ${connection.chargerId}:`, error);
      return {
        status: 'Rejected',
        statusInfo: { reason: 'Internal error' }
      };
    }
  }

  // Certificate Management Handlers
  async handleInstallCertificate(connection, payload) {
    try {
      const result = await this.certificateManager.installCertificate(
        connection.chargerId, 
        payload.certificateType, 
        payload.certificate
      );
      return result;
    } catch (error) {
      console.error(`Error handling InstallCertificate for ${connection.chargerId}:`, error);
      return {
        status: 'Rejected',
        statusInfo: { reason: 'Internal error' }
      };
    }
  }

  async handleGetInstalledCertificateIds(connection, payload) {
    try {
      const result = await this.certificateManager.getInstalledCertificateIds(
        connection.chargerId, 
        payload.certificateType
      );
      return result;
    } catch (error) {
      console.error(`Error handling GetInstalledCertificateIds for ${connection.chargerId}:`, error);
      return {
        status: 'Rejected',
        statusInfo: { reason: 'Internal error' }
      };
    }
  }

  async handleDeleteCertificate(connection, payload) {
    try {
      const result = await this.certificateManager.deleteCertificate(
        connection.chargerId, 
        payload.certificateHashData
      );
      return result;
    } catch (error) {
      console.error(`Error handling DeleteCertificate for ${connection.chargerId}:`, error);
      return {
        status: 'Rejected',
        statusInfo: { reason: 'Internal error' }
      };
    }
  }

  // Reservation Management Handlers
  async handleReserveNow(connection, payload) {
    try {
      const result = await this.reservationManager.reserveNow(connection.chargerId, payload);
      return result;
    } catch (error) {
      console.error(`Error handling ReserveNow for ${connection.chargerId}:`, error);
      return {
        status: 'Rejected',
        statusInfo: { reason: 'Internal error' }
      };
    }
  }

  async handleCancelReservation(connection, payload) {
    try {
      const result = await this.reservationManager.cancelReservation(connection.chargerId, payload.reservationId);
      return result;
    } catch (error) {
      console.error(`Error handling CancelReservation for ${connection.chargerId}:`, error);
      return {
        status: 'Rejected',
        statusInfo: { reason: 'Internal error' }
      };
    }
  }
}
