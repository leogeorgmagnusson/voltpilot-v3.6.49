/**
 * Enhanced OCPP Connection Manager
 * Based on CitrineOS Core architecture
 */

import { WebSocket } from 'ws';
import { EventEmitter } from 'events';
import { 
  MessageType, 
  Action, 
  OCPPRequest, 
  OCPPResponse, 
  OCPPError,
  RegistrationStatus,
  AuthorizationStatus,
  ChargePointStatus,
  ChargePointErrorCode
} from './models/1.6/Common';
import {
  BootNotificationRequest,
  BootNotificationResponse,
  AuthorizeRequest,
  AuthorizeResponse,
  StatusNotificationRequest,
  StatusNotificationResponse,
  MeterValuesRequest,
  MeterValuesResponse,
  StartTransactionRequest,
  StartTransactionResponse,
  StopTransactionRequest,
  StopTransactionResponse,
  HeartbeatRequest,
  HeartbeatResponse,
  RemoteStartTransactionRequest,
  RemoteStartTransactionResponse,
  RemoteStopTransactionRequest,
  RemoteStopTransactionResponse,
  SetChargingProfileRequest,
  SetChargingProfileResponse,
  ClearChargingProfileRequest,
  ClearChargingProfileResponse,
  ChangeConfigurationRequest,
  ChangeConfigurationResponse,
  GetConfigurationRequest,
  GetConfigurationResponse,
  ResetRequest,
  ResetResponse,
  UnlockConnectorRequest,
  UnlockConnectorResponse
} from './models/1.6/Core';

export interface ChargerInfo {
  id: string;
  vendor: string;
  model: string;
  serialNumber?: string;
  firmwareVersion?: string;
  status: ChargePointStatus;
  errorCode: ChargePointErrorCode;
  lastHeartbeat: Date;
  connectors: ConnectorInfo[];
  activeTransaction?: ActiveTransaction;
  chargingProfiles: Map<number, any>;
  configuration: Map<string, string>;
}

export interface ConnectorInfo {
  id: number;
  status: ChargePointStatus;
  errorCode: ChargePointErrorCode;
  lastStatusUpdate: Date;
  meterValues: any[];
}

export interface ActiveTransaction {
  id: number;
  connectorId: number;
  idTag: string;
  startTime: Date;
  meterStart: number;
  currentMeterValue: number;
  power: number;
}

export interface OCPPConnection extends EventEmitter {
  chargerId: string;
  ws: WebSocket;
  chargerInfo: ChargerInfo;
  isConnected: boolean;
  lastMessageTime: Date;
  pendingRequests: Map<string, {
    resolve: (value: any) => void;
    reject: (error: any) => void;
    timeout: NodeJS.Timeout;
  }>;
}

export class OCPPConnectionManager extends EventEmitter {
  private connections: Map<string, OCPPConnection> = new Map();
  private messageHandlers: Map<Action, (connection: OCPPConnection, payload: any) => Promise<any>> = new Map();
  private requestTimeout: number = 30000; // 30 seconds

  constructor() {
    super();
    this.initializeMessageHandlers();
  }

  private initializeMessageHandlers(): void {
    // Core Profile handlers
    this.messageHandlers.set(Action.BOOT_NOTIFICATION, this.handleBootNotification.bind(this));
    this.messageHandlers.set(Action.AUTHORIZE, this.handleAuthorize.bind(this));
    this.messageHandlers.set(Action.STATUS_NOTIFICATION, this.handleStatusNotification.bind(this));
    this.messageHandlers.set(Action.METER_VALUES, this.handleMeterValues.bind(this));
    this.messageHandlers.set(Action.START_TRANSACTION, this.handleStartTransaction.bind(this));
    this.messageHandlers.set(Action.STOP_TRANSACTION, this.handleStopTransaction.bind(this));
    this.messageHandlers.set(Action.HEARTBEAT, this.handleHeartbeat.bind(this));
    this.messageHandlers.set(Action.DATA_TRANSFER, this.handleDataTransfer.bind(this));
  }

  public addConnection(chargerId: string, ws: WebSocket): OCPPConnection {
    const connection: OCPPConnection = {
      chargerId,
      ws,
      chargerInfo: this.createDefaultChargerInfo(chargerId),
      isConnected: true,
      lastMessageTime: new Date(),
      pendingRequests: new Map(),
      ...new EventEmitter()
    };

    this.setupWebSocketHandlers(connection);
    this.connections.set(chargerId, connection);

    this.emit('connectionAdded', connection);
    console.log(`🔌 OCPP connection added: ${chargerId}`);

    return connection;
  }

  public removeConnection(chargerId: string): void {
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

  public getConnection(chargerId: string): OCPPConnection | undefined {
    return this.connections.get(chargerId);
  }

  public getAllConnections(): OCPPConnection[] {
    return Array.from(this.connections.values());
  }

  public async sendRequest<T = any>(
    chargerId: string, 
    action: Action, 
    payload: any
  ): Promise<T> {
    const connection = this.connections.get(chargerId);
    if (!connection || !connection.isConnected) {
      throw new Error(`No active connection for charger ${chargerId}`);
    }

    const messageId = this.generateMessageId();
    const request: OCPPRequest = {
      messageType: MessageType.CALL,
      messageId,
      action,
      payload
    };

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        connection.pendingRequests.delete(messageId);
        reject(new Error(`Request timeout for ${action}`));
      }, this.requestTimeout);

      connection.pendingRequests.set(messageId, { resolve, reject, timeout });

      try {
        connection.ws.send(JSON.stringify(request));
        console.log(`📤 Sent ${action} to ${chargerId}:`, payload);
      } catch (error) {
        connection.pendingRequests.delete(messageId);
        clearTimeout(timeout);
        reject(error);
      }
    });
  }

  public async sendResponse(
    chargerId: string, 
    messageId: string, 
    payload: any
  ): Promise<void> {
    const connection = this.connections.get(chargerId);
    if (!connection || !connection.isConnected) {
      throw new Error(`No active connection for charger ${chargerId}`);
    }

    const response: OCPPResponse = {
      messageType: MessageType.CALL_RESULT,
      messageId,
      payload
    };

    connection.ws.send(JSON.stringify(response));
    console.log(`📤 Sent response to ${chargerId}:`, payload);
  }

  public async sendError(
    chargerId: string, 
    messageId: string, 
    errorCode: string, 
    errorDescription: string, 
    errorDetails?: any
  ): Promise<void> {
    const connection = this.connections.get(chargerId);
    if (!connection || !connection.isConnected) {
      throw new Error(`No active connection for charger ${chargerId}`);
    }

    const error: OCPPError = {
      messageType: MessageType.CALL_ERROR,
      messageId,
      errorCode,
      errorDescription,
      errorDetails
    };

    connection.ws.send(JSON.stringify(error));
    console.log(`📤 Sent error to ${chargerId}:`, error);
  }

  private setupWebSocketHandlers(connection: OCPPConnection): void {
    connection.ws.on('message', (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString());
        this.handleMessage(connection, message);
      } catch (error) {
        console.error(`❌ Failed to parse message from ${connection.chargerId}:`, error);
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

  private async handleMessage(connection: OCPPConnection, message: any[]): Promise<void> {
    const [messageType, messageId, action, payload] = message;
    connection.lastMessageTime = new Date();

    try {
      switch (messageType) {
        case MessageType.CALL:
          await this.handleIncomingCall(connection, messageId, action, payload);
          break;
        case MessageType.CALL_RESULT:
          await this.handleCallResult(connection, messageId, payload);
          break;
        case MessageType.CALL_ERROR:
          await this.handleCallError(connection, messageId, payload);
          break;
        default:
          console.warn(`⚠️ Unknown message type from ${connection.chargerId}:`, messageType);
      }
    } catch (error) {
      console.error(`❌ Error handling message from ${connection.chargerId}:`, error);
    }
  }

  private async handleIncomingCall(
    connection: OCPPConnection, 
    messageId: string, 
    action: Action, 
    payload: any
  ): Promise<void> {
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

  private async handleCallResult(
    connection: OCPPConnection, 
    messageId: string, 
    payload: any
  ): Promise<void> {
    const pendingRequest = connection.pendingRequests.get(messageId);
    if (pendingRequest) {
      clearTimeout(pendingRequest.timeout);
      connection.pendingRequests.delete(messageId);
      pendingRequest.resolve(payload);
    }
  }

  private async handleCallError(
    connection: OCPPConnection, 
    messageId: string, 
    payload: any
  ): Promise<void> {
    const pendingRequest = connection.pendingRequests.get(messageId);
    if (pendingRequest) {
      clearTimeout(pendingRequest.timeout);
      connection.pendingRequests.delete(messageId);
      pendingRequest.reject(new Error(payload.errorDescription || 'OCPP Error'));
    }
  }

  // Message Handlers
  private async handleBootNotification(
    connection: OCPPConnection, 
    payload: BootNotificationRequest
  ): Promise<BootNotificationResponse> {
    connection.chargerInfo.vendor = payload.chargePointVendor;
    connection.chargerInfo.model = payload.chargePointModel;
    connection.chargerInfo.serialNumber = payload.chargePointSerialNumber;
    connection.chargerInfo.firmwareVersion = payload.firmwareVersion;

    this.emit('bootNotification', connection, payload);

    return {
      status: RegistrationStatus.ACCEPTED,
      currentTime: new Date().toISOString(),
      interval: 300 // 5 minutes
    };
  }

  private async handleAuthorize(
    connection: OCPPConnection, 
    payload: AuthorizeRequest
  ): Promise<AuthorizeResponse> {
    // Simple authorization - accept all valid-looking tags
    const isValidTag = payload.idTag && payload.idTag.length > 0;
    
    this.emit('authorize', connection, payload);

    return {
      idTagInfo: {
        status: isValidTag ? AuthorizationStatus.ACCEPTED : AuthorizationStatus.INVALID
      }
    };
  }

  private async handleStatusNotification(
    connection: OCPPConnection, 
    payload: StatusNotificationRequest
  ): Promise<StatusNotificationResponse> {
    connection.chargerInfo.status = payload.status;
    connection.chargerInfo.errorCode = payload.errorCode;

    // Update connector status
    const connector = connection.chargerInfo.connectors.find(c => c.id === payload.connectorId);
    if (connector) {
      connector.status = payload.status;
      connector.errorCode = payload.errorCode;
      connector.lastStatusUpdate = new Date();
    }

    this.emit('statusNotification', connection, payload);

    return {}; // Empty response
  }

  private async handleMeterValues(
    connection: OCPPConnection, 
    payload: MeterValuesRequest
  ): Promise<MeterValuesResponse> {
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

    this.emit('meterValues', connection, payload);

    return {}; // Empty response
  }

  private async handleStartTransaction(
    connection: OCPPConnection, 
    payload: StartTransactionRequest
  ): Promise<StartTransactionResponse> {
    const transactionId = Date.now(); // Simple transaction ID generation
    
    connection.chargerInfo.activeTransaction = {
      id: transactionId,
      connectorId: payload.connectorId,
      idTag: payload.idTag,
      startTime: new Date(),
      meterStart: payload.meterStart,
      currentMeterValue: payload.meterStart,
      power: 0
    };

    this.emit('startTransaction', connection, payload, transactionId);

    return {
      transactionId,
      idTagInfo: {
        status: AuthorizationStatus.ACCEPTED
      }
    };
  }

  private async handleStopTransaction(
    connection: OCPPConnection, 
    payload: StopTransactionRequest
  ): Promise<StopTransactionResponse> {
    if (connection.chargerInfo.activeTransaction && 
        connection.chargerInfo.activeTransaction.id === payload.transactionId) {
      connection.chargerInfo.activeTransaction = undefined;
    }

    this.emit('stopTransaction', connection, payload);

    return {
      idTagInfo: {
        status: AuthorizationStatus.ACCEPTED
      }
    };
  }

  private async handleHeartbeat(
    connection: OCPPConnection, 
    payload: HeartbeatRequest
  ): Promise<HeartbeatResponse> {
    connection.chargerInfo.lastHeartbeat = new Date();

    this.emit('heartbeat', connection, payload);

    return {
      currentTime: new Date().toISOString()
    };
  }

  private async handleDataTransfer(
    connection: OCPPConnection, 
    payload: any
  ): Promise<any> {
    this.emit('dataTransfer', connection, payload);

    return {
      status: 'Accepted'
    };
  }

  private createDefaultChargerInfo(chargerId: string): ChargerInfo {
    return {
      id: chargerId,
      vendor: 'Unknown',
      model: 'Unknown',
      status: ChargePointStatus.UNAVAILABLE,
      errorCode: ChargePointErrorCode.NO_ERROR,
      lastHeartbeat: new Date(),
      connectors: [
        {
          id: 1,
          status: ChargePointStatus.UNAVAILABLE,
          errorCode: ChargePointErrorCode.NO_ERROR,
          lastStatusUpdate: new Date(),
          meterValues: []
        }
      ],
      chargingProfiles: new Map(),
      configuration: new Map()
    };
  }

  private generateMessageId(): string {
    return Date.now().toString() + Math.random().toString(36).substr(2, 9);
  }

  // Public API methods for external use
  public async remoteStartTransaction(
    chargerId: string, 
    connectorId: number, 
    idTag: string
  ): Promise<RemoteStartTransactionResponse> {
    return this.sendRequest<RemoteStartTransactionResponse>(
      chargerId, 
      Action.REMOTE_START_TRANSACTION, 
      { connectorId, idTag }
    );
  }

  public async remoteStopTransaction(
    chargerId: string, 
    transactionId: number
  ): Promise<RemoteStopTransactionResponse> {
    return this.sendRequest<RemoteStopTransactionResponse>(
      chargerId, 
      Action.REMOTE_STOP_TRANSACTION, 
      { transactionId }
    );
  }

  public async setChargingProfile(
    chargerId: string, 
    connectorId: number, 
    chargingProfile: any
  ): Promise<SetChargingProfileResponse> {
    return this.sendRequest<SetChargingProfileResponse>(
      chargerId, 
      Action.SET_CHARGING_PROFILE, 
      { connectorId, csChargingProfiles: chargingProfile }
    );
  }

  public async clearChargingProfile(
    chargerId: string, 
    id?: number, 
    connectorId?: number
  ): Promise<ClearChargingProfileResponse> {
    return this.sendRequest<ClearChargingProfileResponse>(
      chargerId, 
      Action.CLEAR_CHARGING_PROFILE, 
      { id, connectorId }
    );
  }

  public async changeConfiguration(
    chargerId: string, 
    key: string, 
    value: string
  ): Promise<ChangeConfigurationResponse> {
    return this.sendRequest<ChangeConfigurationResponse>(
      chargerId, 
      Action.CHANGE_CONFIGURATION, 
      { key, value }
    );
  }

  public async getConfiguration(
    chargerId: string, 
    keys?: string[]
  ): Promise<GetConfigurationResponse> {
    return this.sendRequest<GetConfigurationResponse>(
      chargerId, 
      Action.GET_CONFIGURATION, 
      { key: keys }
    );
  }

  public async reset(
    chargerId: string, 
    type: 'Hard' | 'Soft'
  ): Promise<ResetResponse> {
    return this.sendRequest<ResetResponse>(
      chargerId, 
      Action.RESET, 
      { type }
    );
  }

  public async unlockConnector(
    chargerId: string, 
    connectorId: number
  ): Promise<UnlockConnectorResponse> {
    return this.sendRequest<UnlockConnectorResponse>(
      chargerId, 
      Action.UNLOCK_CONNECTOR, 
      { connectorId }
    );
  }
}

