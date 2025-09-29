/**
 * OCPP 1.6 Core Profile Messages
 * Based on CitrineOS Core implementation
 */

import { 
  Action, 
  AuthorizationStatus, 
  AvailabilityStatus, 
  AvailabilityType, 
  ChargePointErrorCode, 
  ChargePointStatus, 
  ConfigurationStatus, 
  DataTransferStatus, 
  RegistrationStatus, 
  ResetStatus, 
  ResetType, 
  TransactionEvent, 
  TriggerMessageStatus,
  UnitOfMeasure,
  ValueFormat,
  ReadingContext,
  Measurand,
  Phase,
  Location
} from './Common';

// BootNotification
export interface BootNotificationRequest {
  chargePointVendor: string;
  chargePointModel: string;
  chargePointSerialNumber?: string;
  chargeBoxSerialNumber?: string;
  firmwareVersion?: string;
  iccid?: string;
  imsi?: string;
  meterType?: string;
  meterSerialNumber?: string;
}

export interface BootNotificationResponse {
  status: RegistrationStatus;
  currentTime: string;
  interval: number;
}

// Authorize
export interface AuthorizeRequest {
  idTag: string;
}

export interface AuthorizeResponse {
  idTagInfo: IdTagInfo;
}

export interface IdTagInfo {
  status: AuthorizationStatus;
  expiryDate?: string;
  parentIdTag?: string;
}

// StatusNotification
export interface StatusNotificationRequest {
  connectorId: number;
  errorCode: ChargePointErrorCode;
  status: ChargePointStatus;
  timestamp?: string;
  info?: string;
  vendorId?: string;
  vendorErrorCode?: string;
}

export interface StatusNotificationResponse {
  // Empty response
}

// MeterValues
export interface MeterValuesRequest {
  connectorId: number;
  transactionId?: number;
  meterValue: MeterValue[];
}

export interface MeterValuesResponse {
  // Empty response
}

export interface MeterValue {
  timestamp: string;
  sampledValue: SampledValue[];
}

export interface SampledValue {
  value: string;
  context?: ReadingContext;
  format?: ValueFormat;
  measurand?: Measurand;
  phase?: Phase;
  location?: Location;
  unit?: UnitOfMeasure;
}

// StartTransaction
export interface StartTransactionRequest {
  connectorId: number;
  idTag: string;
  meterStart: number;
  timestamp: string;
  reservationId?: number;
}

export interface StartTransactionResponse {
  transactionId: number;
  idTagInfo: IdTagInfo;
}

// StopTransaction
export interface StopTransactionRequest {
  transactionId: number;
  timestamp: string;
  meterStop: number;
  reason?: string;
  idTag?: string;
  transactionData?: MeterValue[];
}

export interface StopTransactionResponse {
  idTagInfo?: IdTagInfo;
}

// Heartbeat
export interface HeartbeatRequest {
  // Empty request
}

export interface HeartbeatResponse {
  currentTime: string;
}

// DataTransfer
export interface DataTransferRequest {
  vendorId: string;
  messageId?: string;
  data?: string;
}

export interface DataTransferResponse {
  status: DataTransferStatus;
  data?: string;
}

// ChangeConfiguration
export interface ChangeConfigurationRequest {
  key: string;
  value: string;
}

export interface ChangeConfigurationResponse {
  status: ConfigurationStatus;
}

// GetConfiguration
export interface GetConfigurationRequest {
  key?: string[];
}

export interface GetConfigurationResponse {
  configurationKey: ConfigurationKey[];
  unknownKey?: string[];
}

export interface ConfigurationKey {
  key: string;
  readonly: boolean;
  value?: string;
}

// ChangeAvailability
export interface ChangeAvailabilityRequest {
  connectorId: number;
  type: AvailabilityType;
}

export interface ChangeAvailabilityResponse {
  status: AvailabilityStatus;
}

// GetDiagnostics
export interface GetDiagnosticsRequest {
  location: string;
  retries?: number;
  retryInterval?: number;
  startTime?: string;
  stopTime?: string;
}

export interface GetDiagnosticsResponse {
  fileName?: string;
}

// UpdateFirmware
export interface UpdateFirmwareRequest {
  location: string;
  retrieveDate: string;
  retries?: number;
  retryInterval?: number;
}

export interface UpdateFirmwareResponse {
  // Empty response
}

// Reset
export interface ResetRequest {
  type: ResetType;
}

export interface ResetResponse {
  status: ResetStatus;
}

// UnlockConnector
export interface UnlockConnectorRequest {
  connectorId: number;
}

export interface UnlockConnectorResponse {
  status: UnlockStatus;
}

export enum UnlockStatus {
  UNLOCKED = "Unlocked",
  UNLOCK_FAILED = "UnlockFailed",
  NOT_SUPPORTED = "NotSupported"
}

// RemoteStartTransaction
export interface RemoteStartTransactionRequest {
  connectorId?: number;
  idTag: string;
  chargingProfile?: ChargingProfile;
}

export interface RemoteStartTransactionResponse {
  status: RemoteStartStopStatus;
}

// RemoteStopTransaction
export interface RemoteStopTransactionRequest {
  transactionId: number;
}

export interface RemoteStopTransactionResponse {
  status: RemoteStartStopStatus;
}

export enum RemoteStartStopStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected"
}

// ClearCache
export interface ClearCacheRequest {
  // Empty request
}

export interface ClearCacheResponse {
  status: ClearCacheStatus;
}

export enum ClearCacheStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected"
}

// GetLocalListVersion
export interface GetLocalListVersionRequest {
  // Empty request
}

export interface GetLocalListVersionResponse {
  listVersion: number;
}

// SendLocalList
export interface SendLocalListRequest {
  listVersion: number;
  localAuthorizationList?: AuthorizationData[];
  updateType: UpdateType;
}

export interface SendLocalListResponse {
  status: SendLocalListStatus;
}

export interface AuthorizationData {
  idTag: string;
  idTagInfo?: IdTagInfo;
}

export enum UpdateType {
  DIFFERENTIAL = "Differential",
  FULL = "Full"
}

export enum SendLocalListStatus {
  ACCEPTED = "Accepted",
  FAILED = "Failed",
  NOT_SUPPORTED = "NotSupported",
  VERSION_MISMATCH = "VersionMismatch"
}

// CancelReservation
export interface CancelReservationRequest {
  reservationId: number;
}

export interface CancelReservationResponse {
  status: CancelReservationStatus;
}

export enum CancelReservationStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected"
}

// ReserveNow
export interface ReserveNowRequest {
  connectorId: number;
  expiryDate: string;
  idTag: string;
  parentIdTag?: string;
  reservationId: number;
}

export interface ReserveNowResponse {
  status: ReserveNowStatus;
}

export enum ReserveNowStatus {
  ACCEPTED = "Accepted",
  FAULTED = "Faulted",
  OCCUPIED = "Occupied",
  REJECTED = "Rejected",
  UNAVAILABLE = "Unavailable"
}

// SetChargingProfile
export interface SetChargingProfileRequest {
  connectorId: number;
  csChargingProfiles: ChargingProfile;
}

export interface SetChargingProfileResponse {
  status: ChargingProfileStatus;
}

export interface ChargingProfile {
  chargingProfileId: number;
  transactionId?: number;
  stackLevel: number;
  chargingProfilePurpose: ChargingProfilePurpose;
  chargingProfileKind: ChargingProfileKind;
  recurrencyKind?: RecurrencyKind;
  validFrom?: string;
  validTo?: string;
  chargingSchedule: ChargingSchedule;
}

export enum ChargingProfilePurpose {
  CHARGE_POINT_MAX_PROFILE = "ChargePointMaxProfile",
  TX_DEFAULT_PROFILE = "TxDefaultProfile",
  TX_PROFILE = "TxProfile"
}

export enum ChargingProfileKind {
  ABSOLUTE = "Absolute",
  RECURRING = "Recurring",
  RELATIVE = "Relative"
}

export enum RecurrencyKind {
  DAILY = "Daily",
  WEEKLY = "Weekly"
}

export interface ChargingSchedule {
  duration?: number;
  startSchedule?: string;
  chargingRateUnit: ChargingRateUnit;
  chargingSchedulePeriod: ChargingSchedulePeriod[];
  minChargingRate?: number;
}

export enum ChargingRateUnit {
  W = "W",
  A = "A"
}

export interface ChargingSchedulePeriod {
  startPeriod: number;
  limit: number;
  numberPhases?: number;
}

export enum ChargingProfileStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected",
  NOT_SUPPORTED = "NotSupported"
}

// ClearChargingProfile
export interface ClearChargingProfileRequest {
  id?: number;
  connectorId?: number;
  chargingProfilePurpose?: ChargingProfilePurpose;
  stackLevel?: number;
}

export interface ClearChargingProfileResponse {
  status: ClearChargingProfileStatus;
}

export enum ClearChargingProfileStatus {
  ACCEPTED = "Accepted",
  UNKNOWN = "Unknown"
}

// GetCompositeSchedule
export interface GetCompositeScheduleRequest {
  connectorId: number;
  duration: number;
  chargingRateUnit?: ChargingRateUnit;
}

export interface GetCompositeScheduleResponse {
  status: GetCompositeScheduleStatus;
  connectorId?: number;
  scheduleStart?: string;
  chargingSchedule?: ChargingSchedule;
}

export enum GetCompositeScheduleStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected"
}

// TriggerMessage
export interface TriggerMessageRequest {
  requestedMessage: MessageTrigger;
  connectorId?: number;
}

export interface TriggerMessageResponse {
  status: TriggerMessageStatus;
}

export enum MessageTrigger {
  BOOT_NOTIFICATION = "BootNotification",
  DIAGNOSTICS_STATUS_NOTIFICATION = "DiagnosticsStatusNotification",
  FIRMWARE_STATUS_NOTIFICATION = "FirmwareStatusNotification",
  HEARTBEAT = "Heartbeat",
  METER_VALUES = "MeterValues",
  STATUS_NOTIFICATION = "StatusNotification"
}

export enum TriggerMessageStatus {
  ACCEPTED = "Accepted",
  NOT_IMPLEMENTED = "NotImplemented",
  NOT_SUPPORTED = "NotSupported",
  REJECTED = "Rejected"
}

