# VDV 463 Integration Guide

## Integration Mode Decision

### Recommended: **Push (Webhook) with API Key Authentication**

**Rationale:**
- **Real-time**: Immediate updates when ITCS creates/modifies trips
- **Simple**: No polling overhead or message broker infrastructure
- **Secure**: API key authentication is straightforward to implement
- **Scalable**: Can handle high-frequency updates without polling delays

---

## Architecture

### Push Mode (Webhook)

```
ITCS System
    ↓ HTTPS POST
VoltPilot API (/api/trips, /api/preconditioning)
    ↓ Validate API Key
    ↓ Parse & Normalize
Database (trips, preconditioning_jobs)
    ↓ Trigger
Assignment Engine
    ↓ Emit
WebSocket (depot-update)
    ↓
Frontend (ChargeVision)
```

---

## API Endpoints for ITCS Integration

### 1. Create Trip (VDV 463)

**Endpoint:** `POST /api/trips`

**Headers:**
```
Content-Type: application/json
X-API-Key: <your-api-key>
```

**Request Body:**
```json
{
  "siteId": "depot-001",
  "vehicleId": "BUS-123",
  "departAt": "2025-10-23T14:30:00Z",
  "energyTargetKwh": 85.5,
  "socTarget": 90,
  "minReadyAt": "2025-10-23T14:00:00Z"
}
```

**Response:**
```json
{
  "trip": {
    "id": "uuid-here",
    "site_id": "depot-001",
    "vehicle_id": "BUS-123",
    "charger_id": null,
    "depart_at": "2025-10-23T14:30:00.000Z",
    "energy_target_kwh": "85.50",
    "soc_target": 90,
    "min_ready_at": "2025-10-23T14:00:00.000Z",
    "status": "planned",
    "created_at": "2025-10-22T20:00:00.000Z",
    "updated_at": "2025-10-22T20:00:00.000Z"
  }
}
```

---

### 2. List Trips

**Endpoint:** `GET /api/trips?siteId=depot-001&status=planned`

**Headers:**
```
X-API-Key: <your-api-key>
```

**Response:**
```json
{
  "trips": [
    {
      "id": "uuid-1",
      "site_id": "depot-001",
      "vehicle_id": "BUS-123",
      "depart_at": "2025-10-23T14:30:00.000Z",
      "status": "planned"
    }
  ]
}
```

---

### 3. Create Preconditioning Job (VDV 261)

**Endpoint:** `POST /api/preconditioning`

**Headers:**
```
Content-Type: application/json
X-API-Key: <your-api-key>
```

**Request Body:**
```json
{
  "siteId": "depot-001",
  "vehicleId": "BUS-123",
  "targetTempCelsius": 21.5,
  "startAt": "2025-10-23T06:00:00Z",
  "durationMins": 20,
  "vdv261MessageId": "ITCS-MSG-12345"
}
```

**Response:**
```json
{
  "job": {
    "id": "uuid-here",
    "site_id": "depot-001",
    "vehicle_id": "BUS-123",
    "target_temp_celsius": "21.5",
    "start_at": "2025-10-23T06:00:00.000Z",
    "duration_mins": 20,
    "status": "scheduled",
    "vdv261_message_id": "ITCS-MSG-12345",
    "created_at": "2025-10-22T20:00:00.000Z"
  }
}
```

---

### 4. Update Preconditioning Status

**Endpoint:** `PATCH /api/preconditioning/:id`

**Headers:**
```
Content-Type: application/json
X-API-Key: <your-api-key>
```

**Request Body:**
```json
{
  "status": "running"
}
```

**Response:**
```json
{
  "job": {
    "id": "uuid-here",
    "status": "running",
    "updated_at": "2025-10-22T20:05:00.000Z"
  }
}
```

---

## Authentication

### API Key Setup

1. **Generate API Key:**
   ```bash
   openssl rand -hex 32
   ```

2. **Store in Database:**
   ```sql
   CREATE TABLE api_keys (
       id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
       key_hash VARCHAR(64) NOT NULL UNIQUE,
       name VARCHAR(100) NOT NULL,
       scopes TEXT[] DEFAULT ARRAY['vdv261:write', 'vdv463:write'],
       created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
       expires_at TIMESTAMP,
       last_used_at TIMESTAMP
   );
   ```

3. **Middleware Validation:**
   ```javascript
   async function validateApiKey(req, res, next) {
       const apiKey = req.headers['x-api-key']
       if (!apiKey) return res.status(401).json({ error: 'API key required' })
       
       const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex')
       const result = await dbManager.query(
           'SELECT * FROM api_keys WHERE key_hash = $1 AND (expires_at IS NULL OR expires_at > NOW())',
           [keyHash]
       )
       
       if (result.rows.length === 0) {
           return res.status(401).json({ error: 'Invalid API key' })
       }
       
       req.apiKey = result.rows[0]
       next()
   }
   ```

4. **Apply to Routes:**
   ```javascript
   app.post('/api/trips', validateApiKey, async (req, res) => { ... })
   app.post('/api/preconditioning', validateApiKey, async (req, res) => { ... })
   ```

---

## Rate Limiting

**Recommended Limits:**
- 100 requests per minute per API key
- 1000 requests per hour per API key

**Implementation:**
```javascript
import rateLimit from 'express-rate-limit'

const apiLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 100,
    keyGenerator: (req) => req.apiKey?.id || req.ip,
    message: 'Too many requests, please try again later'
})

app.use('/api/trips', apiLimiter)
app.use('/api/preconditioning', apiLimiter)
```

---

## WebSocket Events

VoltPilot emits real-time updates via Socket.IO:

### Event: `depot-update`

**Payload:**
```json
{
  "type": "trip_created",
  "siteId": "depot-001",
  "trip": {
    "id": "uuid-here",
    "vehicle_id": "BUS-123",
    "depart_at": "2025-10-23T14:30:00.000Z",
    "status": "planned"
  }
}
```

**Frontend Subscription:**
```javascript
socket.on('depot-update', (data) => {
    console.log('Depot update:', data)
    // Refresh trips list or update UI
})
```

---

## Error Handling

### Standard Error Response

```json
{
  "error": "Bad Request",
  "message": "vehicleId and departAt are required",
  "code": "VALIDATION_ERROR"
}
```

### HTTP Status Codes
- `200 OK`: Success
- `201 Created`: Resource created
- `400 Bad Request`: Invalid input
- `401 Unauthorized`: Missing or invalid API key
- `404 Not Found`: Resource not found
- `429 Too Many Requests`: Rate limit exceeded
- `500 Internal Server Error`: Server error

---

## Testing

### Example cURL Commands

**Create Trip:**
```bash
curl -X POST http://localhost:3001/api/trips \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key-here" \
  -d '{
    "siteId": "depot-001",
    "vehicleId": "BUS-123",
    "departAt": "2025-10-23T14:30:00Z",
    "energyTargetKwh": 85.5
  }'
```

**Create Preconditioning Job:**
```bash
curl -X POST http://localhost:3001/api/preconditioning \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key-here" \
  -d '{
    "siteId": "depot-001",
    "vehicleId": "BUS-123",
    "targetTempCelsius": 21.5,
    "startAt": "2025-10-23T06:00:00Z"
  }'
```

---

## Deployment Checklist

- [ ] Generate and securely store API keys
- [ ] Implement API key authentication middleware
- [ ] Add rate limiting to prevent abuse
- [ ] Configure HTTPS/TLS for secure communication
- [ ] Set up monitoring and logging for API requests
- [ ] Document API for ITCS vendor integration
- [ ] Test with simulated ITCS messages
- [ ] Deploy to production environment
- [ ] Provide API keys to ITCS vendor
- [ ] Monitor initial integration and resolve issues

---

## Support

For integration support, contact:
- **Email:** support@voltpilot.io
- **Docs:** https://docs.voltpilot.io/vdv-integration
- **API Reference:** http://localhost:3001/api-docs

