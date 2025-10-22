# VDV 261/463 Compliance Matrix

## Overview
This document maps VDV 261 (preconditioning) and VDV 463 (depot management) standards to VoltPilot backend entities and APIs.

## VDV 261: Preconditioning Standard

### Purpose
VDV 261 defines interfaces for vehicle preconditioning (heating/cooling) before departure.

### Compliance Mapping

| VDV 261 Concept | VoltPilot Entity | API Endpoint | Notes |
|-----------------|------------------|--------------|-------|
| Preconditioning Request | `preconditioning_jobs` table | `POST /api/preconditioning` | Creates scheduled preconditioning job |
| Vehicle ID | `preconditioning_jobs.vehicle_id` | - | Maps to bus/vehicle identifier |
| Target Temperature | `preconditioning_jobs.target_temp_celsius` | - | Celsius, nullable |
| Start Time | `preconditioning_jobs.start_at` | - | ISO 8601 timestamp |
| Duration | `preconditioning_jobs.duration_mins` | - | Minutes, default 15 |
| Status | `preconditioning_jobs.status` | `PATCH /api/preconditioning/:id` | scheduled, running, completed, failed, cancelled |
| External Message ID | `preconditioning_jobs.vdv261_message_id` | - | Optional reference to ITCS message |

### Integration Modes

#### Mode 1: Pull (Polling)
- VoltPilot polls ITCS/BMS for preconditioning schedules
- Frequency: configurable (e.g., every 5 minutes)
- Endpoint: External ITCS API (vendor-specific)

#### Mode 2: Push (Webhook)
- ITCS pushes preconditioning requests to VoltPilot
- Endpoint: `POST /api/preconditioning` (authenticated)
- Auth: API key or OAuth2

#### Mode 3: Message Broker
- ITCS publishes to message queue (e.g., MQTT, RabbitMQ)
- VoltPilot subscribes and consumes messages
- Topic: `vdv261/preconditioning/requests`

### Fallback Strategy
If VDV 261 integration is unavailable:
1. Operator can manually create preconditioning jobs via UI
2. System can auto-schedule based on trip departure times (default 30 mins before)
3. Alert operator if preconditioning cannot be confirmed

---

## VDV 463: Depot Management Standard

### Purpose
VDV 463 defines interfaces for depot scheduling, vehicle assignments, and charging coordination.

### Compliance Mapping

| VDV 463 Concept | VoltPilot Entity | API Endpoint | Notes |
|-----------------|------------------|--------------|-------|
| Depot | `sites` (site_type='depot') | `GET /api/sites/:id` | Site with depot configuration |
| Contracted Power | `sites.depot_config.contractedKw` | `GET/PUT /api/depots/:id/config` | Max grid capacity |
| TOU Rates | `sites.depot_config.touRates` | `GET/PUT /api/depots/:id/config` | Time-of-use pricing (future) |
| Feeders | `sites.depot_config.feeders` | `GET/PUT /api/depots/:id/config` | Electrical feeders (future) |
| Trip/Departure | `trips` table | `GET/POST /api/trips` | Vehicle departure schedule |
| Vehicle ID | `trips.vehicle_id` | - | Bus/vehicle identifier |
| Departure Time | `trips.depart_at` | - | ISO 8601 timestamp |
| Energy Target | `trips.energy_target_kwh` | - | Required kWh before departure |
| SOC Target | `trips.soc_target` | - | Required state-of-charge (%) |
| Min Ready Time | `trips.min_ready_at` | - | Latest time to achieve target |
| Charger Assignment | `trips.charger_id` | - | Assigned charger ID |
| Assignment | `assignments` table | `POST /api/assignments/apply` | Applied charging plan |
| Charging Profile | OCPP `SetChargingProfile` | OCPP WebSocket | Sent to charger via OCPP |

### Integration Modes

#### Mode 1: Pull (Polling)
- VoltPilot polls ITCS for trip schedules
- Frequency: configurable (e.g., every 10 minutes)
- Endpoint: External ITCS API (vendor-specific)

#### Mode 2: Push (Webhook)
- ITCS pushes trip updates to VoltPilot
- Endpoint: `POST /api/trips` (authenticated)
- Auth: API key or OAuth2

#### Mode 3: Message Broker
- ITCS publishes trip schedules to message queue
- VoltPilot subscribes and normalizes into `trips` table
- Topic: `vdv463/trips/schedule`

### Normalization Flow
1. Receive VDV 463 message (XML/JSON)
2. Parse and validate schema
3. Map to VoltPilot `trips` entity
4. Store in database
5. Trigger assignment engine
6. Emit `depot-update` WebSocket event to frontend

### Assignment Engine Integration
- **Input**: Trips from `trips` table, depot config, current charger states
- **Process**: SmartLoadBalancer computes optimal assignments
- **Output**: Suggestions via `POST /api/assignments/plan`
- **Apply**: Operator reviews and applies via `POST /api/assignments/apply`
- **Execute**: System sends OCPP `SetChargingProfile` to chargers

---

## Authentication & Authorization

### Recommended Approach
- **API Keys**: For simple ITCS integrations (pull/push)
- **OAuth2**: For enterprise ITCS systems
- **mTLS**: For high-security depot environments

### Implementation
- Add `api_keys` table with scopes (e.g., `vdv261:write`, `vdv463:write`)
- Middleware: `auth.js` validates API key or JWT
- Rate limiting: 100 req/min per key

---

## Data Flow Diagram

```
ITCS/BMS (VDV 261/463)
    ↓ (Push/Pull/Queue)
VoltPilot API (/api/trips, /api/preconditioning)
    ↓
Database (trips, preconditioning_jobs)
    ↓
Assignment Engine (SmartLoadBalancer)
    ↓
OCPP Manager (SetChargingProfile)
    ↓
Chargers (OCPP WebSocket)
```

---

## Next Steps
1. **Decide Integration Mode**: Pull, Push, or Message Broker
2. **Implement VDV463 Adapter**: Parse and normalize ITCS messages
3. **Add Authentication**: API keys or OAuth2
4. **Conformance Tests**: Simulate ITCS messages and validate responses
5. **Documentation**: Provide ITCS vendors with API specs and examples

---

## References
- VDV 261: Preconditioning Standard (German Transport Association)
- VDV 463: Depot Management Standard
- OCPP 1.6/2.0.1: Charging Profile Management
- VoltPilot API: OpenAPI spec at `/api-docs`

