/**
 * OCPP 1.6 Common Types
 * Based on CitrineOS Core implementation
 */

export enum MessageType {
  CALL = 2,
  CALL_RESULT = 3,
  CALL_ERROR = 4
}

export enum Action {
  // Core Profile
  AUTHORIZE = "Authorize",
  BOOT_NOTIFICATION = "BootNotification",
  CHANGE_AVAILABILITY = "ChangeAvailability",
  CHANGE_CONFIGURATION = "ChangeConfiguration",
  CLEAR_CACHE = "ClearCache",
  DATA_TRANSFER = "DataTransfer",
  GET_CONFIGURATION = "GetConfiguration",
  HEARTBEAT = "Heartbeat",
  METER_VALUES = "MeterValues",
  REMOTE_START_TRANSACTION = "RemoteStartTransaction",
  REMOTE_STOP_TRANSACTION = "RemoteStopTransaction",
  RESET = "Reset",
  START_TRANSACTION = "StartTransaction",
  STATUS_NOTIFICATION = "StatusNotification",
  STOP_TRANSACTION = "StopTransaction",
  
  // Firmware Management Profile
  GET_DIAGNOSTICS = "GetDiagnostics",
  UPDATE_FIRMWARE = "UpdateFirmware",
  
  // Local Auth List Management Profile
  GET_LOCAL_LIST_VERSION = "GetLocalListVersion",
  SEND_LOCAL_LIST = "SendLocalList",
  
  // Reservation Profile
  CANCEL_RESERVATION = "CancelReservation",
  RESERVE_NOW = "ReserveNow",
  
  // Smart Charging Profile
  CLEAR_CHARGING_PROFILE = "ClearChargingProfile",
  GET_COMPOSITE_SCHEDULE = "GetCompositeSchedule",
  SET_CHARGING_PROFILE = "SetChargingProfile",
  
  // Security Profile
  CERTIFICATE_SIGNED = "CertificateSigned",
  DELETE_CERTIFICATE = "DeleteCertificate",
  EXTENDED_TRIGGER_MESSAGE = "ExtendedTriggerMessage",
  GET_INSTALLED_CERTIFICATE_IDS = "GetInstalledCertificateIds",
  GET_LOG = "GetLog",
  INSTALL_CERTIFICATE = "InstallCertificate",
  SIGN_CERTIFICATE = "SignCertificate",
  SIGNED_FIRMWARE_STATUS_NOTIFICATION = "SignedFirmwareStatusNotification",
  SIGNED_UPDATE_FIRMWARE = "SignedUpdateFirmware",
  TRIGGER_MESSAGE = "TriggerMessage"
}

export enum RegistrationStatus {
  ACCEPTED = "Accepted",
  PENDING = "Pending",
  REJECTED = "Rejected"
}

export enum AuthorizationStatus {
  ACCEPTED = "Accepted",
  BLOCKED = "Blocked",
  EXPIRED = "Expired",
  INVALID = "Invalid",
  CONCURRENT_TX = "ConcurrentTx"
}

export enum AvailabilityStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected",
  SCHEDULED = "Scheduled"
}

export enum AvailabilityType {
  INOPERATIVE = "Inoperative",
  OPERATIVE = "Operative"
}

export enum ChargePointStatus {
  AVAILABLE = "Available",
  PREPARING = "Preparing",
  CHARGING = "Charging",
  SUSPENDED_EVSE = "SuspendedEVSE",
  SUSPENDED_EV = "SuspendedEV",
  FINISHING = "Finishing",
  RESERVED = "Reserved",
  UNAVAILABLE = "Unavailable",
  FAULTED = "Faulted"
}

export enum ChargePointErrorCode {
  CONNECTOR_LOCK_FAILURE = "ConnectorLockFailure",
  EV_COMMUNICATION_ERROR = "EVCommunicationError",
  GROUND_FAILURE = "GroundFailure",
  HIGH_TEMPERATURE = "HighTemperature",
  INTERNAL_ERROR = "InternalError",
  LOCAL_LIST_CONFLICT = "LocalListConflict",
  NO_ERROR = "NoError",
  OTHER_ERROR = "OtherError",
  OVER_CURRENT_FAILURE = "OverCurrentFailure",
  POWER_METER_FAILURE = "PowerMeterFailure",
  POWER_SWITCH_FAILURE = "PowerSwitchFailure",
  READER_FAILURE = "ReaderFailure",
  RESET_FAILURE = "ResetFailure",
  UNDER_VOLTAGE = "UnderVoltage",
  OVER_VOLTAGE = "OverVoltage",
  WEAK_SIGNAL = "WeakSignal"
}

export enum ConfigurationStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected",
  REBOOT_REQUIRED = "RebootRequired",
  NOT_SUPPORTED = "NotSupported"
}

export enum DataTransferStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected",
  UNKNOWN_MESSAGE_ID = "UnknownMessageId",
  UNKNOWN_VENDOR_ID = "UnknownVendorId"
}

export enum ResetStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected"
}

export enum ResetType {
  HARD = "Hard",
  SOFT = "Soft"
}

export enum TransactionEvent {
  ENDED = "Ended",
  STARTED = "Started"
}

export enum TriggerMessageStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected",
  NOT_IMPLEMENTED = "NotImplemented"
}

export enum UnitOfMeasure {
  WH = "Wh",
  KWH = "kWh",
  VARH = "varh",
  KVARH = "kvarh",
  W = "W",
  KW = "kW",
  VA = "VA",
  KVA = "kVA",
  VAR = "var",
  KVAR = "kvar",
  A = "A",
  V = "V",
  K = "K",
  CELCIUS = "Celcius",
  FAHRENHEIT = "Fahrenheit",
  PERCENT = "Percent"
}

export enum ValueFormat {
  RAW = "Raw",
  SIGNED_DATA = "SignedData"
}

export enum ReadingContext {
  INTERRUPTION_BEGIN = "Interruption.Begin",
  INTERRUPTION_END = "Interruption.End",
  OTHER = "Other",
  SAMPLE_CLOCK = "Sample.Clock",
  SAMPLE_PERIODIC = "Sample.Periodic",
  TRANSACTION_BEGIN = "Transaction.Begin",
  TRANSACTION_END = "Transaction.End",
  TRIGGER = "Trigger"
}

export enum Measurand {
  ENERGY_ACTIVE_EXPORT_REGISTER = "Energy.Active.Export.Register",
  ENERGY_ACTIVE_IMPORT_REGISTER = "Energy.Active.Import.Register",
  ENERGY_REACTIVE_EXPORT_REGISTER = "Energy.Reactive.Export.Register",
  ENERGY_REACTIVE_IMPORT_REGISTER = "Energy.Reactive.Import.Register",
  ENERGY_ACTIVE_EXPORT_INTERVAL = "Energy.Active.Export.Interval",
  ENERGY_ACTIVE_IMPORT_INTERVAL = "Energy.Active.Import.Interval",
  ENERGY_REACTIVE_EXPORT_INTERVAL = "Energy.Reactive.Export.Interval",
  ENERGY_REACTIVE_IMPORT_INTERVAL = "Energy.Reactive.Import.Interval",
  POWER_ACTIVE_EXPORT = "Power.Active.Export",
  POWER_ACTIVE_IMPORT = "Power.Active.Import",
  POWER_OFFERED = "Power.Offered",
  POWER_FACTOR = "Power.Factor",
  POWER_REACTIVE_EXPORT = "Power.Reactive.Export",
  POWER_REACTIVE_IMPORT = "Power.Reactive.Import",
  POWER_APPARENT_EXPORT = "Power.Apparent.Export",
  POWER_APPARENT_IMPORT = "Power.Apparent.Import",
  POWER_REACTIVE = "Power.Reactive",
  POWER_ACTIVE = "Power.Active",
  POWER_APPARENT = "Power.Apparent",
  CURRENT_EXPORT = "Current.Export",
  CURRENT_IMPORT = "Current.Import",
  CURRENT_OFFERED = "Current.Offered",
  VOLTAGE = "Voltage",
  FREQUENCY = "Frequency",
  TEMPERATURE = "Temperature",
  SO_C = "SoC"
}

export enum Phase {
  L1 = "L1",
  L2 = "L2",
  L3 = "L3",
  N = "N",
  L1_N = "L1-N",
  L2_N = "L2-N",
  L3_N = "L3-N",
  L1_L2 = "L1-L2",
  L2_L3 = "L2-L3",
  L3_L1 = "L3-L1"
}

export enum Location {
  BODY = "Body",
  CABLE = "Cable",
  EV = "EV",
  INLET = "Inlet",
  OUTLET = "Outlet"
}

export enum ChargingProfileStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected",
  NOT_SUPPORTED = "NotSupported"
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

export enum ChargingRateUnit {
  W = "W",
  A = "A"
}

export enum ClearChargingProfileStatus {
  ACCEPTED = "Accepted",
  UNKNOWN = "Unknown"
}

export enum GetCompositeScheduleStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected"
}

export enum CancelReservationStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected"
}

export enum ReserveNowStatus {
  ACCEPTED = "Accepted",
  FAULTED = "Faulted",
  OCCUPIED = "Occupied",
  REJECTED = "Rejected",
  UNAVAILABLE = "Unavailable"
}

export enum UpdateStatus {
  FAILED = "Failed",
  NOT_SUPPORTED = "NotSupported",
  VERSION_MISMATCH = "VersionMismatch",
  DOWNLOADING = "Downloading",
  DOWNLOADED = "Downloaded",
  INSTALLING = "Installing",
  INSTALLED = "Installed",
  INSTALLATION_FAILED = "InstallationFailed"
}

export enum UpdateType {
  DIFFERENTIAL = "Differential",
  FULL = "Full"
}

export enum DiagnosticsStatus {
  IDLE = "Idle",
  UPLOADED = "Uploaded",
  UPLOAD_FAILED = "UploadFailed",
  UPLOADING = "Uploading"
}

export enum LogStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected",
  ACCEPTED_CANCELED = "AcceptedCanceled"
}

export enum LogEnumType {
  DIAGNOSTICS_LOG = "DiagnosticsLog",
  SECURITY_LOG = "SecurityLog"
}

export enum MessageTrigger {
  BOOT_NOTIFICATION = "BootNotification",
  DIAGNOSTICS_STATUS_NOTIFICATION = "DiagnosticsStatusNotification",
  FIRMWARE_STATUS_NOTIFICATION = "FirmwareStatusNotification",
  HEARTBEAT = "Heartbeat",
  METER_VALUES = "MeterValues",
  STATUS_NOTIFICATION = "StatusNotification"
}

export enum MessageTriggerStatus {
  ACCEPTED = "Accepted",
  NOT_IMPLEMENTED = "NotImplemented",
  NOT_SUPPORTED = "NotSupported",
  REJECTED = "Rejected"
}

export enum CertificateStatus {
  ACCEPTED = "Accepted",
  FAILED = "Failed",
  REJECTED = "Rejected"
}

export enum CertificateUse {
  CENTRAL_SYSTEM_ROOT_CERTIFICATE = "CentralSystemRootCertificate",
  MANUFACTURER_ROOT_CERTIFICATE = "ManufacturerRootCertificate"
}

export enum DeleteCertificateStatus {
  ACCEPTED = "Accepted",
  FAILED = "Failed",
  NOT_FOUND = "NotFound"
}

export enum GetInstalledCertificateStatus {
  ACCEPTED = "Accepted",
  NOT_FOUND = "NotFound"
}

export enum InstallCertificateStatus {
  ACCEPTED = "Accepted",
  FAILED = "Failed",
  REJECTED = "Rejected"
}

export enum HashAlgorithm {
  SHA256 = "SHA256",
  SHA384 = "SHA384",
  SHA512 = "SHA512"
}

export enum GetLogStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected",
  ACCEPTED_CANCELED = "AcceptedCanceled"
}

export enum SignedFirmwareStatus {
  DOWNLOADED = "Downloaded",
  DOWNLOAD_FAILED = "DownloadFailed",
  DOWNLOADING = "Downloading",
  IDLE = "Idle",
  INSTALLATION_FAILED = "InstallationFailed",
  INSTALLING = "Installing",
  INSTALLED = "Installed",
  INVALID_CERTIFICATE = "InvalidCertificate",
  REVOKED_CERTIFICATE = "RevokedCertificate",
  VERIFY_FAILED = "VerifyFailed",
  VERIFYING = "Verifying"
}

export enum SignedUpdateFirmwareStatus {
  ACCEPTED = "Accepted",
  INVALID_CERTIFICATE = "InvalidCertificate",
  REJECTED = "Rejected",
  REVOKED_CERTIFICATE = "RevokedCertificate"
}

export enum SignCertificateStatus {
  ACCEPTED = "Accepted",
  REJECTED = "Rejected"
}

export interface OCPPRequest {
  messageType: MessageType;
  messageId: string;
  action: Action;
  payload: any;
}

export interface OCPPResponse {
  messageType: MessageType;
  messageId: string;
  payload?: any;
}

export interface OCPPError {
  messageType: MessageType;
  messageId: string;
  errorCode: string;
  errorDescription: string;
  errorDetails?: any;
}

