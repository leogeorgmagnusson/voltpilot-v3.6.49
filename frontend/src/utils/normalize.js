// Normalization utilities to tolerate snake_case and camelCase API fields

export const normalizeConnector = (raw) => {
  if (!raw || typeof raw !== 'object') return { id: undefined, status: 'Unknown', power: 0 };
  return {
    id: raw.id ?? raw.connector_id ?? raw.connectorId,
    status: raw.status ?? raw.state ?? 'Unknown',
    power: Number(raw.power ?? raw.current_power ?? 0) || 0,
  };
};

export const normalizeSession = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const status = (raw.status || '').toString();
  return {
    id: raw.id,
    transactionId: raw.transactionId ?? raw.transaction_id,
    chargerId: raw.chargerId ?? raw.charger_id,
    connectorId: raw.connectorId ?? raw.connector_id,
    idTag: raw.idTag ?? raw.id_tag,
    startTime: raw.startTime ?? raw.start_time,
    endTime: raw.endTime ?? raw.stopTime ?? raw.end_time,
    meterStart: raw.meterStart ?? raw.meter_start ?? 0,
    meterStop: raw.meterStop ?? raw.meter_stop ?? 0,
    currentMeterValue: raw.currentMeterValue ?? raw.energy_consumed ?? 0,
    power: raw.power ?? 0,
    status,
  };
};

export const normalizeSite = (raw) => {
  if (!raw || typeof raw !== 'object') return { id: undefined, name: 'Unknown', connectors: [] };
  const connectors = Array.isArray(raw.connectors) ? raw.connectors
    : Array.isArray(raw.satellites) ? raw.satellites.flatMap(s => s?.connectors || [])
    : [];
  return {
    id: raw.id,
    name: raw.name ?? 'Unknown',
    address: raw.address ?? '',
    operator: raw.operator ?? '',
    totalPower: Number(raw.totalPower ?? raw.total_power ?? 0) || 0,
    utilization: Number(raw.utilization ?? 0) || 0,
    connectors: connectors.map(normalizeConnector),
    satellites: raw.satellites, // preserve original if present
    features: raw.features || [],
    operatingHours: raw.operatingHours ?? raw.operating_hours ?? '',
  };
};



